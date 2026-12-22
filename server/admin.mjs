// Admin-only API (/api/admin/*).
import { one, all, run, clean, fail, student, list, add, log, FIELDS } from './db.mjs';

export function adminApi(req, url, body, u) {
  const route = req.method + ' ' + url;
  if (route === 'GET /api/admin/data') {
    const out = { students: all('SELECT * FROM users WHERE admin = 0 ORDER BY rowid DESC').map(student) };
    for (const t of [...Object.keys(FIELDS), 'book_requests', 'settings', 'audit_log']) out[t] = list(t);
    out.audit_log = out.audit_log.slice(0, 200);
    return out;
  }
  const [, , , table, id] = url.split('/');
  if (route === 'PUT /api/admin/settings/exam') {
    const value = { title: clean(body.title, 120) || 'Upcoming Exams', date: clean(body.date, 20) };
    run("DELETE FROM records WHERE tbl = 'settings'");
    add('settings', { key: 'exam', value });
    log(u.email, 'Exam date set: ' + value.date);
    return { ok: true };
  }
  if (req.method === 'POST' && !id && Object.hasOwn(FIELDS, table)) {
    const data = {};
    for (const k of FIELDS[table]) if (body[k] !== undefined && body[k] !== '') data[k] = clean(body[k], 4000);
    if (!data.title && !data.chapter) fail(400, 'Please fill the required fields.');
    const row = add(table, data);
    log(u.email, `Added to ${table}: ${data.title || data.chapter}`);
    return { row };
  }
  if (req.method === 'PATCH') {
    if (table === 'students') {
      const s = one('SELECT * FROM users WHERE id = ? AND admin = 0', id);
      if (!s) fail(404, 'Student not found');
      run(
        'UPDATE users SET data = ? WHERE id = ?',
        JSON.stringify({ ...JSON.parse(s.data), status: body.status === 'Suspended' ? 'Suspended' : 'Active' }),
        id,
      );
    } else {
      const r = one('SELECT * FROM records WHERE id = ? AND tbl = ?', id, table);
      if (!r || !(Object.hasOwn(FIELDS, table) || table === 'book_requests')) fail(404, 'Not found');
      const data = JSON.parse(r.data);
      const allowed = table === 'book_requests' ? ['status'] : [...FIELDS[table], 'active'];
      for (const k of allowed)
        if (k in body) data[k] = k === 'active' ? body[k] === true || body[k] === 'true' : clean(body[k], 4000);
      run('UPDATE records SET data = ? WHERE id = ?', JSON.stringify(data), id);
    }
    log(u.email, 'Updated ' + table);
    return { ok: true };
  }
  if (req.method === 'DELETE') {
    if (table === 'students') {
      if (run('DELETE FROM users WHERE id = ? AND admin = 0', id).changes) {
        run('DELETE FROM sessions WHERE user_id = ?', id);
        run('DELETE FROM user_data WHERE user_id = ?', id);
      }
    } else if (Object.hasOwn(FIELDS, table) || table === 'book_requests')
      run('DELETE FROM records WHERE id = ? AND tbl = ?', id, table);
    else fail(400, 'Not allowed');
    log(u.email, 'Deleted from ' + table);
    return { ok: true };
  }
  fail(404, 'not found');
}
