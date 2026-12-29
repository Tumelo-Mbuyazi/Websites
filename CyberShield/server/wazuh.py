"""Local file adapter for synthetic Wazuh-style authentication alerts.

Read newline-delimited JSON. Export only fields needed by the campus lab.
No network access, API tokens or raw messages are required.
"""

import argparse
import json
import sys
from datetime import datetime

from .detection import CAMPUSES, Event


def normalise(record, campus):
    groups = record["rule"]["groups"]
    if "authentication_failed" in groups:
        kind = "Sign-in failed"
    elif "authentication_success" in groups:
        kind = "Sign-in accepted"
    else:
        return None
    detail = record["data"]
    stamp = datetime.fromisoformat(record["timestamp"])
    if stamp.tzinfo is None:
        raise ValueError("timestamp must include UTC offset")
    return Event(
        id="w-" + str(record["id"]),
        ts=int(stamp.timestamp()),
        kind=kind,
        campus=campus,
        host=record["agent"]["name"],
        src=detail["srcip"],
        user=detail["dstuser"],
    ).model_dump(mode="json", exclude_none=True)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("campus", choices=CAMPUSES)
    args = cli.parse_args()
    batch = []
    for i, line in enumerate(sys.stdin, 1):
        if not line.strip():
            continue
        try:
            item = normalise(json.loads(line), args.campus)
        except (KeyError, ValueError, TypeError):
            raise SystemExit(f"Invalid authentication record on line {i}") from None
        if item:
            batch.append(item)
        if len(batch) > 500:
            raise SystemExit("Split batches into 500 or fewer authentication events")
    if not batch:
        raise SystemExit("No supported authentication records")
    print(json.dumps(dict(events=batch)))
