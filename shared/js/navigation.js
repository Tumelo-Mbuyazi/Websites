(() => {
  const q = (s) => document.querySelector(s);
  const copy = async (b, value) => {
    try {
      await navigator.clipboard.writeText(value);
      const label = b.textContent;
      b.textContent = "Copied ✓";
      setTimeout(() => (b.textContent = label), 1800);
    } catch {
      window.prompt("Copy this text", value);
    }
  };
  q("[data-copy]").onclick = (e) =>
    copy(e.currentTarget, "tumelombuyazi96@gmail.com");
  q("[data-info]").onclick = () => {
    const d = document.createElement("dialog");
    d.setAttribute("aria-label", "Privacy and data");
    d.innerHTML =
      '<h2>Privacy & data</h2><p>Guest activity and shopping lists are stored in this browser. Clear site data to remove them. Signed-in bookmarks and drafts are saved in Supabase. Signed-in job posts are visible to members. Application messages are visible to the applicant and job owner.</p><p>Use fictional details. There is no password recovery. The dashboard uses synthetic tickets. Some dog photos load from Unsplash.</p><p><a href="mailto:tumelombuyazi96@gmail.com">Contact Tumelo about your data</a></p><button>Close</button>';
    document.body.append(d);
    d.querySelector("button").onclick = () => d.close();
    d.onclose = () => d.remove();
    d.showModal();
  };
  document.querySelectorAll("[data-call]").forEach(
    (b) =>
      (b.onclick = () => {
        const target = document.getElementById(b.dataset.call);
        if (target.disabled) {
          q("main").scrollIntoView();
          return;
        }
        target.click();
      }),
  );
  if (!q("#browse")) return;
  const kind = document.body.className;
  if (kind !== "food") {
    const slides = {
      jobs: [
        ["../assets/tools.webp", "Home repairs", "Repairs"],
        ["../assets/garden.webp", "Garden care", "Gardening"],
      ],
      dogs: dogsForSlides(),
      food: [
        ["images/grilled%20chicken.jpg", "Grilled chicken", "chicken"],
        ["images/Chocolate-Banana-Muffins.jpg", "Banana muffins", "muffins"],
        ["images/spinach.png", "Garlic spinach", "spinach"],
      ],
    }[kind];
    function dogsForSlides() {
      return kind === "dogs"
        ? dogs.map((d) => [
            "https://images.unsplash.com/photo-" +
              d.photo +
              "?auto=format&fit=crop&w=700&q=80",
            d.name,
            d.name,
          ])
        : [];
    }
    const picture = q(".picture"),
      caption = q("#caption");
    let current = 0,
      paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function paint(n) {
      current = (n + slides.length) % slides.length;
      const [src, label, target] = slides[current];
      const image = new Image();
      image.alt = label;
      image.src = src;
      image.onerror = () => {
        image.hidden = true;
      };
      picture.replaceChildren(image);
      caption.textContent = label;
      caption.onclick = () => {
        if (kind === "jobs") choose(target);
        if (kind === "dogs") {
          q("#clear").click();
          q('[data-meet="' + target + '"]').click();
        }
        if (kind === "food") openRecipe(recipes.find((r) => r.id === target));
      };
      q("#pause").textContent = paused ? "▶" : "Ⅱ";
      q("#pause").setAttribute(
        "aria-label",
        paused ? "Play slideshow" : "Pause slideshow",
      );
    }
    q("#next").onclick = () => {
      paused = true;
      paint(current + 1);
    };
    q("#prev").onclick = () => {
      paused = true;
      paint(current - 1);
    };
    q("#pause").onclick = () => {
      paused = !paused;
      paint(current);
    };
    paint(0);
    setInterval(() => {
      if (
        !paused &&
        !document.hidden &&
        !modal.open &&
        !q(".slides").matches(":focus-within")
      )
        paint(current + 1);
    }, 5000);
  }
  function choose(value) {
    q("#clear").click();
    filter.value = value;
    render();
    q("#browse").scrollIntoView();
  }
  for (const option of filter.options) {
    const b = document.createElement("button");
    b.textContent = option.label;
    b.onclick = () => choose(option.value);
    q("#quick").append(b);
  }
  q("#sort").onchange = render;
  q("#saved").addEventListener("click", () => {
    if (kind !== "jobs") q("#browse").scrollIntoView();
  });
  const faqs = {
    jobs: [
      [
        "Who can see my job?",
        "Guests can practise privately. Sign in before posting to share a task with other members. Applications are visible to the applicant and the person who posted the job.",
      ],
      [
        "How do I close a job?",
        "Open My dashboard, select your post and choose Close post. This also removes its applications.",
      ],
      [
        "Where are saved jobs kept?",
        "Saved jobs are shortcuts on this device. If a post closes it disappears from your list.",
      ],
    ],
    dogs: [
      [
        "Can I adopt a dog here?",
        "These profiles are fictional. Use the match quiz and enquiry builder to prepare questions for a real shelter.",
      ],
      [
        "How do I save an enquiry?",
        "Preview your enquiry, then download the text file. Signed-in users can also save a private copy under My drafts.",
      ],
      [
        "Can I help without adopting?",
        "Choose Foster or volunteer to draft an offer of time, temporary care or supplies.",
      ],
    ],
    food: [
      [
        "Can I combine several recipes?",
        "Open each recipe and add it to your shopping list. Ingredients are grouped by recipe so you can check the amounts separately.",
      ],
      [
        "Can I print a recipe?",
        "Open a recipe and select Print recipe to use your browser’s print menu.",
      ],
      [
        "What syncs across devices?",
        "Sign in to sync your favourites. Your shopping list stays on this device.",
      ],
    ],
  };
  for (const [title, text] of faqs[kind])
    q("#guide").insertAdjacentHTML(
      "beforeend",
      "<details><summary>" + title + "</summary><p>" + text + "</p></details>",
    );
  render();
})();
