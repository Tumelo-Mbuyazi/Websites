// The dashboard uses the shared department and inventory data from catalogue.js.
const el = (id) => document.getElementById(id);
const fields = el('form').elements;
function departmentOptions() {
  const old = el('deptFilter').value;
  const options = departments
    .map((name, i) => `<option value="${i}">${esc(name)}</option>`)
    .join('');
  fields.dept.innerHTML = options;
  el('deptFilter').innerHTML = '<option value="">All departments</option>' + options;
  el('deptFilter').value = old;
}

// Status labels match the options in admin.html, even if the menu is reordered.
function matchesStatus(product, status) {
  switch (status) {
    case 'Visible':
      return !isHidden(product);
    case 'Hidden':
      return isHidden(product);
    case 'Out of stock':
      return alertsFor(product).some((a) => a.units === 0);
    case 'Low stock':
      return alertsFor(product).some((a) => a.units > 0);
    case 'Untracked':
      return product.stock === '';
    case 'Missing price':
      return !product.price;
    default:
      return true;
  }
}

function inventoryRow(product) {
  const { id, name, dept, type, price, hidden, stock } = product;
  const image = source(id);
  const status = hidden
    ? 'Hidden'
    : config.categories[dept].hidden
      ? 'Category hidden'
      : sold(id)
        ? 'Out of stock'
        : alertsFor(product).length
          ? 'Check stock'
          : 'Visible';
  const offer = activeOffer(product);
  const quantity = stock === '' ? 'Untracked' : stock + ' in stock';

  return `
    <div class="item">
      ${image ? `<img alt="" src="${esc(image)}">` : '<small>No photo</small>'}
      <div>
        <b>${esc(name)}</b>
        <small>${esc(departments[dept])} · ${esc(type)}</small>
      </div>
      <div class="cost">${price ? 'R ' + Number(price).toFixed(2) : 'On request'}${offer && price ? `<small>${offer.percent}% off · R ${salePrice(price, offer.percent)}</small>` : ''}</div>
      <div>${status}<small>${quantity}</small></div>
      <div class="item-actions"><button onclick="edit(${id})">Edit</button></div>
    </div>`;
}

// Summary counts always refer to the entire inventory, even during a search.
function draw(page = 1) {
  const products = Object.values(records).reverse();
  const department = el('deptFilter').value;
  const query = el('query').value.toLowerCase().trim();
  const status = el('state').value;

  const results = products.filter((product) => {
    if (department !== '' && product.dept !== Number(department)) return false;
    if (!matchesStatus(product, status)) return false;

    const details = [product.name, product.type, product.notes, departments[product.dept]];
    return details.join(' ').toLowerCase().includes(query);
  });

  el('count').textContent = results.length + ' of ' + products.length + ' products';
  el('items').innerHTML =
    pageRows(results, page, el('productPager'), draw).map(inventoryRow).join('') ||
    '<p>No matching products.</p>';
}

// Suggest types from existing products and show hair-specific fields when relevant.
function hints() {
  const d = Number(fields.dept.value);
  const types = new Set(
    Object.values(records)
      .filter((p) => p.dept === d)
      .map((p) => p.type),
  );
  for (const name of config.categories[d]?.types || []) types.add(name);
  if (d === 5)
    for (const t of [
      'Wigs',
      'Bundles',
      'Extensions',
      'Braiding hair',
      'Closures',
      'Frontals',
      'Hair tools',
      'Hair care',
    ])
      types.add(t);
  el('types').innerHTML = [...types]
    .map((t) => '<option value="' + esc(t) + '"></option>')
    .join('');
  el('hint').textContent =
    [
      'Size or finish',
      'Size and colour',
      'Volume or shade',
      'Model or capacity',
      'Size or colour',
      'Length, texture, colour, density and lace type',
    ].at(d) || 'Style or size';
  el('hint').textContent += '. Add one row for each available combination.';
  el('notesLabel').textContent =
    d === 5 ? 'Hair details · length, texture, colour and lace type' : 'Description';
  el('notes').placeholder =
    d === 5 ? 'Enter the details for this hair option' : 'Add product details';
}

// Reset the previous form before populating it, including checkboxes and uploads.
function edit(id) {
  el('form').reset();
  const p = records[id] || {
    id: 0,
    revision: 0,
    dept: Number(el('deptFilter').value || 0),
  };
  el('title').textContent = id ? 'Edit product' : 'Add product';
  for (const key of ['id', 'revision', 'name', 'dept', 'type', 'notes', 'price', 'stock'])
    fields[key].value = p[key] ?? '';
  prepareDetails(p);
  el('deleteProduct').hidden = !id;
  el('deleteProduct').onclick = () => deleteListing(id);
  fields.collection.value = p.collection || '';
  el('extraStock').open = false;
  el('extraPhotos').open = false;
  el('clearPhotos').hidden = !p.gallery?.length;
  el('optionGroup').open = !!p.variants?.length;
  el('variants').replaceChildren();
  (p.variants || []).forEach(optionRow);
  syncStock();
  el('photoCount').textContent = '(' + (p.gallery?.length || 0) + ')';
  fields.namedItem('hidden').checked = !!p.hidden;
  el('error').textContent = '';
  hints();
  el('editor').showModal();
  el('editor').scrollTop = 0;
}

// A different department has its own product types.
fields.dept.onchange = () => {
  fields.type.value = '';
  hints();
};

el('create').onclick = () => edit(0);
for (const k of ['query', 'deptFilter', 'state']) el(k).oninput = () => draw();

// Send images as files and the option rows as one JSON field.
el('form').onsubmit = async (e) => {
  e.preventDefault();
  el('save').disabled = true;
  try {
    const body = new FormData(e.target);
    body.set(
      'variants',
      JSON.stringify(
        [...el('variants').children].map((row) => {
          const [label, price, stock] = row.querySelectorAll('input');
          return { label: label.value.trim(), price: price.value, stock: stock.value };
        }),
      ),
    );

    // The server checks the owner and revision again before accepting a change.
    const r = await fetch('/api/save', {
      method: 'POST',
      headers: { 'X-Store-Edit': '1', ...previewHeaders() },
      body,
    });
    if (r.status === 401) return leaveDashboard('expired');
    if (!r.ok) throw Error((await r.json()).message);
    el('editor').close();
    el('query').value = '';
    el('state').selectedIndex = 0;
    el('deptFilter').value = '';
    await init('Product saved.');
  } catch (err) {
    el('error').textContent = err.message;
  } finally {
    el('save').disabled = false;
  }
};

// Refresh from the server after a save to pick up new IDs and revision numbers.
async function init(message = '') {
  try {
    await loadStore(true);
    if (!isOwner) throw Error();
    await loadInventoryInfo();
    departmentOptions();
    renderDashboard();
    el('panel').hidden = false;
    el('status').textContent = message;
  } catch {
    el('panel').hidden = true;
    el('status').textContent =
      'Inventory unavailable. Please reload the dashboard or sign in again.';
  }
}

// With options, the server calculates total stock from the individual quantities.
function syncStock() {
  const count = el('variants').children.length;
  el('optionCount').textContent = count ? '(' + count + ')' : '';
  fields.stock.disabled = !!count;
  if (fields.stock.disabled) fields.stock.value = '';
  fields.stock.placeholder = fields.stock.disabled ? 'By option' : 'Untracked';
}

// Reuse the same row for existing options and newly added ones.
function optionRow(v = {}) {
  const row = document.createElement('div');
  row.className = 'optionrow';
  row.innerHTML = `
    <input required maxlength="100" placeholder="Option name"
      aria-label="Option name" value="${esc(v.label || '')}">
    <input type="number" min="0" max="9999999" step=".01" placeholder="Rand"
      aria-label="Option price" value="${esc(v.price || '')}">
    <input type="number" min="0" max="999999" placeholder="Units"
      aria-label="Option stock" value="${esc(v.stock || '')}">
    <button type="button" aria-label="Remove option">×</button>`;

  row.querySelector('button').onclick = () => {
    row.remove();
    syncStock();
  };
  el('variants').append(row);
  syncStock();
}

// Remove inventory from the page before navigating away from a closed session.
function leaveDashboard(reason) {
  el('panel').hidden = true;
  el('editor').close();
  el('manager').close();
  el('stockModal').close();
  el('paperViewer')?.remove();
  el('form').reset();
  el('items').replaceChildren();
  el('management').replaceChildren();
  records = {};
  location.replace('/admin?' + reason);
}

el('logout').onclick = async () => {
  el('logout').disabled = true;
  try {
    const response = await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Store-Auth': '1' },
      body: '{}',
    });
    if (!response.ok) throw Error();
    const result = await response.json();
    leaveDashboard(result.revoked ? 'logout' : 'localLogout');
  } catch {
    el('status').textContent = 'Unable to sign out. Check your connection and try again.';
    el('logout').disabled = false;
  }
};

// Recheck after switching tabs or restoring a page from browser history.
// The API also enforces permission on each edit, even between these checks.
async function checkSession() {
  if (document.hidden) return;
  try {
    const response = await fetch('/api/auth/session', {
      cache: 'no-store',
      headers: previewHeaders(),
    });
    if (!response.ok) throw Error();
    const session = await response.json();
    if (!session.active) leaveDashboard('expired');
  } catch {
    el('status').textContent =
      'Connection interrupted. Check your connection before saving.';
  }
}

window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
document.addEventListener('visibilitychange', checkSession);
setInterval(checkSession, 60000);
bindManager();
init();
