import { useState } from "react";
import { findGaps, isLit, subjectSignals, type Gap } from "../gaps";
import { addPrereq, addStar, learnStar, removePrereq, reviewStar, useStore } from "../store";
import type { Nav } from "../types";

const ICON = { missing: "🕳️", weak: "😵", stale: "⏰" } as const;
const LABEL = { missing: "Lacuna", weak: "Difícil", stale: "Revisão atrasada" } as const;

function why(g: Gap) {
  const base = g.kind === "missing" ? "Você precisa deste conceito e ainda não o aprendeu." : g.kind === "weak" ? `Marcado como difícil${g.days ? ` há ${g.days} dia(s)` : ""}.` : `Sem revisão há ${g.days} dias.`;
  return g.needed.length ? `${base} Pré-requisito de: ${g.needed.map((s) => s.name).join(", ")}${g.blocks > g.needed.length ? ` (e mais ${g.blocks - g.needed.length} na cadeia)` : ""}.` : base;
}

export default function Lacunas({ nav }: { nav: Nav }) {
  const stars = useStore((s) => s.stars);
  const subjects = useStore((s) => s.subjects);
  const exercises = useStore((s) => s.exercises);
  const exams = useStore((s) => s.exams);
  const pass = useStore((s) => s.semester.passGrade);
  const [gapName, setGapName] = useState("");
  const [gapSubject, setGapSubject] = useState(subjects[0]?.id ?? "");
  const [forId, setForId] = useState("");
  const [need, setNeed] = useState("");
  const [msg, setMsg] = useState("");

  const gaps = findGaps(stars, Date.now());
  const signals = subjectSignals(exercises, exams, subjects, pass);
  const subj = (id: string | null) => subjects.find((s) => s.id === id)?.name ?? "Céu aberto";
  const count = (k: Gap["kind"]) => gaps.filter((g) => g.kind === k).length;
  const linked = stars.filter((s) => s.needs?.length);
  const nameOf = (id: string) => stars.find((s) => s.id === id)?.name ?? "?";
  const target = stars.some((s) => s.id === forId) ? forId : "";

  function addGap(e: React.FormEvent) {
    e.preventDefault();
    if (addStar(gapName, subjects.some((s) => s.id === gapSubject) ? gapSubject : null, undefined, true)) setGapName("");
  }
  function link(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return setMsg("Escolha primeiro o conceito que você quer entender.");
    if (addPrereq(target, need)) (setNeed(""), setMsg(""));
    else setMsg("Esse pré-requisito não pôde ser ligado (nome vazio, igual ao conceito ou já ligado).");
  }

  return (
    <div className="gaps">
      <header>
        <h1>Lacunas de conhecimento</h1>
        <p className="sub">Registre o que você sente que não sabe e o que precisa saber antes de cada conceito. O app mostra o que revisar primeiro: quanto mais coisas dependem de um conceito, mais ele sobe na lista.</p>
      </header>

      <section className="panel">
        <div className="panel-h">
          <h3>Resumo</h3>
          <div className="sqlp-actions">
            <span className="chip c-rose">🕳️ {count("missing")} lacunas</span>
            <span className="chip c-peach">😵 {count("weak")} difíceis</span>
            <span className="chip c-butter">⏰ {count("stale")} para revisar</span>
          </div>
        </div>
      </section>

      <section className="panel">
        <h3>O que revisar primeiro</h3>
        {gaps.length === 0 ? (
          <p className="sub">
            {stars.length === 0
              ? "Nada por aqui ainda. Acenda estrelas na Constelação ou registre uma lacuna abaixo."
              : "Nenhuma lacuna à vista. Quando você marcar algo como difícil ou ligar pré-requisitos, o diagnóstico aparece aqui."}
          </p>
        ) : (
          <ul className="gaps-list">
            {gaps.map((g) => (
              <li key={g.star.id} className={`gap k-${g.kind}`}>
                <div className="gap-main">
                  <strong>{ICON[g.kind]} {g.star.name}</strong>
                  <span className="chip">{subj(g.star.subjectId)}</span>
                  <span className="chip c-rose">{LABEL[g.kind]}</span>
                </div>
                <p className="sub">{why(g)}</p>
                <div className="sqlp-actions">
                  {g.kind === "missing" ? (
                    <button className="chip c-mint" onClick={() => learnStar(g.star.id)}>💡 Aprendi!</button>
                  ) : (
                    <>
                      <button className="chip c-mint" onClick={() => reviewStar(g.star.id, 3)}>💪 Revisei e dominei</button>
                      <button className="chip c-peach" onClick={() => reviewStar(g.star.id, 1)}>😵 Ainda difícil</button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h3>Registrar</h3>
        <form className="const-row" onSubmit={addGap}>
          <input aria-label="Lacuna" value={gapName} maxLength={80} placeholder="Algo que você sente que não sabe (ex.: Frações)" onChange={(e) => setGapName(e.target.value)} />
          <select aria-label="Matéria da lacuna" value={gapSubject} onChange={(e) => setGapSubject(e.target.value)}>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            <option value="">Céu aberto</option>
          </select>
          <button className="btn" disabled={!gapName.trim()}>＋ Lacuna</button>
        </form>
        <form className="const-row" onSubmit={link}>
          <select aria-label="Conceito que você quer entender" value={target} onChange={(e) => setForId(e.target.value)}>
            <option value="">Para entender…</option>
            {stars.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input aria-label="Pré-requisito" value={need} maxLength={80} placeholder="…eu preciso saber (ex.: Frações)" onChange={(e) => setNeed(e.target.value)} />
          <button className="btn" disabled={!need.trim()}>＋ Pré-requisito</button>
        </form>
        <p className="sub">Se o pré-requisito já for uma estrela, ele só é ligado. Se não existir, nasce como estrela apagada (lacuna) na mesma matéria.</p>
        {msg && <p className="sqlp-check no" role="status">{msg}</p>}
        {stars.length === 0 && <button className="chip c-butter" onClick={() => nav({ name: "constelacao" })}>✨ Ir para a Constelação</button>}
      </section>

      {signals.length > 0 && (
        <section className="panel">
          <h3>Sinais nas matérias</h3>
          <ul className="gaps-list">
            {signals.map((s) => (
              <li key={s.subjectId} className="gap">
                <strong>📉 {subj(s.subjectId)}</strong>
                {s.reasons.map((r) => <p key={r} className="sub">{r}</p>)}
                <button className="chip c-sky" onClick={() => nav({ name: "materia", id: s.subjectId, view: "quadro" })}>Abrir matéria</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {linked.length > 0 && (
        <section className="panel">
          <h3>Mapa de pré-requisitos</h3>
          <ul className="gaps-list">
            {linked.map((s) => (
              <li key={s.id} className="gap">
                <strong>{isLit(s) ? "⭐" : "🕳️"} {s.name}</strong>
                <div className="sqlp-actions">
                  <span className="sub">precisa de</span>
                  {s.needs!.map((n) => (
                    <button key={n} className="chip" title="Desfazer ligação" onClick={() => removePrereq(s.id, n)}>{nameOf(n)} ✕</button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
