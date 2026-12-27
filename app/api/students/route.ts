import { NextResponse } from "next/server";
import { validateStudentInput } from "@/lib/attendance";
import { createStudent, dbMode, DuplicateRollError, listStudents } from "@/lib/db";

export const dynamic = "force-dynamic";
const fail = (msg: string, status = 500) => NextResponse.json({ error: msg, mode: dbMode() }, { status });

export async function GET() {
  try { return NextResponse.json({ mode: dbMode(), students: await listStudents() }); }
  catch { return fail("Could not load students. Check the database connection and schema."); }
}
export async function POST(req: Request) {
  let body: any; try { body = await req.json(); } catch { return fail("Invalid JSON body.", 400); }
  const { error, value } = validateStudentInput(body);
  if (error || !value) return fail(error ?? "Invalid student.", 400);
  try { return NextResponse.json({ mode: dbMode(), student: await createStudent(value) }, { status: 201 }); }
  catch (e) { if (e instanceof DuplicateRollError) return fail(e.message, 409); return fail("Could not create student."); }
}
