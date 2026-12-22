import assert from 'node:assert/strict';
import { practiceStore } from '../preview.mjs';
const store = await practiceStore();
const { handle, adminLink, origin } = store;
const visit = (path, options = {}) => handle(new Request(origin + path, options));
try {
  const guest = await visit('/admin');
  assert.match(await guest.text(), /admin link/);
  const home = await visit('/');
  assert.match(await home.text(), /Local practice store/);
  const initial = await (await visit('/api/catalogue')).json();
  assert.equal(initial.items.filter((x) => !x.hidden && x.price).length, 36);
  assert.equal(initial.settings.config.shipping.methods.length, 5);
  const opened = await handle(new Request(adminLink));
  assert.equal(opened.status, 303);
  const cookie = opened.headers.get('set-cookie').split(';')[0];
  const dashboard = await visit('/admin', { headers: { cookie } });
  assert.match(await dashboard.text(), /Owner dashboard/);
  const list = () =>
    visit('/api/manage-orders', {
      method: 'POST',
      headers: { origin, cookie, 'X-Store-Order': '1' },
      body: JSON.stringify({ op: 'list' }),
    });
  const result = await visit('/api/orders', {
    method: 'POST',
    headers: { origin, 'X-Store-Order': '1' },
    body: JSON.stringify({
      op: 'checkout',
      ticket: crypto.randomUUID(),
      customer: { name: 'Test customer', phone: '0820000000' },
      items: [{ id: 29, label: '', price: 199, qty: 1 }],
      kind: 'standard',
      method: 'bob-standard',
      revision: initial.settings.revision,
      delivery: 89,
    }),
  });
  assert.equal(result.status, 400);
  const placed = await visit('/api/orders', {
    method: 'POST',
    headers: { origin, 'X-Store-Order': '1' },
    body: JSON.stringify({
      op: 'checkout',
      ticket: crypto.randomUUID(),
      customer: { name: 'Test customer', phone: '0820000000' },
      items: [{ id: 29, label: '', price: 199, qty: 1 }],
      kind: 'collection',
      method: 'collect',
      revision: initial.settings.revision,
      delivery: 0,
    }),
  });
  assert.equal(placed.status, 200);
  const orders = (await (await list()).json()).orders;
  assert.equal(orders.length, 1);
  assert.equal(orders[0].total, 199);
  const logout = await visit('/api/auth/logout', {
    method: 'POST',
    headers: { origin, cookie, 'X-Store-Auth': '1', 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.ok(logout.ok);
  assert.equal((await list()).status, 401);
  console.log('Local preview, session isolation, price snapshot and test order passed.');
} finally {
  await store.close();
}
