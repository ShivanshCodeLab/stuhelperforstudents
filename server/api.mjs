// Public and signed-in student API.
import { randomBytes, randomUUID } from 'node:crypto';
import { adminApi } from './admin.mjs';
import { one, all, run, hash, verify, clean, lower, phone10, fail, student, list, add } from './db.mjs';

const SYNC_KEYS = new Set([
  'todos',
  'studyTasks',
  'savedNotes',
  'notes',
  'flashcards',
  'timetable',
  'dailyHabits',
  'dailyPlan',
  'focusLog',
  'focusMinutes',
  'focusStreak',
  'focusSessions',
  'focusLastDay',
  'studyPrefs',
  'reminderPrefs',
  'appearancePrefs',
  'recent',
  'assignments_mine',
  'syllabus_mine',
  'adminDone',
]);

const attempts = new Map();
function limit(key) {
  const now = Date.now(),
    a = attempts.get(key);
  if (!a || a.reset < now) return attempts.set(key, { n: 1, reset: now + 60000 });
  if (++a.n > 10) fail(429, 'Too many attempts. Please wait a minute.');
}

function startSession(res, userId) {
  const token = randomBytes(32).toString('hex');
  run('INSERT INTO sessions VALUES(?,?,?)', token, userId, Date.now() + 7 * 864e5);
  res.setHeader('Set-Cookie', `sh=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800`);
}

function saveProfile(u, body) {
  const data = JSON.parse(u.data);
  for (const k of ['full_name', 'roll_no', 'course', 'semester']) if (k in body) data[k] = clean(body[k], 120);
  const phone = phone10(body.phone) || u.phone;
  if (!data.full_name) fail(400, 'Please enter your full name.');
  if (one('SELECT 1 FROM users WHERE phone = ? AND id <> ?', phone, u.id))
    fail(409, 'This mobile number is already registered with another account.');
  run('UPDATE users SET phone = ?, data = ? WHERE id = ?', phone, JSON.stringify(data), u.id);
}

export async function api(req, res, url, body) {
  const route = req.method + ' ' + url;
  const token = /(?:^|;\s*)sh=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1] || '';

  if (route === 'POST /api/signup') {
    const email = lower(body.email),
      phone = phone10(body.phone),
      pw = String(body.password || '');
    if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Please enter a valid email address.');
    if (phone.length !== 10) fail(400, 'Please enter a valid 10-digit mobile number.');
    if (pw.length < 8) fail(400, 'Password must be at least 8 characters.');
    if (!clean(body.full_name)) fail(400, 'Please enter your full name.');
    if (one('SELECT 1 FROM users WHERE email = ?', email))
      fail(409, 'This email is already registered. Please sign in instead.');
    if (one('SELECT 1 FROM users WHERE phone = ?', phone))
      fail(409, 'This mobile number is already registered with another account.');
    const data = { status: 'Active', created_at: new Date().toISOString() };
    for (const k of ['full_name', 'roll_no', 'course', 'semester']) data[k] = clean(body[k], 120);
    const id = randomUUID();
    run(
      'INSERT INTO users(id,email,phone,pass,data) VALUES(?,?,?,?,?)',
      id,
      email,
      phone,
      hash(pw),
      JSON.stringify(data),
    );
    startSession(res, id);
    return { ok: true };
  }
  if (route === 'POST /api/login') {
    const who = lower(body.id);
    limit(who);
    const u = who.includes('@')
      ? one('SELECT * FROM users WHERE email = ?', who)
      : one('SELECT * FROM users WHERE phone = ?', phone10(who));
    if (!u || !verify(String(body.password || ''), u.pass)) fail(401, 'Incorrect email/mobile or password.');
    startSession(res, u.id);
    return { ok: true };
  }
  if (route === 'POST /api/logout') {
    run('DELETE FROM sessions WHERE token = ?', token);
    res.setHeader('Set-Cookie', 'sh=; Path=/; Max-Age=0');
    return { ok: true };
  }

  const u = one(
    'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?',
    token,
    Date.now(),
  );
  if (!u) fail(401, 'unauthorized');
  const me = student(u),
    isAdmin = !!u.admin;
  if (!isAdmin && me.status === 'Suspended') fail(403, 'suspended');
  const name = me.full_name || (isAdmin ? 'Administrator' : u.email);

  if (route === 'GET /api/me')
    return { user: { id: u.id, email: u.email, name }, isAdmin, profile: isAdmin ? null : me };
  if (route === 'POST /api/me/profile') {
    saveProfile(u, body);
    return { ok: true };
  }
  if (route === 'GET /api/content') {
    const mine = (t, key = 'audience') =>
      list(t).filter((r) => isAdmin || !r[key] || r[key] === 'All Semesters' || r[key] === me.semester);
    return {
      notices: mine('notices').filter((n) => n.active !== false),
      assignments: mine('assignments'),
      syllabus: mine('syllabus'),
      library_books: mine('library_books', 'semester'),
      settings: list('settings'),
    };
  }
  if (route === 'GET /api/requests') return { requests: list('book_requests').filter((r) => r.student_id === u.id) };
  if (route === 'POST /api/requests') {
    const title = clean(body.title, 200);
    if (!title) fail(400, 'Title is required.');
    return {
      request: add('book_requests', {
        student_id: u.id,
        student_name: name,
        roll_no: me.roll_no,
        semester: me.semester,
        title,
        req_type: clean(body.req_type, 40) || 'PDF',
        details: clean(body.details, 2000),
        status: 'Pending',
      }),
    };
  }
  if (route === 'GET /api/sync')
    return {
      items: all('SELECT * FROM user_data WHERE user_id = ?', u.id).map((r) => ({
        key: r.key,
        value: JSON.parse(r.value),
        updated_at: r.updated_at,
      })),
    };
  if (req.method === 'PUT' && url.startsWith('/api/sync/')) {
    const key = url.slice(10);
    if (!SYNC_KEYS.has(key) || !('value' in body)) fail(400, 'Invalid data');
    const at = new Date().toISOString();
    run('INSERT OR REPLACE INTO user_data VALUES(?,?,?,?)', u.id, key, JSON.stringify(body.value), at);
    return { ok: true, updated_at: at };
  }

  if (!url.startsWith('/api/admin/')) fail(404, 'not found');
  if (!isAdmin) fail(403, 'forbidden');
  return adminApi(req, url, body, u);
}
