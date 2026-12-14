import { useEffect, useRef, useState } from "react";
import type { Database, SqlJsStatic } from "sql.js";
import { addStar } from "../store";
import { CHALLENGES, checkChallenge, listTables, newDb, runSql, type Check, type Outcome, type TableInfo } from "../sqlplay";

// O motor (SQLite em WebAssembly, ~600 KB) só baixa quando a pessoa abre o Playground.
let loading: Promise<SqlJsStatic> | null = null;
function loadSql() {
  loading ??= import("../sqlEngine")
    .then((m) => m.initSql())
    .catch((e) => {
      loading = null;
      throw e;
    });
  return loading;
}

// shortcut: desafios resolvidos ficam só neste aparelho (não sincronizam com a conta); mover para o store se virar problema.
const SOLVED_KEY = "lovelace:sql-solved";
const readSolved = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SOLVED_KEY) ?? "[]");
  } catch {
    return [];
  }
};
const NIVEL = ["", "fácil", "médio", "difícil"];

export default function SqlPlayground() {
  const [SQL, setSQL] = useState<SqlJsStatic | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const db = useRef<Database | null>(null);
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [sql, setSql] = useState("SELECT * FROM alunos;");
  const [out, setOut] = useState<Outcome | null>(null);
  const [cid, setCid] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [solution, setSolution] = useState(false);
  const [check, setCheck] = useState<Check | null>(null);
  const [solved, setSolved] = useState<string[]>(readSolved);

  useEffect(() => {
    let dead = false;
    loadSql()
      .then((S) => {
        if (dead) return;
        db.current = newDb(S);
        setTables(listTables(db.current));
        setSQL(S);
      })
      .catch((e) => !dead && setLoadErr(e instanceof Error ? e.message : String(e)));
    return () => {
      dead = true;
      db.current?.close();
      db.current = null;
    };
  }, []);

  function run(text = sql) {
    if (!db.current) return;
    setOut(runSql(db.current, text));
    setTables(listTables(db.current));
  }
  function reset() {
    if (!SQL) return;
    db.current?.close();
    db.current = newDb(SQL);
    setTables(listTables(db.current));
    setOut(null);
  }
  function pick(id: string | null) {
    setCid(id);
    setHint(false);
    setSolution(false);
    setCheck(null);
  }
  function verify() {
    const ch = CHALLENGES.find((c) => c.id === cid);
    if (!SQL || !ch) return;
    run();
    const r = checkChallenge(SQL, ch, sql);
    const star = r.ok && addStar(`SQL: ${ch.titulo}`, null, `sql:${ch.id}`); // 1 estrela por desafio, na Constelação
    setCheck(star ? { ...r, msg: r.msg + " ⭐ Ganhou uma estrela na Constelação!" } : r);
    if (r.ok && !solved.includes(ch.id)) {
      const next = [...solved, ch.id];
      setSolved(next);
      localStorage.setItem(SOLVED_KEY, JSON.stringify(next));
    }
  }

  const ch = CHALLENGES.find((c) => c.id === cid);
  if (loadErr) return <div className="empty">Não consegui carregar o motor SQL: {loadErr}</div>;

  return (
    <div className="sqlp">
      <header>
        <h1>SQL Playground</h1>
        <p className="sub">Um banco de mentirinha para errar à vontade. Escreva consultas, mexa nas tabelas e resolva desafios. O botão “Resetar” devolve tudo ao início.</p>
      </header>

      <div className="sqlp-grid">
        <aside className="sqlp-side">
          <section className="panel">
            <div className="panel-h">
              <h3>Tabelas</h3>
              <button className="chip c-peach" onClick={reset} disabled={!SQL}>↺ Resetar</button>
            </div>
            {!SQL && <p className="sub">Carregando…</p>}
            {tables.map((t) => (
              <div key={t.name} className="sqlp-table">
                <button className="sqlp-tname" onClick={() => { const s = `SELECT * FROM "${t.name}";`; setSql(s); run(s); }} title="Ver as linhas">
                  {t.name} <span className="sub">{t.rows} linhas</span>
                </button>
                <ul>
                  {t.cols.map((c) => (
                    <li key={c.name}>
                      {c.pk ? "🔑 " : ""}{c.name} <em>{c.type.toLowerCase()}</em>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>

          <section className="panel">
            <div className="panel-h">
              <h3>Desafios</h3>
              <span className="chip c-mint">{solved.filter((s) => CHALLENGES.some((c) => c.id === s)).length}/{CHALLENGES.length}</span>
            </div>
            <div className="sqlp-ch">
              {CHALLENGES.map((c) => (
                <button key={c.id} className={c.id === cid ? "on" : ""} onClick={() => { pick(c.id); setSql(`-- ${c.titulo}\n`); }}>
                  {solved.includes(c.id) ? "✓" : "○"} {c.titulo} <em>{NIVEL[c.nivel]}</em>
                </button>
              ))}
            </div>
          </section>
        </aside>

        <div className="sqlp-main">
          {ch && (
            <section className="panel sqlp-brief">
              <div className="panel-h">
                <h3>{ch.titulo} <em>({NIVEL[ch.nivel]})</em></h3>
                <button className="chip" onClick={() => pick(null)}>✕ Sair do desafio</button>
              </div>
              <p>{ch.enunciado}</p>
              <div className="sqlp-actions">
                <button className="btn" onClick={verify}>Verificar</button>
                <button className="chip c-butter" onClick={() => setHint(!hint)}>💡 Dica</button>
                <button className="chip c-rose" onClick={() => setSolution(!solution)}>👀 Ver solução</button>
              </div>
              {hint && <p className="sub">{ch.dica}</p>}
              {solution && <pre className="sqlp-code">{ch.solucao};</pre>}
              {check && <p className={`sqlp-check ${check.ok ? "ok" : "no"}`} role="status">{check.ok ? "✓ " : "✗ "}{check.msg}</p>}
            </section>
          )}

          <section className="panel">
            <textarea
              className="sqlp-editor"
              value={sql}
              spellCheck={false}
              aria-label="Editor SQL"
              onChange={(e) => { setSql(e.target.value); setCheck(null); }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
              }}
            />
            <div className="sqlp-actions">
              <button className="btn" onClick={() => run()} disabled={!SQL}>▶ Executar</button>
              <span className="sub">Ctrl + Enter</span>
            </div>
          </section>

          {out && (
            <section className="panel" aria-live="polite">
              {!out.ok ? (
                <p className="sqlp-check no">✗ {out.error}</p>
              ) : out.result ? (
                <>
                  <p className="sub">
                    {out.result.rows.length}{out.result.truncated ? "+" : ""} linha(s) · {out.ms} ms{out.result.truncated ? " · mostrando só as primeiras" : ""}
                  </p>
                  <div className="sqlp-scroll">
                    <table className="sqlp-res">
                      <thead>
                        <tr>{out.result.columns.map((c, i) => <th key={i}>{c}</th>)}</tr>
                      </thead>
                      <tbody>
                        {out.result.rows.map((r, i) => (
                          <tr key={i}>{r.map((v, j) => <td key={j}>{v === null ? <em>NULL</em> : String(v)}</td>)}</tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p className="sqlp-check ok">✓ Executado{out.changes ? ` · ${out.changes} linha(s) afetada(s)` : ""} · {out.ms} ms</p>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
