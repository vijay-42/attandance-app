# FaceAttend — Face Recognition Attendance System

## What You Need

- **Node.js** (v16+) → https://nodejs.org
- **PostgreSQL** (running) → https://www.postgresql.org/download

---

## Run in 2 Commands

```
npm run setup
npm start
```

That's it. Open **http://localhost:3000** in your browser.

---

## What Happens Automatically

1. **`npm run setup`** — installs backend + frontend dependencies
2. **`npm start`** — starts both servers in one terminal:
   - Auto-creates `.env` files from templates
   - Auto-creates the database if it doesn't exist
   - Auto-creates all tables
   - Seeds default office settings (9:00 AM – 5:00 PM)

---

## One-Time Setup (if PostgreSQL password is not default)

Open `backend/.env` and change `DB_PASS` to your PostgreSQL password:

```
DB_PASS=your_actual_password
```

Then `npm start` again.

---

## How to Use

### For Employees (no login)
- Open **http://localhost:3000**
- Click **Face Attendance**
- Camera auto-starts — just stand in front of it
- **First scan of the day** → checks you in
- **Scan again when leaving** → checks you out + shows total hours
- Full-screen welcome with your photo, name, and weekly stats

### For Admin
- Go to **http://localhost:3000/admin-login**
- Click **Register** tab → create admin account
- Dashboard gives you:
  - **Register User** — add employees with face + fingerprint (3-step wizard)
  - **Records** — view/filter/export with check-in, check-out, hours
  - **Analytics** — charts, late reports, department insights
  - **Settings** — office hours, late threshold

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `password authentication failed` | Edit `backend/.env` → set your PostgreSQL password in `DB_PASS` |
| `ECONNREFUSED` on port 5432 | PostgreSQL not running. Start it: `brew services start postgresql` (macOS) or `sudo service postgresql start` (Linux) |
| `npm install` fails | Check Node version: `node -v` (needs v16+) |
| Camera not working | Allow camera permission in browser. Use Chrome/Edge. |
| Blank page | Make sure both backend + frontend are running (check terminal) |
| Port in use | Change `PORT` in `backend/.env` or kill the process |
