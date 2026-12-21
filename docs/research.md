# Two problems behind the portfolio

These prototypes draw on published South African research and a review of existing services. The product ideas still need testing with shopkeepers and households. The sample records are fictional.

## StockRun · buying stock with limited cash

The [Sekulula Spaza Express study](https://www.institut.veolia.org/sites/g/files/dvc2551/files/document/2016/05/factsreports-3682-special-issue-12-last-mile-delivery-in-low-income-communities-the-sekulula-spaza-express-experiment-in-south-africa.pdf#page=4) describes shopkeepers hiring transport or leaving the shop to buy stock. It is historical evidence of the workflow. Costs in that study should not be used as current prices.

[SpazaStock](https://www.kasalatechnologies.co.za/en/products/spazastock) already offers offline inventory and sales tools. StockRun focuses on a smaller decision before a supplier trip. Given today's cash and wholesale pack sizes, which packs fit and which have to wait?

- Count loose units and enter supplier prices in rand. The calculator uses integer cents and rounds shortages up to complete packs.
- Start with the lowest stock-to-target ratio and offer each eligible item one pack per round. The list shows deferred packs so a retailer can see the cost of the budget limit.
- The rule can leave cash unspent. It does not optimise for demand, profit or shelf life. The user sets targets and reserves transport money separately.

**Next field test** — Ask shopkeepers to reproduce a recent trip from a receipt, compare the suggested list with their actual purchases and explain each substitution. Measure time to prepare a list and how often the suggested priorities need manual changes.

## WaterDiary · following up on recurring interruptions

[Stats SA’s 2025 General Household Survey, figure 9.6](https://www.statssa.gov.za/publications/P0318/P03182025.pdf#page=43) reports a 55.7% figure for Mpumalanga for interruptions lasting at least two days among households in the survey’s piped-water measure. This is provincial evidence. It does not measure an individual neighbourhood’s reliability.

[George Municipality’s reporting guide](https://www.george.gov.za/notices/logging-a-fault-on-your-my-smart-city-george-app/) asks users to keep their reference number. [Mbombela customer care](https://www.mbombela.gov.za/customer-care/) provides contact channels. Reporting procedures vary by municipality. WaterDiary lets a resident keep one household history alongside whichever reporting channel they use.

- Enter the time water stopped, add the reference later and mark the supply restored.
- Merge overlapping intervals to count elapsed time once. Keep individual reports intact for follow-up.
- Review the draft before copying it. The app never submits a report or confirms a municipal response.

**Next field test** — Give residents three overlapping reports and a missing reference. Ask them to reconstruct the timeline on a phone without signal. Measure duration errors, reference retrieval time and whether they understand that they still need to contact their provider.

## Storage and test coverage

Both apps use a scoped service worker after first load and keep records in local storage. They have no cloud backup, automatic syncing or account recovery. A shared browser is a shared record book. Export CSV before clearing site data. An export is a readable copy and cannot currently be imported.

[Calculation tests](../tests/calculations.mjs) cover pack limits, budget invariants and overlapping reports. [Browser tests](../tests/features.py) exercise the two apps offline after the initial load.
