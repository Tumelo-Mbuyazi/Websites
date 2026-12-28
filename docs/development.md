# Development notes

## Scope and authorship

This portfolio was built with AI assistance. That work included code and design for StockRun, WaterDiary, QueueLens and Mahenyeni, improvements to the other web projects, database integration, documentation and automated tests. The portfolio portrait is an AI edit of Tumelo Mbuyazi’s own photograph.

The browser previews of FarmLink and the fuel calculator illustrate selected interactions from the separate Java projects. The public Mahenyeni catalogue cannot access the owner's dashboard, customer orders or purchase costs. Its backend has its own [setup guide](../Mahenyeni/README.md).

## Design decisions

- [StockRun](../StockRun/) keeps the shelf list separate from a purchase. Editing a stock count never spends cash. Confirming a proposed trip records that purchase and updates both the shelf and the budget.
- [WaterDiary](../WaterDiary/) keeps records in one browser. A resident can save the follow-up, check the text and choose who receives it.
- [QueueLens](../QueueLens/) uses a reproducible sample for local development. Its response totals can be checked against the underlying ticket list and the SQL view.

[Research and proposed field tests](research.md) cover the original shop and household use cases. The tools have sample scenarios and automated checks. No customer adoption or field validation is claimed.

## Type and images

The site serves DM Sans, Instrument Serif, Manrope, Plus Jakarta Sans and IBM Plex Sans locally. The corresponding licence files are in [assets/fonts](../assets/fonts/). The project gallery includes browser captures, original FinLink Flutter screenshots and mobile design concepts for FarmLink, FuelSure and HustleFix. FuelSure adapts a JavaFX project and HustleFix illustrates the job board. The car and the gardener on the HustleFix home screen are AI-generated. The new mockups use [Lucide icons](../assets/lucide-LICENSE.txt).

The galleries share [FarmLink’s viewer](../FarmLink/gallery.js) and [base layout](../FarmLink/gallery.css). The [gallery styles](../shared/css/screens.css) add project colours. The portfolio dialog and FuelSure page share a [quote calculator](../FuelSure/quote.js).
