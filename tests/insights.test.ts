// Rodar: npm test   (usa o suporte a TypeScript do Node 22.18+/24, sem dependências extras)
import assert from "node:assert/strict";
import { daysUntil, freeGap, isoDay, prioritySubject, progress, recommendations, streak, weekMinutes } from "../src/insights.ts";

// Quarta-feira, 10/06/2026, 09:00
const now = new Date(2026, 5, 10, 9, 0);
assert.equal(isoDay(now), "2026-06-10");
assert.equal(daysUntil("2026-06-10", now), 0);
assert.equal(daysUntil("2026-06-17", now), 7);
assert.equal(daysUntil("2026-06-09", now), -1);

const subjects = [
  { id: "a", name: "Matemática", color: "lilac" as const },
  { id: "b", name: "História", color: "peach" as const },
];
const task = (id: string, subjectId: string, status: "todo" | "done", due?: string) => ({ id, subjectId, title: id, tag: "t", status, due });
const tasks = [task("1", "a", "done"), task("2", "a", "todo"), task("3", "b", "todo", "2026-06-08"), task("4", "b", "todo", "2026-06-10")];
assert.deepEqual(progress(tasks, "a"), { done: 1, total: 2, open: 1, pct: 50 });

// semana (quarta = índice 2): seg 30 min, ter 20 + 10, hoje 45; semana passada não conta
const logs = [
  { id: "l1", subjectId: "a", date: "2026-06-08", minutes: 30 },
  { id: "l2", subjectId: "a", date: "2026-06-09", minutes: 20 },
  { id: "l3", subjectId: null, date: "2026-06-09", minutes: 10 },
  { id: "l4", subjectId: "a", date: "2026-06-10", minutes: 45 },
  { id: "l5", subjectId: "a", date: "2026-06-05", minutes: 99 },
];
assert.deepEqual(weekMinutes(logs, now), [30, 30, 45, 0, 0, 0, 0]);
assert.equal(streak(logs, now), 3); // 08, 09 e 10
assert.equal(streak(logs.slice(0, 3), now), 2); // hoje sem estudo: conta de ontem
assert.equal(streak([], now), 0);

// janela livre: aula 08–10 e 11–13 → primeira janela ≥ 1h30 é 13:00–20:00
const classes = [
  { id: "c1", subjectId: "a", title: "A", kind: "aula" as const, day: 2, start: 8, end: 10, room: "" },
  { id: "c2", subjectId: "b", title: "B", kind: "aula" as const, day: 2, start: 11, end: 13, room: "" },
];
assert.deepEqual(freeGap(classes, now), { from: 13, to: 20 });

// recomendações: prova em 3 dias com pouco progresso vem antes de tudo; atraso e vencimento aparecem
const exams = [{ id: "e1", subjectId: "b", title: "Prova 1", date: "2026-06-13" }];
const data = { subjects, tasks, exams, logs, classes };
const recos = recommendations(data, now, 600);
assert.equal(recos[0].kind, "prova");
assert.match(recos[0].title, /Prova 1 de História em 3 dias/);
assert.ok(recos.some((r) => r.kind === "atraso" && r.detail.includes("3")));
assert.ok(recos.some((r) => r.kind === "hoje"));
assert.equal(prioritySubject(data, now)?.id, "b");
assert.ok(recos.every((r, i) => i === 0 || recos[i - 1].score >= r.score));

console.log("insights: ok");
