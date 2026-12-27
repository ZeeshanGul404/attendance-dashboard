"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { addDays, attendancePercent, countStatuses, monthOf, reportCsv, STATUSES, summarize, todayPKT, type AttendanceRecord, type Status, type Student } from "@/lib/attendance";

type View = "dashboard" | "mark" | "students" | "reports";
const STATUS_STYLE: Record<Status, string> = {
  present: "bg-emerald-600 text-white border-emerald-600",
  absent: "bg-rose-600 text-white border-rose-600",
  late: "bg-amber-500 text-white border-amber-500",
  leave: "bg-sky-600 text-white border-sky-600",
};
const STATUS_DOT: Record<Status, string> = { present: "bg-emerald-500", absent: "bg-rose-500", late: "bg-amber-500", leave: "bg-sky-500" };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${v}%`);

export default function Home() {
  const today = todayPKT();
  const [view, setView] = useState<View>("dashboard");
  const [mode, setMode] = useState<string>("");
  const [students, setStudents] = useState<Student[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [month, setMonth] = useState(monthOf(today));
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [markDate, setMarkDate] = useState(today);
  const [marks, setMarks] = useState<Record<number, Status>>({});
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", rollNumber: "", className: "", phone: "" });
  const [editing, setEditing] = useState<Student | null>(null);
  const [selected, setSelected] = useState<Student | null>(null);
  const [detailMonth, setDetailMonth] = useState(monthOf(today));
  const [detailRecords, setDetailRecords] = useState<AttendanceRecord[]>([]);
  const [lowOnly, setLowOnly] = useState(false);

  const api = async (url: string, init?: RequestInit) => {
    const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init });
    const data = await res.json().catch(() => ({}));
    if (data.mode) setMode(data.mode);
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  };
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [s, st] = await Promise.all([api("/api/students"), api(`/api/stats?month=${month}`)]);
      setStudents(s.students); setStats(st);
    } catch (e: any) { setError(e.message); } finally { setLoading(false); }
  }, [month]);
  useEffect(() => { load(); }, [load]);

  const loadMarks = useCallback(async () => {
    try {
      const d = await api(`/api/attendance?date=${markDate}`);
      const m: Record<number, Status> = {};
      for (const r of d.records) m[r.studentId] = r.status;
      setMarks(m);
    } catch (e: any) { setError(e.message); }
  }, [markDate]);
  useEffect(() => { if (view === "mark") loadMarks(); }, [view, loadMarks]);

  useEffect(() => {
    if (!selected) return;
    api(`/api/attendance?month=${detailMonth}`)
      .then((d) => setDetailRecords(d.records.filter((r: AttendanceRecord) => r.studentId === selected.id)))
      .catch((e: any) => setError(e.message));
  }, [selected, detailMonth]);

  const classes = useMemo(() => [...new Set(students.map((s) => s.className))].sort(), [students]);
  const visible = students.filter((s) =>
    (classFilter === "all" || s.className === classFilter) &&
    (s.name + s.rollNumber).toLowerCase().includes(search.toLowerCase()));

  const saveMarks = async () => {
    const records = visible.filter((s) => marks[s.id]).map((s) => ({ studentId: s.id, status: marks[s.id] }));
    if (!records.length) { setError("Mark at least one student first."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const d = await api("/api/attendance", { method: "POST", body: JSON.stringify({ date: markDate, records }) });
      setNotice(`Saved attendance for ${d.saved} student(s) on ${d.date}.`);
      await load();
    } catch (e: any) { setError(e.message); } finally { setSaving(false); }
  };
  const submitStudent = async (e: React.FormEvent) => {
    e.preventDefault(); setError(""); setNotice("");
    try {
      if (editing) { await api(`/api/students/${editing.id}`, { method: "PUT", body: JSON.stringify(form) }); setNotice("Student updated."); }
      else { await api("/api/students", { method: "POST", body: JSON.stringify(form) }); setNotice("Student added."); }
      setForm({ name: "", rollNumber: "", className: "", phone: "" }); setEditing(null); await load();
    } catch (err: any) { setError(err.message); }
  };
  const removeStudent = async (s: Student) => {
    if (!confirm(`Delete ${s.name} (${s.rollNumber})? Their attendance history will also be deleted.`)) return;
    try { await api(`/api/students/${s.id}`, { method: "DELETE" }); setNotice("Student deleted."); if (selected?.id === s.id) setSelected(null); await load(); }
    catch (e: any) { setError(e.message); }
  };
  const downloadCsv = () => {
    if (!stats) return;
    const rows = stats.summary.map((r: any) => ({ name: r.student.name, rollNumber: r.student.rollNumber, className: r.student.className, present: r.present, absent: r.absent, late: r.late, leave: r.leave, percent: r.percent }));
    const blob = new Blob([reportCsv(rows, month)], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `attendance-${month}.csv`; a.click();
    URL.revokeObjectURL(a.href);
  };
  const shiftMonth = (m: string, delta: number) => {
    const [y, mo] = m.split("-").map(Number); const d = new Date(Date.UTC(y, mo - 1 + delta, 1));
    return d.toISOString().slice(0, 7);
  };

  const navBtn = (v: View, label: string) => (
    <button key={v} onClick={() => setView(v)} aria-current={view === v ? "page" : undefined}
      className={`btn ${view === v ? "bg-blue-600 text-white" : "bg-white border border-slate-300 text-slate-700"}`}>{label}</button>
  );

  return (
    <div className="min-h-screen">
      <header className="bg-slate-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
          <div className="mr-auto">
            <h1 className="text-xl font-bold sm:text-2xl">📋 Attendance Dashboard</h1>
            <p className="text-sm text-slate-300">Students · daily marking · monthly reports</p>
          </div>
          <span role="status" className={`rounded-full px-3 py-1 text-xs font-bold ${mode === "neon" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"}`}>
            {mode === "neon" ? "● Neon connected" : mode === "demo" ? "● Demo mode — connect Neon to save data" : "● Connecting…"}
          </span>
        </div>
        <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap gap-2 px-4 pb-4 sm:px-6">
          {navBtn("dashboard", "Dashboard")}{navBtn("mark", "Mark Attendance")}{navBtn("students", "Students")}{navBtn("reports", "Reports")}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {error && <div role="alert" className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-rose-800">{error}</div>}
        {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-emerald-800">{notice}</div>}
        {loading && <p className="py-10 text-center text-slate-500">Loading…</p>}

        {!loading && view === "dashboard" && stats && (
          <section aria-label="Dashboard">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                ["Total students", stats.totalStudents, "text-slate-900"],
                ["Present today", stats.todayCounts.present, "text-emerald-600"],
                ["Absent today", stats.todayCounts.absent, "text-rose-600"],
                ["Late today", stats.todayCounts.late, "text-amber-600"],
                ["On leave", stats.todayCounts.leave, "text-sky-600"],
                ["Today", pct(stats.todayPercent), "text-blue-700"],
              ].map(([label, value, cls]) => (
                <div key={label as string} className="card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className={`mt-1 text-3xl font-extrabold ${cls}`}>{value}</p></div>
              ))}
            </div>
            <p className="mt-3 text-sm text-slate-500">{stats.markedToday} of {stats.totalStudents} marked today ({stats.today}, Asia/Karachi) · This month overall: <strong>{pct(stats.monthPercent)}</strong>. Attendance % = (present + late) ÷ (present + late + absent); leave excluded.</p>

            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <div className="card p-5">
                <h2 className="mb-4 font-bold">Last 7 days</h2>
                <div className="flex h-36 items-end gap-2" role="img" aria-label="Bar chart of attendance percent for the last 7 days">
                  {stats.week.map((d: any) => (
                    <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
                      <span className="text-xs font-semibold">{pct(d.percent)}</span>
                      <div className="w-full rounded-t bg-blue-500" style={{ height: `${Math.max(4, d.percent ?? 0)}%` }} title={`${d.date}: ${pct(d.percent)}`} />
                      <span className="text-[11px] text-slate-500">{d.date.slice(5)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="card p-5">
                <h2 className="mb-3 font-bold">⚠️ Low attendance this month (&lt;75%)</h2>
                {stats.lowAttendance.length === 0 ? <p className="text-slate-500">No students below 75%. 🎉</p> : (
                  <ul className="divide-y divide-slate-100">
                    {stats.lowAttendance.map((r: any) => (
                      <li key={r.student.id} className="flex items-center justify-between py-2">
                        <button className="font-semibold text-blue-700 underline-offset-2 hover:underline" onClick={() => { setSelected(r.student); setDetailMonth(month); }}>{r.student.name}</button>
                        <span className="text-sm text-slate-500">{r.student.className} · {r.student.rollNumber}</span>
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-sm font-bold text-rose-700">{pct(r.percent)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}

        {!loading && view === "mark" && (
          <section aria-label="Mark attendance">
            <div className="card mb-4 flex flex-wrap items-end gap-3 p-4">
              <label className="text-sm font-semibold">Date
                <input type="date" className="input mt-1" value={markDate} max={today} onChange={(e) => setMarkDate(e.target.value)} />
              </label>
              <label className="text-sm font-semibold">Class
                <select className="input mt-1" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                  <option value="all">All classes</option>{classes.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <button className="btn border border-slate-300 bg-white" onClick={() => setMarks((m) => ({ ...m, ...Object.fromEntries(visible.map((s) => [s.id, "present" as Status])) }))}>Mark all present</button>
              <button className="btn bg-blue-600 text-white disabled:opacity-50" disabled={saving} onClick={saveMarks}>{saving ? "Saving…" : "Save attendance"}</button>
              <span className="text-sm text-slate-500">{visible.filter((s) => marks[s.id]).length}/{visible.length} marked · re-saving a date updates it, no duplicates</span>
            </div>
            {visible.length === 0 ? <p className="card p-6 text-center text-slate-500">No students found. Add students first.</p> : (
              <ul className="space-y-2">
                {visible.map((s) => (
                  <li key={s.id} className="card flex flex-wrap items-center gap-3 p-3">
                    <div className="mr-auto min-w-40"><p className="font-bold">{s.name}</p><p className="text-sm text-slate-500">{s.rollNumber} · {s.className}</p></div>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Attendance for ${s.name}`}>
                      {STATUSES.map((st) => (
                        <button key={st} aria-pressed={marks[s.id] === st} onClick={() => setMarks((m) => ({ ...m, [s.id]: st }))}
                          className={`btn border ${marks[s.id] === st ? STATUS_STYLE[st] : "border-slate-300 bg-white text-slate-600"}`}>{cap(st)}</button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {!loading && view === "students" && (
          <section aria-label="Students">
            <form onSubmit={submitStudent} className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
              <label className="text-sm font-semibold">Name<input required className="input mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Student name" /></label>
              <label className="text-sm font-semibold">Roll number<input required className="input mt-1" value={form.rollNumber} onChange={(e) => setForm({ ...form, rollNumber: e.target.value })} placeholder="WD-007" /></label>
              <label className="text-sm font-semibold">Class / group<input required className="input mt-1" list="classes" value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} placeholder="Web Dev Batch A" /></label>
              <datalist id="classes">{classes.map((c) => <option key={c} value={c} />)}</datalist>
              <label className="text-sm font-semibold">Phone (optional)<input className="input mt-1" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="03xx-xxxxxxx" /></label>
              <div className="flex items-end gap-2">
                <button className="btn bg-blue-600 text-white" type="submit">{editing ? "Update" : "Add student"}</button>
                {editing && <button type="button" className="btn border border-slate-300 bg-white" onClick={() => { setEditing(null); setForm({ name: "", rollNumber: "", className: "", phone: "" }); }}>Cancel</button>}
              </div>
            </form>
            <div className="mb-4 flex flex-wrap gap-3">
              <input aria-label="Search students" className="input max-w-xs" placeholder="Search name or roll…" value={search} onChange={(e) => setSearch(e.target.value)} />
              <select aria-label="Filter by class" className="input max-w-52" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                <option value="all">All classes</option>{classes.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            {visible.length === 0 ? <p className="card p-6 text-center text-slate-500">No students match.</p> : (
              <div className="card overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-500"><tr>{["Name", "Roll", "Class", "Phone", "Actions"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3"><button className="font-bold text-blue-700 hover:underline" onClick={() => { setSelected(s); setDetailMonth(month); }}>{s.name}</button></td>
                      <td className="px-4 py-3">{s.rollNumber}</td><td className="px-4 py-3">{s.className}</td><td className="px-4 py-3">{s.phone ?? "—"}</td>
                      <td className="px-4 py-3"><div className="flex gap-2">
                        <button className="btn border border-slate-300 bg-white !px-3 !py-1" onClick={() => { setEditing(s); setForm({ name: s.name, rollNumber: s.rollNumber, className: s.className, phone: s.phone ?? "" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button>
                        <button className="btn border border-rose-300 bg-white !px-3 !py-1 text-rose-700" onClick={() => removeStudent(s)}>Delete</button>
                      </div></td>
                    </tr>
                  ))}
                </tbody></table></div>
            )}
          </section>
        )}

        {!loading && view === "reports" && stats && (
          <section aria-label="Reports">
            <div className="card mb-4 flex flex-wrap items-end gap-3 p-4">
              <label className="text-sm font-semibold">Month<input type="month" className="input mt-1" value={month} max={monthOf(today)} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
              <label className="flex items-center gap-2 pb-2 text-sm font-semibold"><input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} /> Low attendance only (&lt;75%)</label>
              <button className="btn bg-emerald-600 text-white" onClick={downloadCsv}>⬇ Download CSV</button>
              <span className="pb-2 text-sm text-slate-500">Overall {month}: <strong>{pct(stats.monthPercent)}</strong></span>
            </div>
            <div className="card overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-500"><tr>{["Student", "Roll", "Class", "Present", "Absent", "Late", "Leave", "Attendance %"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {stats.summary.filter((r: any) => !lowOnly || (r.percent !== null && r.percent < 75)).map((r: any) => (
                  <tr key={r.student.id}>
                    <td className="px-4 py-3"><button className="font-bold text-blue-700 hover:underline" onClick={() => { setSelected(r.student); setDetailMonth(month); }}>{r.student.name}</button></td>
                    <td className="px-4 py-3">{r.student.rollNumber}</td><td className="px-4 py-3">{r.student.className}</td>
                    <td className="px-4 py-3">{r.present}</td><td className="px-4 py-3">{r.absent}</td><td className="px-4 py-3">{r.late}</td><td className="px-4 py-3">{r.leave}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 font-bold ${r.percent !== null && r.percent < 75 ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>{pct(r.percent)}</span></td>
                  </tr>
                ))}
              </tbody></table></div>
            <p className="mt-3 text-sm text-slate-500">Attendance % = (present + late) ÷ (present + late + absent). Leave is excluded from the calculation.</p>
          </section>
        )}

        {selected && (
          <section aria-label={`Attendance detail for ${selected.name}`} className="card mt-6 p-5">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="mr-auto text-lg font-bold">{selected.name} <span className="text-sm font-normal text-slate-500">{selected.rollNumber} · {selected.className}</span></h2>
              <button className="btn border border-slate-300 bg-white" aria-label="Previous month" onClick={() => setDetailMonth(shiftMonth(detailMonth, -1))}>←</button>
              <strong>{detailMonth}</strong>
              <button className="btn border border-slate-300 bg-white" aria-label="Next month" disabled={detailMonth >= monthOf(today)} onClick={() => setDetailMonth(shiftMonth(detailMonth, 1))}>→</button>
              <button className="btn border border-slate-300 bg-white" onClick={() => setSelected(null)}>Close</button>
            </div>
            {(() => {
              const c = countStatuses(detailRecords);
              const [y, mo] = detailMonth.split("-").map(Number);
              const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
              const byDate = Object.fromEntries(detailRecords.map((r) => [r.date, r.status]));
              return (<>
                <p className="mt-3 text-sm text-slate-600">Present {c.present} · Absent {c.absent} · Late {c.late} · Leave {c.leave} · <strong>{pct(attendancePercent(c))}</strong></p>
                <div className="mt-4 grid grid-cols-7 gap-1.5">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="text-center text-xs font-bold text-slate-400">{d}</div>)}
                  {Array.from({ length: new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() }).map((_, i) => <div key={`x${i}`} />)}
                  {Array.from({ length: days }, (_, i) => {
                    const date = `${detailMonth}-${String(i + 1).padStart(2, "0")}`;
                    const st = byDate[date];
                    return (
                      <div key={date} title={st ? `${date}: ${st}` : date} className={`rounded-lg border p-2 text-center text-sm ${date === today ? "border-blue-500 font-extrabold" : "border-slate-200"}`}>
                        {i + 1}{st && <span className={`mx-auto mt-1 block h-2 w-2 rounded-full ${STATUS_DOT[st]}`} aria-label={st} />}
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 flex flex-wrap gap-4 text-sm text-slate-600">{STATUSES.map((st) => <span key={st} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[st]}`} />{cap(st)}</span>)}</p>
              </>);
            })()}
          </section>
        )}
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-sm text-slate-400 sm:px-6">
        Attendance Dashboard · Next.js + Neon Postgres · Dates use Asia/Karachi · {mode === "demo" ? "Demo data resets when the server restarts." : "Data is saved in Neon."}
      </footer>
    </div>
  );
}
