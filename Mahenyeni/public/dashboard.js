// Dashboard navigation and inventory reports. The order system is separate,
// so all totals here describe products and stock rather than completed sales.
const sections = {
  summary: [
    'Overview',
    'Your catalogue at a glance.',
    'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  ],
  orders: [
    'Orders',
    'Prepare quotes, update dispatch and follow deliveries.',
    'M6 4h12l2 5v12H4V9zM4 9h16M9 13a3 3 0 0 0 6 0',
  ],
  quotations: [
    'Quotations',
    'Find published quotes and see which customers have accepted.',
    'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h4',
  ],
  invoices: [
    'Invoices',
    'Review confirmed sales, print invoices and export your records.',
    'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6M9 12h6M9 16h3',
  ],
  products: [
    'Products',
    'Manage listings, prices and options.',
    'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l9 5',
  ],
  categories: [
    'Categories',
    'Organise the shop by department and product type.',
    'M3 5h7l2 3h9v12H3z',
  ],
  brands: ['Brands', 'Organise products by brand.', 'M3 4h9l9 9-8 8-10-10ZM8 8h.1'],
  inventory: [
    'Inventory',
    'Count, receive and adjust stock by product option.',
    'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
  ],
  stock: [
    'Stock alerts',
    'See which products and options need restocking.',
    'M5 17h14l-1-3V9a6 6 0 0 0-12 0v5zM10 20q2 3 4 0',
  ],
  suppliers: [
    'Suppliers',
    'Keep supplier contacts and linked products together.',
    'M3 5h12v12H3zM15 9h4l3 4v4h-7M6 19h2m9 0h2',
  ],
  offers: [
    'Discounts',
    'The largest matching discount applies once per item.',
    'M3 3h10l9 9-10 10-9-9zM8 8h.01M10 16l6-6',
  ],
  banners: [
    'Banners',
    'Arrange homepage promotions in the order they should appear.',
    'M3 4h18v16H3zM3 16l6-6 6 6 3-3 3 3M15 8h1',
  ],
  settings: [
    'Store settings',
    'Update customer details and store preferences.',
    'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h5m4 0h9M8 4h4v4H8zM14 10h4v4h-4zM8 16h4v4H8z',
  ],
};
let view = 'summary';
let editing = null;
let publishing = false;

function navIcon(path) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" stroke="currentColor"
    stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}

function isHidden(p) {
  return p.hidden || !!config.categories[p.dept]?.hidden;
}

// A wig length can sell out even when other lengths still have stock.
// Blank quantities remain untracked, and zero is always out of stock.
function alertsFor(p) {
  const rows = p.variants?.length ? p.variants : [{ label: '', stock: p.stock }];
  return rows
    .filter(
      (v) =>
        v.stock !== '' &&
        v.stock != null &&
        Number(v.stock) <= (productInfo(p).threshold ?? config.threshold),
    )
    .map((v) => ({ product: p, label: v.label, units: Number(v.stock) }));
}

function go(section, stage = '') {
  if (publishing) return;
  view = section;
  el('status').textContent = '';
  renderDashboard(stage);
  window.scrollTo({ top: 0 });
}

function filterProducts(status = 'All statuses', dept = '') {
  el('query').value = '';
  el('state').value = status;
  el('deptFilter').value = dept;
  draw();
  go('products');
}

function renderDashboard(stage = '') {
  const products = Object.values(records);
  const alerts = products.flatMap(alertsFor).sort((a, b) => a.units - b.units);
  const groups = {
    orders: 'Sales',
    products: 'Catalogue',
    inventory: 'Stock',
    offers: 'Marketing',
    settings: 'System',
  };
  el('sections').innerHTML = Object.entries(sections)
    .map(
      ([key, [name, , path]]) => `
    ${groups[key] ? '<span class="menu-heading">' + groups[key] + '</span>' : ''}
    <button onclick="go('${key}')" ${view === key ? 'aria-current="page"' : ''}>
      ${navIcon(path)}${name}${key === 'stock' && alerts.length ? `<b>${alerts.length}</b>` : ''}
    </button>`,
    )
    .join('');
  el('viewTitle').textContent = sections[view][0];
  el('subtitle').textContent = sections[view][1];
  el('summary').hidden = view !== 'summary';
  el('inventory').hidden = view !== 'products';
  el('create').hidden = !['summary', 'products'].includes(view);
  const page = el('management');
  page.hidden = !el('create').hidden;
  if (view === 'summary') return summaryView(products, alerts);
  if (view === 'products') return draw();
  if (view === 'inventory') return renderStock(page);
  if (view === 'brands' || view === 'suppliers')
    return renderPartners(page, view === 'brands' ? 'brand' : 'supplier');
  if (view === 'orders') return renderOrders(page, stage);
  if (view === 'quotations' || view === 'invoices') return renderRegister(page, view);

  if (view === 'stock') {
    page.innerHTML = `<div class="pane">
      <div class="bar"><h2>${alerts.length} stock alerts</h2>${action('Change threshold', "go('settings')")}</div>
      <p>The store limit is ${config.threshold} units unless a product has its own limit. Untracked stock is excluded.</p>
      ${alertRows(alerts)}
      ${action('Review untracked stock', "filterProducts('Untracked')")}
    </div>`;
  } else if (view === 'settings') {
    page.innerHTML = `<div class="pane">
      <div class="bar"><h2>Shop information</h2>${action('Edit settings', 'manage()')}</div>
      <dl>${[
        ['Footer text', config.tagline],
        ['Business email', config.email],
        ['WhatsApp', config.whatsapp ? '+' + config.whatsapp : ''],
        ['Delivery information', config.delivery],
        [
          'Flat delivery fee',
          config.deliveryFee === '' ? 'Quote per order' : orderMoney(config.deliveryFee),
        ],
        ['Low stock warning', config.threshold + ' units'],
        ['Banner rotation', config.interval + ' seconds'],
      ]
        .map(
          ([name, value]) =>
            `<div><dt>${name}</dt><dd>${esc(value || 'Not set')}</dd></div>`,
        )
        .join('')}</dl>
    </div>`;
  } else {
    const entries = config[view];
    const noun = { categories: 'category', banners: 'banner', offers: 'discount' }[view];
    page.innerHTML = `<div class="bar">
      <strong>${entries.length} ${entries.length === 1 ? noun : sections[view][0].toLowerCase()}</strong>
      ${action('+ Add ' + noun, 'manage()', 'solid')}
    </div>
    <div class="settings-list">${
      entries.map((item, index) => settingRow(item, index, products)).join('') ||
      '<div class="pane"><h2>No discounts yet</h2><p>Create a percentage discount for a product, category or the entire store.</p></div>'
    }</div>`;
  }
}

function action(label, fn, cls = 'minor') {
  return `<button type="button" class="${cls}" onclick="${fn}">${label}</button>`;
}

function summaryView(products, alerts) {
  const unavailable = products.filter(isHidden).length;
  const metrics = [
    ['All products', products.length, 'All statuses'],
    ['Visible', products.length - unavailable, 'Visible'],
    ['Missing price', products.filter((p) => !p.price).length, 'Missing price'],
    ['Stock alerts', alerts.length, null],
  ];
  el('stats').innerHTML = metrics
    .map(
      ([title, total, filter]) => `
    <button onclick="${filter ? `filterProducts('${filter}')` : "go('stock')"}">
      <span>${title}</span><strong>${total}</strong>
    </button>`,
    )
    .join('');

  const counts = departments.map((name, i) => products.filter((p) => p.dept === i).length);
  const max = Math.max(1, ...counts);
  const untracked = products.filter((p) => p.stock === '').length;
  el('insights').innerHTML = `
    <div class="pane">
      <div class="bar"><h2>Products by category</h2>${action('Manage', "go('categories')")}</div>
      <div class="distribution">
        ${counts
          .map(
            (total, i) => `
          <button onclick="filterProducts('All statuses',${i})">
            <span>${esc(departments[i])}</span><b>${total}</b>
            <span class="track"><span style="width:${(100 * total) / max}%"></span></span>
          </button>`,
          )
          .join('')}
      </div>
    </div>
    <div class="sidepanes">
      <div class="pane">
        <div class="bar"><h2>Stock alerts</h2>${action('View all', "go('stock')")}</div>
        ${alertRows(alerts.slice(0, 3))}
        ${untracked ? action('Review untracked products (' + untracked + ')', "filterProducts('Untracked')") : ''}
      </div>
      <div class="pane promos">
        <div class="bar"><h2>Homepage</h2>${action('Edit banners', "go('banners')")}</div>
        <div class="mini-banners">${config.banners
          .filter((b) => b.active)
          .slice(0, 3)
          .map((b) => `<img src="${esc(b.image)}" alt="${esc(b.title)}">`)
          .join('')}</div>
        <p>${config.banners.filter((b) => b.active).length} active · Every ${config.interval} seconds</p>
      </div>
    </div>`;
}

function alertRows(alerts) {
  return (
    alerts
      .map(
        ({ product: p, label, units }) => `
    <button class="alert-row" onclick="adjustStock(${p.id},this.dataset.option)" data-option="${esc(label)}">
      <span>${esc(p.name)}${label ? `<small>${esc(label)}</small>` : ''}</span>
      <b class="${units ? 'low' : 'out'}">${units ? units + ' left' : 'Sold out'}</b>
    </button>`,
      )
      .join('') || '<p>No tracked items are at or below the warning level.</p>'
  );
}

function settingRow(item, index, products) {
  let title,
    detail,
    image = '',
    moves = '';
  let active = item.active;
  if (view === 'categories') {
    const group = products.filter((p) => p.dept === index);
    const types = new Set([...item.types, ...group.map((p) => p.type)]);
    active = !item.hidden;
    title = item.name;
    detail = group.length + ' products' + (types.size ? ' · ' + [...types].join(', ') : '');
  } else if (view === 'banners') {
    title = item.title + ' ' + item.accent;
    detail = item.button + ' → ' + (departments[item.dept] || 'All products');
    image = `<img class="wide-art" src="${esc(item.image)}" alt="">`;
    if (index > 0) moves += action('Move up', `moveBanner(${index},-1)`);
    if (index + 1 < config.banners.length)
      moves += action('Move down', `moveBanner(${index},1)`);
  } else {
    title = item.title + ' · ' + item.percent + '% off';
    detail =
      item.scope === 'product'
        ? records[item.target]?.name
        : item.scope === 'category'
          ? departments[item.target]
          : 'All products';
  }
  return `<article class="setting-row">
    ${image}
    <div class="record"><strong>${esc(title)}</strong><small>${esc(detail || 'Unavailable')}</small></div>
    <span class="state ${active ? 'on' : ''}">${view === 'categories' ? (active ? 'Visible' : 'Hidden') : active ? 'Active' : 'Paused'}</span>
    <div class="row-actions">${moves}${action('Edit', `manage(${index})`)}
      ${view === 'categories' ? '' : action('Remove', `removeEntry(${index})`, 'danger')}
    </div>
  </article>`;
}

// Use stable numeric IDs in controls, never user-entered names as HTML.
function selectChoices(names, value, all = false) {
  return (
    (all ? '<option value="-1">All products</option>' : '') +
    names
      .map(
        (name, i) =>
          `<option value="${i}" ${i === value ? 'selected' : ''}>${esc(name)}</option>`,
      )
      .join('')
  );
}
function inputText(name, label, value, max, required = false) {
  return `<label>${label}<input name="${name}" maxlength="${max}" value="${esc(value)}" ${required ? 'required' : ''}></label>`;
}
function check(name, label, yes) {
  return `<label class="check"><input type="checkbox" name="${name}" ${yes ? 'checked' : ''}> ${label}</label>`;
}
function manage(index = -1) {
  if (publishing) return;
  const source = view === 'settings' ? config : config[view][index];
  const noun = {
    categories: 'category',
    banners: 'banner',
    offers: 'discount',
    settings: 'store settings',
  }[view];
  editing = { index, section: view };
  el('manageTitle').textContent = (source ? 'Edit ' : 'Add ') + noun;
  el('manageError').textContent = '';
  let html = '';
  if (view === 'categories') {
    const c = source || { name: '', hidden: false, types: [] };
    html =
      inputText('name', 'Category name', c.name, 40, true) +
      `<label>Suggested subcategories<textarea name="types" rows="3" placeholder="One per line">${esc(c.types.join('\n'))}</textarea></label>
       <small>Use one name per line. Existing product types remain until edited on the product.</small>` +
      check('hidden', 'Hide category and its products', c.hidden);
  }
  if (view === 'banners') {
    const b = source || { ...storeDefaults().banners[0], title: '', accent: '' };
    html =
      `<div id="sample"><img id="art" src="${esc(b.image)}" alt=""><strong id="sampleText"></strong></div>` +
      inputText('title', 'Headline', b.title, 35, true) +
      inputText('accent', 'Second line', b.accent, 35) +
      inputText('button', 'Button text', b.button, 24, true) +
      `<label>Link to<select name="dept">${selectChoices(departments, b.dept, true)}</select></label>
       <label>Artwork<select name="image">
        ${[
          ['hero.png', 'Everyday finds'],
          ['beauty.png', 'Beauty'],
          ['home.png', 'Kitchen'],
          ...(b.image.startsWith('/media/') ? [[b.image, 'Current upload']] : []),
        ]
          .map(
            ([url, label]) =>
              `<option value="${esc(url)}" ${url === b.image ? 'selected' : ''}>${label}</option>`,
          )
          .join('')}
       </select></label>
       <label>Or upload a wide image<input name="upload" type="file" accept="image/jpeg,image/png,image/webp"></label>
       <small>Up to 4 MB. Leave space on the left for the headline.</small>` +
      check('active', 'Show on homepage', b.active);
  }
  if (view === 'offers') {
    const o = source || { title: '', percent: 10, scope: 'all', target: 0, active: true };
    html =
      inputText('title', 'Offer name', o.title, 45, true) +
      `
      <label>Discount (%)<input name="percent" type="number" min="1" max="95" required value="${o.percent}"></label>
      <label>Apply to<select name="scope">
        <option value="all">Entire store</option>
        <option value="category">One category</option>
        <option value="product">One product</option>
      </select></label>
      <label id="targetRow">Choose target<select name="target"></select></label>
      <small>Only priced products and options receive a discount.</small>` +
      check('active', 'Apply immediately', o.active);
  }
  if (view === 'settings') {
    html =
      inputText('tagline', 'Footer text', source.tagline, 95) +
      `
      <label>Business email<input type="email" name="email" value="${esc(source.email)}" maxlength="120"></label>
      <label>WhatsApp number<input type="tel" name="whatsapp" value="${esc(source.whatsapp)}" placeholder="27…"></label>
      <small>Use the country code. Leave contact fields blank to hide them.</small>
      <label>Delivery information<textarea name="delivery" maxlength="360" rows="3">${esc(source.delivery)}</textarea></label>
      <label>Flat delivery fee (R)<input name="deliveryFee" type="number" min="0" max="9999999" step="0.01" placeholder="Quote per order" value="${esc(source.deliveryFee)}"></label>
      <small>Leave blank to quote each delivery or use 0 for free delivery.</small>
      <label>Low stock warning (units)<input type="number" name="threshold" min="0" max="9999" value="${source.threshold}" required></label>
      <label>Seconds between banners<input type="number" name="interval" min="3" max="15" value="${source.interval}" required></label>`;
  }
  el('manageFields').innerHTML = html;
  const controls = el('manageForm').elements;
  if (view === 'offers') {
    controls.scope.value = source?.scope || 'all';
    controls.scope.onchange = () => {
      const scope = controls.scope.value;
      el('targetRow').hidden = scope === 'all';
      controls.target.innerHTML =
        scope === 'product'
          ? Object.values(records)
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((p) => `<option value="${p.id}">${esc(p.name)}</option>`)
              .join('')
          : selectChoices(departments, 0);
      if (source?.scope === scope) controls.target.value = source.target;
    };
    controls.scope.onchange();
  }
  if (view === 'banners') {
    const showText = () =>
      (el('sampleText').textContent = controls.title.value + '\n' + controls.accent.value);
    controls.title.oninput = controls.accent.oninput = showText;
    showText();
    controls.image.onchange = () => {
      controls.upload.value = '';
      el('art').src = controls.image.value;
    };
    controls.upload.onchange = () => {
      const file = controls.upload.files[0];
      if (!file) {
        el('art').src = controls.image.value;
        return;
      }
      if (file.size > 4000000) {
        el('manageError').textContent = 'Please choose an image under 4 MB.';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (el('art')) el('art').src = reader.result;
      };
      reader.readAsDataURL(file);
    };
  }
  el('manager').showModal();
  el('manager').scrollTop = 0;
}

async function sendEdit(path, body, json = false) {
  const headers = { 'X-Store-Edit': '1', ...previewHeaders() };
  if (json) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, {
    method: 'POST',
    headers,
    body: json ? JSON.stringify(body) : body,
  });
  if (response.status === 401) {
    leaveDashboard('expired');
    throw Error('Sign in again.');
  }
  const data = await response.json();
  if (!response.ok) throw Error(data.message || 'Could not save changes.');
  return data;
}

// Keep a draft until both the upload and the version check have succeeded.
async function publish(change) {
  if (publishing) return;
  publishing = true;
  const target = el('manager').open ? el('manageError') : el('status');
  target.textContent = 'Saving…';
  el('publish').disabled = true;
  try {
    const proposed = structuredClone(config);
    await change(proposed);
    const saved = await sendEdit('/api/settings', { revision, config: proposed }, true);
    revision = saved.revision;
    config = proposed;
    departments.splice(0, departments.length, ...config.categories.map((c) => c.name));
    departmentOptions();
    if (el('manager').open) el('manager').close();
    renderDashboard();
    el('status').textContent = 'Changes saved.';
  } catch (error) {
    target.textContent = error.message;
  } finally {
    publishing = false;
    el('publish').disabled = false;
  }
}

function moveBanner(i, step) {
  publish((draft) => {
    const list = draft.banners;
    [list[i], list[i + step]] = [list[i + step], list[i]];
  });
}
function removeEntry(index) {
  if (
    confirm(
      'Remove this ' + (view === 'offers' ? 'discount' : 'banner') + ' from the shop?',
    )
  ) {
    publish((draft) => draft[view].splice(index, 1));
  }
}

function bindManager() {
  el('cancelManager').onclick = el('closeManager').onclick = () => {
    if (!publishing) el('manager').close();
  };
  el('manager').oncancel = (e) => {
    if (publishing) e.preventDefault();
  };
  el('manageForm').onsubmit = (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const value = (name) => String(data.get(name) || '').trim();
    const { index, section } = editing;
    publish(async (draft) => {
      let entry;
      if (section === 'settings') {
        Object.assign(draft, {
          tagline: value('tagline'),
          delivery: value('delivery'),
          deliveryFee: value('deliveryFee'),
          email: value('email'),
          whatsapp: value('whatsapp').replace(/[ +()-]/g, ''),
          threshold: Number(value('threshold')),
          interval: Number(value('interval')),
        });
        return;
      }
      if (section === 'categories') {
        const types = value('types')
          .split('\n')
          .map((t) => t.trim())
          .filter(Boolean);
        entry = {
          name: value('name'),
          types: [...new Set(types)],
          hidden: data.has('hidden'),
        };
      }
      if (section === 'offers') {
        entry = {
          title: value('title'),
          percent: Number(value('percent')),
          scope: value('scope'),
          target: value('scope') === 'all' ? 0 : Number(value('target')),
          active: data.has('active'),
        };
      }
      if (section === 'banners') {
        let image = value('image');
        const file = data.get('upload');
        if (file?.size) {
          const upload = new FormData();
          upload.set('image', file);
          image = (await sendEdit('/api/banner', upload)).image;
        }
        entry = {
          title: value('title'),
          accent: value('accent'),
          button: value('button'),
          dept: Number(value('dept')),
          active: data.has('active'),
          image,
          colour: '#e5f1eb',
        };
      }
      if (index === -1) draft[section].push(entry);
      else draft[section][index] = entry;
    });
  };
}
