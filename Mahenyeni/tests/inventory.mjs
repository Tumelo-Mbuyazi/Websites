// All destructive tests run inside the checkout suite's in-memory database.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

export async function testInventory({
  db,
  request,
  submit,
  guest,
  input,
  openPage,
  until,
}) {
  const call = (payload, owner = true, site) =>
    request(
      '/api/inventory',
      {
        method: 'POST',
        headers: { 'X-Store-Edit': '1' },
        body: JSON.stringify(payload),
      },
      owner,
      site,
    );
  async function data(payload) {
    const r = await call(payload),
      body = await r.json();
    assert.equal(r.status, 200, body.message);
    return body;
  }
  const catalogue = async () => (await request('/api/catalogue')).json();
  const find = async (id) => (await catalogue()).items.find((p) => p.id === id);
  const identity = ({ id, revision }) => ({ id, revision });
  const glasses = await find(13);
  const deletion = { op: 'delete', ...identity(glasses), name: glasses.name };
  assert.equal((await call({ op: 'list' }, false)).status, 401);
  assert.equal((await call(deletion, true, 'https://outside.test')).status, 403);
  assert.equal((await call(deletion)).status, 400);
  assert.equal((await call({ ...deletion, name: 'Incorrect', confirm: true })).status, 409);
  const movements = async (id) => (await data({ op: 'history', id })).entries;
  assert.deepEqual(
    (await movements(13)).map((e) => e.reason),
    ['reserve', 'restore', 'reserve'],
  );
  const add = async (kind, name) => data({ op: 'partner', id: 0, revision: 0, kind, name });
  await add('brand', 'Sample brand');
  await add('supplier', 'Private test supplier');
  const [brand, supplier] = (await data({ op: 'list' })).partners.sort(
    (a, b) => a.id - b.id,
  );
  const payload = new FormData();
  for (const [k, v] of Object.entries({
    ...glasses,
    stock: 4,
    unitCost: '34.50',
    threshold: 4,
    brand: brand.id,
    supplier: supplier.id,
    variants: '[]',
    hidden: '',
  }))
    payload.set(k, String(v ?? ''));
  const saved = await request(
    '/api/save',
    { method: 'POST', headers: { 'X-Store-Edit': '1' }, body: payload },
    true,
  );
  assert.equal(saved.status, 200, await saved.text());
  assert.equal((await call({ ...deletion, confirm: true })).status, 409);
  assert.equal(
    (await call({ op: 'unlink', kind: 'supplier', ...identity(supplier) })).status,
    409,
  );
  assert.ok(!JSON.stringify(await catalogue()).includes(supplier.name));
  const line = await find(13);
  assert.equal(line.unitCost, undefined);
  assert.equal((await data({ op: 'list' })).details[0].threshold, 4);
  await data({
    op: 'receive',
    ...identity(line),
    label: '',
    quantity: 2,
    unitCost: '36.50',
  });
  assert.equal(Number((await find(13)).stock), 6);
  assert.equal(
    (await call({ op: 'remove', ...identity(await find(13)), label: '', quantity: 2 }))
      .status,
    400,
  );
  await data({
    op: 'remove',
    ...identity(await find(13)),
    label: '',
    quantity: 2,
    note: 'Damaged',
  });
  assert.equal(Number((await find(13)).stock), 4);
  await data({ op: 'count', ...identity(await find(14)), quantity: 5, label: 'Medium' });
  assert.equal(Number((await find(14)).variants[0].stock), 5);
  const quote = {
    ...input,
    ticket: crypto.randomUUID(),
    items: [{ id: 15, price: null, qty: 1, label: '' }],
  };
  const quoted = await submit(guest, quote);
  assert.equal(quoted.status, 200, await quoted.text());
  const held = await find(15);
  const blocked = await call({
    op: 'delete',
    ...identity(held),
    name: held.name,
    confirm: true,
  });
  assert.equal(blocked.status, 409);
  assert.match((await blocked.json()).message, /open order or quote/i);

  // Drive the same delete, cancel and refresh controls as the owner.
  const { w, get } = openPage(true);
  await until(() => get('#sections button'));
  w.go('inventory');
  assert.ok(get('#downloadStock'));
  get('#stockSearch').value = glasses.name;
  get('#stockSearch').oninput();
  assert.match(get('#stockRows').textContent, /Low stock/);
  get('[data-adjust]').click();
  get('#stockForm [name=quantity]').value = '2';
  get('#stockForm').requestSubmit();
  await until(() => get('#status').textContent.includes('Stock updated'));
  assert.equal(Number((await find(13)).stock), 6);
  w.go('suppliers');
  assert.ok(get('#partnerRows').textContent.includes(supplier.name));
  w.go('brands');
  assert.ok(get('#partnerRows').textContent.includes(brand.name));
  w.go('products');
  w.edit(13);
  get('#deleteProduct').click();
  get('#stockCancel').click();
  assert.ok(await find(13));
  get('#deleteProduct').click();
  get('#stockForm [name=confirmation]').value = 'DELETE';
  get('#stockForm').requestSubmit();
  await until(() => get('#status').textContent.includes('deleted.'));
  assert.equal(await find(13), undefined);
  assert.equal((await movements(13))[0].reason, 'delete');
  w.go('inventory');
  get('#allHistory').click();
  await until(() => get('#historyRows').textContent.includes('Product deleted'));
  w.close();
  const receipt = await (await submit(guest, { op: 'track', ticket: input.ticket })).json();
  assert.equal(receipt.status, 'delivered');
  assert.ok(JSON.stringify(receipt.items).includes(glasses.name));
  assert.equal((await catalogue()).settings.config.offers.length, 1);

  await db.exec('reset role;');
  await db.exec(readFileSync('supabase/02-products.sql', 'utf8'));
  await db.exec('set role service_role;');
  assert.equal(await find(13), undefined);
  const refreshed = openPage(true);
  await until(() => refreshed.get('#sections button'));
  refreshed.w.go('products');
  refreshed.get('#query').value = glasses.name;
  refreshed.get('#query').oninput();
  assert.match(refreshed.get('#count').textContent, /^0 of/);
  refreshed.w.close();
  const shop = openPage(false);
  await until(
    () =>
      shop.get('#content')?.textContent.toLowerCase().includes('unavailable') ||
      shop.get('#content')?.textContent.toLowerCase().includes('not found'),
  );
  shop.w.close();
  console.log(
    'Inventory, history, suppliers, deletion safeguards and catalogue refresh passed.',
  );
}
