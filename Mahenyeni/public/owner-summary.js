// Keep daily tasks visible. Related tools appear only in their parent area.
const workspaceGroups = {
  summary: ['summary'],
  orders: ['orders', 'quotations', 'invoices'],
  products: ['products', 'categories', 'brands'],
  inventory: ['inventory', 'stock', 'suppliers'],
  delivery: ['delivery'],
  settings: ['settings', 'offers', 'banners'],
};

function ownerNavigation() {
  const primary = Object.keys(workspaceGroups).find((key) =>
    workspaceGroups[key].includes(view),
  );
  el('sections').innerHTML = Object.keys(workspaceGroups)
    .map((key) => {
      const [name, , path] = sections[key];
      return `<button onclick="go('${key}')" ${primary === key ? 'aria-current="page"' : ''}>
        ${navIcon(path)}${key === 'settings' ? 'Settings' : name}
      </button>`;
    })
    .join('');
  const group = workspaceGroups[primary];
  const subnav = el('related');
  subnav.hidden = group.length === 1;
  subnav.innerHTML =
    group.length === 1
      ? ''
      : group
          .map(
            (key) => `
      <button onclick="go('${key}')" ${view === key ? 'aria-current="page"' : ''}>
        ${key === 'settings' ? 'General' : sections[key][0]}
      </button>`,
          )
          .join('');
}

// Use order counts, never customer details, on the landing page.
async function summaryView(products, alerts) {
  const missing = products.filter((p) => !isHidden(p) && !p.price).length;
  el('stats').innerHTML = `
      <button onclick="go('orders','confirmed')"><span>To pack</span><strong id="toPack">…</strong></button>
      <button onclick="go('orders','processing')"><span>Packing</span><strong id="packing">…</strong></button>
      <button onclick="go('orders','requested')"><span>Quotes needed</span><strong id="toQuote">…</strong></button>
      <button onclick="go('stock')"><span>Stock alerts</span><strong>${alerts.length}</strong></button>`;
  el('insights').innerHTML = `<div class="pane">
      <div class="bar"><h2>Next steps</h2>${action('View orders', "go('orders')")}</div>
      <div id="workList"><p>Checking orders…</p></div>
    </div>`;
  const list = el('workList');
  const task = (label, fn) =>
    `<button class="task-link" onclick="${fn}">${label}<span aria-hidden="true">→</span></button>`;
  const tasks = [];
  try {
    if (!ordering) throw Error();
    const counts = await sendOrder('summary', {}, true);
    if (!list.isConnected) return;
    const count = (stage) => counts[stage];
    el('toPack').textContent = count('confirmed');
    el('packing').textContent = count('processing');
    el('toQuote').textContent = count('requested');
    if (count('requested'))
      tasks.push(task('Prepare customer quotes', "go('orders','requested')"));
    if (count('confirmed'))
      tasks.push(task('Start packing confirmed orders', "go('orders','confirmed')"));
    if (count('processing'))
      tasks.push(task('Arrange dispatch or collection', "go('orders','processing')"));
    if (count('shipped'))
      tasks.push(task('Check deliveries and collections', "go('orders','shipped')"));
  } catch {
    if (!list.isConnected) return;
    for (const id of ['toPack', 'packing', 'toQuote']) el(id).textContent = '—';
    tasks.push(
      ordering
        ? task('Retry loading orders', "go('summary')")
        : '<p>Orders are unavailable in this preview.</p>',
    );
  }
  if (alerts.length) tasks.push(task('Review low stock', "go('stock')"));
  if (missing) tasks.push(task('Review missing prices', "filterProducts('Missing price')"));
  list.innerHTML =
    tasks.join('') ||
    '<p>You’re up to date. New orders and stock warnings will appear here.</p>';
}
