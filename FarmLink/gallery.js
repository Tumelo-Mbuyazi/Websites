const links = Array.from(document.querySelectorAll("figure a"));
const dialog = document.querySelector("dialog");
const detail = document.querySelector("#detail");
let index = 0;

function showScreen(next) {
  index = (next + links.length) % links.length;
  const link = links[index];
  const image = link.querySelector("img");
  detail.src = image.src;
  detail.alt = image.alt;
  document.querySelector("#full").href = link.href;
  document.querySelector("#current").textContent = image.alt.split(".")[0];
  document.querySelector("#count").textContent = (index + 1) + " / " + links.length;
}

// Each link still opens the original image without dialog support.
if (typeof dialog.showModal === "function") {
  links.forEach((link, i) => {
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showScreen(i);
      dialog.showModal();
    });
  });
  document.querySelector("#close").onclick = () => dialog.close();
  document.querySelector("#next").onclick = () => showScreen(index + 1);
  document.querySelector("#prev").onclick = () => showScreen(index - 1);
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") showScreen(index - 1);
    if (event.key === "ArrowRight") showScreen(index + 1);
  });
  // Follow a single horizontal swipe while leaving pinch zoom and taps alone.
  let start;
  detail.addEventListener("touchstart", (event) => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  detail.addEventListener("touchcancel", () => { start = null; });
  detail.addEventListener("touchend", (event) => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      if (event.cancelable) event.preventDefault();
      showScreen(index + (dx < 0 ? 1 : -1));
    }
  }, { passive: false });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}
