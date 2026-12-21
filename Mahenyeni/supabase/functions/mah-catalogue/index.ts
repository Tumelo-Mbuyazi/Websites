// Supabase Edge Function. Only the store backend holds the matching random token.
const expected = Deno.env.get('MAH_TOKEN_DIGEST') || '';
const error = (status: number) =>
  Response.json({ error: 'Request unavailable' }, { status });
Deno.serve(async (req) => {
  if (req.method !== 'POST') return error(405);

  // Validate the store token before looking up database credentials.
  if (!/^[0-9a-f]{64}$/.test(expected)) return error(503);
  const token = req.headers.get('x-store-token') || '';
  if (!/^[0-9a-f]{64}$/.test(token)) return error(401);
  const digest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)),
  );
  let mismatch = 0;
  for (let i = 0; i < 32; i++)
    mismatch |= digest[i] ^ Number.parseInt(expected.slice(2 * i, 2 * i + 2), 16);
  if (mismatch !== 0) return error(401);
  try {
    const { method, params } = await req.json();
    if (
      ![
        'catalogue',
        'save',
        'settings',
        'configure',
        'preview',
        'orders',
        'inventory',
      ].includes(method)
    )
      return error(400);

    // Support both the current secret key and projects that still use the legacy key.
    const modern = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default;
    const key = modern || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!key) return error(503);
    const headers = new Headers({ 'Content-Type': 'application/json', apikey: key });
    if (!modern) headers.set('Authorization', 'Bearer ' + key);
    const response = await fetch(
      Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/mahenyeni_' + method,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(params),
        redirect: 'error',
      },
    );
    if (!response.ok) {
      console.error('Inventory RPC status', response.status);
      return error(502);
    }
    return Response.json(await response.json(), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return error(503);
  }
});
