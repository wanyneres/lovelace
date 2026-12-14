import { useState } from "react";
import { LOOSE_NAME, STAR_COLOR, layout, rankOf } from "../constellation";
import { isLit, learnedOn } from "../gaps";
import { addStar, learnStar, removeStar, useStore } from "../store";

const WEEK = 7 * 86400000;
const when = (ms: number) => new Date(ms).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });

export default function Constelacao() {
  const stars = useStore((s) => s.stars);
  const subjects = useStore((s) => s.subjects);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState<string>(subjects[0]?.id ?? "");
  const [picked, setPicked] = useState<string | null>(null);
  const [born, setBorn] = useState<string | null>(null);

  const sky = layout(stars, subjects);
  const lit = stars.filter(isLit); // estrela apagada (lacuna) ainda não conta como aprendida
  const dark = stars.length - lit.length;
  const rank = rankOf(lit.length);
  const week = lit.filter((s) => learnedOn(s) > Date.now() - WEEK).length;
  const sel = stars.find((s) => s.id === picked);
  const needs = (sel?.needs ?? []).flatMap((id) => stars.find((x) => x.id === id) ?? []);
  const selSubject = sel && (subjects.find((s) => s.id === sel.subjectId)?.name ?? LOOSE_NAME);

  function light(e: React.FormEvent) {
    e.preventDefault();
    const id = addStar(name, subjects.some((s) => s.id === subject) ? subject : null);
    if (!id) return;
    setName("");
    setBorn(id);
    setPicked(id);
  }
  function remove(id: string) {
    removeStar(id);
    setPicked(null);
  }

  return (
    <div className="const">
      <header>
        <h1>Constelação de conhecimentos</h1>
        <p className="sub">Cada conceito que você aprende vira uma estrela. As estrelas de uma matéria se ligam e formam uma constelação.</p>
      </header>

      <section className="panel const-rank">
        <div className="panel-h">
          <h3>✨ {rank.name}</h3>
          <span className="chip c-butter">{lit.length} {lit.length === 1 ? "estrela" : "estrelas"}</span>
        </div>
        <div className="const-bar" role="progressbar" aria-valuenow={Math.round(rank.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso para o próximo título">
          <i style={{ width: `${rank.progress * 100}%` }} />
        </div>
        <p className="sub">
          {rank.next ? `Faltam ${rank.left} para “${rank.next.name}”` : "Você chegou ao topo do céu!"} · {week} nesta semana{dark > 0 && " · " + dark + (dark === 1 ? " apagada" : " apagadas") + " (veja em Lacunas)"}
        </p>
      </section>

      <form className="panel const-form" onSubmit={light}>
        <label className="sub" htmlFor="const-name">O que você aprendeu?</label>
        <div className="const-row">
          <input id="const-name" value={name} maxLength={80} placeholder="ex.: Teorema de Pitágoras" onChange={(e) => setName(e.target.value)} />
          <select aria-label="Matéria" value={subject} onChange={(e) => setSubject(e.target.value)}>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            <option value="">{LOOSE_NAME}</option>
          </select>
          <button className="btn" disabled={!name.trim()}>⭐ Acender</button>
        </div>
      </form>

      <section className="const-sky" aria-label="Céu de estrelas">
        {stars.length === 0 && <p className="const-empty">Seu céu está vazio. Acenda a primeira estrela com o que você aprendeu hoje.</p>}
        <svg viewBox={`${sky.box.x} ${sky.box.y} ${sky.box.w} ${sky.box.h}`} role="group">
          {sky.groups.map((g) => {
            const pos = new Map(g.stars.map((s) => [s.id, s]));
            const top = Math.min(...g.stars.map((s) => s.y));
            return (
              <g key={g.id}>
                {g.lines.map((l) => {
                  const a = pos.get(l.from)!, b = pos.get(l.to)!;
                  return <line key={l.to} className="const-line" x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={STAR_COLOR[g.color]} />;
                })}
                <text className="const-name" x={g.cx} y={top - 26} textAnchor="middle" fill={STAR_COLOR[g.color]}>{g.name} · {g.stars.filter(isLit).length}</text>
                {g.stars.map((s) => (
                  <g
                    key={s.id}
                    className={`const-star${s.id === picked ? " on" : ""}${s.id === born ? " born" : ""}${s.dark ? " dark" : ""}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${s.name}, ${g.name}${s.dark ? ", ainda não aprendida" : ""}`}
                    style={{ ["--d" as string]: `${(s.twinkle * 4).toFixed(2)}s` }}
                    onClick={() => setPicked(s.id === picked ? null : s.id)}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setPicked(s.id === picked ? null : s.id))}
                  >
                    <title>{s.name}</title>
                    {s.dark ? (
                      <circle className="core" cx={s.x} cy={s.y} r={5} fill="#14122b" stroke={STAR_COLOR[g.color]} strokeWidth={1.4} strokeDasharray="2.5 2.5" />
                    ) : (
                      <>
                        <circle className="halo" cx={s.x} cy={s.y} r={11} fill={STAR_COLOR[g.color]} />
                        <circle className="core" cx={s.x} cy={s.y} r={4.5} fill={STAR_COLOR[g.color]} />
                      </>
                    )}
                    {s.id === picked && <circle cx={s.x} cy={s.y} r={14} fill="none" stroke="#fff" strokeWidth={1.5} />}
                  </g>
                ))}
              </g>
            );
          })}
        </svg>
      </section>

      {sel && (
        <section className="panel" aria-live="polite">
          <div className="panel-h">
            <h3>⭐ {sel.name}</h3>
            <div className="sqlp-actions">
              {sel.dark && <button className="chip c-mint" onClick={() => learnStar(sel.id)}>💡 Aprendi!</button>}
              <button className="chip c-rose" onClick={() => remove(sel.id)}>Apagar estrela</button>
            </div>
          </div>
          <p className="sub">{selSubject} · {sel.dark ? "ainda não aprendida (lacuna)" : "aprendida em " + when(learnedOn(sel))}</p>
          {!!needs.length && <p className="sub">Depende de: {needs.map((n) => n.name).join(", ")}</p>}
        </section>
      )}
    </div>
  );
}
