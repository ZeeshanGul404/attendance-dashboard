import { NextResponse } from "next/server";
import { addDays, attendancePercent, countStatuses, isValidMonthString, monthOf, summarize, todayPKT } from "@/lib/attendance";
import { dbMode, getAttendance, listStudents, pingDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Dashboard + monthly report aggregates. ?month=YYYY-MM (default: current PKT month). */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const today = todayPKT();
  const month = searchParams.get("month") ?? monthOf(today);
  if (!isValidMonthString(month)) return NextResponse.json({ error: "month must be YYYY-MM.", mode: dbMode() }, { status: 400 });
  try {
    await pingDb(); // honest connected check when DATABASE_URL is set
    const students = await listStudents();
    const monthRecords = await getAttendance({ month });
    const todayRecords = month === monthOf(today) ? monthRecords.filter((r) => r.date === today) : await getAttendance({ date: today });
    const todayCounts = countStatuses(todayRecords);
    const monthCounts = countStatuses(monthRecords);
    const summary = summarize(students, monthRecords);
    const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    const weekRecords = month === monthOf(today) && last7[0].startsWith(month) ? monthRecords : await getAttendance({});
    const week = last7.map((date) => {
      const c = countStatuses(weekRecords.filter((r) => r.date === date));
      return { date, ...c, percent: attendancePercent(c) };
    });
    return NextResponse.json({
      mode: dbMode(), today, month,
      totalStudents: students.length,
      classes: [...new Set(students.map((s) => s.className))].sort(),
      todayCounts, todayPercent: attendancePercent(todayCounts),
      markedToday: todayRecords.length,
      monthCounts, monthPercent: attendancePercent(monthCounts),
      lowAttendance: summary.filter((s) => s.percent !== null && s.percent < 75).sort((a, b) => (a.percent ?? 0) - (b.percent ?? 0)),
      summary, week,
    });
  } catch {
    return NextResponse.json({ error: "Could not load stats. If DATABASE_URL is set, check the Neon connection string and that schema.sql has been run.", mode: dbMode() }, { status: 500 });
  }
}
