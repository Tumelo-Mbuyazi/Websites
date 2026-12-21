// The server owns the session cookie. Supabase validates credentials and the
// database checks the live session and the assigned owner on every admin request.
const sessionName = '__Host-mahenyeni';
const previewMarker = 'site-preview';
const maxAgeSeconds = 3600;
const previewAddressHash =
  '0000000000000000000000000000000000000000000000000000000000000000';

function cookie(req) {
  const prefix = sessionName + '=';
  const pair = (req.headers.get('Cookie') || '')
    .split(';')
    .map((value) => value.trim())
    .find((value) => value.startsWith(prefix));
  return pair ? pair.slice(prefix.length) : '';
}

function sessionCookie(value, seconds) {
  return [
    sessionName + '=' + value,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    'Max-Age=' + seconds,
  ].join('; ');
}

function reply(message, status = 200, session, fields = {}) {
  const headers = { 'Cache-Control': 'private, no-store' };
  if (session) headers['Set-Cookie'] = session;
  return Response.json({ message, ...fields }, { status, headers });
}

function validToken(token) {
  return (
    typeof token === 'string' &&
    token.length < 3750 &&
    /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
  );
}

export function sameOrigin(req) {
  const origin = req.headers.get('Origin');
  return (
    origin === new URL(req.url).origin && req.headers.get('Sec-Fetch-Site') !== 'cross-site'
  );
}

// Use the low-privilege key for login. Inventory service credentials are never
// sent to the authentication endpoints and never appear in browser code.
async function supabase(env, path, body, token, method = 'POST') {
  const url = new URL(env.SUPABASE_URL);
  if (
    !env.SUPABASE_PUBLISHABLE_KEY ||
    url.protocol !== 'https:' ||
    !url.hostname.endsWith('.supabase.co')
  )
    throw Error('Auth configuration unavailable');

  const headers = {
    apikey: env.SUPABASE_PUBLISHABLE_KEY,
    'Content-Type': 'application/json',
  };
  if (token) headers.Authorization = 'Bearer ' + token;

  return fetch(url.origin + path, {
    method,
    headers,
    redirect: 'manual',
    body: JSON.stringify(body),
  });
}

async function permission(env, token) {
  const response = await supabase(env, '/rest/v1/rpc/mahenyeni_admin_state', {}, token);
  if (response.status === 401 || response.status === 403) return 'denied';
  if (!response.ok) throw Error('Permission service unavailable');
  return response.json();
}

// The private preview keeps the original developer identity until the first
// owner assignment. No other host or ordinary local server trusts Sites headers.
export async function verifiedPreviewIdentity(req, env) {
  const url = new URL(req.url);
  if (
    env.MAH_PREVIEW_HOST !== 'preview.example.invalid' ||
    url.hostname !== env.MAH_PREVIEW_HOST ||
    url.protocol !== 'https:'
  )
    return false;
  const id = req.headers.get('oai-authenticated-user-id');
  const mail = req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  if (!id || !mail) return false;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(mail));
  const hash = Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('');
  return hash === previewAddressHash;
}

// Use the same authenticated gateway as the working inventory requests.
// A database failure never grants access or changes the assigned owner.
async function previewAllowed(req, env) {
  if (!(await verifiedPreviewIdentity(req, env))) return false;
  if (!env.MAH_CATALOGUE_TOKEN) return false;
  const origin = new URL(env.SUPABASE_URL);
  if (origin.protocol !== 'https:' || !origin.hostname.endsWith('.supabase.co'))
    return false;
  const response = await fetch(origin.origin + '/functions/v1/mah-catalogue', {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'Content-Type': 'application/json',
      'x-store-token': env.MAH_CATALOGUE_TOKEN,
    },
    body: JSON.stringify({ method: 'preview', params: {} }),
  });
  if (!response.ok) throw Error('Preview service unavailable');
  return (await response.json()) === true;
}

export async function ownerSession(req, env) {
  const token = cookie(req);
  const url = new URL(req.url);
  const previewPage =
    ['/admin', '/admin.html'].includes(url.pathname) && url.searchParams.has('preview');
  if (token === previewMarker || previewPage || req.headers.get('X-Store-Preview') === '1')
    return previewAllowed(req, env);
  return validToken(token) && (await permission(env, token)) === 'owner';
}

async function revoke(env, token, scope = 'local') {
  if (!validToken(token)) return true;
  try {
    const r = await supabase(env, '/auth/v1/logout?scope=' + scope, undefined, token);
    return r.ok || r.status === 401;
  } catch {
    return false;
  }
}

async function signIn(env, email, password) {
  const denied = () => reply('Check your owner email and password and try again.', 401);
  if (!password) return denied();

  const response = await supabase(env, '/auth/v1/token?grant_type=password', {
    email,
    password,
  });
  if (response.status === 429)
    return reply('Too many attempts. Please try again later.', 429);
  if (response.status >= 500) throw Error('Sign in unavailable');
  if (!response.ok) return denied();

  const { access_token: token, expires_in: lifetime } = await response.json();
  if (!validToken(token)) return denied();
  const seconds = Math.min(maxAgeSeconds, Math.floor(Number(lifetime)));
  if (!(seconds > 0) || (await permission(env, token)) !== 'owner') {
    await revoke(env, token);
    return denied();
  }
  // Do not store the refresh token. A new sign-in is required at expiry.
  return reply('Signed in.', 200, sessionCookie(token, seconds));
}

async function requestCode(env, email) {
  const response = await supabase(env, '/auth/v1/recover', { email });
  if (response.status === 429)
    return reply('Please wait before requesting another code.', 429);
  if (response.status >= 500) throw Error('Email delivery unavailable');
  // Avoid disclosing whether an address has a Supabase account.
  return reply('If your address is registered, check your email for a recovery code.');
}

async function setPassword(env, email, password, code, type) {
  if (password.length < 12)
    return reply('Choose a password with at least 12 characters.', 400);
  const invalid = () =>
    reply('This code is invalid or expired. Check the email and try again.', 400);
  if (typeof code !== 'string' || !/^\d{6,10}$/.test(code)) return invalid();
  const verified = await supabase(env, '/auth/v1/verify', { email, token: code, type });
  if (verified.status === 429)
    return reply('Too many attempts. Please try again later.', 429);
  if (verified.status >= 500) throw Error('Verification unavailable');
  if (!verified.ok) return invalid();

  const { access_token: token } = await verified.json();
  if (!validToken(token)) return invalid();

  // A valid invitation or recovery code alone never grants inventory privileges.
  let changed = false;
  try {
    if ((await permission(env, token)) !== 'owner') return invalid();
    const result = await supabase(env, '/auth/v1/user', { password }, token, 'PUT');
    if (!result.ok)
      return reply(
        'Could not set this password. Request a new recovery code and choose a different password.',
        400,
      );
    changed = true;
  } finally {
    await revoke(env, token, changed ? 'global' : 'local');
  }
  return reply(
    'Password saved. Sign in with your new password.',
    200,
    sessionCookie('', 0),
  );
}

export async function authEndpoint(req, env) {
  const path = new URL(req.url).pathname;
  if (path === '/api/auth/session' && req.method === 'GET') {
    const active = await ownerSession(req, env);
    const preview = !active && (await previewAllowed(req, env));
    return reply('', 200, undefined, { active, preview });
  }

  if (
    req.method !== 'POST' ||
    !sameOrigin(req) ||
    req.headers.get('X-Store-Auth') !== '1' ||
    req.headers.get('Content-Type')?.split(';')[0] !== 'application/json'
  ) {
    return reply('Invalid request.', 403);
  }

  if (path === '/api/auth/logout') {
    const revoked = await revoke(env, cookie(req));
    return reply(
      revoked
        ? 'Signed out.'
        : 'Signed out on this device. Remote sign-out could not be confirmed.',
      200,
      sessionCookie('', 0),
      { revoked },
    );
  }

  if (path === '/api/auth/preview') {
    if (!(await previewAllowed(req, env))) return reply('Preview is unavailable.', 403);
    return reply('Preview enabled.', 200, sessionCookie(previewMarker, maxAgeSeconds));
  }

  if (Number(req.headers.get('Content-Length')) > 4096)
    return reply('Request too large.', 413);
  const body = await req.json().catch(() => null);
  if (!body || typeof body.email !== 'string')
    return reply('Enter your email address.', 400);
  const email = body.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return reply('Enter a valid email address.', 400);
  }
  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length > 256) return reply('Use a password under 257 characters.', 400);

  switch (path) {
    case '/api/auth/login':
      return signIn(env, email, password);
    case '/api/auth/forgot':
      return requestCode(env, email);
    case '/api/auth/reset':
      return setPassword(env, email, password, body.code, 'recovery');
    case '/api/auth/activate':
      return setPassword(env, email, password, body.code, 'invite');
    default:
      return reply('Not found.', 404);
  }
}
