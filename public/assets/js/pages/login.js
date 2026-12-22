// StuHelper sign-in, registration, email confirmation and password recovery.
import '../core/auth.js';

const A = window.SH_AUTH;
const { Identity } = A;
const $ = (id) => document.getElementById(id);
const normEmail = (e) =>
  String(e || '')
    .trim()
    .toLowerCase();
const normPhone = (p) =>
  String(p || '')
    .replace(/\D/g, '')
    .slice(-10);

const card = document.querySelector('.auth-card');
const alertBox = $('authAlert');
const showAlert = (msg, type = 'error') => {
  alertBox.textContent = msg;
  alertBox.className = 'auth-msg ' + type;
};
const clearAlert = () => {
  alertBox.className = 'auth-msg';
  alertBox.textContent = '';
};

// ---------- view switching ----------
const PANELS = ['studentPortal', 'adminPortal'];
let role = 'student';
function show(panel, { keepAlert = false } = {}) {
  if (!keepAlert) clearAlert();
  PANELS.forEach((p) => $(p).classList.toggle('hidden', p !== panel));
}
function setRole(r) {
  role = r;
  $('roleStudentBtn').classList.toggle('active', r === 'student');
  $('roleAdminBtn').classList.toggle('active', r === 'admin');
  show(r === 'admin' ? 'adminPortal' : 'studentPortal');
}
$('roleStudentBtn').onclick = () => setRole('student');
$('roleAdminBtn').onclick = () => setRole('admin');

function showStudentTab(tab) {
  clearAlert();
  $('tabLogin').classList.toggle('active', tab === 'login');
  $('tabRegister').classList.toggle('active', tab !== 'login');
  $('studentLoginForm').classList.toggle('hidden', tab !== 'login');
  $('studentRegisterForm').classList.toggle('hidden', tab === 'login');
}
$('tabLogin').onclick = () => showStudentTab('login');
$('tabRegister').onclick = () => showStudentTab('register');
$('switchToRegLink').onclick = (e) => {
  e.preventDefault();
  showStudentTab('register');
};

document.addEventListener('click', (e) => {
  const btn = e.target.closest('.pw-eye');
  if (!btn) return;
  const input = $(btn.dataset.target);
  if (!input) return;
  const reveal = input.type === 'password';
  input.type = reveal ? 'text' : 'password';
  btn.textContent = reveal ? '🙈' : '👁️';
});

// Loading state for a form's submit button.
async function busy(btn, label, fn) {
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="spin"></span>${label}`;
  card.classList.add('busy');
  try {
    return await fn();
  } finally {
    btn.disabled = false;
    btn.innerHTML = original;
    card.classList.remove('busy');
  }
}

function friendlyError(err) {
  const msg = String(err?.message || '');
  return /failed to fetch|network/i.test(msg)
    ? 'Server is not running. Start it with: node server/index.mjs'
    : msg || 'Something went wrong. Please try again.';
}

// ---------- after a successful sign-in ----------
async function finishSignIn({ expectAdmin = false } = {}) {
  let me;
  try {
    me = await A.loadMe();
  } catch (e) {
    await A.logout();
    if (e.data?.error === 'suspended')
      return showAlert('Your student account has been suspended by the administrator.');
    throw e;
  }
  if (expectAdmin && !me.isAdmin) {
    await A.logout();
    setRole('admin');
    return showAlert('This account does not have administrator access.');
  }
  if (me.isAdmin) {
    sessionStorage.removeItem('dh_admin_preview');
    location.replace('admin.html');
    return;
  }
  showAlert('Signed in! Loading your workspace…', 'success');
  try {
    await A.syncContent();
  } catch {}
  location.replace('index.html');
}

// ---------- student login ----------
$('studentLoginForm').onsubmit = (e) => {
  e.preventDefault();
  clearAlert();
  const id = normEmail($('stuLoginId').value);
  const password = $('stuLoginPass').value;
  busy(e.submitter || e.target.querySelector('[type=submit]'), 'Signing in…', async () => {
    try {
      await Identity.login(id, password);
      await finishSignIn();
    } catch (err) {
      showAlert(friendlyError(err));
    }
  });
};

// ---------- admin login ----------
$('adminLoginForm').onsubmit = (e) => {
  e.preventDefault();
  clearAlert();
  busy(e.submitter || e.target.querySelector('[type=submit]'), 'Verifying…', async () => {
    try {
      await Identity.login(normEmail($('adminEmail').value), $('adminPass').value);
      await finishSignIn({ expectAdmin: true });
    } catch (err) {
      showAlert(friendlyError(err));
    }
  });
};

// ---------- registration ----------
$('studentRegisterForm').onsubmit = (e) => {
  e.preventDefault();
  clearAlert();
  const data = {
    full_name: $('regName').value.trim(),
    roll_no: $('regRoll').value.trim(),
    course: $('regCourse').value.trim(),
    semester: $('regSem').value,
    phone: normPhone($('regPhone').value),
  };
  const email = normEmail($('regEmail').value);
  const password = $('regPass').value;
  if (!email.includes('@')) return showAlert('Please enter a valid email address.');
  if (data.phone.length !== 10) return showAlert('Please enter a valid 10-digit mobile number.');
  if (password.length < 8) return showAlert('Password must be at least 8 characters.');

  busy(e.submitter || e.target.querySelector('[type=submit]'), 'Creating account…', async () => {
    try {
      await Identity.signup(email, password, data);
      await finishSignIn();
    } catch (err) {
      showAlert(friendlyError(err));
    }
  });
};

// ---------- page load ----------
(async () => {
  const params = new URLSearchParams(location.search);
  if (params.has('suspended')) showAlert('Your student account has been suspended by the administrator.');
  else if (params.has('expired')) showAlert('Your session expired. Please sign in again.', 'info');
  else if (params.has('signedout')) showAlert('You have been signed out.', 'info');
  if (params.has('admin')) setRole('admin');

  // Already signed in? Go straight to the workspace.
  try {
    const user = await Identity.getUser();
    if (user) {
      card.classList.add('busy');
      await finishSignIn();
    } else {
      A.clearSession();
    }
  } catch (err) {
    A.clearSession();
    if (err?.status !== 401) console.warn(err);
  } finally {
    card.classList.remove('busy');
  }
})();
