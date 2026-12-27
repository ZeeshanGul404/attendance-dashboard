export type Status = "present" | "absent" | "late" | "leave";
export const STATUSES: Status[] = ["present", "absent", "late", "leave"];
export interface Student { id: number; name: string; rollNumber: string; className: string; phone: string | null; createdAt?: string }
export interface AttendanceRecord { id?: number; studentId: number; date: string; status: Status }
export interface Counts { present: number; absent: number; late: number; leave: number; total: number }

/** Attendance % rule: (present + late) / (present + late + absent). Leave is excluded. */
export function attendancePercent(c: Pick<Counts, "present" | "absent" | "late">): number | null {
  const denom = c.present + c.late + c.absent;
  if (denom === 0) return null;
  return Math.round(((c.present + c.late) / denom) * 1000) / 10;
}
export function countStatuses(records: { status: Status }[]): Counts {
  const c: Counts = { present: 0, absent: 0, late: 0, leave: 0, total: records.length };
  for (const r of records) c[r.status]++;
  return c;
}
/** Today in Asia/Karachi as YYYY-MM-DD (no UTC off-by-one). */
export function todayPKT(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
export function isValidDateString(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
export function isValidMonthString(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}
export function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function monthOf(dateStr: string): string { return dateStr.slice(0, 7); }
export function validateStudentInput(body: any): { error?: string; value?: { name: string; rollNumber: string; className: string; phone: string | null } } {
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const rollNumber = typeof body?.rollNumber === "string" ? body.rollNumber.trim() : "";
  const className = typeof body?.className === "string" ? body.className.trim() : "";
  const phoneRaw = typeof body?.phone === "string" ? body.phone.trim() : "";
  if (!name || name.length > 80) return { error: "Name is required (max 80 characters)." };
  if (!rollNumber || rollNumber.length > 30) return { error: "Roll number is required (max 30 characters)." };
  if (!className || className.length > 60) return { error: "Class/group is required (max 60 characters)." };
  if (phoneRaw && !/^[+0-9][0-9\s-]{6,19}$/.test(phoneRaw)) return { error: "Phone number format looks invalid." };
  return { value: { name, rollNumber, className, phone: phoneRaw || null } };
}
export function validateAttendanceBatch(body: any, today = todayPKT()): { error?: string; value?: { date: string; records: { studentId: number; status: Status }[] } } {
  if (!isValidDateString(body?.date)) return { error: "Date must be YYYY-MM-DD." };
  if (body.date > today) return { error: "Attendance cannot be marked for a future date." };
  if (!Array.isArray(body.records) || body.records.length === 0 || body.records.length > 500) return { error: "Records must be a non-empty list (max 500)." };
  const seen = new Set<number>(); const records: { studentId: number; status: Status }[] = [];
  for (const r of body.records) {
    const studentId = Number(r?.studentId);
    if (!Number.isInteger(studentId) || studentId <= 0) return { error: "Each record needs a valid studentId." };
    if (!STATUSES.includes(r?.status)) return { error: `Invalid status: ${String(r?.status)}. Use present, absent, late or leave.` };
    if (seen.has(studentId)) return { error: "Duplicate student in one batch." };
    seen.add(studentId); records.push({ studentId, status: r.status });
  }
  return { value: { date: body.date, records } };
}
function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function reportCsv(rows: { name: string; rollNumber: string; className: string; present: number; absent: number; late: number; leave: number; percent: number | null }[], month: string): string {
  const lines = [`Attendance Report,${month}`, "Name,Roll Number,Class,Present,Absent,Late,Leave,Attendance %"];
  for (const r of rows) lines.push([r.name, r.rollNumber, r.className, r.present, r.absent, r.late, r.leave, r.percent === null ? "" : r.percent].map(csvCell).join(","));
  return lines.join("\n") + "\n";
}
export function summarize(students: Student[], records: AttendanceRecord[]) {
  return students.map((s) => {
    const mine = records.filter((r) => r.studentId === s.id);
    const c = countStatuses(mine);
    return { student: s, ...c, percent: attendancePercent(c) };
  });
}
