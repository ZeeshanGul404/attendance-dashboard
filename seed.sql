-- Attendance Dashboard demo seed for Neon. Run AFTER schema.sql in the Neon SQL Editor.
-- Safe to re-run: students insert ON CONFLICT DO NOTHING; attendance upserts by (student, date).
-- Dates are relative to today in Asia/Karachi, last 14 days, Sundays skipped.

INSERT INTO students (name, roll_number, class_name) VALUES
  ('Ahmed Raza', 'WD-001', 'Web Dev Batch A'),
  ('Fatima Noor', 'WD-002', 'Web Dev Batch A'),
  ('Ali Hassan', 'WD-003', 'Web Dev Batch A'),
  ('Ayesha Khan', 'WD-004', 'Web Dev Batch A'),
  ('Usman Tariq', 'WD-005', 'Web Dev Batch A'),
  ('Hira Shahid', 'WD-006', 'Web Dev Batch A'),
  ('Bilal Ahmed', 'WD-101', 'Web Dev Batch B'),
  ('Maryam Aslam', 'WD-102', 'Web Dev Batch B'),
  ('Hamza Iqbal', 'WD-103', 'Web Dev Batch B'),
  ('Zainab Tariq', 'WD-104', 'Web Dev Batch B'),
  ('Omar Farooq', 'WD-105', 'Web Dev Batch B'),
  ('Iqra Bibi', 'WD-106', 'Web Dev Batch B')
ON CONFLICT (roll_number) DO NOTHING;

-- Demo attendance. Student WD-005 is the low-attendance example.
INSERT INTO attendance (student_id, date, status)
SELECT s.id,
       ((now() AT TIME ZONE 'Asia/Karachi')::date - d.offset_days),
       CASE
         WHEN s.roll_number = 'WD-005' AND d.offset_days % 2 = 0 THEN 'absent'
         WHEN (s.rn * 7 + d.offset_days * 3) % 17 = 0 THEN 'absent'
         WHEN (s.rn * 7 + d.offset_days * 3) % 17 IN (1, 2) THEN 'late'
         WHEN (s.rn * 7 + d.offset_days * 3) % 17 = 3 THEN 'leave'
         ELSE 'present'
       END
FROM (SELECT id, roll_number, ROW_NUMBER() OVER (ORDER BY roll_number) AS rn FROM students
      WHERE roll_number IN ('WD-001','WD-002','WD-003','WD-004','WD-005','WD-006','WD-101','WD-102','WD-103','WD-104','WD-105','WD-106')) s
CROSS JOIN generate_series(0, 13) AS d(offset_days)
WHERE EXTRACT(DOW FROM ((now() AT TIME ZONE 'Asia/Karachi')::date - d.offset_days)) <> 0
ON CONFLICT (student_id, date) DO UPDATE SET status = EXCLUDED.status;
