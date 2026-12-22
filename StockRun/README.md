# StockRun

[Open the restock planner](https://tumelo-mbuyazi.github.io/Websites/StockRun/)

A small shop might need milk, maize meal and soap on the same day, with only R500 available for the trip. StockRun turns a shelf count and pack prices into a purchase list.

![Restock planner with a R500 budget](../docs/screenshots/1366-StockRun.jpg)

## Try a supplier trip

1. Choose **Try sample shop** on an empty shelf and set the budget to R500.
2. The supplier list includes two packs of maize meal at R136 each, one pack of milk at R96 and one pack of soap at R66. The total is R434, leaving R66.
3. Change the budget to R95. Only the soap fits. Confirm the purchase to add six bars to the shelf and leave R29. Check the timestamped entry in **Trip history**.
4. Use **Undo last change** to restore the previous counts and cash. Export a supplier list or purchase history as a CSV.

## How the calculation works

[plan.js](plan.js) works in cents. It divides the shortage by the pack size, rounds up and prioritises the lowest ratio of current units to target units. Each round offers one pack of each affordable product. This rule can leave money unspent. It does not predict future demand or maximise profit.

[app.js](app.js) saves the shelf, purchase and remaining budget in one browser storage update. **Receive pack** updates only the shelf for purchases already recorded elsewhere. The planner works offline after the first successful load and service worker installation. Keep exports before clearing site data.

[Calculation checks](../tests/calculations.mjs) · [Development notes](../docs/development.md)
