# StuHelper

Students ke liye study workspace: syllabus, assignments, library, notes, focus timer, flashcards, PDF aur image tools, aur admin console.

## Chalane ka tarika

1. [Node.js](https://nodejs.org) 22.13 ya naya install karein. `npm install` ki zaroorat nahi.
2. `start.bat` double-click karein (Windows), ya terminal me `node server/index.mjs`.
3. Browser me http://localhost:3000 kholen.

Band karne ke liye terminal me `Ctrl + C`.

## Login

- **Student:** "New Student Register" se account banayein, phir email ya 10-digit mobile number se login karein.
- **Admin:** login page par "Admin Login" tab. Email `admin@stuhelper.local`; password pehli baar chalane par `data/admin-login.txt` me banta hai.
- **Password bhool gaye:** `node server/index.mjs reset-password email@example.com NayaPassword`

## Features

- Student: overview, workspace, library, syllabus, assignments, productivity, student toolkit, documents, image studio, settings.
- Admin: students, notices, exam date, assignments, syllabus, library, requests, audit log.

## Folder structure

```
server/
  index.mjs    web server (yahin se start hota hai)
  api.mjs      login aur student API
  admin.mjs    admin API
  db.mjs       database aur helpers
  setup.mjs    admin account aur password reset
public/
  *.html       pages
  sw.js        offline support
  assets/css/  style, login, admin
  assets/js/   core/ (login, sync), shared/ (common), pages/ (har page ka)
  assets/images/
data/          aapka database (pehli baar chalane par banta hai)
```

## Dhyan dein

- Saara data `data/` folder me hai. Backup ke liye ise copy karein. Ise GitHub par upload na karein (`.gitignore` me hai).
- Server sirf isi computer par chalta hai.
- PDF/Word tools ki kuch libraries ko pehli baar internet chahiye.
- Port badalna ho (PowerShell): `$env:PORT=4000; node server/index.mjs`, phir browser me wahi port kholen.
