// Rodar: npm test
import assert from "node:assert/strict";
import initSqlJs from "sql.js";
import { CHALLENGES, checkChallenge, compare, listTables, newDb, runSql } from "../src/sqlplay.ts";

const SQL = await initSqlJs();
const db = newDb(SQL);

// banco de exemplo
const t = listTables(db);
assert.deepEqual(t.map((x) => [x.name, x.rows]), [["alunos", 10], ["cursos", 6], ["matriculas", 24]]);
assert.ok(t[0].cols.find((c) => c.name === "id")?.pk);

// runSql: último resultado, consulta vazia ainda tem colunas, erro vira mensagem, DML conta linhas
const r = runSql(db, "SELECT 1; SELECT nome FROM alunos WHERE id = 1;");
assert.ok(r.ok && r.result?.rows[0][0] === "Ana");
const empty = runSql(db, "SELECT nome, cidade FROM alunos WHERE id = 999");
assert.ok(empty.ok && empty.result?.columns.length === 2 && empty.result.rows.length === 0);
const bad = runSql(db, "SELEC 1");
assert.ok(!bad.ok && /syntax/i.test(bad.error));
const upd = runSql(db, "UPDATE alunos SET cidade = 'X' WHERE id <= 3");
assert.ok(upd.ok && upd.result === null && upd.changes === 3);
const drop = runSql(db, "DROP TABLE matriculas");
assert.ok(drop.ok && drop.changes === 0); // não herda a contagem do UPDATE anterior
assert.ok(!runSql(db, "SELECT * FROM matriculas").ok);

// toda solução roda, devolve linhas e passa na própria conferência
for (const ch of CHALLENGES) {
  const ok = checkChallenge(SQL, ch, ch.solucao);
  assert.ok(ok.ok, `${ch.id}: ${ok.msg}`);
  const fresh = newDb(SQL);
  const s = runSql(fresh, ch.solucao);
  assert.ok(s.ok && s.result && s.result.rows.length > 0, `${ch.id} sem linhas`);
  fresh.close();
}
assert.equal(new Set(CHALLENGES.map((c) => c.id)).size, CHALLENGES.length);

// conferência: apelido não importa, ordem só importa com ORDER BY, erros dão pistas, banco alterado não atrapalha
const c = (id: string) => CHALLENGES.find((x) => x.id === id)!;
assert.ok(checkChallenge(SQL, c("c1"), "select cidade, nome from alunos").ok === false); // colunas trocadas
assert.ok(checkChallenge(SQL, c("c2"), "SELECT nome AS n FROM alunos WHERE cidade='Brasília' ORDER BY nome DESC").ok); // ordem livre
assert.match(checkChallenge(SQL, c("c2"), "SELECT nome FROM alunos").msg, /linha/);
assert.match(checkChallenge(SQL, c("c2"), "SELECT nome, cidade FROM alunos").msg, /coluna/);
assert.match(checkChallenge(SQL, c("c7"), "SELECT cidade, COUNT(*) FROM alunos GROUP BY cidade ORDER BY cidade DESC").msg, /ordem/);
assert.match(checkChallenge(SQL, c("c1"), "DELETE FROM alunos").msg, /SELECT/);
assert.match(checkChallenge(SQL, c("c1"), "SELEC").msg, /syntax/i);
assert.ok(checkChallenge(SQL, c("c5"), "SELECT ROUND(AVG(nota),2) FROM matriculas").ok);
assert.ok(!checkChallenge(SQL, c("c5"), "SELECT AVG(nota) FROM matriculas").ok); // sem arredondar
assert.ok(compare({ columns: ["a"], rows: [[0.1 + 0.2]], truncated: false }, { columns: ["a"], rows: [[0.3]], truncated: false }, false).ok);

console.log("sqlplay: ok");
