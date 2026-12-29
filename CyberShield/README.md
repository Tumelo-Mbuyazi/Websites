# CyberShield

[Open the interactive SOC lab](https://tumelo-mbuyazi.github.io/Websites/CyberShield/) · [Portfolio](https://tumelo-mbuyazi.github.io/Websites/#work) · [Campus network model](../LabWorks/)

**Five sign-in failures. One success. Should an analyst escalate?** CyberShield is a defensive security operations centre (SOC) lab for two fictional campus networks. Follow the evidence from an event to a detection, an analyst decision and a handover report.

[![CyberShield campus exercise with time series, open alert count and sign-in case](docs/cover.svg)](https://tumelo-mbuyazi.github.io/Websites/CyberShield/)

## Try a case in two minutes

1. Open **CS-4956** at the top of Recent alerts. Compare the account, source and destination across all six records. The five failures and one success span 125 seconds.
2. Choose **Investigating**. Record the evidence and what you would verify with the account owner. A successful sign-in alone cannot confirm who signed in.
3. Save the decision, review the audit trail, reopen the case and download the incident PDF. [Compare an example handover](docs/investigation.md).
4. Use Play to advance the fictional feed, then filter by campus or time. Reset restores the original exercise and clears your demo notes.

The initial window contains 1,956 records and 18 alerts. Two are closed, four are being investigated and twelve are new. All names, records and events are synthetic. No university systems are connected.

## Two ways to run

| Capability | GitHub Pages | Local service |
| --- | --- | --- |
| Data | Precomputed Python output with 24 replay batches | SQLite or PostgreSQL, import through the admin event log |
| Analyst work | Browser storage for one visitor | Shared cases, ownership, version checks and database history |
| Identity | Demo analyst, no credentials | Password and time-based authenticator code, viewer / analyst / admin |
| Updates | Three simulation minutes per seven seconds on Play | Five-second polling of the latest 24 hours |
| Reports | Summary by campus and time or individual case PDF | Same React interface with local data |

### Run the full app locally

Use Python 3.12 and a virtual environment. The frontend is already built. From the Websites repository run the following in a terminal.

```sh
cd CyberShield
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m server.manage user analyst analyst
python -m server.manage user operator admin
python -m server.manage seed
python -m uvicorn server.app:create_app --factory --host 127.0.0.1 --port 8000 --workers 1
```

Enter a separate password of at least twelve characters for each account. Add the displayed setup key to a time-based authenticator privately. Sign in at [localhost](http://127.0.0.1:8000/) with a fresh code. The viewer role can review and export records, analysts can also update cases, and admins can additionally import events. Create a read-only account with `python -m server.manage user reader viewer`.

The default SQLite file lives outside the checkout in `~/.cybershield/lab.db`. Seed only an empty store. Seed records age out of the dashboard after 24 hours. Use a new database or import new events for another exercise. Keep the host clock accurate. All displayed times are South African Standard Time (UTC+2).

### Optional PostgreSQL setup with Docker Compose

Set a unique, random hex password before starting. Store the value privately if you want to reuse the same database volume.

```sh
export CS_DB_PASSWORD="$(python3 -c 'import secrets; print(secrets.token_hex(32))')"
docker compose build
docker compose run --rm app python -m server.manage user analyst analyst
docker compose run --rm app python -m server.manage user operator admin
docker compose run --rm app python -m server.manage seed
docker compose up -d
```

Open the same local URL. Stop with `docker compose down`. The named volume retains the records. For a separate PostgreSQL installation, set `DATABASE_URL` with the SQLAlchemy `postgresql+psycopg` driver before running the management commands and app.

## Importing events

Use the **local admin** account and choose **Event log → Import JSON**. Generate a fictional guest policy event with a current Unix timestamp.

```sh
python - <<'PY' > /tmp/campus-example.json
import time, json, uuid
print(json.dumps({"events": [{
    "id": uuid.uuid4().hex, "ts": int(time.time()), "campus": "Siyabuswa",
    "src": "192.0.2.30", "host": "sy-files", "user": "guest",
    "kind": "Guest allowed", "port": 443
}]}))
PY
```

Select the generated file. An allowed guest connection to that internal destination raises NET-02. Change the host to `172.16.2.66` and port to `80` with a fresh event ID to exercise the noticeboard exception. Only submit fictional, normalised internal guest records to this detector.

The [event schema](server/detection.py) validates up to 500 records per batch, with unique IDs and timestamps within the preceding day. The request limit is 512 KiB. A duplicate rejects the entire batch. All fields are structured. Do not submit passwords, personal information or raw system logs.

An optional [offline adapter](server/wazuh.py) converts Wazuh-style authentication records from a synthetic JSON Lines export. It expects an ID, timestamp with UTC offset, agent name, source IP, destination user and an authentication_failed or authentication_success rule group. Unsupported groups are skipped. There is no live Wazuh agent or manager connection.

```sh
python -m server.wazuh Mbombela < synthetic-alerts.jsonl > /tmp/campus-auth.json
```

## Architecture and detection logic

```mermaid
flowchart TD
    S["Campus fixtures"] --> D["Python detectors"]
    W["Offline auth adapter"] --> I["Admin import"]
    I --> V["Event validation"]
    V --> D
    D --> J["Static replay JSON"]
    D --> DB["SQLite or PostgreSQL"]
    J --> P["Public React demo"]
    P --> L["Browser decisions"]
    DB <--> A["FastAPI and access checks"]
    A <--> C["Local React console"]
    C --> R["PDF reports"]
    P --> R
```

| Rule | Evidence | Review priority |
| --- | --- | --- |
| ID-01 | Five failed sign-ins followed by success within 300 seconds, grouped by campus, host, source and account | Critical |
| NET-02 | Allowed guest access outside the lab noticeboard exception | High |
| IAM-03 | Privileged role grant without recorded approval | High |
| ML-04 | Transfer over 120 MB with negative Isolation Forest decision score | Medium |
| OPS-05 | At least three missed collector heartbeats | Low |

The [LabWorks model](../LabWorks/) uses VLAN 70 for guests and VLAN 60 for staff. CyberShield uses the same two campus names and noticeboard policy. It never sends test traffic.

**Evaluation.** For ID-01, 32 labelled fictional sequences produced 11 true positives, 16 true negatives, 4 false positives and 1 missed case. Precision was 73.3% and recall was 91.7%. These numbers describe the hand-designed exercise only. Several legitimate sequences include repeated user errors. One labelled suspicious sequence has just three failures. The [evaluation](server/sample.py) exposes these tradeoffs directly.

ML-04 uses size and duration, with a fixed seed and 600 synthetic baseline observations. It can flag approved backups. It has no measured production accuracy.

## Development and verification

```sh
python -m pip install -r requirements-dev.txt
python -m pytest -q
python -m server.sample
npm ci
npm run build
npm test
```

Use Node 22 or later. The Python generator rebuilds demo.json and the five-second service poll runs only in local service mode. On a compatible Linux x86-64 host, `TEST_POSTGRES=1 python -m pytest -q` starts a temporary PostgreSQL instance for the same service tests. The [portfolio browser tests](../tests/browser.py) cover desktop and phone investigation, persistence, reset and PDF download.

## Boundaries

This is a training project for synthetic events. Run the API as one worker on loopback. It uses Argon2id password hashes, expiring HTTP-only session cookies, single-use TOTP steps, server-side roles, request validation and an application audit trail. Database operators can change stored history. The service keeps authenticator secrets in its private database, tracks throttling in process memory and returns the most recent 1,000 history entries. Keep the database private. Alerts retain the original detection evidence when later records arrive. Security hardening, protected key storage, retention, tamper-evident logging and live collector integrations require separate work before any operational use.

Created for Tumelo Mbuyazi’s portfolio with AI assistance. [Third-party notices](docs/notices.txt).
