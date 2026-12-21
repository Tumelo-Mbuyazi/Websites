import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { api } from '../server.mjs';
import { createHash, randomBytes } from 'node:crypto';

// Use a disposable token and run the Edge Function entirely in memory.
const token = randomBytes(32).toString('hex');
const env = { SUPABASE_URL: 'https://example.supabase.co', MAH_CATALOGUE_TOKEN: token };
const digest = createHash('sha256').update(token).digest('hex');
const code = fs.readFileSync('supabase/functions/mah-catalogue/index.ts', 'utf8');
const edge = stripTypeScriptTypes(code);
let handle,
  calls = 0;
globalThis.Deno = {
  serve: (fn) => (handle = fn),
  env: {
    get: (name) =>
      ({
        MAH_TOKEN_DIGEST: digest,
        SUPABASE_URL: env.SUPABASE_URL,
        SUPABASE_SECRET_KEYS: '{"default":"test-only"}',
      })[name],
  },
};
await import('data:text/javascript;base64,' + Buffer.from(edge).toString('base64'));
const items = Array.from({ length: 38 }, (_, i) => ({
  id: i + 1,
  hidden: i === 35,
  name: 'Example',
  revision: 1,
})).filter((p) => p.id !== 31);

// Intercept every request so no test can write to production.
globalThis.fetch = async (url, init) => {
  if (url.endsWith('/functions/v1/mah-catalogue')) return handle(new Request(url, init));
  calls++;
  assert.equal(init.headers.get('apikey'), 'test-only');
  const body = JSON.parse(init.body);
  if (url.endsWith('mahenyeni_settings'))
    return Response.json({ names: [], config: {}, revision: 0 });
  if (url.endsWith('mahenyeni_save')) {
    assert.equal(body.expected, 1);
    return Response.json(true);
  }
  return Response.json(items.filter((p) => !body.wanted || p.id === body.wanted));
};

// Invalid tokens and unsupported operations must never reach the database.
const probe = (method, key) =>
  handle(
    new Request('https://example.invalid', {
      method: 'POST',
      headers: { 'x-store-token': key },
      body: JSON.stringify({ method }),
    }),
  );
assert.equal((await probe('save', '0'.repeat(64))).status, 401);
assert.equal((await probe('other', token)).status, 400);
assert.equal(calls, 0);

// Only an owner may see the details of a hidden listing.
const get = async (owner) =>
  await (await api(new Request('https://store.example/api/catalogue'), env, owner)).json();
const inventory = await get(true);
assert.equal(inventory.backend, 'Supabase PostgreSQL');
const shopper = await get(false);
assert.equal(shopper.items.length, 37);
assert.equal(shopper.items.find((p) => p.id === 36).name, undefined);

// Try the same edit as a shopper and as the authorised owner.
const form = new FormData();
for (const [key, value] of Object.entries({
  id: 29,
  revision: 1,
  dept: 0,
  name: 'Travel Tumblers',
  type: 'Drinkware',
}))
  form.set(key, value);
const save = (owner) =>
  api(
    new Request('https://store.example/api/save', {
      method: 'POST',
      headers: { 'X-Store-Edit': '1' },
      body: form,
    }),
    env,
    owner,
  );
assert.equal((await save(false)).status, 403);
assert.equal((await save(true)).status, 200);
console.log('Gateway checks passed with simulated network');
