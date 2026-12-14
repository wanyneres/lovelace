import { useState } from "react";
import { MENTIONS, fmt, ira, mp, type Mention } from "../ira";
import { addIraCourse, removeIraCourse, updateIraCourse, useStore } from "../store";

const MENTION_LIST = Object.keys(MENTIONS) as Mention[];

export default function Ira() {
  const all = useStore((s) => s.iraCourses);
  const [f, setF] = useState({ name: "", mention: "SS" as Mention, credits: 4, semester: 1, free: false, planned: false });

  const done = all.filter((c) => !c.planned);
  const hasPlanned = all.some((c) => c.planned);

  function add(e: React.FormEvent) {
    e.preventDefault();
    addIraCourse(f);
    setF({ ...f, name: "" });
  }

  return (
    <div className="ira">
      <header>
        <h1>Calculadora de IRA</h1>
        <p className="sub">Índice de Rendimento Acadêmico da UnB, calculado pela fórmula oficial (Resolução CEG nº 0001/2020). Cadastre as disciplinas com menção e veja o IRA e a Média Ponderada. Marque “prevista” para simular o que acontece se você tirar certa menção.</p>
      </header>

      <section className="grid3 ira-result">
        <div className="panel">
          <span className="sub">IRA atual</span>
          <strong className="ira-big">{fmt(ira(done))}</strong>
          <span className="sub">de 0 a 5 · {done.length} {done.length === 1 ? "disciplina" : "disciplinas"}</span>
        </div>
        <div className="panel">
          <span className="sub">Média Ponderada (MP)</span>
          <strong className="ira-big">{fmt(mp(done))}</strong>
          <span className="sub">só módulo integrante, sem peso de semestre</span>
        </div>
        {hasPlanned && (
          <div className="panel">
            <span className="sub">IRA projetado (com as previstas)</span>
            <strong className="ira-big">{fmt(ira(all))}</strong>
            <span className="sub">MP projetada: {fmt(mp(all))}</span>
          </div>
        )}
      </section>

      <form className="panel" onSubmit={add}>
        <h3>Adicionar disciplina</h3>
        <div className="const-row">
          <input aria-label="Nome da disciplina" value={f.name} maxLength={80} placeholder="Nome (opcional)" onChange={(e) => setF({ ...f, name: e.target.value })} />
          <select aria-label="Menção" value={f.mention} onChange={(e) => setF({ ...f, mention: e.target.value as Mention })}>
            {MENTION_LIST.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <label className="ira-num">Créditos <input type="number" min={1} max={99} value={f.credits} onChange={(e) => setF({ ...f, credits: Number(e.target.value) })} /></label>
          <label className="ira-num">Semestre <input type="number" min={1} max={99} value={f.semester} onChange={(e) => setF({ ...f, semester: Number(e.target.value) })} /></label>
        </div>
        <div className="const-row">
          <label className="ira-check"><input type="checkbox" checked={f.free} onChange={(e) => setF({ ...f, free: e.target.checked })} /> Módulo livre (fora da MP)</label>
          <label className="ira-check"><input type="checkbox" checked={f.planned} onChange={(e) => setF({ ...f, planned: e.target.checked })} /> Prevista (simulação)</label>
          <button className="btn">＋ Adicionar</button>
        </div>
      </form>

      <section className="panel">
        <h3>Disciplinas</h3>
        {all.length === 0 ? (
          <p className="sub">Nenhuma disciplina ainda. Adicione acima, ou copie do seu histórico no SIGAA.</p>
        ) : (
          <div className="sqlp-scroll">
            <table className="sqlp-res ira-table">
              <thead>
                <tr><th>Disciplina</th><th>Menção</th><th>Créd.</th><th>Sem.</th><th>Livre</th><th>Prevista</th><th /></tr>
              </thead>
              <tbody>
                {all.map((c) => (
                  <tr key={c.id} className={c.planned ? "planned" : ""}>
                    <td><input aria-label="Nome" value={c.name} maxLength={80} placeholder="Sem nome" onChange={(e) => updateIraCourse(c.id, { name: e.target.value })} /></td>
                    <td>
                      <select aria-label="Menção" value={c.mention} onChange={(e) => updateIraCourse(c.id, { mention: e.target.value as Mention })}>
                        {MENTION_LIST.map((m) => <option key={m}>{m}</option>)}
                      </select>
                    </td>
                    <td><input aria-label="Créditos" type="number" min={1} max={99} value={c.credits} onChange={(e) => updateIraCourse(c.id, { credits: Number(e.target.value) })} /></td>
                    <td><input aria-label="Semestre" type="number" min={1} max={99} value={c.semester} onChange={(e) => updateIraCourse(c.id, { semester: Number(e.target.value) })} /></td>
                    <td><input aria-label="Módulo livre" type="checkbox" checked={!!c.free} onChange={(e) => updateIraCourse(c.id, { free: e.target.checked })} /></td>
                    <td><input aria-label="Prevista" type="checkbox" checked={!!c.planned} onChange={(e) => updateIraCourse(c.id, { planned: e.target.checked })} /></td>
                    <td><button className="chip c-rose" aria-label="Remover disciplina" onClick={() => removeIraCourse(c.id)}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <details className="panel ira-how">
        <summary><h3 style={{ display: "inline" }}>Como o IRA é calculado</h3></summary>
        <p><strong>IRA = Σ(Eᵢ · Crᵢ · Seᵢ) / Σ(Crᵢ · Seᵢ)</strong></p>
        <p><strong>MP = Σ(Dᵢ · Eᵢ) / Σ Dᵢ</strong> (só disciplinas do módulo integrante)</p>
        <ul>
          <li><strong>Eᵢ</strong>: equivalência da menção: SS = 5, MS = 4, MM = 3, MI = 2, II = 1, SR = 0.</li>
          <li><strong>Crᵢ / Dᵢ</strong>: número de créditos da disciplina.</li>
          <li><strong>Seᵢ</strong>: semestre em que a disciplina foi cursada (1º, 2º…), com <strong>máximo 6</strong>: do 6º semestre em diante o peso é sempre 6.</li>
          <li>O IRA considera todas as disciplinas cursadas com menção; a MP não conta o módulo livre.</li>
        </ul>
        <p className="sub">Fonte: Resolução da Câmara de Ensino de Graduação nº 0001/2020 da UnB, Art. 2º e 3º. A resolução não define arredondamento (aqui, 4 casas decimais). Ela só lista as menções SS a SR: disciplinas sem menção dessas (como CC, TR, TJ ou aproveitadas) não devem ser cadastradas, e a Secretaria de Assuntos Acadêmicos informa que períodos especiais de verão ficam fora do IRA. Confira o resultado com o seu histórico oficial.</p>
      </details>
    </div>
  );
}
