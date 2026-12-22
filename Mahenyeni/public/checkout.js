// Guest checkout. Contact details stay in the form until the customer submits.
function ordersLink() {
  return ordering
    ? '<button class="order-link" onclick="myOrders()">My orders</button>'
    : '';
}

const regions = [
  'Eastern Cape',
  'Free State',
  'Gauteng',
  'KwaZulu-Natal',
  'Limpopo',
  'Mpumalanga',
  'Northern Cape',
  'North West',
  'Western Cape',
];

function beginCheckout(details = {}) {
  if (!lines.length || !ordering) return bag();

  function field(name, title, autocomplete, max, type = 'text', extra = '') {
    return `<label>${title}<input type="${type}" name="${name}" autocomplete="${autocomplete}"
      maxlength="${max}" value="${esc(details[name] || '')}" ${extra} ${type === 'email' ? '' : 'required'}></label>`;
  }

  show(
    'Checkout',
    `<form id="contactForm" class="order-view">
    <div class="order-step">1 of 2 &nbsp; / &nbsp; Contact &amp; delivery</div>
    <div class="address-fields">
      ${field('name', 'Full name', 'name', 100)}
      ${field('phone', 'South African phone', 'tel', 24, 'tel', 'placeholder="082 123 4567"')}
      <div class="wide">${field('email', 'Email (optional)', 'email', 160, 'email')}</div>
    </div>
    <h3>Delivery address</h3>
    <div class="address-fields">
      <div class="wide">${field('street', 'Street, unit or delivery location', 'address-line1', 160)}</div>
      ${field('suburb', 'Suburb or village', 'address-line2', 100)}
      ${field('city', 'Town or city', 'address-level2', 80)}
      <label>Province<select required autocomplete="address-level1" name="province">
        <option value="">Select province</option>
        ${regions.map((p) => `<option ${details.province === p ? 'selected' : ''}>${p}</option>`).join('')}
      </select></label>
      ${field('postal', 'Postal code', 'postal-code', 4, 'text', 'pattern="[0-9]{4}" inputmode="numeric"')}
    </div>
    <p class="order-note">Mahenyeni uses these details to contact you and arrange delivery. No payment is taken online.</p>
    <div role="alert"></div>
    <button class="primary">Review order</button>
    <button type="button" class="order-link" onclick="bag()">Back to bag</button>
  </form>`,
  );
  $('contactForm').onsubmit = (e) => {
    e.preventDefault();
    const customer = Object.fromEntries(new FormData(e.target));
    for (const key of Object.keys(customer)) customer[key] = customer[key].trim();
    if (!/^(0|\+27)[1-9]\d{8}$/.test(customer.phone.replace(/[ ()-]/g, ''))) {
      e.target.querySelector('[role=alert]').textContent =
        'Enter a local phone number starting with 0 or +27.';
      e.target.elements.phone.focus();
      return;
    }
    reviewOrder(customer);
  };
}

let pendingOrder;
function reviewOrder(customer) {
  const items = lines.map((line) => ({
    id: line.id,
    label: line.label,
    qty: line.qty,
    name: records[line.id].name,
    price: cost(line) === '' ? null : Number(cost(line)),
  }));
  const delivery = config.deliveryFee === '' ? null : Number(config.deliveryFee);
  const needsQuote = delivery == null || items.some((i) => i.price == null);
  const total = needsQuote
    ? null
    : delivery + items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const cartKey = JSON.stringify([items, delivery]);

  show(
    'Review order',
    `<div class="order-view">
    <div class="order-step">2 of 2 &nbsp; / &nbsp; Review &amp; submit</div>
    ${orderSummary({ items, delivery, total })}
    <div class="amount-row"><h3>Deliver to</h3><button class="order-link" id="editDelivery">Edit</button></div>
    ${addressBlock(customer)}
    ${config.delivery ? '<p>' + esc(config.delivery) + '</p>' : ''}
    <p class="order-note">${
      needsQuote
        ? 'Check My orders for your quote. Stock is reserved when you accept the final total.'
        : 'Placing this order reserves available stock. Arrange payment directly with Mahenyeni.'
    }
      No payment is taken here.</p>
    <div role="alert"></div>
    <button class="primary" id="placeOrder">${needsQuote ? 'Request quote' : 'Place order · ' + orderMoney(total)}</button>
    <button class="order-link" onclick="bag()">Edit bag</button>
  </div>`,
  );
  $('editDelivery').onclick = () => beginCheckout(customer);
  $('placeOrder').onclick = (e) =>
    orderAction(e.currentTarget, async () => {
      // Reuse the private key on a retry after a lost response, even after reload.
      if (!pendingOrder) {
        try {
          pendingOrder = JSON.parse(sessionStorage.getItem('mah.pending'));
        } catch {}
      }
      if (pendingOrder?.cartKey !== cartKey)
        pendingOrder = { cartKey, ticket: crypto.randomUUID() };
      const { ticket } = pendingOrder;
      try {
        sessionStorage.setItem('mah.pending', JSON.stringify(pendingOrder));
      } catch {}
      const order = await sendOrder('checkout', { ticket, customer, items, delivery });
      pendingOrder = null;
      try {
        sessionStorage.removeItem('mah.pending');
      } catch {}
      lines = [];
      update();
      showOrder(order, ticket, true);
    });
}

// Only a number and private code are kept in browser history for this shop.
function rememberedOrders() {
  const saved = read('mah.orders', []);
  return Array.isArray(saved)
    ? saved.filter((o) => typeof o?.ticket === 'string' && typeof o.number === 'string')
    : [];
}
function saveCodes(orders) {
  try {
    localStorage.setItem('mah.orders', JSON.stringify(orders));
  } catch {}
}

function myOrders() {
  const saved = rememberedOrders();
  show(
    'My orders',
    `<div class="order-view">
    ${
      saved.length
        ? `<h3>Saved on this device</h3>
      ${saved
        .map(
          (o, i) => `<div class="remembered">
        <button data-open-order="${i}"><b>${esc(o.number)}</b> View order →</button>
        <button class="order-link" data-remove-order="${i}">Forget</button>
      </div>`,
        )
        .join('')}`
        : ''
    }
    <form id="lookup">
      <label>Private order code
        <input name="code" required autocomplete="off" spellcheck="false" placeholder="Paste your full code" maxlength="50">
      </label>
      <p class="order-note">Use the code from your receipt to view a quote or track delivery. Keep it private. Orders opened here are saved on this device.</p>
      <div role="alert"></div>
      <button class="primary">Find order</button>
    </form>
  </div>`,
  );

  function lookup(button, ticket) {
    orderAction(button, async () =>
      showOrder(await sendOrder('track', { ticket }), ticket),
    );
  }
  $('lookup').onsubmit = (e) => {
    e.preventDefault();
    lookup(
      e.target.querySelector('button'),
      e.target.elements.code.value.trim().toLowerCase(),
    );
  };
  modal.querySelectorAll('[data-open-order]').forEach((b) => {
    b.onclick = () => lookup(b, saved[b.dataset.openOrder].ticket);
  });
  modal.querySelectorAll('[data-remove-order]').forEach((b) => {
    b.onclick = () => {
      if (
        !confirm(
          'Remove this private code from this device? Save it elsewhere first. Your order will stay active.',
        )
      )
        return;
      saved.splice(Number(b.dataset.removeOrder), 1);
      saveCodes(saved);
      myOrders();
    };
  });
}

function showOrder(order, ticket, receipt = false) {
  const { status, number } = order;
  saveCodes([{ ticket, number }, ...rememberedOrders().filter((o) => o.number !== number)]);
  const messages = {
    requested: 'Return to My orders to check for a quote. Your items are not reserved yet.',
    quoted:
      'Review the final prices and delivery fee. Accept to confirm your order and reserve stock.',
    confirmed: 'Your order is confirmed. Arrange payment directly with Mahenyeni.',
    processing: 'Mahenyeni is packing your order.',
    shipped: 'Your order is on its way.',
    delivered: 'Your order has been marked as delivered.',
    cancelled: 'This order has been cancelled.',
  };
  show(
    receipt ? 'Thank you' : 'Order details',
    `<div class="order-view">
    <div class="order-heading"><b>${esc(number)}</b><span class="order-stage">${orderStates[status]}</span></div>
    <p>${messages[status]}</p>
    <div class="private-code">
      <b>Save your private order code</b>
      <div><input readonly aria-label="Private order code" value="${esc(ticket)}"><button id="copyCode">Copy</button></div>
      <small>Anyone with this code can view and manage your order. Keep a copy before leaving.</small>
    </div>
    ${orderSummary(order)}
    ${documentActions(order)}
    ${orderHistory(order)}
    <div role="alert"></div>
    ${status === 'quoted' ? `<button class="primary" data-op="accept">Accept quote · ${orderMoney(order.total)}</button>` : ''}
    <div class="order-buttons">
      <button class="order-link" onclick="myOrders()">My orders</button>
      <button class="order-link" data-op="track">Refresh</button>
      ${['requested', 'quoted', 'confirmed'].includes(status) ? '<button class="order-link warn" data-op="cancel">Cancel order</button>' : ''}
    </div>
  </div>`,
  );
  bindPapers(modal, order, false, () => sendOrder('track', { ticket }));
  $('copyCode').onclick = async function () {
    this.previousElementSibling.select();
    try {
      await navigator.clipboard.writeText(ticket);
      this.textContent = 'Copied';
    } catch {
      this.textContent = 'Selected';
    }
  };
  modal.querySelectorAll('[data-op]').forEach((b) => {
    b.onclick = () => {
      const op = b.dataset.op;
      if (op === 'cancel' && !confirm('Cancel this order? This cannot be undone.')) return;
      orderAction(b, async () => {
        const result = await sendOrder(op, { ticket });
        showOrder(result, ticket);
        if (op !== 'track') refreshAfterOrder();
      });
    };
  });
  if (receipt && status === 'confirmed') refreshAfterOrder();
}

// Refresh revised stock after the shopper has saved the receipt.
function refreshAfterOrder() {
  modal.addEventListener('close', () => location.reload(), { once: true });
}
