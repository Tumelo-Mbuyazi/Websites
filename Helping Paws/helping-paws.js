const dogs = [
  {name:'Buddy',type:'Medium',age:2,photo:'1552053831-71594a27632d',bio:'A playful mixed breed who likes long walks and games of fetch.'},
  {name:'Luna',type:'Small',age:4,photo:'1583511655857-d19b40a7a54e',bio:'A quiet companion who enjoys sunny corners and gentle strolls.'},
  {name:'Max',type:'Large',age:3,photo:'1587300003388-59208cc962cb',bio:'An energetic explorer who loves open spaces and learning new tricks.'}
];
const liked = dog => state.liked?.includes(dog.name);
function render() {
  const list = selectItems(dogs).filter(dog => !savedOnly || liked(dog));
  display(list,dog => `<article>
    <div class="tile" hidden aria-hidden="true">🐾 ${dog.name}</div>
    <img class="cover" alt="${dog.name}" src="https://images.unsplash.com/photo-${dog.photo}?auto=format&fit=crop&w=700&q=80">
    <div class="pad"><small>${dog.type} · ${dog.age} years</small>
    <h3>${dog.name}</h3><p>${dog.bio}</p><div class="row">
    <button data-meet="${dog.name}">Meet ${dog.name}</button>
    <button class="secondary" data-like="${dog.name}" aria-pressed="${!!liked(dog)}">${liked(dog)?'♥ Saved':'♡ Save'}</button></div></div></article>`,
    'Demo shelter · '+list.length+' shown · No real applications are sent.');
  if (savedOnly && !state.liked?.length) $('#status').textContent='Your shortlist is empty. Show all dogs and save a favourite.';
}
cards.addEventListener('error', e => {
  if (e.target.tagName === 'IMG') {
    e.target.hidden = true;
    e.target.previousElementSibling.hidden = false;
  }
}, true);
function enquire(subject) {
  show(subject,`<p>Prepare a draft for a shelter. Use fictional details. Nothing is sent to a shelter.</p>
    <form><label>When are you available?<select name="when"><option>Weekdays</option><option>Weekends</option><option>Flexible</option></select></label>
    <label>Your questions<textarea name="questions" maxlength="400" placeholder="What should I bring?"></textarea></label>
    <button>Preview enquiry</button></form>`);
  $('form').onsubmit = e => {
    e.preventDefault();
    const data = new FormData(e.target);
    const draft = 'Hello, I’m interested in '+subject.toLowerCase()+'. My availability is '+data.get('when').toLowerCase()+'. '+data.get('questions');
    show('Your draft','<p>Review or edit this message. Nothing has been sent.</p><label>Message<textarea rows="5"></textarea></label><button>Download draft</button>');
    $('textarea').value = draft;
    addSaveDraft();
    $('#details button').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([$('textarea').value],{type:'text/plain'}));
      a.download='shelter-enquiry.txt';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    };
  };
}
cards.onclick = e => {
  if (e.target.dataset.like) bookmark(e.target.dataset.like,e.target);
  const dog = dogs.find(d => d.name === e.target.dataset.meet);
  if (!dog) return;
  show('Meet '+dog.name,`<p>${dog.bio}</p><p>Ask about daily care, the home check and a supervised introduction before adopting.</p><button>Adopt ${dog.name}</button>`);
  $('#details button').onclick = () => enquire('Adopting '+dog.name);
};
$('#primary').onclick = () => {
  show('Other ways to help','<p>Foster a dog temporarily, offer time at a shelter or ask which supplies are needed.</p><div class="row"><button>Fostering</button><button>Volunteering</button><button>Donating supplies</button></div>');
  details.querySelectorAll('button').forEach(b => b.onclick=()=>enquire(b.textContent));
};
$('#saved').onclick = () => savedView('Shortlist');
render();

if(session) {
  $('nav').insertAdjacentHTML('beforeend','<button id="drafts" class="secondary">My drafts</button>');
  $('#drafts').onclick=()=>run(async()=>{
    const drafts=await db('enquiries?select=id,body&order=created_at.desc');
    show('Private drafts',drafts.map(d=>'<p>'+escapeText(d.body)+'</p><button data-remove="'+escapeText(d.id)+'">Delete draft</button><hr>').join('')||'<p>No drafts yet.</p>');
    details.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>run(async()=>{
      await db('enquiries?id=eq.'+b.dataset.remove,'DELETE');
      $('#drafts').click();
    },b));
  });
}
function addSaveDraft(){
  if(!session)return;
  details.insertAdjacentHTML('beforeend',' <button id="store">Save privately</button>');
  $('#store').onclick=()=>run(async()=>{
    const body=$('textarea').value.trim();
    if(!body||body.length>650)throw Error('Write a draft of 1–650 characters.');
    await db('enquiries','POST',{body});
    modal.close();
    $('#drafts').click();
  },$('#store'));
}
