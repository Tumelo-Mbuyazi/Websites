# WaterDiary

[Open the water log](https://tumelo-mbuyazi.github.io/Websites/WaterDiary/)

A household can keep a record of interruptions, save municipal reference numbers and write a follow-up without searching through old messages.

![Water interruption timeline and report](../docs/screenshots/1366-WaterDiary.jpg)

## Try an example

1. Choose **Try sample timeline**. One interruption lasted three hours and a second one started two hours ago.
2. Choose **Ongoing**. Only the second entry appears in the report. Mark it **Restored now** when water returns.
3. Choose **All entries** and review the combined report. Copy it, print it or download a text file. The app never sends the letter.

## How the timeline works

[timeline.js](timeline.js) sorts entries by start time. If a household reports one interruption from 08:00 to 11:00 and another from 10:00 to 12:00 on the same date, the total is four hours. The hour from 10:00 to 11:00 counts once. A date filter limits the total to the overlap with that period and keeps the original dates in the report.

Times use South African Standard Time. Use one household per browser. The records are local to that browser and can be lost when clearing site data. Export a CSV before changing devices. The log works offline after its first successful load and service worker installation.

[Calculation checks](../tests/calculations.mjs) · [Development notes](../docs/development.md)
