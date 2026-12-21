// Browser-safe project identifiers. The JWT is the public anon key required by the Edge gateway.
const endpoint = "https://netommbzousyupxcwilz.supabase.co";
const publicKey = "sb_publishable_jtD8HgGpFdWY8pEiPo0nKg_fZDWzijh";
const gatewayAnon =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5ldG9tbWJ6b3VzeXVweGN3aWx6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc3OTMyMDcsImV4cCI6MjExMzM2OTIwN30.lQ55AU5ESy7yZJNqIUkGAVa9xCdYD-hUOY7b21O064o";
let session;
try {
  session = JSON.parse(sessionStorage.getItem("tm-session"));
} catch {}
function forgetSession() {
  session = null;
  try {
    sessionStorage.removeItem("tm-session");
  } catch {}
}
if (session && session.until < Date.now()) forgetSession();
async function request(path, method = "GET", payload) {
  const edge = path.startsWith("/functions/");
  const headers = {
    "Content-Type": "application/json",
    apikey: edge ? gatewayAnon : publicKey,
  };
  if (edge) headers.Authorization = "Bearer " + gatewayAnon;
  else if (session && !path.startsWith("/auth/v1/token"))
    headers.Authorization = "Bearer " + session.token;
  const response = await fetch(endpoint + path, {
    method,
    headers,
    body: payload === undefined ? undefined : JSON.stringify(payload),
    signal: AbortSignal.timeout(16000),
  });
  const data = await response.text();
  if (!response.ok) {
    if (response.status === 401 && session) {
      forgetSession();
      location.reload();
    }
    if (edge && (response.status === 400 || response.status === 429))
      throw Error(JSON.parse(data).message);
    if (path.startsWith("/auth/"))
      throw Error("Check your username and password or try again later.");
    throw Error("Unable to save or load data. Please retry.");
  }
  return data ? JSON.parse(data) : null;
}
const db = (path, method, body) => request("/rest/v1/" + path, method, body);
