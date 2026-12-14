// Rodar: npm test
import assert from "node:assert/strict";
import { LOOSE_ID, layout, rankOf } from "../src/constellation.ts";
import type { Star, Subject } from "../src/types.ts";

const subjects: Subject[] = [{ id: "a", name: "Mat", color: "lilac" }, { id: "b", name: "Hist", color: "peach" }, { id: "c", name: "Vazia", color: "mint" }];
const star = (id: string, subjectId: string | null, at: number): Star => ({ id, name: id, subjectId, at });

// céu vazio não quebra e tem tamanho mínimo
const none = layout([], subjects);
assert.equal(none.groups.length, 0);
assert.ok(none.box.w >= 420 && Number.isFinite(none.box.x));

const stars = [star("s1", "a", 1), star("s2", "a", 2), star("s3", "a", 3), star("s4", "b", 4), star("s5", null, 5), star("s6", "ghost", 6)];
const sky = layout(stars, subjects);
assert.deepEqual(sky.groups.map((g) => g.id), ["a", "b", LOOSE_ID]); // matéria sem estrela não aparece; matéria apagada cai no céu aberto
assert.equal(sky.groups.reduce((n, g) => n + g.stars.length, 0), stars.length);
assert.deepEqual(sky.groups.map((g) => g.lines.length), [2, 0, 1]); // n-1 ligações por constelação, todas conectadas
const a = sky.groups[0];
for (const l of a.lines) assert.ok(a.stars.some((s) => s.id === l.from) && a.stars.some((s) => s.id === l.to));
for (const g of sky.groups) for (const s of g.stars) {
  assert.ok(Number.isFinite(s.x) && Number.isFinite(s.y));
  assert.ok(s.x >= sky.box.x && s.x <= sky.box.x + sky.box.w && s.y >= sky.box.y && s.y <= sky.box.y + sky.box.h, "cabe no quadro");
}

// determinístico e independente da ordem de entrada
assert.deepEqual(layout([...stars].reverse(), subjects), sky);
// dentro da constelação, a posição relativa de uma estrela não muda quando chegam outras
const rel = (g: (typeof sky.groups)[0], id: string) => { const s = g.stars.find((x) => x.id === id)!; return [Math.round(s.x - g.cx), Math.round(s.y - g.cy)]; };
const more = layout([...stars, star("s7", "a", 7), star("s8", "a", 8)], subjects);
assert.deepEqual(rel(more.groups[0], "s2"), rel(a, "s2"));
// constelações não se sobrepõem (centros afastados)
const dist = Math.hypot(sky.groups[0].cx - sky.groups[1].cx, sky.groups[0].cy - sky.groups[1].cy);
assert.ok(dist > 100);

// títulos
assert.equal(rankOf(0).name, "Céu vazio");
assert.equal(rankOf(1).name, "Primeira luz");
assert.deepEqual([rankOf(4).name, rankOf(4).left], ["Primeira luz", 1]);
assert.equal(rankOf(5).name, "Constelação nascente");
assert.equal(rankOf(100).next, null);
assert.equal(rankOf(500).progress, 1);
assert.ok(Math.abs(rankOf(10).progress - 0.5) < 1e-9);

console.log("constellation: ok");
