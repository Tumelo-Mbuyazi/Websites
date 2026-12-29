import os
import time

import pyotp
import pytest
from fastapi.testclient import TestClient

from server.app import create_app
from server.detection import detect
from server.manage import create_user
from server.sample import benchmark, sample
from server.store import connect, seed


def test_fixture():
    events = sample()
    alerts = detect(events)
    assert len(alerts) == 18
    assert len(events) == 1956
    assert len({a["rule"] for a in alerts}) == 5
    assert not detect(
        [
            e
            for e in events
            if e["kind"] == "Guest allowed" and e["host"] == "172.16.2.66"
        ]
    )
    assert benchmark() == dict(tp=11, fp=4, fn=1, tn=16)
    assert not detect([dict(id="1", kind="Transfer", mb=32, seconds=10, ts=987)])


def test_sign_in_windows():
    seq = [
        dict(
            ts=100 + i,
            id=str(i),
            kind="Sign-in failed",
            src="192.0.2.20",
            host="portal",
            campus="Mbombela",
            user="student",
        )
        for i in range(5)
    ]
    success = dict(seq[0], ts=400, id="5", kind="Sign-in accepted")
    assert len(detect(seq + [success, dict(success, ts=401, id="6")])) == 1
    for diff in [
        dict(ts=401),
        dict(src="192.0.2.21"),
        dict(user="other"),
        dict(host="mail"),
        dict(campus="Siyabuswa"),
    ]:
        assert not detect(seq + [dict(success, **diff)])


@pytest.fixture(scope="module")
def database(tmp_path_factory):
    if os.getenv("TEST_POSTGRES") == "1":
        import pgserver

        pg = pgserver.get_server(tmp_path_factory.mktemp("db"))
        url = pg.get_uri().replace("postgresql://", "postgresql+psycopg://")
    else:
        url = "sqlite:///" + str(tmp_path_factory.mktemp("db") / "test.db")
    db = connect(url)
    seed(db)
    yield db
    db.dispose()
    if os.getenv("TEST_POSTGRES") == "1":
        pg.cleanup()


@pytest.fixture
def client(database):
    with TestClient(
        create_app(database),
        base_url="http://localhost",
        headers={"X-CyberShield": "1"},
    ) as cl:
        yield cl


def sign_in(client, db, name, role):
    password = "fictional demonstration"
    key = create_user(db, name, password, role)
    form = dict(name=name, password=password, otp=pyotp.TOTP(key).now())
    res = client.post("/api/login", json=form)
    if res.status_code == 401 and form["otp"] != pyotp.TOTP(key).now():
        form.update(otp=pyotp.TOTP(key).now())
        res = client.post("/api/login", json=form)
    assert res.status_code == 200
    assert "HttpOnly" in res.headers["set-cookie"]
    return form


def test_access(client, database):
    assert 'data-mode="server"' in client.get("/").text
    assert client.get("/api/state").status_code == 401
    assert client.get("/server/app.py").status_code == 404
    assert (
        client.post(
            "/api/login", json={}, headers={"sec-fetch-site": "cross-site"}
        ).status_code
        == 403
    )
    form = sign_in(client, database, "reader", "viewer")
    assert client.post("/api/login", json=form).status_code == 401
    data = client.get("/api/state").json()
    ref = data["alerts"][0]["id"]
    assert (
        client.post(
            "/api/cases/" + ref, json=dict(status="Investigating", version=0)
        ).status_code
        == 403
    )
    assert client.post("/api/logout", json={}).status_code == 200
    assert client.get("/api/state").status_code == 401


def test_investigation(client, database):
    sign_in(client, database, "investigator", "analyst")
    ref = client.get("/api/state").json()["alerts"][0]["id"]
    path = "/api/cases/" + ref
    assert client.post(path, json=dict(status="Resolved", version=0)).status_code == 422
    assert (
        client.post(path, json=dict(status="Investigating", version=0)).status_code
        == 200
    )
    edit = dict(status="False positive", note="Verified maintenance", version=0)
    assert client.post(path, json=edit).status_code == 409
    assert client.post(path, json=dict(edit, version=1)).status_code == 200
    data = client.get("/api/state").json()
    assert data["alerts"][0]["owner"] == "investigator"
    assert data["audit"][0]["note"] == edit["note"]
    assert (
        client.post("/api/events", json=dict(events=[data["events"][-1]])).status_code
        == 403
    )


def test_ingest(client, database):
    sign_in(client, database, "operator", "admin")
    e = dict(
        id="unique",
        ts=int(time.time()),
        campus="Siyabuswa",
        kind="Guest allowed",
        src="192.0.2.11",
        host="files",
        port=443,
    )

    def send(*events):
        return client.post("/api/events", json=dict(events=events))

    for diff in [
        dict(ts=2),
        dict(port=70000),
        dict(misc="bad"),
        dict(src="bad"),
        dict(host="<img>"),
    ]:
        assert send(dict(e, **diff)).status_code == 422
    assert send(e).json() == {"count": 1}
    assert send(dict(e, id="second"), e).status_code == 409
    assert send(dict(e, id="second", host="172.16.2.66", port=80)).json() == {
        "count": 0
    }
    assert any(
        a["id"] == "CS-unique" for a in client.get("/api/state").json()["alerts"]
    )


def test_throttle(client):
    for i in range(9):
        code = client.post(
            "/api/login",
            json={"name": "nobody", "password": "invalid", "otp": "000000"},
        ).status_code
        assert code == (401 if i < 8 else 429)


def test_adapter():
    from server.wazuh import normalise

    example = {
        "rule": {"groups": ["authentication_failed"]},
        "id": "123.3",
        "agent": {"name": "lab-sso"},
        "timestamp": "2026-12-30T09:01:00+02:00",
        "data": {"srcip": "192.0.2.1", "dstuser": "fictional"},
        "full_log": "not exported",
    }
    event = normalise(example, "Mbombela")
    assert event["kind"] == "Sign-in failed" and "full_log" not in event
    assert normalise(dict(example, rule={"groups": ["other"]}), "Mbombela") is None
    with pytest.raises(ValueError):
        normalise(dict(example, timestamp="2026-12-30T09:01:00"), "Mbombela")


def test_late_boundary(database):
    from sqlalchemy import select

    from server.store import cases, ingest

    now = int(time.time())
    fields = dict(
        campus="Mbombela", src="192.0.2.201", user="staff.demo", host="identity"
    )
    success = dict(fields, ts=now, id="last", kind="Sign-in accepted")
    failures = [
        dict(fields, ts=now - 300 + i, id="late" + str(i), kind="Sign-in failed")
        for i in range(5)
    ]
    with database.begin() as c:
        assert ingest(c, [success], "test") == 0
        assert ingest(c, failures, "test") == 1
        assert (
            len(
                c.execute(
                    select(cases.c.data).where(cases.c.id == "CS-last")
                ).scalar_one()["evidence"]
            )
            == 6
        )
