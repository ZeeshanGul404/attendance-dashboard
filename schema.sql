-- Attendance Dashboard schema for Neon Postgres.
-- Run this once in the Neon SQL Editor (safe to re-run).

CREATE TABLE IF NOT EXISTS students (
  id          BIGSERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  roll_number TEXT NOT NULL UNIQUE,
  class_name  TEXT NOT NULL,
  phone       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS attendance (
  id         BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  date       DATE NOT NULL,
  status     TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late', 'leave')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance (date);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance (student_id, date);
CREATE INDEX IF NOT EXISTS idx_students_class ON students (class_name);
