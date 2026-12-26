import assert from 'node:assert/strict';

// All requests use the in-memory shop. Never create a production order to test
// a status transition or put a customer code in a test fixture.
export async function testReturns({
  db,
  submit,
  guest,
  management,
  openPage,
  until,
  input,
  direct,
}) {
  await db.exec('begin');
  const { number } = direct;
  const { ticket } = input;
  const shopper = (op, attributes = {}) => submit(guest, { op, ticket, ...attributes });
  const owner = (op, attributes = {}) =>
    submit(management, { op, number, ...attributes }, true);
  const read = async () => (await shopper('track')).json();
  const list = async () => (await (await owner('list')).json()).orders;
  const stock = async () =>
    (await db.query('select stock from mahenyeni.products where id=13')).rows[0].stock;
  const available = await stock();
  const line = direct.items.findIndex((i) => i.id === 13);
  const request = {
    version: 0,
    line,
    quantity: 1,
    reason: 'wrong',
    note: 'Blue < green & “gold”',
  };
  const review = {
    index: 0,
    decision: 'approved',
    expected: 'requested',
    note: 'Use the shop collection desk.',
  };
  const receive = {
    ...review,
    decision: 'received',
    expected: 'approved',
    restock: 1,
    note: '',
  };
  const close = {
    ...review,
    expected: 'received',
    decision: 'resolved',
    note: 'Exchanged in store.',
  };

  assert.equal(
    (await submit(management, { op: 'review-return', number, ...review })).status,
    401,
  );
  assert.equal((await shopper('review-return', review)).status, 403);
  assert.equal((await shopper('edit-tracking')).status, 403);
  assert.equal(
    (await shopper('request-return', { ...request, ticket: crypto.randomUUID() })).status,
    409,
  );
  assert.equal((await shopper('request-return', { ...request, quantity: 3 })).status, 409);
  assert.equal((await shopper('request-return', { ...request, line: -1 })).status, 400);
  assert.equal(
    (await shopper('request-return', { ...request, note: 'a'.repeat(401) })).status,
    400,
  );

  const shop = openPage(false);
  const admin = openPage(true);
  const a = admin.get,
    g = shop.get;
  await until(() => a('#sections button') && g('#add'));
  shop.w.showOrder(await read(), ticket);
  assert.equal(g('#orderCode').type, 'password');
  assert.equal(shop.w.localStorage.getItem('mah.orders'), null);
  g('#toggleCode').click();
  assert.equal(g('#orderCode').type, 'text');
  g('#toggleCode').click();
  g('#rememberOrder').click();
  assert.ok(shop.w.localStorage.getItem('mah.orders'));
  g('#rememberOrder').click();
  assert.equal(shop.w.localStorage.getItem('mah.orders'), null);

  const form = g('#requestReturn');
  form.closest('details').open = true;
  form.elements.line.value = String(line);
  form.elements.line.onchange();
  assert.equal(form.elements.quantity.max, '2');
  form.elements.reason.value = request.reason;
  form.elements.note.value = request.note;
  form.requestSubmit();
  await until(() => g('[data-withdraw]'));
  assert.equal(g('.return-note').textContent, request.note);
  assert.equal(g('.return-note').childElementCount, 0);
  assert.equal((await shopper('request-return', request)).status, 409);
  assert.equal((await owner('review-return', receive)).status, 409);
  assert.equal((await owner('review-return', { ...review, note: ' ' })).status, 409);
  const result = await read();
  assert.ok(!('ticket' in result || 'customer' in result));
  assert.ok((await list()).every((row) => !('ticket' in row)));
  assert.equal((await (await owner('summary')).json()).open_returns, 1);
  admin.w.go('returns');
  await until(() => a('[data-case]'));
  a('[data-case]').click();
  const decision = a('[data-review="0"]');
  decision.elements.decision.value = 'approved';
  decision.elements.note.value = review.note;
  decision.requestSubmit();
  await until(() => a('#status').textContent.includes('Approved'));
  assert.equal(await stock(), available);
  assert.equal(
    (await shopper('withdraw-return', { index: 0, expected: 'requested' })).status,
    409,
  );
  assert.equal((await owner('review-return', { ...receive, restock: 2 })).status, 409);
  assert.equal((await owner('review-return', receive)).status, 200);
  assert.equal((await owner('review-return', receive)).status, 409);
  assert.equal(await stock(), available + 1);
  assert.equal((await owner('review-return', close)).status, 200);
  assert.equal((await (await owner('summary')).json()).open_returns, 0);
  const finished = await read();
  assert.equal(finished.status, 'delivered');
  assert.equal(finished.total, direct.total);
  assert.deepEqual(
    finished.return_cases[0].events.map((e) => e.status),
    ['requested', 'approved', 'received', 'resolved'],
  );
  shop.w.showOrder(finished, ticket);
  assert.match(g('.return-case').textContent, /Exchanged in store/);
  assert.equal(g('#requestReturn').elements.quantity.max, '1');

  // A withdrawal or decline releases the quantity, never another unit of stock.
  assert.equal(
    (await shopper('request-return', { ...request, version: 1, quantity: 2 })).status,
    409,
  );
  assert.equal((await shopper('request-return', { ...request, version: 1 })).status, 200);
  assert.equal(
    (await shopper('withdraw-return', { index: 1, expected: 'requested' })).status,
    200,
  );
  assert.equal((await shopper('request-return', { ...request, version: 2 })).status, 200);
  assert.equal(
    (await owner('review-return', { ...review, index: 2, decision: 'declined' })).status,
    200,
  );
  assert.equal(await stock(), available + 1);
  const variant = direct.items.findIndex((i) => i.id === 14);
  assert.equal(
    (await shopper('request-return', { ...request, version: 3, line: variant })).status,
    200,
  );
  assert.equal((await owner('review-return', { ...review, index: 3 })).status, 200);
  assert.equal(
    (await owner('review-return', { ...receive, index: 3, restock: 0 })).status,
    200,
  );
  assert.equal(
    (
      await db.query(
        "select stock from mahenyeni.variants where product_id=14 and label='Medium'",
      )
    ).rows[0].stock,
    0,
  );

  // A reference can change in transit. An outdated view cannot overwrite it.
  const second = {
    ...input,
    ticket: crypto.randomUUID(),
    items: [{ ...input.items[0], qty: 1 }],
  };
  const order = await (await submit(guest, second)).json();
  assert.equal(
    (await shopper('request-return', { ...request, ticket: second.ticket })).status,
    409,
  );
  const action = (op, fields) => owner(op, { number: order.number, ...fields });
  for (const expected of ['confirmed', 'processing']) {
    assert.equal((await action('advance', { expected, tracking: '' })).status, 200);
  }
  const current = (await list()).find((row) => row.number === order.number);
  admin.w.go('orders');
  await until(() => a('#orderRows'));
  admin.w.manageOrder(a('#management'), current);
  a('#editTracking').elements.tracking.value = 'ABC 123';
  a('#editTracking').requestSubmit();
  await until(() => a('.parcel strong')?.textContent === 'ABC 123');
  assert.equal(
    (await action('edit-tracking', { previous: '', tracking: 'DEF' })).status,
    409,
  );
  const updated = await (await shopper('track', { ticket: second.ticket })).json();
  assert.equal(updated.tracking, 'ABC 123');
  assert.ok(updated.tracking_updated_at);
  for (const [name, hostname] of [
    ['Via Bob Go', 'track.bobgo.co.za'],
    ['The Courier Guy', 'thecourierguy.co.za'],
  ]) {
    shop.w.showOrder({ ...updated, shipping: { kind: 'standard', name } }, second.ticket);
    const link = g('.parcel a');
    assert.equal(link.hostname, hostname);
    assert.equal(link.search, '');
    assert.equal(g('[aria-current="step"]').textContent, 'Shipped');
  }
  const collection = { kind: 'collection', name: 'Store collection' };
  await db.query('update mahenyeni.orders set shipping=$1,tracking=$2 where number=$3', [
    JSON.stringify(collection),
    '',
    order.number,
  ]);
  assert.equal(
    (await action('edit-tracking', { previous: '', tracking: 'NEW' })).status,
    409,
  );
  assert.equal(
    (await action('advance', { expected: 'shipped', tracking: '' })).status,
    200,
  );
  assert.equal(
    (await shopper('request-return', { ...request, ticket: second.ticket })).status,
    200,
  );
  shop.w.close();
  admin.w.close();
  await db.exec('rollback');
  console.log(
    'Tracking, returns, access checks, repeat submissions and restock checks passed.',
  );
}
