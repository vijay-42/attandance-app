-- ============================================
-- RRH ATTENDANCE - Database Schema
-- Run: psql -U postgres -f schema.sql
-- ============================================

CREATE DATABASE attendance_db;
\c attendance_db;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Admins
CREATE TABLE IF NOT EXISTS "Admins" (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Shifts (A, B, C, General, or custom)
CREATE TABLE IF NOT EXISTS "Shifts" (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL UNIQUE,
    "startTime" VARCHAR(255) NOT NULL,
    "endTime" VARCHAR(255) NOT NULL,
    "lateThresholdMinutes" INTEGER DEFAULT 15,
    "isOvernight" BOOLEAN DEFAULT FALSE,
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Users
CREATE TABLE IF NOT EXISTS "Users" (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "employeeId" VARCHAR(255) UNIQUE,
    name VARCHAR(255) NOT NULL,
    department VARCHAR(255) NOT NULL DEFAULT 'General',
    "shiftId" UUID REFERENCES "Shifts"(id) ON DELETE SET NULL,
    "weekOffDays" JSON DEFAULT '["sunday"]',
    "faceDescriptors" JSON,
    "photoPath" VARCHAR(255),
    "credentialId" TEXT,
    "publicKey" TEXT,
    counter INTEGER DEFAULT 0,
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Attendance
CREATE TABLE IF NOT EXISTS "Attendances" (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "userId" UUID NOT NULL REFERENCES "Users"(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    time VARCHAR(255) NOT NULL,
    "checkInAt" TIMESTAMP WITH TIME ZONE,
    "checkOutAt" TIMESTAMP WITH TIME ZONE,
    "checkOutTime" VARCHAR(255),
    "totalHours" FLOAT DEFAULT 0,
    "isLate" BOOLEAN DEFAULT FALSE,
    "markedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Settings
CREATE TABLE IF NOT EXISTS "Settings" (
    id INTEGER PRIMARY KEY DEFAULT 1,
    "officeStartTime" VARCHAR(255) DEFAULT '09:00',
    "officeEndTime" VARCHAR(255) DEFAULT '17:00',
    "lateThresholdMinutes" INTEGER DEFAULT 15,
    timezone VARCHAR(255) DEFAULT 'Asia/Kolkata',
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Holidays
CREATE TABLE IF NOT EXISTS "Holidays" (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    date DATE NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    description VARCHAR(255),
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Seed default settings
INSERT INTO "Settings" (id, "officeStartTime", "officeEndTime", "lateThresholdMinutes", timezone)
VALUES (1, '09:00', '17:00', 15, 'Asia/Kolkata')
ON CONFLICT (id) DO NOTHING;

-- Seed default shifts
INSERT INTO "Shifts" (name, "startTime", "endTime", "lateThresholdMinutes", "isOvernight")
VALUES
  ('General', '09:00', '17:00', 15, FALSE),
  ('A', '06:00', '14:00', 10, FALSE),
  ('B', '14:00', '22:00', 10, FALSE),
  ('C', '22:00', '06:00', 10, TRUE)
ON CONFLICT (name) DO NOTHING;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_attendance_user ON "Attendances"("userId");
CREATE INDEX IF NOT EXISTS idx_attendance_date ON "Attendances"(date);
CREATE INDEX IF NOT EXISTS idx_attendance_late ON "Attendances"("isLate") WHERE "isLate" = TRUE;
CREATE INDEX IF NOT EXISTS idx_user_department ON "Users"(department);
CREATE INDEX IF NOT EXISTS idx_user_shift ON "Users"("shiftId");
CREATE INDEX IF NOT EXISTS idx_admin_email ON "Admins"(email);
CREATE INDEX IF NOT EXISTS idx_holiday_date ON "Holidays"(date);
