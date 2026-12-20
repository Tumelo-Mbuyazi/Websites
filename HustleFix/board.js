const categories = [...filter.options].slice(1).map(o => o.value);
const examples = [
  ['Fix a leaking kitchen tap','Plumbing','West Acres',350,'Replace a worn washer and check the connection under the sink.'],
  ['Garden tidy-up','Gardening','Kamagugu',480,'Mow a small lawn, trim the edges and bag the clippings.'],
  ['Clean a two-bedroom flat','Cleaning','Mbombela Central',500,'Clean the floors, windows and kitchen before move-in.'],
  ['Paint a home office','Painting','Sonheuwel',850,'Prepare and paint one room. Paint and rollers supplied.'],
  ['Repair a wardrobe door','Repairs','Riverside',280,'Realign the door and replace two loose hinges.'],
  ['Fit a new light fixture','Electrical','Stonehenge',700,'Looking for a qualified electrician to replace a ceiling fixture.']
].map(([title,type,area,budget,description],i) => ({id:String(i),title,type,area,budget,description}));
const allJobs = () => [...(state.posts || []), ...examples];
const applied = id => state.applications?.includes(id);
const own = job => job.id.startsWith('own');
function render() {
  const list = selectItems(allJobs());
  display(list, job => `<article><div class="pad"><small>${escapeText(job.type)} · ${own(job)?'Your post':'Sample'}</small>
    <h3>${escapeText(job.title)}</h3><p>${escapeText(job.area)}</p>
    <div class="row"><strong>R${Number(job.budget).toLocaleString('en-ZA')}</strong>
    <button data-job="${escapeText(job.id)}">${applied(job.id)?'Applied ✓':'View job'}</button></div></div></article>`,
    list.length+' results · Demo only. Posts and applications stay in this browser.');
}
function view(job) {
  const id = job.id;
  show(job.title,`<strong>R${Number(job.budget)} · ${escapeText(job.area)}</strong>
    <p>${escapeText(job.description)}</p><p>Demo only. No information is sent.</p>
    <button id="action">${own(job)?'Remove my post':applied(id)?'Withdraw application':'Apply in demo'}</button>`);
  $('#action').onclick = () => {
    if (own(job)) {
      state.posts = state.posts.filter(post => post.id !== id);
      persist();
      render();
    } else toggle('applications',id);
    modal.close();
  };
}
function openJob(event) {
  const job = allJobs().find(item => item.id === event.target.dataset.job);
  if (job) view(job);
}
cards.onclick = details.onclick = openJob;
function dashboard() {
  const list = allJobs().filter(job => own(job) || applied(job.id));
  show('My dashboard',`<p>${escapeText(state.nickname || 'Guest')} · Local demo</p>
    <button class="secondary" id="profile">Edit demo name</button><hr>
    ${list.map(job => `<p><button data-job="${escapeText(job.id)}">${escapeText(job.title)}</button> · ${own(job)?'Posted':'Applied'}</p>`).join('') || '<p>Post a task or apply to a sample job to see it here.</p>'}`);
  $('#profile').onclick = profile;
}
function profile() {
  show('Demo profile','<p>Choose a nickname for this browser. No account or password is required.</p><form><label>Nickname<input required maxlength="24" name="nickname" pattern=".*\\S.*"></label><button>Save profile</button></form>');
  $('form').onsubmit = e => {
    e.preventDefault();
    state.nickname = e.target.nickname.value.trim();
    persist();
    dashboard();
  };
}
function post() {
  show('Post a job',`<p>Local demo. Please use fictional details.</p><form>
    <label>Job title<input required maxlength="70" name="title" pattern=".*\\S.*"></label>
    <label>Category<select name="type">${categories.map(c => '<option>'+c+'</option>').join('')}</select></label>
    <label>Suburb<input required maxlength="45" name="area" pattern=".*\\S.*"></label>
    <label>Budget (R)<input type="number" name="budget" min="1" max="1000000" required></label>
    <label>Description<textarea name="description" maxlength="500" required></textarea></label>
    <button>Save job locally</button></form>`);
  $('form').onsubmit = e => {
    e.preventDefault();
    const job = Object.fromEntries(new FormData(e.target));
    if (!job.description.trim()) { $('textarea').value=''; $('textarea').reportValidity(); return; }
    job.id = 'own'+Date.now();
    state.posts = [job,...(state.posts || [])];
    persist();
    modal.close();
    $('#clear').click();
  };
}
$('#saved').onclick = dashboard;
$('#primary').onclick = post;
render();
if (location.hash === '#post') post();
if (location.hash === '#dashboard') dashboard();
if (location.hash === '#profile') profile();
