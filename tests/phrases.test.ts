// Rodar: npm test
import assert from "node:assert/strict";
import { PHRASES, pickPhrase } from "../src/phrases.ts";

assert.ok(PHRASES.length >= 15);
assert.equal(new Set(PHRASES).size, PHRASES.length); // sem repetidas
assert.ok(PHRASES.every((p) => p.trim() === p && p.length > 10 && p.length < 90)); // cabem na tela

for (const r of [0, 0.5, 0.999999, 1]) assert.ok(PHRASES.includes(pickPhrase(null, () => r))); // extremos não estouram
let last: string | null = null;
for (let i = 0; i < 300; i++) {
  const p = pickPhrase(last, Math.random);
  assert.notEqual(p, last, "não repete a anterior");
  last = p;
}
assert.equal(pickPhrase("a", () => 0.7, ["a"]), "a"); // lista de uma só frase não trava
assert.equal(pickPhrase("a", () => 0, ["a", "b"]), "b");
const seen = new Set(Array.from({ length: 400 }, () => pickPhrase(null)));
assert.ok(seen.size > PHRASES.length * 0.8); // todas aparecem de vez em quando

console.log("phrases: ok");
