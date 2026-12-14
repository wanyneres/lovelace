import type { Database, SqlJsStatic } from "sql.js";

/** Banco de exemplo: uma universidade pequena. Recriado do zero a cada "Resetar". */
export const SEED = `
CREATE TABLE cursos (id INTEGER PRIMARY KEY, nome TEXT NOT NULL, area TEXT NOT NULL, carga INTEGER NOT NULL);
CREATE TABLE alunos (id INTEGER PRIMARY KEY, nome TEXT NOT NULL, cidade TEXT NOT NULL, nascimento TEXT NOT NULL);
CREATE TABLE matriculas (
  id INTEGER PRIMARY KEY,
  aluno_id INTEGER NOT NULL REFERENCES alunos(id),
  curso_id INTEGER NOT NULL REFERENCES cursos(id),
  nota REAL,
  ano INTEGER NOT NULL
);
INSERT INTO cursos VALUES
  (1,'Cálculo I','Exatas',90),(2,'Banco de Dados','Computação',60),(3,'Algoritmos','Computação',90),
  (4,'Física Geral','Exatas',75),(5,'Engenharia de Requisitos','Computação',60),(6,'Estatística','Exatas',45);
INSERT INTO alunos VALUES
  (1,'Ana','Brasília','2003-04-12'),(2,'Bruno','Goiânia','2002-09-30'),(3,'Carla','Brasília','2004-01-25'),
  (4,'Diego','Taguatinga','2001-11-08'),(5,'Elisa','Goiânia','2003-06-17'),(6,'Felipe','Brasília','2002-03-02'),
  (7,'Gabi','Taguatinga','2004-08-21'),(8,'Heitor','Brasília','2003-12-05'),(9,'Iris','Goiânia','2002-05-14'),
  (10,'João','Brasília','2004-10-09');
INSERT INTO matriculas (aluno_id, curso_id, nota, ano) VALUES
  (1,1,8.5,2024),(1,2,9.5,2025),(1,3,9.0,2025),
  (2,1,6.0,2024),(2,3,7.5,2025),(2,4,5.5,2025),
  (3,2,10.0,2025),(3,3,8.0,2024),(3,5,9.0,2025),
  (4,1,4.5,2024),(4,4,6.5,2025),(4,6,7.0,2025),
  (5,2,7.0,2024),(5,5,8.5,2025),(5,6,9.0,2025),
  (6,2,5.0,2025),(6,3,6.0,2024),
  (7,4,8.0,2025),(7,6,9.5,2025),(7,1,NULL,2026),
  (8,2,NULL,2026),(8,5,7.5,2025),
  (9,3,9.5,2024),(9,4,7.0,2025);
`;

export type Result = { columns: string[]; rows: unknown[][]; truncated: boolean };
export type Outcome = { ok: true; result: Result | null; changes: number; ms: number } | { ok: false; error: string };
export type TableInfo = { name: string; rows: number; cols: { name: string; type: string; pk: boolean }[] };

// shortcut: corta a exibição em 1000 linhas; consulta infinita (CTE recursiva sem fim) trava a tela, só fechando o app.
export const MAX_ROWS = 1000;

export function newDb(SQL: SqlJsStatic): Database {
  const db = new SQL.Database();
  db.run(SEED);
  return db;
}

/** Roda todas as instruções; devolve o resultado da última que produz colunas (mesmo vazio). */
export function runSql(db: Database, sql: string): Outcome {
  const t0 = Date.now();
  const total = () => Number(db.exec("SELECT total_changes()")[0].values[0][0]); // getRowsModified() guarda o valor da instrução anterior (ex.: após um DROP)
  const before = total();
  let result: Result | null = null;
  try {
    for (const st of db.iterateStatements(sql)) {
      const columns = st.getColumnNames();
      if (!columns.length) {
        st.step();
        continue;
      }
      const rows: unknown[][] = [];
      let truncated = false;
      while (st.step()) {
        if (rows.length >= MAX_ROWS) { truncated = true; break; }
        rows.push(st.get());
      }
      result = { columns, rows, truncated };
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  return { ok: true, result, changes: total() - before, ms: Date.now() - t0 };
}

const q = (id: string) => `"${id.replace(/"/g, '""')}"`;

export function listTables(db: Database): TableInfo[] {
  const names = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")[0]?.values ?? [];
  return names.map(([n]) => {
    const name = String(n);
    const cols = (db.exec(`PRAGMA table_info(${q(name)})`)[0]?.values ?? []).map((c) => ({ name: String(c[1]), type: String(c[2]), pk: Number(c[5]) > 0 }));
    return { name, cols, rows: Number(db.exec(`SELECT COUNT(*) FROM ${q(name)}`)[0].values[0][0]) };
  });
}

/* ===== Desafios ===== */

export type Challenge = { id: string; nivel: 1 | 2 | 3; titulo: string; enunciado: string; dica: string; solucao: string };

export const CHALLENGES: Challenge[] = [
  { id: "c1", nivel: 1, titulo: "Primeiro SELECT", enunciado: "Liste o nome e a cidade de todos os alunos.", dica: "SELECT coluna1, coluna2 FROM tabela", solucao: "SELECT nome, cidade FROM alunos" },
  { id: "c2", nivel: 1, titulo: "Filtrando com WHERE", enunciado: "Liste o nome dos alunos que moram em Brasília.", dica: "WHERE cidade = 'Brasília'. Texto vai entre aspas simples.", solucao: "SELECT nome FROM alunos WHERE cidade = 'Brasília'" },
  { id: "c3", nivel: 1, titulo: "Ordenando", enunciado: "Liste nome e carga dos cursos com mais de 60 horas, da maior para a menor carga (empate: ordem alfabética do nome).", dica: "ORDER BY carga DESC, nome", solucao: "SELECT nome, carga FROM cursos WHERE carga > 60 ORDER BY carga DESC, nome" },
  { id: "c4", nivel: 1, titulo: "Contando", enunciado: "Quantas matrículas já têm nota lançada?", dica: "COUNT(coluna) ignora NULL.", solucao: "SELECT COUNT(nota) FROM matriculas" },
  { id: "c5", nivel: 2, titulo: "Média geral", enunciado: "Qual a média de todas as notas, arredondada para 2 casas?", dica: "ROUND(AVG(nota), 2)", solucao: "SELECT ROUND(AVG(nota), 2) FROM matriculas" },
  { id: "c6", nivel: 2, titulo: "Primeiro JOIN", enunciado: "Mostre o nome do aluno e o nome do curso de todas as matrículas com nota maior ou igual a 9.", dica: "JOIN alunos ON alunos.id = matriculas.aluno_id (e o mesmo para cursos).", solucao: "SELECT a.nome, c.nome FROM matriculas m JOIN alunos a ON a.id = m.aluno_id JOIN cursos c ON c.id = m.curso_id WHERE m.nota >= 9" },
  { id: "c7", nivel: 2, titulo: "Agrupando", enunciado: "Quantos alunos há em cada cidade? Mostre cidade e quantidade, da cidade com mais alunos para a com menos (empate: ordem alfabética).", dica: "GROUP BY cidade, COUNT(*), ORDER BY ... DESC.", solucao: "SELECT cidade, COUNT(*) FROM alunos GROUP BY cidade ORDER BY COUNT(*) DESC, cidade" },
  { id: "c8", nivel: 3, titulo: "HAVING", enunciado: "Mostre o nome dos cursos cuja média das notas é maior que 7.5, com a média arredondada (2 casas), em ordem alfabética.", dica: "WHERE filtra linhas; HAVING filtra grupos.", solucao: "SELECT c.nome, ROUND(AVG(m.nota), 2) FROM cursos c JOIN matriculas m ON m.curso_id = c.id GROUP BY c.id HAVING AVG(m.nota) > 7.5 ORDER BY c.nome" },
  { id: "c9", nivel: 3, titulo: "Quem ficou de fora?", enunciado: "Liste o nome dos alunos que não têm nenhuma matrícula.", dica: "LEFT JOIN e procure matriculas.id IS NULL (ou NOT EXISTS).", solucao: "SELECT a.nome FROM alunos a LEFT JOIN matriculas m ON m.aluno_id = a.id WHERE m.id IS NULL" },
  { id: "c10", nivel: 3, titulo: "Subconsulta", enunciado: "Liste o nome (sem repetir) dos alunos que tiraram alguma nota acima da média geral, em ordem alfabética.", dica: "WHERE nota > (SELECT AVG(nota) FROM matriculas) + DISTINCT.", solucao: "SELECT DISTINCT a.nome FROM alunos a JOIN matriculas m ON m.aluno_id = a.id WHERE m.nota > (SELECT AVG(nota) FROM matriculas) ORDER BY a.nome" },
];

export type Check = { ok: boolean; msg: string };

const norm = (v: unknown) => (typeof v === "number" ? Math.round(v * 1e6) / 1e6 : v);
const key = (r: unknown[]) => JSON.stringify(r.map(norm));

/** Compara só os valores (apelidos de coluna não importam). Sem ORDER BY na solução, a ordem das linhas também não. */
export function compare(want: Result, got: Result, ordered: boolean): Check {
  if (want.columns.length !== got.columns.length) return { ok: false, msg: `Esperava ${want.columns.length} coluna(s), veio ${got.columns.length}.` };
  if (want.rows.length !== got.rows.length) return { ok: false, msg: `Esperava ${want.rows.length} linha(s), veio ${got.rows.length}.` };
  const a = want.rows.map(key), b = got.rows.map(key);
  if (!ordered) { a.sort(); b.sort(); }
  const i = a.findIndex((x, n) => x !== b[n]);
  if (i < 0) return { ok: true, msg: "Certo! Resultado idêntico ao esperado." };
  return { ok: false, msg: ordered && [...a].sort().join() === [...b].sort().join() ? "Os valores batem, mas a ordem das linhas está diferente." : "As linhas não batem com o esperado." };
}

/** Roda a consulta da pessoa e a solução em bancos novos, para que mexer nas tabelas não estrague a conferência. */
export function checkChallenge(SQL: SqlJsStatic, ch: Challenge, userSql: string): Check {
  const a = newDb(SQL), b = newDb(SQL);
  try {
    const want = runSql(a, ch.solucao), got = runSql(b, userSql);
    if (!got.ok) return { ok: false, msg: got.error };
    if (!want.ok || !want.result) throw new Error("solução inválida");
    if (!got.result) return { ok: false, msg: "Sua consulta não devolveu uma tabela. Use SELECT." };
    return compare(want.result, got.result, /order\s+by/i.test(ch.solucao));
  } finally {
    a.close();
    b.close();
  }
}
