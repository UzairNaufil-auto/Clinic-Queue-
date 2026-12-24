// Adds invented patients for the last 14 days so the charts have something to show.
const { mysql, config, database } = require('../db');
const { complaints, cities } = require('../options');

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const first = ['Ali', 'Ayesha', 'Hamza', 'Fatima', 'Usman', 'Zainab', 'Bilal', 'Maryam', 'Saad', 'Hira'];
const last = ['Khan', 'Sheikh', 'Siddiqui', 'Ansari', 'Qureshi', 'Memon'];

(async () => {
  const db = await mysql.createConnection({ ...config, database });
  const [doctors] = await db.query('SELECT id, specialty FROM doctors');
  let added = 0;
  for (let daysAgo = 13; daysAgo >= 0; daysAgo--) {
    const count = 4 + Math.floor(Math.random() * 9);
    for (let i = 0; i < count; i++) {
      const complaint = pick(Object.keys(complaints));
      const doctor = pick(doctors.filter((d) => d.specialty === complaints[complaint]));
      if (!doctor) continue;
      const [p] = await db.execute('INSERT INTO patients (name, age, city, area) VALUES (?, ?, ?, ?)',
        [`${pick(first)} ${pick(last)} (demo)`, 5 + Math.floor(Math.random() * 65), 'Karachi', pick(cities.Karachi)]);
      const [[{ token }]] = await db.execute(
        'SELECT COALESCE(MAX(token_no), 0) + 1 AS token FROM visits WHERE doctor_id = ? AND visit_date = CURDATE() - INTERVAL ? DAY',
        [doctor.id, daysAgo]);
      await db.execute(
        'INSERT INTO visits (patient_id, doctor_id, complaint, token_no, visit_date, status) VALUES (?, ?, ?, ?, CURDATE() - INTERVAL ? DAY, ?)',
        [p.insertId, doctor.id, complaint, token, daysAgo, daysAgo > 0 ? 'seen' : 'waiting']);
      added++;
    }
  }
  await db.end();
  console.log(`Added ${added} demo visits.`);
})().catch((err) => { console.error('Demo data failed:', err.message || err.code); process.exit(1); });
