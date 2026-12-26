// Guest checkout. Contact details stay in the form until the customer submits.
function ordersLink() {
  return ordering
    ? '<button class="order-link" onclick="myOrders()">My orders</button>'
    : '';
}

function deliveryChoices(selected, subtotal) {
  const options = checkoutServices();
  if (!options.length) return '';
  const current = options.find((m) => m.id === selected) || options[0];
  return `<fieldset class="delivery-options">
      <legend>How would you like to receive your order?</legend>
      ${freeDeliveryNote(subtotal)}
      ${options
        .map(
          (m) => `<label class="delivery-option">
        <input type="radio" name="method" value="${esc(m.id)}" ${m.id === current.id ? 'checked' : ''}>
        <span>${esc(serviceLabel(m))}${m.eta ? `<small>${esc(m.eta)}</small>` : ''}</span>
        <strong data-fee="${esc(m.id)}"></strong>
      </label>`,
        )
        .join('')}
    </fieldset>`;
}

// Disable irrelevant fields so switching to collection also clears the
// address from the submitted form. Switching back keeps typed values.
function bindDelivery(form, subtotal) {
  const options = checkoutServices();
  function updateChoice() {
    const selected = options.find((m) => m.id === form.elements.method?.value);
    const kind = selected?.kind;
    for (const block of form.querySelectorAll('[data-for]')) {
      const show = block.dataset.for.split(' ').includes(kind || 'standard');
      block.hidden = !show;
      block.querySelectorAll('input,select').forEach((input) => (input.disabled = !show));
    }
    const region = form.elements.province.value;
    for (const service of options) {
      const fee = deliveryPrice(service, region, subtotal);
      const variable =
        !region &&
        ['standard', 'express'].includes(service.kind) &&
        Object.values(config.shipping.zones).some((v) => Number(v) > 0) &&
        !(
          service.kind === 'standard' &&
          config.shipping.freeFrom &&
          subtotal != null &&
          subtotal >= Number(config.shipping.freeFrom)
        );
      form.querySelector(`[data-fee="${service.id}"]`).textContent =
        fee === null ? 'Quote' : (variable ? 'From ' : '') + feeText(fee);
    }
  }
  form.addEventListener('change', updateChoice);
  updateChoice();
}

function cartSubtotal() {
  if (lines.some((l) => cost(l) === '')) return null;
  return lines.reduce((sum, l) => sum + Math.round(Number(cost(l)) * 100) * l.qty, 0) / 100;
}

function beginCheckout(details = {}) {
  if (!lines.length || !ordering) return bag();

  function field(name, title, autocomplete, max, type = 'text', extra = '') {
    return `<label>${title}<input type="${type}" name="${name}" autocomplete="${autocomplete}"
      maxlength="${max}" value="${esc(details[name] || '')}" ${extra} ${type === 'email' ? '' : 'required'}></label>`;
  }

  const subtotal = cartSubtotal();
  show(
    'Checkout',
    `<form id="contactForm" class="order-view">
    <div class="order-step">1 of 2 &nbsp; / &nbsp; Contact &amp; delivery</div>
    <div class="address-fields">
      ${field('name', 'Full name', 'name', 100)}
      ${field('phone', 'South African phone', 'tel', 24, 'tel', 'placeholder="082 123 4567"')}
      <div class="wide">${field('email', 'Email (optional)', 'email', 160, 'email')}</div>
    </div>
    ${deliveryChoices(details.method, subtotal)}
    <div data-for="standard express point quote">
      <label>Province<select required autocomplete="address-level1" name="province">
        <option value="">Select province</option>
        ${regions.map((p) => `<option ${details.province === p ? 'selected' : ''}>${p}</option>`).join('')}
      </select></label>
    </div>
    <div data-for="point">
      ${field('point', 'Pickup point name or code and town', 'off', 120)}
      <small>Mahenyeni will confirm the pickup point with you.</small>
    </div>
    <div data-for="quote">
      <label>Preferred courier or special request (optional)
        <input name="note" maxlength="160" value="${esc(details.note || '')}">
      </label>
    </div>
    <div data-for="standard express quote">
      <h3>Delivery address</h3>
      <div class="address-fields">
        <div class="wide">${field('street', 'Street, unit or delivery location', 'address-line1', 160)}</div>
        ${field('suburb', 'Suburb or village', 'address-line2', 100)}
        ${field('city', 'Town or city', 'address-level2', 80)}
        ${field('postal', 'Postal code', 'postal-code', 4, 'text', 'pattern="[0-9]{4}" inputmode="numeric"')}
      </div>
    </div>
    <p class="order-note">Mahenyeni uses these details to contact you and arrange delivery. No payment is taken online.</p>
    <div role="alert"></div>
    <button class="primary">Review order</button>
    <button type="button" class="order-link" onclick="bag()">Back to bag</button>
  </form>`,
  );
  bindDelivery($('contactForm'), subtotal);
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
    const service = checkoutServices().find((m) => m.id === customer.method);
    delete customer.method;
    reviewOrder(customer, service);
  };
}

let pendingOrder;
function reviewOrder(customer, service) {
  const items = lines.map((line) => ({
    id: line.id,
    label: line.label,
    qty: line.qty,
    name: records[line.id].name,
    price: cost(line) === '' ? null : Number(cost(line)),
  }));
  const subtotal = cartSubtotal();
  const delivery = deliveryPrice(service, customer.province, subtotal);
  const needsQuote = delivery == null || subtotal == null;
  const total = needsQuote
    ? null
    : (Math.round(delivery * 100) + Math.round(subtotal * 100)) / 100;
  const choice = service ? { method: service.id, kind: service.kind, revision } : {};
  const cartKey = JSON.stringify([items, delivery, choice]);

  show(
    'Review order',
    `<div class="order-view">
    <div class="order-step">2 of 2 &nbsp; / &nbsp; Review &amp; submit</div>
    ${orderSummary({ items, delivery, total, shipping: service })}
    <div class="amount-row"><h3>${service?.kind === 'collection' ? 'Collecting customer' : 'Deliver to'}</h3><button class="order-link" id="editDelivery">Edit</button></div>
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
  $('editDelivery').onclick = () => beginCheckout({ ...customer, method: service?.id });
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
      const order = await sendOrder('checkout', {
        ticket,
        customer,
        items,
        delivery,
        ...choice,
      });
      pendingOrder = null;
      try {
        sessionStorage.removeItem('mah.pending');
      } catch {}
      lines = [];
      update();
      showOrder(order, ticket, true);
    });
}

// Remember new orders in this tab. A shopper can explicitly opt into
// longer storage on a private device. Existing saved codes remain accessible.
function rememberedOrders() {
  const saved = read('mah.orders', []);
  let tab = [];
  try {
    tab = JSON.parse(sessionStorage.getItem('mah.tabOrders') || '[]');
  } catch {}
  const valid = (list) =>
    Array.isArray(list)
      ? list.filter((o) => typeof o?.ticket === 'string' && typeof o?.number === 'string')
      : [];
  const result = valid(saved).map((o) => ({
    ticket: o.ticket,
    number: o.number,
    remember: true,
  }));
  for (const o of valid(tab)) {
    if (!result.some((saved) => saved.number === o.number))
      result.push({ ticket: o.ticket, number: o.number, remember: false });
  }
  return result;
}

function saveCodes(orders) {
  const values = (remember) =>
    orders
      .filter((o) => o.remember === remember)
      .map(({ ticket, number }) => ({ ticket, number }));
  let saved = true;
  try {
    const device = values(true);
    if (device.length) localStorage.setItem('mah.orders', JSON.stringify(device));
    else localStorage.removeItem('mah.orders');
  } catch {
    saved = false;
  }
  try {
    sessionStorage.setItem('mah.tabOrders', JSON.stringify(values(false)));
  } catch {
    saved = false;
  }
  return saved;
}

function myOrders() {
  const saved = rememberedOrders();
  show(
    'My orders',
    `<div class="order-view">
    ${
      saved.length
        ? `<h3>Recent orders</h3>
      ${saved
        .map(
          (o, i) => `<div class="remembered">
        <button data-open-order="${i}"><b>${esc(o.number)}</b> View order<small>${o.remember ? 'Saved on device' : 'This tab only'}</small></button>
        <button class="order-link" data-remove-order="${i}">Forget</button>
      </div>`,
        )
        .join('')}`
        : ''
    }
    <form id="lookup">
      <label>Private order code
        <input type="password" name="code" required autocomplete="off" spellcheck="false" placeholder="Paste your full code" maxlength="50">
      </label>
      <p class="order-note">Use the code from your receipt to view a quote, track delivery or request a return after delivery or collection. Keep it private. New codes stay in this tab unless you choose to remember them.</p>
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
      if (!saveCodes(saved)) {
        $('lookup').querySelector('[role=alert]').textContent =
          'Unable to clear saved orders. Check your browser settings.';
        return;
      }
      myOrders();
    };
  });
}

function showOrder(order, ticket, receipt = false) {
  const { status, number } = order;
  const recent = rememberedOrders();
  const remember = recent.some((o) => o.number === number && o.remember);
  const storeCode = (keep) =>
    saveCodes([
      { ticket, number, remember: keep },
      ...rememberedOrders().filter((o) => o.number !== number),
    ]);
  const stored = storeCode(remember);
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
  if (order.shipping?.kind === 'collection') {
    messages.shipped =
      'Ready for collection. Confirm the time and location with Mahenyeni before travelling.';
    messages.delivered = 'Your order has been collected.';
  }
  show(
    receipt ? 'Thank you' : 'Order details',
    `<div class="order-view">
    <div class="order-heading"><b>${esc(number)}</b><span class="order-stage">${orderStatus(order)}</span></div>
    <p>${messages[status]}</p>
    ${deliveryProgress(order)}
    <div class="private-code">
      <b>Save your private order code</b>
      <div><input id="orderCode" readonly autocomplete="off" type="password" aria-label="Private order code" value="${esc(ticket)}">
        <button id="toggleCode" aria-controls="orderCode">Show</button>
        <button id="copyCode">Copy</button></div>
      <label class="remember-code"><input id="rememberOrder" type="checkbox" ${remember ? 'checked' : ''}> Remember on this private device</label>
      <small id="codeStatus" role="status">${stored ? '' : 'Browser storage unavailable. Copy your code now.'}</small>
      <small>Anyone with this code can view and manage your order. Keep a copy before leaving.</small>
    </div>
    ${orderSummary(order)}
    ${documentActions(order)}
    <div role="alert"></div>
    ${returnPanel(order)}
    ${orderHistory(order)}
    ${status === 'quoted' ? `<button class="primary" data-op="accept">Accept quote · ${orderMoney(order.total)}</button>` : ''}
    <div class="order-buttons">
      <button class="order-link" onclick="myOrders()">My orders</button>
      <button class="order-link" data-op="track">Refresh</button>
      ${['requested', 'quoted', 'confirmed'].includes(status) ? '<button class="order-link warn" data-op="cancel">Cancel order</button>' : ''}
    </div>
  </div>`,
  );
  bindTracking(modal, order);
  customerReturns(modal, order, ticket);
  bindPapers(modal, order, false, () => sendOrder('track', { ticket }));
  const code = $('orderCode');
  const reveal = (visible) => {
    code.type = visible ? 'text' : 'password';
    $('toggleCode').textContent = visible ? 'Hide' : 'Show';
  };
  $('toggleCode').onclick = () => reveal(code.type === 'password');
  $('rememberOrder').onchange = function () {
    $('codeStatus').textContent = storeCode(this.checked)
      ? this.checked
        ? 'Saved on this device.'
        : 'Kept in this tab only.'
      : 'Could not change browser storage. Copy your code and check browser settings.';
  };
  $('copyCode').onclick = async function () {
    try {
      await navigator.clipboard.writeText(ticket);
      this.textContent = 'Copied';
    } catch {
      if (!code.isConnected) return;
      reveal(true);
      code.select();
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
