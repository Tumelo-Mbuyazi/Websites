Mahenyeni | Delivery and owner dashboard

Quick local practice
--------------------
See START-HERE.txt for the shop and dashboard preview. Run npm ci and
npm run preview in the extracted folder. Changes in this mode are temporary.

Portable source edition
-----------------------
The hosted developer preview address and identity are excluded here. Access
the independently deployed store through Supabase owner login. Leave the
preview host unset. A dedicated test host is only used by the test suite.

Owner instructions after handover
----------------------------------
Bookmark /admin on the approved shop domain. The storefront does not link to it.
Choose I have an invitation code, enter the invited email and code, then set
a password of at least 12 characters. Sign in with that email and password.
Use Forgot password? to request a fresh recovery code. Check spam if needed.
Choose Sign out after work. The browser session lasts up to one hour.
When the session ends, sign back in before editing. Unsaved changes may be lost.

Using the dashboard
-------------------
Overview shows unfilled orders, quote requests and stock alerts. Choose a
count to open the matching list. Orders includes Quotations and Invoices.
Open Stock alerts and Discounts directly from the sidebar.
Products includes Categories and Brands. Suppliers are under Inventory.
Open Settings to manage homepage banners.

Delivery
Open Delivery and select Add option. Enter the name, service, estimated time
and fee in rand. A standard and an express service can share a provider.
Edit a row to change a price or clear Show at checkout to pause it.
If no services are enabled, customers can still ask for a courier quote.
Check all preview prices and delivery estimates with the owner before launch.

Edit charges sets the minimum spend for free standard delivery. Leave it
blank to switch off the offer. Optional extra fees by province apply to
standard and express delivery. The qualifying subtotal uses product prices
after discounts. Free standard delivery also covers the province fee.

For pickup points, confirm the point and town before booking. Store collection
is free and requires no home address. Arrange a time and location before
marking an order ready for collection. Select Mark collected after handover.
The shop records preferences. Book couriers separately and enter the
reference on dispatch. No external messages or bookings are automatic.

Categories
Add, rename or hide a category. Hidden categories keep their stock records
and disappear from the storefront. Turn off or reassign banners pointing to
a category before hiding it. Add suggested subcategories one per line.
Choose a product type on each product to use it as a storefront filter.

Banners
Choose existing artwork or upload a wide image under 4 MB. Check the preview,
set the headline, button and destination, and save. Use Move up or Move down
to change the order. At least one banner must remain active. The default
rotation is five seconds. A single banner stays still.

Brands and suppliers
Create a brand and supplier record in their respective sections. Link them
to the item in Products. Supplier contacts and purchase costs are private.
Reassign linked products before removing a brand or supplier.

Inventory
Set count records the number currently on hand. Receive adds delivered units.
Remove subtracts units and requires a reason. Use Stock history to review
counts, receipts, edits, confirmed orders and cancellations. Filter the
inventory list before selecting Export CSV to save just the matching rows.
Keep the CSV private because it includes supplier and cost information.
Value at cost uses the latest purchase cost for all options of a product.
A line without a cost or count is left out of the estimate.

Stock alerts
The initial warning level is five units. Override it in Products if needed.
Each product option is checked separately. A blank quantity is untracked.
These are alerts on the dashboard, with no external emails or SMS.

Discounts
Choose a product, category or the whole shop. Offers apply to priced items,
including options. The largest matching percentage applies once. Pause a
discount by editing it and clearing Apply immediately. The regular prices
stay in the inventory. No discount is active by default.

Store settings
Configure the footer text, contact email, WhatsApp number with country code,
delivery instructions, stock warning level and banner interval. Leave contact
fields empty to hide them. The WhatsApp button prepares a message that the
shopper can review before sending. Saved changes appear on the next page load.
If a second tab saves first, reload before editing the new version.

Managing products
-----------------
Choose Add product or Edit. Open the optional groups for sizes, colours,
extra photos, homepage placement, purchase costs and suppliers.
Enter a price in rand or leave it blank for enquiries.
Leave quantity blank for untracked stock. Set it to zero for sold out.
Use Hide from storefront to withdraw a listing. Filter by Hidden to restore it.
For wigs, bundles or extensions select Hair & Wigs. Add texture, length, colour
and lace details. Use Add option for each combination. Set its price and quantity.
Select a homepage collection to feature a product. Additional photos are appended
unless you choose to clear them. Each photo may be up to 4 MB.

Permanent deletion
------------------
In Products open Edit and select Delete product. Check the name and type DELETE
and select Delete permanently. This cannot be undone through the dashboard.
An open order or quote blocks removal. Resolve it first or hide the listing.
Deletion removes the listing, options and discounts specific to that item.
Past orders and stock history retain their details. Original photos and any
uploaded files stay in storage. A standalone catalogue demo is independent.
The connected shop uses the current database catalogue. If it cannot be
loaded, the store will not replace it with starter products.

Order documents
---------------
Use Orders for fulfilment and new requests. Quotations lists
published quotes. Choose Prepare quotes to see requests awaiting prices.
Invoices lists confirmed sales, including quotations the customer accepted.
A fully priced order with a known delivery fee gets an invoice immediately.

Search by customer name, phone, order number or document number. Choose a
status or date range to narrow the results. Issue dates use South African
time and include both selected days. CSV export includes every matching
document, its original amount and status, without customer contact details.
The invoice summary excludes voids. The quotation summary adds only quotes
still awaiting acceptance. Neither summary measures money collected.

Choose Preview to see the document. On an empty register, Preview an example
shows a labelled illustration without placing an order. Use Print / Save PDF
and select Save as PDF in the browser's print window, or save an HTML copy
that works offline. Treat owner copies as private because they can contain
delivery details. Always open a fresh preview before sharing a copy.

In My orders, customers can open the order record and any documents already
issued. Their copies omit the delivery address and personal contact details.
The private code is never part of the document. Opening a preview checks
the current order again. Downloaded copies do not update after cancellation.

Payment is arranged separately. These are ordinary commercial documents.
Only issue VAT tax invoices after the business confirms its tax details and
the required invoice format has been implemented and checked.

Orders
------
Add an item to the bag. Choose Checkout, compare services and review
the total. Use Request another courier to ask for a custom delivery quote.
A missing price also starts a quote request. Existing shops keep their
original flat fee or quote setting until the first delivery option is saved.

Open Orders in the dashboard, find the customer's order and select it.
Enter missing final unit prices and any delivery fee. Publish the quote.
Ask the customer to check My orders. No automatic notification is sent.
The customer can accept or cancel there. On another device the full private
code is required. Keep codes private. The store can look up a public order
number but cannot retrieve a lost guest code from the dashboard.

Confirmed orders reserve tracked stock once. Blank quantities remain untracked.
After confirming payment separately, select Start packing. Enter a courier
reference if available, then mark shipped and finally delivered. Cancellation
restores tracked quantities. Customers may cancel before packing. The owner
may cancel before shipping. Refunds must be arranged separately.
Use Refresh in Orders to pick up new requests and customer decisions.

Developer handover • wait for client approval
---------------------------------------------
Prepare an HTTPS host accessible to the client before sending an invitation.
The current preview has a separate ChatGPT gate. A Supabase account does not
give the client access to this private preview. For independent access, use
the standalone Worker deployment below. Keep MAH_PREVIEW_HOST unset there.

1. Confirm the client's email privately. No password or code is needed from her.
2. In Supabase Authentication, enable email/password login and keep email
   confirmation on. Disable open registration if this is an invite-only project.
   Use the intended HTTPS store origin as Site URL, without a trailing slash.
3. Configure a verified SMTP sender for external clients. The built-in mailer
   is restricted to project team addresses. Do not add a customer to the
   Supabase project to work around that restriction.
4. Under Authentication > Email Templates paste supabase/emails/invite.html
   into Invite user and supabase/emails/recovery.html into Reset password.
   Both templates must include {{ .Token }}. This app accepts email codes.
5. With permission, invite the owner in Authentication > Users. Verify the
   invited email and UUID. Before she uses the code, fill in and run a private
   copy of supabase/assign-owner.example.sql. Never commit real owner details.
   This inserts once. It cannot overwrite a previously assigned owner.
6. Ask her to activate the account and test sign-in, editing a test item,
   sign-out and password recovery. An expired invitation can require a new
   code. Check that an unassigned account cannot view inventory or save.
   Remove the preview host variable on handover and redeploy.

If the owner account is deleted, the store stays locked. Recovery requires
a project administrator to verify the replacement identity and explicitly
reassign the existing owner slot. Do not delete the slot to regain preview.

Local development on a Mac
--------------------------
Use Node.js 24 or later. In the extracted folder run node local.mjs to view
the starter shop at http://127.0.0.1:8787/. Stop with Control+C. Opening raw
HTML files cannot sign in or save inventory. Local login needs a separate
development Supabase project. Keep local.mjs on the loopback interface.
Use an HTTPS development origin if the browser blocks Secure cookies on HTTP.

Finding the code
----------------
public/index.html and public/product.html provide the storefront pages.
public/script.js renders promotions, search, product details, bag and footer.
public/style.css contains shared layout, colour and responsive rules.
public/catalogue.js supplies image paths, starter products and stock helpers.

public/login.html, login.css and login.js implement the owner sign-in forms.
public/manage-delivery.js handles delivery rates and collection options.
public/owner-summary.js groups tools and displays open order counts.
public/register.js filters invoices and quotations for the owner.
public/documents.js and paper.css prepare standalone printable documents.
public/admin.html defines the dashboard and its product form.
public/admin.css styles the product list and form.
public/inventory.js and inventory.css implement stock and supplier controls.
public/admin.js filters products, edits options and submits changes.
public/dashboard.js and dashboard.css implement the reports and settings forms.

auth.mjs handles sign-in, session checks, email codes and sign-out.
server.mjs checks permissions, validates edits and routes inventory requests.
local.mjs supplies the local development database and file storage.
build.mjs creates the hosted Worker in dist/. Edit the source, then rebuild.
drizzle/ holds the local SQLite and D1 table definition.
supabase/ holds the PostgreSQL scripts and the inventory Edge Function.

The Prettier configuration uses two spaces for indentation and wraps code
at about 92 characters. Leave blank lines between related sections and
explain important business rules in comments.

Checks from the project folder
------------------------------
npm ci                     Installs the test dependencies.
node tests/checkout.mjs    Tests orders, stock and deletion in memory.
node tests/admin.mjs       Checks both admin URLs with simulated accounts.
node tests/gateway.mjs     Checks product access and saves on a fake network.
node tests/store-management.mjs   Checks settings and price calculations.
node build.mjs             Builds the hosted Worker without deploying it.

Hosted configuration
--------------------
The deployment uses SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and the private
MAH_CATALOGUE_TOKEN for the existing mah-catalogue Edge Function.
For an independent gateway, provide MAH_TOKEN_DIGEST to the Edge Function
as the SHA-256 digest in lowercase hex of the server's random 64-character
hexadecimal store token. Never commit a token. Alternatively use direct RPC.
Only the original Sites preview uses MAH_PREVIEW_HOST. Email and password
login uses the publishable key. No service credential goes to a browser.

The Worker only sends admin catalogue data when both the admin request
header and a verified active session are present. It also validates every
save. PostgREST verifies the access token and the SQL permission check
requires a live session for the assigned user. Refresh tokens are discarded.
Inventory service credentials stay separate from login credentials.

Standalone deployment plan
--------------------------
Use node build.mjs to generate dist/server/index.js as an ES module Worker.
Deploy the Worker as the only handler for the entire HTTPS site, including
/admin and /api. Do not publish public/ as a standalone static directory.
Bind a D1 database called DB with drizzle/0000_catalog.sql applied and
an R2 bucket called BUCKET for product uploads. Copy existing uploaded media
before switching hosts. Keep the private preview until production is tested.
Use SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY plus a backend inventory
credential. On an independent deployment use a separately provisioned token
accepted by the inventory gateway or a server-only SUPABASE_SECRET_KEY for
direct inventory RPC access. Do not expose these values in source or logs.
Never set MAH_PREVIEW_HOST on another host. Configure rate limits for login,
verification and recovery requests at the deployment edge before launch.
Verify owner sign-in, logout and stock edits on the new host before launch.

Separate development database
-----------------------------
Use a dedicated development project. Apply supabase/01-schema.sql,
supabase/02-products.sql, supabase/03-owner-access.sql,
supabase/04-store-management.sql, supabase/05-orders.sql,
supabase/06-inventory.sql, supabase/07-delivery.sql, supabase/08-returns.sql
and supabase/09-catalogue-access.sql in order once.
The SQL creates private inventory tables and one initially empty owner slot.
It does not create users or grant permission to the first person who signs up.
Copy .env.example to .env and add development values for SUPABASE_URL,
SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY. Run
node --env-file=.env local.mjs and use a separately invited test account.
No production credentials or inventory should be used in development.

The production gateway is supabase/functions/mah-catalogue/index.ts.
Use the version supporting catalogue, save, settings, configure, preview, orders and inventory.
The settings revision protects simultaneous changes and is independent of
product edit revisions. Uploaded banner files use the existing BUCKET binding.
The setup script for assigning the first owner is separate. Only run it when
the client has authorised the handover and received her invitation.
