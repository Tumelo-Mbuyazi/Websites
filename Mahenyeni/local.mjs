// Local development only. The loopback server must never be exposed to the internet.
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import { route } from './server.mjs';
import { fileURLToPath } from 'node:url';

// Resolve all development files relative to this script.
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
fs.mkdirSync('data', { recursive: true });
const db = new DatabaseSync('data/store.db');
db.exec(
  fs
    .readFileSync('drizzle/0000_catalog.sql', 'utf8')
    .replace('CREATE TABLE', 'CREATE TABLE IF NOT EXISTS'),
);

// Adapt local SQLite and disk storage to the same API used by the hosted Worker.
const env = {
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  DB: {
    prepare(sql) {
      const s = db.prepare(sql);
      return {
        all: () => ({ results: s.all() }),
        bind: (...args) => ({
          first: () => s.get(...args),
          run: () => ({ meta: s.run(...args) }),
        }),
      };
    },
  },
  BUCKET: {
    put(key, bytes, opts) {
      fs.writeFileSync('data/' + key.slice(6), bytes);
      fs.writeFileSync('data/' + key.slice(6) + '.type', opts.httpMetadata.contentType);
    },
    get(key) {
      let f = 'data/' + key.slice(6);
      return fs.existsSync(f)
        ? {
            body: fs.readFileSync(f),
            httpMetadata: { contentType: fs.readFileSync(f + '.type', 'utf8') },
          }
        : null;
    },
  },
};

// Local testing requires the same owner login. Never trust proxy identity headers here.
const base = 'http://127.0.0.1:8787';
createServer(async (req, res) => {
  try {
    if (
      req.headers.host !== '127.0.0.1:8787' ||
      (req.method !== 'GET' && req.headers.origin !== base)
    ) {
      res.writeHead(403).end();
      return;
    }
    const request = new Request(base + req.url, {
      method: req.method,
      headers: req.headers,
      body: req.method === 'POST' ? req : undefined,
      duplex: 'half',
    });
    const response = await route(request, env, (path) => {
      if (!/^\/(images\/)?[a-z0-9-]+\.(html|js|css|png|jpg|svg)$/.test(path)) return null;
      return fs.existsSync('public' + path) ? fs.readFileSync('public' + path) : null;
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(500).end();
  }
}).listen(8787, '127.0.0.1', () => console.log(base));
