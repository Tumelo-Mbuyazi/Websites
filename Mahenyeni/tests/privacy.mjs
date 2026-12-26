// Check source text and comments without putting the matching value in logs.
// This covers common accidental leaks. It is not a substitute for code review.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

const patterns = [
  /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/,
  /(?:sb_secret_|github_pat_|gh[pousr]_|sk_live_)[a-zA-Z0-9_-]{16,}/,
  /eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{10,}/,
  /postgres(?:ql)?:\/\/[^\s/:]+:[^\s@]+@/i,
  /\b(?:password|passwd|passphrase)\s*[:=]\s*['"][^'"\r\n]+['"]/i,
  /\b(?:password|passwd|passphrase|SUPABASE_SECRET_KEY|MAH_CATALOGUE_TOKEN)\s*[:=]\s*(?:['"])?[\w+/.=-]{16,}(?:['"])?(?:\s|[,;]|$)/i,
];
const problems = [];
let count = 0;

function scan(dir) {
  for (const file of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, file.name);
    if (file.isDirectory()) {
      if (!['.git', 'node_modules', 'data', 'dist'].includes(file.name)) scan(path);
      continue;
    }
    if (!file.isFile() || (file.name.startsWith('.env') && file.name !== '.env.example'))
      continue;
    if (/\.(?:png|jpe?g|webp|woff2?)$/i.test(path)) continue;
    count++;
    const text = readFileSync(path, 'utf8');
    text.split(/\r?\n/).forEach((line, index) => {
      if (
        patterns.some((pattern) =>
          pattern.test(line.replace(/process\.env\.[A-Z_]+/g, 'env')),
        )
      )
        problems.push(path + ' line ' + (index + 1));
    });
    if (
      path.startsWith('public/') &&
      /SUPABASE_SECRET_KEY|MAH_CATALOGUE_TOKEN|service_role/.test(text)
    )
      problems.push(path + ' contains a server-only identifier');
    if (file.name === '.env.example' && /^[A-Z_]+=\S/m.test(text))
      problems.push(path + ' populated variable');
  }
}

scan('.');
assert.equal(problems.length, 0, 'Review potential credentials in ' + problems.join(', '));
const source = (file) => readFileSync(file, 'utf8');
assert.match(source('.gitignore'), /^\.env$/m);
assert.doesNotMatch(source('public/login.js'), /\b(localStorage|sessionStorage|console\.)/);
const login = new JSDOM(source('public/login.html'));
const fields = login.window.document;
assert.equal(fields.querySelector('#access').method, 'post');
for (const id of ['password', 'confirm']) {
  const field = fields.getElementById(id);
  assert.equal(field.type, 'password');
  assert.equal(field.value, '');
}
login.window.close();
if (existsSync('public/.env'))
  throw Error('Remove local configuration from public assets.');
console.log(
  'Checked ' +
    count +
    ' source, config and documentation files, including comments. Login privacy checks passed.',
);
