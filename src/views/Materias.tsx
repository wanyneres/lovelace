import { addSubject, useStore } from "../store";
import type { Nav } from "../types";
import { InlineAdd } from "../ui";

/** Lista de matérias (principal caminho de navegação no celular). */
export default function Materias({ nav }: { nav: Nav }) {
  const subjects = useStore((s) => s.subjects);
  const pages = useStore((s) => s.pages);
  const tasks = useStore((s) => s.tasks);
  return (
    <div className="stack">
      <h1>Matérias</h1>
      <div className="gallery">
        {subjects.map((s) => (
          <button key={s.id} className={`gcard c-${s.color}`} onClick={() => nav({ name: "materia", id: s.id, view: "galeria" })}>
            <div className="gcover" style={{ background: "var(--bgc)" }} />
            <div className="gbody">
              <h3>{s.name}</h3>
              <span className="sub">
                {pages.filter((p) => p.subjectId === s.id).length} páginas · {tasks.filter((t) => t.subjectId === s.id && t.status !== "done").length} tarefas abertas
              </span>
            </div>
          </button>
        ))}
      </div>
      <InlineAdd label="Nova matéria" onAdd={addSubject} className="btn" />
    </div>
  );
}
