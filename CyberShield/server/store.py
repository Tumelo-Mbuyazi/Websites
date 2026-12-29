"""Database schema for a single-process teaching installation."""

import os
import time
from pathlib import Path

from sqlalchemy import (
    JSON,
    Column,
    Integer,
    MetaData,
    String,
    Table,
    create_engine,
    insert,
    select,
)

folder = Path.home() / ".cybershield"


def connect(url=None):
    url = url or os.getenv("DATABASE_URL")
    if not url:
        folder.mkdir(mode=0o700, exist_ok=True)
        url = f"sqlite:///{folder}/lab.db"
    db = create_engine(url, pool_pre_ping=True)
    schema.create_all(db)
    return db


schema = MetaData()
accounts = Table(
    "accounts",
    schema,
    Column("name", String, primary_key=True),
    Column("role", String, nullable=False),
    Column("digest", String, nullable=False),
    Column("otp", String, nullable=False),
    Column("last_step", Integer, default=-1),
)
sessions = Table(
    "sessions",
    schema,
    Column("token", String, primary_key=True),
    Column("name", String),
    Column("until", Integer),
)
events = Table(
    "events",
    schema,
    Column("id", String, primary_key=True),
    Column("ts", Integer, index=True),
    Column("data", JSON),
)
cases = Table(
    "cases",
    schema,
    Column("id", String, primary_key=True),
    Column("ts", Integer, index=True),
    Column("data", JSON),
    Column("status", String, default="New"),
    Column("owner", String, default="Unassigned"),
    Column("version", Integer, default=0),
)
history = Table(
    "history",
    schema,
    Column("seq", Integer, primary_key=True),
    Column("ts", Integer, index=True),
    Column("actor", String),
    Column("action", String),
    Column("ref", String),
    Column("note", String),
)


def log(c, actor, action, ref="", note=""):
    c.execute(
        insert(history).values(
            ts=int(time.time()), actor=actor, action=action, ref=ref, note=note
        )
    )


def ingest(c, rows, actor):
    from .detection import detect

    c.execute(insert(events), [dict(id=e["id"], ts=e["ts"], data=e) for e in rows])
    # Include the boundary on each side for late sign-in records.
    low = min(e["ts"] for e in rows) - 300
    high = max(e["ts"] for e in rows) + 300
    data = (
        c.execute(
            select(events.c.data)
            .where(events.c.ts.between(low, high))
            .order_by(events.c.ts, events.c.id)
        )
        .scalars()
        .all()
    )
    found = detect(data)
    existing = set(
        c.execute(select(cases.c.id).where(cases.c.ts.between(low, high))).scalars()
    )
    fresh = [
        dict(id=a["id"], ts=a["ts"], data=a) for a in found if a["id"] not in existing
    ]
    if fresh:
        c.execute(insert(cases), fresh)
    log(
        c, actor, "Events imported", note=f"{len(rows)} events, {len(fresh)} new alerts"
    )
    return len(fresh)


def seed(db):
    from .sample import sample

    with db.begin() as c:
        if c.scalar(select(events.c.id).limit(1)):
            raise ValueError("Seed requires an empty event store")
        ingest(c, sample(int(time.time())), "Lab setup")
