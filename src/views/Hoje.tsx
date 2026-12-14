import { useMemo } from "react";
import { useStore } from "../store";
import { STATUSES, type Nav } from "../types";
import { IconView } from "../ui";
import { fmtHour } from "./Grade";

export default function Hoje({ nav }: { nav: Nav }) {
  const tasks = useStore((s) => s.tasks);
  const classes = useStore((s) => s.classes);
  const pages = useStore((s) => s.pages);
  const subjects = useStore((s) => s.subjects);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const today = (new Date().getDay() + 6) % 7; // 0 = segunda
  const todayClasses = useMemo(() => classes.filter((c) => c.day === today).sort((a, b) => a.start - b.start), [classes, today]);
  const suggestion = tasks.find((t) => t.status === "doing") ?? tasks.find((t) => t.status === "todo");
  const recent = useMemo(() => [...pages].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4), [pages]);
  const subjectOf = (id: string | null) => subjects.find((s) => s.id === id);

  return (
    <div className="stack">
      <header>
        <h1>{greeting}!</h1>
        <p className="sub">{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</p>
      </header>

      <section className="hero c-lilac">
        <span className="pill-tag">✦ Sugestão pra agora</span>
        {suggestion ? (
          <>
            <h2>{suggestion.title}</h2>
            <p className="sub">{subjectOf(suggestion.subjectId)?.name} · {STATUSES.find((s) => s.id === suggestion.status)?.label}</p>
            <button className="btn" onClick={() => nav({ name: "materia", id: suggestion.subjectId, view: "quadro" })}>
              Abrir no quadro
            </button>
          </>
        ) : (
          <>
            <h2>Nada pendente</h2>
            <p className="sub">Crie um card no quadro de uma matéria para receber sugestões.</p>
          </>
        )}
      </section>

      <div className="grid3">
        <section className="panel c-sky">
          <h3>Hoje na grade</h3>
          {todayClasses.length === 0 && <p className="sub">Nenhuma aula hoje.</p>}
          {todayClasses.map((c) => (
            <div key={c.id} className="row">
              <b>{c.title}</b>
              <span className="sub">{fmtHour(c.start)}–{fmtHour(c.end)}</span>
            </div>
          ))}
        </section>

        <section className="panel c-mint">
          <h3>Quadro</h3>
          {STATUSES.map((s) => (
            <div key={s.id} className="row">
              <span>{s.label}</span>
              <b>{tasks.filter((t) => t.status === s.id).length}</b>
            </div>
          ))}
        </section>

        <section className="panel c-peach">
          <h3>Páginas recentes</h3>
          {recent.map((p) => (
            <button key={p.id} className="row link" onClick={() => nav({ name: "pagina", id: p.id })}>
              <IconView icon={p.icon} size={18} /> <b>{p.title}</b>
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}
