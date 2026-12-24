// Creates the database, tables, doctors and the admin login. Safe to run again.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { mysql, config, database } = require('../db');

(async () => {
  const user = process.env.ADMIN_USER;
  const password = process.env.ADMIN_PASSWORD;
  if (!user || !password || password.length < 8) {
    throw new Error('Set ADMIN_USER and ADMIN_PASSWORD (8+ characters) in the .env file.');
  }
  const db = await mysql.createConnection({ ...config, multipleStatements: true });
  await db.query(`CREATE DATABASE IF NOT EXISTS \`${database}\``);
  await db.query(`USE \`${database}\``);
  await db.query(fs.readFileSync(path.join(__dirname, '../sql/schema.sql'), 'utf8'));

  const [[{ n }]] = await db.query('SELECT COUNT(*) AS n FROM doctors');
  if (n === 0) {
    await db.query("INSERT INTO doctors (name, specialty) VALUES ('Dr. Ahmed','General'), ('Dr. Sara','Skin'), ('Dr. Bilal','Orthopaedic')");
  }
  await db.execute(
    'INSERT INTO admins (username, password_hash) VALUES (?, ?) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)',
    [user, await bcrypt.hash(password, 10)]
  );
  await db.end();
  console.log('Setup complete. Now run: npm start');
})().catch((err) => { console.error('Setup failed:', err.message || err.code); process.exit(1); });
