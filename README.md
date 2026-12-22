# Tumelo Mbuyazi · Software development portfolio

[Visit the portfolio](https://tumelo-mbuyazi.github.io/Websites/) · [Browser tests](https://github.com/Tumelo-Mbuyazi/Websites/actions/workflows/browser.yml) · [Development notes](docs/development.md)

My web projects include a South African general store, a local jobs marketplace, a meal planner and an adoption directory. The portfolio also includes a walkthrough of a FarmLink order and a working fuel calculator.

## Featured projects

| Project | Try it | Source |
| --- | --- | --- |
| [Mahenyeni](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/) | Browse products and save favourites. The public catalogue has checkout disabled. The full store supports quotes, stock reservations, deliveries and supplier records. | [Store](Mahenyeni/) · [Inventory](Mahenyeni/supabase/06-inventory.sql) |
| [FarmLink](https://tumelo-mbuyazi.github.io/Websites/#work) | Follow a sample order or [explore nine Android design previews](https://tumelo-mbuyazi.github.io/Websites/FarmLink/). | [Android project](https://github.com/Tumelo-Mbuyazi/FarmLink) |
| [HustleFix](https://tumelo-mbuyazi.github.io/Websites/HustleFix/) | Estimate pay after transport and materials. Signed-in users can post local jobs and manage applications. | [Job board](HustleFix/board.js) |
| [Fuel Management](https://tumelo-mbuyazi.github.io/Websites/#work) | Try a fuel quote with your own litres, price and discount. | [JavaFX project](https://github.com/Tumelo-Mbuyazi/Fuel-Management-Application) |
| [Delicious Discoveries](https://tumelo-mbuyazi.github.io/Websites/Delicious-Discoveries/) | Plan a week’s meals and turn the ingredients into a shopping list. | [Meal planner](Delicious-Discoveries/planner.js) |
| [Helping Paws](https://tumelo-mbuyazi.github.io/Websites/Helping%20Paws/) | Compare fictional dog profiles and save a private enquiry draft. | [Enquiries](Helping%20Paws/helping-paws.js) |

## Tools

| Tool | Example | Code and guide |
| --- | --- | --- |
| [StockRun](https://tumelo-mbuyazi.github.io/Websites/StockRun/) | Plan a R500 supplier trip, record a purchase and check the new stock and remaining cash. | [Buying rules](StockRun/) |
| [WaterDiary](https://tumelo-mbuyazi.github.io/Websites/WaterDiary/) | Total the time without water, find missing reference numbers and download a follow-up letter. | [Timeline](WaterDiary/) |
| [QueueLens](https://tumelo-mbuyazi.github.io/Websites/QueueLens/) | Compare first replies across 360 simulated tickets. [Open a handover](https://tumelo-mbuyazi.github.io/Websites/QueueLens/?week=1&ticket=1#tickets) to check a promised update. | [Report](QueueLens/) · [SQL](database/portfolio.sql) |

## Project gallery

[![Tumelo Mbuyazi portfolio](docs/screenshots/1366-home.jpg)](https://tumelo-mbuyazi.github.io/Websites/)

| Mahenyeni | HustleFix |
| --- | --- |
| [![Mahenyeni catalogue](docs/screenshots/1366-Mahenyeni.jpg)](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/) | ![Job and budget filters](docs/screenshots/1366-HustleFix.jpg) |
| **Delicious Discoveries** | **Helping Paws** |
| ![Recipe collection](docs/screenshots/1366-Delicious-Discoveries.jpg) | ![Adoption shortlist](docs/screenshots/1366-Helping-Paws.jpg) |
| **StockRun** | **WaterDiary** |
| ![Stock and supplier list](docs/screenshots/1366-StockRun.jpg) | ![Interruption timeline and letter](docs/screenshots/1366-WaterDiary.jpg) |
| **QueueLens** | **Mobile previews** |
| ![IT response times](docs/screenshots/1366-QueueLens.jpg) | [Portfolio](docs/screenshots/375-home.jpg) · [Mahenyeni](docs/screenshots/375-Mahenyeni.jpg) · [Recipes](docs/screenshots/375-Delicious-Discoveries.jpg) · [StockRun](docs/screenshots/375-StockRun.jpg) · [WaterDiary](docs/screenshots/375-WaterDiary.jpg) · [QueueLens](docs/screenshots/375-QueueLens.jpg) |

### FarmLink

[![FarmLink Android design previews for the farmer dashboard, sign-in and market](FarmLink/screens/cover.webp)](https://tumelo-mbuyazi.github.io/Websites/FarmLink/)

## Code organisation

Each app has its own entry point and logic. The [recipe catalogue](Delicious-Discoveries/catalogue.js), [recipe browser](Delicious-Discoveries/recipes.js) and [meal planner](Delicious-Discoveries/planner.js) share the original images. Older recipe links redirect to the corresponding views.

- [Shared JavaScript](shared/js) handles navigation, API requests and browser storage.
- [Shared styles](shared/css) cover layouts and controls. Individual projects can extend them.
- [SQL](database) and [server functions](supabase/functions) support the hosted features.
- [Tests](tests) include browser journeys and calculation checks. Run `npm test` with Node.js 22 or later for the calculation checks. No npm packages are required.

## Navigation and accessibility

HustleFix and Helping Paws rotate featured photos every five seconds. Use the arrow controls to move manually or pause the slideshow. Reduced motion preferences turn autoplay off. The homepage opens with six featured projects. Select Tools to find StockRun, WaterDiary and QueueLens. Saved job shortcuts and recipe shopping lists stay in the browser. The cooking guide and fuel calculator are local interactions.

## How it works

GitHub Pages serves static assets from the gh-pages branch. Guest actions use local storage. A signed-in session uses the Supabase REST API and a short-lived token in session storage. Guest and account data stay separate. Only signed-in members can see shared job posts. Sample jobs are practice items.

Use a fictional username and a unique demo password. No email is collected and there is no password recovery. The [registration function](supabase/functions/register/index.ts) assigns internal identifiers under a reserved domain. Registration is limited to 40 attempts per project hour. This is a portfolio demo. Keep personal information out of posts, messages and drafts.

The [database policies](database/portfolio.sql) restrict bookmarks and drafts to their owners. Applications are visible to applicants and the corresponding job owner. Closing a post removes its applications. QueueLens reads simulated tickets from PostgreSQL and includes an equivalent sample for local use.

## Local development

Run these commands from the repository root with Python 3 in a virtual environment.

```sh
python3 -m http.server 8310 --bind 127.0.0.1
```

Open [the local site](http://127.0.0.1:8310/). In another terminal, run the guest checks at phone and desktop widths.

```sh
python3 -m pip install playwright==1.51.0
python3 -m playwright install chromium --only-shell
python3 tests/browser.py
python3 tests/design.py
python3 tests/features.py
```

For an independent backend, run database/portfolio.sql and database/signup.sql in order in a new Supabase project. Deploy the register Edge Function with JWT verification enabled and configure the allowed origin. Replace only the project URL and public browser keys in shared/js/backend.js. Keep privileged credentials inside the Edge runtime. The [access checks](database/check_access.sql) run with temporary SQL fixtures inside a transaction that rolls back. The separate account test creates a dedicated test identity, so use a disposable environment or clean up its exact fixture after running.
