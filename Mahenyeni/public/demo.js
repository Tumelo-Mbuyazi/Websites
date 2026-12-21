// Static project previews do not have access to sign-in or the dashboard.
if (
  location.hostname.endsWith('.github.io') ||
  location.pathname.includes('/Mahenyeni/public/')
) {
  document.documentElement.hidden = true;
  location.replace('index.html');
}
