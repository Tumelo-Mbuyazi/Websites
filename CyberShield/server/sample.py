"""Deterministic, entirely fictional two-campus workload and held-out exercises."""

import json
import random
from pathlib import Path

from .detection import CAMPUSES, RULES, Event, detect

END = 1798639200  # 30 December 2026, 16:00 SAST


def sample(end=END, replay=False):
    r = random.Random(419)
    events = []

    def put(ts, c, kind, src, host, user="system", **kw):
        item = Event(
            id=str(3001 + len(events)),
            ts=ts,
            campus=CAMPUSES[c],
            kind=kind,
            src=src,
            host=host,
            user=user,
            **kw,
        )
        events.append(item.model_dump(mode="json", exclude_none=True))

    def background(ts, c):
        sub = r.randint(10, 150)
        host = ["mb", "sy"][c]
        src = f"172.16.{c}.{sub}"
        user = f"staff.{sub}"
        k = r.randrange(12)
        if k < 4:
            put(ts, c, "Web request", src, "portal-01", user)
        elif k < 6:
            put(ts, c, "Sign-in accepted", src, host + "-sso", user)
        elif k == 6:
            put(ts, c, "Sign-in failed", src, host + "-sso", user)
        elif k == 7:
            put(ts, c, "Guest denied", src, "admin-01", "guest", port=443)
        elif k == 8:
            put(ts, c, "Guest allowed", src, "172.16.2.66", "guest", port=80)
        elif k == 9:
            put(
                ts,
                c,
                "Transfer",
                src,
                "files-02",
                user,
                mb=r.randint(2, 63),
                seconds=r.randint(2, 135),
            )
        else:
            put(ts, c, "Service healthy", src, host + "-gw")

    def signal(ts, c, index, i):
        prefix = ["mb", "sy"][c]
        src = f"192.0.2.{i + 10}"
        user = f"staff.{42 + i}"
        if index == 0:
            for j in range(5):
                put(ts - 125 + 24 * j, c, "Sign-in failed", src, prefix + "-sso", user)
            put(ts, c, "Sign-in accepted", src, prefix + "-sso", user)
        if index == 1:
            put(
                ts,
                c,
                "Guest allowed",
                f"172.16.{c}.{i + 41}",
                prefix + "-admin",
                "guest",
                port=443,
            )
        if index == 2:
            put(ts, c, "Role granted", src, prefix + "-directory", user, approved=False)
        if index == 3:
            put(
                ts,
                c,
                "Transfer",
                f"172.16.{c}.{i + 30}",
                prefix + "-files",
                user,
                mb=630 + i * 23,
                seconds=350 + i,
            )
        if index == 4:
            put(
                ts,
                c,
                "Heartbeat gap",
                f"172.16.{c}.2",
                prefix + "-collector",
                missed=i % 5 + 3,
            )

    volumes = [
        26,
        38,
        27,
        48,
        56,
        36,
        19,
        12,
        17,
        9,
        14,
        19,
        15,
        31,
        48,
        73,
        62,
        104,
        68,
        83,
        126,
        77,
        104,
        81,
    ]
    for i, v in enumerate(volumes):
        for c in range(2):
            for _ in range(v if c == 0 else int(v * r.uniform(0.37, 0.89))):
                background(end - (24 - i) * 3600 + r.randint(1, 3599), c)
    pattern = [0, 1, 3, 4, 2, 3, 1, 4, 3, 0, 2, 3, 1, 4, 3, 2, 1, 0]
    minutes = [
        1368,
        1211,
        1100,
        977,
        882,
        725,
        668,
        490,
        439,
        356,
        300,
        260,
        186,
        114,
        76,
        44,
        17,
        3,
    ]
    for i, (idx, m) in enumerate(zip(pattern, minutes)):
        signal(end - m * 60 - 8, (i // 2 + i) % 2, idx, i)
    if replay:
        for i in range(24):
            for j in range(6):
                background(end + i * 180 + j * 30 + 1, j % 2)
            signal(end + (i + 1) * 180, i % 2, [1, 0, 4, 3, 2][i % 5], i + 20)
    return sorted(events, key=lambda x: x["ts"])


def benchmark():
    # Labels are set by the scenario designer, independently of rule output.
    cases = []
    for i in range(32):
        bad = i < 12
        attempts = (
            [7, 5, 6, 3, 8, 9, 9, 5, 6, 10, 12, 7] + [6, 5, 4, 4, 3, 2, 1, 1, 1, 1] * 2
        )[i]
        events = [
            dict(
                id=str(n),
                ts=9000 + n * 9,
                user="example",
                src="192.0.2.17",
                campus="Mbombela",
                host="id",
                kind="Sign-in failed",
            )
            for n in range(attempts)
        ]
        events.append(dict(events[0], ts=9130, id="end", kind="Sign-in accepted"))
        cases.append((bad, bool(detect(events))))
    tp, fp, fn, tn = [
        cases.count(pair)
        for pair in [(True, True), (False, True), (True, False), (False, False)]
    ]
    return dict(tp=tp, fp=fp, fn=fn, tn=tn)


if __name__ == "__main__":
    records = sample(replay=True)
    data = dict(
        end=END,
        events=records,
        alerts=detect(records),
        rules=RULES,
        benchmark=benchmark(),
    )
    (Path(__file__).resolve().parents[1] / "demo.json").write_text(
        json.dumps(data, separators=(",", ":"))
    )
    print(len(records), len(data["alerts"]), data["benchmark"])
