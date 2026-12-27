# Mahenyeni

[Browse the catalogue demo](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/). Try search, favourites, product options and the bag. The catalogue shows provisional rand prices for 36 visible products. The public demo runs locally in the browser. Checkout, order history and owner access require the separate backend.

A South African online shop for homeware, clothing, hair, gadgets, beauty products and more. Customers can check out as guests, request a quote when prices are missing, and return to track their orders.

## Campaign films

[![Watch the 3D shop tour on desktop and mobile](films/posters/showcase.jpg)](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/films/#showcase)

[**Watch the 30-second tour**](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/films/#showcase) · [All six films](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/films/) · [Campaign poster](films/posters/coming-soon.webp)

The tour follows a shopper from the catalogue to order tracking. The five vertical films introduce the brand and highlight individual products. The store is still in development.

| [Hello, Mzansi](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/films/#hello-mzansi) | [Colour Pop](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/films/#colour-pop) | [Golden Hour](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/films/#golden-hour) | [After Dark](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/films/#after-dark) | [Everyday Finds](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/films/#everyday-finds) |
| --- | --- | --- | --- | --- |
| [![Shopping bag](films/posters/hello-mzansi.jpg)](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/films/#hello-mzansi) | [![Tumblers](films/posters/colour-pop.jpg)](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/films/#colour-pop) | [![Fragrance](films/posters/golden-hour.jpg)](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/films/#golden-hour) | [![Headphones](films/posters/after-dark.jpg)](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/films/#after-dark) | [![Everyday accessories](films/posters/everyday-finds.jpg)](https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/films/#everyday-finds) |

## Delivery and collection

Customers compare shop prices for standard and express delivery, pickup points or store collection. Choose **Request another courier** for a custom quote. The owner books each shipment directly and can record its reference in **Orders**.

Use **Delivery** to add, hide, edit or remove services. Each service has its own name, type, rate and optional estimate. **Edit charges** sets a free standard delivery threshold and optional extra fees by province. Only door delivery uses these extra fees. The threshold uses the discounted product subtotal and waives the full standard fee. The database checks rates before reserving stock. Existing orders keep their service details.

Open **Stock alerts** or **Discounts** directly from the sidebar. The other main sections are **Overview**, **Orders**, **Products**, **Inventory**, **Delivery** and **Settings**. Categories and brands are under Products, suppliers are under Inventory and banners are under Settings.

## Tracking and returns

Open **My orders** with the private code on your receipt. Copy it before closing the tab. New codes are masked and kept in the current tab unless you choose **Remember on this private device**. Select **Forget** to remove a saved code. Anyone with the code can view the order and act on it.

- For an order in transit, copy the courier reference. Bob Go and The Courier Guy have tracking links. The shop never sends the private order code to a courier. The owner can add or correct the reference until delivery. Collection orders show pickup progress instead.
- After delivery or collection, select **Request a return**. Select the item, quantity and reason. Send a separate request for each item. Check the response in **My orders** before sending anything back. You can withdraw a request while it awaits review.
- Open **Orders → Returns** to approve a request with instructions or explain a decline. Confirm receipt only after receiving the goods. Enter the number fit for resale, leaving zero for damaged or untracked items. This creates a stock receipt for any units added. Record the outcome to close the request. All messages are visible to the shopper.
- Returns preserve the original invoice and delivery history. Refunds and courier bookings are handled separately. No money moves automatically.

## Storage and privacy

In Supabase, choose the **mahenyeni** schema in Table Editor for the catalogue, settings, orders, returns and stock history. Returns are stored in the order’s **return_cases** field. Owner identities are under **Authentication → Users**. The hosted site serves bundled photos and stores new uploads in its object storage. The local practice store uses temporary data.

Run `npm test` before publishing. It checks access rules, login behaviour, stock transitions and common credential patterns in source files and comments. Keep local configuration out of the repository and browser files. Use fictional data for testing.

## Order documents

| Document | When it becomes available | What happens on cancellation |
| --- | --- | --- |
| Order record | As soon as an order or request is submitted | The history shows the cancellation |
| Quotation | When the owner publishes the final prices | Marked cancelled |
| Invoice | On direct confirmation or acceptance of a quote | Marked void and excluded from the issued total |

Open **Orders** for **Quotations** and **Invoices**. Filter by issue date, status or customer and export the matching rows to CSV. Use **Preview** to print or save a PDF through the browser. **Save HTML** downloads an offline copy. An empty register has a labelled example.

Customers use **My orders** to retrieve their copies. Guest documents omit names and addresses. Owner copies can include delivery details. Private order codes stay out of all documents.

The database already stores the order lines, delivery charge and status history. Each quotation or invoice uses the original issue event and the order reference with a `QT-` or `INV-` prefix. Previews read the latest status and current shop contact settings. Reprints require no extra database writes or migrations. The records do not track payments or calculate VAT.

## Phase 4 · Products and inventory

- Use **Products** for listings, variants, prices and visibility. Add brands and supplier contacts first, then assign them while editing the product.
- In **Inventory**, set opening counts for each product or option. Record receipts and losses, correct counts, filter by stock level and export the matching lines as CSV. **Stock history** records manual edits, order reservations and returns.
- Value at cost is the sum of counted units multiplied by the latest purchase cost for each product. All options share that cost. A missing count or cost excludes the line from this estimate.
- Use **Hide from storefront** for a reversible change. To remove a listing permanently, open **Products → Edit → Delete product**, check its name, type `DELETE` and select **Delete permanently**. Open orders and quotes must be resolved first. The product, options and product-specific discounts are removed. Completed orders and the stock ledger keep their snapshots. Source images and uploaded files remain separate.

## Order flow

1. The customer adds products to the bag, checks quantities and chooses a delivery service or collection. Only door delivery and custom quotes require a home or work address.
2. The server verifies prices, discounts, options and stock. A priced basket with a known delivery fee can be confirmed immediately.
3. If any amount is missing, the store receives a quote request. In **Orders**, the owner supplies missing prices and publishes the quote. The customer opens **My orders** to accept the amount.
4. Confirmation deducts tracked stock once. Customers can cancel before packing. The owner can cancel until dispatch. Cancellation returns reserved stock.
5. The owner can mark an order as packing, shipped and delivered, with an optional courier reference.

The public order number is for correspondence. The separate private code authorises access to an individual guest order. Save the code securely. On a shared device, choose **Forget** after copying it. No automatic emails, card charges or courier bookings are made.

## Practice checkout and admin together

Use a recent Node.js 24 release (24.2 or newer). From the Mahenyeni folder run

```sh
npm ci
npm run preview
```

Open the two links printed in the terminal. The dashboard link is private to the running practice session. Use fictional details. This local preview uses an in-memory PostgreSQL database, a temporary photo store, provisional product prices and delivery options. Stop it with Control+C to discard the practice data. It never reads the live Supabase account. See [START-HERE.txt](START-HERE.txt) for a walkthrough.

## Run the standalone server

From the Websites repository, run `cd Mahenyeni` first. Use Node.js 24 or newer. Run `node local.mjs` and open [the local store](http://127.0.0.1:8787/). Without Supabase, the catalogue and enquiry features work with local data. Checkout and owner access need a configured backend.

For a fully connected development store, create a **separate** development Supabase project, run SQL files 01 through 09 in order, and follow [the setup guide](README.txt) to configure the owner. Copy `.env.example` to `.env`, add development credentials and run `node --env-file=.env local.mjs`. Keep server secrets out of public files and version control.

For the same sample prices and delivery options on a fresh development database, run `supabase/sample-shop.sql` once after scripts 01–09. The file rejects existing orders, prices and settings. A connected store always reads its prices from Supabase. The static demo uses a separate snapshot in `public/catalogue.js`.

## Source layout

| Path | Responsibility |
| --- | --- |
| `public/` | HTML, CSS, browser JavaScript and product photography |
| `public/checkout.js` | Guest checkout, receipts, saved order codes and tracking |
| `public/inventory.js`, `public/inventory.css` | Stock levels, history, brands, suppliers and product deletion |
| `public/delivery.js`, `public/manage-delivery.js` | Customer choices and owner rate editor |
| `supabase/07-delivery.sql` | Delivery calculations, order snapshots and overview counts |
| `supabase/06-inventory.sql` | Private inventory tables, stock adjustments and order triggers |
| `public/manage-orders.js` | Owner queue, quotes, cancellations and dispatch |
| `public/register.js` | Owner quotation and invoice registers and CSV export |
| `public/documents.js`, `public/paper.css` | Customer and owner copies, print layout and offline downloads |
| `public/orders.js` | Shared order requests and display components |
| `auth.mjs`, `server.mjs` | Session verification, input validation, access control and routing |
| `supabase/` | PostgreSQL schema, starter products, permissions and Edge Function |
| `tests/` | Tests using simulated sessions and an in-memory PostgreSQL database |

## Verify

```sh
npm ci
npm test
node build.mjs
node --check dist/server/index.js
```

The tests run without an owner account or production data. The Worker build includes only public assets and server source. Deployment requires a server runtime, storage bindings and private credentials. GitHub Pages cannot provide the server endpoints.

## Before opening to shoppers

Set prices in **Products** and confirm counts in **Inventory**. Verify courier coverage, rates and estimates in **Delivery**. Existing installations keep their flat fee or individual quotes until the first service is saved. Agree on delivery coverage, payment arrangements, customer privacy and order retention with the owner. Complete the owner handover, configure abuse controls on checkout and login, and test the final domain with a separate test order. See [the owner and deployment guide](README.txt).
