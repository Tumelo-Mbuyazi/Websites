// Order history is the register. A cancelled sale keeps its invoice number
// and original amount, but it never contributes to the active invoice total.
function saDay(iso) {
  return new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Africa/Johannesburg' });
}

async function renderRegister(page, section) {
  const invoice = section === 'invoices';
  const key = invoice ? 'invoice' : 'quote';
  const states = invoice
    ? ['Issued', 'Void']
    : ['Awaiting acceptance', 'Accepted', 'Cancelled'];
  const title = sections[section][0];
  page.innerHTML =
    '<div class="pane order-view"><p role="status">Loading documents…</p></div>';
  const panel = page.firstElementChild;

  try {
    const { orders } = await sendOrder('list', {}, true);
    if (!panel.isConnected || view !== section) return;

    const documents = orders
      .map((order) => ({ order, paper: orderPapers(order)[key] }))
      .filter((row) => row.paper)
      .sort((a, b) => Date.parse(b.paper.date) - Date.parse(a.paper.date));
    const requests = orders.filter((o) => o.status === 'requested').length;
    panel.innerHTML = `
      <div class="bar">
        <h2>${title} (${documents.length})</h2>
        <div class="register-actions">
          <button class="minor" id="reloadDocs">Refresh</button>
          <button class="solid" id="saveRegister">Export CSV</button>
        </div>
      </div>
      ${!invoice && requests ? `<button class="order-link" id="pendingRequests">Prepare quotes for ${requests} open request${requests === 1 ? '' : 's'}</button>` : ''}
      <div class="register-filters">
        <label>Search<input type="search" id="docSearch" placeholder="Number or customer"></label>
        <label>Status<select id="docStatus"><option value="">All statuses</option>
          ${states.map((state) => '<option>' + state + '</option>').join('')}</select></label>
        <label>Issued from<input id="issuedFrom" type="date"></label>
        <label>Issued to<input id="issuedTo" type="date"></label>
      </div>
      <div class="bar">
        <output class="register-summary" id="docTotal" aria-live="polite"></output>
        <button class="order-link" id="clearDocs">Clear filters</button>
      </div>
      <div id="registerRows"></div>
      <div id="docPages" class="pager"></div>`;

    el('reloadDocs').onclick = () => go(section);
    if (el('pendingRequests'))
      el('pendingRequests').onclick = () => go('orders', 'requested');
    const filters = panel.querySelectorAll('input, select');
    filters.forEach((field) => (field.oninput = () => render()));
    el('clearDocs').onclick = () => {
      filters.forEach((field) => (field.value = ''));
      render();
    };

    function render(current = 1) {
      const query = el('docSearch').value.trim().toLowerCase();
      const state = el('docStatus').value;
      const from = el('issuedFrom').value;
      const to = el('issuedTo').value;
      const invalid = from && to && from > to;
      const matches = documents.filter(({ paper, order }) => {
        const day = saDay(paper.date);
        return (
          (!state || paper.state === state) &&
          (!from || day >= from) &&
          (!to || day <= to) &&
          [order.number, paper.number, order.customer.name, order.customer.phone].some(
            (value) => value.toLowerCase().includes(query),
          )
        );
      });

      // Summarise only issued invoices or quotes awaiting acceptance, never payments.
      const included = matches.filter((row) => row.paper.state === states[0]);
      const cents = included.reduce(
        (sum, row) => sum + Math.round(row.order.total * 100),
        0,
      );
      el('docTotal').textContent = invalid
        ? 'The end date must be on or after the start date.'
        : matches.length +
          ' matching · ' +
          (invoice ? 'Issued value ' : 'Awaiting acceptance ') +
          orderMoney(cents / 100);

      const visible = pageRows(matches, current, el('docPages'), render);
      const rows = el('registerRows');
      rows.innerHTML =
        visible
          .map(
            ({ order, paper }, i) => `
        <div class="order-row register-row">
          <span><b>${esc(paper.number)}</b><small>${orderTime(paper.date)}</small></span>
          <span>${esc(order.customer.name)}<small>${esc(order.number)}</small></span>
          <span class="order-stage ${order.status === 'cancelled' ? 'warn' : order.status === 'quoted' ? 'pending' : ''}">${paper.state}</span>
          <b class="amount">${orderMoney(order.total)}</b>
          <div class="register-actions">
            <button class="minor" data-preview="${i}" aria-label="Preview ${esc(paper.number)}">Preview</button>
            <button class="order-link" data-detail="${i}" aria-label="Open order ${esc(order.number)}">Order</button>
          </div>
        </div>`,
          )
          .join('') ||
        `<div class="empty-orders">
          <h3>${documents.length ? 'No matching documents' : 'No ' + title.toLowerCase() + ' yet'}</h3>
          <p>${
            documents.length
              ? 'Try another customer, number or date.'
              : invoice
                ? 'Confirmed orders appear here automatically, including accepted quotations.'
                : 'Open a request in Orders and publish the final prices to issue a quotation.'
          }</p>
          ${documents.length ? '' : '<button class="minor" id="samplePaper">Preview an example</button>'}
        </div>`;

      if (el('samplePaper')) el('samplePaper').onclick = () => samplePaper(key);
      rows.querySelectorAll('[data-preview]').forEach((b) => {
        b.onclick = () => previewPaper(visible[b.dataset.preview].order, key, true);
      });
      rows.querySelectorAll('[data-detail]').forEach((b) => {
        b.onclick = () => manageOrder(page, visible[b.dataset.detail].order);
      });
      el('saveRegister').disabled = !matches.length;
      el('saveRegister').onclick = () =>
        exportStock(section, [
          [
            'Document',
            'Date (SAST)',
            'Order',
            'Status',
            'Delivery method',
            'Delivery (ZAR)',
            'Original total (ZAR)',
          ],
          ...matches.map(({ paper, order }) => [
            paper.number,
            saDay(paper.date),
            order.number,
            paper.state,
            serviceLabel(order.shipping),
            order.delivery,
            order.total,
          ]),
        ]);
    }
    render();
  } catch (error) {
    if (!panel.isConnected || view !== section) return;
    panel.innerHTML = `${esc(error.message)} <button class="minor">Try again</button>`;
    panel.querySelector('button').onclick = () => go(section);
  }
}

// A labelled example lets the owner check the layout before taking orders.
// It is never sent to the store, exported in the register or included in totals.
function samplePaper(key) {
  const at = new Date().toISOString();
  const status = key === 'invoice' ? 'confirmed' : 'quoted';
  return previewPaper(
    {
      number: 'MH-EXAMPLE',
      status,
      created_at: at,
      history: [{ status, at }],
      customer: { name: 'Sample customer', city: 'Mbombela', province: 'Mpumalanga' },
      items: [
        { name: 'Travel tumbler', label: 'Sage green', qty: 2, price: 145 },
        { name: 'Satin bonnet', label: 'Black', qty: 1, price: 85 },
      ],
      delivery: 65,
      total: 440,
    },
    key,
    true,
    true,
  );
}
