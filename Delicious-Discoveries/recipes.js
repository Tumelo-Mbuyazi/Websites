const liked = (r) => state.liked?.includes(r.id);
const photo = (r) =>
  `<img class="cover" alt="${r.title}" src="images/${encodeURIComponent(r.image)}">`;
function render() {
  const list = selectItems(recipes).filter(
    (r) => r.time <= Number($("#minutes").value) && (!savedOnly || liked(r)),
  );
  display(
    list,
    (r) => `<article>${photo(r)}<div class="pad">
    <small>${r.type} · ${r.time} min</small><h3>${r.title}</h3><p>${notes[r.id][0]}</p><small>Prep ${notes[r.id][1]} min · Cook & rest ${r.time - notes[r.id][1]} min · ${r.servings} portions</small>
    <div class="row"><button data-open="${r.id}">View recipe</button>
    <button class="secondary" data-like="${r.id}" aria-pressed="${!!liked(r)}">${liked(r) ? "♥ Saved" : "♡ Save"}</button></div></div></article>`,
    list.length +
      " recipes · " +
      (session
        ? "Favourites linked to your account"
        : "Guest favourites stay on this device"),
  );
  if (savedOnly && !state.liked?.length)
    $("#status").textContent =
      "No favourites yet. Show all recipes to save one.";
}
function openRecipe(r, size = 1) {
  show(
    r.title,
    `<small>${r.time} minutes · ${r.id === "muffins" ? "Makes" : "Serves"} ${r.servings * size}</small>${photo(r)}
    <label>Batch size<select id="batch">${[0.5, 1, 2, 3].map((n) => "<option " + (size === n ? "selected" : "") + ' value="' + n + '">' + n + " × (" + n * r.servings + " portions)</option>").join("")}</select></label><h3>Ingredients</h3>${portions(
      r,
      size,
    )
      .map((i) => '<label><input type="checkbox"> ' + i + "</label>")
      .join("")}
    <h3>Method</h3><ol>${r.steps.map((s) => "<li>" + s + "</li>").join("")}</ol><button>Print recipe</button>`,
  );
  $("#batch").onchange = (e) => openRecipe(r, Number(e.target.value));
  $("#details button").onclick = () => window.print();
  details.insertAdjacentHTML(
    "beforeend",
    ' <button id="addList" class="secondary">Add to shopping list</button> <button id="cook">Cook step by step</button>',
  );
  $("#addList").onclick = () => addToList(r, size);
  $("#cook").onclick = () => cook(r, 0, size);
  history.replaceState(null, "", "#" + r.id);
}
modal.onclose = () => history.replaceState(null, "", location.pathname);
cards.onclick = (e) => {
  if (e.target.dataset.like) bookmark(e.target.dataset.like, e.target);
  const r = recipes.find((item) => item.id === e.target.dataset.open);
  if (r) openRecipe(r);
};
$("#primary").onclick = () =>
  openRecipe(recipes[Math.floor(Math.random() * recipes.length)]);
$("#saved").onclick = () => savedView("Favourites");
$("#guide").insertAdjacentHTML(
  "beforeend",
  '<button class="secondary" id="about">About & feedback</button>',
);
$("#about").onclick = () =>
  show(
    "Delicious Discoveries",
    '<p>A collection of six recipes by Tumelo Mbuyazi for practising web development. Save favourites on this device without signing up.</p><a href="https://github.com/Tumelo-Mbuyazi/Websites/issues/new">Send project feedback via GitHub ↗</a>',
  );
const initial = recipes.find((item) => item.id === location.hash.slice(1));
if (initial)
  window.addEventListener("DOMContentLoaded", () => openRecipe(initial));
else if (location.hash === "#profile")
  show(
    "Your recipe box",
    "<p>No account needed. Select Save on a recipe to keep it in Favourites on this browser.</p>",
  );
else if (["#contact", "#feedback", "#about"].includes(location.hash))
  $("#about").click();
render();

function cook(recipe, index, size) {
  const last = index === recipe.steps.length - 1;
  show(
    recipe.title,
    `<small>Step ${index + 1} of ${recipe.steps.length}</small>
    <progress value="${index + 1}" max="${recipe.steps.length}"></progress>
    <p>${recipe.steps[index]}</p><div class="row"><button id="backStep" class="secondary">${index ? "Previous" : "Ingredients"}</button><button id="nextStep">${last ? "Finish" : "Next step"}</button></div>`,
  );
  $("#backStep").onclick = () =>
    index ? cook(recipe, index - 1, size) : openRecipe(recipe, size);
  $("#nextStep").onclick = () =>
    last ? modal.close() : cook(recipe, index + 1, size);
}
