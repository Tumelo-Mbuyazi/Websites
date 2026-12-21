// The server handles credentials. No tokens are saved in local storage or the URL.
const field = (id) => document.getElementById(id);
const form = field('access');
const modes = {
  login: ['Owner sign-in', 'Sign in to manage products, prices and stock.', 'Sign in'],
  forgot: [
    'Forgot password?',
    'Enter your owner email to request a recovery code.',
    'Send recovery code',
  ],
  reset: [
    'Reset password',
    'Use the code from your recovery email. Choose a password with at least 12 characters.',
    'Reset password',
  ],
  activate: [
    'Set up your account',
    'Enter the email and code from your invitation. Choose a password with at least 12 characters.',
    'Set password',
  ],
};

let mode = 'login';
let canPreview = !field('preview').hidden;
let busy = false;

function notice(text, isError = false) {
  const output = field('notice');
  output.textContent = text;
  output.classList.toggle('error', isError);
  output.hidden = !text;
}

function switchForm(next) {
  mode = next;
  const setup = mode === 'activate' || mode === 'reset';
  const [title, description, action] = modes[mode];

  field('heading').textContent = title;
  field('description').textContent = description;
  field('submit').textContent = action;
  field('passwordRow').hidden = field('password').disabled = mode === 'forgot';
  field('passwordLabel').textContent = setup ? 'New password' : 'Password';
  field('password').type = 'password';
  field('password').autocomplete = setup ? 'new-password' : 'current-password';
  field('password').minLength = setup ? 12 : 1;
  field('reveal').textContent = 'Show';

  for (const name of ['confirm', 'code']) {
    field(name + 'Row').hidden = field(name).disabled = !setup;
  }
  for (const name of ['password', 'confirm', 'code']) field(name).value = '';
  field('forgot').hidden = field('invite').hidden = mode !== 'login';
  field('back').hidden = mode === 'login';
  field('again').hidden = mode !== 'reset';
  field('reset').hidden = mode !== 'forgot';
  field('preview').hidden = mode !== 'login' || !canPreview;
  notice('');
  field('heading').focus();
}

field('forgot').onclick = field('again').onclick = () => switchForm('forgot');
field('back').onclick = () => switchForm('login');
field('invite').onclick = () => switchForm('activate');
field('reset').onclick = () => switchForm('reset');
field('reveal').onclick = () => {
  const visible = field('password').type === 'text';
  field('password').type = visible ? 'password' : 'text';
  field('reveal').textContent = visible ? 'Show' : 'Hide';
};

async function submit(action, data) {
  if (busy) return;
  busy = true;
  document.querySelectorAll('button').forEach((button) => (button.disabled = true));
  notice('Please wait…');
  try {
    const response = await fetch('/api/auth/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Store-Auth': '1' },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) {
      notice(result.message, true);
      return;
    }
    if (action === 'login') {
      location.replace('/admin');
      return;
    }
    switchForm(action === 'forgot' ? 'reset' : 'login');
    notice(result.message);
  } catch {
    notice('Could not reach the store. Check your connection and try again.', true);
  } finally {
    document.querySelectorAll('button').forEach((button) => (button.disabled = false));
    busy = false;
  }
}

form.onsubmit = (event) => {
  event.preventDefault();
  if (!field('confirm').disabled && field('confirm').value !== field('password').value) {
    notice('The passwords do not match.', true);
    field('confirm').focus();
    return;
  }
  submit(mode, Object.fromEntries(new FormData(form)));
};

async function checkAccess() {
  const params = new URLSearchParams(location.search);
  if (params.has('expired')) notice('Your session ended. Please sign in again.');
  if (params.has('logout')) notice('You are signed out.');
  if (params.has('localLogout'))
    notice('Signed out on this device. Remote sign-out could not be confirmed.');
  if (location.protocol === 'file:') {
    notice('Open this page through the store server to sign in.', true);
    return;
  }
  try {
    const response = await fetch('/api/auth/session', { cache: 'no-store' });
    if (!response.ok) throw Error();
    const status = await response.json();
    if (status.active) return location.replace('/admin');
    canPreview = status.preview;
    field('preview').hidden = !canPreview || mode !== 'login';
  } catch {
    notice('Sign-in is unavailable. Reload this page to try again.', true);
  }
}
checkAccess();
