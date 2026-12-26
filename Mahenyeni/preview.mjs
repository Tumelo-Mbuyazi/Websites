// Standalone, loopback-only practice store. This file is outside public/ and
// the hosted build never imports it. No .env, Supabase account or API key is used.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { route } from './server.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url));
const origin = 'http://127.0.0.1:8788';

export async function practiceStore() {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema store_access;
    create function store_access.current_permission() returns text language sql
      as $$ select 'unassigned'::text $$;
  `);
  for (const name of [
    '01-schema',
    '02-products',
    '04-store-management',
    '05-orders',
    '06-inventory',
    '07-delivery',
    '08-returns',
    '09-catalogue-access',
    'sample-shop',
  ]) {
    await db.exec(read('supabase/' + name + '.sql').toString());
  }
  await db.exec('set role service_role');
  const media = new Map();
  const backend = 'https://isolated-preview.supabase.co';
  const env = {
    SUPABASE_URL: backend,
    SUPABASE_SECRET_KEY: 'local-only',
    SUPABASE_PUBLISHABLE_KEY: 'local-only',
    BUCKET: {
      async put(key, body, meta) {
        media.set(key, { body, ...meta });
      },
      async get(key) {
        return media.get(key);
      },
    },
  };
  const adminLink = origin + '/open/' + randomUUID();
  const sessionName = 'mah-practice';
  let session;
  const rpc = {
    settings: ['select public.mahenyeni_settings() as result', []],
    catalogue: ['select public.mahenyeni_catalogue($1) as result', ['wanted']],
    configure: [
      'select public.mahenyeni_configure($1,$2) as result',
      ['expected', 'settings'],
    ],
    save: ['select public.mahenyeni_save($1,$2,$3) as result', ['pid', 'expected', 'item']],
    orders: ['select public.mahenyeni_orders($1,$2) as result', ['op', 'payload']],
    inventory: ['select public.mahenyeni_inventory($1,$2) as result', ['op', 'payload']],
  };

  // Isolate the server transport in this CLI process. No request is forwarded
  // to the internet. Use the same SQL procedures as the connected website.
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const target = new URL(url);
    if (target.origin !== backend) throw Error('Network disabled in practice mode');
    if (target.pathname === '/auth/v1/logout') return Response.json({});
    const prefix = '/rest/v1/rpc/mahenyeni_';
    if (!target.pathname.startsWith(prefix)) return new Response(null, { status: 404 });
    const name = target.pathname.slice(prefix.length);
    if (name === 'admin_state') {
      const ok = session && init.headers.Authorization === 'Bearer ' + session;
      return Response.json(ok ? 'owner' : 'denied');
    }
    if (!Object.hasOwn(rpc, name)) return new Response(null, { status: 404 });
    const [query, keys] = rpc[name];
    const args = JSON.parse(init.body);
    const values = keys.map((key) =>
      args[key] && typeof args[key] === 'object' ? JSON.stringify(args[key]) : args[key],
    );
    const { rows } = await db.query(query, values);
    return Response.json(rows[0].result);
  };

  function asset(path) {
    if (!/^\/(images\/)?[a-z0-9-]+\.(html|js|css|png|jpg|svg)$/.test(path)) return null;
    try {
      const bytes = read('public' + path);
      if (!path.endsWith('.html')) return bytes;
      return new TextEncoder().encode(
        bytes
          .toString()
          .replace(
            /<body[^>]*>/,
            (tag) =>
              tag +
              '<div class="demo-note">Local practice store · Use sample details only. Changes reset when the server stops.</div>',
          ),
      );
    } catch {
      return null;
    }
  }

  async function handle(request) {
    const url = new URL(request.url);
    if (url.origin !== origin) return new Response(null, { status: 403 });
    if (request.method === 'GET' && request.url === adminLink) {
      session = 'preview.' + randomUUID() + '.local';
      return new Response(null, {
        status: 303,
        headers: {
          Location: '/admin',
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
          'Set-Cookie': sessionName + '=' + session + '; HttpOnly; SameSite=Strict; Path=/',
        },
      });
    }

    // Only the random session issued here can authorise local admin requests.
    const headers = new Headers(request.headers);
    const signedIn =
      session &&
      headers
        .get('cookie')
        ?.split(/;\s*/)
        .includes(sessionName + '=' + session);
    headers.delete('cookie');
    if (signedIn) headers.set('cookie', '__Host-mahenyeni=' + session);
    if (
      url.pathname.startsWith('/api/auth/') &&
      !['/api/auth/session', '/api/auth/logout'].includes(url.pathname)
    )
      return Response.json(
        { message: 'Open the admin link printed in your terminal.' },
        { status: 403 },
      );
    if (
      (['/admin', '/admin.html'].includes(url.pathname) && !signedIn) ||
      url.pathname === '/login.html'
    ) {
      return new Response(
        'Open the admin link printed by npm run preview. No client login is needed here.',
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
    const result = await route(new Request(request, { headers }), env, asset);
    if (signedIn && result.ok && url.pathname === '/api/auth/logout') {
      session = undefined;
      result.headers.set(
        'Set-Cookie',
        sessionName + '=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict',
      );
    }
    return result;
  }
  return {
    origin,
    adminLink,
    handle,
    async close() {
      globalThis.fetch = previousFetch;
      await db.close();
    },
  };
}

if (import.meta.main) {
  const store = await practiceStore();
  const server = createServer(async (req, res) => {
    try {
      if (
        req.headers.host !== '127.0.0.1:8788' ||
        (req.method !== 'GET' && req.headers.origin !== origin)
      ) {
        res.writeHead(403).end();
        return;
      }
      const request = new Request(origin + req.url, {
        method: req.method,
        headers: req.headers,
        body: req.method === 'GET' ? undefined : req,
        duplex: 'half',
      });
      const response = await store.handle(request);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      res.writeHead(500).end('Could not open the practice store.');
    }
  });
  server.listen(8788, '127.0.0.1', () => {
    console.log('Practice store', origin);
    console.log('Private practice dashboard', store.adminLink);
    console.log('Press Control+C to stop and discard the practice data.');
  });
}
