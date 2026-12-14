// Rodar: npm test
import assert from "node:assert/strict";
import { pickTask, shrink, suggestSteps } from "../src/juststart.ts";

// passos: sempre 2–3 opções, ordenadas, 2 a 5 min, com pelo menos uma de 2 min
for (const title of ["Lista de exercícios 3", "Ler capítulo 4", "Resumo da prova", "Escrever relatório", "Projeto do app", "Coisa qualquer", ""]) {
  const s = suggestSteps(title);
  assert.ok(s.length >= 2 && s.length <= 3, `${title}: ${s.length} passos`);
  assert.ok(s.some((x) => x.minutes === 2), `${title}: sem passo de 2 min`);
  assert.ok(s.every((x) => x.minutes >= 2 && x.minutes <= 5));
  assert.deepEqual(s.map((x) => x.minutes), s.map((x) => x.minutes).sort());
  assert.equal(new Set(s.map((x) => x.text)).size, s.length);
}
assert.match(suggestSteps("Lista de exercícios 3")[0].text, /enunciado/); // acentos e caixa não atrapalham
assert.match(suggestSteps("LER CAPÍTULO 4")[0].text, /primeiro parágrafo/);
assert.match(suggestSteps("Fazer algo", "revisão")[1].text, /títulos|voz alta/); // a tag também conta
assert.match(suggestSteps("Calcular imposto")[0].text, /material/); // sem regra: genérico (palavra "calcular" ≠ "calculo")

// "travei": sempre volta para 2 min, e nunca fica no mesmo passo
const big = suggestSteps("Ler capítulo 4").at(-1)!;
assert.equal(shrink(big).minutes, 2);
assert.notEqual(shrink(shrink(big)).text, shrink(big).text);

// tarefa sugerida: prazo mais próximo > em andamento > prova mais próxima; concluídas ficam de fora
const t = (id: string, subjectId: string, status: "todo" | "doing" | "done", due?: string) => ({ id, subjectId, title: id, tag: "", status, due });
const exams = [{ id: "e", subjectId: "b", title: "P", date: "2026-06-15" }];
assert.equal(pickTask([t("1", "a", "todo"), t("2", "a", "todo", "2026-06-12"), t("3", "a", "todo", "2026-06-11")], [], "2026-06-10")?.id, "3");
assert.equal(pickTask([t("1", "a", "todo"), t("2", "a", "doing")], [], "2026-06-10")?.id, "2");
assert.equal(pickTask([t("1", "a", "todo"), t("2", "b", "todo")], exams, "2026-06-10")?.id, "2");
assert.equal(pickTask([t("1", "a", "done")], [], "2026-06-10"), undefined);

console.log("juststart: ok");
