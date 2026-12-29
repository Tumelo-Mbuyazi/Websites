"""One-worker FastAPI service for a local training lab."""

import hashlib
import os
import secrets
import time
from collections import defaultdict, deque
from pathlib import Path
from threading import RLock
from typing import Literal

import pyotp
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, SecretStr
from sqlalchemy import delete, insert, select, update
from sqlalchemy.exc import IntegrityError

from . import store as s
from .detection import RULES, Event
from .sample import benchmark

ROOT = Path(__file__).resolve().parents[1]


class Login(BaseModel):
    name: str = Field(min_length=1, max_length=32)
    password: SecretStr = Field(max_length=128)
    otp: SecretStr = Field(max_length=6, min_length=6)


class Edit(BaseModel):
    status: Literal["New", "Investigating", "Resolved", "False positive"]
    note: str = Field(max_length=1200, default="")
    version: int = Field(ge=0)


class Batch(BaseModel):
    events: list[Event] = Field(min_length=1, max_length=500)


def digest(sid):
    return hashlib.sha256(sid.encode()).hexdigest()


def create_app(db=None):
    api = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    db = db if db is not None else s.connect()
    lock = RLock()
    password = PasswordHasher()
    dummy = password.hash(secrets.token_hex(16))
    attempts = defaultdict(deque)
    metrics = benchmark()
    api.add_middleware(
        TrustedHostMiddleware,
        allowed_hosts=os.getenv("CS_HOSTS", "127.0.0.1,localhost").split(","),
    )
    api.mount("/assets", StaticFiles(directory=ROOT / "assets"), name="assets")

    @api.middleware("http")
    async def safety(req, call_next):
        if req.method == "POST":
            # No CORS grant. Reject cross-origin forms, including login requests.
            if (
                req.headers.get("x-cybershield") != "1"
                or req.headers.get("content-type", "").split(";")[0]
                != "application/json"
                or req.headers.get("sec-fetch-site")
                not in [None, "same-origin", "none"]
            ):
                return JSONResponse({"detail": "Same-origin JSON required"}, 403)
            size = req.headers.get("content-length", "")
            if not size.isdigit() or int(size) > 524288:
                return JSONResponse({"detail": "Body too large or unknown size"}, 413)
        res = await call_next(req)
        res.headers.update(
            {
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
                "Referrer-Policy": "no-referrer",
                "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
            }
        )
        return res

    from fastapi.exceptions import RequestValidationError

    @api.exception_handler(RequestValidationError)
    async def invalid(req, err):
        return JSONResponse({"detail": "Check the submitted fields and formats."}, 422)

    @api.get("/")
    def main():
        return HTMLResponse(
            (ROOT / "index.html")
            .read_text()
            .replace('data-mode="demo"', 'data-mode="server"')
        )

    @api.get("/mark.svg")
    def icon():
        return FileResponse(ROOT / "mark.svg")

    def identity(c, request):
        table = s.accounts.join(s.sessions, s.accounts.c.name == s.sessions.c.name)
        user = (
            c.execute(
                select(s.accounts.c.name, s.accounts.c.role)
                .select_from(table)
                .where(
                    s.sessions.c.token == digest(request.cookies.get("cs_session", "")),
                    s.sessions.c.until > int(time.time()),
                )
            )
            .mappings()
            .first()
        )
        if not user:
            raise HTTPException(401, "Please sign in.")
        return dict(user)

    @api.post("/api/login")
    def login(form: Login, request: Request, response: Response):
        now = int(time.time())
        with lock, db.begin() as c:
            recent = attempts[request.client.host]
            while recent and recent[0] <= now - 300:
                recent.popleft()
            if len(recent) >= 8:
                raise HTTPException(429, "Wait five minutes before trying again.")
            recent.append(now)
            account = (
                c.execute(select(s.accounts).where(s.accounts.c.name == form.name))
                .mappings()
                .first()
            )
            try:
                valid = password.verify(
                    account["digest"] if account else dummy,
                    form.password.get_secret_value(),
                )
            except VerificationError:
                valid = False
            if (
                not account
                or not valid
                or not pyotp.TOTP(account["otp"]).verify(
                    form.otp.get_secret_value(), for_time=now
                )
                or account["last_step"] >= now // 30
            ):
                s.log(c, "Anonymous", "Sign-in rejected")
                return JSONResponse(
                    {
                        "detail": "Check your credentials and use a fresh authenticator code."
                    },
                    401,
                )
            recent.clear()
            sid = secrets.token_urlsafe(32)
            c.execute(
                update(s.accounts)
                .where(s.accounts.c.name == form.name)
                .values(last_step=now // 30)
            )
            c.execute(delete(s.sessions).where(s.sessions.c.until <= now))
            c.execute(
                insert(s.sessions).values(
                    name=form.name, token=digest(sid), until=now + 8 * 3600
                )
            )
            response.set_cookie(
                "cs_session",
                sid,
                httponly=True,
                samesite="strict",
                secure=os.getenv("CS_HTTPS") == "1",
                max_age=28800,
            )
            s.log(c, form.name, "Signed in")
            return {"name": form.name, "role": account["role"]}

    @api.post("/api/logout")
    def logout(request: Request, response: Response):
        with lock, db.begin() as c:
            user = identity(c, request)
            c.execute(
                delete(s.sessions).where(
                    s.sessions.c.token == digest(request.cookies["cs_session"])
                )
            )
            response.delete_cookie("cs_session")
            s.log(c, user["name"], "Signed out")
            return {"ok": True}

    @api.get("/api/state")
    def state(request: Request):
        with lock, db.begin() as c:
            user = identity(c, request)
            now = int(time.time())
            rows = (
                c.execute(
                    select(s.events.c.data)
                    .where(s.events.c.ts >= now - 86700)
                    .order_by(s.events.c.ts, s.events.c.id)
                )
                .scalars()
                .all()
            )
            alerts = [
                dict(row.data, status=row.status, owner=row.owner, version=row.version)
                for row in c.execute(
                    select(s.cases)
                    .where(s.cases.c.ts >= now - 86400)
                    .order_by(s.cases.c.ts)
                )
            ]
            audit = [
                dict(x)
                for x in c.execute(
                    select(s.history).order_by(s.history.c.seq.desc()).limit(1000)
                ).mappings()
            ]
            return dict(
                user=user,
                end=now,
                events=rows,
                alerts=alerts,
                rules=RULES,
                audit=audit,
                benchmark=metrics,
            )

    @api.post("/api/cases/{ref}")
    def edit(ref: str, form: Edit, request: Request):
        with lock, db.begin() as c:
            user = identity(c, request)
            if user["role"] == "viewer":
                raise HTTPException(403, "Read only")
            row = c.execute(select(s.cases).where(s.cases.c.id == ref)).first()
            if not row:
                raise HTTPException(404, "Unknown alert")
            if not form.note.strip() and (
                form.status in ("Resolved", "False positive")
                or form.status == row.status
            ):
                raise HTTPException(422, "Include an investigation note.")
            result = c.execute(
                update(s.cases)
                .where(s.cases.c.id == ref, s.cases.c.version == form.version)
                .values(
                    version=form.version + 1, owner=user["name"], status=form.status
                )
            )
            if result.rowcount != 1:
                raise HTTPException(
                    409,
                    "Another analyst edited this case. Reopen it to review the changes.",
                )
            s.log(
                c,
                user["name"],
                form.status if row.status != form.status else "Note added",
                ref,
                form.note.strip(),
            )
            return {"ok": True}

    @api.post("/api/events")
    def import_batch(form: Batch, request: Request):
        try:
            with lock, db.begin() as c:
                user = identity(c, request)
                if user["role"] != "admin":
                    raise HTTPException(403, "Admin only")
                now = int(time.time())
                if any(not now - 86400 <= item.ts <= now for item in form.events):
                    raise HTTPException(
                        422, "Timestamps must fall within the last 24 hours."
                    )
                count = s.ingest(
                    c,
                    [
                        item.model_dump(mode="json", exclude_none=True)
                        for item in form.events
                    ],
                    user["name"],
                )
                return {"count": count}
        except IntegrityError:
            raise HTTPException(409, "Duplicate event ID. Batch rejected.")

    return api
