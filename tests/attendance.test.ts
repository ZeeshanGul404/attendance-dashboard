import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, attendancePercent, countStatuses, isValidDateString, reportCsv, todayPKT, validateAttendanceBatch, validateStudentInput } from "../lib/attendance.ts";

test("percent: present+late over present+late+absent, leave excluded", () => {
  assert.equal(attendancePercent({ present: 8, late: 1, absent: 1 }), 90);
  assert.equal(attendancePercent({ present: 0, late: 0, absent: 0 }), null);
  assert.equal(attendancePercent({ present: 1, late: 0, absent: 2 }), 33.3);
});
test("countStatuses", () => {
  assert.deepEqual(countStatuses([{ status: "present" }, { status: "late" }, { status: "present" }]), { present: 2, absent: 0, late: 1, leave: 0, total: 3 });
});
test("todayPKT uses Karachi date, not UTC", () => {
  // 2026-12-27T20:30Z is already 2026-12-28 01:30 in Karachi (UTC+5)
  assert.equal(todayPKT(new Date("2026-12-27T20:30:00Z")), "2026-12-28");
  assert.equal(todayPKT(new Date("2026-12-27T10:00:00Z")), "2026-12-27");
});
test("date validation rejects impossible dates", () => {
  assert.equal(isValidDateString("2026-02-30"), false);
  assert.equal(isValidDateString("2026-12-28"), true);
  assert.equal(isValidDateString("28-12-2026"), false);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});
test("student validation", () => {
  assert.ok(validateStudentInput({ name: "", rollNumber: "1", className: "A" }).error);
  assert.ok(validateStudentInput({ name: "Ali", rollNumber: "1", className: "A", phone: "abc!" }).error);
  assert.equal(validateStudentInput({ name: " Ali ", rollNumber: " WD-1 ", className: "A" }).value?.name, "Ali");
});
test("attendance batch validation: status, future, duplicates", () => {
  const today = "2026-12-28";
  assert.ok(validateAttendanceBatch({ date: today, records: [{ studentId: 1, status: "sleeping" }] }, today).error);
  assert.ok(validateAttendanceBatch({ date: "2026-12-29", records: [{ studentId: 1, status: "present" }] }, today).error);
  assert.ok(validateAttendanceBatch({ date: today, records: [{ studentId: 1, status: "present" }, { studentId: 1, status: "absent" }] }, today).error);
  assert.equal(validateAttendanceBatch({ date: today, records: [{ studentId: 1, status: "late" }] }, today).value?.records[0].status, "late");
});
test("CSV export escapes commas and quotes", () => {
  const csv = reportCsv([{ name: 'Ali, "A"', rollNumber: "WD-1", className: "Batch A", present: 9, absent: 1, late: 0, leave: 2, percent: 90 }], "2026-12");
  assert.match(csv, /"Ali, ""A""",WD-1,Batch A,9,1,0,2,90/);
  assert.match(csv, /^Attendance Report,2026-12/);
});
