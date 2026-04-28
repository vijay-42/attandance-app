const { Sequelize } = require('sequelize');

// Production (Vercel/Render/Supabase): use DATABASE_URL connection string
// Local dev: use individual DB_* env vars
const isProduction = process.env.NODE_ENV === 'production';
const databaseUrl = process.env.DATABASE_URL;

let sequelize;

if (databaseUrl) {
  // Single connection string from Supabase, Render, Heroku, etc.
  sequelize = new Sequelize(databaseUrl, {
    dialect: 'postgres',
    logging: false,
    dialectOptions: {
      ssl: { require: true, rejectUnauthorized: false },
    },
  });
} else {
  sequelize = new Sequelize(
    process.env.DB_NAME || 'attendance_db',
    process.env.DB_USER || 'postgres',
    process.env.DB_PASS || 'vijay@123',
    {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      dialect: 'postgres',
      logging: false,
      ...(isProduction
        ? { dialectOptions: { ssl: { require: true, rejectUnauthorized: false } } }
        : {}),
    }
  );
}

module.exports = sequelize;
