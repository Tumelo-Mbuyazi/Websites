'use strict';
function setPalette(mode) {
  const dark = mode === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#0c0c0f' : '#ffffff';
}
setPalette('light');
