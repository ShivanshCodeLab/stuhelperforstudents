// First-run admin account and the reset-password command.
import { randomBytes, randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { ADMIN_EMAIL, DATA, one, run, hash, lower } from './db.mjs';

// Create the administrator on first start.
if (!one('SELECT 1 FROM users WHERE admin = 1')) {
  const pw = randomBytes(6).toString('base64url');
  run('INSERT INTO users(id,email,pass,admin,data) VALUES(?,?,?,1,?)', randomUUID(), ADMIN_EMAIL, hash(pw), '{}');
  writeFileSync(path.join(DATA, 'admin-login.txt'), `Email: ${ADMIN_EMAIL}\nPassword: ${pw}\n`);
  console.log(`\nAdmin account created -> ${ADMIN_EMAIL} / ${pw}  (also saved in data/admin-login.txt)`);
}
// Forgot password: node server/index.mjs reset-password <email> <new password>
if (process.argv[2] === 'reset-password') {
  const [email, pw] = process.argv.slice(3);
  if (!pw || pw.length < 8) {
    console.log('Usage: node server/index.mjs reset-password <email> <password, 8+ characters>');
    process.exit(1);
  }
  const r = run('UPDATE users SET pass = ? WHERE email = ?', hash(pw), lower(email));
  if (r.changes) run('DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE email = ?)', lower(email));
  console.log(r.changes ? 'Password updated.' : 'No account with that email.');
  process.exit(r.changes ? 0 : 1);
}
