# QueueLens

[Open the IT support report](https://tumelo-mbuyazi.github.io/Websites/QueueLens/)

A service desk manager can compare the time teams take to answer new requests. The dashboard uses 360 simulated tickets across twelve weeks. Each ticket has a queue, a first response time and a deadline.

![First response times and queue breakdown](../docs/screenshots/1366-QueueLens.jpg)

## Take over a ticket

[Open ticket #1](https://tumelo-mbuyazi.github.io/Websites/QueueLens/?week=1&ticket=1#tickets) to see why first replies and follow-ups need separate clocks. The first reply took 43 minutes, within the 90-minute target. The technician promised an update by 14:30. At the 14:45 handover, it is already 15 minutes overdue.

- Select a subject to see the technician, attempted fixes, last message, next promised update and an internal next step.
- Filter for overdue updates, updates due within 30 minutes, later promises or tickets with no time agreed. A promise due exactly at handover reads **Due now**.
- Copy a filtered queue or an individual ticket link. Search text and case notes stay out of both URLs. The ticket export includes the promised time and status. It omits messages and notes.
- Use **Reset** to clear all filters.

[Handover examples](handover.js) are fictional browser-side snapshots at 14:45 South African Standard Time on each ticket’s day. Dates and times do not advance. The demo sends no reminders and changes no database records. The charts measure first responses independently.

## Investigate a slow response

1. Open **Access**. Its first response target is 60 minutes.
2. Select a weekly bar and choose **Late only** under Ticket details. Compare each wait with the target.
3. Use **Export tickets** for the matching records. **Export CSV** at the top exports totals for the selected queue and period.
4. **Copy report link** keeps the week, queue, period, response status and follow-up filter. Free-text searches stay in the current browser.

## How to check the figures

Of the 360 tickets, 81 missed their deadlines. The on-time rate is 279 ÷ 360, or 77.5%. A reply exactly on the deadline counts as on time. The overall average is the sum of response minutes divided by the total ticket count. This gives each ticket equal weight when queue sizes differ.

[The database script](../database/portfolio.sql) creates the sample and the weekly SQL view. The report loads sample rows from PostgreSQL. [data.js](data.js) reproduces that sample in the browser and supplies the same figures when the database is unavailable. The data source is shown beside the report controls.

[Calculation checks](../tests/calculations.mjs) · [Development notes](../docs/development.md)
