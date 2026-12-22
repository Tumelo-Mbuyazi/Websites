// Each row contains the image number, product name, department, type and extra search terms.
// Use a unique number for each product. Store matching photos in images/ as 01.jpg, 02.jpg etc.
const departments = [
  'Home & Kitchen',
  'Fashion & Accessories',
  'Beauty & Wellness',
  'Tech & Gadgets',
  'Kids & Games',
  'Hair & Wigs',
];

// Stable department IDs keep old product and category links working after a rename.
const initialNames = [...departments];
let revision = 0;
let config;
let ordering = false;

function storeDefaults(names = initialNames) {
  return {
    categories: names.map((name) => ({ name, hidden: false, types: [] })),
    interval: 5,
    threshold: 5,
    tagline: 'Everyday finds, all in one place.',
    delivery: '',
    deliveryFee: '',
    email: '',
    whatsapp: '',
    offers: [],
    banners: [
      {
        title: 'Everyday finds.',
        accent: 'All in one place.',
        button: 'Shop all',
        dept: -1,
        image: 'hero.png',
        colour: '#cce6ce',
        active: true,
      },
      {
        title: 'Beauty &',
        accent: 'fragrance.',
        button: 'Shop beauty',
        dept: 2,
        image: 'beauty.png',
        colour: '#f9ccb7',
        active: true,
      },
      {
        title: 'Kitchen',
        accent: 'essentials.',
        button: 'Shop home',
        dept: 0,
        image: 'home.png',
        colour: '#fce6cb',
        active: true,
      },
    ],
  };
}

// Offers never stack. Round once, to cents, then use that same unit price
// in the product list, detail view and shopping bag.
function activeOffer(p) {
  return config.offers
    .filter(
      (o) =>
        o.active &&
        (o.scope === 'all' ||
          (o.scope === 'category' && o.target === p.dept) ||
          (o.scope === 'product' && o.target === p.id)),
    )
    .sort((a, b) => b.percent - a.percent)[0];
}
function salePrice(value, percent) {
  if (value === '' || value == null) return '';
  const cents = Math.round(Number(value) * 100);
  return (Math.round((cents * (100 - percent)) / 100) / 100).toFixed(2);
}
function customerPrices(p) {
  const offer = activeOffer(p);
  if (!offer || !(Number(p.price) > 0 || p.variants?.some((v) => Number(v.price) > 0)))
    return;
  p.offer = offer;
  p.original = p.price;
  p.price = salePrice(p.price, offer.percent);
  p.variants = p.variants?.map((v) => ({
    ...v,
    original: v.price,
    price: salePrice(v.price, offer.percent),
  }));
}

// Provisional ZAR prices for GitHub Pages and local catalogue previews.
// Connected stores use PostgreSQL for all prices, including items sold by quote.
const previewPrices = {
  1: '149.00',
  2: '899.00',
  3: '249.00',
  4: '179.00',
  5: '149.00',
  6: '349.00',
  7: '49.00',
  8: '449.00',
  9: '249.00',
  10: '299.00',
  11: '2599.00',
  12: '249.00',
  13: '699.00',
  14: '499.00',
  15: '449.00',
  16: '149.00',
  17: '25.00',
  18: '349.00',
  19: '149.00',
  20: '1099.00',
  21: '299.00',
  22: '199.00',
  23: '89.00',
  24: '1299.00',
  25: '599.00',
  26: '249.00',
  27: '899.00',
  28: '649.00',
  29: '199.00',
  30: '129.00',
  32: '449.00',
  33: '119.00',
  34: '299.00',
  35: '89.00',
  36: '299.00',
  37: '399.00',
};

const seed = [
  [29, 'Travel Tumblers', 0, 'Drinkware', 'cups mugs straw handle flask'],
  [7, 'Sports Socks', 1, 'Clothing', 'Nike white black'],
  [28, 'Khamrah Qahwa Perfume', 2, 'Fragrances', 'Lattafa scent'],
  [4, 'M20 Wireless Earbuds', 3, 'Audio', 'bluetooth earphones'],
  [27, 'Kids’ Learning Tablet', 4, 'Learning', 'educational tech gadgets'],
  [26, 'Glass Electric Kettle', 0, 'Appliances', 'boil water'],
  [14, 'Yara Perfume', 2, 'Fragrances', 'pink scent'],
  [19, 'Glasses with Case', 1, 'Eyewear', 'sunglasses frames'],
  [23, 'UNO Card Game', 4, 'Games', 'cards family'],
  [33, 'Mini Handheld Fan', 0, 'Cooling', 'portable gadgets'],
  [38, 'Vests', 1, 'Clothing', 'vest tops'],
  [1, 'Electric Spray Comb', 5, 'Hair care', 'hairbrush retractable air cushion'],
  [5, 'GR 22 Bullet Speaker', 3, 'Audio', 'portable bluetooth'],
  [20, 'Electric Pressure Cooker', 0, 'Appliances', 'cooking pot'],
  [34, 'Baby Support Seat', 4, 'Baby', 'infant chair'],
  [9, 'Over-Ear Headphones', 3, 'Audio', 'bass headset'],
  [18, 'Wig Care Collection', 5, 'Hair care', 'brush styling hair products'],
  [11, 'Fieldbar Cooler Boxes', 0, 'Outdoor', 'picnic camping drinks'],
  [13, 'S3 Ultra Smart Glasses', 3, 'Smart glasses', 'fashion eyewear camera'],
  [17, 'Hyaluronic Acid Face Mask', 2, 'Skincare', 'Bioaqua facial skin care'],
  [2, 'Hot Water Urn', 0, 'Appliances', 'boiler catering tea'],
  [3, 'Smart Power Bank', 3, 'Power banks', 'charging battery charger'],
  [36, 'Kitchen Utensil Set', 0, 'Cookware', 'spatula whisk spoons holder'],
  [21, 'Weekend Perfume', 2, 'Fragrances', 'purple scent'],
  [22, 'Bluetooth Speaker Phone Stand', 3, 'Phone accessories', 'audio mount holder'],
  [24, 'Portable Air Cooler', 0, 'Cooling', 'fan wheels'],
  [37, 'Neck & Shoulder Massager', 2, 'Massage', 'green electric'],
  [8, 'Security Camera', 3, 'Cameras', 'home CCTV surveillance'],
  [10, 'Food Vacuum Sealer', 0, 'Appliances', 'storage bags'],
  [12, 'Dual Wireless Microphones', 3, 'Audio', 'clip on mic recording'],
  [35, 'Kiss Beauty Body Scrub', 2, 'Skincare', 'skin care cleansing'],
  [15, 'LIGE Smart Glasses', 3, 'Smart glasses', 'fashion eyewear camera'],
  [32, 'Standing Fan', 0, 'Cooling', 'pedestal floor'],
  [6, 'Power Bank with Carry Handle', 3, 'Power banks', 'battery charger charging'],
  [16, 'Torch with Carry Case', 0, 'Outdoor', 'flashlight camping light'],
  [25, 'Portable Action Camera', 3, 'Cameras', 'video recording'],
  [30, 'Car Phone Holder', 3, 'Phone accessories', 'mount vehicle mobile'],
];

// records includes the full inventory for the owner. catalogue contains visible listings.
let catalogue = [],
  records = {},
  isOwner = false,
  inventoryBackend = '';
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

// A blank stock field means untracked. Only a recorded zero means sold out.
const sold = (id) => records[id]?.stock !== '' && Number(records[id]?.stock) === 0;

// Show a starting price only when every available option has a known price.
function price(id) {
  const p = records[id];
  if (p.variants?.length && !sold(id)) {
    const prices = p.variants.filter((v) => v.stock !== '0').map((v) => v.price || p.price);
    if (!prices.length || prices.includes('')) return 'See options';
    return (
      (new Set(prices.map(Number)).size > 1 ? 'From ' : '') +
      'R ' +
      Math.min(...prices.map(Number)).toFixed(2)
    );
  }
  return sold(id)
    ? 'Out of stock'
    : p?.price
      ? 'R ' + Number(p.price).toFixed(2)
      : 'Price on request';
}

// The preview flag only selects the flow. The Worker checks the verified account
// and an empty owner slot for every request, including direct dashboard links.
function previewHeaders() {
  return new URLSearchParams(location.search).has('preview')
    ? { 'X-Store-Preview': '1' }
    : {};
}

// GitHub Pages serves a self-contained catalogue with no customer details,
// account sessions or live API calls. The Worker loads the connected shop.
const portfolioDemo =
  typeof location !== 'undefined' &&
  (location.hostname.endsWith('.github.io') ||
    location.pathname.includes('/Mahenyeni/public/'));
async function loadStore(admin = false) {
  const payload =
    portfolioDemo || location.protocol === 'file:'
      ? { items: [], owner: false }
      : await fetch('/api/catalogue', {
          cache: 'no-store',
          headers: admin ? { 'X-Store-Admin': '1', ...previewHeaders() } : {},
        }).then((r) => {
          if (r.status === 401 && admin) location.replace('/admin?expired');
          if (!r.ok) throw Error();
          return r.json();
        });
  if (portfolioDemo && !admin && !document.querySelector('.demo-note')) {
    const notice = document.createElement('div');
    notice.className = 'demo-note';
    notice.textContent =
      'Portfolio demo · Browse products and try the bag. Orders are disabled.';
    document.body.prepend(notice);
  }
  if (payload.degraded) {
    const notice = document.createElement('p');
    notice.textContent =
      'Showing a saved catalogue. Please check availability with the store.';
    notice.style.cssText = 'padding:12px;background:#fff2cd;text-align:center;';
    document.body.prepend(notice);
  }
  ordering = payload.ordering === true;
  revision = payload.settings?.revision ?? 0;
  config = { ...storeDefaults(payload.settings?.names), ...payload.settings?.config };
  departments.splice(0, departments.length, ...config.categories.map((c) => c.name));
  isOwner = payload.owner;
  inventoryBackend = payload.backend || '';

  // Overlay edits by ID so the original search terms and image numbers survive.
  records = Object.fromEntries(
    seed.map(([id, name, dept, type, keywords]) => [
      id,
      {
        id,
        name,
        dept,
        type,
        keywords,
        notes: '',
        stock: '',
        price: payload.authoritative ? '' : (previewPrices[id] ?? ''),
        hidden: !payload.authoritative && id === 38,
        revision: 0,
      },
    ]),
  );
  // Online, the starter catalogue supplies only keywords and image IDs for existing rows.
  if (payload.authoritative) {
    const live = new Set(payload.items.map((p) => p.id));
    for (const key of Object.keys(records)) if (!live.has(Number(key))) delete records[key];
  }
  for (const p of payload.items) records[p.id] = { ...records[p.id], ...p };
  if (!admin)
    for (const p of Object.values(records)) {
      if (config.categories[p.dept]?.hidden) p.hidden = true;
      if (!p.hidden) customerPrices(p);
    }
  const ids = [
    ...payload.items.filter((p) => p.id > 38).map((p) => p.id),
    ...seed.map((p) => p[0]),
  ];
  catalogue = ids
    .map((id) => records[id])
    .filter((p) => p && !p.hidden)
    .map((p) => [p.id, esc(p.name), p.dept, esc(p.type), [p.keywords, p.notes].join(' ')]);
}

// Uploaded photos take priority over the original numbered images.
function source(id) {
  return (
    records[id]?.image ||
    (id < 38 ? 'images/' + String(id).padStart(2, '0') + '.jpg?v=2' : '')
  );
}

// Short descriptions based on the original catalogue images.
const descriptions = {
  1: 'A retractable hair comb with a spray function and cushioned brush head.',
  2: 'A stainless steel urn with a front tap for serving hot water at gatherings.',
  3: 'A compact white power bank with a charge indicator and carry loop.',
  4: 'Wireless in-ear buds with a flip-top charging case and digital display.',
  5: 'A compact cylindrical speaker with a carry loop and illuminated top ring.',
  6: 'A portable black charger with a bright orange handle and charge display.',
  7: 'Crew socks in black and white. Ask about available sizes and pairs per pack.',
  8: 'A security camera with twin antennas and a rotating-style camera head. Confirm power and mounting requirements.',
  9: 'Padded headphones with an over-ear design and an adjustable headband.',
  10: 'A countertop vacuum sealer for packing food in compatible storage bags.',
  11: 'Hard-sided cooler boxes with carry handles. Ask which colours and capacities are available.',
  12: 'A pair of wireless clip-on microphones with windscreens and a receiver. Check phone compatibility before ordering.',
  13: 'Black-framed S3 Ultra smart glasses. Ask about supported devices and features.',
  14: 'Yara fragrance in a pink presentation box. Confirm the bottle size when enquiring.',
  15: 'Smart eyewear with black frames. Ask about lens and connectivity options.',
  16: 'A handheld torch with an orange storage case.',
  17: 'An individually packaged hyaluronic acid facial mask.',
  18: 'Wig styling and care products, including brushes, sprays and accessories. Ask which items are sold individually or as a set.',
  19: 'Black-framed eyewear with a matching storage case.',
  20: 'A countertop electric pressure cooker with a digital control panel and removable lid.',
  21: 'A boxed fragrance in a purple gradient bottle with a gold-tone cap.',
  22: 'A folding phone stand with a Bluetooth speaker base for hands-free listening.',
  23: 'A colourful card game for family game nights.',
  24: 'A portable air cooler with front vents and wheels for moving between rooms.',
  25: 'A compact handheld action camera with a built-in display.',
  26: 'A clear glass electric kettle with a black handle, hinged lid and matching base.',
  27: 'A children’s learning tablet shown in blue and pink. Ask about available colours and included apps.',
  28: 'Khamrah Qahwa fragrance in a faceted glass bottle with a matching presentation box.',
  29: 'Handled travel cups with lids and straws. Ask about available colours and capacities.',
  30: 'A car mount for holding a phone while travelling. Check compatibility with your device.',
  32: 'A freestanding fan with a protective grille and circular base.',
  33: 'A small blue handheld fan with a handle and carry loop.',
  34: 'A padded baby seat with an animal design. Confirm age and size suitability with the seller.',
  35: 'Kiss Beauty body scrub in a pink tub. Ask for the pack size and ingredient list.',
  36: 'Black kitchen utensils with wood-tone handles, including a whisk, spatulas and storage holder.',
  37: 'A neck and shoulder massager with integrated controls and a green fabric finish.',
  38: 'Everyday vests. Ask about available styles, sizes and colours.',
};
