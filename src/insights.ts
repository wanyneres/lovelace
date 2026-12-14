// Cálculos do painel (funções puras, sem React). Recebem `now` para poderem ser testadas.
// Obs.: só `import type` aqui, para o teste rodar direto no Node (tests/insights.test.ts).
import type { ClassBlock, Exam, StudyLog, Subject, Task } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

/** Data local no formato AAAA-MM-DD. */
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Dias de calendário entre hoje e `iso` (negativo = já passou). */
export const daysUntil = (iso: string, now: Date) =>
  Math.round((new Date(`${iso}T00:00:00`).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 864e5);

/** 0 = segunda … 6 = domingo. */
export const weekdayIndex = (d: Date) => (d.getDay() + 6) % 7;

export const fmtMin = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? pad(m % 60) : ""}`);
export const fmtHour = (h: number) => `${pad(Math.floor(h))}:${pad(Math.round((h % 1) * 60))}`;

export function progress(tasks: Task[], subjectId: string) {
  const mine = tasks.filter((t) => t.subjectId === subjectId);
  const done = mine.filter((t) => t.status === "done").length;
  return { done, total: mine.length, open: mine.length - done, pct: mine.length ? Math.round((done / mine.length) * 100) : 0 };
}

/** Minutos estudados em cada dia da semana atual (seg…dom). */
export function weekMinutes(logs: StudyLog[], now: Date): number[] {
  const out = [0, 0, 0, 0, 0, 0, 0];
  const today = weekdayIndex(now);
  for (const l of logs) {
    const i = today + daysUntil(l.date, now); // daysUntil é ≤ 0 para dias passados
    if (i >= 0 && i <= 6) out[i] += l.minutes;
  }
  return out;
}

/** Dias seguidos com estudo registrado (conta a partir de hoje, ou de ontem se hoje ainda não teve). */
export function streak(logs: StudyLog[], now: Date): number {
  const days = new Set(logs.filter((l) => l.minutes > 0).map((l) => l.date));
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(isoDay(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(isoDay(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

const FROM = 8;
const TO = 20;
/** Primeira janela livre (≥ 1h30) que ainda não passou hoje, entre 08:00 e 20:00. */
export function freeGap(classes: ClassBlock[], now: Date): { from: number; to: number } | null {
  const nowH = now.getHours() + now.getMinutes() / 60;
  const busy = classes.filter((c) => c.day === weekdayIndex(now)).sort((a, b) => a.start - b.start);
  let cursor = FROM;
  const gaps: { from: number; to: number }[] = [];
  for (const c of busy) {
    gaps.push({ from: cursor, to: c.start });
    cursor = Math.max(cursor, c.end);
  }
  gaps.push({ from: cursor, to: TO });
  return gaps.map((g) => ({ from: Math.max(g.from, Math.ceil(nowH * 2) / 2), to: g.to })).find((g) => g.to - g.from >= 1.5) ?? null;
}

export type RecoKind = "prova" | "atraso" | "hoje" | "parado" | "janela" | "meta";
export type Reco = {
  id: string;
  kind: RecoKind;
  title: string;
  detail: string;
  subjectId?: string;
  score: number;
  /** Para onde o botão leva: quadro da matéria, formulário "registrar estudo" ou grade. */
  go: "quadro" | "estudo" | "grade";
};
export type InsightData = { subjects: Subject[]; tasks: Task[]; exams: Exam[]; logs: StudyLog[]; classes: ClassBlock[] };

/** Matéria que merece atenção primeiro: a de prova mais próxima (30 dias) ou a com mais tarefas abertas. */
export function prioritySubject(d: InsightData, now: Date): Subject | undefined {
  const next = d.exams.filter((e) => daysUntil(e.date, now) >= 0 && daysUntil(e.date, now) <= 30).sort((a, b) => a.date.localeCompare(b.date))[0];
  const bySubject = (id: string) => d.subjects.find((s) => s.id === id);
  if (next && bySubject(next.subjectId)) return bySubject(next.subjectId);
  return [...d.subjects].sort((a, b) => progress(d.tasks, b.id).open - progress(d.tasks, a.id).open)[0];
}

/** Recomendações por regras simples (sem IA): provas, atrasos, matérias paradas, janelas livres e meta. */
export function recommendations(d: InsightData, now: Date, weeklyGoal: number): Reco[] {
  const out: Reco[] = [];
  const today = isoDay(now);
  const name = (id?: string | null) => d.subjects.find((s) => s.id === id)?.name ?? "";
  const plural = (n: number, a: string, b: string) => (n === 1 ? a : b);

  for (const e of d.exams) {
    const n = daysUntil(e.date, now);
    if (n < 0 || n > 14) continue;
    const p = progress(d.tasks, e.subjectId);
    const when = n === 0 ? "é hoje" : n === 1 ? "é amanhã" : `em ${n} dias`;
    out.push({
      id: `exam:${e.id}`,
      kind: "prova",
      subjectId: e.subjectId,
      score: 100 - n * 4 + (100 - p.pct) / 2,
      title: `${e.title} de ${name(e.subjectId)} ${when}`,
      detail: p.total
        ? `${p.done} de ${p.total} tarefas concluídas (${p.pct}%). ${p.pct < 60 && n <= 7 ? "Reserve blocos de revisão agora." : "Siga o plano e revise."}`
        : "Nenhuma tarefa cadastrada: crie cards no quadro para planejar a revisão.",
      go: "quadro",
    });
  }

  const withDue = d.tasks.filter((t) => t.status !== "done" && t.due);
  const late = withDue.filter((t) => t.due! < today);
  if (late.length)
    out.push({
      id: "late",
      kind: "atraso",
      subjectId: late[0].subjectId,
      score: 90 + late.length,
      title: `${late.length} ${plural(late.length, "tarefa atrasada", "tarefas atrasadas")}`,
      detail: late.slice(0, 3).map((t) => t.title).join(", "),
      go: "quadro",
    });
  const dueToday = withDue.filter((t) => t.due === today);
  if (dueToday.length)
    out.push({
      id: "today",
      kind: "hoje",
      subjectId: dueToday[0].subjectId,
      score: 80,
      title: `${dueToday.length} ${plural(dueToday.length, "tarefa vence hoje", "tarefas vencem hoje")}`,
      detail: dueToday.slice(0, 3).map((t) => t.title).join(", "),
      go: "quadro",
    });

  for (const s of d.subjects) {
    const open = progress(d.tasks, s.id).open;
    if (!open) continue;
    const last = d.logs.filter((l) => l.subjectId === s.id).map((l) => l.date).sort().pop();
    const idle = last ? -daysUntil(last, now) : null;
    if (idle === null || idle >= 5)
      out.push({
        id: `idle:${s.id}`,
        kind: "parado",
        subjectId: s.id,
        score: 40 + Math.min(idle ?? 10, 20),
        title: `${s.name} está parada`,
        detail: idle === null ? "Você ainda não registrou estudo nessa matéria." : `Sem estudo há ${idle} dias · ${open} ${plural(open, "tarefa aberta", "tarefas abertas")}.`,
        go: "estudo",
      });
  }

  const gap = freeGap(d.classes, now);
  const target = prioritySubject(d, now);
  if (gap && target)
    out.push({
      id: "gap",
      kind: "janela",
      subjectId: target.id,
      score: 50,
      title: `Janela livre das ${fmtHour(gap.from)} às ${fmtHour(gap.to)}`,
      detail: `Bom momento para estudar ${target.name}.`,
      go: "estudo",
    });

  const done = weekMinutes(d.logs, now).reduce((a, b) => a + b, 0);
  const expected = (weeklyGoal * (weekdayIndex(now) + 1)) / 7;
  if (weeklyGoal > 0 && done < expected * 0.7)
    out.push({
      id: "goal",
      kind: "meta",
      score: 45,
      title: "Você está abaixo da meta da semana",
      detail: `${fmtMin(done)} de ${fmtMin(weeklyGoal)} · ritmo ideal até hoje: ${fmtMin(Math.round(expected))}.`,
      go: "estudo",
    });

  return out.sort((a, b) => b.score - a.score).slice(0, 6);
}
