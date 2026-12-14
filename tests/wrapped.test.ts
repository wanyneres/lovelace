// Rodar: npm test
import assert from "node:assert/strict";
import { personaOf, rangeBounds, wrapped } from "../src/wrapped.ts";

const now = new Date(2026, 11, 13, 12); // domingo, 13/12/2026
const sem = { name: "S", start: "2026-09-01", end: "2027-01-31", passGrade: 6 };
const log = (date: string, minutes: number, subjectId: string | null = "s1") => ({ id: date + minutes + subjectId, subjectId, date, minutes });
const ex = (date: string, done: number, correct: number, subjectId: string | null = "s1") => ({ id: date + done + subjectId, subjectId, date, done, correct });
const page = (iso: string, content: string) => ({ id: iso + content, subjectId: "s1", title: "p", tag: "", icon: { kind: "emoji" as const, value: "x" }, cover: null, content, updatedAt: new Date(iso + "T10:00:00").getTime() });

// ---- limites ----
const empty = { logs: [], exercises: [], pages: [] };
assert.deepEqual(rangeBounds("7d", now, sem, empty), { from: "2026-12-07", to: "2026-12-13", days: 7 });
assert.equal(rangeBounds("30d", now, sem, empty).from, "2026-11-14");
assert.equal(rangeBounds("semestre", now, sem, empty).from, "2026-09-01");
assert.equal(rangeBounds("semestre", now, { ...sem, start: "2027-01-01" }, empty).days, 30); // semestre futuro: cai nos últimos 30 dias
assert.deepEqual(rangeBounds("tudo", now, sem, empty), { from: "2026-12-13", to: "2026-12-13", days: 1 });
assert.equal(rangeBounds("tudo", now, sem, { ...empty, logs: [log("2026-10-01", 5)] }).from, "2026-10-01");

// ---- vazio: nada quebra, nada de divisão por zero ----
const w0 = wrapped(empty, "30d", now, sem);
assert.equal(w0.totalMin, 0);
assert.equal(w0.buckets.length, 30);
assert.equal(w0.bestDay, null);
assert.equal(w0.bestWeekday, null);
assert.equal(w0.exercises.rate, null);
assert.equal(w0.deltaPct, null);
assert.equal(w0.persona.title, "Começando agora");

// ---- tempo, dias, sequência, comparação ----
const data = {
  logs: [
    log("2026-12-13", 60), log("2026-12-12", 90, "s2"), log("2026-12-11", 30), // sequência de 3
    log("2026-12-08", 120), // quarta... isolado
    log("2026-12-01", 100), // período anterior (7d: 30/11–06/12)
    log("2026-12-13", 30, null), // sem matéria
  ],
  exercises: [ex("2026-12-13", 10, 8), ex("2026-12-12", 10, 5, "s2"), ex("2026-12-11", 3, 3, "s3"), ex("2026-11-01", 50, 50)],
  pages: [page("2026-12-10", "<p>Função afim</p>"), page("2026-12-11", "<p> </p>"), page("2026-11-01", "<p>antiga</p>")],
};
const w = wrapped(data, "7d", now, sem);
assert.equal(w.totalMin, 60 + 90 + 30 + 120 + 30);
assert.equal(w.activeDays, 4);
assert.equal(w.longestStreak, 3);
assert.equal(w.bestDay?.date, "2026-12-08"); // 120 > 90
assert.equal(w.avgPerActiveDay, Math.round(330 / 4));
assert.equal(w.prevMin, 100);
assert.equal(w.deltaPct, 230); // (330-100)/100
assert.equal(w.buckets.length, 7);
assert.equal(w.buckets.reduce((a, b) => a + b.min, 0), w.totalMin); // barras somam o total
assert.equal(w.bySubject.reduce((a, s) => a + s.min, 0), w.totalMin);
assert.deepEqual(w.bySubject.map((s) => s.subjectId), ["s1", "s2", null]); // s1: 60+30+120 = 210
assert.equal(w.bySubject[0].pct, Math.round((210 / 330) * 100));
assert.equal(w.topSubject?.subjectId, "s1"); // "sem matéria" nunca é a favorita
assert.equal(w.bestWeekday, 1); // terça 08/12 = 120
assert.equal(w.concepts, 1); // só a página com texto e dentro do período

// ---- exercícios: soma, taxa, melhor/pior só com amostra suficiente ----
assert.equal(w.exercises.done, 23);
assert.equal(w.exercises.correct, 16);
assert.ok(Math.abs(w.exercises.rate! - 16 / 23) < 1e-9);
assert.equal(w.exercises.best?.subjectId, "s1"); // s3 tem só 3: ignorado
assert.equal(w.exercises.weakest?.subjectId, "s2");
assert.equal(wrapped({ ...data, exercises: [ex("2026-12-13", 10, 8)] }, "7d", now, sem).exercises.best, null); // 1 matéria só: sem comparação
assert.equal(wrapped(data, "tudo", now, sem).exercises.done, 73); // inclui novembro

// ---- barras semanais em períodos longos ----
const ws = wrapped(data, "semestre", now, sem);
assert.equal(ws.weekly, true);
assert.equal(ws.buckets[0].start, "2026-09-01"); // segunda
assert.equal(ws.buckets.at(-1)!.end, "2026-12-13");
assert.equal(ws.buckets.reduce((a, b) => a + b.min, 0), ws.totalMin);
for (let i = 2; i < ws.buckets.length; i++) assert.equal((Date.parse(ws.buckets[i].start) - Date.parse(ws.buckets[i - 1].start)) / 86400000 % 7, 0, "semanas seguidas");
assert.ok(ws.buckets.slice(1).every((x, i) => x.start > ws.buckets[i].end)); // sem sobreposição

// ---- persona ----
assert.equal(personaOf({ totalMin: 1, activeDays: 1, days: 7, bestDayMin: 1, avgPerActiveDay: 1, exDone: 12, rate: 0.9 }).title, "Precisão cirúrgica");
assert.equal(personaOf({ totalMin: 500, activeDays: 6, days: 7, bestDayMin: 100, avgPerActiveDay: 83, exDone: 0, rate: null }).title, "Constância");
assert.equal(personaOf({ totalMin: 300, activeDays: 3, days: 30, bestDayMin: 200, avgPerActiveDay: 100, exDone: 0, rate: null }).title, "Estudo em rajadas");
assert.equal(personaOf({ totalMin: 900, activeDays: 5, days: 30, bestDayMin: 200, avgPerActiveDay: 180, exDone: 0, rate: null }).title, "Foco profundo");
assert.equal(personaOf({ totalMin: 100, activeDays: 4, days: 30, bestDayMin: 30, avgPerActiveDay: 25, exDone: 0, rate: null }).title, "Ritmo próprio");

console.log("wrapped: ok");
