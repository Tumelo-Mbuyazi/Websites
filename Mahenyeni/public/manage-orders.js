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
        ${orderHistory(order)}
        <form id="orderForm">
          ${status === 'requested' ? quoteFields(order) : ''}
          ${status === 'quoted' ? '<p>Waiting for the customer to accept in My orders. No automatic message is sent.</p>' : ''}
          ${status === 'processing' && !collect ? '<label>Courier reference (optional)<input name="tracking" maxlength="100"></label>' : ''}
          ${next ? `<button class="solid">${next}</button>` : ''}
          ${canCancel ? '<button type="button" id="voidOrder" class="danger">Cancel order</button>' : ''}
          <div role="alert"></div>
        </form>
      </section>
    </div>
  </div>`;
  window.scrollTo({ top: 0 });
  const section = view;
  el('returnToList').onclick = () => go(section);
  bindPapers(page, order, true);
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
