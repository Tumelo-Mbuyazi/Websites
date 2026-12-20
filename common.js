'use strict';
const $ = selector => document.querySelector(selector);
const modal = $('dialog'), details = $('#details'), cards = $('#cards');
const search = $('#search'), filter = $('#filter');
const namespace = 'tm.2026.' + document.body.className;
let state = {};
try { state = JSON.parse(localStorage.getItem(namespace)) || {}; } catch {}
function persist() {
  try { localStorage.setItem(namespace, JSON.stringify(state)); }
  catch { $('footer').firstChild.textContent = 'Storage unavailable. Changes last until refresh.'; }
}
function escapeText(value) {
  const node = document.createElement('div');
  node.textContent = String(value);
  return node.innerHTML.replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}
function show(title, html) {
  $('#heading').textContent = title;
  details.innerHTML = html;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  $('.close').focus();
}
$('.close').onclick = () => modal.close();
function selectItems(list) {
  const query = search.value.toLowerCase().trim();
  return list.filter(item => (!filter.selectedIndex || item.type === filter.value)
    && JSON.stringify(item).toLowerCase().includes(query));
}
function display(list, template, label) {
  $('#status').textContent = list.length ? label : 'No matches. Reset filters to see everything.';
  cards.innerHTML = list.map(template).join('');
}
function toggle(key, id) {
  const values = new Set(state[key]);
  if (values.has(id)) values.delete(id); else values.add(id);
  state[key] = [...values];
  persist();
  render();
}
let savedOnly = false;
function savedView(label) {
  savedOnly = !savedOnly;
  $('#saved').textContent = savedOnly ? 'Show all' : label;
  $('#saved').setAttribute('aria-pressed', String(savedOnly));
  render();
}
search.oninput = filter.onchange = () => render();
$('#clear').onclick = () => {
  search.value = '';
  filter.selectedIndex = 0;
  if (savedOnly) $('#saved').click(); else render();
};
