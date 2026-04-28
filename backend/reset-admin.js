// Run: node reset-admin.js
// This deletes ALL admin accounts so you can register fresh.
// Useful when you forget your admin password.

require('dotenv').config();
const { Client } = require('pg');

(async () => {
  const c = new Client({
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASS || 'vijay@123',
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'attendance_db',
  });

  try {
    await c.connect();
    const before = await c.query('SELECT email FROM "Admins" ORDER BY "createdAt"');
    console.log('\nExisting admin accounts:');
    before.rows.forEach((r) => console.log('  -', r.email));

    if (before.rows.length === 0) {
      console.log('\nNo admin accounts found. Nothing to reset.');
      await c.end();
      return;
    }

    const result = await c.query('DELETE FROM "Admins"');
    console.log(`\n✅ Deleted ${result.rowCount} admin account(s).`);
    console.log('Now visit http://localhost:3000/admin-login and click Register to create a fresh admin.\n');
    await c.end();
  } catch (err) {
    console.error('❌ Error:', err.message);
    await c.end().catch(() => {});
    process.exit(1);
  }
})();
