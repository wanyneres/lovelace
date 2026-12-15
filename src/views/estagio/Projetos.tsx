import { fmtMin, kindOf, statusOf, techCounts } from "../../estagio";
import { addInternProject, removeInternProject, updateInternProject, useStore } from "../../store";
import { ConfirmButton, InlineAdd } from "../../ui";

export default function Projetos() {
  const projects = useStore((s) => s.internProjects);
  const log = useStore((s) => s.internLog);
  return (
    <>
      <p className="sub">Projetos agrupam registros e tarefas. Escolha o projeto ao registrar algo no Diário.</p>
      {projects.length === 0 && <section className="panel"><p className="sub">Nenhum projeto ainda.</p></section>}
      <div className="grid3">
        {projects.map((p) => {
          const mine = log.filter((e) => e.projectId === p.id);
          const tasks = mine.filter((e) => e.kind === "tarefa");
          const doneTasks = tasks.filter((e) => statusOf(e) === "concluida").length;
          const minutes = mine.reduce((a, e) => a + (e.minutes ?? 0), 0);
          const techs = techCounts(mine);
          return (
            <article key={p.id} className="panel est-proj">
              <input aria-label="Nome do projeto" value={p.name} maxLength={80} onChange={(e) => updateInternProject(p.id, { name: e.target.value })} />
              <label className="ira-check"><input type="checkbox" checked={!!p.done} onChange={(e) => updateInternProject(p.id, { done: e.target.checked })} /> Concluído</label>
              <span className="sub">{tasks.length ? `${doneTasks} de ${tasks.length} tarefas concluídas` : "sem tarefas"} · {mine.length} {mine.length === 1 ? "registro" : "registros"}{minutes ? ` · ⏱ ${fmtMin(minutes)}` : ""}</span>
              {techs.length > 0 && <div className="est-techs">{techs.map((t) => <span key={t.tech} className="chip c-sky">{t.tech}</span>)}</div>}
              {mine.length > 0 && (
                <ul className="est-mini">
                  {mine.slice(-5).reverse().map((e) => <li key={e.id}>{kindOf(e.kind).icon} {e.text}</li>)}
                </ul>
              )}
              <ConfirmButton label="Excluir projeto" onConfirm={() => removeInternProject(p.id)} />
            </article>
          );
        })}
      </div>
      <InlineAdd label="Novo projeto" onAdd={addInternProject} />
    </>
  );
}
