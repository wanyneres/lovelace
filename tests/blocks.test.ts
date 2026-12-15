import assert from "node:assert/strict";
import { blockItems, matchItems } from "../src/editor/blocks.ts";

const items = blockItems({ math: () => {}, subpage: () => "x", newSync: () => "y", syncs: [{ id: "s1", label: "nota" }] });
const cmds = new Set(items.map((i) => i.cmd));

// Todos os comandos da lista de blocos do app.
const want = "texto h1 h2 h3 pagina lista numerada todo toggle citacao divisor callout tabela link latex sumario botao sync breadcrumb 2col 3col 4col 5col toggleh1 toggleh2 toggleh3 mermaid abas template".split(" ");
for (const c of want) assert.ok(cmds.has(c), `falta /${c}`);

// Cada comando leva ao bloco certo, em primeiro lugar.
const first = (q: string) => matchItems(items, q)[0]?.label;
assert.equal(first("h1"), "Título 1");
assert.equal(first("toggle"), "Lista recolhível");
assert.equal(first("toggleh2"), "Título recolhível 2");
assert.equal(first("5col"), "5 colunas");
assert.equal(first("citacao"), "Citação");
assert.equal(first("citação"), "Citação"); // com acento também
assert.equal(matchItems(items, "template").length, 3);
assert.equal(matchItems(items, "sync").length, 2); // novo + o já existente
assert.equal(matchItems(items, "zzz").length, 0);
console.log("blocks: ok");
