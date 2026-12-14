import { addSubject, useStore } from "../store";
import { isKnowledge, type Nav, type Subject } from "../types";
import { InlineAdd } from "../ui";

/** Lista de disciplinas e conhecimentos (principal caminho de navegação no celular). */
export default function Materias({ nav }: { nav: Nav }) {
  const subjects = useStore((s) => s.subjects);
  const pages = useStore((s) => s.pages);
  const tasks = useStore((s) => s.tasks);
  const group = (title: string, list: Subject[], label: string, kind: "disciplina" | "conhecimento") => (
    <section className="stack">
      <h6>{title}</h6>
      <div className="gallery">
        {list.map((s) => (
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
      <InlineAdd label={label} onAdd={(n) => addSubject(n, kind)} className="btn" />
    </section>
  );
  return (
    <div className="stack">
      <h1>Matérias</h1>
      {group("DISCIPLINAS DA UNIVERSIDADE", subjects.filter((s) => !isKnowledge(s)), "Nova disciplina", "disciplina")}
      {group("CONHECIMENTOS QUE QUERO ADQUIRIR", subjects.filter(isKnowledge), "Novo conhecimento", "conhecimento")}
    </div>
  );
}
