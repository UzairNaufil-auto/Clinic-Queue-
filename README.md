# Clinic Queue

Patient registration with daily token numbers, and an admin dashboard.

## Run it (Windows)

1. Install Node.js (LTS) from nodejs.org. MySQL Server must be installed and running.
2. Unzip, open the `clinic-queue` folder, type `cmd` in the address bar and press Enter.
3. `npm install`
4. `copy .env.example .env`
5. `notepad .env` - enter your MySQL password in DB_PASSWORD and choose an
   ADMIN_PASSWORD (8+ characters). Save.
6. `npm run setup`
7. `npm run demo` (optional: adds invented patients; each run adds more)
8. `npm start` - keep this window open.

- Patient form: http://localhost:3000
- Dashboard:    http://localhost:3000/admin.html (username `admin`)

Next time, only `npm start` is needed. Ctrl+C stops it.

## Common errors

| Message | Fix |
|---|---|
| Access denied for user | Wrong DB_PASSWORD in .env |
| ECONNREFUSED | MySQL is not running: open Services and start MySQL |
| EADDRINUSE | The app is already running; close the other window |

## Files

| File | Purpose |
|---|---|
| sql/schema.sql | Tables (read this first) |
| server.js | API, token logic, login, chart queries |
| options.js | Complaints, cities, areas |
| public/ | Patient form and dashboard |

## Limits

Runs on this computer only. Do not put it online or use real patient data
without HTTPS, login attempt limits, spam protection and backups.
