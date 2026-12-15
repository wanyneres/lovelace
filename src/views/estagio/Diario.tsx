import { useMemo, useState } from "react";
import { KINDS, fmtMin, kindOf, statusOf, techList } from "../../estagio";
import { addInternEntry, addStar, openInternPage, removeInternEntry, updateInternEntry, useStore } from "../../store";
import type { InternEntry, InternKind, Nav } from "../../types";
import { ConfirmButton } from "../../ui";
import { isoDay } from "../../insights";

const fmtDay = (iso: string) => iso.split("-").reverse().join("/");
const DIFF = ["", "fácil", "média", "difícil"];

export default function Diario({ nav }: { nav: Nav }) {
  const log = useStore((s) => s.internLog);
  const projects = useStore((s) => s.internProjects);
  const pages = useStore((s) => s.pages);
  const stars = useStore((s) => s.stars);
  const [f, setF] = useState({ kind: "tarefa" as InternKind, text: "", tech: "", minutes: "", difficulty: 0, projectId: "", day: isoDay(new Date()) });
  const [kind, setKind] = useState<InternKind | "todos">("todos");
  const [project, setProject] = useState("");
  const [q, setQ] = useState("");

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return log
      .slice()
      .reverse() // mais novo primeiro, também dentro do mesmo dia
      .filter((e) => (kind === "todos" || e.kind === kind) && (!project || e.projectId === project) && (!s || `${e.text} ${e.tech ?? ""}`.toLowerCase().includes(s)))
      .sort((a, b) => b.day.localeCompare(a.day))
  }, [log, kind, project, q]);

  function add(ev: React.FormEvent) {
    ev.preventDefault();
    addInternEntry({ kind: f.kind, text: f.text, tech: f.tech, minutes: Number(f.minutes) || undefined, difficulty: (f.difficulty || undefined) as InternEntry["difficulty"], projectId: f.projectId || undefined, day: f.day });
    setF({ ...f, text: "", tech: "", minutes: "" });
  }
  function open(e: InternEntry) {
    const id = openInternPage(e.id);
    if (id) nav({ name: "pagina", id });
  }
  const hasNotes = (e: InternEntry) => !!e.pageId && pages.some((p) => p.id === e.pageId && p.content.replace(/<p>(<br[^>]*>)?<\/p>/g, "").trim() !== "");

  return (
    <>
      <form className="panel" onSubmit={add}>
        <h3>Novo registro</h3>
        <div className="const-row">
          <select aria-label="Tipo" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as InternKind })}>
            {KINDS.map((k) => <option key={k.id} value={k.id}>{k.icon} {k.label}</option>)}
          </select>
          <input aria-label="Título" value={f.text} maxLength={120} placeholder="Título: o que você fez, aprendeu ou ouviu?" onChange={(e) => setF({ ...f, text: e.target.value })} />
        </div>
        <div className="const-row">
          <input aria-label="Tecnologias" value={f.tech} maxLength={80} placeholder="Tecnologias (separe por vírgula)" onChange={(e) => setF({ ...f, tech: e.target.value })} />
          <select aria-label="Projeto" value={f.projectId} onChange={(e) => setF({ ...f, projectId: e.target.value })}>
            <option value="">Sem projeto</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select aria-label="Dificuldade" value={f.difficulty} onChange={(e) => setF({ ...f, difficulty: Number(e.target.value) })}>
            <option value={0}>Dificuldade</option>
            {[1, 2, 3].map((d) => <option key={d} value={d}>{DIFF[d]}</option>)}
          </select>
        </div>
        <div className="const-row">
          <label className="ira-num">Tempo (min) <input aria-label="Tempo investido em minutos" type="number" min={0} max={1440} value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} /></label>
          <label className="ira-num">Data <input aria-label="Data" type="date" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} /></label>
          <button className="btn">＋ Registrar</button>
        </div>
      </form>

      <section className="panel">
        <div className="est-head">
          <h3>Diário</h3>
          <input className="est-search" aria-label="Pesquisar no diário" placeholder="Pesquisar…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="est-filter">
          {(["todos", ...KINDS.map((k) => k.id)] as const).map((k) => (
            <button key={k} className={`chip ${kind === k ? "c-lilac" : ""}`} onClick={() => setKind(k)}>{k === "todos" ? "Todos" : kindOf(k).label}</button>
          ))}
          {projects.length > 0 && (
            <select aria-label="Filtrar por projeto" value={project} onChange={(e) => setProject(e.target.value)}>
              <option value="">Todos os projetos</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
        </div>
        {shown.length === 0 ? (
          <p className="sub">{log.length === 0 ? "Nada registrado ainda. Anote o que fez hoje no estágio." : "Nenhum registro com esses filtros."}</p>
        ) : (
          <ul className="est-list">
            {shown.map((e) => {
              const k = kindOf(e.kind);
              const lit = stars.some((s) => s.src === `estagio:${e.id}`);
              const proj = projects.find((p) => p.id === e.projectId);
              const done = e.kind === "tarefa" && statusOf(e) === "concluida";
              return (
                <li key={e.id} className={done ? "done" : ""}>
                  {e.kind === "tarefa" ? (
                    <input type="checkbox" aria-label="Concluída" checked={done} onChange={() => updateInternEntry(e.id, { status: done ? "aberta" : "concluida" })} />
                  ) : <span aria-hidden>{k.icon}</span>}
                  <div className="est-body">
                    <span>{e.text}</span>
                    <span className="sub">
                      {fmtDay(e.day)} · {k.label}
                      {proj ? ` · 📁 ${proj.name}` : ""}
                      {techList(e).length ? ` · ${techList(e).join(", ")}` : ""}
                      {e.minutes ? ` · ⏱ ${fmtMin(e.minutes)}` : ""}
                      {e.difficulty ? ` · ${DIFF[e.difficulty]}` : ""}
                    </span>
                  </div>
                  <button className="chip" title="Abre uma página com editor de blocos para este registro" onClick={() => open(e)}>{hasNotes(e) ? "📝 Abrir notas" : "📝 Escrever"}</button>
                  {e.kind === "aprendizado" && (
                    <button className="chip c-butter" disabled={lit} title="Acende uma estrela na Constelação" onClick={() => addStar(techList(e)[0] ? `${techList(e)[0]}: ${e.text}` : e.text, null, `estagio:${e.id}`)}>
                      {lit ? "⭐ na constelação" : "⭐ virar estrela"}
                    </button>
                  )}
                  {hasNotes(e) ? <ConfirmButton label="✕" className="chip c-rose" onConfirm={() => removeInternEntry(e.id, true)} /> : <button className="chip c-rose" aria-label="Remover registro" onClick={() => removeInternEntry(e.id)}>✕</button>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
