import { neon } from "@neondatabase/serverless";
import type { AttendanceRecord, Status, Student } from "./attendance";
import { SEED_STUDENTS, seedAttendance } from "./seed-data";

/**
 * Server-only data layer.
 * - DATABASE_URL set  -> Neon Postgres (parameterized queries only).
 * - DATABASE_URL unset -> DEMO MODE: in-memory seeded data, writes last for the server session.
 * Mode is reported to the client so the UI badge is always honest.
 */
export type Mode = "neon" | "demo";
export function dbMode(): Mode { return process.env.DATABASE_URL ? "neon" : "demo"; }

function sql() { return neon(process.env.DATABASE_URL!); }

// ---- demo store (survives hot reload via globalThis) ----
interface DemoStore { students: Student[]; attendance: AttendanceRecord[]; nextId: number }
const g = globalThis as any;
function demo(): DemoStore {
  if (!g.__attendanceDemo) {
    g.__attendanceDemo = {
      students: SEED_STUDENTS.map((s, i) => ({ ...s, id: i + 1 })),
      attendance: seedAttendance(),
      nextId: SEED_STUDENTS.length + 1,
    } as DemoStore;
  }
  return g.__attendanceDemo;
}

const rowToStudent = (r: any): Student => ({ id: Number(r.id), name: r.name, rollNumber: r.roll_number, className: r.class_name, phone: r.phone ?? null, createdAt: r.created_at ? String(r.created_at) : undefined });
const rowToRecord = (r: any): AttendanceRecord => ({ id: Number(r.id), studentId: Number(r.student_id), date: String(r.date).slice(0, 10), status: r.status as Status });

export async function listStudents(): Promise<Student[]> {
  if (dbMode() === "demo") return [...demo().students].sort((a, b) => a.className.localeCompare(b.className) || a.rollNumber.localeCompare(b.rollNumber));
  const rows = await sql().query("SELECT id, name, roll_number, class_name, phone, created_at FROM students ORDER BY class_name, roll_number");
  return rows.map(rowToStudent);
}
export class DuplicateRollError extends Error {}
export async function createStudent(v: { name: string; rollNumber: string; className: string; phone: string | null }): Promise<Student> {
  if (dbMode() === "demo") {
    const d = demo();
    if (d.students.some((s) => s.rollNumber.toLowerCase() === v.rollNumber.toLowerCase())) throw new DuplicateRollError("Roll number already exists.");
    const s = { ...v, id: d.nextId++ }; d.students.push(s); return s;
  }
  try {
    const rows = await sql().query("INSERT INTO students (name, roll_number, class_name, phone) VALUES ($1,$2,$3,$4) RETURNING id, name, roll_number, class_name, phone, created_at", [v.name, v.rollNumber, v.className, v.phone]);
    return rowToStudent(rows[0]);
  } catch (e: any) { if (e?.code === "23505") throw new DuplicateRollError("Roll number already exists."); throw e; }
}
export async function updateStudent(id: number, v: { name: string; rollNumber: string; className: string; phone: string | null }): Promise<Student | null> {
  if (dbMode() === "demo") {
    const d = demo(); const s = d.students.find((x) => x.id === id); if (!s) return null;
    if (d.students.some((x) => x.id !== id && x.rollNumber.toLowerCase() === v.rollNumber.toLowerCase())) throw new DuplicateRollError("Roll number already exists.");
    Object.assign(s, v); return s;
  }
  try {
    const rows = await sql().query("UPDATE students SET name=$1, roll_number=$2, class_name=$3, phone=$4 WHERE id=$5 RETURNING id, name, roll_number, class_name, phone, created_at", [v.name, v.rollNumber, v.className, v.phone, id]);
    return rows[0] ? rowToStudent(rows[0]) : null;
  } catch (e: any) { if (e?.code === "23505") throw new DuplicateRollError("Roll number already exists."); throw e; }
}
export async function deleteStudent(id: number): Promise<boolean> {
  if (dbMode() === "demo") {
    const d = demo(); const before = d.students.length;
    d.students = d.students.filter((s) => s.id !== id);
    d.attendance = d.attendance.filter((r) => r.studentId !== id); // cascade
    return d.students.length < before;
  }
  const rows = await sql().query("DELETE FROM students WHERE id=$1 RETURNING id", [id]); // FK ON DELETE CASCADE removes attendance
  return rows.length > 0;
}
export async function getAttendance(filter: { date?: string; month?: string }): Promise<AttendanceRecord[]> {
  if (dbMode() === "demo") {
    return demo().attendance.filter((r) => (!filter.date || r.date === filter.date) && (!filter.month || r.date.startsWith(filter.month)));
  }
  if (filter.date) return (await sql().query("SELECT id, student_id, date::text AS date, status FROM attendance WHERE date=$1 ORDER BY student_id", [filter.date])).map(rowToRecord);
  if (filter.month) return (await sql().query("SELECT id, student_id, date::text AS date, status FROM attendance WHERE to_char(date,'YYYY-MM')=$1 ORDER BY date, student_id", [filter.month])).map(rowToRecord);
  return (await sql().query("SELECT id, student_id, date::text AS date, status FROM attendance ORDER BY date DESC, student_id LIMIT 5000")).map(rowToRecord);
}
export async function upsertAttendance(date: string, records: { studentId: number; status: Status }[]): Promise<number> {
  if (dbMode() === "demo") {
    const d = demo();
    for (const r of records) {
      const existing = d.attendance.find((x) => x.studentId === r.studentId && x.date === date);
      if (existing) existing.status = r.status; else d.attendance.push({ studentId: r.studentId, date, status: r.status });
    }
    return records.length;
  }
  const q = sql();
  for (const r of records) {
    await q.query(
      "INSERT INTO attendance (student_id, date, status) VALUES ($1,$2,$3) ON CONFLICT (student_id, date) DO UPDATE SET status=EXCLUDED.status",
      [r.studentId, date, r.status],
    );
  }
  return records.length;
}
/** Verifies a real DB query succeeds (for honest "Neon connected" badge). Demo mode returns true without a DB. */
export async function pingDb(): Promise<boolean> {
  if (dbMode() === "demo") return true;
  await sql().query("SELECT 1 AS ok");
  return true;
}
