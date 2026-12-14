// Rodar: npm test
import assert from "node:assert/strict";
import { DAY, findGaps, subjectSignals } from "../src/gaps.ts";
import type { Star, Subject } from "../src/types.ts";

const now = 100 * DAY;
const st = (id: string, p: Partial<Star> = {}): Star => ({ id, name: id, subjectId: "m", at: now - DAY, ...p });

// sem estrelas ou sem problema: nada
assert.deepEqual(findGaps([], now), []);
assert.deepEqual(findGaps([st("a"), st("b", { needs: ["a"] })], now), []); // tudo recente e ok

// estrela apagada = lacuna "missing", mesmo sem ninguém dependendo
const g1 = findGaps([st("x", { dark: true })], now);
assert.deepEqual([g1[0].kind, g1[0].blocks], ["missing", 0]);

// ordem: a que mais trava sobe. cadeia c → b → a (c precisa de b, b precisa de a); a e d apagadas, d não trava ninguém
const chain = [st("a", { dark: true }), st("b", { needs: ["a"] }), st("c", { needs: ["b"] }), st("d", { dark: true })];
const g2 = findGaps(chain, now);
assert.deepEqual(g2.map((g) => g.star.id), ["a", "d"]);
assert.equal(g2[0].blocks, 2); // b e c dependem dela (c indiretamente)
assert.deepEqual(g2[0].needed.map((s) => s.id), ["b"]); // quem precisa direto
assert.ok(g2[0].score > g2[1].score);

// difícil (conf 1) entra sempre; não-pré-requisito esfriado NÃO entra; pré-requisito esfriado entra
const weak = findGaps([st("w", { conf: 1 })], now);
assert.equal(weak[0].kind, "weak");
assert.deepEqual(findGaps([st("old", { at: now - 60 * DAY })], now), []);
const stale = findGaps([st("old", { at: now - 20 * DAY }), st("top", { needs: ["old"] })], now);
assert.deepEqual([stale[0].star.id, stale[0].kind, stale[0].days], ["old", "stale", 20]);
// revisar zera a contagem; dominar (conf 3) estica o prazo para 45 dias
assert.deepEqual(findGaps([st("old", { at: now - 20 * DAY, reviewedAt: now - DAY }), st("top", { needs: ["old"] })], now), []);
assert.deepEqual(findGaps([st("old", { at: now - 20 * DAY, conf: 3 }), st("top", { needs: ["old"] })], now), []);
assert.equal(findGaps([st("old", { at: now - 50 * DAY, conf: 3 }), st("top", { needs: ["old"] })], now).length, 1);

// ciclos, auto-referência e ids soltos não travam nem inflam
const cyc = findGaps([st("a", { dark: true, needs: ["b", "a", "fantasma"] }), st("b", { needs: ["a"] })], now);
assert.equal(cyc.length, 1);
assert.equal(cyc[0].blocks, 1);

// sinais por matéria
const subjects: Subject[] = [{ id: "m", name: "Mat", color: "lilac" }, { id: "h", name: "Hist", color: "peach" }];
const ex = (subjectId: string, done: number, correct: number) => ({ id: "e" + subjectId + done, subjectId, date: "2026-12-01", done, correct });
assert.deepEqual(subjectSignals([ex("m", 9, 0)], [], subjects, 6), []); // poucos exercícios: sem conclusão
const sig = subjectSignals([ex("m", 10, 4), ex("m", 10, 5), ex("h", 20, 19)], [{ id: "x", subjectId: "h", title: "Prova 1", date: "2026-12-02", grade: 4.5 }, { id: "y", subjectId: "h", title: "Prova 2", date: "2026-12-03", grade: null }], subjects, 6);
assert.deepEqual(sig.map((s) => s.subjectId), ["m", "h"]);
assert.match(sig[0].reasons[0], /45%/);
assert.match(sig[1].reasons[0], /Prova 1.*4,5.*6/);
assert.equal(sig[1].reasons.length, 1); // sem nota ou nota boa não conta

console.log("gaps: ok");
