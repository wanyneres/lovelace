import { useMemo } from "react";
import { addPage, removeSubject, setSubjectKind, useStore } from "../store";
import { isKnowledge, type Nav } from "../types";
import { ConfirmButton, IconView, coverStyle } from "../ui";
import Kanban from "./Kanban";

export default function Materia({ id, view, nav }: { id: string; view: "galeria" | "quadro"; nav: Nav }) {
  const subject = useStore((s) => s.subjects.find((x) => x.id === id));
  const allPages = useStore((s) => s.pages);
  const tasks = useStore((s) => s.tasks);
  const pages = useMemo(() => allPages.filter((p) => p.subjectId === id), [allPages, id]);
  if (!subject) return <div className="empty">Matéria não encontrada.</div>;
  const open = tasks.filter((t) => t.subjectId === id && t.status !== "done").length;

  return (
    <div className="stack">
      <header className="mhead">
        <div className={`tile c-${subject.color}`} />
        <div>
          <h1>{subject.name}</h1>
          <p className="sub">
            {isKnowledge(subject) ? "Conhecimento" : "Disciplina"} · {pages.length} páginas · {open} tarefas abertas
          </p>
          <button className="chip" onClick={() => setSubjectKind(id, isKnowledge(subject) ? "disciplina" : "conhecimento")}>
            ⇄ Mover para {isKnowledge(subject) ? "Disciplinas" : "Conhecimentos"}
          </button>
        </div>
        <ConfirmButton
          label="Excluir matéria"
          onConfirm={() => {
            removeSubject(id);
            nav({ name: "hoje" });
          }}
        />
      </header>

      <div className="seg">
        <button className={view === "galeria" ? "on" : ""} onClick={() => nav({ name: "materia", id, view: "galeria" })}>
          Galeria
        </button>
        <button className={view === "quadro" ? "on" : ""} onClick={() => nav({ name: "materia", id, view: "quadro" })}>
          Quadro
        </button>
      </div>

      {view === "galeria" ? (
        <div className="gallery">
          {pages.map((p) => (
            <button key={p.id} className="gcard" onClick={() => nav({ name: "pagina", id: p.id })}>
              <div className="gcover" style={coverStyle(p.cover)}>
                <span className="gicon">
                  <IconView icon={p.icon} size={20} />
                </span>
              </div>
              <div className="gbody">
                <h3>{p.title || "Sem título"}</h3>
                <span className="tag c-lilac">{p.tag}</span>
              </div>
            </button>
          ))}
          <button className="gcard new" onClick={() => nav({ name: "pagina", id: addPage(id) })}>
            <span className="plus">+</span>
            Nova página
          </button>
        </div>
      ) : (
        <Kanban subjectId={id} nav={nav} />
      )}
    </div>
  );
}
