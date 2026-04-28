const fs = require('fs');
const path = require('path');

// Auto-create .env from .env.example if missing (dev only)
const envPath = path.join(__dirname, '.env');
const envExamplePath = path.join(__dirname, '.env.example');
if (!fs.existsSync(envPath) && fs.existsSync(envExamplePath) && process.env.NODE_ENV !== 'production') {
  fs.copyFileSync(envExamplePath, envPath);
  console.log('Created .env file from .env.example — edit DB_PASS if needed');
}

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { Client } = require('pg');

const app = express();
const PORT = process.env.PORT || 5001;
const isProduction = process.env.NODE_ENV === 'production';

// Build allowed origins list (comma-separated in env, or default to localhost)
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    // Allow no-origin (curl, mobile apps, server-to-server)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
      return callback(null, true);
    }
    callback(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
};

// In production (Supabase), skip auto-create-database — the DB already exists.
// Only run this in local dev.
async function ensureDatabase() {
  if (isProduction || process.env.DATABASE_URL) {
    console.log('Skipping ensureDatabase (production / DATABASE_URL set)');
    return;
  }
  const dbName = process.env.DB_NAME || 'attendance_db';
  const client = new Client({
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASS || 'vijay@123',
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: 'postgres',
  });

  try {
    await client.connect();
    const res = await client.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [dbName]);
    if (res.rowCount === 0) {
      await client.query(`CREATE DATABASE "${dbName}"`);
      console.log(`Created database: ${dbName}`);
    }
    await client.end();
  } catch (err) {
    await client.end().catch(() => {});
    console.error('\n❌ Could not connect to PostgreSQL:');
    console.error(`   ${err.message}`);
    console.error('\n👉 Fix:');
    console.error('   1. Make sure PostgreSQL is running');
    console.error('   2. Check credentials in backend/.env (DB_USER, DB_PASS)');
    console.error('   3. Default user is "postgres" — update DB_PASS to your actual password\n');
    process.exit(1);
  }
}

async function start() {
  await ensureDatabase();

  const { syncDatabase } = require('./models');
  const userRoutes = require('./routes/userRoutes');
  const attendanceRoutes = require('./routes/attendanceRoutes');
  const adminRoutes = require('./routes/adminRoutes');
  const fingerprintRoutes = require('./routes/fingerprintRoutes');
  const settingsRoutes = require('./routes/settingsRoutes');
  const shiftRoutes = require('./routes/shiftRoutes');
  const holidayRoutes = require('./routes/holidayRoutes');
  const leaveRoutes = require('./routes/leaveRoutes');

  app.use(cors(corsOptions));
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

  app.use('/api/users', userRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/fingerprint', fingerprintRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/shifts', shiftRoutes);
  app.use('/api/holidays', holidayRoutes);
  app.use('/api/leaves', leaveRoutes);

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', env: isProduction ? 'production' : 'development', timestamp: new Date().toISOString() });
  });

  app.get('/', (req, res) => {
    res.json({ name: 'RRH Attendance API', status: 'running' });
  });

  try {
    await syncDatabase();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`\n✅ Backend ready on port ${PORT} (${isProduction ? 'production' : 'development'})\n`);
    });
  } catch (error) {
    console.error('Failed to sync database:', error);
    process.exit(1);
  }
}

start();

module.exports = app;
