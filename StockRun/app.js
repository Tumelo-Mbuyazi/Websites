import { get, ledger, download, safe } from "../shared/js/ledger.js";
import { plan } from "./plan.js";
const money = (c) => "R" + (c / 100).toFixed(2);
const book = ledger("stockrun-v1", { budget: 50000, products: [] }, render);
const samples = [
  { name: "Long-life milk 1 L", stock: 2, target: 20, pack: 6, cost: 9600 },
  { name: "Maize meal 2.5 kg", stock: 0, target: 12, pack: 4, cost: 13600 },
  { name: "Laundry soap", stock: 9, target: 15, pack: 6, cost: 6600 },
];
function render({ products, budget }) {
  get("budget").value = (budget / 100).toFixed(2);
  get("records").innerHTML =
    products
      .map(
        (p, i) =>
          `<article><div class="row"><h3>${safe(p.name)}</h3><strong>${p.stock} / ${p.target} units</strong></div><p>${money(p.cost)} per pack of ${p.pack} · ${money(p.cost / p.pack)} per unit</p><div class="actions"><button data-sell="${i}" ${p.stock ? "" : "disabled"}>Sold one</button><button data-receive="${i}">Receive pack</button><button data-edit="${i}">Edit</button><button data-remove="${i}">Remove</button></div></article>`,
      )
      .join("") ||
    '<div class="empty"><h3>Count your first product</h3><p>Enter the units on hand, your target and the supplier’s pack price. Or try three sample products with a R500 budget.</p><button id="demo">Try sample shop</button></div>';
  if (!products.length)
    get("demo").onclick = () => book.save({ budget: 50000, products: samples });
  const { lines, remaining, spent } = plan(products, budget);
  get("result").innerHTML =
    "<ul>" +
    lines
      .map(
        (p) =>
          `<li>${safe(p.name)}<br><b>${p.buy} of ${p.need} packs · ${money(p.buy * p.cost)}</b></li>`,
      )
      .join("") +
    "</ul><h3>" +
    money(spent) +
    " to spend</h3><p>" +
    money(remaining) +
    " left · " +
    lines.reduce((n, p) => n + p.need - p.buy, 0) +
    " packs deferred</p>";
  get("csv").disabled = !lines.length;
  get("csv").onclick = () =>
    download("stockrun", [
      [
        "Product",
        "Packs to buy",
        "Units per pack",
        "Cost ZAR",
        "Deferred packs",
      ],
      ...lines.map((p) => [
        p.name,
        p.buy,
        p.pack,
        ((p.cost * p.buy) / 100).toFixed(2),
        p.need - p.buy,
      ]),
    ]);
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
      products.some(
        (p, i) =>
          i !== index && p.name.toLowerCase() === item.name.toLowerCase(),
      )
    )
      return (get("warning").textContent = "Enter a unique product name.");
    for (const key of ["stock", "target", "pack"])
      item[key] = Number(item[key]);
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
  if (action === "remove") products.splice(index, 1);
  else
    products[index] = {
      ...item,
      stock: item.stock + (action === "sell" ? -1 : item.pack),
    };
  book.save({ ...book.read(), products });
};
render(book.read());
