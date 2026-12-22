import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Run the owner forms, refresh the storefront, and verify the result as a shopper.
// This entire suite is isolated in the disposable database transaction.
export async function testStoreFlows({ db, openPage, until, request }) {
  await db.exec('begin');
  const { w, get } = openPage(true);
  await until(() => get('#sections button'));
  const saveDialog = async (dialog, form, err) => {
    assert.ok(get(form).checkValidity(), get(form).querySelector(':invalid')?.outerHTML);
    get(form).requestSubmit();
    await until(
      () =>
        !get(dialog).open || (get(err).textContent && get(err).textContent !== 'Saving…'),
    );
    assert.ok(!get(dialog).open, get(err).textContent);
    await until(
      () =>
        get('#status').textContent &&
        !get('#save').disabled &&
        !get('#stockSubmit').disabled,
    );
  };
  const saveSetting = () => saveDialog('#manager', '#manageForm', '#manageError');
  const saveProduct = () => saveDialog('#editor', '#form', '#error');
  const readShop = async () => (await request('/api/catalogue')).json();
  const fill = (form, values) => {
    for (const [name, value] of Object.entries(values)) {
      const field = get(form).elements.namedItem(name);
      field.value = value;
      field.dispatchEvent(new w.Event('change', { bubbles: true }));
    }
  };

  w.go('categories');
  w.manage();
  fill('#manageForm', { name: 'Travel gear', types: 'Travel sets' });
  await saveSetting();
  assert.match(get('#management').textContent, /Travel gear/);
  for (const kind of ['brand', 'supplier']) {
    w.go(kind + 's');
    w.partnerDialog(kind);
    fill('#stockForm', { name: 'Test ' + kind });
    await saveDialog('#stockModal', '#stockForm', '#stockError');
    await until(() => get('#partnerRows')?.textContent.includes('Test ' + kind));
  }

  w.go('products');
  get('#create').click();
  fill('#form', {
    name: 'Weekend kit',
    dept: '6',
    type: 'Travel sets',
    price: '240',
    threshold: '2',
    collection: 'Featured',
  });
  for (const key of ['brand', 'supplier']) get('#form').elements[key].selectedIndex = 1;
  w.optionRow({ label: 'Blue', price: '250', stock: '2' });
  w.optionRow({ label: 'Green', price: '300', stock: '0' });
  await saveProduct();
  const created = (await readShop()).items.find((p) => p.name === 'Weekend kit');
  assert.equal(created.stock, '2');
  assert.equal(created.dept, 6);
  assert.equal(created.variants.length, 2);
  assert.equal(created.supplier, undefined);
  w.go('stock');
  assert.match(get('#management').textContent, /Weekend kit/);

  w.go('offers');
  w.manage();
  fill('#manageForm', {
    title: 'Weekend deal',
    percent: '20',
    scope: 'product',
    target: String(created.id),
  });
  await saveSetting();
  w.go('banners');
  w.manage(0);
  fill('#manageForm', { title: 'Travel collection', dept: '6' });
  await saveSetting();

  const home = openPage(false, 'index.html');

  // Drive the storefront clock and record the fades without waiting in real time.
  const { w: browser } = home;
  Object.defineProperty(browser.document, 'hidden', { value: false });
  let tick;
  let interval;
  browser.setInterval = (callback, delay) => {
    tick = callback;
    interval = delay;
    return 1;
  };
  browser.matchMedia = () => ({ matches: false });
  browser.HTMLImageElement.prototype.decode = async () => {};
  const fades = [];
  browser.Element.prototype.animate = function (frames, options) {
    if (this.classList.contains('promoArt')) {
      fades.push([frames[0].opacity, frames[1].opacity, options.duration]);
    }
    return { finished: Promise.resolve() };
  };

  await until(() => home.get('#banner'));
  assert.match(home.get('#copy').textContent, /Travel collection/);
  assert.ok(home.get('#copy a[href="index.html?dept=6"]'));
  assert.match(home.get('#menuList').textContent, /Travel gear/);
  assert.match(home.get('#content').textContent, /Weekend deal|20% off/);
  assert.equal(home.get('#banner button, #pause, .dots'), null);
  assert.equal(interval, 5000);

  // A focused shopping link stays still. After focus leaves, loop back to slide one.
  const link = home.get('#banner .current a');
  link.focus();
  tick();
  await Promise.resolve();
  assert.equal(home.get('#banner .current a'), link);
  link.blur();
  const panels = [...browser.document.querySelectorAll('#banner .promotion')];
  assert.ok(panels.length > 1);
  for (let i = 1; i <= panels.length; i++) {
    tick();
    const next = panels[i % panels.length];
    await until(() => next.classList.contains('current') && !home.get('.outgoing'));
    assert.equal(next.inert, false);
    assert.deepEqual(fades[i - 1], [0, 1, 1500]);
  }
  assert.equal(fades.length, panels.length);
  home.w.close();

  const results = openPage(false, 'index.html?q=weekend+blue');
  await until(() => results.get('#results'));
  assert.equal(results.w.document.querySelectorAll('#results .card').length, 1);
  assert.match(results.get('#results').textContent, /200.00/);
  results.get('#filters button:last-child').click();
  assert.match(results.get('#results').textContent, /Weekend kit/);
  results.w.close();

  const shop = openPage(false, 'product.html?id=' + created.id);
  await until(() => shop.get('#add'));
  assert.match(shop.get('#amount').textContent, /200.00/);
  assert.ok(shop.get('.choice[data-index="1"]').disabled);
  shop.get('[data-like="' + created.id + '"]').click();
  shop.w.favourites();
  assert.match(shop.get('#modal').textContent, /Weekend kit/);
  shop.get('#modal').close();
  shop.get('#plus').click();
  assert.equal(shop.get('#units').textContent, '2');
  shop.get('#add').click();
  assert.match(shop.get('#modal').textContent, /400.00/);
  shop.w.change(0, -1);
  assert.match(shop.get('#modal').textContent, /200.00/);
  shop.w.change(0, -1);
  assert.match(shop.get('#modal').textContent, /empty/);
  shop.w.close();

  w.go('offers');
  w.removeEntry(0);
  await until(() => get('#management').textContent.includes('No discounts yet'));
  w.go('products');
  w.edit(created.id);
  get('#form').elements.namedItem('hidden').checked = true;
  await saveProduct();
  assert.deepEqual(
    (await readShop()).items.find((p) => p.id === created.id),
    { id: created.id, hidden: true },
  );
  w.edit(created.id);
  get('#form').elements.namedItem('hidden').checked = false;
  await saveProduct();
  const current = (await readShop()).items.find((p) => p.id === created.id);
  assert.equal(current.name, 'Weekend kit');

  // Send actual multipart bodies to the product and banner routes.
  const picture = readFileSync('public/images/01.jpg');
  const file = new Blob([picture], { type: 'image/jpeg' });
  const upload = async (endpoint, data, owner = true) =>
    request(
      '/api/' + endpoint,
      {
        method: 'POST',
        headers: { 'X-Store-Edit': '1' },
        body: data,
      },
      owner,
    );
  const banner = new FormData();
  banner.set('image', file, 'image.jpg');
  assert.equal((await upload('banner', banner, false)).status, 401);
  const uploaded = await (await upload('banner', banner)).json();
  assert.match(uploaded.image, /^\/media\//);
  const product = new FormData();
  for (const key of ['id', 'revision', 'name', 'dept', 'type', 'price'])
    product.set(key, String(current[key]));
  product.set('variants', JSON.stringify(current.variants));
  product.set('image', file, 'image.jpg');
  product.append('extra', file, 'detail.jpg');
  assert.equal((await upload('save', product)).status, 200);
  const updated = (await readShop()).items.find((p) => p.id === created.id);
  assert.equal(updated.gallery.length, 1);
  for (const key of [updated.image, updated.gallery[0], uploaded.image]) {
    const image = await request(key);
    assert.equal(image.headers.get('content-type'), 'image/jpeg');
    assert.equal((await image.arrayBuffer()).byteLength, picture.length);
  }
  w.close();
  await db.exec('rollback');
  console.log(
    'Product editing, photos, categories, partners, discounts, banners, search, favourites and bag passed.',
  );
}
