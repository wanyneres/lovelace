import { useState } from "react";
import { semesterInfo } from "../planner";
import { setSemester, useStore } from "../store";
import type { PlanTab } from "../types";
import Grade from "./Grade";
import Calendario from "./planner/Calendario";
import Notas from "./planner/Notas";
import Plano from "./planner/Plano";

const TABS: [PlanTab, string][] = [
  ["calendario", "Calendário"],
  ["grade", "Grade horária"],
  ["notas", "Notas"],
  ["plano", "Plano de estudos"],
];

export default function Planejador({ initial = "calendario" }: { initial?: PlanTab }) {
  const sem = useStore((s) => s.semester);
  const [tab, setTab] = useState<PlanTab>(initial);
  const [edit, setEdit] = useState(false);
  const [now] = useState(() => new Date());
  const info = semesterInfo(sem, now);
  const pct = info.state === "antes" ? 0 : info.state === "fim" ? 100 : Math.round((info.week / info.total) * 100);

  return (
    <div className="stack">
      <header className="mhead">
        <div>
          <h1>Planejador</h1>
          <p className="sub">
            {sem.name} ·{" "}
            {info.state === "antes" ? "ainda não começou" : info.state === "fim" ? "terminou" : `semana ${info.week} de ${info.total} · faltam ${info.daysLeft} dias`}
          </p>
        </div>
        <button className="ghost" onClick={() => setEdit(!edit)}>{edit ? "Fechar" : "Editar semestre"}</button>
      </header>
      <div className="meter"><i style={{ width: `${pct}%` }} /></div>

      {edit && (
        <form className="panel mini-form" onSubmit={(e) => e.preventDefault()}>
          <input value={sem.name} onChange={(e) => setSemester({ name: e.target.value })} aria-label="Nome do semestre" />
          <label className="check">início <input type="date" value={sem.start} onChange={(e) => e.target.value && setSemester({ start: e.target.value })} /></label>
          <label className="check">fim <input type="date" value={sem.end} onChange={(e) => e.target.value && setSemester({ end: e.target.value })} /></label>
          <label className="check">média mínima <input className="num" type="number" min={0} max={10} step={0.5} value={sem.passGrade} onChange={(e) => setSemester({ passGrade: Math.min(10, Math.max(0, Number(e.target.value))) })} /></label>
        </form>
      )}

      <div className="seg tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === "calendario" && <Calendario />}
      {tab === "grade" && <Grade />}
      {tab === "notas" && <Notas />}
      {tab === "plano" && <Plano />}
    </div>
  );
}
