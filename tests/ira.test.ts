// Rodar: npm test
import assert from "node:assert/strict";
import { fmt, ira, mp, weightOfSemester } from "../src/ira.ts";
import type { IraCourse } from "../src/types.ts";

const c = (mention: IraCourse["mention"], credits: number, semester: number, p: Partial<IraCourse> = {}): IraCourse => ({ id: Math.random().toString(), name: "", mention, credits, semester, ...p });
const near = (a: number | null, b: number) => assert.ok(a !== null && Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

// sem disciplinas ou sem créditos: não há média
assert.equal(ira([]), null);
assert.equal(mp([]), null);
assert.equal(ira([c("SS", 0, 1)]), null);

// uma disciplina: o IRA é a própria menção, qualquer que seja o peso
near(ira([c("MM", 4, 3)]), 3);
// exemplo à mão: (5·4·1 + 3·4·2) / (4·1 + 4·2) = 44/12
near(ira([c("SS", 4, 1), c("MM", 4, 2)]), 44 / 12);
// peso do semestre trava em 6: semestre 8 pesa o mesmo que 6
assert.equal(weightOfSemester(8), 6);
assert.equal(weightOfSemester(0), 1);
assert.equal(weightOfSemester(2.9), 2);
near(ira([c("SS", 2, 6), c("SR", 2, 9)]), 5 / 2);
// semestres mais avançados pesam mais: o mesmo par com SS no 1º e SR no 6º puxa para baixo
near(ira([c("SS", 4, 1), c("SR", 4, 6)]), 20 / 28);
// SR conta (zero) e II, MI também: é "cursada com menção"
near(ira([c("SR", 4, 1), c("II", 4, 1), c("MI", 4, 1)]), 1);

// MP: só módulo integrante, sem peso de semestre; o IRA inclui o módulo livre
const mix = [c("SS", 4, 1), c("MM", 2, 5), c("SR", 6, 2, { free: true })];
near(mp(mix), (5 * 4 + 3 * 2) / 6);
near(ira(mix), (5 * 4 * 1 + 3 * 2 * 5 + 0) / (4 * 1 + 2 * 5 + 6 * 2));
assert.equal(mp([c("SS", 4, 1, { free: true })]), null);

// exibição
assert.equal(fmt(null), "–");
assert.equal(fmt(44 / 12), "3,6667");
assert.equal(fmt(5), "5,0000");

console.log("ira: ok");
