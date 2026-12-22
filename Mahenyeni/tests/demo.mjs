// GitHub Pages must never collect delivery details or reach the real store.
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => readFileSync('public/' + path, 'utf8');
const { window: w } = new JSDOM(read('index.html'), {
  url: 'https://tumelo-mbuyazi.github.io/Websites/Mahenyeni/public/index.html',
  runScripts: 'dangerously',
});
let attempts = 0;
w.fetch = async () => {
  attempts++;
  throw Error('Unexpected network request');
};
w.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
for (const script of w.document.querySelectorAll('script[src]')) {
  const tag = w.document.createElement('script');
  tag.textContent = read(script.getAttribute('src'));
  w.document.body.appendChild(tag);
}
await new Promise((resolve) => setImmediate(resolve));
const select = (selector) => w.document.querySelector(selector);
assert.match(select('.demo-note').textContent, /Orders are disabled/);
assert.match(select('#content').textContent, /Travel Tumblers/);
assert.equal(w.price(29), 'R 199.00');
assert.equal(w.price(13), 'R 699.00');
assert.match(select('#content').textContent, /R 199.00/);
w.quick(29);
w.bag();
assert.match(select('dialog').textContent, /Prepare enquiry/);
assert.doesNotMatch(select('dialog').textContent, /Checkout|My orders/);
assert.match(select('dialog').textContent, /R 199.00/);
assert.equal(attempts, 0);
w.close();
console.log('Portfolio catalogue and offline shopping bag passed.');
