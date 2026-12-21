"use strict";
const $ = (selector) => document.querySelector(selector);
const modal = $("dialog"),
  details = $("#details"),
  cards = $("#cards");
const search = $("#search"),
  filter = $("#filter");
const namespace = "tm.2026." + document.body.className;
let state = {};
try {
  state = JSON.parse(localStorage.getItem(namespace)) || {};
} catch {}
function persist() {
  if (session) return;
  try {
    localStorage.setItem(namespace, JSON.stringify(state));
  } catch {
    $("footer").firstChild.textContent =
      "Storage unavailable. Changes last until refresh.";
  }
}
function escapeText(value) {
  const node = document.createElement("div");
  node.textContent = String(value);
  return node.innerHTML.replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
function show(title, html) {
  $("#heading").textContent = title;
  details.innerHTML = html;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  $(".close").focus();
}
$(".close").onclick = () => modal.close();
function selectItems(list) {
  const query = search.value.toLowerCase().trim();
  document
    .querySelectorAll("#quick button")
    .forEach((b, i) =>
      b.setAttribute("aria-pressed", String(i === filter.selectedIndex)),
    );
  const sort = $("#sort").selectedIndex;
  const field = { jobs: "budget", food: "time", dogs: "age" }[
    document.body.className
  ];
  const direction = (sort === 1 ? 1 : -1) * (field === "budget" ? -1 : 1);
  const result = list.filter(
    (item) =>
      (!filter.selectedIndex || item.type === filter.value) &&
      [
        item.title,
        item.name,
        item.area,
        item.type,
        item.description,
        item.bio,
        ...(item.ingredients || []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
  );
  return sort
    ? result.sort((a, b) => direction * (a[field] - b[field]))
    : result;
}
function display(list, template, label) {
  $("#status").textContent = list.length
    ? label
    : "No matches. Reset filters to see everything.";
  cards.innerHTML = list.map(template).join("");
}
function toggle(key, id) {
  const values = new Set(state[key]);
  if (values.has(id)) values.delete(id);
  else values.add(id);
  state[key] = [...values];
  persist();
  render();
}
let savedOnly = false;
function savedView(label) {
  savedOnly = !savedOnly;
  $("#saved").textContent = savedOnly ? "Show all" : label;
  $("#saved").setAttribute("aria-pressed", String(savedOnly));
  render();
}
search.oninput = filter.onchange = () => render();
$("#clear").onclick = () => {
  search.value = "";
  filter.selectedIndex = 0;
  $("#sort").selectedIndex = 0;
  if (savedOnly)
    $(document.body.className === "jobs" ? "#pins" : "#saved").click();
  else render();
};

const app = document.body.className;
const account = $("#account");
let ready = !session;
if (session) state = {};
function notice(message) {
  const target = modal.open ? details : $("#status");
  if (target === details) {
    details.querySelector(".error")?.remove();
    const p = document.createElement("p");
    p.className = "error";
    p.setAttribute("role", "alert");
    p.textContent = message;
    details.prepend(p);
  } else target.textContent = message;
}
async function run(action, button) {
  if (button?.disabled) return;
  if (button) button.disabled = true;
  try {
    await action();
  } catch (e) {
    notice(e.message || "Connection interrupted. Please retry.");
  } finally {
    if (button) button.disabled = false;
  }
}
function signIn(create = false) {
  show(
    create ? "Create demo account" : "Sign in",
    `<p>One account for all three apps. Use a unique demo password. There is no email recovery. Guest saves stay separate.</p>
    <form><label>Username<input name="handle" autocomplete="username" required pattern="[a-zA-Z0-9_]{4,24}" title="4–24 letters, numbers or underscores"></label>
    <label>Password<input name="password" type="password" autocomplete="${create ? "new-password" : "current-password"}" minlength="12" maxlength="72" required placeholder="12 or more characters"></label>
    <button>${create ? "Create account" : "Sign in"}</button>
    <button type="button" class="secondary" id="switch">${create ? "Already registered?" : "Create account"}</button></form>`,
  );
  $("#switch").onclick = () => signIn(!create);
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const form = e.target;
    const handle = form.elements.handle.value.toLowerCase(),
      password = form.elements.password.value;
    run(async () => {
      if (create)
        await request("/functions/v1/register", "POST", { handle, password });
      const res = await request("/auth/v1/token?grant_type=password", "POST", {
        email: handle + "@accounts.portfolio.invalid",
        password,
      });
      sessionStorage.setItem(
        "tm-session",
        JSON.stringify({
          handle,
          id: res.user.id,
          token: res.access_token,
          until: Date.now() + res.expires_in * 1000,
        }),
      );
      location.replace("./");
    }, form.querySelector("button"));
  };
}
account.onclick = () => {
  if (!session) return signIn();
  show(
    "My account",
    "<p>Signed in as <strong>" +
      escapeText(session.handle) +
      '</strong>. Your sign-in lasts for this tab until the session expires.</p><button id="logout">Sign out</button>',
  );
  $("#logout").onclick = async () => {
    try {
      await request("/auth/v1/logout?scope=local", "POST");
    } catch {
    } finally {
      forgetSession();
      location.replace("./");
    }
  };
};
async function syncData() {
  if (!session) return;
  account.textContent = "My account";
  if (app === "jobs") await loadBoard();
  else {
    const rows = await db("bookmarks?select=item&app=eq." + app);
    state.liked = rows.map((r) => r.item);
  }
  ready = true;
  render();
}
async function bookmark(id, button) {
  if (!session) return toggle("liked", id);
  await run(async () => {
    if (!ready) await syncData();
    if (state.liked.includes(id))
      await db(
        "bookmarks?app=eq." + app + "&item=eq." + encodeURIComponent(id),
        "DELETE",
      );
    else await db("bookmarks", "POST", { app, item: id });
    await syncData();
  }, button);
}
window.addEventListener("DOMContentLoaded", () => {
  if (session) run(syncData);
});
