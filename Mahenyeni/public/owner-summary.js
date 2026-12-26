// Keep daily tasks visible. Related tools appear only in their parent area.
const workspaceGroups = {
  summary: ['summary'],
  orders: ['orders', 'quotations', 'invoices', 'returns'],
  products: ['products', 'categories', 'brands'],
  inventory: ['inventory', 'suppliers'],
  stock: ['stock'],
  offers: ['offers'],
  delivery: ['delivery'],
  settings: ['settings', 'banners'],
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
      <button onclick="go('orders','confirmed')"><span>Orders to pack</span><strong id="toPack">…</strong></button>
      <button onclick="go('orders','processing')"><span>Being packed</span><strong id="packing">…</strong></button>
      <button onclick="go('orders','requested')"><span>Quotes needed</span><strong id="toQuote">…</strong></button>
      <button onclick="go('stock')"><span>Stock alerts</span><strong>${alerts.length}</strong></button>`;
  el('insights').innerHTML = `<div class="pane">
      <div class="bar"><h2>Next steps</h2>${action('View orders', "go('orders')")}</div>
      <div id="workList"><p>Checking orders…</p></div>
    </div>`;
  const list = el('workList');
  const task = (label, fn) =>
    `<button class="task-link" onclick="${fn}">${label}<span>View</span></button>`;
  const tasks = [];
  let openWork = alerts.length;
  try {
    if (!ordering) throw Error();
    const counts = await sendOrder('summary', {}, true);
    if (!list.isConnected) return;
    const count = (stage) => counts[stage];
    el('toPack').textContent = count('confirmed');
    el('packing').textContent = count('processing');
    el('toQuote').textContent = count('requested');
    openWork += count('requested') + count('confirmed') + count('processing');
    if (count('open_returns'))
      tasks.push(
        task('Review open returns (' + count('open_returns') + ')', "go('returns')"),
      );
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
  if (missing) tasks.push(task('Review missing prices', "filterProducts('Missing price')"));
  // The counters already open the filtered queues. Reserve extra rows for
  // follow-ups that are not represented by one of those counters.
  if (tasks.length) {
    list.innerHTML = tasks.join('');
  } else if (openWork) {
    el('insights').replaceChildren();
  } else {
    list.innerHTML =
      '<p>You’re up to date. New orders and stock warnings will appear here.</p>';
  }
}
