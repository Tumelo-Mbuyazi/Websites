const recipes = [
  ['chicken','Grilled chicken','Main',50,'grilled chicken.jpg',4,
    ['4 boneless chicken breasts','2 tbsp olive oil','2 cloves garlic, minced','1 tbsp lemon juice','1 tsp each paprika and salt','½ tsp black pepper'],
    ['Mix the oil, garlic, lemon juice and seasonings. Coat the chicken and refrigerate for 30 minutes.','Heat the grill to medium-high. Discard used marinade.','Grill for about 6–8 minutes per side, until the thickest part reaches 74°C. Rest for five minutes.']],
  ['muffins','Chocolate banana muffins','Baking',35,'Chocolate-Banana-Muffins.jpg',12,
    ['3 ripe bananas','180 g flour','50 g cocoa powder','1 tsp each baking powder and bicarbonate of soda','¼ tsp salt','150 g sugar','120 ml vegetable oil','2 eggs','1 tsp vanilla extract','120 ml milk'],
    ['Heat the oven to 175°C. Line a 12-hole muffin tray.','Mash the bananas. Whisk in the oil, eggs, vanilla, milk and sugar.','Sift the dry ingredients together and fold into the wet mixture just until combined.','Divide between the cases. Bake for 20–25 minutes, until a skewer comes out clean. Cool on a rack.']],
  ['tomato','Creamy tomato pasta bake','Main',40,'creamy tomato paste bake.png',4,
    ['300 g short pasta','400 g chopped tomatoes','2 garlic cloves, minced','1 tbsp olive oil','100 ml cream','100 g grated mozzarella'],
    ['Heat the oven to 200°C. Cook the pasta for two minutes less than the packet instructions. Drain.','Soften garlic in oil, stir in tomatoes and simmer for ten minutes. Add the cream.','Toss with pasta, transfer to a baking dish and top with cheese. Bake for 15 minutes until bubbling.']],
  ['spinach','Creamy garlic spinach','Side',15,'spinach.png',2,
    ['300 g fresh spinach','1 tbsp butter','1 garlic clove, minced','60 ml cream','Pinch of nutmeg'],
    ['Wash and drain the spinach. Melt butter and gently cook the garlic for one minute.','Add spinach in batches. Cook until wilted and excess water evaporates.','Stir in cream and nutmeg. Simmer until thickened and season to taste.']],
  ['steak','Pan-seared steak','Main',25,'steak.png',2,
    ['2 sirloin steaks','1 tbsp cooking oil','1 tbsp butter','2 crushed garlic cloves','Salt and pepper'],
    ['Pat steaks dry and season on both sides. Heat the oil in a heavy pan.','Sear both sides, then lower the heat. Add butter and garlic and baste until the centre reaches at least 63°C.','Rest at least three minutes before slicing across the grain.']],
  ['lasagna','Vegetable lasagne','Main',60,'pasta.png',4,
    ['8 fresh lasagne sheets','2 diced courgettes','200 g sliced mushrooms','500 ml tomato passata','250 g ricotta','100 g grated mozzarella','1 tbsp olive oil'],
    ['Heat the oven to 190°C. Sauté the vegetables in olive oil until tender. Add the passata and season.','Layer sauce, sheets and ricotta in a baking dish. Finish with sauce and mozzarella.','Cover and bake for 25 minutes. Uncover and bake for 15 minutes more, until the pasta is tender. Rest for five minutes.']]
].map(([id,title,type,time,image,servings,ingredients,steps])=>({id,title,type,time,image,servings,ingredients,steps}));
const liked = r => state.liked?.includes(r.id);
const photo = r => `<img class="cover" alt="${r.title}" src="images/${encodeURIComponent(r.image)}">`;
function render() {
  const list = selectItems(recipes).filter(r => !savedOnly || liked(r));
  display(list, r => `<article>${photo(r)}<div class="pad">
    <small>${r.type} · ${r.time} min</small><h3>${r.title}</h3>
    <div class="row"><button data-open="${r.id}">View recipe</button>
    <button class="secondary" data-like="${r.id}" aria-pressed="${!!liked(r)}">${liked(r)?'♥ Saved':'♡ Save'}</button></div></div></article>`,
    list.length+' recipes · '+(session?'Favourites linked to your account':'Guest favourites stay on this device'));
  if (savedOnly && !state.liked?.length) $('#status').textContent='No favourites yet. Show all recipes to save one.';
}
function openRecipe(r) {
  show(r.title,`<small>${r.time} minutes · ${r.id==='muffins'?'Makes':'Serves'} ${r.servings}</small>${photo(r)}
    <h3>Ingredients</h3>${r.ingredients.map(i=>'<label><input type="checkbox"> '+i+'</label>').join('')}
    <h3>Method</h3><ol>${r.steps.map(s=>'<li>'+s+'</li>').join('')}</ol><button>Print recipe</button>`);
  $('#details button').onclick = () => window.print();
  history.replaceState(null,'','#'+r.id);
}
modal.onclose = () => history.replaceState(null,'',location.pathname);
cards.onclick = e => {
  if (e.target.dataset.like) bookmark(e.target.dataset.like,e.target);
  const r = recipes.find(item=>item.id === e.target.dataset.open);
  if (r) openRecipe(r);
};
$('#primary').onclick = () => openRecipe(recipes[Math.floor(Math.random()*recipes.length)]);
$('#saved').onclick = () => savedView('Favourites');
$('footer').insertAdjacentHTML('afterbegin','<button class="secondary" id="about">About & feedback</button>');
$('#about').onclick = () => show('Delicious Discoveries','<p>A collection of six recipes by Tumelo Mbuyazi for practising web development. Save favourites on this device without signing up.</p><a href="https://github.com/Tumelo-Mbuyazi/Websites/issues/new">Send project feedback via GitHub ↗</a>');
const initial = recipes.find(item=>item.id === location.hash.slice(1));
if (initial) openRecipe(initial);
else if (location.hash === '#profile') show('Your recipe box','<p>No account needed. Select Save on a recipe to keep it in Favourites on this browser.</p>');
else if (location.hash) $('#about').click();
render();
