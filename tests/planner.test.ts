// Rodar: npm test
import assert from "node:assert/strict";
import { eventsOn, freeWindows, gradeStats, monthCells, planStudy, semesterInfo } from "../src/planner.ts";

// ---- notas ----
const ex = (id: string, weight: number | undefined, grade?: number | null) => ({ id, subjectId: "a", title: id, date: "2026-06-20", weight, grade });
assert.equal(gradeStats([], 6).status, "vazio");
// P1 nota 4 (peso 1), P2 nota 8 (peso 1) → média 6, sem restante → aprovada (6 >= 6)
let g = gradeStats([ex("p1", 1, 4), ex("p2", 1, 8)], 6);
assert.deepEqual([g.current, g.status], [6, "aprovada"]);
assert.equal(gradeStats([ex("p1", 1, 4), ex("p2", 1, 7)], 6).status, "reprovada"); // 5,5
// restante: P1 = 3 (peso 1), P2 pendente (peso 2): precisa (6*3-3)/2 = 7,5
g = gradeStats([ex("p1", 1, 3), ex("p2", 2)], 6);
assert.deepEqual([g.current, g.needed, g.remaining, g.status], [3, 7.5, 2, "andamento"]);
assert.equal(gradeStats([ex("p1", 1, 10), ex("p2", 1)], 5).status, "garantida"); // (10-10)/1 = 0 → já garantida
assert.equal(gradeStats([ex("p1", 1, 0), ex("p2", 1)], 6).status, "impossivel"); // precisa de 12
assert.equal(gradeStats([ex("p1", undefined, 5)], 6).status, "reprovada"); // peso ausente = 1; nota 0 também conta (abaixo)
assert.equal(gradeStats([ex("p1", 1, 0), ex("p2", 1, 10)], 5).status, "aprovada");

// ---- calendário ----
const cells = monthCells(2026, 5); // junho/2026 começa numa segunda
assert.equal(cells.length, 42);
assert.equal(cells[0].iso, "2026-06-01");
assert.equal(cells.filter((c) => c.inMonth).length, 30);
assert.equal(monthCells(2026, 2)[0].iso, "2026-02-23"); // março/2026 começa num domingo → grade começa na segunda anterior
const sem = { name: "S", start: "2026-02-23", end: "2026-06-26", passGrade: 6 };
const info = semesterInfo(sem, new Date(2026, 5, 10));
assert.deepEqual([info.week, info.total, info.state], [16, 18, "em curso"]);
assert.equal(semesterInfo(sem, new Date(2026, 0, 5)).state, "antes");
assert.equal(semesterInfo(sem, new Date(2026, 8, 1)).state, "fim");

// ---- janelas livres: aulas 08–10 e 11–13 na quarta (índice 2) ----
const classes = [
  { id: "c1", subjectId: "a", title: "A", kind: "aula" as const, day: 2, start: 8, end: 10, room: "" },
  { id: "c2", subjectId: "b", title: "B", kind: "aula" as const, day: 2, start: 11, end: 13, room: "" },
];
assert.deepEqual(freeWindows(classes, 2, null), [{ from: 10, to: 11 }, { from: 13, to: 20 }]);
assert.deepEqual(freeWindows(classes, 2, 14.1), [{ from: 14.5, to: 20 }]); // hoje às 14:06 → começa 14:30
assert.deepEqual(freeWindows(classes, 3, null), [{ from: 8, to: 20 }]);

// ---- plano ----
const subjects = [
  { id: "a", name: "Cálculo", color: "lilac" as const },
  { id: "b", name: "História", color: "peach" as const },
];
const now = new Date(2026, 5, 10, 9, 0); // quarta 10/06, 09:00
const exams = [
  { id: "e1", subjectId: "a", title: "Prova 1", date: "2026-06-12", weight: 2 }, // em 2 dias
  { id: "e2", subjectId: "b", title: "Seminário", date: "2026-06-24" }, // em 14 dias
];
const data = { subjects, tasks: [], exams, classes };
const plan = planStudy(data, now, { days: 14, dailyMinutes: 120 });
assert.ok(plan.length > 0);
assert.deepEqual(plan, planStudy(data, now, { days: 14, dailyMinutes: 120 })); // determinístico
const byDay = new Map<string, typeof plan>();
for (const p of plan) byDay.set(p.date, [...(byDay.get(p.date) ?? []), p]);
for (const [date, items] of byDay) {
  const wd = (new Date(`${date}T00:00:00`).getDay() + 6) % 7;
  assert.notEqual(wd, 6, "não estuda no domingo (dia de descanso)");
  assert.ok(items.reduce((a, p) => a + (p.end - p.start) * 60, 0) <= 120 + 1e-6, `${date}: passou do orçamento diário`);
  for (const p of items) {
    assert.ok(p.end > p.start && p.start >= 8 && p.end <= 20);
    if (date === "2026-06-10") assert.ok(p.start >= 9.25, "hoje: nada antes de agora"); // já são 09:00
    for (const c of classes.filter((c) => c.day === wd)) assert.ok(p.end <= c.start || p.start >= c.end, `${date}: sessão bate com aula`);
  }
  // sem sobreposição entre sessões do mesmo dia
  const s = [...items].sort((a, b) => a.start - b.start);
  s.slice(1).forEach((p, i) => assert.ok(p.start >= s[i].end));
}
// véspera da prova: matéria "a" domina; depois da prova, "b" assume
const pre = plan.filter((p) => p.date <= "2026-06-12");
assert.ok(pre.filter((p) => p.subjectId === "a").length > pre.filter((p) => p.subjectId === "b").length, "antes da prova 1, Cálculo deveria dominar");
const post = plan.filter((p) => p.date > "2026-06-12");
assert.ok(post.every((p) => p.subjectId === "b"), "depois da prova 1, só resta História");
assert.match(pre[0].reason, /Prova 1 em 2 dias/);
// limites: sem matérias ou meta baixa não gera nada; `until` corta o plano
assert.deepEqual(planStudy({ ...data, subjects: [] }, now, { dailyMinutes: 120 }), []);
assert.deepEqual(planStudy(data, now, { dailyMinutes: 10 }), []);
assert.ok(planStudy(data, now, { dailyMinutes: 120, until: "2026-06-11" }).every((p) => p.date <= "2026-06-11"));
// matéria com prova já corrigida não pede mais estudo; sem nada urgente, reveza
const none = planStudy({ ...data, exams: [{ ...exams[0], grade: 9 }] }, now, { days: 2, dailyMinutes: 90 });
assert.ok(none.length > 0 && none.every((p) => p.reason === "Revisão geral" || p.subjectId === "b"));

// ---- eventos do dia ----
const tasks = [{ id: "t", subjectId: "a", title: "Lista", tag: "", status: "todo" as const, due: "2026-06-10" }];
const ev = eventsOn("2026-06-10", { subjects, tasks, exams: [{ id: "x", subjectId: "a", title: "Trabalho final", date: "2026-06-10", kind: "trabalho" as const }], classes, plan: [{ id: "p", subjectId: "b", date: "2026-06-10", start: 14, end: 14.75, reason: "r" }] });
assert.deepEqual(ev.map((e) => e.type), ["trabalho", "tarefa", "aula", "aula", "sessao"]);
assert.equal(ev.at(-1)?.time, "14:00–14:45");

console.log("planner: ok");
