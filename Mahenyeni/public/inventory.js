// Supplier details and costs come from a separate, owner-only API.
let partners = [];
let profiles = new Map();
const productInfo = (p) => profiles.get(p.id) || {};
const partnerName = (id) => partners.find((p) => p.id === id)?.name || '';
const stockLabel = (n) => (n == null ? 'Untracked' : n + ' units');
const asUnits = (v) => (v === '' || v == null ? null : Number(v));
const rand = (value) =>
  Number(value).toLocaleString('en-ZA', { style: 'currency', currency: 'ZAR' });

async function stockRequest(op, data = {}) {
  const response = await fetch('/api/inventory', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Store-Edit': '1',
      ...previewHeaders(),
    },
    body: JSON.stringify({ op, ...data }),
  });
  if (response.status === 401) {
    leaveDashboard('expired');
    throw Error('Please sign in again.');
  }
  const result = await response.json();
  if (!response.ok) throw Error(result.message || 'Unable to update inventory. Try again.');
  return result;
}

async function loadInventoryInfo() {
  const result = await stockRequest('list');
  profiles = new Map(result.details.map((d) => [d.product_id, d]));
  partners = result.partners;
}

function partnerOptions(kind, label) {
  return (
    `<option value="">${label}</option>` +
    partners
      .filter((p) => p.kind === kind)
      .map((p) => `<option value="${p.id}">${esc(p.name)}</option>`)
      .join('')
  );
}

function prepareDetails(p) {
  const info = productInfo(p);
  for (const kind of ['brand', 'supplier']) {
    fields[kind].innerHTML = partnerOptions(kind, 'Unassigned');
    fields[kind].value = info[kind] ?? '';
  }
  fields.unitCost.value = info.unit_cost ?? '';
  fields.threshold.value = info.threshold ?? '';
  fields.threshold.placeholder = 'Default · ' + config.threshold;
}

// One dialog manages a single pending mutation. Rejections keep the form intact.
function stockDialog(title, html, submit, save, danger = false) {
  const dialog = el('stockModal'),
    form = el('stockForm'),
    button = el('stockSubmit');
  el('stockTitle').textContent = title;
  el('stockFields').innerHTML = html;
  el('stockError').textContent = '';
  button.textContent = submit;
  button.className = danger ? 'solid destructive' : 'solid';
  const busy = (on) => {
    button.disabled = el('stockClose').disabled = el('stockCancel').disabled = on;
    button.textContent = on ? 'Saving…' : submit;
  };
  dialog.oncancel = (e) => {
    if (button.disabled) e.preventDefault();
  };
  el('stockClose').onclick = el('stockCancel').onclick = () => dialog.close();
  form.oninput = null;
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    busy(true);
    el('stockError').textContent = '';
    try {
      const message = await save(Object.fromEntries(new FormData(form)));
      dialog.close();
      if (el('editor').open) el('editor').close();
      await init(message);
    } catch (error) {
      el('stockError').textContent = error.message;
    } finally {
      busy(false);
    }
  };
  dialog.showModal();
  dialog.scrollTop = 0;
}

function deleteListing(id) {
  const p = records[id];
  const summary = p.stock === '' ? 'Stock is untracked.' : p.stock + ' units on hand.';
  stockDialog(
    'Delete product?',
    `
    <div class="delete-warning"><b>${esc(p.name)}</b><br>${summary}</div>
    <p>Permanently remove this listing, its options and product-specific discounts. Order records and stock history will remain.</p>
    <p>This cannot be undone. To take a product off sale temporarily, choose Hide from storefront in the editor.</p>
    <label>Type DELETE to confirm<input required name="confirmation" autocomplete="off" pattern="DELETE" placeholder="DELETE"></label>`,
    'Delete permanently',
    async (data) => {
      if (data.confirmation !== 'DELETE') throw Error('Type DELETE to confirm.');
      await stockRequest('delete', {
        id,
        revision: p.revision,
        name: p.name,
        confirm: true,
      });
      return p.name + ' deleted.';
    },
    true,
  );
}

// Navigation changes the visible subset. Exports always use every matching row.
function pageRows(rows, page, target, render) {
  const size = 12,
    pages = Math.ceil(rows.length / size);
  target.replaceChildren();
  if (pages <= 1) return rows;
  const current = Math.min(pages, Math.max(1, page));
  target.innerHTML = `<button class="minor" ${current === 1 ? 'disabled' : ''}>Previous</button>
    <span>Page ${current} of ${pages}</span><button class="minor" ${current === pages ? 'disabled' : ''}>Next</button>`;
  const change = (n) => {
    render(n);
    target.previousElementSibling?.scrollIntoView?.({ block: 'start' });
  };
  target.firstElementChild.onclick = () => change(current - 1);
  target.lastElementChild.onclick = () => change(current + 1);
  return rows.slice((current - 1) * size, current * size);
}

function exportStock(file, rows) {
  // Quote fields and neutralise spreadsheet formulas in user-entered text.
  const cell = (value) => {
    let text = String(value ?? '');
    if (typeof value === 'string' && /^\s*[=+\-@]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  const csv = rows.map((row) => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(
    new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Mahenyeni-' + file + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const stockReasons = {
  opening: 'Opening count',
  edit: 'Product edit',
  receive: 'Received',
  remove: 'Removed',
  count: 'Counted',
  reserve: 'Order confirmed',
  restore: 'Order cancelled',
  delete: 'Product deleted',
};

// Each variant is one stock line. Counting its parent too would inflate the value.
function stockLines() {
  return Object.values(records)
    .flatMap((p) => {
      const info = productInfo(p);
      const options = p.variants?.length ? p.variants : [{ label: '', stock: p.stock }];
      return options.map((option) => {
        const units = asUnits(option.stock),
          limit = info.threshold ?? config.threshold;
        const state =
          units == null
            ? 'Untracked'
            : units === 0
              ? 'Sold out'
              : units <= limit
                ? 'Low stock'
                : 'In stock';
        const value =
          units == null || info.unit_cost == null ? null : units * info.unit_cost;
        return {
          p,
          label: option.label,
          units,
          limit,
          state,
          value,
          cost: info.unit_cost,
          supplier: info.supplier,
          brand: partnerName(info.brand),
        };
      });
    })
    .sort((a, b) => a.p.name.localeCompare(b.p.name));
}

function adjustStock(id, label) {
  const p = records[id];
  const current = stockLines().find((r) => r.p.id === id && r.label === label);
  const known = current.units !== null;
  stockDialog(
    known ? 'Adjust stock' : 'Set opening count',
    `
  <p><b>${esc(p.name)}${label ? ' · ' + esc(label) : ''}</b><br>${stockLabel(current.units)} on hand</p>
  <label>Action<select name="operation">${known ? '<option value="receive">Receive stock</option><option value="remove">Remove units</option>' : ''}
    <option value="count">Set count</option></select></label>
  <label><span id="qtyLabel"></span><input required name="quantity" type="number" max="999999" step="1"></label>
  <label id="receiptCost">New cost per unit (R)<input name="unitCost" type="number" step="0.01" min="0" max="9999999.99" placeholder="Keep current cost">
    <small>Applies to every option for this product.</small></label>
  <label><span id="noteLabel"></span><input name="note" maxlength="200"></label>
  <p id="projected" role="status"></p>`,
    'Save stock',
    async (data) => {
      await stockRequest(data.operation, {
        id,
        revision: p.revision,
        label,
        quantity: Number(data.quantity),
        note: data.note,
        unitCost: data.operation === 'receive' ? data.unitCost : '',
      });
      return 'Stock updated for ' + p.name + '.';
    },
  );
  const form = el('stockForm'),
    controls = form.elements;
  form.oninput = () => {
    const op = controls.operation.value,
      qty = controls.quantity;
    qty.min = op === 'count' ? 0 : 1;
    qty.max =
      op === 'remove' ? current.units : op === 'receive' ? 999999 - current.units : 999999;
    controls.note.required = op === 'remove';
    el('noteLabel').textContent =
      op === 'remove' ? 'Reason for removal' : 'Note (optional)';
    el('qtyLabel').textContent = op === 'count' ? 'New total on hand' : 'Number of units';
    controls.unitCost.disabled = el('receiptCost').hidden = op !== 'receive';
    const amount = Number(qty.value);
    const next =
      op === 'count' ? amount : current.units + (op === 'receive' ? amount : -amount);
    el('projected').textContent =
      qty.value === ''
        ? ''
        : qty.validity.valid
          ? 'New balance · ' + stockLabel(next)
          : 'Check the quantity.';
  };
  form.oninput();
}

function renderStock(page) {
  const lines = stockLines();
  const counted = lines.filter((r) => r.units !== null);
  const priced = lines.filter((r) => r.value !== null);
  const total = (rows, key) => rows.reduce((sum, r) => sum + r[key], 0);
  const cards = [
    [
      'Units tracked',
      total(counted, 'units'),
      counted.length + ' of ' + lines.length + ' stock lines',
    ],
    [
      'Value at cost',
      priced.length ? rand(total(priced, 'value')) : '—',
      priced.length + ' lines with cost and count',
    ],
    [
      'Low stock',
      lines.filter((r) => r.state === 'Low stock').length,
      'Above zero, at or below limit',
    ],
    ['Sold out', lines.filter((r) => r.units === 0).length, 'No units left'],
  ];
  page.innerHTML = `<div class="stock-kpis">${cards.map(([title, n, hint]) => `<div><b>${title}</b><strong>${n}</strong><small>${hint}</small></div>`).join('')}</div>
    <div class="pane stock-pane">
    <div class="bar"><h2>Stock on hand</h2>
    <div class="stock-actions"><button class="minor" id="refreshStock">Refresh</button>
    <button class="minor" id="allHistory">Stock history</button><button class="solid" id="downloadStock">Export CSV</button></div></div>
    <div class="stock-filters">
      <input id="stockSearch" type="search" placeholder="Product, option or brand" aria-label="Search inventory">
      <select id="stockDept" aria-label="Category"><option value="">All categories</option>${departments.map((d, i) => `<option value="${i}">${esc(d)}</option>`).join('')}</select>
      <select id="stockLevel" aria-label="Stock level"><option value="">All levels</option><option>In stock</option><option>Low stock</option><option>Sold out</option><option>Untracked</option></select>
      <select id="stockSupplier" aria-label="Supplier">${partnerOptions('supplier', 'All suppliers')}</select>
    </div>
    <div class="bar"><small id="matchingStock" role="status"></small><button class="minor" id="clearStock">Clear filters</button></div>
    <div id="stockRows"></div><div class="pager" id="stockPager"></div></div>`;
  el('refreshStock').onclick = () => {
    el('status').textContent = 'Refreshing…';
    init('Inventory refreshed.');
  };
  el('allHistory').onclick = () => showHistory(page);
  function render(n = 1) {
    const q = el('stockSearch').value.trim().toLowerCase(),
      dept = el('stockDept').value;
    const state = el('stockLevel').value,
      supplier = el('stockSupplier').value;
    const rows = lines.filter(
      (r) =>
        (!state || state === r.state) &&
        (!supplier || r.supplier === Number(supplier)) &&
        (dept === '' || r.p.dept === Number(dept)) &&
        [r.p.name, r.label, r.brand].join(' ').toLowerCase().includes(q),
    );
    el('matchingStock').textContent = rows.length + ' matching lines';
    const visible = pageRows(rows, n, el('stockPager'), render);
    el('stockRows').innerHTML =
      visible
        .map(
          (r, i) => `
      <div class="stock-row"><div class="stock-name">${source(r.p.id) ? `<img alt="" src="${esc(source(r.p.id))}">` : ''}
      <div><b>${esc(r.p.name)}</b><small>${esc([r.label, departments[r.p.dept], r.brand].filter(Boolean).join(' · '))}</small></div></div>
      <div><span class="stock-badge" data-level="${r.state}">${r.units == null ? 'Untracked' : r.units + ' · ' + r.state}</span><small>Low at ${r.limit}</small></div>
      <div><b>${r.value == null ? '—' : rand(r.value)}</b><small>${r.cost == null ? 'No unit cost' : rand(r.cost) + ' each'}</small></div>
      <div class="stock-actions"><button class="minor" data-adjust="${i}">${r.units == null ? 'Set count' : 'Adjust'}</button>
      <button class="minor" data-log="${i}">History</button></div></div>`,
        )
        .join('') || '<p>No matching stock. Try clearing the filters.</p>';
    page.querySelectorAll('[data-adjust]').forEach(
      (b) =>
        (b.onclick = () => {
          const row = visible[b.dataset.adjust];
          adjustStock(row.p.id, row.label);
        }),
    );
    page
      .querySelectorAll('[data-log]')
      .forEach((b) => (b.onclick = () => showHistory(page, visible[b.dataset.log].p)));
    el('downloadStock').disabled = !rows.length;
    el('downloadStock').onclick = () =>
      exportStock('inventory', [
        [
          'Product',
          'Option',
          'Brand',
          'Category',
          'Supplier',
          'Units',
          'Level',
          'Warning',
          'Cost per unit (R)',
          'Value (R)',
        ],
        ...rows.map((r) => [
          r.p.name,
          r.label,
          r.brand,
          departments[r.p.dept],
          partnerName(r.supplier),
          r.units,
          r.state,
          r.limit,
          r.cost,
          r.value?.toFixed(2),
        ]),
      ]);
  }
  const filters = page.querySelectorAll('input,select');
  filters.forEach((control) => (control.oninput = () => render()));
  el('clearStock').onclick = () => {
    filters.forEach((c) => (c.value = ''));
    render();
  };
  render();
}

// The complete ledger includes snapshots of products no longer for sale.
async function showHistory(page, p) {
  page.innerHTML = `<div class="pane stock-pane">
    <div class="bar"><h2>${p ? esc(p.name) + ' · ' : ''}Stock history</h2><div class="stock-actions">
    <button class="minor" onclick="go('inventory')">Back to inventory</button>
    <button class="solid" id="historyDownload" disabled>Export CSV</button></div></div>
    <div class="stock-filters two"><input type="search" id="historySearch" placeholder="Product, supplier or note" aria-label="Search stock history">
    <select id="historyReason" aria-label="Movement type"><option value="">All movements</option>${Object.entries(
      stockReasons,
    )
      .map(([reason, text]) => `<option value="${reason}">${text}</option>`)
      .join('')}</select></div>
    <div id="historyRows" role="status">Loading history…</div><div class="pager" id="historyPager"></div></div>`;
  const target = el('historyRows');
  try {
    const { entries } = await stockRequest('history', p ? { id: p.id } : {});
    if (!target.isConnected) return;
    function render(n = 1) {
      const reason = el('historyReason').value,
        q = el('historySearch').value.toLowerCase().trim();
      const rows = entries.filter(
        (e) =>
          (!reason || e.reason === reason) &&
          [e.product, e.label, e.supplier, e.note].join(' ').toLowerCase().includes(q),
      );
      target.innerHTML =
        pageRows(rows, n, el('historyPager'), render)
          .map(
            (e) => `<div class="partner-row">
        <div><b>${esc(e.product)}</b><small>${esc([e.label, new Date(e.happened_at).toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg' }) + ' SAST'].filter(Boolean).join(' · '))}</small></div>
        <div>${stockReasons[e.reason]}<small>${esc(e.note || '')}</small></div>
        <div><b>${stockLabel(e.previous)} → ${e.reason === 'delete' ? 'Deleted' : stockLabel(e.balance)}</b>
        <small>${esc([e.supplier, e.unit_cost == null ? '' : rand(e.unit_cost) + ' / unit'].filter(Boolean).join(' · '))}</small></div></div>`,
          )
          .join('') ||
        '<p>No movements found. Counts, adjustments and orders appear here.</p>';
      el('historyDownload').disabled = !rows.length;
      el('historyDownload').onclick = () =>
        exportStock('history', [
          [
            'Time',
            'Product',
            'Option',
            'Reason',
            'Before',
            'After',
            'Unit cost (R)',
            'Supplier',
            'Note',
          ],
          ...rows.map((e) => [
            e.happened_at,
            e.product,
            e.label,
            stockReasons[e.reason],
            e.previous,
            e.balance,
            e.unit_cost,
            e.supplier,
            e.note,
          ]),
        ]);
    }
    el('historySearch').oninput = el('historyReason').oninput = () => render();
    render();
  } catch (error) {
    target.textContent = error.message;
  }
}

function renderPartners(page, kind) {
  const suppliers = kind === 'supplier';
  const all = partners
    .filter((p) => p.kind === kind)
    .map((entry) => ({
      ...entry,
      products: Object.values(records)
        .filter((p) => productInfo(p)[kind] === entry.id)
        .map((p) => p.name),
    }));
  page.innerHTML = `<div class="pane stock-pane"><div class="bar"><h2>${all.length} ${kind}${all.length === 1 ? '' : 's'}</h2>
    <div class="stock-actions"><button class="minor" id="partnerDownload">Export CSV</button>
    <button class="solid" id="partnerCreate">+ Add ${kind}</button></div></div>
    <div class="stock-filters two">
    <input type="search" id="partnerSearch" aria-label="Search ${kind}s" placeholder="${suppliers ? 'Name, contact or product' : 'Brand or product name'}">
    <select id="partnerFilter" aria-label="Linked products"><option value="">All ${kind}s</option><option value="linked">With products</option><option value="empty">No products</option></select></div>
    <div id="partnerRows"></div><div class="pager" id="partnerPager"></div></div>`;
  el('partnerCreate').onclick = () => partnerDialog(kind);
  function render(n = 1) {
    const q = el('partnerSearch').value.trim().toLowerCase(),
      state = el('partnerFilter').value;
    const rows = all.filter(
      (e) =>
        (!state || (state === 'linked') === Boolean(e.products.length)) &&
        [e.name, e.contact, e.phone, e.email, e.notes, ...e.products]
          .join(' ')
          .toLowerCase()
          .includes(q),
    );
    const visible = pageRows(rows, n, el('partnerPager'), render);
    el('partnerRows').innerHTML =
      visible
        .map(
          (entry, i) => `<div class="partner-row">
      <div><b>${esc(entry.name)}</b><small>${esc([entry.contact, entry.phone, entry.email].filter(Boolean).join(' · '))}</small><small>${esc(entry.notes)}</small></div>
      <div>${entry.products.length} linked<small>${esc(entry.products.join(', '))}</small></div>
      <div class="stock-actions"><button class="minor" data-partner="${i}">Edit</button>
        ${entry.products.length ? '' : '<button class="danger-link" data-unlink="' + i + '">Remove</button>'}</div></div>`,
        )
        .join('') ||
      `<p>${all.length ? 'No matching entries.' : 'Add your first ' + kind + ', then assign it in Products.'}</p>`;
    page
      .querySelectorAll('[data-partner]')
      .forEach((b) => (b.onclick = () => partnerDialog(kind, visible[b.dataset.partner])));
    page.querySelectorAll('[data-unlink]').forEach(
      (b) =>
        (b.onclick = () => {
          const { id, revision, name } = visible[b.dataset.unlink];
          stockDialog(
            'Remove ' + kind + '?',
            `<p>Remove <b>${esc(name)}</b> from this directory? Previous stock records will remain.</p>`,
            'Remove',
            async () => {
              await stockRequest('unlink', { kind, id, revision });
              return name + ' removed.';
            },
            true,
          );
        }),
    );
    el('partnerDownload').disabled = !rows.length;
    el('partnerDownload').onclick = () =>
      exportStock(kind + 's', [
        ['Name', 'Contact', 'Phone', 'Email', 'Notes', 'Products'],
        ...rows.map((e) => [
          e.name,
          e.contact,
          e.phone,
          e.email,
          e.notes,
          e.products.join(', '),
        ]),
      ]);
  }
  el('partnerSearch').oninput = el('partnerFilter').oninput = () => render();
  render();
}

function partnerDialog(kind, entry = {}) {
  const input = (name, label, length, type = 'text') =>
    `<label>${label}<input name="${name}" type="${type}" maxlength="${length}" value="${esc(entry[name] || '')}" ${name === 'name' ? 'required' : ''}></label>`;
  stockDialog(
    (entry.id ? 'Edit ' : 'Add ') + kind,
    input('name', 'Name', 80) +
      (kind === 'supplier'
        ? input('contact', 'Contact person', 80) +
          input('phone', 'Phone number', 30, 'tel') +
          input('email', 'Email address', 160, 'email')
        : '') +
      `<label>Notes<textarea name="notes" maxlength="400" rows="3">${esc(entry.notes || '')}</textarea></label>`,
    'Save ' + kind,
    async (data) => {
      await stockRequest('partner', {
        ...data,
        id: entry.id || 0,
        revision: entry.revision || 0,
        kind,
      });
      return data.name.trim() + ' saved.';
    },
  );
}
