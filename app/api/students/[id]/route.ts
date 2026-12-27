import { NextResponse } from "next/server";
import { validateStudentInput } from "@/lib/attendance";
import { dbMode, deleteStudent, DuplicateRollError, updateStudent } from "@/lib/db";

export const dynamic = "force-dynamic";
const fail = (msg: string, status = 500) => NextResponse.json({ error: msg, mode: dbMode() }, { status });
const parseId = async (ctx: { params: Promise<{ id: string }> }) => { const id = Number((await ctx.params).id); return Number.isInteger(id) && id > 0 ? id : null; };

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = await parseId(ctx); if (!id) return fail("Invalid student id.", 400);
  let body: any; try { body = await req.json(); } catch { return fail("Invalid JSON body.", 400); }
  const { error, value } = validateStudentInput(body);
  if (error || !value) return fail(error ?? "Invalid student.", 400);
  try {
    const student = await updateStudent(id, value);
    if (!student) return fail("Student not found.", 404);
    return NextResponse.json({ mode: dbMode(), student });
  } catch (e) { if (e instanceof DuplicateRollError) return fail(e.message, 409); return fail("Could not update student."); }
}
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = await parseId(ctx); if (!id) return fail("Invalid student id.", 400);
  try {
    if (!(await deleteStudent(id))) return fail("Student not found.", 404);
    return NextResponse.json({ mode: dbMode(), deleted: true });
  } catch { return fail("Could not delete student."); }
}
