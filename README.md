# Tumelo Mbuyazi · Software development portfolio

[Explore the portfolio](https://tumelo-mbuyazi.github.io/Websites/) · [Browser tests](https://github.com/Tumelo-Mbuyazi/Websites/actions/workflows/browser.yml)

Four web apps built with HTML, CSS, JavaScript and Supabase. The portfolio includes a browser fuel calculator and an order walkthrough alongside the JavaFX and Android source links. AI assistance was used for the redesign, backend integration, tests and QueueLens.

| Live app | Try it | Code |
| --- | --- | --- |
| [QueueLens](https://tumelo-mbuyazi.github.io/Websites/QueueLens/) | Filter 360 synthetic IT tickets by queue and period. Select a week, share the filtered report and export a CSV. | [SQL](database/portfolio.sql) · [Dashboard](QueueLens/report.js) |
| [HustleFix](https://tumelo-mbuyazi.github.io/Websites/HustleFix/) | Sort by budget, save a job or post a task from a demo account. In a different browser session, apply as another user. The poster can review messages in My dashboard. | [Job board](HustleFix/board.js) |
| [Helping Paws](https://tumelo-mbuyazi.github.io/Websites/Helping%20Paws/) | Try the match quiz, shortlist a dog, prepare a private enquiry draft and download it. No real shelter receives messages. | [Enquiries](Helping%20Paws/helping-paws.js) |
| [Delicious Discoveries](https://tumelo-mbuyazi.github.io/Websites/Delicious-Discoveries/) | Search by ingredient, print a recipe and save favourites across sessions. | [Recipe browser](Delicious-Discoveries/recipes.js) |

## Navigation and accessibility

The three browsing apps rotate featured photos every five seconds. Use the arrow controls to move manually or pause the slideshow. Reduced motion preferences turn autoplay off. The footers link to each project and its main actions. Saved job shortcuts and recipe shopping lists stay in the browser. The cooking guide and fuel calculator are local interactions.

## How it works

GitHub Pages serves static assets from the gh-pages branch. Guest actions use local storage. A signed-in session uses the Supabase REST API and a short-lived token in session storage. Guest and account data stay separate. Only signed-in members can see shared job posts. Sample jobs are practice items.

Use a fictional username and a unique demo password. No email is collected and there is no password recovery. The [registration function](supabase/functions/register/index.ts) assigns internal identifiers under a reserved domain. Registration is limited to 40 attempts per project hour. This is a portfolio demo. Keep personal information out of posts, messages and drafts.

The [database policies](database/portfolio.sql) restrict bookmarks and drafts to their owners. Applications are visible to applicants and the corresponding job owner. Closing a post removes its applications. The public analytics view reads a deterministic sample dataset. The homepage chart uses a snapshot of its weekly totals.

## Development

Run these commands from the repository root with Python 3 in a virtual environment.

```sh
python3 -m http.server 8310 --bind 127.0.0.1
```

Open [the local site](http://127.0.0.1:8310/). In another terminal, run the guest checks at phone and desktop widths.

```sh
python3 -m pip install playwright==1.51.0
python3 -m playwright install chromium --only-shell
python3 tests/browser.py
```

For an independent backend, run database/portfolio.sql and database/signup.sql in order in a new Supabase project. Deploy the register Edge Function with JWT verification enabled and configure the allowed origin. Replace only the project URL and public browser keys in backend.js. Keep privileged credentials inside the Edge runtime. The [access checks](database/check_access.sql) run with temporary SQL fixtures inside a transaction that rolls back. The separate account test creates a dedicated test identity, so use a disposable environment or clean up its exact fixture after running.
