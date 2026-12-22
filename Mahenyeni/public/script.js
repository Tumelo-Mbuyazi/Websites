// Shared icons and controls used across the storefront.
const paths = {
  bag: 'M4 7h16l1 14H3L4 7ZM8 9V6a4 4 0 0 1 8 0v3',
  heart: 'M12 21 3 12C-3 4 7 0 12 6 17 0 27 4 21 12Z',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
  menu: 'M3 5h18M3 12h18M3 19h18',
  All: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  Audio: 'M3 16v-4a9 9 0 1 1 18 0v4M3 14h4v7H5q-2 0-2-2zM21 14h-4v7h2q2 0 2-2z',
  Wearables:
    'M8 5l1-4h6l1 4M8 19l1 4h6l1-4M8 5h8q3 0 3 3v8q0 3-3 3H8q-3 0-3-3V8q0-3 3-3ZM12 9v3l2 1',
  Phones: 'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2ZM11 18h2',
  Tablets: 'M3 3h18v18H3zM11 18h2',
  Power: 'M14 2 4 14h7l-1 8 10-12h-7z',
  plus: 'M5 12h14M12 5v14',
  close: 'M6 6l12 12M18 6 6 18',
};

const icon = (k) =>
  `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
     <path d="${paths[k]}"/>
   </svg>`;
const actions = (k, label, fn, cls = '') =>
  `<button class="${cls}" aria-label="${label}" onclick="${fn}">${icon(k)}</button>`;

// Reuse a single dialog so switching from the bag to an enquiry keeps focus inside it.
function show(title, body) {
  modal.innerHTML =
    '<div class="between"><h2>' +
    title +
    '</h2>' +
    actions('close', 'Close', 'modal.close()', 'round') +
    '</div>' +
    body;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}

modal.onclick = (e) => {
  const b = modal.getBoundingClientRect();
  if (
    e.target === modal &&
    (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
  )
    modal.close();
};

function photo(id) {
  if (!source(id))
    return `<div class="photo missing">
      <svg viewBox="0 0 60 60" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M17 5h7q6 20 12 0h7q-1 18 7 20v29H10V25q8-2 7-20Z"/>
      </svg>
      Photo coming soon
    </div>`;
  return `<div class="photo"><img loading="lazy" src="${source(id)}" alt=""></div>`;
}

async function copyList(button) {
  const msg = modal.querySelector('textarea');
  msg.select();
  try {
    await navigator.clipboard.writeText(msg.value);
    button.textContent = 'Message copied';
  } catch {
    button.textContent = document.execCommand('copy')
      ? 'Message copied'
      : 'Select and copy the text above';
  }
}

// Page parameters, links and pricing helpers.
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const all = () => catalogue.map(([id]) => records[id]);
const visible = (id) => records[id] && !records[id].hidden;
const href = (id) => 'product.html?id=' + id;
const money = (n) => 'R ' + Number(n).toFixed(2);
const opts = (p) =>
  p.variants?.length ? p.variants : [{ label: '', price: p.price, stock: p.stock }];
const option = (line) => opts(records[line.id]).find((v) => v.label === line.label);
const cost = (line) => option(line).price || records[line.id].price;

// Keep the bag, recent items and favourites in this browser between visits.
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

let likes = read('mah.likes', []),
  recent = read('mah.recent', []),
  lines = read('mah.lines', null);
if (!lines)
  lines = Object.entries(read('mah.bag', {})).map(([id, qty]) => ({
    id: Number(id),
    qty,
    label: '',
  }));
function update() {
  try {
    for (const [k, v] of Object.entries({ likes, recent, lines }))
      localStorage.setItem('mah.' + k, JSON.stringify(v));
  } catch {}
  $('tools').innerHTML =
    (ordering
      ? '<button class="help" onclick="myOrders()">My orders</button>'
      : '<button class="help" onclick="help()">How to order</button>') +
    actions('heart', 'Favourites', 'favourites()') +
    `<button aria-label="Shopping bag" onclick="bag()">
      ${icon('bag')}
      <span class="badge">${lines.reduce((n, line) => n + line.qty, 0)}</span>
    </button>`;
  document.querySelectorAll('[data-like]').forEach((b) => {
    const saved = likes.includes(+b.dataset.like);
    b.classList.toggle('liked', saved);
    b.setAttribute('aria-pressed', saved);
    b.setAttribute('aria-label', saved ? 'Remove favourite' : 'Save favourite');
  });
}

function like(id) {
  likes = likes.includes(id) ? likes.filter((i) => i !== id) : [...likes, id];
  update();
  if (modal.open) favourites();
}

function heart(id, cls = 'heart') {
  return `<button class="${cls}" data-like="${id}" onclick="like(${id})">${icon('heart')}</button>`;
}

// Cards link to product details. Quick add is only available for products in stock.
function cards(list) {
  const rows = list.map(({ id, name, type, collection }) => {
    const badge = records[id].offer
      ? `<span class="tag sale-tag">${records[id].offer.percent}% off</span>`
      : collection
        ? `<span class="tag">${esc(collection)}</span>`
        : '';
    const choose = sold(id)
      ? ''
      : actions('plus', 'Choose ' + esc(name), 'quick(' + id + ')', 'round');

    return `
      <article class="card">
        <a class="pic" href="${href(id)}" aria-label="View ${esc(name)}">${photo(id)}</a>
        ${badge}
        ${heart(id)}
        <div class="between info">
          <div>
            <small>${esc(type)}</small>
            <a class="name" href="${href(id)}">${esc(name)}</a>
            <p class="price">${price(id)} ${records[id].offer && !records[id].variants?.length && !sold(id) ? `<del>${money(records[id].original)}</del>` : ''}</p>
          </div>
          ${choose}
        </div>
      </article>`;
  });
  return `<div class="grid">${rows.join('')}</div>`;
}

// Each promotion supplies an image, two headline lines, button text, link and background.
let slides = [];
let slideInterval = 5000;

function loadPromotions() {
  slideInterval = config.interval * 1000;
  slides = config.banners
    .filter((b) => b.active)
    .map((b) => [
      esc(b.image),
      esc(b.title),
      esc(b.accent),
      esc(b.button),
      'index.html?dept=' + b.dept,
      b.colour,
    ]);
}

let slideNo = 0,
  timer = null,
  transitioning = false,
  queuedSlide = null;

// Queue the latest request while the next image decodes and fades in.
async function slide(i) {
  if (transitioning) {
    queuedSlide = i;
    return;
  }
  if (i === slideNo) return;
  transitioning = true;
  const panels = $('copy').children;
  const old = panels[slideNo],
    next = panels[i];
  const art = next.querySelector('.promoArt');
  const image = art.querySelector('img');
  try {
    await image.decode();
  } catch {
    if (!image.naturalWidth) {
      transitioning = false;
      queuedSlide = null;
      return;
    }
  }
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 650 : 1500;
  // Leave the old artwork fully opaque until the incoming image covers it.
  old.classList.replace('current', 'outgoing');
  old.inert = true;
  next.classList.add('current');
  next.inert = false;
  slideNo = i;
  document
    .querySelectorAll('.dots button[data-n]')
    .forEach((b) => b.setAttribute('aria-pressed', +b.dataset.n === i));
  const fade = art.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration,
    easing: 'ease-in-out',
  });
  old.querySelector('.promoText').animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: duration * 0.45,
    easing: 'ease-out',
  });
  next.querySelector('.promoText').animate([{ opacity: 0 }, { opacity: 1 }], {
    delay: duration * 0.45,
    duration: duration * 0.55,
    fill: 'backwards',
    easing: 'ease-in-out',
  });
  await fade.finished.catch(() => {});
  old.classList.remove('outgoing');
  transitioning = false;
  const pending = queuedSlide;
  queuedSlide = null;
  if (pending !== null && pending !== slideNo) slide(pending);
}

// Pause automatic changes while the shopper is interacting with the banner or a dialog.
function schedule() {
  clearInterval(timer);
  timer = setInterval(() => {
    if (!document.hidden && !modal.open && !$('copy').contains(document.activeElement)) {
      slide((slideNo + 1) % slides.length);
    }
  }, slideInterval);
}

function pickSlide(i) {
  slide(i);
  if (timer !== null) schedule();
}

function rotate() {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  } else schedule();
  $('pause').textContent = timer !== null ? 'Ⅱ' : '▶';
  $('pause').setAttribute(
    'aria-label',
    timer !== null ? 'Pause slideshow' : 'Play slideshow',
  );
}

function bannerPanels() {
  return slides
    .map(
      ([file, line, accent, cta, url, bg], i) => `
  <div class="promotion ${i === 0 ? 'current' : ''}" ${i === 0 ? '' : 'inert'} style="--tone:${bg}">
   <div class="promoArt"><img alt="" src="${file}" loading="eager" fetchpriority="${i === 0 ? 'high' : 'auto'}"></div>
   <div class="promoText"><h1>${line}<br><span>${accent}</span></h1>
    <a class="primary" href="${url}">${icon('bag')}${cta}</a></div>
  </div>`,
    )
    .join('');
}

// Prefer a recognisable photo for each category, then fall back to a visible item.
function categoryLinks(products) {
  const preferred = [29, 7, 14, 4, 34, 18];
  return departments
    .map((name, index) => {
      if (config.categories[index].hidden) return '';
      const group = products.filter((p) => p.dept === index && source(p.id));
      const choice = group.find((p) => p.id === preferred[index]) || group[0];
      const thumbnail = choice ? photo(choice.id) : icon('bag');
      return `<a href="index.html?dept=${index}">${thumbnail}${esc(name)}</a>`;
    })
    .join('');
}

function homePage() {
  const products = all();
  let picks = products.filter((p) => p.collection === 'Featured');
  if (!picks.length) picks = products.slice(0, 8);

  const controls = slides
    .map(
      (slide, index) => `
    <button
      aria-label="${slide[3]}"
      data-n="${index}"
      aria-pressed="${index === 0}"
      onclick="pickSlide(${index})"
    ></button>`,
    )
    .join('');

  // Omit empty collections instead of displaying headings with no items.
  const collections = ['New arrivals', 'Best sellers', 'Special offers']
    .map((name) => {
      const group = products.filter(
        (p) => p.collection === name || (name === 'Special offers' && p.offer),
      );
      return group.length ? `<h2>${name}</h2>${cards(group)}` : '';
    })
    .join('');

  $('content').innerHTML = `
    <section class="hero" id="banner">
      <div id="copy">${bannerPanels()}</div>
      <div class="dots">
        ${controls}
        <button id="pause" aria-label="Play slideshow" onclick="rotate()">▶</button>
      </div>
    </section>

    <section id="department">
      <div class="between">
        <h2>Shop by category</h2>
        <a href="index.html?dept=-1" class="link">View all</a>
      </div>
      <div class="categories">${categoryLinks(products)}</div>
    </section>

    <h2>Featured products</h2>
    ${cards(picks)}
    ${collections}
    ${recentBlock()}
    <a class="primary more" href="index.html?dept=-1">Explore all products</a>`;
  if (slides.length > 1) rotate();
  else document.querySelector('.dots').remove();
}

function recentBlock(except) {
  const group = recent
    .filter((id) => id !== except)
    .slice(0, 4)
    .map((id) => records[id]);
  return group.length ? '<h2>Recently viewed</h2>' + cards(group) : '';
}

// Search within the selected department. A department of -1 means the entire shop.
function listing() {
  const dept = Number(params.get('dept') ?? -1);
  const q = params.get('q') || '';
  $('term').value = q;
  const list = all().filter(
    (p) =>
      (dept === -1 || p.dept === dept) &&
      q
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((t) =>
          [
            p.name,
            p.notes,
            p.keywords,
            p.type,
            departments[p.dept],
            ...opts(p).map((v) => v.label),
          ]
            .join(' ')
            .toLowerCase()
            .includes(t),
        ),
  );
  const types = [...new Set(list.map((p) => p.type))];
  const heading = q
    ? 'Results for “' + esc(q) + '”'
    : esc(departments[dept] || 'All products');
  $('content').innerHTML = `
    <div class="between listing">
      <h2>${heading}</h2>
      <a class="link" href="index.html">Home</a>
    </div>
    <div id="filters"></div>
    <section id="results"></section>`;

  function filter(i) {
    $('filters').innerHTML = ['All', ...types]
      .map((t, j) => `<button class="${i === j ? 'active' : ''}">${esc(t)}</button>`)
      .join('');
    Array.from($('filters').children).forEach(
      (b, j) =>
        (b.onclick = () => {
          if (j) params.set('type', types[j - 1]);
          else params.delete('type');
          history.replaceState(null, '', '?' + params.toString());
          filter(j);
        }),
    );
    $('results').innerHTML = list.length
      ? cards(list.filter((p) => !i || p.type === types[i - 1]))
      : '<p class="listing">No products found. <a class="link" href="index.html?dept=-1">Browse all products</a></p>';
    update();
  }
  filter(types.indexOf(params.get('type')) + 1);
}

// Build one product page from its ID. Hidden products cannot be opened from old links.
function productPage(id) {
  if (!visible(id)) {
    $('content').innerHTML =
      '<h2>Product unavailable</h2><a class="link" href="index.html">Return to shop</a>';
    return;
  }
  const p = records[id],
    choices = opts(p);
  document.title = p.name + ' | Mahenyeni';
  recent = [id, ...recent.filter((n) => n !== id)].slice(0, 10);

  // The original kettle uses image 31 for its second angle.
  const pics = [
    source(id),
    ...(p.gallery || []),
    id === 26 && !p.image ? source(31) : '',
  ].filter(Boolean);
  const related = all()
    .filter((r) => r.dept === p.dept && r.id !== id)
    .sort((a, b) => Number(b.type === p.type) - Number(a.type === p.type))
    .slice(0, 4);
  // Use the original description only while the listing still has its original name.
  const original = seed.find((row) => row[0] === id);
  const description =
    p.notes ||
    (original?.[1] === p.name && descriptions[id]) ||
    'Ask Mahenyeni to confirm the available ' +
      p.type.toLowerCase() +
      ' options and delivery details before ordering.';

  const thumbnails =
    pics.length > 1
      ? pics
          .map(
            (url, index) => `
   <button aria-label="Photo ${index + 1}" onclick="selectPhoto(${index})">
     <img src="${url}" alt="">
   </button>`,
          )
          .join('')
      : '';

  const optionButtons = choices
    .map((variant, index) => {
      const unavailable = variant.stock === '0';
      return `
     <button class="choice" data-index="${index}" ${unavailable ? 'disabled' : ''}>
       ${esc(variant.label)}${unavailable ? ' · Sold out' : ''}
     </button>`;
    })
    .join('');

  const departmentLink = 'index.html?dept=' + p.dept;
  $('content').innerHTML = `
   <nav class="crumb" aria-label="Breadcrumb">
     <a href="index.html">Home</a> /
     <a href="${departmentLink}">${esc(departments[p.dept])}</a> /
     <a href="${departmentLink}&amp;type=${encodeURIComponent(p.type)}">${esc(p.type)}</a>
   </nav>

   <section class="detail">
     <div>
       <button id="large" aria-label="Enlarge product photo" class="pic">${photo(id)}</button>
       <div class="thumbs">${thumbnails}</div>
     </div>

     <div class="description">
       <small>${esc(departments[p.dept])}</small>
       <h1>${esc(p.name)}</h1>
       <strong id="amount"></strong>
       <p>${esc(description)}</p>
       <div id="choices">${p.variants?.length ? '<h3>Choose an option</h3>' + optionButtons : ''}</div>
       <p id="availability" aria-live="polite"></p>

       <div class="buy">
         <div class="step">
           <button id="less" aria-label="Decrease quantity">−</button>
           <span id="units">1</span>
           <button id="plus" aria-label="Increase quantity">+</button>
         </div>
         <button class="primary" id="add">Add to bag</button>
         ${heart(id, 'round')}
       </div>
       <button class="link" id="ask">Enquire about this item</button>
       <button class="link" onclick="help()">How to order</button>
     </div>
   </section>

   ${related.length ? '<h2>You may also like</h2>' + cards(related) : ''}
   ${recentBlock(id)}`;

  window.selectPhoto = (i) => {
    if (i === 0 && source(id)) $('large').innerHTML = photo(id);
    else $('large').innerHTML = '<img class="extra" src="' + pics[i] + '" alt="">';
    $('large').onclick = () =>
      show(
        esc(p.name),
        '<div class="zoom"><img src="' +
          pics[i] +
          '" alt="Product image"></div><small>Tap the photo to zoom. Scroll to inspect details.</small>',
      );
    document
      .querySelectorAll('.thumbs button')
      .forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  };
  if (pics.length) window.selectPhoto(0);
  else $('large').disabled = true;
  let chosen = choices.find((v) => v.stock !== '0') || choices[0],
    qty = 1;

  // Changing a variant can change the price, quantity limit and availability.
  function refresh() {
    const val = chosen.price || p.price;
    $('amount').textContent = val ? money(val) : 'Price on request';
    if (p.offer && Number(val) > 0) {
      const previous = chosen.original || p.original;
      $('amount').innerHTML +=
        ` <del>${money(previous)}</del> <span class="sale-note">${esc(p.offer.title)} · ${p.offer.percent}% off</span>`;
    }
    $('availability').textContent =
      chosen.stock === ''
        ? 'Availability on request'
        : chosen.stock === '0'
          ? 'Out of stock'
          : chosen.stock + ' available';
    $('units').textContent = qty;
    $('less').disabled = qty === 1;
    $('plus').disabled = qty >= Math.min(999, Number(chosen.stock || 999));
    $('add').disabled = $('ask').disabled = chosen.stock === '0';
    document
      .querySelectorAll('.choice')
      .forEach((b, i) => b.setAttribute('aria-pressed', choices[i] === chosen));
  }
  document.querySelectorAll('.choice').forEach(
    (b, i) =>
      (b.onclick = () => {
        chosen = choices[i];
        qty = 1;
        refresh();
      }),
  );
  $('less').onclick = () => {
    qty--;
    refresh();
  };
  $('plus').onclick = () => {
    qty++;
    refresh();
  };
  $('add').onclick = () => add(id, chosen.label, qty);
  $('ask').onclick = () => enquiry([{ id, label: chosen.label, qty }]);
  refresh();
}

modal.addEventListener('click', (e) => {
  if (e.target.closest('.zoom')) e.target.closest('.zoom').classList.toggle('big');
});

function quick(id) {
  if (records[id].variants?.length) location.href = href(id);
  else add(id, '', 1);
}

// A bag line is identified by both product ID and option label.
function add(id, label, qty) {
  const line = lines.find((l) => l.id === id && l.label === label);
  // Match checkout limits here so a shopper never fills an invalid bag.
  if (!line && lines.length >= 50) {
    show(
      'Bag limit',
      '<p>Check out up to 50 different items at a time.</p><button class="primary" onclick="bag()">View bag</button>',
    );
    return;
  }
  const cap = Math.min(999, Number(option({ id, label }).stock || 999));
  if ((line?.qty || 0) + qty > cap) {
    show(
      'Quantity limit',
      '<p>Only ' +
        Number(cap) +
        ' available. Check the quantity already in your bag.</p><button class="primary" onclick="bag()">View bag</button>',
    );
    return;
  }
  if (line) line.qty += qty;
  else lines.push({ id, label, qty });
  update();
  bag();
}

function favourites() {
  show(
    'Saved products',
    likes
      .map(
        (id) =>
          `<div class="item">
            ${photo(id)}
            <div>
              <a class="name" href="${href(id)}">${esc(records[id].name)}</a>
              ${price(id)}
            </div>
            ${heart(id, 'round')}
          </div>`,
      )
      .join('') || '<p>Tap the heart on a product to save it here.</p>',
  );
  update();
}

const lineName = (l) => records[l.id].name + (l.label ? ' — ' + l.label : '');

function change(i, amount) {
  const line = lines[i];
  if (amount > 0) return add(line.id, line.label, 1);
  if (--line.qty === 0) lines.splice(i, 1);
  update();
  bag();
}

// Only quote a subtotal when every line has a confirmed price.
function bag() {
  if (!lines.length) {
    show(
      'Shopping bag',
      `
      <p>Your bag is empty.</p>
      ${ordersLink()}
      <a class="link" href="index.html?dept=-1">Shop all</a>`,
    );
    return;
  }

  let summary = '<p>Ask the store to confirm prices and delivery.</p>';
  if (lines.every((line) => cost(line))) {
    const total = lines.reduce((sum, line) => sum + line.qty * Number(cost(line)), 0);
    summary = `<p>Subtotal <b>${money(total)}</b></p>`;
  }

  const rows = lines.map((line, index) => {
    const amount = cost(line);
    return `
      <div class="item">
        ${photo(line.id)}
        <div>
          <a class="name" href="${href(line.id)}">${esc(lineName(line))}</a>
          <small>${amount ? money(amount * line.qty) : 'Price on request'}</small>
        </div>
        <div class="row">
          <button aria-label="Remove one" onclick="change(${index},-1)">−</button>
          ${line.qty}
          <button aria-label="Add one" onclick="change(${index},1)">+</button>
        </div>
      </div>`;
  });

  show(
    'Shopping bag',
    `
    ${rows.join('')}
    ${summary}
    ${ordering ? freeDeliveryNote(cartSubtotal()) : ''}
    ${ordering ? '<button class="primary" onclick="beginCheckout()">Checkout</button>' : ''}
    <button class="${ordering ? 'order-link' : 'primary'}" onclick="enquiry()">Prepare enquiry</button>
    ${ordersLink()}`,
  );
}

function help() {
  show(
    'How to order',
    `
    <p>Select your products and options, then add them to your shopping bag.</p>
    ${
      ordering
        ? `<p>Choose Checkout to review delivery options and your total. To ask for another courier, choose Request another courier. A missing price also starts a quote. Check My orders for the reply and accept it to confirm your order.</p>
    <p>Save your private order code to track delivery. Payment is arranged with Mahenyeni separately.</p>${ordersLink()}`
        : '<p>Choose Prepare enquiry to copy a message for the store. Checkout requires a connected shop.</p>'
    }
    <button class="primary" onclick="bag()">View bag</button>`,
  );
}

// Prepare text for the shopper to copy. No order is submitted to a server.
function enquiry(items = lines) {
  show(
    'Product enquiry',
    `<p>Copy and send this message to Mahenyeni.</p>
     <textarea aria-label="Message" rows="7"></textarea>
     <button class="primary" onclick="copyList(this)">Copy message</button>`,
  );
  modal.querySelector('textarea').value =
    'Hi Mahenyeni, please confirm prices, stock and delivery for the following items.\n' +
    items.map((l) => l.qty + ' × ' + lineName(l)).join('\n');
  if (config.whatsapp) {
    const link = document.createElement('a');
    link.href =
      'https://wa.me/' +
      config.whatsapp +
      '?text=' +
      encodeURIComponent(modal.querySelector('textarea').value);
    link.target = '_blank';
    link.rel = 'noopener';
    link.className = 'link';
    link.textContent = 'Open in WhatsApp';
    modal.append(link);
  }
}

// Discard stale items and quantities before restoring the saved bag.
async function start() {
  try {
    await loadStore();
    loadPromotions();
    storeFooter();
    likes = Array.isArray(likes) ? likes.filter(visible) : [];
    recent = Array.isArray(recent) ? recent.filter(visible) : [];
    if (!Array.isArray(lines)) lines = [];
    lines = lines.filter(
      (l) =>
        l &&
        visible(l.id) &&
        option(l) &&
        option(l).stock !== '0' &&
        Number.isInteger(l.qty) &&
        l.qty > 0,
    );
    for (const l of lines) l.qty = Math.min(l.qty, 999, Number(option(l).stock || 999));
    $('magnify').innerHTML = icon('search');
    $('menuList').innerHTML = ['Shop all', ...departments]
      .map((d, i) =>
        config.categories[i - 1]?.hidden
          ? ''
          : `<a href="index.html?dept=${i - 1}">${esc(d)}</a>`,
      )
      .join('');
    if (params.has('id')) productPage(Number(params.get('id')));
    else if (params.has('q') || params.has('dept')) listing();
    else homePage();
    update();
  } catch (e) {
    console.error(e);
    $('content').innerHTML =
      '<p>Unable to load the shop. <button onclick="location.reload()">Try again</button></p>';
  }
}

start();
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});

const browseMenu = document.querySelector('.browse');
document.addEventListener('click', (e) => {
  if (!browseMenu.contains(e.target)) browseMenu.open = false;
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && browseMenu.open) {
    browseMenu.open = false;
    browseMenu.querySelector('summary').focus();
  }
});

// Both storefront pages use the same footer and department links.
function storeFooter() {
  const footer = document.querySelector('.store-footer');
  footer.innerHTML = `
    <div class="foot-main">
      <div class="foot-brand"><p>${esc(config.tagline)}</p></div>
      <nav aria-label="Shop by department">
        <h2>Shop by category</h2>
        <div class="foot-links">${departments.map((d, i) => (config.categories[i].hidden ? '' : `<a href="index.html?dept=${i}">${esc(d)}</a>`)).join('')}</div>
      </nav>
      <nav aria-label="Shopping shortcuts">
        <h2>Quick links</h2>
        <a href="index.html?dept=-1">All products</a>
        <button onclick="favourites()">Saved products</button>
        <button onclick="bag()">Shopping bag</button>
        ${ordersLink()}
      </nav>
      <nav aria-label="Customer help">
        <h2>Customer care</h2>
        <button onclick="help()">How to order</button>
        <button onclick="deliveryHelp()">Delivery &amp; payment</button>
        ${config.email ? `<a href="mailto:${esc(config.email)}">${esc(config.email)}</a>` : ''}
        ${config.whatsapp ? `<a href="https://wa.me/${config.whatsapp}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
      </nav>
    </div>
    <div class="foot-base">
      <span>© ${new Date().getFullYear()} Mahenyeni</span>
      <a href="#top">
        Back to top
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="M12 21V4m-7 7 7-7 7 7"/>
        </svg>
      </a>
    </div>`;
  const brand = document.querySelector('header .logo').cloneNode(true);
  brand.querySelector('defs').remove();
  footer.querySelector('.foot-brand').prepend(brand);
}

function deliveryHelp() {
  show(
    'Delivery & payment',
    `
    ${
      ordering && config.shipping
        ? `
      ${freeDeliveryNote(null)}
      ${checkoutServices()
        .filter((m) => m.kind !== 'quote')
        .map(
          (m) =>
            `<p><b>${esc(serviceLabel(m))}</b> · ${feeText(Number(m.fee))}<br>${esc(m.eta)}</p>`,
        )
        .join('')}
      <p>These are store rates. Choose your province for the exact fee or request a quote for another courier.</p>`
        : '<p>Confirm delivery arrangements with Mahenyeni when ordering.</p>'
    }
    ${config.delivery ? '<p>' + esc(config.delivery) + '</p>' : ''}
    <p>Confirm stock, the final total and payment details directly with Mahenyeni
    before paying. No online payment is taken.</p>
    <button class="primary" onclick="bag()">View shopping bag</button>`,
  );
}
