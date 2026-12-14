import { useState } from "react";
import { daysSince, techCounts } from "../estagio";
import { addInternEntry, addStar, removeInternEntry, setInternship, toggleInternDone, useStore } from "../store";
import type { InternKind } from "../types";

const KINDS: { id: InternKind; label: string; icon: string }[] = [
  { id: "tarefa", label: "Tarefa", icon: "✅" },
  { id: "aprendizado", label: "Aprendizado", icon: "💡" },
  { id: "feedback", label: "Feedback", icon: "💬" },
  { id: "reuniao", label: "Reunião", icon: "🤝" },
];
const fmtDay = (iso: string) => iso.split("-").reverse().join("/");

export default function Estagio() {
  const info = useStore((s) => s.internship);
  const log = useStore((s) => s.internLog);
  const stars = useStore((s) => s.stars);
  const [f, setF] = useState({ kind: "tarefa" as InternKind, text: "", tech: "" });
  const [filter, setFilter] = useState<InternKind | "todos">("todos");

  const days = daysSince(info.start, new Date());
  const techs = techCounts(log);
  const open = log.filter((e) => e.kind === "tarefa" && !e.done).length;
  const shown = log.filter((e) => filter === "todos" || e.kind === filter).slice().reverse();

  function add(e: React.FormEvent) {
    e.preventDefault();
    addInternEntry(f);
    setF({ ...f, text: "" });
  }

  return (
    <div className="ira estagio">
      <header>
        <h1>Estágio</h1>
        <p className="sub">Diário do estágio, separado das disciplinas e dos conhecimentos. Registre tarefas, aprendizados, feedbacks e reuniões, e marque as tecnologias que você usou.</p>
      </header>

      <section className="panel">
        <h3>Meu estágio</h3>
        <div className="const-row">
          <input aria-label="Empresa" value={info.company} maxLength={80} placeholder="Empresa" onChange={(e) => setInternship({ company: e.target.value })} />
          <input aria-label="Cargo" value={info.role} maxLength={80} placeholder="Cargo / área" onChange={(e) => setInternship({ role: e.target.value })} />
          <input aria-label="Supervisor(a)" value={info.supervisor} maxLength={80} placeholder="Supervisor(a)" onChange={(e) => setInternship({ supervisor: e.target.value })} />
          <label className="ira-num">Início <input aria-label="Início" type="date" value={info.start} onChange={(e) => setInternship({ start: e.target.value })} /></label>
        </div>
      </section>

      <section className="grid3 ira-result">
        <div className="panel">
          <span className="sub">Tempo de estágio</span>
          <strong className="ira-big">{days === null ? "–" : days}</strong>
          <span className="sub">{days === null ? "informe a data de início" : days === 1 ? "dia" : "dias"}</span>
        </div>
        <div className="panel">
          <span className="sub">Registros</span>
          <strong className="ira-big">{log.length}</strong>
          <span className="sub">{open} {open === 1 ? "tarefa aberta" : "tarefas abertas"}</span>
        </div>
        <div className="panel">
          <span className="sub">Tecnologias usadas</span>
          {techs.length === 0 ? <span className="sub">nenhuma ainda</span> : (
            <div className="est-techs">{techs.map((t) => <span key={t.tech} className="chip c-sky">{t.tech} · {t.n}</span>)}</div>
          )}
        </div>
      </section>

      <form className="panel" onSubmit={add}>
        <h3>Novo registro</h3>
        <div className="const-row">
          <select aria-label="Tipo" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as InternKind })}>
            {KINDS.map((k) => <option key={k.id} value={k.id}>{k.icon} {k.label}</option>)}
          </select>
          <input aria-label="O que aconteceu" value={f.text} maxLength={500} placeholder="O que você fez, aprendeu ou ouviu?" onChange={(e) => setF({ ...f, text: e.target.value })} />
          <input aria-label="Tecnologia" value={f.tech} maxLength={40} placeholder="Tecnologia (opcional)" style={{ flex: "0 1 180px" }} onChange={(e) => setF({ ...f, tech: e.target.value })} />
          <button className="btn">＋ Registrar</button>
        </div>
      </form>

      <section className="panel">
        <div className="est-head">
          <h3>Diário</h3>
          <div className="est-filter">
            {(["todos", ...KINDS.map((k) => k.id)] as const).map((k) => (
              <button key={k} className={`chip ${filter === k ? "c-lilac" : ""}`} onClick={() => setFilter(k)}>{k === "todos" ? "Todos" : KINDS.find((x) => x.id === k)!.label}</button>
            ))}
          </div>
        </div>
        {shown.length === 0 ? (
          <p className="sub">{log.length === 0 ? "Nada registrado ainda. Anote o que fez hoje no estágio." : "Nenhum registro deste tipo."}</p>
        ) : (
          <ul className="est-list">
            {shown.map((e) => {
              const k = KINDS.find((x) => x.id === e.kind)!;
              const lit = stars.some((s) => s.src === `estagio:${e.id}`);
              return (
                <li key={e.id} className={e.done ? "done" : ""}>
                  {e.kind === "tarefa" ? (
                    <input type="checkbox" aria-label="Concluída" checked={!!e.done} onChange={() => toggleInternDone(e.id)} />
                  ) : <span aria-hidden>{k.icon}</span>}
                  <div className="est-body">
                    <span>{e.text}</span>
                    <span className="sub">{fmtDay(e.day)} · {k.label}{e.tech ? ` · ${e.tech}` : ""}</span>
                  </div>
                  {e.kind === "aprendizado" && (
                    <button className="chip c-butter" disabled={lit} title="Acende uma estrela na Constelação" onClick={() => addStar(e.tech ? `${e.tech}: ${e.text}` : e.text, null, `estagio:${e.id}`)}>
                      {lit ? "⭐ na constelação" : "⭐ virar estrela"}
                    </button>
                  )}
                  <button className="chip c-rose" aria-label="Remover registro" onClick={() => removeInternEntry(e.id)}>✕</button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
