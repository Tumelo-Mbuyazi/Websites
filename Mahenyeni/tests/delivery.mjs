import assert from 'node:assert/strict';

export async function testDelivery({
  db,
  submit,
  guest,
  management,
  openPage,
  until,
  customer,
}) {
  // Run the real forms and database in an isolated transaction.
  const rates = {
    methods: [
      {
        id: 'bob-standard',
        name: 'Via Bob Go',
        kind: 'standard',
        eta: '2–5 working days',
        fee: '89',
        active: true,
      },
      {
        id: 'tcg-standard',
        name: 'The Courier Guy',
        kind: 'standard',
        eta: '2–4 working days',
        fee: '99',
        active: true,
      },
      {
        id: 'bob-express',
        name: 'Via Bob Go',
        kind: 'express',
        eta: '1–2 working days',
        fee: '149',
        active: true,
      },
      {
        id: 'tcg-express',
        name: 'The Courier Guy',
        kind: 'express',
        eta: '1–2 working days',
        fee: '159',
        active: true,
      },
      {
        id: 'collect',
        name: 'Collect from Mahenyeni',
        kind: 'collection',
        eta: 'Confirm the time and location with us before travelling.',
        fee: '0',
        active: true,
      },
    ],
    freeFrom: '1000',
    zones: {},
  };
  rates.zones.Mpumalanga = '10.50';
  rates.methods.push({
    id: 'off',
    name: 'Disabled courier',
    kind: 'express',
    fee: '45',
    eta: '',
    active: false,
  });
  await db.exec(`reset role; begin;
      update mahenyeni.products set price=250,stock=50,hidden=false where id=13;
      update mahenyeni.store_settings set revision=12,config='${JSON.stringify({ shipping: rates })}';
      set role service_role;`);
  const admin = openPage(true);
  const a = admin.get;
  await until(() => a('#sections button'));
  await until(() => a('#toPack')?.textContent === '0');
  assert.equal((await submit(guest, { op: 'summary' })).status, 403);
  const summary = await (await submit(management, { op: 'summary' }, true)).json();
  assert.deepEqual(Object.keys(summary).sort(), [
    'confirmed',
    'open_returns',
    'processing',
    'requested',
    'shipped',
  ]);
  // Both shortcuts should open their own pages without requiring a parent tab.
  const sidebar = () => [...admin.w.document.querySelectorAll('#sections button')];
  assert.deepEqual(
    sidebar().map((button) => button.textContent.trim()),
    [
      'Overview',
      'Orders',
      'Products',
      'Inventory',
      'Stock alerts',
      'Discounts',
      'Delivery',
      'Settings',
    ],
  );
  for (const title of ['Stock alerts', 'Discounts']) {
    sidebar()
      .find((button) => button.textContent.trim() === title)
      .click();
    assert.equal(a('#viewTitle').textContent, title);
    assert.equal(a('#sections [aria-current="page"]').textContent.trim(), title);
    assert.ok(a('#related').hidden);
    if (title === 'Stock alerts') {
      assert.match(a('#management').textContent, /Change threshold/);
    } else {
      a('#management .solid').click();
      assert.ok(a('#manager').open && a('#manageFields [name=percent]'));
      a('#cancelManager').click();
    }
  }
  for (const [area, link] of [
    ['orders', 'Invoices'],
    ['inventory', 'Suppliers'],
    ['products', 'Categories'],
    ['settings', 'Banners'],
  ]) {
    a(`#sections button[onclick="go('${area}')"]`).click();
    assert.ok(a('#related').textContent.includes(link));
    assert.doesNotMatch(a('#related').textContent, /Discounts|Stock alerts/);
  }
  admin.w.go('delivery');
  assert.equal(admin.w.document.querySelectorAll('.rate-row').length, 6);
  const shopper = openPage(false);
  const { w, get } = shopper;
  await until(() => get('#add'));
  get('#add').click();
  w.bag();
  get('#modal .primary').click();
  function fill() {
    for (const [key, val] of Object.entries(customer))
      get('#contactForm').elements[key].value = val;
    get('[name=province]').dispatchEvent(new w.Event('change', { bubbles: true }));
  }
  assert.ok(!get('[value=off]'));
  assert.match(get('[data-fee="bob-standard"]').textContent, /From R 89.00/);
  fill();
  assert.equal(get('[data-fee="bob-standard"]').textContent, 'R 99.50');
  get('[value=tcg-express]').click();
  get('#contactForm').requestSubmit();
  assert.match(get('#placeOrder').textContent, /419.50/);
  get('#editDelivery').click();
  assert.ok(get('[value=tcg-express]').checked);
  get('[value=collect]').click();
  assert.ok(get('[name=street]').disabled && get('[name=province]').disabled);
  get('#contactForm').requestSubmit();
  assert.doesNotMatch(get('.destination').textContent, /Sample Lane|undefined/);
  assert.match(get('#placeOrder').textContent, /250.00/);
  get('#placeOrder').click();
  await until(() => get('#copyCode'));
  assert.match(get('.order-summary').textContent, /Collect from Mahenyeni/);
  const ticket = get('.private-code input').value;
  const collection = await (await submit(guest, { op: 'track', ticket })).json();
  assert.equal(collection.delivery, 0);
  assert.equal(collection.customer, undefined);
  const list = async () =>
    (await (await submit(management, { op: 'list' }, true)).json()).orders;
  const stored = (await list()).find((o) => o.number === collection.number);
  assert.ok(!('street' in stored.customer));
  admin.w.go('orders');
  await until(() => a('[data-row]'));
  admin.w.manageOrder(a('#management'), stored);
  a('#orderForm').requestSubmit();
  await until(() => a('#status').textContent.includes('Packing'));
  admin.w.manageOrder(
    a('#management'),
    (await list()).find((o) => o.number === collection.number),
  );
  assert.equal(a('[name=tracking]'), null);
  assert.match(a('#orderForm').textContent, /Ready for collection/);
  a('#orderForm').requestSubmit();
  await until(() => a('#status').textContent.includes('Ready for collection'));
  const latest = await (await submit(guest, { op: 'track', ticket })).json();
  w.showOrder(latest, ticket);
  assert.equal(get('.order-stage').textContent, 'Ready for collection');
  const submitChoice = (override = {}) =>
    submit(guest, {
      op: 'checkout',
      ticket: crypto.randomUUID(),
      customer,
      method: 'bob-standard',
      kind: 'standard',
      revision: 12,
      items: [{ id: 13, price: 250, qty: 1, label: '' }],
      delivery: 99.5,
      ...override,
    });
  for (const bad of [
    { delivery: 0 },
    { method: 'off', kind: 'express', delivery: 55.5 },
    { method: 'fake' },
    { method: undefined, kind: undefined, delivery: null },
    { kind: 'collection' },
    { revision: 11 },
  ]) {
    assert.equal((await submitChoice(bad)).status, 409);
  }
  const standard = await (await submitChoice()).json();
  assert.equal(standard.total, 349.5);
  assert.equal(standard.shipping.name, 'Via Bob Go');
  const large = [{ id: 13, price: 250, qty: 4, label: '' }];
  assert.equal(
    (await (await submitChoice({ items: large, delivery: 0 })).json()).total,
    1000,
  );
  const express = await (
    await submitChoice({
      items: large,
      method: 'tcg-express',
      kind: 'express',
      delivery: 169.5,
    })
  ).json();
  assert.equal(express.total, 1169.5);
  const doc = w.paperHTML(express, 'invoice', '');
  assert.match(doc, /The Courier Guy · Express/);
  assert.doesNotMatch(doc, /Sample Lane/);
  const quote = await (
    await submitChoice({
      method: 'quote',
      kind: 'quote',
      delivery: null,
      customer: { ...customer, note: 'Other option' },
    })
  ).json();
  assert.equal(quote.status, 'requested');
  assert.ok(!JSON.stringify(quote).includes('Other option'));
  assert.equal(
    (await list()).find((o) => o.number === quote.number).customer.note,
    'Other option',
  );
  const quoted = await (
    await submit(
      management,
      { op: 'quote', number: quote.number, prices: [250], delivery: 69 },
      true,
    )
  ).json();
  assert.equal(quoted.total, 319);
  // Edit a service, then verify an existing order keeps the original rate.
  admin.w.go('delivery');
  a('.rate-row').click();
  a('[name=fee]').value = '79';
  a('#manageForm').requestSubmit();
  await until(() => a('#status').textContent === 'Changes saved.');
  assert.match(a('.rate-row').textContent, /79.00/);
  assert.equal((await submitChoice()).status, 409);
  const previous = (await list()).find((o) => o.number === standard.number);
  assert.equal(previous.delivery, 99.5);
  assert.equal(
    (await (await submitChoice({ revision: 13, delivery: 89.5 })).json()).total,
    339.5,
  );
  admin.w.editCharges();
  a('[name=freeFrom]').value = '500';
  a('[name=zone5]').value = '3';
  a('#manageForm').requestSubmit();
  await until(() => !a('#manager').open);
  assert.match(a('.rate-rules').textContent, /500.00/);
  admin.w.editService();
  a('[name=serviceName]').value = 'Local pickup point';
  a('[name=kind]').value = 'point';
  a('[name=fee]').value = '65';
  a('#manageForm').requestSubmit();
  await until(() => !a('#manager').open);
  const method = (
    await db.query(
      "select config->'shipping'->'methods'->-1->>'id' as id from mahenyeni.store_settings",
    )
  ).rows[0].id;
  const point = { method, kind: 'point', delivery: 65, revision: 15 };
  assert.equal((await submitChoice(point)).status, 400);
  const pickup = await (
    await submitChoice({
      ...point,
      customer: { ...customer, point: 'Centre 01, Mbombela' },
    })
  ).json();
  assert.equal(pickup.total, 315);
  assert.ok(!JSON.stringify(pickup).includes('Centre 01'));
  assert.ok(!(await list()).find((o) => o.number === pickup.number).customer.street);
  await db.exec(`reset role;
      update mahenyeni.products set price=null where id=13;
      set role service_role;`);
  const unknown = await (
    await submitChoice({
      items: [{ id: 13, price: null, qty: 2, label: '' }],
      revision: 15,
      delivery: 82,
    })
  ).json();
  assert.equal(unknown.status, 'requested');
  const complete = await (
    await submit(
      management,
      { op: 'quote', number: unknown.number, prices: [250], delivery: 82 },
      true,
    )
  ).json();
  assert.equal(complete.total, 500);
  assert.equal(complete.delivery, 0);
  admin.w.close();
  w.close();
  await db.exec('rollback; set role service_role;');
  console.log(
    'Delivery choices, quotes, fees, private addresses, owner navigation and rate edits passed.',
  );
}
