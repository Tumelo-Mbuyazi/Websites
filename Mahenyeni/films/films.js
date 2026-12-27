'use strict';

// Only the selected film gets a source. The gallery itself loads stills.
const viewer = document.querySelector('dialog');
const player = viewer.querySelector('video');
const poster = viewer.querySelector('#poster');
const title = viewer.querySelector('#film-title');
const file = viewer.querySelector('#file');
const error = viewer.querySelector('#error');
const next = viewer.querySelector('#next');
const previous = viewer.querySelector('#prev');
const artwork = document.querySelector('[data-artwork]');
const films = Array.from(document.querySelectorAll('[data-film]'));
let index = 0;

function releasePlayer() {
  player.pause();
  player.removeAttribute('src');
  player.removeAttribute('poster');
  player.load();
  error.hidden = true;
}

function display(target, playNow = false) {
  releasePlayer();
  index = films.indexOf(target);
  const still = target === artwork;
  const key = still ? 'poster' : target.dataset.film;

  title.textContent = still
    ? 'Campaign poster'
    : target.dataset.title || target.querySelector('h3').textContent;

  viewer.dataset.shape = still ? 'poster' : index === 0 ? 'wide' : 'vertical';
  player.hidden = still;
  poster.hidden = !still;
  previous.hidden = next.hidden = still;
  file.href = target.href;
  file.textContent = still ? 'Open full poster' : 'Open MP4';

  if (!viewer.open) viewer.showModal();

  if (still) {
    poster.src = target.href;
  } else {
    player.poster = 'posters/' + key + '.jpg';
    player.src = target.href;
    // A link opened from GitHub waits for Play. A click here can start it.
    if (playNow) player.play().catch(() => {
      if (player.error) error.hidden = false;
    });
  }

  history.replaceState(null, '', '#' + key);
}

function followLink() {
  const key = location.hash.slice(1);
  const target = key === 'poster' ? artwork : films.find(link => link.dataset.film === key);
  if (target) display(target);
  else if (viewer.open) viewer.close();
}

function step(delta) {
  display(films[(index + delta + films.length) % films.length], true);
}

// Leave normal links intact for other tabs and browsers without dialogs.
if (typeof viewer.showModal === 'function') {
  for (const link of [...films, artwork]) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      display(link, true);
    });
  }

  next.addEventListener('click', () => step(1));
  previous.addEventListener('click', () => step(-1));
  viewer.querySelector('#close').addEventListener('click', () => viewer.close());
  player.addEventListener('error', () => {
    if (viewer.open && player.hasAttribute('src')) error.hidden = false;
  });

  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const bounds = viewer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) viewer.close();
  });

  viewer.addEventListener('close', () => {
    releasePlayer();
    history.replaceState(null, '', location.pathname + location.search);
  });

  window.addEventListener('hashchange', followLink);
  followLink();
}
