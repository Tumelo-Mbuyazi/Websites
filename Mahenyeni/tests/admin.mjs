// All identities, tokens, and email deliveries here are simulated in memory.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const example = 'https://store.example';
const preview = 'https://preview.example.invalid';
const developer = 'developer@example.test';
const email = 'owner@example.test';
const password = crypto.randomUUID();
const testCode = String((crypto.getRandomValues(new Uint32Array(1))[0] % 800000) + 100000);
const env = {
  MAH_PREVIEW_HOST: new URL(preview).hostname,
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
  MAH_CATALOGUE_TOKEN: crypto.randomUUID(),
};
const siteHeaders = {
  'oai-authenticated-user-id': 'example-id',
  'oai-authenticated-user-email': developer,
};

// Use the real source, with a test-only preview email and miniature asset map.
const digest = createHash('sha256').update(developer).digest('hex');
const auth = readFileSync('auth.mjs', 'utf8').replace(/'[a-f0-9]{64}'/, "'" + digest + "'");
const server = readFileSync('server.mjs', 'utf8').replace(
  /^import [^;]* from '\.\/auth\.mjs';/m,
  '',
);
const files = {};
for (const page of ['login', 'admin', 'index']) {
  files['/' + page + '.html'] = readFileSync('public/' + page + '.html').toString('base64');
}
const source = 'const files = ' + JSON.stringify(files) + ';\n' + auth + '\n' + server;
const { default: worker } = await import(
  'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
);

let assigned = false;
let revoked = false;
let simulatedOutage = false;
let passwordChanges = 0;
let recoveryRequests = 0;
let lastVerification = '';
const inventory = Array.from({ length: 38 }, (_, i) => ({
  id: i + 1,
  hidden: i === 35,
  name: 'Item',
})).filter((p) => p.id !== 31);

globalThis.fetch = async (url, options) => {
  const path = url.slice(env.SUPABASE_URL.length);
  const body = options.body && JSON.parse(options.body);
  if (path === '/functions/v1/mah-catalogue') {
    assert.equal(options.headers['x-store-token'], env.MAH_CATALOGUE_TOKEN);
    if (body.method === 'preview') return Response.json(!assigned);
    if (body.method === 'settings')
      return Response.json({ names: [], config: {}, revision: 0 });
    assert.equal(body.method, 'catalogue');
    return Response.json(inventory);
  }

  assert.equal(options.headers.apikey, env.SUPABASE_PUBLISHABLE_KEY);
  const authorised = options.headers.Authorization === 'Bearer test.owner.signature';
  if (path === '/rest/v1/rpc/mahenyeni_admin_state') {
    if (simulatedOutage) throw Error('Unavailable');
    return Response.json(
      !assigned ? 'unassigned' : authorised && !revoked ? 'owner' : 'denied',
    );
  }
  if (path === '/auth/v1/token?grant_type=password') {
    if (body.password !== password) return Response.json({}, { status: 400 });
    revoked = false;
    return Response.json({
      access_token: body.email === email ? 'test.owner.signature' : 'test.other.signature',
      expires_in: 7200,
    });
  }
  if (path === '/auth/v1/recover') {
    recoveryRequests++;
    return Response.json({});
  }
  if (path === '/auth/v1/verify') {
    lastVerification = body.type;
    if (body.token !== testCode) return Response.json({}, { status: 400 });
    revoked = false;
    return Response.json({
      access_token: body.email === email ? 'test.owner.signature' : 'test.other.signature',
    });
  }
  if (path === '/auth/v1/user') {
    assert.equal(authorised, true);
    assert.equal(options.method, 'PUT');
    passwordChanges++;
    return Response.json({});
  }
  if (path.startsWith('/auth/v1/logout?scope=')) {
    if (authorised) revoked = true;
    return new Response(null, { status: 204 });
  }
  throw Error('Unexpected request');
};

function get(path, headers = {}, origin = example) {
  return worker.fetch(new Request(origin + path, { headers }), env);
}
function post(action, body = {}, headers = {}, origin = example) {
  return worker.fetch(
    new Request(origin + '/api/auth/' + action, {
      method: 'POST',
      headers: {
        'X-Store-Auth': '1',
        'Content-Type': 'application/json',
        Origin: origin,
        ...headers,
      },
      body: JSON.stringify(body),
    }),
    env,
  );
}
function session(response) {
  const value = response.headers.get('set-cookie');
  assert.match(value, /HttpOnly; Secure; SameSite=Lax; Max-Age=3600/);
  return { Cookie: value.split(';')[0] };
}
const credentials = { email, password };
const guest = { email: 'another@example.test', password };

// A page request alone is never an admin session.
for (const path of ['/admin', '/admin.html']) {
  const html = await (await get(path)).text();
  assert.match(html, /Owner sign-in/);
  assert.doesNotMatch(html, /id="panel"/);
}
assert.doesNotMatch(await (await get('/')).text(), /href="[^"]*admin/);
assert.equal((await post('preview', {}, siteHeaders)).status, 403);
assert.equal((await post('preview', {}, {}, preview)).status, 403);
assert.equal(
  (await post('login', credentials, { Origin: 'https://other.example' })).status,
  403,
);

// Only the original trusted preview identity works, and only until handover.
const previewSession = session(await post('preview', {}, siteHeaders, preview));
assert.match(
  await (await get('/admin', { ...previewSession, ...siteHeaders }, preview)).text(),
  /id="panel" hidden/,
);
assert.match(await (await get('/admin', previewSession, preview)).text(), /Owner sign-in/);
assert.match(
  await (await get('/admin?preview=1', siteHeaders, preview)).text(),
  /id="panel" hidden/,
);
assert.match(await (await get('/admin?preview=1', {}, preview)).text(), /Owner sign-in/);
assigned = true;
assert.match(
  await (await get('/admin?preview=1', siteHeaders, preview)).text(),
  /Owner sign-in/,
);
assert.match(
  await (await get('/admin', { ...previewSession, ...siteHeaders }, preview)).text(),
  /Owner sign-in/,
);
assert.equal((await post('preview', {}, siteHeaders, preview)).status, 403);

// A successful Supabase login alone cannot authorise a second account.
assert.equal((await post('login', guest)).status, 401);
assert.equal((await post('login', { email, password: crypto.randomUUID() })).status, 401);
const signedIn = await post('login', credentials);
const owner = session(signedIn);
assert.doesNotMatch(await signedIn.text(), /signature|password|access_token/);
assert.match(await (await get('/admin', owner)).text(), /id="panel" hidden/);
assert.equal((await get('/api/catalogue', { 'X-Store-Admin': '1' })).status, 401);
const adminItems = await (
  await get('/api/catalogue', { ...owner, 'X-Store-Admin': '1' })
).json();
assert.equal(adminItems.owner, true);
assert.equal(adminItems.items.find((p) => p.id === 36).name, 'Item');
const publicItems = await (await get('/api/catalogue', owner)).json();
assert.equal(publicItems.items.find((p) => p.id === 36).name, undefined);

const save = (origin, headers) =>
  worker.fetch(
    new Request(example + '/api/save', {
      method: 'POST',
      headers: { origin, 'X-Store-Edit': '1', ...headers },
      body: new FormData(),
    }),
    env,
  );
assert.equal((await save('https://other.example', owner)).status, 403);
assert.equal((await save(example, {})).status, 401);
assert.equal((await save(example, owner)).status, 400); // Reached form validation.

simulatedOutage = true;
assert.equal((await save(example, owner)).status, 503);
simulatedOutage = false;
const logout = await post('logout', {}, owner);
assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
assert.equal(revoked, true);
assert.equal((await save(example, owner)).status, 401);

// Invitation and password recovery both need an approved session before changing credentials.
assert.equal((await post('forgot', { email })).status, 200);
assert.equal(recoveryRequests, 1);
assert.equal(
  (await post('reset', { ...credentials, code: String(Number(testCode) + 1) })).status,
  400,
);
assert.equal((await post('activate', { ...guest, code: testCode })).status, 400);
assert.equal(passwordChanges, 0);
for (const action of ['activate', 'reset']) {
  assert.equal((await post(action, { ...credentials, code: testCode })).status, 200);
  assert.equal(lastVerification, action === 'activate' ? 'invite' : 'recovery');
  assert.equal(revoked, true);
}
assert.equal(passwordChanges, 2);
console.log('Admin route, handover, session, logout and password checks passed.');
