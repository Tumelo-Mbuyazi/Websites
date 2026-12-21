const dogs = [
  {
    name: "Buddy",
    type: "Medium",
    age: 2,
    photo: "1552053831-71594a27632d",
    bio: "A playful mixed breed who likes long walks and games of fetch.",
  },
  {
    name: "Luna",
    type: "Small",
    age: 4,
    photo: "1583511655857-d19b40a7a54e",
    bio: "A quiet companion who enjoys sunny corners and gentle strolls.",
  },
  {
    name: "Max",
    type: "Large",
    age: 3,
    photo: "1587300003388-59208cc962cb",
    bio: "An energetic explorer who loves open spaces and learning new tricks.",
  },
];
const liked = (dog) => state.liked?.includes(dog.name);
function render() {
  const list = selectItems(dogs).filter((dog) => !savedOnly || liked(dog));
  display(
    list,
    (dog) => `<article>
    <div class="tile" hidden aria-hidden="true">🐾 ${dog.name}</div>
    <img class="cover" alt="${dog.name}" src="https://images.unsplash.com/photo-${dog.photo}?auto=format&fit=crop&w=700&q=80">
    <div class="pad"><small>${dog.type} · ${dog.age} years</small>
    <h3>${dog.name}</h3><p>${dog.bio}</p><div class="row">
    <button data-meet="${dog.name}">Meet ${dog.name}</button>
    <button class="secondary" data-like="${dog.name}" aria-pressed="${!!liked(dog)}">${liked(dog) ? "♥ Saved" : "♡ Save"}</button></div></div></article>`,
    "Demo shelter · " + list.length + " shown · No real applications are sent.",
  );
  if (savedOnly && !state.liked?.length)
    $("#status").textContent =
      "Your shortlist is empty. Show all dogs and save a favourite.";
}
cards.addEventListener(
  "error",
  (e) => {
    if (e.target.tagName === "IMG") {
      e.target.hidden = true;
      e.target.previousElementSibling.hidden = false;
    }
  },
  true,
);
function enquire(subject) {
  show(
    subject,
    `<p>Prepare a draft for a shelter. Use fictional details. Nothing is sent to a shelter.</p>
    <form><label>When are you available?<select name="when"><option>Weekdays</option><option>Weekends</option><option>Flexible</option></select></label>
    <label>Your questions<textarea name="questions" maxlength="400" placeholder="What should I bring?"></textarea></label>
    <button>Preview enquiry</button></form>`,
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    const draft =
      "Hello, I’m interested in " +
      subject.toLowerCase() +
      ". My availability is " +
      data.get("when").toLowerCase() +
      ". " +
      data.get("questions");
    show(
      "Your draft",
      '<p>Review or edit this message. Nothing has been sent.</p><label>Message<textarea rows="5"></textarea></label><button>Download draft</button>',
    );
    $("textarea").value = draft;
    addSaveDraft();
    $("#details button").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([$("textarea").value], { type: "text/plain" }),
      );
      a.download = "shelter-enquiry.txt";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
  };
}
cards.onclick = (e) => {
  if (e.target.dataset.like) bookmark(e.target.dataset.like, e.target);
  const dog = dogs.find((d) => d.name === e.target.dataset.meet);
  if (!dog) return;
  show(
    "Meet " + dog.name,
    `<p>${dog.bio}</p><p>Ask about daily care, the home check and a supervised introduction before adopting.</p><button>Adopt ${dog.name}</button>`,
  );
  $("#details button").onclick = () => enquire("Adopting " + dog.name);
};
$("#primary").onclick = () => {
  show(
    "Other ways to help",
    '<p>Foster a dog temporarily, offer time at a shelter or ask which supplies are needed.</p><div class="row"><button>Fostering</button><button>Volunteering</button><button>Donating supplies</button></div>',
  );
  details
    .querySelectorAll("button")
    .forEach((b) => (b.onclick = () => enquire(b.textContent)));
};
$("#saved").onclick = () => savedView("Shortlist");
render();

if (session) {
  $("nav").insertAdjacentHTML(
    "beforeend",
    '<button id="drafts" class="secondary">My drafts</button>',
  );
  $("#drafts").onclick = () =>
    run(async () => {
      const drafts = await db("enquiries?select=id,body&order=created_at.desc");
      show(
        "Private drafts",
        drafts
          .map(
            (d) =>
              "<p>" +
              escapeText(d.body) +
              '</p><button data-remove="' +
              escapeText(d.id) +
              '">Delete draft</button><hr>',
          )
          .join("") || "<p>No drafts yet.</p>",
      );
      details.querySelectorAll("[data-remove]").forEach(
        (b) =>
          (b.onclick = () =>
            run(async () => {
              await db("enquiries?id=eq." + b.dataset.remove, "DELETE");
              $("#drafts").click();
            }, b)),
      );
    });
}
function addSaveDraft() {
  if (!session) return;
  details.insertAdjacentHTML(
    "beforeend",
    ' <button id="store">Save privately</button>',
  );
  $("#store").onclick = () =>
    run(async () => {
      const body = $("textarea").value.trim();
      if (!body || body.length > 650)
        throw Error("Write a draft of 1–650 characters.");
      await db("enquiries", "POST", { body });
      modal.close();
      $("#drafts").click();
    }, $("#store"));
}

$("#match").onclick = () => {
  show(
    "Find a companion",
    `<form>
    <label>What pace suits your day?<select name="pace"><option value="Luna">Quiet walks and time at home</option><option value="Buddy">Walks and games in the park</option><option value="Max">Long outings and training</option></select></label>
    <label>Which size do you prefer?<select name="size"><option value="">Any size</option><option>Small</option><option>Medium</option><option>Large</option></select></label>
    <label>What would you enjoy most?<select name="activity"><option value="Luna">Relaxing together</option><option value="Max">Teaching tricks</option><option value="Buddy">Playing fetch</option></select></label>
    <button>See my match</button></form>`,
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const choice = Object.fromEntries(new FormData(e.target));
    const score = (d) =>
      3 * (choice.size === d.type) +
      2 * (choice.pace === d.name) +
      (choice.activity === d.name);
    const best = [...dogs].sort((a, b) => score(b) - score(a))[0];
    show(
      "Your match · " + best.name,
      `<p>${best.type} · ${best.age} years</p><p>${best.bio}</p>
      <p>This demo weighs size first, then pace and preferred activity. A real match needs a shelter visit.</p>
      <button id="meetMatch">Meet ${best.name}</button> <button class="secondary" id="again">Try again</button>`,
    );
    $("#meetMatch").onclick = () => {
      $("#clear").click();
      $('[data-meet="' + best.name + '"]').click();
    };
    $("#again").onclick = () => $("#match").click();
  };
};

$("#compare").onclick = () => {
  const shortlist = dogs.filter(liked);
  show(
    "Compare saved dogs",
    shortlist.length
      ? shortlist
          .map(
            (dog) =>
              `<h3>${dog.name} · ${dog.type}</h3><p>${dog.age} years · ${dog.bio}</p><button data-pick="${dog.name}">Meet ${dog.name}</button>`,
          )
          .join("")
      : "<p>Save dogs with the heart on each card to compare their age, size and activity.</p>",
  );
  details.querySelectorAll("[data-pick]").forEach(
    (b) =>
      (b.onclick = () => {
        const name = b.dataset.pick;
        $("#clear").click();
        document.querySelector('[data-meet="' + name + '"]').click();
      }),
  );
};
$("#checklist").onclick = () => {
  const key = "paws-home-" + (session?.id || "guest");
  const tasks = [
    "Confirm permission to keep a pet",
    "Check gates, fences and sleeping space",
    "Plan daily walks and care during travel",
    "Budget for food, vet care and training",
    "Prepare questions for the shelter",
  ];
  let done = [];
  try {
    done = JSON.parse(localStorage.getItem(key)) || [];
  } catch {}
  show(
    "Before bringing a dog home",
    "<p>Saved on this device.</p>" +
      tasks
        .map(
          (task, i) =>
            `<label><input type="checkbox" value="${i}" ${done.includes(String(i)) ? "checked" : ""}> ${task}</label>`,
        )
        .join("") +
      "<output></output>",
  );
  const boxes = [...details.querySelectorAll("input")];
  function progress() {
    done = boxes.filter((b) => b.checked).map((b) => b.value);
    details.querySelector("output").textContent =
      done.length + " of " + tasks.length + " ready";
    try {
      localStorage.setItem(key, JSON.stringify(done));
    } catch {
      notice("Storage unavailable.");
    }
  }
  boxes.forEach((b) => (b.onchange = progress));
  progress();
};
