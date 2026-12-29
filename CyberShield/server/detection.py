"""Five defensive detectors. Only supplied records are inspected."""

import random
from collections import defaultdict, deque
from functools import lru_cache
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, IPvAnyAddress, model_validator
from sklearn.ensemble import IsolationForest

CAMPUSES = ("Mbombela", "Siyabuswa")
RULES = {
    "ID-01": [
        "Sign-in after repeated failures",
        "Critical",
        "Five or more failed sign-ins within five minutes followed by a success on the same campus, account, source and host.",
        "Confirm the sign-in with the account owner through a separate channel. Escalate unrecognised sessions to the identity team.",
    ],
    "NET-02": [
        "Guest access outside policy",
        "High",
        "A guest connection was allowed to a restricted internal service. The campus noticeboard on HTTP is an approved exception.",
        "Check the guest VLAN policy and the destination owner. Compare with the approved noticeboard exception.",
    ],
    "IAM-03": [
        "Unapproved role change",
        "High",
        "A privileged role was granted without a recorded approval.",
        "Check the change ticket with the system owner. Request a review of the account’s privileges.",
    ],
    "ML-04": [
        "Unusual outbound transfer",
        "Medium",
        "An Isolation Forest flagged an unusual transfer above 120 MB using size and duration. The baseline contains synthetic office traffic.",
        "Check the scheduled job list and confirm the destination. A scheduled backup can also trigger this alert.",
    ],
    "OPS-05": [
        "Sensor heartbeat missed",
        "Low",
        "A collector reported at least three consecutive missed heartbeats.",
        "Check for scheduled maintenance and confirm that forwarding resumes.",
    ],
}


class Event(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    id: str = Field(pattern=r"^[\w.-]{1,48}$")
    ts: int = Field(ge=1, le=4102444800, strict=True)
    campus: Literal["Mbombela", "Siyabuswa"]
    kind: Literal[
        "Sign-in failed",
        "Sign-in accepted",
        "Guest allowed",
        "Guest denied",
        "Role granted",
        "Transfer",
        "Heartbeat gap",
        "Service healthy",
        "Web request",
    ]
    src: IPvAnyAddress
    host: str = Field(pattern=r"^[\w.-]{1,80}$")
    user: str = Field(default="system", pattern=r"^[\w.@-]{1,64}$")
    mb: float | None = Field(default=None, ge=0, le=1000000)
    seconds: int | None = Field(default=None, ge=1, le=86400)
    missed: int | None = Field(default=None, ge=0, le=10000)
    approved: bool | None = Field(default=None, strict=True)
    port: int | None = Field(default=None, ge=1, le=65535)

    @model_validator(mode="after")
    def details(self):
        if self.kind == "Transfer" and (self.mb is None or not self.seconds):
            raise ValueError("Supply mb and seconds")
        if self.kind == "Role granted" and self.approved is None:
            raise ValueError("Supply approval")
        if self.kind == "Heartbeat gap" and self.missed is None:
            raise ValueError("Supply missed")
        if self.kind.startswith("Guest") and not self.port:
            raise ValueError("Supply port")
        if self.kind.startswith("Sign-in") and "user" not in self.model_fields_set:
            raise ValueError("Supply account")
        return self


@lru_cache
def baseline():
    r = random.Random(855)
    data = [[r.uniform(0.1, 75), r.uniform(2, 180)] for _ in range(600)]
    return IsolationForest(n_estimators=100, contamination=0.02, random_state=5).fit(
        data
    )


def detect(events):
    failures = defaultdict(deque)
    alerts = []
    large = [e for e in events if e["kind"] == "Transfer" and e["mb"] > 120]
    scores = {}
    if large:
        values = baseline().decision_function([[e["mb"], e["seconds"]] for e in large])
        scores = {e["id"]: round(float(v), 5) for e, v in zip(large, values)}
    for e in sorted(events, key=lambda item: item["ts"]):
        kind = e["kind"]
        chain = []
        rule = None
        explanation = ""
        if kind.startswith("Sign-in"):
            failed = failures[e["campus"], e["host"], e["user"], e["src"]]
            while failed and e["ts"] - failed[0]["ts"] > 300:
                failed.popleft()
            if kind == "Sign-in failed":
                failed.append(e)
            else:
                if len(failed) >= 5:
                    rule = "ID-01"
                    chain = [item["id"] for item in failed]
                    explanation = f"{len(chain)} failures and a successful sign-in in {e['ts'] - failed[0]['ts']} seconds for {e['user']}."
                failed.clear()
        elif kind == "Guest allowed" and (e["host"], e["port"]) != ("172.16.2.66", 80):
            rule = "NET-02"
            explanation = f"Guest VLAN 70 reached {e['host']} on port {e['port']}."
        elif kind == "Role granted" and not e["approved"]:
            rule = "IAM-03"
            explanation = f"No approval was recorded for the role granted to {e['user']} on {e['host']}."
        elif kind == "Transfer" and scores.get(e["id"], 0) < 0:
            rule = "ML-04"
            explanation = f"{e['mb']:g} MB in {e['seconds']} seconds. Model decision score {scores[e['id']]} (below zero)."
        elif kind == "Heartbeat gap" and e["missed"] >= 3:
            rule = "OPS-05"
            explanation = f"{e['host']} missed {e['missed']} heartbeat checks."
        if rule:
            alerts.append(
                dict(
                    id="CS-" + e["id"],
                    ts=e["ts"],
                    rule=rule,
                    campus=e["campus"],
                    src=e["src"],
                    host=e["host"],
                    user=e["user"],
                    reason=explanation,
                    evidence=chain + [e["id"]],
                )
            )
    return alerts
