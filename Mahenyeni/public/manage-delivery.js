// The owner edits one option at a time. Saving or disabling a service
// changes future checkouts only. Quotes and invoices keep their own copy.
function renderDelivery(page) {
  const shipping = config.shipping;
  if (!shipping) {
    page.innerHTML = `<section class="pane"><h2>Offer delivery choices</h2>
        <p>Currently ${config.deliveryFee === '' ? 'quoted per order' : feeText(Number(config.deliveryFee))}. Set up couriers or collection to replace this fee.</p>
        ${action('Add an option', 'editService()', 'solid')}</section>`;
    return;
  }
  page.innerHTML = `<section class="pane">
      <div class="bar"><h2>Checkout options</h2>
      ${shipping.methods.length < 20 ? action('+ Add option', 'editService()', 'solid') : ''}</div>
      <div class="rate-list">${shipping.methods
        .map(
          (m, i) => `
        <button type="button" class="rate-row" onclick="editService(${i})">
          <span><b>${esc(serviceLabel(m))}</b><small>${esc(m.eta)}</small></span>
          <strong>${m.active ? feeText(Number(m.fee)) : 'Hidden'}</strong>
          <span class="rate-edit">Edit</span>
        </button>`,
        )
        .join('')}</div>
      <p>Customers can also request a quote for another courier. Book deliveries directly with the provider.</p>
    </section>
    <section class="pane rate-rules">
      <div class="bar"><h2>Delivery charges</h2>${action('Edit charges', 'editCharges()')}</div>
      <p>${shipping.freeFrom ? 'Free standard delivery from ' + orderMoney(shipping.freeFrom) + '.' : 'No free delivery minimum set.'}
      ${Object.values(shipping.zones).some((v) => Number(v) > 0) ? 'Extra charges apply in selected provinces.' : 'Same rates across all provinces.'}</p>
    </section>`;
}

function feeField(name, title, value, placeholder = '0.00', required = false) {
  return `<label>${esc(title)}<input type="number" name="${name}" step="0.01" min="0" max="999999.99" inputmode="decimal" value="${esc(value)}" placeholder="${placeholder}" ${required ? 'required' : ''}></label>`;
}

function deliveryDialog(title, html, index) {
  editing = { section: 'delivery', index };
  el('manageTitle').textContent = title;
  el('manageFields').innerHTML = html;
  el('manageError').textContent = '';
  el('manager').showModal();
  el('manager').scrollTop = 0;
}

function editService(index = -1) {
  const m = config.shipping?.methods[index] || {
    name: '',
    kind: 'standard',
    eta: '',
    fee: '',
    active: true,
  };
  deliveryDialog(
    index < 0 ? 'Add delivery option' : 'Edit delivery option',
    `
      ${inputText('serviceName', 'Name at checkout', m.name, 50, true)}
      <label>Service<select name="kind">${Object.entries(deliveryKinds)
        .filter(([key]) => key !== 'quote')
        .map(
          ([key, name]) =>
            `<option value="${key}" ${key === m.kind ? 'selected' : ''}>${name}</option>`,
        )
        .join('')}</select></label>
      <div id="rateBox">${feeField('fee', 'Fee (R)', m.fee, '0.00', true)}</div>
      <small id="rateHelp"></small>
      ${inputText('eta', 'Estimated time or collection instructions', m.eta, 100)}
      ${check('active', 'Show at checkout', m.active)}
      ${index < 0 ? '' : action('Remove option', `removeService(${index})`, 'danger')}
    `,
    index,
  );
  const { kind, fee } = el('manageForm').elements;
  kind.onchange = () => {
    fee.disabled = el('rateBox').hidden = kind.value === 'collection';
    el('rateHelp').textContent = {
      standard: 'Eligible for free standard delivery.',
      express: 'The express fee applies to every order.',
      point: 'Customers enter the pickup point and town. Confirm it before dispatch.',
      collection: 'Customers collect directly from the store for free.',
    }[kind.value];
  };
  kind.onchange();
}

function editCharges() {
  const { freeFrom, zones } = config.shipping;
  deliveryDialog(
    'Delivery charges',
    `
      ${feeField('freeFrom', 'Free standard delivery from (R)', freeFrom, 'No minimum offer')}
      <small>Applies after discounts, including any province charge. Leave blank to switch off.</small>
      <details class="zone-options">
        <summary>Extra fees by province</summary>
        <p>Added to standard and express delivery. Leave blank for no extra fee.</p>
        <div class="address-fields">
        ${regions.map((name, i) => feeField('zone' + i, name + ' (R)', zones[name] || '')).join('')}
        </div>
      </details>`,
    'charges',
  );
}

function saveDelivery(draft, index, value, data) {
  const shipping = (draft.shipping ??= { methods: [], freeFrom: '', zones: {} });
  if (index === 'charges') {
    shipping.freeFrom = value('freeFrom');
    shipping.zones = {};
    regions.forEach((name, i) => {
      const extra = value('zone' + i);
      if (Number(extra) > 0) shipping.zones[name] = extra;
    });
    return;
  }
  const kind = value('kind');
  const service = {
    id: shipping.methods[index]?.id || crypto.randomUUID(),
    name: value('serviceName'),
    kind,
    eta: value('eta'),
    fee: kind === 'collection' ? '0' : value('fee'),
    active: data.has('active'),
  };
  if (index === -1) shipping.methods.push(service);
  else shipping.methods[index] = service;
  draft.deliveryFee = '';
}

function removeService(index) {
  if (
    confirm('Remove this option from future checkouts? Existing orders will stay the same.')
  )
    publish((draft) => draft.shipping.methods.splice(index, 1));
}
