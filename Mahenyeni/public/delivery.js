// Customers can compare services without sending their details to a courier.
const deliveryKinds = {
  standard: 'Standard',
  express: 'Express',
  point: 'Pickup point',
  collection: 'Collection',
  quote: 'Quote',
};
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

function serviceLabel(service) {
  if (!service) return 'Delivery';
  if (['quote', 'collection'].includes(service.kind)) return service.name;
  return service.name + ' · ' + deliveryKinds[service.kind];
}

function orderStatus(order, status = order.status) {
  if (order.shipping?.kind === 'collection') {
    if (status === 'shipped') return 'Ready for collection';
    if (status === 'delivered') return 'Collected';
  }
  return orderStates[status];
}

function feeText(fee) {
  return fee === 0 ? 'Free' : orderMoney(fee);
}

// Compare in cents after all per-item discounts. PostgreSQL repeats this
// calculation against current store settings before reserving stock.
function deliveryPrice(service, province, subtotal) {
  if (!service) return config.deliveryFee === '' ? null : Number(config.deliveryFee);
  if (service.kind === 'quote') return null;
  const { freeFrom, zones } = config.shipping;
  if (
    service.kind === 'standard' &&
    freeFrom &&
    subtotal != null &&
    subtotal >= Number(freeFrom)
  )
    return 0;
  const extra = ['standard', 'express'].includes(service.kind)
    ? Number(zones[province] || 0)
    : 0;
  return (Math.round(Number(service.fee) * 100) + Math.round(extra * 100)) / 100;
}

function checkoutServices() {
  if (!config.shipping) return [];
  return [
    ...config.shipping.methods.filter((m) => m.active),
    {
      id: 'quote',
      kind: 'quote',
      name: 'Request another courier',
      eta: 'Get a quote from Mahenyeni first',
    },
  ];
}

function freeDeliveryNote(subtotal) {
  const threshold = config.shipping?.freeFrom;
  if (!threshold || !config.shipping.methods.some((m) => m.active && m.kind === 'standard'))
    return '';
  const eligible = subtotal != null && subtotal >= Number(threshold);
  return `<p class="free-note">${eligible ? 'You qualify for free standard delivery.' : `Free standard delivery from ${orderMoney(threshold)}.`}</p>`;
}
