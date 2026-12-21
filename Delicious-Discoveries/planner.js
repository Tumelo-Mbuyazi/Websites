function listKey() {
  return "dd-list-" + (session?.id || "guest");
}
function readBasket() {
  try {
    return JSON.parse(localStorage.getItem(listKey())) || {};
  } catch {
    return {};
  }
}
function storeBasket(data) {
  try {
    localStorage.setItem(listKey(), JSON.stringify(data));
    return true;
  } catch {
    notice("This browser cannot save your list.");
    return false;
  }
}
function addToList(r, size) {
  const data = readBasket();
  setBatch(data, r.id, size);
  if (storeBasket(data)) showBasket();
}
function showBasket() {
  history.replaceState(null, "", location.pathname);
  const data = readBasket();
  const selected = recipes.filter((r) => Array.isArray(data[r.id]));
  if (!selected.length)
    return show(
      "Shopping list",
      "<p>Open a recipe and choose Add to shopping list. Your list stays on this device.</p>",
    );
  show(
    "Shopping list",
    selected
      .map(
        (r) => `<h3>${r.title}</h3>
    ${portions(r, data.sizes?.[r.id] ?? 1)
      .map(
        (i, n) =>
          `<label><input type="checkbox" data-recipe="${r.id}" value="${n}" ${data[r.id].includes(n) ? "checked" : ""}> ${i}</label>`,
      )
      .join("")}
    <button class="secondary" data-drop="${r.id}">Remove recipe</button><hr>`,
      )
      .join("") + '<button id="printList">Print list</button>',
  );
  details.querySelectorAll("[data-recipe]").forEach(
    (box) =>
      (box.onchange = () => {
        const key = box.dataset.recipe,
          n = Number(box.value);
        data[key] = box.checked
          ? [...data[key], n]
          : data[key].filter((i) => i !== n);
        storeBasket(data);
      }),
  );
  details.querySelectorAll("[data-drop]").forEach(
    (b) =>
      (b.onclick = () => {
        delete data[b.dataset.drop];
        if (storeBasket(data)) showBasket();
      }),
  );
  $("#printList").onclick = () => window.print();
}
$("#basket").onclick = showBasket;
// Store the plan separately from account bookmarks. A slot represents one batch.
const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const journalKey = "kitchen-v1-" + (session?.id || "guest");
let journal = {};
try {
  journal = JSON.parse(localStorage.getItem(journalKey)) || {};
} catch {}
function saveKitchen() {
  try {
    localStorage.setItem(journalKey, JSON.stringify(journal));
  } catch {
    notice("Storage unavailable. Changes will last until refresh.");
  }
}
function portions(recipe, multiplier) {
  const fractions = { "½": 0.5, "¼": 0.25 };
  return recipe.ingredients.map((line) =>
    line.replace(/^(\d+|½|¼)/, (quantity) =>
      String((fractions[quantity] ?? Number(quantity)) * multiplier),
    ),
  );
}
function planWeek() {
  show(
    "This week’s menu",
    "<p>Choose one dish per day. Repeated meals count as separate batches. Your plan stays on this device.</p>" +
      days
        .map(
          (day) =>
            `<label>${day}<select data-day="${day}"><option value="">No meal planned</option>${recipes.map((r) => `<option value="${r.id}" ${journal[day] === r.id ? "selected" : ""}>${r.title} · ${r.servings} portions</option>`).join("")}</select></label>`,
        )
        .join("") +
      '<button id="planList">Add week to shopping list</button><p>Replaces quantities for planned dishes and keeps other dishes.</p>',
  );
  details.querySelectorAll("[data-day]").forEach(
    (field) =>
      (field.onchange = () => {
        journal[field.dataset.day] = field.value;
        saveKitchen();
      }),
  );
  $("#planList").onclick = () => {
    const data = readBasket();
    const meals = days.map((day) => journal[day]).filter(Boolean);
    if (!meals.length) return notice("Choose a meal first.");
    for (const id of new Set(meals))
      setBatch(data, id, meals.filter((meal) => meal === id).length);
    if (storeBasket(data)) showBasket();
  };
}
// A changed batch size requires checking the amounts again.
function setBatch(data, id, size) {
  data.sizes ??= {};
  if ((data.sizes[id] ?? 1) !== size) data[id] = [];
  data[id] ??= [];
  data.sizes[id] = size;
}
$("#plan").onclick = planWeek;
$("#minutes").onchange = render;
$("#clear").addEventListener("click", () => {
  $("#minutes").value = "90";
  render();
});
$("#find").onclick = () => {
  if (savedOnly) $("#saved").click();
  $("#browse").scrollIntoView();
};
search.onkeydown = (e) => {
  if (e.key === "Enter") $("#find").click();
};
