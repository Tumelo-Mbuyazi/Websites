import {
  authEndpoint,
  ownerSession,
  sameOrigin,
  verifiedPreviewIdentity,
} from './auth.mjs';

// Server-only Supabase Data API. Never switch stores on a failed query.
function usesPostgres(env) {
  if (!env.SUPABASE_URL && !env.SUPABASE_SECRET_KEY && !env.MAH_CATALOGUE_TOKEN)
    return false;
  if (!env.SUPABASE_URL || (!env.SUPABASE_SECRET_KEY && !env.MAH_CATALOGUE_TOKEN))
    throw Error('Incomplete Supabase configuration');
  return true;
}

// Hosted traffic uses the Edge Function. Direct RPC is for separately configured environments.
async function rpc(env, method, params) {
  const url = new URL(env.SUPABASE_URL);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co'))
    throw Error('Invalid project URL');
  const gateway = !!env.MAH_CATALOGUE_TOKEN;
  const endpoint = gateway
    ? '/functions/v1/mah-catalogue'
    : '/rest/v1/rpc/mahenyeni_' + method;
  const auth = gateway
    ? { 'x-store-token': env.MAH_CATALOGUE_TOKEN }
    : { apikey: env.SUPABASE_SECRET_KEY };
  const response = await fetch(url.origin + endpoint, {
    method: 'POST',
    redirect: 'manual',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify(gateway ? { method, params } : params),
  });
  if (!response.ok) {
    console.error('Catalogue service HTTP status', response.status);
    throw Error('Supabase request failed');
  }
  return response.json();
}

// Never cache inventory responses because owners can see hidden listings.
const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (message, status = 400) => json({ message }, status);

const imageHeaders = (type) => ({
  'Content-Type': type,
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'public,max-age=86400',
});

// Store configuration is edited as one versioned document. A second tab
// cannot silently replace changes made in another session.
function checkSettings(s, before) {
  const text = (v, max, required = false) =>
    typeof v === 'string' && v.length <= max && (!required || v.trim().length > 0);
  const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  const list = (v, min, max) => Array.isArray(v) && whole(v.length, min, max);

  if (
    !s ||
    !list(s.categories, before.names.length, 50) ||
    !list(s.banners, 1, 10) ||
    !list(s.offers, 0, 50)
  )
    return 'Check your categories, banners and discounts.';

  const names = new Set();
  for (const c of s.categories) {
    if (
      !c ||
      !text(c.name, 40, true) ||
      typeof c.hidden !== 'boolean' ||
      !list(c.types, 0, 100) ||
      c.types.some((t) => !text(t, 45, true))
    )
      return 'Each category needs a name and valid product types.';
    const name = c.name.trim().toLowerCase();
    if (names.has(name)) return 'Category names must be unique.';
    names.add(name);
  }
  if (s.categories.every((c) => c.hidden)) return 'Keep at least one category visible.';

  for (const b of s.banners) {
    if (
      !b ||
      !text(b.title, 35, true) ||
      !text(b.accent, 35) ||
      !text(b.button, 24, true) ||
      !whole(b.dept, -1, s.categories.length - 1) ||
      typeof b.active !== 'boolean' ||
      !/^(hero|beauty|home)\.png$|^\/media\/[a-f0-9-]{36}$/.test(b.image) ||
      !/^#[a-f0-9]{6}$/i.test(b.colour)
    )
      return 'Check your banner text, image and category.';
    if (b.active && s.categories[b.dept]?.hidden)
      return 'An active banner points to a hidden category.';
  }
  if (!s.banners.some((b) => b.active)) return 'Keep at least one banner active.';
  for (const o of s.offers) {
    if (
      !o ||
      !text(o.title, 45, true) ||
      !whole(o.percent, 1, 95) ||
      typeof o.active !== 'boolean' ||
      !['all', 'category', 'product'].includes(o.scope) ||
      !whole(
        o.target,
        0,
        o.scope === 'category' ? s.categories.length - 1 : Number.MAX_SAFE_INTEGER,
      )
    )
      return 'Check your discount target and percentage (1–95%).';
  }
  // Once delivery is configured, an older dashboard must not reset it by omission.
  if (s.shipping !== undefined || before.config?.shipping) {
    const serviceError = checkShipping(s.shipping);
    if (serviceError) return serviceError;
  }
  if (!whole(s.threshold, 0, 9999) || !whole(s.interval, 3, 15))
    return 'Check the stock threshold and slide timing.';
  if (
    !text(s.tagline, 95) ||
    !text(s.delivery, 360) ||
    (s.deliveryFee !== undefined &&
      (typeof s.deliveryFee !== 'string' ||
        !/^([0-9]{1,7}([.][0-9]{1,2})?)?$/.test(s.deliveryFee))) ||
    !text(s.email, 120) ||
    (s.email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s.email)) ||
    !text(s.whatsapp, 15) ||
    (s.whatsapp && !/^\d{9,15}$/.test(s.whatsapp))
  )
    return 'Check the contact information and store description.';
  return '';
}

async function publishSettings(req, env) {
  if (Number(req.headers.get('content-length')) > 100000)
    return fail('Settings are too large.', 413);
  const data = await req.json().catch(() => null);
  if (!data || !Number.isInteger(data.revision) || !usesPostgres(env))
    return fail('Settings require a connected store.');
  const before = await rpc(env, 'settings', {});
  if (data.revision !== before.revision)
    return fail('Another tab saved changes. Reload before editing.', 409);
  const message = checkSettings(data.config, before);
  if (message) return fail(message);

  const saved = await rpc(env, 'configure', {
    expected: data.revision,
    settings: data.config,
  });
  return saved
    ? json({ saved: true, revision: data.revision + 1 })
    : fail('Reload settings before editing.', 409);
}

// Promotional artwork uses the same media bucket as product images.
async function uploadBanner(req, env) {
  if (Number(req.headers.get('content-length')) > 4100000)
    return fail('Choose a file under 4 MB.');
  const file = (await req.formData()).get('image');
  if (!file?.size || file.size > 4000000) return fail('Choose an image under 4 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = imageType(bytes);
  if (!mime) return fail('Use JPG, PNG or WebP.');
  const path = 'media/' + crypto.randomUUID();
  await env.BUCKET.put(path, bytes, { httpMetadata: { contentType: mime } });
  return json({ image: '/' + path });
}

function imageType(bytes) {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if (bytes[0] === 137 && String.fromCharCode(...bytes.slice(1, 4)) === 'PNG')
    return 'image/png';
  if (
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  )
    return 'image/webp';
  return '';
}

// Read catalogue and image requests first. All writes below require owner access.
export async function api(req, env, owner) {
  const path = new URL(req.url).pathname;
  if (path === '/api/catalogue' && req.method === 'GET') {
    const postgres = usesPostgres(env);
    let settings = null;
    let items,
      degraded = false;
    try {
      if (postgres) {
        [items, settings] = await Promise.all([
          rpc(env, 'catalogue', { wanted: null }),
          rpc(env, 'settings', {}),
        ]);
      }
    } catch {
      console.error('Catalogue unavailable');
      degraded = true;
    }

    // Using starter data while disconnected could revive deleted listings.
    if (degraded) return fail('Catalogue unavailable. Please try again.', 503);
    if (!postgres)
      items = (
        await env.DB.prepare(
          'SELECT id,data,revision FROM inventory ORDER BY id DESC',
        ).all()
      ).results.map((r) => ({ ...JSON.parse(r.data), id: r.id, revision: r.revision }));
    if (!Array.isArray(items)) return fail('Invalid catalogue response.', 503);
    const config = settings?.config;
    const categories = config?.categories || [];
    if (!owner && config?.shipping)
      config.shipping.methods = config.shipping.methods.filter((m) => m.active);
    if (!owner && config?.categories) {
      config.banners = config.banners.filter((b) => b.active);
      config.offers = config.offers.filter((o) => o.active);
      delete config.threshold;
    }
    return json({
      settings,
      owner: owner && !degraded,
      authoritative: postgres,
      ordering: postgres && !degraded,
      degraded,
      ...(owner ? { backend: postgres ? 'Supabase PostgreSQL' : 'Local inventory' } : {}),
      items: items.map((p) =>
        owner ? p : p.hidden || categories[p.dept]?.hidden ? { id: p.id, hidden: true } : p,
      ),
    });
  }
  if (/^\/media\/[a-f0-9-]{36}$/.test(path) && req.method === 'GET') {
    const obj = await env.BUCKET.get(path.slice(1));
    return obj
      ? new Response(obj.body, { headers: imageHeaders(obj.httpMetadata.contentType) })
      : fail('Missing image', 404);
  }

  // Reject unauthorised writes before reading the request body or storing photos.
  if (!owner) return fail('Owner access required', 403);
  if (
    !['/api/save', '/api/settings', '/api/banner', '/api/inventory'].includes(path) ||
    req.method !== 'POST'
  )
    return fail('Not found', 404);
  if (
    req.headers.get('X-Store-Edit') !== '1' ||
    req.headers.get('sec-fetch-site') === 'cross-site'
  )
    return fail('Invalid request', 403);
  if (path === '/api/inventory') return inventoryRequest(req, env);
  if (path === '/api/settings') return publishSettings(req, env);
  if (path === '/api/banner') return uploadBanner(req, env);
  if (Number(req.headers.get('content-length')) > 16500000) return fail('Image too large');

  // Validate the product before uploading images. ID 31 is an extra kettle photo.
  const form = await req.formData();
  const id = Number(form.get('id')),
    rev = Number(form.get('revision'));
  const field = (k) => String(form.get(k) || '').trim();
  const item = {
    name: field('name'),
    dept: Number(field('dept')),
    type: field('type'),
    notes: field('notes'),
    price: field('price'),
    stock: field('stock'),
    hidden: field('hidden') === 'on',
  };
  if (
    !Number.isSafeInteger(id) ||
    id < 0 ||
    id === 31 ||
    !Number.isInteger(rev) ||
    rev < 0 ||
    !item.name ||
    !item.type ||
    item.name.length > 80 ||
    item.type.length > 45 ||
    item.notes.length > 400 ||
    !Number.isInteger(item.dept) ||
    item.dept < 0 ||
    item.dept >= 50 ||
    !/^([0-9]{1,7}(\.\d{1,2})?)?$/.test(item.price) ||
    !/^\d{0,6}$/.test(item.stock)
  )
    return fail('Check the product fields.');
  if (
    item.dept >= 6 &&
    (!usesPostgres(env) || item.dept >= (await rpc(env, 'settings', {})).names.length)
  )
    return fail('Choose an existing category.');
  if (form.has('unitCost')) {
    for (const key of ['brand', 'supplier', 'unitCost', 'threshold'])
      item[key] = field(key);
    if (
      ![item.brand, item.supplier].every((x) => !x || /^[1-9][0-9]{0,14}$/.test(x)) ||
      !costPattern.test(item.unitCost) ||
      !/^\d{0,6}$/.test(item.threshold)
    )
      return fail('Check brand, supplier, purchase cost and stock threshold.');
  }
  item.collection = field('collection');
  if (
    !['', 'Featured', 'New arrivals', 'Best sellers', 'Special offers'].includes(
      item.collection,
    )
  )
    return fail('Invalid collection.');
  try {
    item.variants = JSON.parse(field('variants') || '[]');
  } catch {
    return fail('Invalid options.');
  }
  if (!Array.isArray(item.variants) || item.variants.length > 60)
    return fail('Use up to 60 options.');

  // Option names identify bag entries. Reject duplicates even when case differs.
  const labels = new Set();
  for (const v of item.variants) {
    if (
      typeof v.label !== 'string' ||
      !v.label.trim() ||
      v.label.length > 100 ||
      typeof v.price !== 'string' ||
      !/^([0-9]{1,7}([.][0-9]{1,2})?)?$/.test(v.price) ||
      typeof v.stock !== 'string' ||
      !/^[0-9]{0,6}$/.test(v.stock)
    )
      return fail('Check option names, prices and quantities.');
    v.label = v.label.trim();
    if (labels.has(v.label.toLowerCase())) return fail('Give each option a unique name.');
    labels.add(v.label.toLowerCase());
  }

  // An unknown quantity in any option makes the overall stock unknown.
  if (item.stock !== '') item.stock = String(Number(item.stock));
  for (const v of item.variants) if (v.stock !== '') v.stock = String(Number(v.stock));
  if (item.variants.length)
    item.stock = item.variants.every((v) => v.stock !== '')
      ? String(item.variants.reduce((n, v) => n + Number(v.stock), 0))
      : '';
  const postgres = usesPostgres(env);

  // Reject stale edits here and repeat the check during the database write.
  const existing = postgres && id ? (await rpc(env, 'catalogue', { wanted: id }))[0] : null;
  const old = postgres
    ? existing
      ? { data: JSON.stringify(existing), revision: existing.revision }
      : null
    : await env.DB.prepare('SELECT data,revision FROM inventory WHERE id=?')
        .bind(id)
        .first();
  if ((old?.revision || 0) !== rev || (id && !old && (postgres || id > 38)))
    return fail('Product changed. Reload before editing.', 409);

  // Preserve existing photos unless the form supplies a replacement or clears the gallery.
  item.image = old ? JSON.parse(old.data).image : '';
  item.gallery =
    field('clearGallery') === 'on' ? [] : (old && JSON.parse(old.data).gallery) || [];
  const extras = form.getAll('extra').filter((f) => f.size);
  if (extras.length + item.gallery.length > 3)
    return fail(
      'Keep up to three additional photos. Clear the existing gallery to replace it.',
    );
  for (const file of [form.get('image'), ...extras]) {
    if (!file?.size) continue;
    if (file.size > 4000000) return fail('Choose an image under 4 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = imageType(bytes);
    if (!mime) return fail('Use JPG, PNG or WebP.');
    const url = '/media/' + crypto.randomUUID();
    if (extras.includes(file)) item.gallery.push(url);
    else item.image = url;
    await env.BUCKET.put(url.slice(1), bytes, { httpMetadata: { contentType: mime } });
  }

  // The database updates the product, option rows and gallery in one operation.
  if (postgres) {
    const saved = await rpc(env, 'save', { pid: id || Date.now(), expected: rev, item });
    return saved
      ? json({ saved: true })
      : fail(
          'Check for open orders using changed options, then refresh the product and try again.',
          409,
        );
  }
  const data = JSON.stringify(item);
  const result = old
    ? await env.DB.prepare(
        'UPDATE inventory SET data=?, revision=revision+1 WHERE id=? AND revision=?',
      )
        .bind(data, id, rev)
        .run()
    : await env.DB.prepare(
        'INSERT OR IGNORE INTO inventory(id,data,revision) VALUES(?,?,1)',
      )
        .bind(id || Date.now(), data)
        .run();
  return result.meta.changes ? json({ saved: true }) : fail('Reload before editing.', 409);
}

// Validate expected amounts here. PostgreSQL recalculates every price and
// delivery fee using the current catalogue before reserving inventory.
function amountOk(n) {
  return Number.isFinite(n) && n >= 0 && n < 10000000 && Number(n.toFixed(2)) === n;
}
const optionalAmount = (n) => n === null || amountOk(n);
const provinces = [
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

const deliveryTypes = ['standard', 'express', 'point', 'collection'];
const serviceId = (id) => typeof id === 'string' && /^[a-z0-9-]{1,48}$/.test(id);

function checkShipping(shipping) {
  const money = (v) => typeof v === 'string' && /^\d{1,6}(\.\d{1,2})?$/.test(v);
  const { methods, zones, freeFrom } = shipping || {};
  if (!Array.isArray(methods) || methods.length > 20)
    return 'Set up to 20 delivery options.';
  if (freeFrom !== '' && (!money(freeFrom) || Number(freeFrom) <= 0))
    return 'Enter a positive free delivery minimum or leave it blank.';
  if (
    !zones ||
    typeof zones !== 'object' ||
    Array.isArray(zones) ||
    Object.entries(zones).some(
      ([region, fee]) => !provinces.includes(region) || !money(fee),
    )
  )
    return 'Check the extra fees by province.';
  const ids = new Set();
  const labels = new Set();
  for (const m of methods) {
    if (
      !serviceId(m?.id) ||
      m.id === 'quote' ||
      ids.has(m.id) ||
      !deliveryTypes.includes(m.kind) ||
      typeof m.active !== 'boolean' ||
      typeof m.name !== 'string' ||
      !m.name.trim() ||
      m.name.length > 50 ||
      typeof m.eta !== 'string' ||
      m.eta.length > 100 ||
      !money(m.fee) ||
      (m.kind === 'collection' && Number(m.fee) !== 0)
    )
      return 'Check the name, service and fee for each delivery option.';
    ids.add(m.id);
    const label = m.name.trim().toLowerCase() + '/' + m.kind;
    if (labels.has(label)) return 'Give each service a unique name.';
    labels.add(label);
  }
  return '';
}

// Discard any home address entered before the shopper switched to collection.
function customerDetails(input, kind) {
  const customer = {};
  const limits = {
    name: 100,
    phone: 24,
    email: 160,
    ...(kind === 'collection'
      ? {}
      : kind === 'point'
        ? { province: 30, point: 120 }
        : { street: 160, suburb: 100, city: 80, province: 30, postal: 4 }),
    ...(kind === 'quote' ? { note: 160 } : {}),
  };
  for (const [key, limit] of Object.entries(limits)) {
    const value = input?.[key] ?? '';
    if (typeof value !== 'string' || value.length > limit || /[\x00-\x1f]/.test(value))
      return null;
    customer[key] = value.trim();
    if (!['email', 'note'].includes(key) && !customer[key]) return null;
  }
  customer.phone = customer.phone.replace(/[ ()-]/g, '').replace(/^0/, '+27');
  if (
    !/^\+27[1-9]\d{8}$/.test(customer.phone) ||
    ('postal' in limits && !/^\d{4}$/.test(customer.postal)) ||
    ('province' in limits && !provinces.includes(customer.province)) ||
    (customer.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customer.email))
  )
    return null;
  return customer;
}

function orderLines(items) {
  if (!Array.isArray(items) || !items.length || items.length > 50) return null;
  const seen = new Set();
  const lines = [];
  for (const item of items) {
    const { id, label, price, qty } = item || {};
    if (
      !Number.isSafeInteger(id) ||
      id < 1 ||
      typeof label !== 'string' ||
      label.length > 100 ||
      label.includes('\0') ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > 999 ||
      !optionalAmount(price)
    )
      return null;
    const key = id + '/' + label;
    if (seen.has(key)) return null;
    seen.add(key);
    lines.push({ id, label, price, qty });
  }
  return lines;
}

// A public order number never grants guest access. The two endpoints have
// separate action lists and the dashboard requires an active owner session.
async function orderRequest(req, env, admin) {
  if (req.method !== 'POST' || !sameOrigin(req) || req.headers.get('X-Store-Order') !== '1')
    return fail('Invalid order request.', 403);
  if (admin && !(await ownerSession(req, env)))
    return fail('Sign in to manage orders.', 401);
  if (!usesPostgres(env))
    return fail('Orders require a connected store. You can still prepare an enquiry.', 503);
  if (Number(req.headers.get('content-length')) > 30000)
    return fail('Request too large.', 413);
  const body = await req.text();
  if (body.length > 30000) return fail('Request too large.', 413);
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    return fail('Invalid order.');
  }
  const op = data?.op;
  const allowed = admin
    ? ['list', 'summary', 'quote', 'advance', 'void', 'review-return', 'edit-tracking']
    : ['checkout', 'track', 'cancel', 'accept', 'request-return', 'withdraw-return'];
  if (!allowed.includes(op)) return fail('Unknown action.', 403);
  const payload = {};
  if (!admin) {
    if (
      typeof data.ticket !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
        data.ticket,
      )
    )
      return fail('Enter the full private order code.');
    payload.ticket = data.ticket;
  } else if (!['list', 'summary'].includes(op)) {
    if (typeof data.number !== 'string' || !/^MH-[A-F0-9]{12}$/.test(data.number))
      return fail('Check the order number.');
    payload.number = data.number;
  }
  if (op === 'checkout') {
    if (data.method !== undefined) {
      if (
        !serviceId(data.method) ||
        ![...deliveryTypes, 'quote'].includes(data.kind) ||
        !Number.isSafeInteger(data.revision) ||
        data.revision < 0
      )
        return fail('Select a delivery option and review your order.');
      payload.method = data.method;
      payload.kind = data.kind;
      payload.revision = data.revision;
    }
    payload.customer = customerDetails(data.customer, payload.kind);
    if (!payload.customer)
      return fail(
        'Check the contact details, South African phone number and delivery address.',
      );
    payload.items = orderLines(data.items);
    if (!payload.items || !optionalAmount(data.delivery))
      return fail('Use up to 50 items and 999 units each. Check the delivery amount.');
    payload.delivery = data.delivery;
  }
  if (op === 'quote') {
    if (
      !Array.isArray(data.prices) ||
      data.prices.length > 50 ||
      !data.prices.every(amountOk) ||
      !amountOk(data.delivery)
    )
      return fail('Check all prices and the delivery fee.');
    payload.prices = data.prices;
    payload.delivery = data.delivery;
  }
  // Project only the fields allowed for this action. The store resolves prices,
  // product options, quantities already returned and the current stage in SQL.
  if (op === 'request-return' || op === 'review-return') {
    if (
      typeof data.note !== 'string' ||
      data.note.length > 400 ||
      /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(data.note)
    )
      return fail('Use up to 400 characters for the message.');
    payload.note = data.note.trim();
  }
  const validIndex = (value) => Number.isInteger(value) && value >= 0 && value < 2147483647;
  if (op === 'request-return') {
    if (
      !validIndex(data.version) ||
      !validIndex(data.line) ||
      data.line > 49 ||
      !Number.isInteger(data.quantity) ||
      data.quantity < 1 ||
      data.quantity > 999 ||
      !['damaged', 'wrong', 'size', 'unwanted', 'other'].includes(data.reason)
    )
      return fail('Choose an item, quantity and reason for your return.');
    for (const key of ['version', 'line', 'quantity', 'reason']) payload[key] = data[key];
  }
  if (op === 'review-return' || op === 'withdraw-return') {
    if (
      !validIndex(data.index) ||
      !['requested', 'approved', 'received'].includes(data.expected)
    )
      return fail('Check the return number and stage.');
    payload.index = data.index;
    payload.expected = data.expected;
  }
  if (op === 'review-return') {
    if (!['approved', 'declined', 'received', 'resolved'].includes(data.decision))
      return fail('Select a return action.');
    payload.decision = data.decision;
    if (data.decision === 'received') {
      if (!validIndex(data.restock) || data.restock > 999)
        return fail('Check the number of units to put back in stock.');
      payload.restock = data.restock;
    }
  }
  if (op === 'edit-tracking') {
    if (
      typeof data.previous !== 'string' ||
      data.previous.length > 100 ||
      typeof data.tracking !== 'string' ||
      !data.tracking.trim() ||
      data.tracking.length > 100 ||
      /[\x00-\x1f]/.test(data.tracking)
    )
      return fail('Enter a courier reference of up to 100 characters.');
    payload.previous = data.previous;
    payload.tracking = data.tracking.trim();
  }
  if (op === 'advance') {
    if (
      !['confirmed', 'processing', 'shipped'].includes(data.expected) ||
      typeof data.tracking !== 'string' ||
      data.tracking.length > 100 ||
      /[\x00-\x1f]/.test(data.tracking)
    )
      return fail('Check the order stage and courier reference.');
    payload.expected = data.expected;
    payload.tracking = data.tracking.trim();
  }
  const result = await rpc(env, 'orders', { op, payload });
  return result.error ? fail(result.error, 409) : json(result);
}

// Both the hosted Worker and the local server use this router. The login form
// can be opened by a visitor. The dashboard HTML and editing API stay private.
export async function route(req, env, asset) {
  try {
    let path = new URL(req.url).pathname;
    if (path.startsWith('/api/auth/')) return await authEndpoint(req, env);

    if (path === '/api/orders' || path === '/api/manage-orders')
      return await orderRequest(req, env, path === '/api/manage-orders');

    if (path.startsWith('/api/') || path.startsWith('/media/')) {
      const write = [
        '/api/save',
        '/api/banner',
        '/api/settings',
        '/api/inventory',
      ].includes(path);
      if (write && !sameOrigin(req)) return fail('Invalid origin', 403);
      const needsOwner =
        write || (path === '/api/catalogue' && req.headers.get('X-Store-Admin') === '1');
      const owner = needsOwner && (await ownerSession(req, env));
      if (needsOwner && !owner) return fail('Sign in to manage products.', 401);
      return await api(req, env, owner);
    }

    if (path === '/') path = '/index.html';
    if (path === '/favicon.ico') path = '/mark.svg';
    if (path === '/admin/')
      return new Response(null, { status: 302, headers: { Location: '/admin' } });
    if (path === '/admin' || path === '/admin.html') {
      path = (await ownerSession(req, env)) ? '/admin.html' : '/login.html';
    }

    let bytes = await asset(path);
    if (!bytes) return fail('Not found', 404);
    // Show the verified developer a direct link even before login.js loads.
    if (path === '/login.html' && (await verifiedPreviewIdentity(req, env))) {
      bytes = new TextDecoder()
        .decode(bytes)
        .replace('id="preview" hidden', 'id="preview"');
    }
    const type = {
      html: 'text/html; charset=utf-8',
      css: 'text/css',
      js: 'text/javascript',
      jpg: 'image/jpeg',
      png: 'image/png',
      svg: 'image/svg+xml',
    }[path.split('.').pop()];
    if (!type) return fail('Not found', 404);

    if (type.startsWith('image'))
      return new Response(bytes, { headers: imageHeaders(type) });
    const headers = {
      'Content-Type': type,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    };
    if (path === '/login.html' || path === '/admin.html') {
      headers['X-Frame-Options'] = 'DENY';
      headers['Content-Security-Policy'] =
        "frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
      if (path === '/login.html')
        headers['Content-Security-Policy'] += "; default-src 'self'; object-src 'none'";
    }
    return new Response(bytes, { headers });
  } catch {
    // Never log request details or a provider error containing customer data.
    console.error('Store request unavailable');
    return fail('Service unavailable. Please try again later.', 503);
  }
}

export default {
  fetch(req, env) {
    return route(req, env, (path) =>
      Object.hasOwn(files, path)
        ? Uint8Array.from(atob(files[path]), (c) => c.charCodeAt(0))
        : null,
    );
  },
};

// The shared router verifies owner identity and origin before reaching this handler.
// Only explicitly supported properties cross the database boundary.
const costPattern = /^([0-9]{1,7}([.][0-9]{1,2})?)?$/;

async function inventoryRequest(req, env) {
  if (!usesPostgres(env)) return fail('Connect the store to Supabase first.', 503);
  if (Number(req.headers.get('content-length')) > 8192)
    return fail('Request too large.', 413);
  const body = await req.text();
  if (body.length > 8192) return fail('Request too large.', 413);
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    return fail('Invalid request.');
  }
  const { id, revision, op } = data || {};
  const validId = (n) => Number.isSafeInteger(n) && n > 0;
  const clean = (s, max) => typeof s === 'string' && s.length <= max && !s.includes('\0');
  let payload = {};
  if (op === 'list' || op === 'history') {
    if (op === 'history' && id != null) {
      if (!validId(id)) return fail('Check the product number.');
      payload.id = id;
    }
  } else {
    const isNew = op === 'partner' && id === 0 && revision === 0;
    if (!isNew && (!validId(id) || !validId(revision) || revision > 2147483647))
      return fail('Choose an existing record.');
    payload = { id, revision };
    if (op === 'partner' || op === 'unlink') {
      if (!['brand', 'supplier'].includes(data.kind)) return fail('Invalid directory.');
      payload.kind = data.kind;
      if (op === 'partner') {
        for (const [key, limit] of Object.entries({
          name: 80,
          contact: 80,
          phone: 30,
          email: 160,
          notes: 400,
        })) {
          if (!clean(data[key] ?? '', limit)) return fail('Check the ' + key + ' field.');
          payload[key] = (data[key] ?? '').trim();
        }
        if (
          !payload.name ||
          (payload.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(payload.email)) ||
          (payload.phone && !/^[+0-9 ()-]{7,30}$/.test(payload.phone))
        )
          return fail('Check the name, phone number and email address.');
      }
    } else if (op === 'delete') {
      if (!clean(data.name, 80) || !data.name.trim() || data.confirm !== true)
        return fail('Confirm permanent deletion and check the product name.');
      payload.name = data.name;
    } else if (['count', 'receive', 'remove'].includes(op)) {
      const { quantity, label, note = '', unitCost = '' } = data;
      if (
        !Number.isInteger(quantity) ||
        quantity < (op === 'count' ? 0 : 1) ||
        quantity > 999999 ||
        !clean(label, 100) ||
        !clean(note, 200) ||
        !clean(unitCost, 10) ||
        !costPattern.test(unitCost)
      )
        return fail('Check the quantity, unit cost and note.');
      if (op === 'remove' && !note.trim())
        return fail('Explain why you are removing stock.');
      Object.assign(payload, { quantity, label, note: note.trim(), unitCost });
    } else return fail('Unknown operation.');
  }
  const result = await rpc(env, 'inventory', { op, payload });
  return result.error ? fail(result.error, 409) : json(result);
}
