# Tumelo Mbuyazi · Web portfolio

Three responsive front-end projects built with HTML, CSS and JavaScript. [Open the live portfolio](https://tumelo-mbuyazi.github.io/Websites/) and choose a project.

| Project | Try this | Implementation |
| --- | --- | --- |
| [HustleFix](https://tumelo-mbuyazi.github.io/Websites/HustleFix/) | Search for a tap repair, apply to a sample job, then check the dashboard. Post your own task with a budget in rand. | Form validation, job filtering and local state |
| [Helping Paws](https://tumelo-mbuyazi.github.io/Websites/Helping%20Paws/) | Shortlist a dog and download a draft adoption enquiry. | Search, size filters, accessible dialogs and text export |
| [Delicious Discoveries](https://tumelo-mbuyazi.github.io/Websites/Delicious-Discoveries/) | Find recipes by ingredient, save a favourite and print a shopping checklist with the method. | Recipe links, ingredient lists and print styles |

These are portfolio demos. Data stays in the current browser. There are no live user accounts, real job submissions or shelter applications. Helping Paws uses external Unsplash images and falls back to names if images are unavailable.

## Run locally

From a terminal with Git and Python 3 installed, run the following commands.

```sh
git clone https://github.com/Tumelo-Mbuyazi/Websites.git
cd Websites
python3 -m http.server 8310 --bind 127.0.0.1
```

Open [the portfolio](http://127.0.0.1:8310/). Use Ctrl+C to stop the server.

## Browser tests

With the server running, use a second terminal in the repository. In a Python virtual environment, run the following commands.

```sh
python3 -m pip install playwright==1.51.0
python3 -m playwright install chromium --only-shell
python3 tests/browser.py
```

Tests use 375px and 1366px browser widths and simulate unavailable dog images. Shared UI rules live in [ui.css](./ui.css) and browser storage helpers in [common.js](./common.js).
