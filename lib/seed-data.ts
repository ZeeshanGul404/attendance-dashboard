import { addDays, todayPKT, type AttendanceRecord, type Status, type Student } from "./attendance";

export const SEED_STUDENTS: Omit<Student, "id">[] = [
  ["Ahmed Raza", "WD-001", "Web Dev Batch A"], ["Fatima Noor", "WD-002", "Web Dev Batch A"],
  ["Ali Hassan", "WD-003", "Web Dev Batch A"], ["Ayesha Khan", "WD-004", "Web Dev Batch A"],
  ["Usman Tariq", "WD-005", "Web Dev Batch A"], ["Hira Shahid", "WD-006", "Web Dev Batch A"],
  ["Bilal Ahmed", "WD-101", "Web Dev Batch B"], ["Maryam Aslam", "WD-102", "Web Dev Batch B"],
  ["Hamza Iqbal", "WD-103", "Web Dev Batch B"], ["Zainab Tariq", "WD-104", "Web Dev Batch B"],
  ["Omar Farooq", "WD-105", "Web Dev Batch B"], ["Iqra Bibi", "WD-106", "Web Dev Batch B"],
].map(([name, rollNumber, className]) => ({ name, rollNumber, className, phone: null }));

/** Deterministic demo attendance for the last 14 days incl. today. Student 5 is the low-attendance example. */
export function seedAttendance(today = todayPKT()): AttendanceRecord[] {
  const records: AttendanceRecord[] = [];
  for (let offset = 13; offset >= 0; offset--) {
    const date = addDays(today, -offset);
    const dow = new Date(date + "T00:00:00Z").getUTCDay();
    if (dow === 0) continue; // Sunday off
    for (let sid = 1; sid <= 12; sid++) {
      let status: Status = "present";
      const k = (sid * 7 + offset * 3) % 17;
      if (sid === 5 && offset % 2 === 0) status = "absent"; // low attendance
      else if (k === 0) status = "absent";
      else if (k === 1 || k === 2) status = "late";
      else if (k === 3) status = "leave";
      records.push({ studentId: sid, date, status });
    }
  }
  return records;
}
