// Rodar: npm test
import assert from "node:assert/strict";
import { buildGraph, neighborsOf, tick } from "../src/graph.ts";

const subjects = [
  { id: "a", name: "Matemática", color: "lilac" as const },
  { id: "b", name: "Programação", color: "sky" as const },
];
const page = (id: string, subjectId: string, tag: string, content = "") => ({
  id, subjectId, title: "P" + id, tag, icon: { kind: "emoji" as const, value: "📄" }, cover: null, content, updatedAt: 0,
});
const pages = [
  page("1", "a", "Funções", '<p>veja <a data-page-ref="2" data-title="x">x</a> e <a data-page-ref="2">x</a> e <a data-page-ref="1">eu</a> e <a data-page-ref="zzz">?</a></p>'),
  page("2", "b", " funções "), // mesma tag em outra matéria, com espaços/caixa diferentes
  page("3", "b", "solo"), // tag usada só uma vez: não vira nó
  page("4", "ghost", ""), // matéria inexistente: sem ligação de matéria
];
const { nodes, links } = buildGraph(pages, subjects);

assert.equal(nodes.filter((n) => n.kind === "subject").length, 2);
assert.equal(nodes.filter((n) => n.kind === "page").length, 4);
assert.deepEqual(nodes.filter((n) => n.kind === "tag").map((n) => n.id), ["t:funções"]);
assert.equal(links.filter((l) => l.kind === "tag").length, 2);
assert.equal(links.filter((l) => l.kind === "subject").length, 3); // página 4 sem matéria
// só 1 ref: duplicada, para si mesma e para página inexistente são ignoradas
assert.deepEqual(links.filter((l) => l.kind === "ref"), [{ source: "p:1", target: "p:2", kind: "ref" }]);
assert.deepEqual([...neighborsOf(links, "p:2")].sort(), ["p:1", "s:b", "t:funções"]);

// layout: valores finitos, esfria e separa nós empilhados
nodes.forEach((n) => ((n.x = 0), (n.y = 0)));
let energy = Infinity;
for (let i = 0; i < 400; i++) energy = tick(nodes, links, Math.max(0.05, 1 - i / 300));
assert.ok(nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y) && Math.abs(n.x) < 1500 && Math.abs(n.y) < 1500));
assert.ok(energy < 1, "energia deveria cair, veio " + energy);
const [n0, n1] = nodes;
assert.ok(Math.hypot(n0.x - n1.x, n0.y - n1.y) > 20, "nós não deveriam ficar empilhados");

console.log("graph: ok");
