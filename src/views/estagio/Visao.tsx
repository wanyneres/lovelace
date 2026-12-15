import { daysLeft, daysSince, fmtMin, greeting, kindOf, learningMinutes, milestones, progress, statusOf, techCounts, todayPriorities, weekRecap } from "../../estagio";
import { setInternship, updateInternEntry, useStore } from "../../store";
import type { EstagioTab, Nav } from "../../types";

const fmtDay = (iso: string) => iso.split("-").reverse().join("/");

export default function Visao({ go, nav }: { go: (t: EstagioTab) => void; nav: Nav }) {
  const info = useStore((s) => s.internship);
  const log = useStore((s) => s.internLog);
  const projects = useStore((s) => s.internProjects);
  const now = new Date();

  const days = daysSince(info.start, now);
  const left = daysLeft(info.end, now);
  const pct = progress(info.start, info.end, now);
  const tasks = log.filter((e) => e.kind === "tarefa");
  const open = tasks.filter((e) => statusOf(e) !== "concluida").length;
  const techs = techCounts(log);
  const wins = log.filter((e) => e.kind === "conquista").length;
  const prios = todayPriorities(log, now);
  const week = weekRecap(log, now);
  const line = milestones(info, log);
  const who = [info.role, info.company].filter(Boolean).join(" · ");

  return (
    <>
      <section className="panel est-hello">
        <h2>{greeting(now)}! 👋</h2>
        <p className="sub">{who || "Preencha seu perfil abaixo para personalizar esta página."}</p>
        {pct !== null && (
          <div className="est-prog" title={`${pct}% do estágio`}>
            <div style={{ width: `${pct}%` }} />
          </div>
        )}
        {pct !== null && <span className="sub">{pct}% do estágio{left !== null ? ` · faltam ${left} ${left === 1 ? "dia" : "dias"}` : ""}</span>}
      </section>

      <section className="panel">
        <h3>Meu perfil</h3>
        <div className="const-row">
          <input aria-label="Empresa" value={info.company} maxLength={80} placeholder="Empresa" onChange={(e) => setInternship({ company: e.target.value })} />
          <input aria-label="Cargo" value={info.role} maxLength={80} placeholder="Cargo / área" onChange={(e) => setInternship({ role: e.target.value })} />
          <input aria-label="Supervisor(a)" value={info.supervisor} maxLength={80} placeholder="Supervisor(a)" onChange={(e) => setInternship({ supervisor: e.target.value })} />
        </div>
        <div className="const-row">
          <label className="ira-num">Início <input aria-label="Início" type="date" value={info.start} onChange={(e) => setInternship({ start: e.target.value })} /></label>
          <label className="ira-num">Término previsto <input aria-label="Término previsto" type="date" value={info.end} onChange={(e) => setInternship({ end: e.target.value })} /></label>
        </div>
      </section>

      <section className="grid3 ira-result">
        <div className="panel"><span className="sub">Tempo de estágio</span><strong className="ira-big">{days ?? "–"}</strong><span className="sub">{days === null ? "informe a data de início" : days === 1 ? "dia" : "dias"}</span></div>
        <div className="panel"><span className="sub">Tarefas</span><strong className="ira-big">{open}</strong><span className="sub">{open === 1 ? "aberta" : "abertas"} · {tasks.length - open} {tasks.length - open === 1 ? "concluída" : "concluídas"}</span></div>
        <div className="panel"><span className="sub">Horas de aprendizado</span><strong className="ira-big">{fmtMin(learningMinutes(log))}</strong><span className="sub">aprendizados e treinamentos com tempo registrado</span></div>
        <div className="panel"><span className="sub">Tecnologias</span><strong className="ira-big">{techs.length}</strong><span className="sub">citadas nos registros</span></div>
        <div className="panel"><span className="sub">Projetos</span><strong className="ira-big">{projects.length}</strong><span className="sub">{projects.filter((p) => !p.done).length} em andamento</span></div>
        <div className="panel"><span className="sub">Conquistas</span><strong className="ira-big">{wins}</strong><span className="sub">registradas por você</span></div>
      </section>

      <section className="panel">
        <div className="est-head"><h3>Prioridades do dia</h3><button className="chip" onClick={() => go("tarefas")}>Ver tarefas</button></div>
        {prios.length === 0 ? <p className="sub">Nada urgente: nenhuma tarefa em andamento ou com prazo até hoje.</p> : (
          <ul className="est-list">
            {prios.map((e) => (
              <li key={e.id}>
                <input type="checkbox" aria-label="Concluir tarefa" checked={false} onChange={() => updateInternEntry(e.id, { status: "concluida" })} />
                <div className="est-body"><span>{e.text}</span><span className="sub">{statusOf(e) === "andamento" ? "em andamento" : "a fazer"}{e.due ? ` · prazo ${fmtDay(e.due)}` : ""}</span></div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h3>Retrospectiva da semana</h3>
        {week.total === 0 ? <p className="sub">Nenhum registro nos últimos 7 dias. Dias sem registro não contam contra você.</p> : (
          <>
            <p>{week.total} {week.total === 1 ? "registro" : "registros"} · {week.tasksDone} {week.tasksDone === 1 ? "tarefa concluída" : "tarefas concluídas"}{week.minutes ? ` · ${fmtMin(week.minutes)} registrados` : ""}</p>
            <div className="est-techs">
              {week.kinds.map((k) => <span key={k.kind} className="chip c-butter">{kindOf(k.kind).icon} {kindOf(k.kind).label} · {k.n}</span>)}
              {week.techs.map((t) => <span key={t.tech} className="chip c-sky">{t.tech} · {t.n}</span>)}
            </div>
          </>
        )}
      </section>

      <section className="panel">
        <h3>Linha do tempo</h3>
        {line.length === 0 ? <p className="sub">Informe o início do estágio e registre conquistas para montar sua linha do tempo.</p> : (
          <ol className="est-timeline">
            {line.map((m, i) => <li key={i}><span>{m.icon}</span><b>{m.label}</b><span className="sub">{fmtDay(m.day)}</span></li>)}
          </ol>
        )}
      </section>

      {techs.length > 0 && (
        <section className="panel">
          <h3>Tecnologias</h3>
          <div className="est-techs">{techs.map((t) => <span key={t.tech} className="chip c-sky">{t.tech} · {t.n}</span>)}</div>
        </section>
      )}
      <button className="ghost" onClick={() => nav({ name: "constelacao" })}>✨ Ver a Constelação</button>
    </>
  );
}
