// Read the order list only during the owner session. Search locally so the
// query and customer details stay out of URLs and persistent browser storage.
async function renderOrders(page, initialStage = '') {
  page.innerHTML = '<div class="pane" role="status">Loading orders…</div>';
  const target = page.firstElementChild;
  try {
    const { orders } = await sendOrder('list', {}, true);
    if (view !== 'orders' || !target.isConnected) return;
    target.classList.add('order-view');
    target.innerHTML = `
      <div class="bar"><h2>All orders (${orders.length})</h2>
      <button class="minor" onclick="go('orders')">Refresh</button></div>
      <div class="order-filters">
        <input type="search" aria-label="Search orders" placeholder="Order, customer or courier" id="orderSearch">
        <select aria-label="Filter orders by stage" id="stage">
          <option value="">All stages</option>
          ${Object.entries(orderStates)
            .map(
              ([key, name]) =>
                `<option value="${key}">${key === 'shipped' ? 'Shipped / ready to collect' : key === 'delivered' ? 'Delivered / collected' : name} (${orders.filter((o) => o.status === key).length})</option>`,
            )
            .join('')}
        </select>
      </div>
      <div id="orderRows"></div>`;
    target.removeAttribute('role');

    function filter() {
      const query = el('orderSearch').value.trim().toLowerCase();
      const stage = el('stage').value;
      const matches = orders.filter(
        (o) =>
          (!stage || stage === o.status) &&
          [
            o.number,
            o.customer.name,
            o.customer.phone,
            serviceLabel(o.shipping),
            o.tracking || '',
          ].some((v) => v.toLowerCase().includes(query)),
      );
      el('orderRows').innerHTML =
        matches
          .map(
            (o, i) => `
        <button class="order-row" data-row="${i}">
          <span><b>${esc(o.number)}</b><small>${orderTime(o.created_at)}</small></span>
          <span>${esc(o.customer.name)}<small>${esc(serviceLabel(o.shipping))}</small></span>
          <span class="order-stage">${orderStatus(o)}</span>
          <b>${orderMoney(o.total)}</b>
        </button>`,
          )
          .join('') ||
        `<div class="empty-orders"><h3>${orders.length ? 'No matching orders' : 'No orders yet'}</h3>
        <p>${orders.length ? 'Try a different search or stage.' : 'New quote requests and confirmed orders will appear here.'}</p></div>`;
      target.querySelectorAll('[data-row]').forEach((button) => {
        button.onclick = () => manageOrder(page, matches[button.dataset.row]);
      });
    }
    el('orderSearch').oninput = filter;
    el('stage').value = initialStage;
    el('stage').onchange = filter;
    filter();
  } catch (err) {
    if (target.isConnected)
      target.innerHTML = `${esc(err.message)} <button class="minor" onclick="go('orders')">Try again</button>`;
  }
}

function quoteFields(order) {
  function fee(name, label) {
    return `<label>${esc(label)}<input name="${name}" required type="number" inputmode="decimal" min="0" max="9999999" step="0.01" placeholder="0.00"></label>`;
  }
  return `<h3>Prepare a quote</h3>
    <p>${order.items.some((i) => i.price == null) ? 'Fill in the missing prices. ' : ''}The customer accepts this total before stock is reserved.</p>
    ${order.items
      .map((i, index) =>
        i.price == null
          ? fee(
              'price' + index,
              i.name + (i.label ? ' · ' + i.label : '') + ' per unit (R)',
            )
          : '',
      )
      .join('')}
    ${order.delivery == null ? fee('delivery', 'Delivery fee (R)') : ''}
    <p><b id="quoteTotal"></b></p>
    <button class="solid">Publish quote</button>`;
}

function manageOrder(page, order) {
  const { number, status, items } = order;
  const collect = order.shipping?.kind === 'collection';
  const next = {
    confirmed: 'Start packing',
    processing: collect ? 'Ready for collection' : 'Mark as shipped',
    shipped: collect ? 'Mark collected' : 'Mark as delivered',
  }[status];
  const canCancel = ['requested', 'quoted', 'confirmed', 'processing'].includes(status);
  page.innerHTML = `<div class="pane order-view">
    <button class="minor" id="returnToList">Back to ${sections[view][0].toLowerCase()}</button>
    <div class="order-heading"><h2>${esc(number)}</h2><span class="order-stage">${orderStatus(order)}</span></div>
    <div class="order-detail">
      <section>
        ${orderSummary(order)}
        ${documentActions(order)}
        <h3>Customer &amp; delivery</h3>
        ${addressBlock(order.customer)}
      </section>
      <section>
        ${deliveryProgress(order)}
        ${
          status === 'shipped' && !collect
            ? `<details class="return-form">
          <summary>${order.tracking ? 'Correct' : 'Add'} courier reference</summary>
          <form id="editTracking">
            <label>Courier reference<input name="tracking" required maxlength="100" value="${esc(order.tracking)}"></label>
            <div role="alert"></div>
            <button class="solid">Save reference</button>
          </form></details>`
            : ''
        }
        ${orderHistory(order)}
        <form id="orderForm">
          ${status === 'requested' ? quoteFields(order) : ''}
          ${status === 'quoted' ? '<p>Waiting for the customer to accept in My orders. No automatic message is sent.</p>' : ''}
          ${status === 'processing' && !collect ? '<label>Courier reference (optional)<input name="tracking" maxlength="100"></label>' : ''}
          ${next ? `<button class="solid">${next}</button>` : ''}
          ${canCancel ? '<button type="button" id="voidOrder" class="danger">Cancel order</button>' : ''}
          <div role="alert"></div>
        </form>
        ${returnPanel(order, true)}
      </section>
    </div>
  </div>`;
  window.scrollTo({ top: 0 });
  const section = view;
  el('returnToList').onclick = () => go(section);
  bindPapers(page, order, true);
  bindTracking(page, order);
  ownerReturns(page, order);
  const trackingForm = el('editTracking');
  if (trackingForm)
    trackingForm.onsubmit = (e) => {
      e.preventDefault();
      orderAction(trackingForm.querySelector('button'), async () => {
        const result = await sendOrder(
          'edit-tracking',
          {
            number,
            previous: order.tracking,
            tracking: trackingForm.elements.tracking.value,
          },
          true,
        );
        if (!trackingForm.isConnected) return;
        manageOrder(page, { ...order, ...result });
        el('status').textContent = number + ' · Courier reference updated';
      });
    };
  const form = el('orderForm');
  const quote = () => ({
    prices: items.map((i, idx) => i.price ?? form.elements['price' + idx].valueAsNumber),
    delivery: order.delivery ?? form.elements.delivery.valueAsNumber,
  });

  if (status === 'requested') {
    form.oninput = () => {
      const { prices, delivery } = quote();
      const cents = prices.reduce(
        (sum, p, i) => sum + Math.round(p * 100) * items[i].qty,
        0,
      );
      const free = order.shipping?.freeFrom && cents / 100 >= order.shipping.freeFrom;
      const total = (cents + (free ? 0 : Math.round(delivery * 100))) / 100;
      el('quoteTotal').textContent = Number.isFinite(total)
        ? 'Quote total · ' +
          orderMoney(total) +
          (free ? ' with free standard delivery' : '')
        : '';
    };
  }

  // Send the expected stage so a repeated click cannot skip a fulfilment step.
  function changeOrder(button, op, fields = {}) {
    return orderAction(button, async () => {
      const result = await sendOrder(op, { number, ...fields }, true);
      if (view === section && form.isConnected)
        await init(number + ' · ' + orderStatus(result));
    });
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const button = form.querySelector('.solid');
    if (status === 'requested') return changeOrder(button, 'quote', quote());
    if (next)
      return changeOrder(button, 'advance', {
        expected: status,
        tracking: form.elements.tracking?.value || '',
      });
  };
  if (canCancel)
    el('voidOrder').onclick = (e) => {
      if (confirm('Cancel ' + number + ' and return any reserved stock?'))
        changeOrder(e.currentTarget, 'void');
    };
}

// Keep the returns queue inside Orders. Show open work first and keep past
// decisions searchable without exposing names or notes in the page URL.
async function renderReturns(page) {
  page.innerHTML = '<div class="pane" role="status">Loading returns…</div>';
  const target = page.firstElementChild;
  try {
    const { orders } = await sendOrder('list', {}, true);
    if (!target.isConnected || view !== 'returns') return;
    const rows = orders
      .flatMap((order) =>
        returnList(order).map((request, index) => ({ order, request, index })),
      )
      .sort(
        (a, b) =>
          Date.parse(b.request.events.at(-1).at) - Date.parse(a.request.events.at(-1).at),
      );
    target.removeAttribute('role');
    target.classList.add('order-view');
    target.innerHTML = `<div class="bar"><h2>Returns</h2><button class="minor" onclick="go('returns')">Refresh</button></div>
      <div class="order-filters">
      <input id="returnSearch" type="search" aria-label="Search returns" placeholder="Order, customer or product">
      <select id="returnFilter" aria-label="Filter returns">
        <option value="open">Open returns (${rows.filter((r) => activeReturns.includes(r.request.status)).length})</option>
        <option value="">All returns (${rows.length})</option>
        ${Object.entries(returnStages)
          .map(([key, label]) => `<option value="${key}">${label}</option>`)
          .join('')}
      </select></div><div id="returnRows"></div>`;
    function filter() {
      const term = el('returnSearch').value.toLowerCase().trim();
      const state = el('returnFilter').value;
      const matches = rows.filter(({ order, request }) => {
        const item = order.items[request.line];
        const match = [
          order.number,
          order.customer.name,
          order.customer.phone,
          item.name,
          item.label,
        ].some((s) => s?.toLowerCase().includes(term));
        return (
          match &&
          (state === 'open'
            ? activeReturns.includes(request.status)
            : !state || state === request.status)
        );
      });
      el('returnRows').innerHTML =
        matches
          .map(
            ({ order, request, index }, i) =>
              `<button class="order-row" data-case="${i}">
          <span><b>${esc(order.number)} / ${index + 1}</b><small>${orderTime(request.events.at(-1).at)}</small></span>
          <span>${esc(order.customer.name)}</span>
          <span>${request.quantity} × ${returnItem(order.items[request.line])}</span>
          <span class="order-stage">${returnStages[request.status]}</span>
        </button>`,
          )
          .join('') || '<div class="empty-orders">No returns match this view.</div>';
      target.querySelectorAll('[data-case]').forEach((button) => {
        button.onclick = () => {
          const { order, index } = matches[button.dataset.case];
          manageOrder(page, order);
          page
            .querySelector('[data-review="' + index + '"]')
            ?.closest('.return-case')
            .scrollIntoView?.({ block: 'center' });
        };
      });
    }
    el('returnSearch').oninput = filter;
    el('returnFilter').onchange = filter;
    filter();
  } catch (err) {
    if (target.isConnected)
      target.innerHTML =
        esc(err.message) +
        ' <button class="minor" onclick="go(\'returns\')">Retry</button>';
  }
}

function ownerReturns(page, order) {
  page.querySelectorAll('[data-review]').forEach((form) => {
    form.onsubmit = (e) => {
      e.preventDefault();
      const index = Number(form.dataset.review);
      const fields = form.elements;
      const decision = fields.decision.value;
      const restock = fields.restock?.valueAsNumber ?? 0;
      if (
        decision === 'received' &&
        !confirm(
          'Confirm receipt of this return and put ' + restock + ' unit(s) back in stock?',
        )
      )
        return;
      orderAction(form.querySelector('button'), async () => {
        await sendOrder(
          'review-return',
          {
            number: order.number,
            index,
            decision,
            restock,
            expected: returnList(order)[index].status,
            note: fields.note.value,
          },
          true,
        );
        if (form.isConnected)
          await init(
            order.number + ' · Return #' + (index + 1) + ' · ' + returnStages[decision],
          );
      });
    };
  });
}
