// Run the real UI, router and SQL against a disposable PostgreSQL database.
// Only authentication and network transport are simulated. No external writes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { PGlite } from '@electric-sql/pglite';
import { route } from '../server.mjs';

const db = new PGlite();
await db.exec(`
  create role anon;
  create role authenticated;
  create role service_role bypassrls;
  create schema store_access;
  create function store_access.current_permission() returns text language sql
    as $$ select 'unassigned'::text $$;
`);
for (const file of [
  '01-schema',
  '02-products',
  '04-store-management',
  '05-orders',
  '06-inventory',
  '07-delivery',
  '08-returns',
  '09-catalogue-access',
]) {
  await db.exec(readFileSync('supabase/' + file + '.sql', 'utf8'));
}
await db.exec('update mahenyeni.products set stock=4 where id=13; set role service_role;');
// Use an in-memory photo bucket for upload and gallery checks.
const photos = new Map();
const env = {
  BUCKET: {
    async put(key, body, options) {
      photos.set(key, { body, ...options });
    },
    async get(key) {
      return photos.get(key);
    },
  },
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SECRET_KEY: 'example',
  SUPABASE_PUBLISHABLE_KEY: 'example',
};
globalThis.fetch = async (url, init) => {
  const { op, payload, pid, expected, item, wanted, settings } = JSON.parse(init.body);
  const name = url.split('/').at(-1);
  if (name === 'mahenyeni_admin_state') return Response.json('owner');
  const query = {
    mahenyeni_configure: 'select public.mahenyeni_configure($1,$2) as result',
    mahenyeni_settings: 'select public.mahenyeni_settings() as result',
    mahenyeni_catalogue: 'select public.mahenyeni_catalogue($1) as result',
    mahenyeni_inventory: 'select public.mahenyeni_inventory($1,$2) as result',
    mahenyeni_save: 'select public.mahenyeni_save($1,$2,$3) as result',
    mahenyeni_orders: 'select public.mahenyeni_orders($1,$2) as result',
  }[name];
  assert.ok(query);
  const rows = await db.query(
    query,
    op
      ? [op, JSON.stringify(payload)]
      : settings
        ? [expected, JSON.stringify(settings)]
        : item
          ? [pid, expected, JSON.stringify(item)]
          : name === 'mahenyeni_catalogue'
            ? [wanted]
            : [],
  );
  return Response.json(rows.rows[0].result);
};

const origin = 'https://example.test';
function request(path, init = {}, owner = false, site = origin) {
  return route(
    new Request(origin + path, {
      ...init,
      headers: {
        ...init.headers,
        Origin: site,
        ...(owner ? { Cookie: '__Host-mahenyeni=admin.test.session' } : {}),
      },
    }),
    env,
  );
}
const submit = (path, body, owner = false, site = origin) =>
  request(
    path,
    {
      method: 'POST',
      headers: { 'X-Store-Order': '1' },
      body: JSON.stringify(body),
    },
    owner,
    site,
  );
const management = '/api/manage-orders';
const guest = '/api/orders';
assert.equal((await submit(management, { op: 'list' })).status, 401);
assert.equal((await submit(guest, { op: 'list' })).status, 403);
assert.equal((await submit(management, { op: 'track' }, true)).status, 403);
assert.equal((await submit(guest, { op: 'track', ticket: 'MH-000000000000' })).status, 400);
assert.equal(
  (await submit(guest, { op: 'track' }, false, 'https://other.test')).status,
  403,
);
assert.equal(
  (await submit(guest, { op: 'checkout', ticket: crypto.randomUUID() })).status,
  400,
);

async function until(fn) {
  for (let n = 0; n < 300; n++) {
    if (fn()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw Error('Timed out waiting for ' + String(fn));
}
const read = (file) => readFileSync('public/' + file, 'utf8');
function openPage(owner, path = owner ? 'admin.html' : 'product.html?id=13') {
  const file = path.split('?')[0];
  const dom = new JSDOM(read(file), {
    url: origin + '/' + path,
    runScripts: 'dangerously',
  });
  const w = dom.window;
  w.structuredClone = structuredClone;
  w.scrollTo = () => {};
  w.confirm = () => true;
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new w.Event('close'));
  };
  w.fetch = (url, init) => {
    // Node and the simulated browser have different FormData implementations.
    if (init?.body instanceof w.FormData) {
      const converted = new FormData();
      for (const [field, value] of init.body) {
        if (typeof value === 'string') converted.append(field, value);
      }
      init = { ...init, body: converted };
    }
    return url === 'paper.css'
      ? Promise.resolve(new Response(read(url)))
      : request(url, init, owner);
  };
  for (const src of w.document.querySelectorAll('script[src]')) {
    const tag = w.document.createElement('script');
    tag.textContent = read(src.getAttribute('src'));
    w.document.body.appendChild(tag);
  }
  return { w, get: (q) => w.document.querySelector(q) };
}

const { testStoreFlows } = await import('./store-flows.mjs');
await testStoreFlows({ db, openPage, until, request });
const { testSettingsSave } = await import('./settings-save.mjs');
await testSettingsSave({ db, openPage, until });

// Submit a quote request and ensure address data never reaches the guest API.
const { w, get } = openPage(false);
await until(() => get('#add'));
get('#add').click();
w.bag();
get('#modal .primary').click();
const form = get('#contactForm');
const customer = {
  name: 'Test Customer',
  phone: '0820000000',
  street: '12 Sample Lane',
  city: 'Mbombela',
  suburb: 'Test suburb',
  postal: '1200',
  province: 'Mpumalanga',
};
for (const [key, val] of Object.entries(customer)) form.elements[key].value = val;
form.requestSubmit();
assert.equal(get('#placeOrder').textContent, 'Request quote');
get('#placeOrder').click();
await until(() => get('#copyCode'));
assert.match(get('.order-stage').textContent, /Quote requested/);
assert.ok(!JSON.stringify(w.localStorage).includes('12 Sample Lane'));
const ticket = get('.private-code input').value;
const details = await (await submit(guest, { op: 'track', ticket })).json();
assert.equal(details.customer, undefined);
assert.equal(details.ticket, undefined);

// Render the actual standalone document, including the separate print action.
// The private order code must stay out of every downloaded or printed copy.
async function inspectPaper(select, button) {
  select(button).click();
  await until(() => select('#paperViewer iframe')?.srcdoc);
  const frame = select('#paperViewer iframe');
  const html = frame.srcdoc;
  assert.ok(!html.includes(ticket));
  const sheet = new JSDOM(html);
  assert.equal(
    sheet.window.document.querySelectorAll('script, input, form, link').length,
    0,
  );
  assert.match(html, /@page/);
  let prints = 0;
  frame.contentWindow.focus = () => {};
  frame.contentWindow.print = () => prints++;
  frame.onload();
  select('.paper-print').click();
  assert.equal(prints, 1);
  select('.paper-close').click();
  assert.equal(select('#paperViewer'), null);
  const text = sheet.window.document.body.textContent.replace(/\s+/g, ' ');
  sheet.window.close();
  return text;
}
const ref = details.number.slice(3);
assert.ok(!get('[data-paper=invoice]') && !get('[data-paper=quote]'));
assert.match(await inspectPaper(get, '[data-paper=record]'), /Pending/);

// Quote on a second device, then accept and cancel on the first one.
const admin = openPage(true);
const dashboard = admin.get;
await until(() => dashboard('#sections button'));
admin.w.go('quotations');
await until(() => dashboard('#pendingRequests'));
assert.equal(dashboard('#saveRegister').disabled, true);
assert.match(await inspectPaper(dashboard, '#samplePaper'), /Example only/);
dashboard('#pendingRequests').click();
await until(() => dashboard('[data-row]'));
assert.equal(dashboard('#stage').value, 'requested');
dashboard('[data-row]').click();
assert.match(dashboard('.destination').textContent, /12 Sample Lane/);
dashboard('[name=price0]').value = '120';
dashboard('[name=delivery]').value = '40';
dashboard('#orderForm').requestSubmit();
await until(() => dashboard('.order-row .order-stage')?.textContent === 'Quote ready');
get('[data-op=track]').click();
await until(() => get('[data-op=accept]'));
assert.match(get('[data-op=accept]').textContent, /160.00/);
assert.equal(get('[data-paper=invoice]'), null);
const quoteText = await inspectPaper(get, '[data-paper=quote]');
assert.ok(quoteText.includes('QT-' + ref));
assert.match(quoteText, /Awaiting acceptance/);
assert.doesNotMatch(quoteText, /Sample Lane|Test Customer|0820000000/);
admin.w.go('quotations');
await until(() => dashboard('[data-preview]'));
assert.match(dashboard('#docTotal').textContent, /160.00/);
assert.match(await inspectPaper(dashboard, '[data-preview]'), /12 Sample Lane/);
get('[data-op=accept]').click();
await until(() => get('.order-stage')?.textContent === 'Confirmed');
const stock = async () =>
  (await db.query('select stock from mahenyeni.products where id=13')).rows[0].stock;
assert.equal(await stock(), 3);
// A previously opened register must use current order state when printing.
assert.match(await inspectPaper(dashboard, '[data-preview]'), /Accepted/);
const invoice = await inspectPaper(get, '[data-paper=invoice]');
assert.ok(invoice.includes('INV-' + ref));
assert.match(invoice, /Total \(ZAR\) R 160.00/);
assert.doesNotMatch(invoice, /Sample Lane|Test Customer|0820000000/);
assert.equal(await inspectPaper(get, '[data-paper=invoice]'), invoice);
assert.equal(await stock(), 3);
admin.w.go('invoices');
await until(() => dashboard('[data-preview]'));
assert.match(dashboard('#docTotal').textContent, /Issued value R 160.00/);
const filter = (selector, value) => {
  dashboard(selector).value = value;
  dashboard(selector).dispatchEvent(new admin.w.Event('input'));
};
filter('#docSearch', 'absent');
assert.equal(dashboard('[data-preview]'), null);
filter('#docSearch', 'inv-' + ref.toLowerCase());
assert.ok(dashboard('[data-preview]'));
filter('#issuedFrom', '2050-01-01');
filter('#issuedTo', '2001-01-01');
assert.match(dashboard('#docTotal').textContent, /end date/);
dashboard('#clearDocs').click();
assert.equal(admin.w.saDay('2026-01-31T23:10:00Z'), '2026-02-01');
w.myOrders();
get('[data-open-order]').click();
await until(() => get('[data-op=cancel]'));
get('[data-op=cancel]').click();
await until(() => get('.order-stage')?.textContent === 'Cancelled');
assert.equal(await stock(), 4);
assert.equal((await submit(guest, { op: 'cancel', ticket })).status, 409);
assert.match(await inspectPaper(get, '[data-paper=invoice]'), /Void/);
assert.match(await inspectPaper(dashboard, '[data-preview]'), /Void/);
dashboard('#reloadDocs').click();
await until(() => dashboard('[data-preview]'));
assert.match(dashboard('#docTotal').textContent, /Issued value R 0.00/);
filter('#docStatus', 'Issued');
assert.equal(dashboard('#saveRegister').disabled, true);
filter('#docStatus', 'Void');
let exported;
admin.w.exportStock = (title, rows) => (exported = JSON.stringify(rows));
dashboard('#saveRegister').click();
assert.ok(exported.includes('INV-' + ref));
assert.match(exported, /Void/);
assert.doesNotMatch(exported, /Sample Lane|Test Customer|0820000000/);
dashboard('[data-detail]').click();
assert.ok(dashboard('[data-paper=record]'));
assert.match(await inspectPaper(dashboard, '[data-paper=record]'), /Test Customer/);
dashboard('#returnToList').click();
await until(() => dashboard('#docSearch'));
assert.equal(dashboard('#viewTitle').textContent, 'Invoices');
admin.w.close();
w.close();

// Ensure an out-of-stock second item rolls back the first reservation.
// Exercise the largest discount, variant, delivery, retry and status rules.
await db.exec(`reset role;
  update mahenyeni.store_settings set config='{"deliveryFee":"60","offers":[{"active":true,"percent":5,"scope":"all"},{"active":true,"percent":10,"scope":"product","target":13}]}';
  update mahenyeni.products set price=100 where id=13;
  insert into mahenyeni.variants(product_id,label,price,stock,position) values (14,'Medium',75,1,1);
  set role service_role;`);
const input = {
  op: 'checkout',
  customer,
  ticket: crypto.randomUUID(),
  delivery: 60,
  items: [{ id: 13, price: 100, qty: 2, label: '' }],
};
assert.equal((await submit(guest, input)).status, 409);
input.items[0].price = 90;
input.items.push({ id: 14, label: 'Medium', price: 71.25, qty: 2 });
assert.equal((await submit(guest, input)).status, 409);
assert.equal(await stock(), 4);
input.items[1].qty = 1;
const direct = await (await submit(guest, input)).json();
assert.equal(direct.total, 311.25);
assert.equal((await (await submit(guest, input)).json()).number, direct.number);
assert.equal(await stock(), 2);
const next = { op: 'advance', number: direct.number, expected: 'confirmed', tracking: '' };
const advance = async (data) =>
  (await submit(management, { ...next, ...data }, true)).json();
assert.equal((await advance()).status, 'processing');
assert.equal((await submit(management, next, true)).status, 409);
assert.equal((await submit(guest, { op: 'cancel', ticket: input.ticket })).status, 409);
assert.equal((await advance({ expected: 'processing', tracking: 'ABC' })).tracking, 'ABC');
assert.equal((await advance({ expected: 'shipped' })).status, 'delivered');
assert.equal(
  (await submit(management, { op: 'void', number: direct.number }, true)).status,
  409,
);
// Direct purchases issue an invoice only, and dispatch preserves its identity.
const latest = await (await submit(guest, { op: 'track', ticket: input.ticket })).json();
const docs = openPage(false);
await until(() => docs.get('#add'));
const originalPaper = docs.w.orderPapers(direct);
assert.equal(originalPaper.quote, undefined);
assert.deepEqual(docs.w.orderPapers(latest).invoice, originalPaper.invoice);
const saved = docs.w.paperHTML(latest, 'record', read('paper.css'));
assert.match(saved, /Courier reference · ABC/);
assert.match(saved, /Medium/);
assert.match(saved, /311.25/);
assert.ok(!saved.includes(input.ticket));
docs.w.close();
console.log('Documents, privacy, issue dates, totals, filters, print and voids passed.');
const { testReturns } = await import('./returns.mjs');
await testReturns({ db, submit, guest, management, openPage, until, input, direct });
const { testDelivery } = await import('./delivery.mjs');
await testDelivery({ db, submit, guest, management, openPage, until, customer });
const { testInventory } = await import('./inventory.mjs');
await testInventory({ db, request, submit, guest, input, openPage, until });
await db.exec('reset role; set role anon');
await assert.rejects(
  db.query("select public.mahenyeni_inventory('list','{}')"),
  /permission denied/,
);
await assert.rejects(
  db.query("select public.mahenyeni_orders('list','{}')"),
  /permission denied/,
);
await db.close();
console.log(
  'Checkout, permissions, quotes, reservations, retry, cancellation and dispatch passed.',
);
