import { useMemo, useState } from "react";
import { fmtHour, fmtMin, isoDay, weekMinutes } from "../../insights";
import { planStudy } from "../../planner";
import { removePlanItem, replacePlan, togglePlanDone, useStore } from "../../store";

export default function Plano() {
  const subjects = useStore((s) => s.subjects);
  const tasks = useStore((s) => s.tasks);
  const exams = useStore((s) => s.exams);
  const classes = useStore((s) => s.classes);
  const plan = useStore((s) => s.plan);
  const logs = useStore((s) => s.logs);
  const sem = useStore((s) => s.semester);
  const goal = useStore((s) => s.prefs.weeklyGoal);
  const [today] = useState(() => isoDay(new Date()));
  // 6 dias de estudo por semana (domingo é descanso), em múltiplos de 15 min
  const [daily, setDaily] = useState(() => Math.max(30, Math.round(goal / 6 / 15) * 15));
  const [days, setDays] = useState(14);

  const upcoming = useMemo(() => plan.filter((p) => p.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start), [plan, today]);
  const groups = useMemo(() => {
    const m = new Map<string, typeof upcoming>();
    for (const p of upcoming) m.set(p.date, [...(m.get(p.date) ?? []), p]);
    return [...m];
  }, [upcoming]);
  const subject = (id: string) => subjects.find((s) => s.id === id);
  const weekDone = weekMinutes(logs, new Date()).reduce((a, b) => a + b, 0);

  function generate() {
    const items = planStudy({ subjects, tasks, exams, classes }, new Date(), { days, dailyMinutes: daily, until: sem.end });
    replacePlan(today, items);
  }

  const total = upcoming.filter((p) => !p.done).reduce((a, p) => a + (p.end - p.start) * 60, 0);

  return (
    <div className="stack">
      <section className="panel">
        <h3>Plano automático de estudos</h3>
        <p className="sub">
          O plano usa suas janelas livres (fora das aulas da grade) e dá mais tempo para as disciplinas com prova ou trabalho mais perto, mais peso e mais tarefas abertas. Domingo fica livre.
        </p>
        <div className="mini-form">
          <label className="check">estudar por dia
            <select className="mini-select" value={daily} onChange={(e) => setDaily(Number(e.target.value))}>
              {[30, 60, 90, 120, 150, 180, 240].concat(daily % 30 ? [daily] : []).sort((a, b) => a - b).map((m) => <option key={m} value={m}>{fmtMin(m)}</option>)}
            </select>
          </label>
          <label className="check">próximos
            <select className="mini-select" value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[7, 14, 21, 28].map((d) => <option key={d} value={d}>{d} dias</option>)}
            </select>
          </label>
          <button className="btn" onClick={generate}>{upcoming.length ? "Gerar de novo" : "Gerar plano"}</button>
        </div>
        {classes.length === 0 && <p className="sub">Dica: cadastre suas aulas na aba Grade horária para o plano evitar os horários de aula.</p>}
        <p className="sub">Esta semana: {fmtMin(weekDone)} estudados de {fmtMin(goal)} · plano restante: {fmtMin(Math.round(total))}. Gerar de novo mantém o que você já marcou como feito.</p>
      </section>

      {groups.length === 0 && <p className="sub">Nenhuma sessão planejada. Clique em "Gerar plano".</p>}
      {groups.map(([date, items]) => (
        <section key={date} className="panel">
          <h3>{date === today ? "Hoje" : new Date(`${date}T00:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "short" })}</h3>
          {items.map((p) => (
            <div key={p.id} className={`row ev c-${subject(p.subjectId)?.color ?? "lilac"}` + (p.done ? " done" : "")}>
              <span className="ev-icon">⏱</span>
              <span className="ev-text">
                <b>{subject(p.subjectId)?.name}</b>
                <span className="sub">{fmtHour(p.start)}–{fmtHour(p.end)} · {p.reason}</span>
              </span>
              <button className="ghost" onClick={() => togglePlanDone(p.id, today)}>{p.done ? "Desfazer" : "✓ Feito"}</button>
              <button className="x-inline" aria-label="Remover sessão" onClick={() => removePlanItem(p.id)}>×</button>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
