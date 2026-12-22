// Keep the six main projects in view and let visitors explore the smaller tools.
const filters = document.querySelectorAll("[data-kind]");
const projects = document.querySelectorAll(".work article");
function choose(kind) {
  let count = 0;
  filters.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === kind)));
  projects.forEach((card) => {
    const tool = card.hasAttribute("data-tool");
    const show =
      kind === "all" ? !tool : kind === "tools" ? tool : card.dataset.type === kind;
    card.hidden = !show;
    if (show) count++;
  });
  document.getElementById("filterStatus").textContent = count + " projects shown";
}
filters.forEach((b) => (b.onclick = () => choose(b.dataset.kind)));
document.getElementById("openTools").onclick = () => choose("tools");
document.querySelector("[data-info]").onclick = () =>
  document.getElementById("privacy").showModal();
document.querySelector("[data-copy]").onclick = async (e) => {
  const address = document.querySelector(".email").href.slice(7),
    button = e.currentTarget;
  try {
    await navigator.clipboard.writeText(address);
    button.textContent = "Email copied";
    setTimeout(() => (button.textContent = "Copy email address"), 1800);
  } catch {
    window.prompt("Copy the email address", address);
  }
};

// The browser walkthroughs use example data and never write to a real order.
const quote = document.querySelector(".fuel").closest("article");
const farm = document.querySelector(".farm").closest("article");
function previewButton(card, text, html) {
  const button = document.createElement("button");
  button.className = "preview";
  button.textContent = text;
  card.querySelector(".links").prepend(button);
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", card.querySelector("h3").textContent);
  dialog.innerHTML =
    '<button aria-label="Close" class="dismiss" aria-label="Close">×</button>' + html;
  dialog.querySelector(".dismiss").onclick = () => dialog.close();
  document.body.append(dialog);
  button.onclick = () => {
    if (card === farm) {
      step = 0;
      advance();
    }
    dialog.showModal();
  };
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
  ["Farmer", "The order is waiting in the farmer’s incoming orders.", "Accept order"],
  ["Farmer", "Pack the two kilograms of tomatoes and update the order status.", "Mark ready"],
  ["Student", "The order tracker now shows the tomatoes are ready.", "Start again"],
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
