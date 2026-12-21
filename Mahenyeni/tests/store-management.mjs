// These fixtures never contact the live database, publish a promotion or upload a photo.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { api } from '../server.mjs';

const code = fs.readFileSync('public/catalogue.js', 'utf8');
const { storeDefaults, salePrice } = vm.runInNewContext(
  code + '\n;({storeDefaults,salePrice})',
);
const initial = storeDefaults();
const env = { SUPABASE_URL: 'https://example.supabase.co', MAH_CATALOGUE_TOKEN: 'test' };
let current = { revision: 0, config: {}, names: initial.categories.map((c) => c.name) };
let writes = 0;
globalThis.fetch = async (url, init) => {
  assert.equal(url, env.SUPABASE_URL + '/functions/v1/mah-catalogue');
  const { method, params } = JSON.parse(init.body);
  if (method === 'settings') return Response.json(current);
  if (method === 'configure') {
    assert.equal(params.expected, current.revision);
    writes++;
    current = {
      config: params.settings,
      revision: current.revision + 1,
      names: params.settings.categories.map((c) => c.name),
    };
    return Response.json(true);
  }
  if (method === 'catalogue')
    return Response.json(
      Array.from({ length: 38 }, (_, i) => ({
        id: i + 1,
        name: 'Sample',
        dept: i % 6,
      })).filter((p) => p.id !== 31),
    );
  throw Error('Unexpected call');
};

const publish = (config, owner = true, revision = current.revision) =>
  api(
    new Request('https://example.test/api/settings', {
      method: 'POST',
      headers: { 'X-Store-Edit': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ revision, config }),
    }),
    env,
    owner,
  );

assert.equal((await publish(initial, false)).status, 403);
assert.equal((await publish({ ...initial, banners: [] })).status, 400);
assert.equal(
  (await publish({ ...initial, categories: initial.categories.slice(1) })).status,
  400,
);
assert.equal((await publish({ ...initial, threshold: -1 })).status, 400);
assert.equal((await publish({ ...initial, whatsapp: 'invalid' })).status, 400);
assert.equal(writes, 0);

initial.categories.push({ name: 'Outdoor', hidden: false, types: ['Camping'] });
initial.categories[3].hidden = true;
initial.offers = [{ title: 'Special', percent: 15, scope: 'all', target: 0, active: true }];
initial.banners[1].active = false;
assert.equal((await publish(initial)).status, 200);
assert.equal((await publish(initial, true, 0)).status, 409);
assert.equal(writes, 1);
assert.equal(salePrice('100.10', 15), '85.09');
assert.equal(salePrice('', 15), '');
const customer = await (
  await api(new Request('https://example.test/api/catalogue'), env, false)
).json();
assert.equal(customer.settings.config.banners.length, 2);
assert.equal(customer.items.find((item) => item.id === 4).name, undefined);
assert.equal(customer.settings.names[6], 'Outdoor');
assert.equal(customer.settings.config.threshold, undefined);
console.log('Settings, revision, category visibility and price tests passed.');
