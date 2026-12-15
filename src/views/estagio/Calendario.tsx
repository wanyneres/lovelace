import { useMemo, useState } from "react";
import { byDay, fmtMin, kindOf } from "../../estagio";
import { isoDay } from "../../insights";
import { monthCells } from "../../planner";
import { openInternPage, useStore } from "../../store";
import type { Nav } from "../../types";

const WEEK = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export default function Calendario({ nav }: { nav: Nav }) {
  const log = useStore((s) => s.internLog);
  const [today] = useState(() => isoDay(new Date()));
  const [cur, setCur] = useState(() => ({ y: new Date().getFullYear(), m: new Date().getMonth() }));
  const [sel, setSel] = useState(today);
  const cells = useMemo(() => monthCells(cur.y, cur.m), [cur]);
  const days = useMemo(() => byDay(log), [log]);
  const move = (n: number) => setCur(({ y, m }) => ({ y: y + Math.floor((m + n) / 12), m: (m + n + 12) % 12 }));
  const title = new Date(cur.y, cur.m, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const list = days.get(sel) ?? [];
  const minutes = list.reduce((a, e) => a + (e.minutes ?? 0), 0);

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
            const es = days.get(c.iso) ?? [];
            return (
              <button key={c.iso} className={"cal-day" + (c.inMonth ? "" : " out") + (c.iso === today ? " today" : "") + (c.iso === sel ? " sel" : "")} onClick={() => setSel(c.iso)} aria-label={`${c.iso}, ${es.length} registros`}>
                <span className="cal-num">{c.day}</span>
                {es.length > 0 && <span className="cal-chip c-lilac">{es.slice(0, 3).map((e) => kindOf(e.kind).icon).join("")}{es.length > 3 ? ` +${es.length - 3}` : ""}</span>}
              </button>
            );
          })}
        </div>
      </section>
      <section className="panel cal-side">
        <h3>{new Date(`${sel}T00:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</h3>
        {list.length === 0 ? <p className="sub">Nenhum registro neste dia.</p> : minutes > 0 && <p className="sub">⏱ {fmtMin(minutes)} registrados</p>}
        {list.map((e) => (
          <div key={e.id} className="row ev c-lilac">
            <span className="ev-icon">{kindOf(e.kind).icon}</span>
            <span className="ev-text"><b>{e.text}</b><span className="sub">{kindOf(e.kind).label}</span></span>
            <button className="ghost" onClick={() => { const id = openInternPage(e.id); if (id) nav({ name: "pagina", id }); }}>📝</button>
          </div>
        ))}
      </section>
    </div>
  );
}
