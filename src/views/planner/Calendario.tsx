import { useMemo, useState } from "react";
import { isoDay } from "../../insights";
import { eventsOn, monthCells, type CalEvent } from "../../planner";
import { togglePlanDone, useStore } from "../../store";

const WEEK = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const ICON: Record<CalEvent["type"], string> = { prova: "🎯", trabalho: "📄", tarefa: "•", sessao: "⏱", aula: "🎓", estudo: "📚" };
const LABEL: Record<CalEvent["type"], string> = { prova: "Prova", trabalho: "Trabalho", tarefa: "Prazo", sessao: "Estudo planejado", aula: "Aula", estudo: "Bloco de estudo" };

export default function Calendario() {
  const subjects = useStore((s) => s.subjects);
  const tasks = useStore((s) => s.tasks);
  const exams = useStore((s) => s.exams);
  const classes = useStore((s) => s.classes);
  const plan = useStore((s) => s.plan);
  const [today] = useState(() => isoDay(new Date()));
  const [cur, setCur] = useState(() => ({ y: new Date().getFullYear(), m: new Date().getMonth() }));
  const [sel, setSel] = useState(today);

  const data = useMemo(() => ({ subjects, tasks, exams, classes, plan }), [subjects, tasks, exams, classes, plan]);
  const cells = useMemo(() => monthCells(cur.y, cur.m), [cur]);
  const byDay = useMemo(() => new Map(cells.map((c) => [c.iso, eventsOn(c.iso, data)])), [cells, data]);
  const color = (id: string | null) => subjects.find((s) => s.id === id)?.color ?? "lilac";
  const move = (n: number) => setCur(({ y, m }) => ({ y: y + Math.floor((m + n) / 12), m: (m + n + 12) % 12 }));
  const title = new Date(cur.y, cur.m, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const events = byDay.get(sel) ?? eventsOn(sel, data);

  return (
    <div className="cal-wrap">
      <section className="panel cal">
        <div className="panel-h">
          <h3 className="cal-title">{title}</h3>
          <div className="cal-nav">
            <button className="ghost" aria-label="Mês anterior" onClick={() => move(-1)}>‹</button>
            <button className="ghost" onClick={() => (setCur({ y: new Date().getFullYear(), m: new Date().getMonth() }), setSel(today))}>Hoje</button>
            <button className="ghost" aria-label="Próximo mês" onClick={() => move(1)}>›</button>
          </div>
        </div>
        <div className="cal-grid">
          {WEEK.map((w) => <b key={w} className="cal-wd">{w}</b>)}
          {cells.map((c) => {
            const all = byDay.get(c.iso) ?? [];
            const marks = all.filter((e) => e.type !== "aula" && e.type !== "estudo");
            return (
              <button key={c.iso} className={"cal-day" + (c.inMonth ? "" : " out") + (c.iso === today ? " today" : "") + (c.iso === sel ? " sel" : "")} onClick={() => setSel(c.iso)} aria-label={`${c.iso}, ${marks.length} eventos`}>
                <span className="cal-num">{c.day}</span>
                {marks.slice(0, 3).map((e, i) => (
                  <span key={i} className={`cal-chip c-${color(e.subjectId)}` + (e.done ? " done" : "")}>{ICON[e.type]} <i>{e.label}</i></span>
                ))}
                {marks.length > 3 && <span className="cal-more">+{marks.length - 3}</span>}
              </button>
            );
          })}
        </div>
      </section>

      <section className="panel cal-side">
        <h3>{new Date(`${sel}T00:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</h3>
        {events.length === 0 && <p className="sub">Nada marcado neste dia.</p>}
        {events.map((e, i) => (
          <div key={i} className={`row ev c-${color(e.subjectId)}` + (e.done ? " done" : "")}>
            <span className="ev-icon">{ICON[e.type]}</span>
            <span className="ev-text">
              <b>{e.label}</b>
              <span className="sub">{LABEL[e.type]}{e.time ? ` · ${e.time}` : ""}</span>
            </span>
            {e.planId && <button className="ghost" onClick={() => togglePlanDone(e.planId!, today)}>{e.done ? "Desfazer" : "✓ Feito"}</button>}
          </div>
        ))}
      </section>
    </div>
  );
}
