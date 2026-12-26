// The original order stays delivered. Each item can be returned separately.
const returnStages = {
  requested: 'Awaiting review',
  approved: 'Approved',
  declined: 'Declined',
  withdrawn: 'Withdrawn',
  received: 'Received by store',
  resolved: 'Resolved',
};

const returnReasons = {
  damaged: 'Damaged or faulty',
  wrong: 'Wrong item received',
  size: 'Size or fit',
  unwanted: 'Changed my mind',
  other: 'Other',
};

const activeReturns = ['requested', 'approved', 'received'];
const returnItem = (item) => esc(item.name + (item.label ? ' · ' + item.label : ''));
const returnList = (order) => order.return_cases || [];

// Keep untrusted text out of URLs. Only open a known courier site, with no
// reference, customer details or private code attached to the link.
function deliveryProgress(order) {
  const stages = ['confirmed', 'processing', 'shipped', 'delivered'];
  const current = stages.indexOf(order.status);
  if (current === -1) return '';
  const steps = stages
    .map(
      (stage, i) =>
        `<li class="${i <= current ? 'reached' : ''}" ${i === current ? 'aria-current="step"' : ''}>${orderStatus(order, stage)}</li>`,
    )
    .join('');
  let tracking = '';
  if (order.tracking && order.shipping?.kind !== 'collection') {
    const service = order.shipping?.name?.trim().toLowerCase();
    const courier = ['bob go', 'via bob go'].includes(service)
      ? ['Bob Go', 'https://track.bobgo.co.za/']
      : service === 'the courier guy'
        ? ['The Courier Guy', 'https://thecourierguy.co.za/tracking/']
        : null;
    tracking = `<div class="parcel">
      <small>Courier reference · ${esc(serviceLabel(order.shipping))}</small>
      <div><strong>${esc(order.tracking)}</strong>
        <button type="button" class="order-link" data-copy-tracking>Copy</button></div>
      ${order.tracking_updated_at ? '<small>Updated ' + orderTime(order.tracking_updated_at) + '</small>' : ''}
      ${
        courier
          ? `<a class="order-link" href="${courier[1]}" target="_blank" rel="noopener noreferrer">Track with ${courier[0]} ↗</a>
        <small>Enter the courier reference on the tracking page.</small>`
          : ''
      }
    </div>`;
  }
  return `<ol aria-label="Order progress" class="order-progress">${steps}</ol>${tracking}`;
}

function bindTracking(box, order) {
  const copy = box.querySelector('[data-copy-tracking]');
  if (!copy) return;
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(order.tracking);
      copy.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(copy.previousElementSibling);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = 'Selected';
    }
  };
}

function remainingUnits(order, line) {
  return (
    order.items[line].qty -
    returnList(order)
      .filter((r) => r.line === line && !['declined', 'withdrawn'].includes(r.status))
      .reduce((sum, r) => sum + r.quantity, 0)
  );
}

function requestForm(order) {
  const choices = order.items
    .map((item, line) => {
      const units = remainingUnits(order, line);
      return units > 0
        ? `<option value="${line}">${returnItem(item)} (${units} available)</option>`
        : '';
    })
    .join('');
  if (!choices) return '';
  const reasons = Object.entries(returnReasons)
    .map(([k, label]) => `<option value="${k}">${label}</option>`)
    .join('');
  return `<details class="return-form">
    <summary>Request a return</summary>
    <form id="requestReturn">
      <small>Choose one item per request. Wait for the store’s instructions before sending it back.</small>
      <label>Item<select name="line" required>${choices}</select></label>
      <label>Quantity<input name="quantity" type="number" required value="1" min="1" step="1"></label>
      <label>Reason<select name="reason" required><option value="">Select a reason</option>${reasons}</select></label>
      <label>Details (optional)<textarea name="note" maxlength="400" rows="3"></textarea></label>
      <small>Leave out private codes, passwords and banking details.</small>
      <div role="alert"></div>
      <button class="primary">Send return request</button>
    </form>
  </details>`;
}

// A store reply is visible to the customer. No payment action runs here.
function reviewFields(request, item, index) {
  if (!activeReturns.includes(request.status)) return '';
  const review = request.status === 'requested';
  const receiving = request.status === 'approved';
  const next = receiving ? 'received' : 'resolved';
  return `<form data-review="${index}">
    ${review ? '<label>Decision<select name="decision" required><option value="">Select a decision</option><option value="approved">Approve return</option><option value="declined">Decline return</option></select></label>' : '<input type="hidden" name="decision" value="' + next + '">'}
    ${
      receiving
        ? `<label>Units to put back in stock<input name="restock" type="number" min="0" max="${item.tracked ? request.quantity : 0}" value="0" step="1" required ${item.tracked ? '' : 'readonly'}></label>
      <small>${item.tracked ? 'Only count units inspected and fit to sell. Leave at zero for damaged items.' : 'Stock was untracked at purchase. Check inventory manually.'}</small>`
        : ''
    }
    <label>${review ? 'Instructions or reason for the decision' : receiving ? 'Message (optional)' : 'How was this resolved?'}
      <textarea name="note" rows="3" maxlength="400" ${receiving ? '' : 'required'}></textarea></label>
    <small>Visible to the customer. This records the outcome only. No money is transferred.</small>
    <div role="alert"></div>
    <button class="solid">${review ? 'Send decision' : receiving ? 'Confirm receipt' : 'Mark resolved'}</button>
  </form>`;
}

function returnPanel(order, owner = false) {
  if (order.status !== 'delivered') return '';
  const rows = returnList(order)
    .map((r, index) => {
      const item = order.items[r.line];
      const history = r.events
        .map(
          (e) => `
      <li><b>${returnStages[e.status]}</b> · ${orderTime(e.at)}
        ${e.note ? '<div class="return-note">' + esc(e.note) + '</div>' : ''}</li>`,
        )
        .join('');
      return `<section class="return-case">
      <div class="order-heading"><b>Return #${index + 1}</b><span class="order-stage">${returnStages[r.status]}</span></div>
      <strong>${r.quantity} × ${returnItem(item)}</strong>
      <small>${returnReasons[r.reason]}</small>
      <ol>${history}</ol>
      ${owner && r.restocked != null ? '<small>Added to stock · ' + r.restocked + '</small>' : ''}
      ${
        owner
          ? reviewFields(r, item, index)
          : r.status === 'requested'
            ? `<div role="alert"></div><button class="order-link warn" data-withdraw="${index}">Withdraw request</button>`
            : ''
      }
    </section>`;
    })
    .reverse()
    .join('');
  if (owner && !rows) return '';
  return `<div class="returns"><h3>Returns</h3>${rows}${owner ? '' : requestForm(order)}</div>`;
}

function customerReturns(box, order, ticket) {
  function save(button, op, data) {
    orderAction(button, async () => {
      const updated = await sendOrder(op, { ticket, ...data });
      if (!button.isConnected) return;
      showOrder(updated, ticket);
      box.querySelector('.returns')?.scrollIntoView?.({ block: 'nearest' });
    });
  }
  const form = box.querySelector('#requestReturn');
  if (form) {
    const fields = form.elements;
    fields.line.onchange = () => {
      fields.quantity.max = remainingUnits(order, Number(fields.line.value));
      fields.quantity.value = '1';
    };
    fields.line.onchange();
    form.onsubmit = (e) => {
      e.preventDefault();
      save(form.querySelector('button'), 'request-return', {
        version: returnList(order).length,
        line: Number(fields.line.value),
        quantity: fields.quantity.valueAsNumber,
        reason: fields.reason.value,
        note: fields.note.value,
      });
    };
  }
  box.querySelectorAll('[data-withdraw]').forEach((button) => {
    button.onclick = () => {
      if (confirm('Withdraw this return request?'))
        save(button, 'withdraw-return', {
          index: Number(button.dataset.withdraw),
          expected: 'requested',
        });
    };
  });
}
