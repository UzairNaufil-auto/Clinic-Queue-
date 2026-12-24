const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { mysql, config, database } = require('./db');
const options = require('./options');

const pool = mysql.createPool({ ...config, database, connectionLimit: 10 });
const app = express();

app.use(express.json({ limit: '10kb' }));
app.use(session({
  secret: crypto.randomBytes(32).toString('hex'), // restarting the server logs the admin out
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'strict', maxAge: 8 * 60 * 60 * 1000 },
}));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/chart.js', (req, res) =>
  res.sendFile(path.join(__dirname, 'node_modules/chart.js/dist/chart.umd.min.js')));

app.get('/api/options', (req, res) =>
  res.json({ complaints: Object.keys(options.complaints), cities: options.cities }));

// ---------- Patient registration ----------
app.post('/api/visits', async (req, res) => {
  const body = req.body || {};
  const name = String(body.name || '').trim();
  const age = Number(body.age);
  const { city, area, complaint } = body;
  if (name.length < 2 || name.length > 100 || !Number.isInteger(age) || age < 0 || age > 120 ||
      !Object.hasOwn(options.cities, city) || !options.cities[city].includes(area) ||
      !Object.hasOwn(options.complaints, complaint)) {
    return res.status(400).json({ error: 'Please check your details and try again.' });
  }

  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    // Lock the matching doctors so two people cannot get the same token.
    const [doctors] = await db.execute(
      'SELECT id, name FROM doctors WHERE specialty = ? ORDER BY id FOR UPDATE',
      [options.complaints[complaint]]);
    if (!doctors.length) {
      await db.rollback();
      return res.status(409).json({ error: 'No doctor is available for this complaint.' });
    }
    // Choose the doctor with the shortest waiting queue today.
    const [queues] = await db.query(
      "SELECT doctor_id, SUM(status = 'waiting') AS waiting, MAX(token_no) AS last_token FROM visits WHERE visit_date = CURDATE() AND doctor_id IN (?) GROUP BY doctor_id",
      [doctors.map((d) => d.id)]);
    const info = (id) => queues.find((q) => q.doctor_id === id) || { waiting: 0, last_token: 0 };
    const doctor = doctors.reduce((a, b) => (Number(info(b.id).waiting) < Number(info(a.id).waiting) ? b : a));
    const token = Number(info(doctor.id).last_token) + 1;

    const [patient] = await db.execute(
      'INSERT INTO patients (name, age, city, area) VALUES (?, ?, ?, ?)', [name, age, city, area]);
    await db.execute(
      'INSERT INTO visits (patient_id, doctor_id, complaint, token_no, visit_date) VALUES (?, ?, ?, ?, CURDATE())',
      [patient.insertId, doctor.id, complaint, token]);
    await db.commit();
    res.status(201).json({ doctor: doctor.name, token });
  } catch (err) {
    await db.rollback();
    throw err;
  } finally {
    db.release();
  }
});

// ---------- Admin ----------
app.post('/api/admin/login', async (req, res, next) => {
  const { username, password } = req.body || {};
  const [rows] = await pool.execute('SELECT password_hash FROM admins WHERE username = ?', [String(username || '')]);
  if (!rows.length || !(await bcrypt.compare(String(password || ''), rows[0].password_hash))) {
    return res.status(401).json({ error: 'Wrong username or password.' });
  }
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.admin = true;
    res.json({ ok: true });
  });
});

app.post('/api/admin/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));

const requireAdmin = (req, res, next) =>
  req.session.admin ? next() : res.status(401).json({ error: 'Please log in.' });

app.get('/api/admin/dashboard', requireAdmin, async (req, res) => {
  const where = [];
  const values = [];
  const filters = {
    from: 'v.visit_date >= ?', to: 'v.visit_date <= ?', doctor: 'v.doctor_id = ?',
    area: 'p.area = ?', complaint: 'v.complaint = ?',
  };
  for (const [key, sql] of Object.entries(filters)) {
    if (typeof req.query[key] === 'string' && req.query[key]) {
      where.push(sql);
      values.push(req.query[key]);
    }
  }
  const from = `FROM visits v JOIN patients p ON p.id = v.patient_id JOIN doctors d ON d.id = v.doctor_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}`;

  const [[totals]] = await pool.execute(
    `SELECT COUNT(*) AS total, SUM(v.status = 'waiting') AS waiting, SUM(v.status = 'seen') AS seen ${from}`, values);
  const [perDay] = await pool.execute(
    `SELECT v.visit_date AS label, COUNT(*) AS count ${from} GROUP BY v.visit_date ORDER BY v.visit_date`, values);
  const [perComplaint] = await pool.execute(
    `SELECT v.complaint AS label, COUNT(*) AS count ${from} GROUP BY v.complaint ORDER BY count DESC`, values);
  const [queue] = await pool.execute(
    `SELECT v.id, v.visit_date, v.token_no, p.name, p.age, p.city, p.area, v.complaint, d.name AS doctor, v.status
     ${from} ORDER BY v.visit_date DESC, v.status = 'seen', d.name, v.token_no LIMIT 200`, values);
  const [doctors] = await pool.query('SELECT id, name FROM doctors ORDER BY name');

  res.json({
    totals: { total: Number(totals.total), waiting: Number(totals.waiting || 0), seen: Number(totals.seen || 0) },
    perDay, perComplaint, queue, doctors,
  });
});

app.patch('/api/admin/visits/:id/seen', requireAdmin, async (req, res) => {
  const [result] = await pool.execute("UPDATE visits SET status = 'seen' WHERE id = ?", [req.params.id]);
  res.status(result.affectedRows ? 200 : 404).json({ ok: !!result.affectedRows });
});

app.use((err, req, res, next) => {
  console.error(err.message || err.code);
  res.status(err.status || 500).json({ error: 'Something went wrong. Check the server window.' });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, '127.0.0.1', () => {
  console.log(`Patient form: http://localhost:${port}`);
  console.log(`Dashboard:    http://localhost:${port}/admin.html`);
});
