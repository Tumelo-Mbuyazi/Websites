const categories = [...filter.options].slice(1).map((o) => o.value);
const examples = [
  [
    "Fix a leaking kitchen tap",
    "Plumbing",
    "West Acres",
    350,
    "Replace a worn washer and check the connection under the sink.",
  ],
  [
    "Garden tidy-up",
    "Gardening",
    "Kamagugu",
    480,
    "Mow a small lawn, trim the edges and bag the clippings.",
  ],
  [
    "Clean a two-bedroom flat",
    "Cleaning",
    "Mbombela Central",
    500,
    "Clean the floors, windows and kitchen before move-in.",
  ],
  [
    "Paint a home office",
    "Painting",
    "Sonheuwel",
    850,
    "Prepare and paint one room. Paint and rollers supplied.",
  ],
  [
    "Repair a wardrobe door",
    "Repairs",
    "Riverside",
    280,
    "Realign the door and replace two loose hinges.",
  ],
  [
    "Fit a new light fixture",
    "Electrical",
    "Stonehenge",
    700,
    "Looking for a qualified electrician to replace a ceiling fixture.",
  ],
].map(([title, type, area, budget, description], i) => ({
  id: String(i),
  title,
  type,
  area,
  budget,
  description,
}));
const pinKey = "hf-pins-" + (session?.id || "guest");
let pins = [];
try {
  pins = JSON.parse(localStorage.getItem(pinKey)) || [];
} catch {}
function savePins() {
  try {
    localStorage.setItem(pinKey, JSON.stringify(pins));
  } catch {
    notice("Storage unavailable");
  }
}
const allJobs = () => [...(state.posts || []), ...examples];
const applied = (id) => state.applications?.includes(id);
const own = (job) =>
  session ? job.owner === session.id : job.id.startsWith("own");
function render() {
  const list = selectItems(allJobs())
    .filter(
      (j) =>
        j.budget >= Number($("#minimum").value) &&
        j.budget <= Number($("#maximum").value || Infinity),
    )
    .filter((j) => !savedOnly || pins.includes(j.id));
  display(
    list,
    (
      job,
    ) => `<article><div class="pad"><small>${escapeText(job.type)} · ${own(job) ? "Your post" : job.owner ? "Member post" : "Sample"}</small>
    <h3>${escapeText(job.title)}</h3><p>${escapeText(job.area)}</p>
    <div class="row"><strong>R${Number(job.budget).toLocaleString("en-ZA")}</strong>
    <button data-job="${escapeText(job.id)}">${applied(job.id) ? "Applied ✓" : "View job"}</button>
    <button class="secondary" data-pin="${escapeText(job.id)}" aria-pressed="${pins.includes(job.id)}">${pins.includes(job.id) ? "Saved ✓" : "Save"}</button></div></div></article>`,
    list.length +
      " results · " +
      (session
        ? "Member board · Samples are practice only"
        : "Guest mode · Sign in for shared posts"),
  );
  if (savedOnly && !list.length)
    $("#status").textContent =
      "No saved jobs match. Select All jobs to browse again.";
}
function view(job) {
  if (session && job.owner) return memberJob(job);
  const id = job.id;
  show(
    job.title,
    `<strong>R${Number(job.budget)} · ${escapeText(job.area)}</strong>
    <p>${escapeText(job.description)}</p><p>Demo only. No information is sent.</p>
    <button id="action">${own(job) ? "Remove my post" : applied(id) ? "Withdraw application" : "Apply in demo"}</button>`,
  );
  $("#action").onclick = () => {
    if (own(job)) {
      state.posts = state.posts.filter((post) => post.id !== id);
      persist();
      render();
    } else toggle("applications", id);
    modal.close();
  };
}
$("#pins").onclick = () => {
  savedOnly = !savedOnly;
  $("#pins").textContent = savedOnly ? "All jobs" : "Saved jobs";
  $("#pins").setAttribute("aria-pressed", String(savedOnly));
  render();
  $("#browse").scrollIntoView();
};
function openJob(event) {
  const id = event.target.dataset.pin;
  if (id) {
    pins = pins.includes(id) ? pins.filter((x) => x !== id) : [...pins, id];
    savePins();
    render();
    return;
  }
  const job = allJobs().find((item) => item.id === event.target.dataset.job);
  if (job) view(job);
}
cards.onclick = details.onclick = openJob;
function dashboard() {
  if (session) return memberDashboard();
  const list = allJobs().filter((job) => own(job) || applied(job.id));
  show(
    "My dashboard",
    `<p>${escapeText(state.nickname || "Guest")} · Local demo</p>
    <button class="secondary" id="profile">Edit demo name</button><hr>
    ${list.map((job) => `<p><button data-job="${escapeText(job.id)}">${escapeText(job.title)}</button> · ${own(job) ? "Posted" : "Applied"}</p>`).join("") || "<p>Post a task or apply to a sample job to see it here.</p>"}`,
  );
  $("#profile").onclick = profile;
}
function profile() {
  show(
    "Demo profile",
    '<p>Choose a nickname for this browser. No account or password is required.</p><form><label>Nickname<input required maxlength="24" name="nickname" pattern=".*\\S.*"></label><button>Save profile</button></form>',
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    state.nickname = e.target.nickname.value.trim();
    persist();
    dashboard();
  };
}
function post() {
  show(
    "Post a job",
    `<p>${session ? "Shared with all signed-in members. Use fictional details only." : "Guest mode. Sign in to share posts."}</p><form>
    <label>Job title<input required maxlength="70" name="title" pattern=".*\\S.*"></label>
    <label>Category<select name="type">${categories.map((c) => "<option>" + c + "</option>").join("")}</select></label>
    <label>Suburb<input required maxlength="45" name="area" pattern=".*\\S.*"></label>
    <label>Budget (R)<input type="number" name="budget" min="1" max="1000000" required></label>
    <label>Description<textarea name="description" maxlength="500" required></textarea></label>
    <button>${session ? "Publish to members" : "Save job locally"}</button></form>`,
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const job = Object.fromEntries(new FormData(e.target));
    if (!job.description.trim()) {
      $("textarea").value = "";
      $("textarea").reportValidity();
      return;
    }
    if (session)
      return run(async () => {
        await db("jobs", "POST", job);
        modal.close();
        await syncData();
        $("#clear").click();
      }, e.target.querySelector("button"));
    job.id = "own" + Date.now();
    state.posts = [job, ...(state.posts || [])];
    persist();
    modal.close();
    $("#clear").click();
  };
}
$("#saved").onclick = dashboard;
$("#primary").onclick = post;
render();
if (location.hash === "#post") post();
if (location.hash === "#dashboard") dashboard();
if (location.hash === "#profile") profile();

async function loadBoard() {
  const [posts, applications] = await Promise.all([
    db("jobs?select=*&order=created_at.desc"),
    db("applications?select=job,applicant,message"),
  ]);
  state.posts = posts;
  state.responses = applications;
  state.applications = applications
    .filter((a) => a.applicant === session.id)
    .map((a) => a.job);
}
function memberDashboard() {
  run(async () => {
    await syncData();
    const list = allJobs().filter((j) => own(j) || applied(j.id));
    show(
      "My dashboard",
      "<p>Open a post to review messages or withdraw an application.</p>" +
        (list
          .map(
            (j) =>
              '<p><button data-job="' +
              escapeText(j.id) +
              '">' +
              escapeText(j.title) +
              "</button> · " +
              (own(j)
                ? state.responses.filter((a) => a.job === j.id).length +
                  " applications"
                : "Applied") +
              "</p>",
          )
          .join("") || "<p>No posts or applications yet.</p>"),
    );
  });
}
function memberJob(job) {
  const mine = own(job),
    sent = applied(job.id);
  const messages = state.responses.filter((a) => a.job === job.id);
  show(
    job.title,
    `<strong>R${Number(job.budget)} · ${escapeText(job.area)}</strong>
    <p>${escapeText(job.description)}</p>
    ${mine ? "<h3>Applications</h3>" + (messages.map((a) => "<p>" + escapeText(a.message) + "</p>").join("") || "<p>No applications yet.</p>") + "<p>Closing the post removes all applications.</p>" : ""}
    <form>${mine || sent ? "" : '<label>Message to the poster<textarea required maxlength="300" name="message" placeholder="Use a fictional introduction. No contact details."></textarea></label>'}
    <button>${mine ? "Close post" : sent ? "Withdraw application" : "Send application"}</button></form>`,
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const form = e.target;
    run(async () => {
      if (mine) await db("jobs?id=eq." + job.id, "DELETE");
      else if (sent) await db("applications?job=eq." + job.id, "DELETE");
      else
        await db("applications", "POST", {
          job: job.id,
          message: form.elements.message.value.trim(),
        });
      modal.close();
      await syncData();
    }, form.querySelector("button"));
  };
}

$("#minimum").oninput = $("#maximum").oninput = render;
$("#clear").addEventListener("click", () => {
  $("#minimum").value = $("#maximum").value = "";
  render();
});
$("#quote").onclick = () => {
  show(
    "Is the trip worthwhile?",
    `<form><label>Job budget (R)<input required type="number" min="0" step=".01" name="gross"></label><label>Materials and travel (R)<input required type="number" min="0" step=".01" name="cost"></label><label>Hours including travel<input required type="number" min=".25" step=".25" name="hours"></label><button>Calculate</button><p><output></output></p></form>`,
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const { gross, cost, hours } = Object.fromEntries(new FormData(e.target));
    const net = gross - cost;
    $("output").textContent =
      "After costs R" +
      net.toFixed(2) +
      " · R" +
      (net / hours).toFixed(2) +
      " per hour before tax.";
  };
};
