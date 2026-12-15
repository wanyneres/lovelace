import assert from "node:assert/strict";
import { KINDS, byDay, daysLeft, daysSince, fmtMin, greeting, learningMinutes, milestones, progress, statusOf, techCounts, todayPriorities, weekRecap } from "../src/estagio.ts";
import type { InternEntry } from "../src/types.ts";

const now = new Date(2026, 11, 14, 15, 0); // 14/12/2026
const e = (o: Partial<InternEntry>): InternEntry => ({ id: Math.random().toString(), day: "2026-12-14", kind: "tarefa", text: "t", ...o });

// Datas
assert.equal(daysSince("2026-12-14", now), 0);
assert.equal(daysSince("2026-12-01", now), 13);
assert.equal(daysSince("2026-12-15", now), null);
assert.equal(daysSince("", now), null);
assert.equal(daysSince("lixo", now), null);
assert.equal(daysLeft("2026-12-20", now), 6);
assert.equal(daysLeft("2026-12-14", now), 0);
assert.equal(daysLeft("2026-12-13", now), null);
assert.equal(daysLeft("", now), null);
assert.equal(progress("2026-12-04", "2027-01-03", now), 33); // 10 de 30 dias
assert.equal(progress("2026-12-04", "2026-12-04", now), null); // término não é depois do início
assert.equal(progress("", "2027-01-03", now), null);
assert.equal(progress("2026-01-01", "2026-06-01", now), 100); // já passou: trava em 100
assert.equal(greeting(new Date(2026, 0, 1, 9)), "Bom dia");
assert.equal(greeting(new Date(2026, 0, 1, 15)), "Boa tarde");
assert.equal(greeting(new Date(2026, 0, 1, 21)), "Boa noite");

// Os 14 tipos do documento, sem repetir
assert.equal(KINDS.length, 14);
assert.equal(new Set(KINDS.map((k) => k.id)).size, 14);

// Status: formato antigo (done) e novo
assert.equal(statusOf(e({})), "aberta");
assert.equal(statusOf(e({ done: true })), "concluida");
assert.equal(statusOf(e({ status: "andamento", done: true })), "andamento");

// Tecnologias (várias por registro, sem diferenciar maiúsculas)
assert.deepEqual(techCounts([e({ tech: "git" }), e({ tech: "SQL" }), e({ tech: "Git" }), e({ tech: " " }), e({}), e({ tech: "Docker" })]), [{ tech: "git", n: 2 }, { tech: "Docker", n: 1 }, { tech: "SQL", n: 1 }]);
assert.deepEqual(techCounts([e({ tech: "Python, SQL" }), e({ tech: "sql,  ,Git" })]), [{ tech: "SQL", n: 2 }, { tech: "Git", n: 1 }, { tech: "Python", n: 1 }]);

// Horas de aprendizado: só aprendizado e treinamento
assert.equal(learningMinutes([e({ kind: "aprendizado", minutes: 30 }), e({ kind: "treinamento", minutes: 60 }), e({ kind: "tarefa", minutes: 500 }), e({ kind: "aprendizado" })]), 90);
assert.equal(fmtMin(90), "1h30");
assert.equal(fmtMin(45), "45 min");
assert.equal(fmtMin(120), "2h00");

// Prioridades: atrasada > hoje > em andamento; concluída e sem prazo/andamento ficam fora
const atrasada = e({ text: "atrasada", due: "2026-12-10" });
const hoje = e({ text: "hoje", due: "2026-12-14" });
const andando = e({ text: "andando", status: "andamento" });
const futura = e({ text: "futura", due: "2026-12-30" });
const feita = e({ text: "feita", due: "2026-12-01", status: "concluida" });
const outro = e({ text: "reuniao", kind: "reuniao", due: "2026-12-01" });
assert.deepEqual(todayPriorities([futura, feita, outro, andando, hoje, atrasada], now).map((x) => x.text), ["atrasada", "hoje", "andando"]);
assert.equal(todayPriorities([atrasada, hoje, andando], now, 2).length, 2);

// Retrospectiva da semana: hoje e os 6 dias anteriores
const week = weekRecap(
  [
    e({ day: "2026-12-14", kind: "aprendizado", minutes: 30, tech: "SQL" }),
    e({ day: "2026-12-08", kind: "tarefa", status: "concluida", minutes: 60 }), // 6 dias atrás: dentro
    e({ day: "2026-12-07", kind: "tarefa", status: "concluida" }), // 7 dias atrás: fora
    e({ day: "2026-12-15", kind: "tarefa" }), // futuro: fora
  ],
  now,
);
assert.equal(week.total, 2);
assert.equal(week.minutes, 90);
assert.equal(week.tasksDone, 1);
assert.deepEqual(week.techs, [{ tech: "SQL", n: 1 }]);
assert.equal(weekRecap([], now).total, 0);

// Linha do tempo: início + conquistas, em ordem
assert.deepEqual(milestones({ start: "2026-12-01" }, [e({ day: "2026-12-10", kind: "conquista", text: "Primeira análise" }), e({ day: "2026-12-05", kind: "tarefa" })]).map((m) => m.label), ["Início do estágio", "Primeira análise"]);
assert.deepEqual(milestones({ start: "" }, []), []);

// Por dia
assert.equal(byDay([e({ day: "2026-12-14" }), e({ day: "2026-12-14" }), e({ day: "2026-12-13" })]).get("2026-12-14")?.length, 2);
console.log("estagio: ok");
