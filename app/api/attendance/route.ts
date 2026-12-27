import { NextResponse } from "next/server";
import { isValidDateString, isValidMonthString, validateAttendanceBatch } from "@/lib/attendance";
import { dbMode, getAttendance, listStudents, upsertAttendance } from "@/lib/db";

export const dynamic = "force-dynamic";
const fail = (msg: string, status = 500) => NextResponse.json({ error: msg, mode: dbMode() }, { status });

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date") ?? undefined;
  const month = searchParams.get("month") ?? undefined;
  if (date && !isValidDateString(date)) return fail("date must be YYYY-MM-DD.", 400);
  if (month && !isValidMonthString(month)) return fail("month must be YYYY-MM.", 400);
  try { return NextResponse.json({ mode: dbMode(), records: await getAttendance({ date, month }) }); }
  catch { return fail("Could not load attendance. Check the database connection and schema."); }
}
export async function POST(req: Request) {
  let body: any; try { body = await req.json(); } catch { return fail("Invalid JSON body.", 400); }
  const { error, value } = validateAttendanceBatch(body);
  if (error || !value) return fail(error ?? "Invalid attendance.", 400);
  try {
    const ids = new Set((await listStudents()).map((s) => s.id));
    if (value.records.some((r) => !ids.has(r.studentId))) return fail("One or more studentIds do not exist.", 400);
    const saved = await upsertAttendance(value.date, value.records);
    return NextResponse.json({ mode: dbMode(), saved, date: value.date });
  } catch { return fail("Could not save attendance."); }
}
