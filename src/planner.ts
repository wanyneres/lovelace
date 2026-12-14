// Planejador acadêmico: notas, calendário e plano de estudos automático (funções puras, sem React).
// Importa "./insights.ts" com extensão para o teste rodar direto no Node (tests/planner.test.ts).
import { daysUntil, fmtHour, isoDay, weekdayIndex } from "./insights.ts";
import type { ClassBlock, Exam, PlanItem, Semester, Subject, Task } from "./types";

export const weightOf = (e: Pick<Exam, "weight">) => (e.weight && e.weight > 0 ? e.weight : 1);
export const hasGrade = (e: Exam): e is Exam & { grade: number } => typeof e.grade === "number" && Number.isFinite(e.grade);

// ---------- notas ----------
export type GradeStatus = "vazio" | "andamento" | "garantida" | "impossivel" | "aprovada" | "reprovada";
export type GradeStats = { current: number | null; needed: number | null; remaining: number; status: GradeStatus };

/**
 * Média ponderada das avaliações já corrigidas e a média necessária nas restantes para chegar a `pass`.
 * Considera que as avaliações cadastradas são todas as da disciplina (a soma dos pesos é o total).
 */
export function gradeStats(exams: Exam[], pass: number): GradeStats {
  if (exams.length === 0) return { current: null, needed: null, remaining: 0, status: "vazio" };
  const total = exams.reduce((a, e) => a + weightOf(e), 0);
  const graded = exams.filter(hasGrade);
  const doneW = graded.reduce((a, e) => a + weightOf(e), 0);
  const sum = graded.reduce((a, e) => a + e.grade * weightOf(e), 0);
  const current = doneW ? sum / doneW : null;
  const remaining = total - doneW;
  if (remaining <= 0) return { current, needed: null, remaining: 0, status: sum / total >= pass ? "aprovada" : "reprovada" };
  const needed = (pass * total - sum) / remaining;
  return { current, needed, remaining, status: needed <= 0 ? "garantida" : needed > 10 ? "impossivel" : "andamento" };
}

// ---------- semestre e calendário ----------
export function semesterInfo(s: Semester, now: Date) {
  const total = Math.max(1, Math.ceil((daysUntil(s.end, new Date(`${s.start}T00:00:00`)) + 1) / 7));
  const since = -daysUntil(s.start, now);
  return {
    week: Math.min(total, Math.max(1, Math.floor(since / 7) + 1)),
    total,
    daysLeft: Math.max(0, daysUntil(s.end, now)),
    state: since < 0 ? ("antes" as const) : daysUntil(s.end, now) < 0 ? ("fim" as const) : ("em curso" as const),
  };
}

/** 42 células (6 semanas, começando na segunda) para o mês `month` (0–11). */
export function monthCells(year: number, month: number) {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(year, month, 1 - lead + i);
    return { iso: isoDay(d), day: d.getDate(), inMonth: d.getMonth() === month };
  });
}

export type CalEvent = { type: "prova" | "trabalho" | "tarefa" | "sessao" | "aula" | "estudo"; label: string; subjectId: string | null; time?: string; planId?: string; done?: boolean };
export type PlanData = { subjects: Subject[]; tasks: Task[]; exams: Exam[]; classes: ClassBlock[]; plan?: PlanItem[] };

/** Tudo que acontece no dia `iso`, em ordem: avaliações, tarefas com prazo e depois os horários. */
export function eventsOn(iso: string, d: PlanData): CalEvent[] {
  const name = (id: string | null) => d.subjects.find((s) => s.id === id)?.name;
  const wd = weekdayIndex(new Date(`${iso}T00:00:00`));
  const out: CalEvent[] = [];
  for (const e of d.exams.filter((x) => x.date === iso)) out.push({ type: e.kind ?? "prova", label: `${e.title} · ${name(e.subjectId) ?? ""}`, subjectId: e.subjectId });
  for (const t of d.tasks.filter((x) => x.due === iso && x.status !== "done")) out.push({ type: "tarefa", label: t.title, subjectId: t.subjectId });
  const timed: (CalEvent & { at: number })[] = [];
  for (const c of d.classes.filter((x) => x.day === wd)) timed.push({ type: c.kind === "estudo" ? "estudo" : "aula", label: c.title, subjectId: c.subjectId, time: `${fmtHour(c.start)}–${fmtHour(c.end)}`, at: c.start });
  for (const p of (d.plan ?? []).filter((x) => x.date === iso)) timed.push({ type: "sessao", label: `Estudar ${name(p.subjectId) ?? ""}`, subjectId: p.subjectId, time: `${fmtHour(p.start)}–${fmtHour(p.end)}`, planId: p.id, done: p.done, at: p.start });
  return [...out, ...timed.sort((a, b) => a.at - b.at).map(({ at: _at, ...e }) => e)];
}

// ---------- plano de estudos ----------
/** Janelas livres do dia entre `from` e `to` (horas), sem as aulas/blocos da grade e sem o que já passou hoje. */
export function freeWindows(classes: ClassBlock[], weekday: number, nowHour: number | null, from = 8, to = 20) {
  const start = nowHour === null ? from : Math.max(from, Math.ceil((nowHour + 0.25) * 4) / 4);
  const busy = classes.filter((c) => c.day === weekday).sort((a, b) => a.start - b.start);
  const out: { from: number; to: number }[] = [];
  let cursor = start;
  for (const c of busy) {
    if (c.start - cursor >= 0.5) out.push({ from: cursor, to: Math.min(c.start, to) });
    cursor = Math.max(cursor, c.end);
  }
  if (to - cursor >= 0.5) out.push({ from: cursor, to });
  return out.filter((w) => w.to - w.from >= 0.5);
}

export type PlanOptions = { days?: number; dailyMinutes: number; block?: number; until?: string; restDays?: number[] };

/**
 * Distribui blocos de estudo nas janelas livres dos próximos dias. A cada bloco escolhe a disciplina
 * com maior "necessidade": avaliações próximas (peso, quanto mais perto maior) e tarefas abertas/atrasadas,
 * com um desconto para quem já recebeu muitos blocos (para não estudar só uma matéria).
 */
export function planStudy(d: PlanData, now: Date, o: PlanOptions): Omit<PlanItem, "id">[] {
  const { days = 14, block = 45, restDays = [6] } = o;
  const out: Omit<PlanItem, "id">[] = [];
  if (d.subjects.length === 0 || o.dailyMinutes < 25) return out;
  const assigned = new Map<string, number>();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const nowH = now.getHours() + now.getMinutes() / 60;

  for (let i = 0; i < days; i++) {
    const day = new Date(today);
    day.setDate(today.getDate() + i);
    const iso = isoDay(day);
    if (o.until && iso > o.until) break;
    const wd = weekdayIndex(day);
    if (restDays.includes(wd)) continue;

    const need = (s: Subject) => {
      const upcoming = d.exams.filter((e) => e.subjectId === s.id && !hasGrade(e) && daysUntil(e.date, day) >= 0 && daysUntil(e.date, day) <= 28);
      const open = d.tasks.filter((t) => t.subjectId === s.id && t.status !== "done");
      const base = upcoming.reduce((a, e) => a + (weightOf(e) * 30) / (1 + daysUntil(e.date, day)), 0) + open.length * 1.5 + open.filter((t) => t.due && t.due < iso).length * 1.5;
      return { base, score: base / (1 + 0.35 * (assigned.get(s.id) ?? 0)), upcoming, open };
    };
    const pick = () => {
      const scored = d.subjects.map((s) => ({ s, ...need(s) }));
      const best = scored.reduce((a, b) => (b.score > a.score ? b : a));
      if (best.base > 0) return best;
      return scored.reduce((a, b) => ((assigned.get(b.s.id) ?? 0) < (assigned.get(a.s.id) ?? 0) ? b : a)); // nada urgente: revezar
    };

    let budget = o.dailyMinutes;
    for (const w of freeWindows(d.classes, wd, i === 0 ? nowH : null)) {
      let t = w.from;
      while (budget >= 25 && w.to - t >= 0.5) {
        const len = Math.floor(Math.min(block / 60, w.to - t, budget / 60) * 4) / 4;
        if (len < 0.5) break;
        const p = pick();
        const next = [...p.upcoming].sort((a, b) => a.date.localeCompare(b.date))[0];
        const n = next ? daysUntil(next.date, day) : 0;
        const reason = next ? `${next.title} ${n === 0 ? "é hoje" : n === 1 ? "é amanhã" : `em ${n} dias`}` : p.open.length ? `${p.open.length} ${p.open.length === 1 ? "tarefa aberta" : "tarefas abertas"}` : "Revisão geral";
        out.push({ subjectId: p.s.id, date: iso, start: t, end: t + len, reason });
        assigned.set(p.s.id, (assigned.get(p.s.id) ?? 0) + 1);
        budget -= len * 60;
        t += len + 0.25;
      }
    }
  }
  return out;
}
