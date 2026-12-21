// Snapshot of the deterministic weekly aggregates from database/portfolio.sql.
const late = [7, 7, 7, 8, 5, 8, 6, 6, 6, 8, 6, 7];
function select(buttons, callback) {
  const all = document.querySelectorAll(buttons);
  all.forEach(
    (b) =>
      (b.onclick = () => {
        all.forEach((item) =>
          item.setAttribute("aria-pressed", String(item === b)),
        );
        callback(b);
      }),
  );
}
select("[data-kind]", (button) => {
  const kind = button.dataset.kind;
  document
    .querySelectorAll("article")
    .forEach((a) => (a.hidden = kind !== "all" && a.dataset.type !== kind));
});
select("[data-weeks]", (button) => {
  const weeks = Number(button.dataset.weeks);
  const tickets = weeks * 30;
  const values = late.slice(-weeks);
  document.querySelector("#count").textContent = tickets + " tickets";
  document.querySelector("#period").textContent = weeks + " weeks";
  document.querySelector("#rate").textContent =
    (100 * (1 - values.reduce((a, b) => a + b, 0) / tickets)).toFixed(1) + "%";
  const bars = document.querySelector("#bars");
  bars.replaceChildren(
    ...values.map((n, index) => {
      const bar = document.createElement("i");
      bar.style.height = n * 11 + "%";
      bar.title = "Week " + (13 - weeks + index) + " · " + n + " late replies";
      return bar;
    }),
  );
});
document.querySelector("[data-weeks]").click();
document.querySelector(".paws img").onerror = (e) => (e.target.hidden = true);

// Give every project a direct entry point from its cover.
document.querySelectorAll(".work article").forEach((card) => {
  const cover = card.querySelector(".visual");
  const link = document.createElement("a");
  link.className = "project-cover";
  link.href = card.querySelector("a").href;
  link.setAttribute(
    "aria-label",
    "Open " + card.querySelector("h3").textContent,
  );
  cover.replaceWith(link);
  link.append(cover);
});
const quote = document.querySelector(".fuel").closest("article");
const farm = document.querySelector(".farm").closest("article");
function previewButton(card, text, html) {
  const button = document.createElement("button");
  button.className = "preview";
  button.textContent = text;
  card.querySelector("p").after(button);
  const dialog = document.createElement("dialog");
  dialog.innerHTML =
    '<button class="dismiss" aria-label="Close">×</button>' + html;
  dialog.querySelector(".dismiss").onclick = () => dialog.close();
  document.body.append(dialog);
  button.onclick = () => dialog.showModal();
  return dialog;
}
const fuelDemo = previewButton(
  quote,
  "Try a fuel quote",
  `
  <h2>Fuel quote</h2><p>A web example of the desktop calculation. Prices are illustrative.</p>
  <form>
  <label>Litres<input type="number" min="0.01" max="1000" step="0.01" required value="20"></label>
  <label>Price per litre (R)<input type="number" min="0.01" max="1000" step="0.01" required value="22.50"></label>
  <label>Discount (R)<input type="number" min="0" step="0.01" required value="30"></label>
  <output aria-live="polite"></output><button type="reset">Reset example</button></form>`,
);
const form = fuelDemo.querySelector("form");
function updateQuote() {
  const [litres, price, discount] = Array.from(
    form.querySelectorAll("input"),
    (input) => input.valueAsNumber,
  );
  const amount = Math.round(litres * price * 100) - Math.round(discount * 100);
  form.querySelector("output").textContent = !form.checkValidity()
    ? "Check the quantities and prices."
    : amount < 0
      ? "Discount exceeds the subtotal."
      : "Total  R" + (amount / 100).toFixed(2);
}
form.oninput = updateQuote;
form.onreset = () => setTimeout(updateQuote, 0);
form.onsubmit = (e) => e.preventDefault();
updateQuote();
const farmDemo = previewButton(
  farm,
  "Follow a sample order",
  `
  <h2>FarmLink order</h2><p>A walkthrough of the two roles in the Android app. No order will be sent.</p>
  <small>Tomatoes · 2 kg</small><h3></h3><p aria-live="polite"></p>
  <button class="advance"></button>`,
);
const stages = [
  [
    "Student",
    "Choose produce from the marketplace and send the order to the farmer.",
    "Place order",
  ],
  [
    "Farmer",
    "The order is waiting in the farmer’s incoming orders.",
    "Accept order",
  ],
  [
    "Farmer",
    "Pack the two kilograms of tomatoes and update the order status.",
    "Mark ready",
  ],
  [
    "Student",
    "The order tracker now shows the tomatoes are ready.",
    "Start again",
  ],
];
let step = 0;
function advance() {
  const [role, description, action] = stages[step];
  farmDemo.querySelector("h3").textContent = role;
  farmDemo.querySelector("[aria-live]").textContent = description;
  farmDemo.querySelector(".advance").textContent = action;
  step = (step + 1) % stages.length;
}
farmDemo.querySelector(".advance").onclick = advance;
advance();
