// Análises pessoais ("Wrapped"): lógica pura. Tudo é calculado a partir dos registros; nada é guardado à parte.
import { isoDay } from "./insights.ts";
import type { Exercise, Page, Semester, StudyLog } from "./types";

export type Range = "7d" | "30d" | "semestre" | "tudo";
export const RANGES: [Range, string][] = [["7d", "7 dias"], ["30d", "30 dias"], ["semestre", "Semestre"], ["tudo", "Tudo"]];

const parse = (iso: string) => new Date(iso + "T00:00:00");
const addDays = (iso: string, n: number) => {
  const d = parse(iso);
  d.setDate(d.getDate() + n);
  return isoDay(d);
};
const diffDays = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
const mondayOf = (iso: string) => addDays(iso, -((parse(iso).getDay() + 6) % 7));
const textOf = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim();

export type WrappedData = { logs: StudyLog[]; exercises: Exercise[]; pages: Page[] };

/** Início e fim (inclusive) do período. "tudo" começa no primeiro registro; o fim nunca passa de hoje. */
export function rangeBounds(range: Range, now: Date, semester: Semester, d: WrappedData) {
  const today = isoDay(now);
  let from: string;
  if (range === "7d") from = addDays(today, -6);
  else if (range === "30d") from = addDays(today, -29);
  else if (range === "semestre") from = semester.start <= today ? semester.start : addDays(today, -29);
  else {
    const dates = [...d.logs.map((l) => l.date), ...d.exercises.map((e) => e.date)].sort();
    from = dates[0] && dates[0] <= today ? dates[0] : today;
  }
  return { from, to: today, days: diffDays(from, today) + 1 };
}

export type Bucket = { start: string; end: string; min: number };
export type SubjectShare = { subjectId: string | null; min: number; pct: number };
export type ExerciseStat = { subjectId: string | null; done: number; correct: number; rate: number };

export function wrapped(d: WrappedData, range: Range, now: Date, semester: Semester) {
  const { from, to, days } = rangeBounds(range, now, semester, d);
  const inRange = <T extends { date: string }>(xs: T[], a = from, b = to) => xs.filter((x) => x.date >= a && x.date <= b);
  const logs = inRange(d.logs);
  const totalMin = logs.reduce((a, l) => a + l.minutes, 0);

  // período anterior de mesmo tamanho, para comparar (não faz sentido em "tudo")
  let prevMin: number | null = null;
  let deltaPct: number | null = null;
  if (range !== "tudo") {
    const pTo = addDays(from, -1), pFrom = addDays(from, -days);
    prevMin = inRange(d.logs, pFrom, pTo).reduce((a, l) => a + l.minutes, 0);
    deltaPct = prevMin > 0 ? Math.round(((totalMin - prevMin) / prevMin) * 100) : null;
  }

  const perDay = new Map<string, number>();
  for (const l of logs) perDay.set(l.date, (perDay.get(l.date) ?? 0) + l.minutes);
  const activeDays = perDay.size;
  let bestDay: { date: string; min: number } | null = null;
  for (const [date, min] of perDay) if (!bestDay || min > bestDay.min || (min === bestDay.min && date < bestDay.date)) bestDay = { date, min };

  let longestStreak = 0, run = 0;
  for (let i = 0; i < days; i++) {
    run = perDay.has(addDays(from, i)) ? run + 1 : 0;
    longestStreak = Math.max(longestStreak, run);
  }

  // barras: por dia até 31 dias, senão por semana (segunda a domingo, cortada pelo período)
  const weekly = days > 31;
  const buckets: Bucket[] = [];
  if (!weekly) for (let i = 0; i < days; i++) buckets.push({ start: addDays(from, i), end: addDays(from, i), min: perDay.get(addDays(from, i)) ?? 0 });
  else
    for (let s = mondayOf(from); s <= to; s = addDays(s, 7)) {
      const a = s < from ? from : s, e = addDays(s, 6) > to ? to : addDays(s, 6);
      let min = 0;
      for (let i = 0; i <= diffDays(a, e); i++) min += perDay.get(addDays(a, i)) ?? 0;
      buckets.push({ start: a, end: e, min });
    }

  const bySubjectMap = new Map<string | null, number>();
  for (const l of logs) bySubjectMap.set(l.subjectId, (bySubjectMap.get(l.subjectId) ?? 0) + l.minutes);
  const bySubject: SubjectShare[] = [...bySubjectMap]
    .map(([subjectId, min]) => ({ subjectId, min, pct: totalMin ? Math.round((min / totalMin) * 100) : 0 }))
    .sort((a, b) => b.min - a.min);

  const weekdayMin = [0, 0, 0, 0, 0, 0, 0];
  for (const [date, min] of perDay) weekdayMin[(parse(date).getDay() + 6) % 7] += min;
  const bestWeekday = totalMin ? weekdayMin.indexOf(Math.max(...weekdayMin)) : null;

  // exercícios
  const ex = inRange(d.exercises);
  const exDone = ex.reduce((a, e) => a + e.done, 0);
  const exCorrect = ex.reduce((a, e) => a + e.correct, 0);
  const exMap = new Map<string | null, { done: number; correct: number }>();
  for (const e of ex) {
    const c = exMap.get(e.subjectId) ?? { done: 0, correct: 0 };
    c.done += e.done;
    c.correct += e.correct;
    exMap.set(e.subjectId, c);
  }
  const exBySubject: ExerciseStat[] = [...exMap]
    .map(([subjectId, c]) => ({ subjectId, ...c, rate: c.done ? c.correct / c.done : 0 }))
    .sort((a, b) => b.done - a.done);
  const solid = exBySubject.filter((s) => s.done >= 5); // com poucos exercícios a taxa engana: melhor/pior só a partir de 5
  const byRate = [...solid].sort((a, b) => b.rate - a.rate || b.done - a.done);
  const exercises = {
    done: exDone,
    correct: exCorrect,
    rate: exDone ? exCorrect / exDone : null,
    bySubject: exBySubject,
    best: byRate.length >= 2 ? byRate[0] : null,
    weakest: byRate.length >= 2 ? byRate[byRate.length - 1] : null,
  };

  // conceitos: páginas com texto escrito, pela data da última edição
  const concepts = d.pages.filter((p) => textOf(p.content) && isoDay(new Date(p.updatedAt)) >= from && isoDay(new Date(p.updatedAt)) <= to).length;

  const avgPerActiveDay = activeDays ? Math.round(totalMin / activeDays) : 0;
  const persona = personaOf({ totalMin, activeDays, days, bestDayMin: bestDay?.min ?? 0, avgPerActiveDay, exDone, rate: exercises.rate });

  return { from, to, days, weekly, totalMin, prevMin, deltaPct, activeDays, avgPerActiveDay, longestStreak, bestDay, buckets, bySubject, topSubject: bySubject.find((s) => s.subjectId) ?? null, weekdayMin, bestWeekday, exercises, concepts, persona };
}

/** Um título divertido para o período, pela primeira regra que servir. */
export function personaOf(x: { totalMin: number; activeDays: number; days: number; bestDayMin: number; avgPerActiveDay: number; exDone: number; rate: number | null }) {
  if (x.totalMin === 0 && x.exDone === 0) return { emoji: "🌱", title: "Começando agora", text: "Registre seu primeiro estudo e o Wrapped ganha vida." };
  if (x.exDone >= 10 && x.rate !== null && x.rate >= 0.85) return { emoji: "🎯", title: "Precisão cirúrgica", text: "Você resolve muito e erra pouco." };
  if (x.days >= 7 && x.activeDays / x.days >= 0.7) return { emoji: "🔥", title: "Constância", text: "Estudou na maioria dos dias. É isso que rende." };
  if (x.activeDays >= 3 && x.bestDayMin >= x.totalMin * 0.5) return { emoji: "⚡", title: "Estudo em rajadas", text: "Metade do tempo veio de um único dia." };
  if (x.avgPerActiveDay >= 120) return { emoji: "🧠", title: "Foco profundo", text: "Quando senta para estudar, vai longe." };
  return { emoji: "🌊", title: "Ritmo próprio", text: "Sem pressa, sem pausa: um dia de cada vez." };
}
