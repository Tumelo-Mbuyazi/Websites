import { get, ledger, download, safe } from "../shared/js/ledger.js";
import { plan } from "./plan.js";
const money = (c) => "R" + (c / 100).toFixed(2);
const book = ledger("stockrun-v1", { budget: 50000, products: [] }, render);
const samples = [
  { name: "Long-life milk 1 L", stock: 2, target: 20, pack: 6, cost: 9600 },
  { name: "Maize meal 2.5 kg", stock: 0, target: 12, pack: 4, cost: 13600 },
  { name: "Laundry soap", stock: 9, target: 15, pack: 6, cost: 6600 },
];

// The shelf filter never changes the purchasing plan.
function renderShelf() {
  const { products } = book.read();
  const query = get("search").value.trim().toLowerCase(),
    level = get("level").value;
  get("find").hidden = !products.length;
  const rows = products
    .map((p, i) => {
      if (
        !p.name.toLowerCase().includes(query) ||
        (level === "low" && p.stock >= p.target) ||
        (level === "zero" && p.stock !== 0)
      )
        return "";
      return `<article>
    <div class="row"><h3>${safe(p.name)}</h3><strong>${p.stock} / ${p.target} units</strong></div>
    <progress aria-label="Shelf stock" max="${p.target}" value="${p.stock}"></progress>
    <p>${money(p.cost)} per pack of ${p.pack} · ${money(p.cost / p.pack)} each</p>
    <div class="actions"><button data-sell="${i}" ${p.stock ? "" : "disabled"}>Sold one</button>
    <button data-receive="${i}">Receive pack</button><button data-edit="${i}">Edit</button>
    <button data-remove="${i}">Remove</button></div></article>`;
    })
    .join("");
  get("records").innerHTML = products.length
    ? rows || "<p>No matching products. Try another name or stock level.</p>"
    : `<div class="empty"><img width="60" src="mark.svg" alt=""><h3>Start with your first product</h3>
 <p>Enter a shelf count, target quantity and wholesale price. Or practise with milk, maize meal and soap.</p><button id="demo">Try sample shop</button></div>`;
  if (!products.length)
    get("demo").onclick = () => book.save({ ...book.read(), products: samples });
}
get("search").oninput = get("level").onchange = renderShelf;

function render({ products, budget, trips = [] }) {
  get("budget").value = (budget / 100).toFixed(2);
  get("summary").textContent = products.length
    ? products.length +
      " products · " +
      products.filter((p) => p.stock < p.target).length +
      " below target · " +
      products.filter((p) => p.stock === 0).length +
      " sold out"
    : "";
  renderShelf();
  const { lines, remaining, spent } = plan(products, budget);
  get("spent").value = budget ? (spent * 100) / budget : 0;
  get("result").innerHTML = `<ul>${
    lines
      .map(
        (p) =>
          `<li><div>${safe(p.name)}<small>${p.buy} of ${p.need} packs</small></div><b>${money(p.buy * p.cost)}</b></li>`,
      )
      .join("") ||
    (products.length
      ? "All shelves are at target."
      : "Add a product to calculate your first list.")
  }</ul>
 <h3>${money(spent)} to spend</h3>
 <p>${money(remaining)} left · ${lines.reduce((n, p) => n + p.need - p.buy, 0)} packs deferred</p>`;
  get("csv").disabled = !lines.length;
  get("csv").onclick = () =>
    download("stockrun", [
      ["Product", "Packs to buy", "Units per pack", "Cost ZAR", "Deferred packs"],
      ...lines.map((p) => [
        p.name,
        p.buy,
        p.pack,
        ((p.cost * p.buy) / 100).toFixed(2),
        p.need - p.buy,
      ]),
    ]);
  get("receive").disabled = !spent;
  get("receive").onclick = () => review(lines, remaining, spent);
  get("receipts").innerHTML =
    trips
      .map(
        (
          t,
        ) => `<details><summary>${new Date(t.time).toLocaleString("en-ZA")} · ${money(t.spent)}</summary>
 <ul>${t.items.map((item) => `<li>${item.buy} × ${safe(item.name)} <b>${money(item.buy * item.cost)}</b></li>`).join("")}</ul></details>`,
      )
      .join("") || "<p>Recorded purchases will appear here.</p>";
  get("tripCSV").disabled = !trips.length;
  get("tripCSV").onclick = () =>
    download("stockrun-trips", [
      ["Date", "Product", "Packs", "Units", "Cost ZAR"],
      ...trips.flatMap((t) =>
        t.items.map((x) => [
          new Date(t.time).toISOString(),
          x.name,
          x.buy,
          x.buy * x.pack,
          ((x.cost * x.buy) / 100).toFixed(2),
        ]),
      ),
    ]);
}

// Save the purchase, remaining cash and all new counts in one undoable change.
function review(lines, remaining, spent) {
  const current = book.read();
  const items = lines
    .filter((p) => p.buy)
    .map(({ name, buy, pack, cost }) => ({ name, buy, pack, cost }));
  get("confirmItems").innerHTML =
    `<ul>${items.map((p) => `<li>${safe(p.name)}<strong>+${p.buy * p.pack} units</strong></li>`).join("")}</ul><b>Spend ${money(spent)} · ${money(remaining)} left</b>`;
  get("back").onclick = () => get("review").close();
  get("buy").onclick = () => {
    const products = current.products.map((p) => {
      const added = items.find((x) => x.name === p.name);
      return added ? { ...p, stock: p.stock + added.buy * added.pack } : p;
    });
    const trips = [{ time: Date.now(), items, spent }, ...(current.trips || [])];
    if (book.save({ products, budget: remaining, trips })) {
      get("review").close();
      get("note").textContent = "Trip saved. Stock and remaining cash updated.";
    } else get("review").close();
  };
  get("review").showModal();
}

get("budget").onchange = (e) => {
  if (e.target.value && e.target.checkValidity())
    book.save({ ...book.read(), budget: Math.round(e.target.value * 100) });
  else {
    e.target.value = book.read().budget / 100;
    get("note").textContent =
      "Budget unchanged. Use a non-negative amount with up to two decimals.";
  }
};
function edit(index) {
  const { products } = book.read(),
    form = get("form");
  form.reset();
  if (products[index])
    for (const [key, value] of Object.entries(products[index]))
      form.elements[key].value = key === "cost" ? value / 100 : value;
  form.onsubmit = (e) => {
    e.preventDefault();
    const item = Object.fromEntries(new FormData(form));
    item.name = item.name.trim();
    if (
      !item.name ||
      products.some((p, i) => i !== index && p.name.toLowerCase() === item.name.toLowerCase())
    )
      return (get("warning").textContent = "Enter a unique product name.");
    get("search").value = "";
    get("level").value = "";
    for (const key of ["stock", "target", "pack"]) item[key] = Number(item[key]);
    item.cost = Math.round(item.cost * 100);
    const next = products.slice();
    next[index] = item;
    if (book.save({ ...book.read(), products: next })) get("edit").close();
  };
  get("warning").textContent = "";
  get("edit").showModal();
}
get("add").onclick = () => edit(book.read().products.length);
get("records").onclick = (e) => {
  const [action, index] = Object.entries(e.target.dataset)[0] || [];
  if (!action) return;
  const products = book.read().products.slice(),
    item = products[index];
  if (action === "edit") return edit(Number(index));
  if (action === "remove") {
    if (!confirm("Remove " + item.name + " from your shelf?")) return;
    products.splice(index, 1);
  } else
    products[index] = {
      ...item,
      stock: item.stock + (action === "sell" ? -1 : item.pack),
    };
  book.save({ ...book.read(), products });
};
render(book.read());
