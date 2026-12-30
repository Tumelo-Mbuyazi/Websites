'use strict';
const $ = (s) => document.querySelector(s),
  all = (s) => Array.from(document.querySelectorAll(s));
const useDark = $('#useDark'),
  useLight = $('#useLight');
function changePalette(mode, button) {
  const root = document.documentElement;
  function paint() {
    const focus = button.matches(':focus-visible');
    setPalette(mode);
    useDark.hidden = mode === 'dark';
    useLight.hidden = !useDark.hidden;
    if (focus) (useDark.hidden ? useLight : useDark).focus({ preventScroll: true });
  }
  if (!document.startViewTransition || motion.matches) {
    paint();
    return;
  }
  const r = button.getBoundingClientRect();
  const x = r.left + r.width / 2,
    y = r.top + r.height / 2;
  root.style.setProperty('--reveal-origin', x + 'px ' + y + 'px');
  root.style.setProperty(
    '--reveal-radius',
    Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))) + 'px',
  );
  root.classList.add('changing-theme');
  document.startViewTransition(paint).finished.finally(() => root.classList.remove('changing-theme'));
}
useDark.onclick = () => changePalette('dark', useDark);
useLight.onclick = () => changePalette('light', useLight);
const icons = {
  wa: '<path d="M4 17a10 10 0 1 1 3.4 3L2 22z"/><path fill="currentColor" stroke="none" d="M8.8 6.6c.6-.1.8.1 1 .6l1 2.3c.2.4 0 .6-.2.9l-.8.9c.6 1.4 1.8 2.4 3.3 3.1l.9-1.1c.2-.3.5-.3.9-.2l2.2 1c.5.2.6.6.4 1.3-.2.9-1.3 2-2.7 2-3.2 0-8.6-4.5-8.6-8 0-1 .8-2.9 2.6-2.8z"/>',
  arrow: '<path d="M3 12h18m-7-7 7 7-7 7"/>',
  tee: '<path d="M8 3c0 4 8 4 8 0l5 2 2 5-4 2-1-2v11H6V10l-1 2-4-2 2-5 5-2zM9 3h6M6 19h12"/>',
  hood: '<path d="M7 7c0-3 1.6-5 5-5s5 2 5 5l3 2 2 11-4 1-1-6v7H7v-7l-1 6-4-1L4 9zM7 7l5 2 5-2m-7 2v4m4-4v3M8 19l2-3h4l2 3M10 5l2-1 2 1"/>',
  cap: '<path d="M5 13c0-4 3-8 9-8s8 4 8 10v1c-3 1-5 1-10 0-5 4-9 4-11 2zM5 13l7 3M13 5c-3 2-1 7-2 10M14 5q7 4 4 11M14 5V4"/>',
  people:
    '<circle cx="12" cy="8" r="3.4"/><path d="M6 20v-2a6 6 0 1 1 12 0v2zM5 6a3 3 0 0 0 0 6m14-6a3 3 0 0 1 0 6m0 1a5 5 0 0 1 4 5h-2M5 13a5 5 0 0 0-4 5h2"/>',
  box: '<path d="m12 2 10 5v11l-10 5-10-5V7ZM2 7l10 5 10-5M12 12v11M7 4.5l10 5v4"/>',

  truck:
    '<path d="M2 17V5h12v12H8M2 17h2M14 10h5l3 4v3h-2M14 17h2"/><circle cx="6" cy="17.5" r="2"/><circle cx="18" cy="17.5" r="2"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  prev: '<path d="m15 5-7 7 7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  menu: '<path d="M2 6h20M2 12h20M2 18h20"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.8"/><path d="m16.5 16.5 5 5"/>',
  heart: '<path d="M12 21 3.7 13C-3.3 5.2 6.8-.8 12 6.7 17.2-.8 27.3 5.2 20.3 13Z"/>',
  bag: '<path d="M4 7h16l1 14H3zM8.5 9V6a3.5 3.5 0 017 0v3"/>',
  play: '<circle cx="12" cy="12" r="10"/><path d="M10 8.4v7.2l5.8-3.6z" fill="currentColor" stroke="none"/>',
  sliders:
    '<path d="M3 7h9m4 0h5M3 17h5m4 0h9"/><circle cx="14" cy="7" r="2.3"/><circle cx="10" cy="17" r="2.3"/>',
  ig: '<rect x="2.5" y="2.5" width="19" height="19" rx="5"/><circle cx="12" cy="12" r="4.4"/><circle cx="17.5" cy="6.7" r=".5"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  minus: '<path d="M4 12h16"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
};
function icon(k) {
  return '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true">' + icons[k] + '</svg>';
}
all('[data-i]').forEach((el) => (el.outerHTML = icon(el.dataset.i)));
const cleanText = (v) =>
  String(v)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const products = JSON.parse($('#catalogue').textContent).map(
  (p) =>
    p && {
      ...p,
      name: cleanText(p.name),
      color: cleanText(p.color),
      description: cleanText(p.description),
    },
);
const catalogue = products.filter(Boolean);
const cash = (n) => 'R' + (n / 100).toFixed(2);
const link = () => 'https://www.instagram.com/canvas_za/';
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const panel = $('#panel'),
  menu = $('#shopMenu'),
  shopNav = $('.shopNav');
const read = (k) => {
  try {
    let data = JSON.parse(localStorage.getItem('canvas.za.portfolio.' + k));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};
const readSaved = () => read('saved').filter((i) => Number.isInteger(i) && products[i]);
const readBag = () =>
  read('bag').filter(
    (v) =>
      v &&
      Number.isInteger(v.id) &&
      products[v.id]?.state === 'Available' &&
      products[v.id].sizes.includes(v.size) &&
      !products[v.id].unavailable.includes(v.size) &&
      Number.isInteger(v.qty) &&
      v.qty > 0 &&
      v.qty <= 99 &&
      /^(XS|S|M|L|XL|XXL|One size|Ask Canvas)$/.test(v.size),
  );
let saved = readSaved(),
  bag = readBag();
let category = 'All',
  sort = 0,
  mode = '',
  active = 0,
  delivery = 'PAXI by address',
  slide = 0,
  look = 0,
  selSize = '',
  photo = 0,
  closer,
  toastTime;
const sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Ask Canvas'];
const sortOptions = ['Featured', 'Price, low to high', 'Price, high to low', 'Name, A to Z'];
const toast = (s) => {
  clearTimeout(toastTime);
  $('#toast').textContent = s;
  $('#toast').classList.add('show');
  toastTime = setTimeout(() => $('#toast').classList.remove('show'), 1800);
};
function sync(write = true) {
  if (write)
    try {
      localStorage.setItem('canvas.za.portfolio.bag', JSON.stringify(bag));
      localStorage.setItem('canvas.za.portfolio.saved', JSON.stringify(saved));
    } catch {}
  $('#count').textContent = bag.reduce((n, v) => n + v.qty, 0);
  $('.fave span').hidden = !saved.length;
  all('[data-save]').forEach((b) => {
    const selected = saved.includes(+b.dataset.save);
    b.setAttribute('aria-pressed', selected);
    b.setAttribute('aria-label', (selected ? 'Unsave ' : 'Save ') + label(products[b.dataset.save]));
  });
}
const label = (p) => p.name + ' in ' + p.color;
function studio(p) {
  if (p.image) return '<img class="customPhoto" src="' + p.image + '" alt="' + label(p) + '">';
  // Two 2×2 transparent product sheets. Keep the same order in every shopping view.
  const cell = [0, 4, 2, 3, 5, 6, 1, 7][p.id];
  return (
    '<span class="studio ' +
    (cell > 3 ? 'second ' : '') +
    ([0, 6].includes(p.id) ? 'dark-garment' : '') +
    '" style="--x:' +
    (cell % 2 ? 100 : 0) +
    '%;--y:' +
    (cell % 4 > 1 ? 100 : 0) +
    '%" role="img" aria-label="' +
    label(p) +
    '"></span>'
  );
}
function dot(p) {
  return '<span class="dot" style="--colour:' + p.hex + '"></span>';
}
function shop() {
  const list = catalogue.filter((p) => category === 'All' || p.group === category);
  list.sort(
    [
      (a, b) => ([1, 5, 0, 3, 4, 6, 2, 7][a.id] ?? -a.id) - ([1, 5, 0, 3, 4, 6, 2, 7][b.id] ?? -b.id),
      (a, b) => a.price - b.price,
      (a, b) => b.price - a.price,
      (a, b) => a.name.localeCompare(b.name),
    ][sort],
  );
  $('#products').innerHTML = list
    .map(
      (p, i) => `<article class="card" style="--delay:${i * 0.034}s">
 <button class="cardBtn" data-product="${p.id}" aria-label="View ${label(p)}, ${cash(p.price)}"><span class="tile">${studio(p)}${p.photo && !p.image ? `<img class="real" loading="lazy" src="assets/${p.photo}.webp" alt="">` : ''}${p.state === 'Sold out' ? `<span class="badge">Sold out</span>` : p.id < 2 && !p.image ? '<span class="badge">Varsity</span>' : ''}</span>
 <span class="cardInfo"><span>${p.name}</span><span class="price">${cash(p.price)}</span></span>
 <span class="colour">${dot(p)}${p.color}</span></button>
 <button class="fav" data-save="${p.id}">${icon('heart')}</button><button class="quick" aria-label="Choose options for ${label(p)}" data-product="${p.id}">${icon('plus')}</button></article>`,
    )
    .join('');
  if (!list.length)
    $('#products').innerHTML = '<p class="noStock">No pieces in this category right now.</p>';
  all('.filters [data-filter]').forEach((b) =>
    b.setAttribute('aria-pressed', b.dataset.filter === category),
  );
  $('.sort').setAttribute('aria-label', 'Sort by ' + sortOptions[sort]);
  sync(false);
}
function filter(value, scroll = true) {
  category = value;
  shop();
  if (scroll) $('#shop').scrollIntoView();
}
function dropdown(open) {
  menu.hidden = !open;
  shopNav.setAttribute('aria-expanded', open);
}
function openPanel(view, html, title = '', refresh = false) {
  const oldScroll = panel.scrollTop,
    oldFocus = panel.contains(document.activeElement) ? document.activeElement : null;
  clearTimeout(closer);
  dropdown(false);
  mode = view;
  panel.className = view;
  panel.innerHTML = title
    ? `<div class="panelHead"><h2 id="panelTitle">${title}</h2><button class="icon" data-close aria-label="Close">${icon('close')}</button></div><div class="panelBody">${html}</div>`
    : `<button aria-label="Close" data-close class="icon closeFloat">${icon('close')}</button>${html}`;
  if (!panel.open) panel.showModal();
  if (!refresh && view !== 'search') panel.querySelector('[data-close]').focus({ preventScroll: true });
  if (refresh && oldFocus) {
    const a = Array.from(oldFocus.attributes).find((t) => t.name.startsWith('data-'));
    if (a)
      panel
        .querySelector('[' + a.name + '="' + CSS.escape(a.value) + '"]')
        ?.focus({ preventScroll: true });
  }
  panel.scrollTop = refresh ? oldScroll : 0;
}
function closePanel(now = false) {
  if (!panel.open) return;
  panel.querySelector('video')?.pause();
  clearTimeout(closer);
  const end = () => {
    panel.close();
    mode = '';
    panel.className = '';
    panel.replaceChildren();
  };
  if (now || motion.matches) end();
  else {
    panel.classList.add('leaving');
    closer = setTimeout(end, 245);
  }
}
function product(id, change = false) {
  const p = products[id];
  active = id;
  photo = 0;
  const allowed = p.sizes.filter((s) => !p.unavailable.includes(s));
  if (!change || !allowed.includes(selSize)) selSize = allowed.length === 1 ? allowed[0] : '';
  const variants = catalogue.filter((v) => v.name === p.name);
  openPanel(
    'product',
    `<div class="split"><div class="mediaBox">
 <button class="frame" aria-label="Zoom image" aria-pressed="false">${studio(p)}</button>
 <div class="photos">${(p.photo ? [p.image ? 'Cover' : 'Studio', 'Original', 'In context'] : []).map((s, i) => `<button data-photo="${i}" aria-pressed="${i === 0}">${s}</button>`).join('')}</div></div>
 <div class="productInfo"><h2 id="panelTitle">${p.name}</h2><b class="amount">${cash(p.price)}</b>
 <p class="description">${p.description}</p>
 <div class="field"><h3>Colour</h3><div class="row wrap">${variants.map((v) => `<button class="choice" data-variant="${v.id}" aria-pressed="${id === v.id}">${dot(v)}${v.color}</button>`).join('')}</div></div>
 <div class="field"><div class="between"><h3>Requested size</h3></div>
 <div class="row wrap">${p.sizes
   .filter((s) => s !== 'Ask Canvas' || allowed.includes(s))
   .map(
     (s) =>
       `<button class="choice" data-size="${s}" ${allowed.includes(s) ? '' : 'disabled title="Sold out"'} aria-pressed="${selSize === s}">${s}</button>`,
   )
   .join('')}</div>
 <p class="error" role="alert" hidden>Please choose an available size.</p></div>
 <div class="row addRow"><button class="btn primary full" data-add ${p.state === 'Available' ? '' : 'disabled'}>${p.state === 'Available' ? 'Add to bag' : 'Sold out'}</button><button class="saveItem" data-save="${id}">${icon('heart')}</button></div>
 <p class="note">Portfolio preview. Prices and sizes are illustrative. ${!p.image ? 'The studio image is an AI preview. See Original for the actual piece.' : ''}</p>${p.post ? `<a class="under inline" href="${p.post}" target="_blank" rel="noopener">${icon('ig')} View on Instagram</a>` : ''}
 </div></div>`,
    '',
    change,
  );
  sync(false);
}
function setPhoto(n) {
  if (!products[active].photo) return;
  photo = (n + 3) % 3;
  const p = products[active],
    el = $('.frame');
  el.classList.remove('zoom');
  el.setAttribute('aria-pressed', 'false');
  el.innerHTML = !photo
    ? studio(p)
    : `<img src="assets/${photo === 1 ? p.photo : p.extra}.webp" alt="${label(p)}, ${photo === 1 ? 'original photo' : 'in context'}">`;
  all('[data-photo]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.photo === photo));
}
function add() {
  if (products[active].state !== 'Available') return;
  if (!selSize) {
    $('.error').hidden = false;
    $('[data-size]:not(:disabled)')?.focus();
    return;
  }
  let entry = bag.find((v) => v.id === active && v.size === selSize);
  if (entry) {
    if (entry.qty < 99) entry.qty++;
  } else bag.push({ id: active, size: selSize, qty: 1 });
  sync();
  showBag();
}
function empty(k, h, t) {
  return `<div class="empty">${icon(k)}<h3>${h}</h3><p>${t}</p><button class="btn" data-filter="All">Shop collection</button></div>`;
}
function item(p, opt = '', side = '') {
  return `<div class="entry"><button class="thumb" data-product="${p.id}" aria-label="View ${label(p)}">${studio(p)}</button>
 <div class="grow"><button class="itemName" data-product="${p.id}">${p.name}</button><div class="meta">${p.color}${opt}</div></div>${side}</div>`;
}
const paxiFee = Number($('#catalogue').dataset.fee);
function totals(subtotal, fee = paxiFee) {
  return `<div class="quote"><div>Items <span>${cash(subtotal)}</span></div><div>PAXI delivery <span>${cash(fee)}</span></div><div>Total incl. delivery <strong>${cash(subtotal + fee)}</strong></div></div>`;
}
function showBag(refresh = false) {
  const subtotal = bag.reduce((n, v) => n + v.qty * products[v.id].price, 0);
  const list = bag
    .map(({ id, qty, size }, i) =>
      item(
        products[id],
        ` · ${size}<br><span class="qty"><button aria-label="Decrease quantity" data-dec="${i}" ${qty <= 1 ? 'disabled' : ''}>${icon('minus')}</button><b>${qty}</b><button aria-label="Increase quantity" data-inc="${i}" ${qty >= 99 ? 'disabled' : ''}>${icon('plus')}</button></span>`,
        `<div style="text-align:right"><b>${cash(qty * products[id].price)}</b><br><button class="remove" data-remove="${i}">Remove</button></div>`,
      ),
    )
    .join('');
  openPanel(
    'bagPanel',
    !bag.length
      ? empty('bag', 'Your bag is empty', 'Pick a tee, hoodie or cap to get started.')
      : list +
          `<div class="bagFoot">
 <h3>Nationwide delivery</h3>${totals(subtotal)}
 <p class="note">Store concept · Includes a sample PAXI fee. No real orders or payments.</p>
 <button class="btn primary full" id="deliveryStep">Preview order ${icon('arrow')}</button>
 <button class="subtle" data-close>Continue shopping</button></div>`,
    'Shopping bag (' + $('#count').textContent + ')',
    refresh,
  );
}
function wishlist(refresh = false) {
  openPanel(
    'saved',
    saved.length
      ? saved
          .map((id) =>
            item(
              products[id],
              '<br>' + cash(products[id].price),
              `<button class="icon" aria-label="Remove ${label(products[id])} from wishlist" data-save="${id}">${icon('close')}</button>`,
            ),
          )
          .join('')
      : empty('heart', 'Nothing saved yet', 'Tap the heart on a piece to keep it here.'),
    'Wishlist',
    refresh,
  );
}
function search() {
  openPanel(
    'searchPanel',
    `<div class="find">${icon('search')}<input id="query" type="search" placeholder="Try black, tee or pinstripe" aria-label="Search collection" autocomplete="off"></div><div id="results"></div>`,
    'Search',
  );
  const q = $('#query');
  function lookup() {
    const words = q.value
      .toLowerCase()
      .replace(/t[ -]?shirt/g, 'tee')
      .trim()
      .split(/\s+/)
      .map((s) => s.replace(/(tee|hoodie|cap)s$/, '$1'));
    const list = catalogue.filter((p) =>
      words.every((w) => (label(p) + ' ' + p.group + ' ' + p.description).toLowerCase().includes(w)),
    );
    $('#results').innerHTML =
      '<h3 aria-live="polite">' +
      (q.value ? list.length + ' result' + (list.length === 1 ? '' : 's') : 'Collection') +
      '</h3>' +
      (list.length
        ? list
            .map((p) =>
              item(
                p,
                '<br>' + cash(p.price),
                `<button class="icon" aria-label="View options for ${label(p)}" data-product="${p.id}">${icon('plus')}</button>`,
              ),
            )
            .join('')
        : '<p class="note">Try another style or colour.</p>');
  }
  q.addEventListener('input', lookup);
  lookup();
  q.focus();
}
const looks = JSON.parse($('#gallery').textContent);
const wall = $('#looks'),
  more = $('#moreLooks'),
  filters = $('.wallFilters');
let visibleLooks = looks,
  expanded = false;
function renderPhotos() {
  const shown = expanded ? visibleLooks : visibleLooks.slice(0, 8);
  wall.innerHTML = shown
    .map(
      (v, i) =>
        `<button class="look" data-look="${i}" aria-label="View look by @${cleanText(v.handle)}"><img loading="lazy" decoding="async" src="${cleanText(v.image)}" alt="${cleanText(v.caption)}"><span class="lookCaption"><span>@${cleanText(v.handle)}</span>${icon('plus')}</span></button>`,
    )
    .join('');
  $('#wallCount').textContent =
    visibleLooks.length + ' ' + (visibleLooks.length === 1 ? 'look' : 'looks');
  more.hidden = visibleLooks.length <= 8;
  more.innerHTML = expanded
    ? 'Show fewer ' + icon('minus')
    : 'View all ' + visibleLooks.length + ' looks ' + icon('plus');
}
for (const category of ['All looks', ...new Set(looks.map((v) => v.category))]) {
  const item = document.createElement('button');
  item.textContent = category;
  item.setAttribute('aria-pressed', String(category === 'All looks'));
  item.onclick = () => {
    for (const el of filters.children) el.setAttribute('aria-pressed', String(el === item));
    visibleLooks = category === 'All looks' ? looks : looks.filter((v) => v.category === category);
    expanded = false;
    renderPhotos();
  };
  filters.append(item);
}
more.onclick = () => {
  expanded = !expanded;
  renderPhotos();
  if (!expanded) $('#lookbook').scrollIntoView();
  else wall.children[8]?.focus({ preventScroll: true });
};
if (!looks.length) $('#lookbook').hidden = true;
renderPhotos();
function lookbook(i) {
  if (!visibleLooks.length) return;
  look = (i + visibleLooks.length) % visibleLooks.length;
  const v = visibleLooks[look],
    p = v.product === null ? null : products[v.product];
  const headline = '@' + cleanText(v.handle);
  const source = cleanText(v.post || 'https://www.instagram.com/' + v.handle + '/');
  const action = p
    ? `<button class="btn light" data-product="${p.id}">Shop similar · ${cash(p.price)} ${icon('arrow')}</button>`
    : `<a class="btn light" href="${link('Hi Canvas! Is this look available? ' + v.post)}" rel="noopener" target="_blank">Ask about this look ${icon('wa')}</a>`;
  openPanel(
    'lookModal',
    `<div class="editorial"><img src="${cleanText(v.image)}" alt="${cleanText(v.caption)}"><div>
 <div class="fitPos">COLLECTORS &nbsp; / &nbsp; ${look + 1} OF ${visibleLooks.length}</div><h2 id="panelTitle">${headline}</h2><p>${cleanText(v.caption)}</p>
 <a class="inline igSource" href="${source}" target="_blank" rel="noopener noreferrer">${icon('ig')}${v.post ? 'Original post' : 'Instagram profile'} ${icon('arrow')}</a>
 ${action}
 <div class="controls"><button class="round" data-look="${look - 1}" aria-label="Previous look">${icon('prev')}</button><button class="round" data-look="${look + 1}" aria-label="Next look">${icon('next')}</button></div></div></div>`,
  );
}
function sortPanel() {
  openPanel(
    'sortPanel',
    '<div class="sortList">' +
      sortOptions
        .map(
          (s, i) =>
            `<button data-sort="${i}" aria-pressed="${sort === i}">${s}${sort === i ? icon('check') : ''}</button>`,
        )
        .join('') +
      '</div>',
    'Sort by',
  );
}
function mobileMenu() {
  openPanel(
    'menuPanel',
    '<div class="menuList"><button data-filter="All">Shop all</button><button data-filter="Tees">Tees</button><button data-filter="Hoodies">Hoodies</button><button data-filter="Caps">Caps</button><a href="#lookbook">Collectors</a><a href="#about">Our story</a><button data-film>Watch film</button><a href="#delivery">Orders &amp; delivery</a></div>',
    'Menu',
  );
}
const scenes = all('.scenes img'),
  messages = all('#copy > div'),
  steps = all('.steps button');
const cycle = 5000,
  dissolveMs = 2500;
let timer,
  request = 0,
  requested = 0;
const layers = [...scenes, ...messages];
// Start loading every photo up front. Until it decodes, leave the visible slide intact.
const ready = scenes.map(async (photo) => {
  try {
    if (photo.decode) await photo.decode();
    else if (!photo.complete)
      await new Promise((resolve) => {
        photo.addEventListener('load', resolve, { once: true });
        photo.addEventListener('error', resolve, { once: true });
      });
  } catch {}
  return photo.naturalWidth > 0;
});
function scheduleCampaign() {
  clearTimeout(timer);
  timer = setTimeout(() => campaign(slide + 1, true), cycle);
}
function dissolve(index) {
  // Capture all six weights before cancelling anything. A tap halfway through
  // a dissolve therefore starts from the exact image currently on screen.
  const weights = layers.map((layer) => Number(getComputedStyle(layer).opacity));
  const pictures = scenes.length;
  const duration = motion.matches ? 180 : dissolveMs;
  layers.forEach((layer, i) => {
    layer.getAnimations().forEach((fx) => fx.cancel());
    const active = i % pictures === index,
      target = active ? 1 : 0;
    layer.classList.toggle('current', active);
    layer.setAttribute('aria-hidden', String(!active));
    if (weights[i] === target) return;
    // Keep the full photo dissolve. Overlap just the dim ends of the two
    // caption fades so separate headlines never read as one on small screens.
    const from = weights[i];
    const frames =
      i < pictures
        ? [{ opacity: from }, { opacity: target }]
        : active
          ? [
              { opacity: from },
              { opacity: from, offset: 0.46, easing: 'ease-in-out' },
              { opacity: 1, offset: 0.78 },
              { opacity: 1 },
            ]
          : [
              { opacity: from },
              { opacity: from, offset: 0.22, easing: 'ease-in-out' },
              { opacity: 0, offset: 0.54 },
              { opacity: 0 },
            ];
    layer.animate(frames, { duration, easing: i < pictures ? 'cubic-bezier(.42,0,.58,1)' : 'linear' });
  });
  steps.forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
}
async function campaign(index, automatic = false) {
  clearTimeout(timer);
  const id = ++request;
  requested = (index + scenes.length) % scenes.length;
  for (let count = 0; count < scenes.length; count++) {
    if (requested === slide) break;
    const available = await ready[requested];
    if (id !== request) return;
    if (available) {
      slide = requested;
      dissolve(slide);
      break;
    }
    if (!automatic) break;
    requested = (requested + 1) % scenes.length;
  }
  requested = slide;
  scheduleCampaign();
}
steps.forEach((b, i) => b.addEventListener('click', () => campaign(i)));
scheduleCampaign();
function playFilm() {
  openPanel(
    'film',
    '<h2 class="sr" id="panelTitle">CANVAS ZA studio film</h2><video controls autoplay muted playsinline aria-label="Canvas ZA collection film silent cut" src="assets/campaign.mp4"></video>',
  );
}
function swipe(el, action) {
  let x, y;
  el.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 1) {
        x = e.touches[0].clientX;
        y = e.touches[0].clientY;
      } else x = null;
    },
    { passive: true },
  );
  el.addEventListener(
    'touchend',
    (e) => {
      if (x == null) return;
      const dx = x - e.changedTouches[0].clientX,
        dy = y - e.changedTouches[0].clientY;
      x = null;
      if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.4) action(Math.sign(dx));
    },
    { passive: true },
  );
}
swipe($('#hero'), (delta) => campaign(slide + delta));
swipe(panel, (d) => {
  if (mode === 'lookModal') lookbook(look + d);
  if (mode === 'product') setPhoto(photo + d);
});
shopNav.onclick = () => dropdown(menu.hidden);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') dropdown(false);
  if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
  let d = e.key === 'ArrowRight' ? 1 : -1;
  if (mode === 'lookModal') lookbook(look + d);
  else if (mode === 'product') setPhoto(photo + d);
  else if (!mode && e.target.closest('#hero')) {
    e.preventDefault();
    campaign(slide + d);
    if (steps.includes(e.target)) steps[requested].focus({ preventScroll: true });
  }
});
document.addEventListener('focusin', (e) => {
  if (!e.target.closest('#shopMenu,.shopNav')) dropdown(false);
});
panel.oncancel = (e) => {
  e.preventDefault();
  closePanel();
};
panel.onchange = (e) => {
  if (e.target.name === 'delivery') {
    delivery = e.target.value;
    showBag(true);
  }
};
function deliveryDetails() {
  const subtotal = bag.reduce((sum, v) => sum + v.qty * products[v.id].price, 0);
  openPanel(
    'receipt',
    '<div class="bill"><p class="billTag">Portfolio demo</p><h3>Sample order</h3><p class="note">No personal details or payments are collected.</p>' +
      bag
        .map(
          (v) =>
            '<div class="billRow"><div>' +
            v.qty +
            ' × ' +
            products[v.id].name +
            '<small>' +
            products[v.id].color +
            ' · ' +
            v.size +
            '</small></div><b>' +
            cash(v.qty * products[v.id].price) +
            '</b></div>',
        )
        .join('') +
      totals(subtotal) +
      '<p class="note">The full store uses a South African address or PAXI pickup point. The owner confirms stock before issuing the final invoice.</p><button class="btn primary full" data-open="bag">Return to bag</button><button class="subtle" data-close>Continue shopping</button></div>',
    'Order preview',
  );
}
document.addEventListener('click', (e) => {
  const target = e.target,
    el = target.closest('button,a');
  if (!target.closest('.shopNav,#shopMenu')) dropdown(false);
  if (target === panel) {
    const r = panel.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      closePanel();
    return;
  }
  if (!el) return;
  const d = el.dataset;
  if (el.matches('a[href^="#"]')) {
    closePanel(true);
    if (el.getAttribute('href') === '#shop') filter('All', false);
  }
  if ('close' in d) closePanel();
  if (d.open)
    ({ bag: () => showBag(), saved: () => wishlist(), sort: sortPanel, menu: mobileMenu, search })[
      d.open
    ]();
  if (d.filter) {
    dropdown(false);
    closePanel(true);
    filter(d.filter, !el.closest('.filters'));
  }
  if ('film' in d) playFilm();
  if (el.id === 'deliveryStep') deliveryDetails();
  if (d.sort) {
    sort = +d.sort;
    shop();
    closePanel();
  }
  if (d.look) lookbook(+d.look);
  if (d.product) product(+d.product);
  if (d.photo) setPhoto(+d.photo);
  if (d.variant) product(+d.variant, true);
  if (el.matches('.frame')) el.setAttribute('aria-pressed', el.classList.toggle('zoom'));
  if (d.save) {
    const id = +d.save,
      remove = saved.includes(id);
    saved = remove ? saved.filter((x) => x !== id) : [...saved, id];
    sync();
    if (mode === 'saved') wishlist(true);
    else if (!mode) toast(remove ? 'Removed from wishlist' : 'Saved to wishlist');
  }
  if (d.size) {
    selSize = d.size;
    $('.error').hidden = true;
    all('[data-size]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.size === selSize));
  }
  if ('add' in d) add();
  if (d.inc || d.dec || d.remove) {
    if (d.remove) bag.splice(+d.remove, 1);
    else bag[d.inc || d.dec].qty += d.inc ? 1 : -1;
    sync();
    showBag(true);
  }
});
shop();
if ('IntersectionObserver' in window && !motion.matches) {
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.remove('hidden');
          observer.unobserve(entry.target);
        }
      }),
    { rootMargin: '60px' },
  );
  all('.reveal').forEach((el) => {
    el.classList.add('hidden');
    observer.observe(el);
  });
}
window.addEventListener('storage', (e) => {
  if (e.key?.startsWith('canvas.za.portfolio.')) {
    bag = readBag();
    saved = readSaved();
    sync(false);
    if (!panel.classList.contains('leaving')) {
      if (mode === 'bagPanel') showBag(true);
      if (mode === 'saved') wishlist(true);
    }
  }
});
