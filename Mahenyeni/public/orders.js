// Shared receipt and tracking details. Guests never receive the stored address.
const orderStates = {
  requested: 'Quote requested',
  quoted: 'Quote ready',
  confirmed: 'Confirmed',
  processing: 'Packing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
const orderMoney = (value) =>
  value == null ? 'To be quoted' : 'R ' + Number(value).toFixed(2);
const orderTime = (date) =>
  new Date(date).toLocaleString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Johannesburg',
  });

async function sendOrder(op, data, admin = false) {
  let response;
  try {
    response = await fetch(admin ? '/api/manage-orders' : '/api/orders', {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'X-Store-Order': '1',
        ...(admin ? previewHeaders() : {}),
      },
      body: JSON.stringify({ ...data, op }),
    });
  } catch {
    throw Error('Connection interrupted. Check your connection and try again.');
  }
  if (admin && response.status === 401) leaveDashboard('expired');
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw Error(result?.message || 'Could not reach the store. Please try again.');
  return result;
}

// Disable repeated submissions and keep errors next to the relevant controls.
async function orderAction(button, run) {
  const box = button.closest('.order-view');
  if (box.ariaBusy === 'true') return;
  const message = box.querySelector('[role=alert]');
  message.textContent = '';
  box.ariaBusy = 'true';
  button.disabled = true;
  try {
    await run();
  } catch (err) {
    message.textContent = err.message;
  } finally {
    button.disabled = false;
    box.ariaBusy = 'false';
  }
}

function orderSummary({ items, delivery, total, shipping }) {
  const subtotal = items.some((i) => i.price == null)
    ? null
    : items.reduce((s, i) => s + Math.round(i.price * 100) * i.qty, 0) / 100;
  return `<div class="order-summary">
    ${items
      .map(
        (i) => `<div class="amount-row">
      <span>${esc(i.name)} ${i.label ? '· ' + esc(i.label) : ''}
        <small>${i.qty} × ${i.price == null ? 'Price on request' : orderMoney(i.price)}</small></span>
      <strong>${orderMoney(i.price == null ? null : i.price * i.qty)}</strong>
    </div>`,
      )
      .join('')}
    <div class="amount-row"><span>Subtotal</span><b>${orderMoney(subtotal)}</b></div>
    <div class="amount-row"><span>${esc(serviceLabel(shipping))}${shipping?.eta ? '<small>' + esc(shipping.eta) + '</small>' : ''}</span><b>${feeText(delivery)}</b></div>
    <div class="amount-row balance"><b>Total</b><b>${orderMoney(total)}</b></div>
  </div>`;
}

function orderHistory(order) {
  return `<h3>Order history</h3><ol class="journey">
    ${order.history.map((h) => `<li><b>${orderStatus(order, h.status)}</b><time>${orderTime(h.at)}</time></li>`).join('')}
  </ol>${order.tracking ? `<p>Courier reference <b>${esc(order.tracking)}</b></p>` : ''}`;
}

function addressBlock(c) {
  const address = [c.point, c.street, c.suburb, c.city, c.province, c.postal]
    .filter(Boolean)
    .map(esc)
    .join(', ');
  return `<div class="destination"><b>${esc(c.name)}</b><br>${esc(c.phone)} ${c.email ? ' · ' + esc(c.email) : ''}
    ${address ? '<br>' + address : ''}${c.note ? '<br>Request · ' + esc(c.note) : ''}</div>`;
}
