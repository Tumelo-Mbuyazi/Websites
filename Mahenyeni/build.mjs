import fs from 'node:fs';

// Embed only public assets in the Worker. Server code and credentials stay out of this map.
const assets = {};
for (const file of fs.readdirSync('public', { recursive: true })) {
  const path = 'public/' + file;
  if (fs.statSync(path).isFile())
    assets['/' + file] = fs.readFileSync(path).toString('base64');
}

// Write the generated bundle separately so the editable source stays readable.
fs.mkdirSync('dist/server', { recursive: true });
// Package the two server modules in one Worker without adding a runtime loader.
const auth = fs.readFileSync('auth.mjs', 'utf8');
const server = fs
  .readFileSync('server.mjs', 'utf8')
  .replace(/^import [^;]* from '\.\/auth\.mjs';/m, '');
fs.writeFileSync(
  'dist/server/index.js',
  'const files=' + JSON.stringify(assets) + ';\n' + auth + '\n' + server,
);
