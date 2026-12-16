import { useMemo, useState, type ReactNode } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import RefreshButton from "./RefreshButton";
import SoundPanel from "./SoundPanel";
import { WIDGET_LABEL } from "../looks";
import { activeOf, addExam, addLog, removeExam, patchWidget, setPrefs, setWidgets, togglePlanDone, useStore } from "../store";
import { daysUntil, fmtHour, fmtMin, freeGap, isoDay, progress, recommendations, streak, weekMinutes, weekdayIndex, type Reco, type RecoKind } from "../insights";
import type { ColorKey, Nav, WidgetCfg, WidgetId } from "../types";

const KIND: Record<RecoKind, { icon: string; color: ColorKey }> = {
  prova: { icon: "🎯", color: "rose" },
  atraso: { icon: "⏰", color: "peach" },
  hoje: { icon: "📌", color: "butter" },
  parado: { icon: "💤", color: "sky" },
  janela: { icon: "🪟", color: "mint" },
  meta: { icon: "📈", color: "lilac" },
};
const DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export default function Hoje({ nav }: { nav: Nav }) {
  const subjects = useStore((s) => s.subjects);
  const tasks = useStore((s) => s.tasks);
  const exams = useStore((s) => s.exams);
  const logs = useStore((s) => s.logs);
  const classes = useStore((s) => s.classes);
  const prefs = useStore((s) => s.prefs);
  const plan = useStore((s) => s.plan);
  const [now] = useState(() => new Date());
  const widgets = useStore((s) => activeOf(s).widgets);
  const [editing, setEditing] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const [form, setForm] = useState<null | "log" | "exam">(null);
  const [logSubject, setLogSubject] = useState("");

  const recos = useMemo(() => recommendations({ subjects, tasks, exams, logs, classes }, now, prefs.weeklyGoal), [subjects, tasks, exams, logs, classes, now, prefs.weeklyGoal]);
  const week = useMemo(() => weekMinutes(logs, now), [logs, now]);
  const weekTotal = week.reduce((a, b) => a + b, 0);
  const days = streak(logs, now);
  const today = isoDay(now);
  const subject = (id?: string | null) => subjects.find((s) => s.id === id);

  const upcoming = useMemo(() => exams.filter((e) => daysUntil(e.date, now) >= 0).sort((a, b) => a.date.localeCompare(b.date)), [exams, now]);
  const todayClasses = useMemo(() => classes.filter((c) => c.day === weekdayIndex(now)).sort((a, b) => a.start - b.start), [classes, now]);
  const gap = freeGap(classes, now);
  const sessions = useMemo(() => plan.filter((p) => p.date === isoDay(now)).sort((a, b) => a.start - b.start), [plan, now]);
  const dueTasks = tasks.filter((t) => t.status !== "done" && t.due && t.due <= today).sort((a, b) => a.due!.localeCompare(b.due!));

  const nickname = useStore((s) => s.profile.nickname.trim());
  const greeting = now.getHours() < 12 ? "Bom dia" : now.getHours() < 18 ? "Boa tarde" : "Boa noite";
  const hero = recos[0];
  const rest = recos.slice(1);

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const from = widgets.findIndex((w) => w.id === e.active.id);
    const to = widgets.findIndex((w) => w.id === e.over!.id);
    if (from >= 0 && to >= 0) setWidgets(arrayMove(widgets, from, to));
  }

  function act(r: Reco) {
    if (r.go === "grade") return nav({ name: "grade" });
    if (r.go === "estudo") {
      setLogSubject(r.subjectId ?? "");
      return setForm("log");
    }
    if (r.subjectId) nav({ name: "materia", id: r.subjectId, view: "quadro" });
  }

  const maxBar = Math.max(prefs.weeklyGoal / 5, ...week, 1);
  const goalPct = prefs.weeklyGoal ? Math.min(100, Math.round((weekTotal / prefs.weeklyGoal) * 100)) : 0;

  const content: Record<WidgetId, ReactNode> = {
    foco: hero ? (
          <section className={`hero c-${KIND[hero.kind].color}`}>
            <span className="pill-tag">{KIND[hero.kind].icon} Foco agora</span>
            <h2>{hero.title}</h2>
            <p className="sub">{hero.detail}</p>
            <button className="btn" onClick={() => act(hero)}>{hero.go === "estudo" ? "Registrar estudo" : hero.go === "grade" ? "Abrir grade" : "Abrir no quadro"}</button>
          </section>
        ) : (
          <section className="hero c-mint">
            <span className="pill-tag">✓ Tudo em dia</span>
            <h2>Nada urgente por aqui</h2>
            <p className="sub">Cadastre provas e prazos para receber recomendações.</p>
          </section>
        ),
    recos: rest.length > 0 ? (
            <section className="panel">
              <h3>Recomendações</h3>
              {rest.map((r) => (
                <button key={r.id} className={`reco c-${KIND[r.kind].color}`} onClick={() => act(r)}>
                  <span className="reco-icon">{KIND[r.kind].icon}</span>
                  <span className="reco-text">
                    <b>{r.title}</b>
                    <span className="sub">{r.detail}</span>
                  </span>
                </button>
              ))}
            </section>
    ) : null,
    provas: (
        <section className="panel">
          <div className="panel-h">
            <h3>Próximas provas</h3>
            <button className="ghost" onClick={() => setForm(form === "exam" ? null : "exam")}>+ Nova</button>
          </div>
          {form === "exam" && <ExamForm onDone={() => setForm(null)} />}
          {upcoming.length === 0 && <p className="sub">Nenhuma prova cadastrada.</p>}
          {upcoming.map((e) => {
            const n = daysUntil(e.date, now);
            const p = progress(tasks, e.subjectId);
            const s = subject(e.subjectId);
            return (
              <div key={e.id} className="exam">
                <div className="exam-top">
                  <i className={`dot c-${s?.color ?? "lilac"}`} />
                  <b>{e.title}</b>
                  <span className="sub">{s?.name}</span>
                  <span className={`chip c-${n <= 3 ? "rose" : n <= 7 ? "peach" : "sky"}`}>{n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`}</span>
                  <button className="x-inline" aria-label="Remover prova" onClick={() => removeExam(e.id)}>×</button>
                </div>
                <div className="meter" title={`${p.done} de ${p.total} tarefas`}><i style={{ width: `${p.pct}%` }} /></div>
                <span className="sub">{p.total ? `${p.pct}% das tarefas concluídas` : "sem tarefas no quadro"}</span>
              </div>
            );
          })}
        </section>
    ),
    hoje: (
        <section className="panel">
          <h3>Hoje</h3>
          {todayClasses.length === 0 && <p className="sub">Nenhuma aula na grade hoje.</p>}
          {todayClasses.map((c) => (
            <div key={c.id} className="row">
              <b>{c.title}</b>
              <span className="sub">{fmtHour(c.start)}–{fmtHour(c.end)}</span>
            </div>
          ))}
          {sessions.map((p) => (
            <div key={p.id} className={`row c-${subject(p.subjectId)?.color ?? "lilac"}` + (p.done ? " done" : "")}>
              <b>⏱ {subject(p.subjectId)?.name}</b>
              <span className="sub">{fmtHour(p.start)}–{fmtHour(p.end)}</span>
              <button className="ghost" onClick={() => togglePlanDone(p.id, isoDay(now))}>{p.done ? "Desfazer" : "✓"}</button>
            </div>
          ))}
          {sessions.length === 0 && (
            <button className="ghost" onClick={() => nav({ name: "planejador", tab: "plano" })}>Gerar plano de estudos</button>
          )}
          {gap && (
            <div className="row gap">
              <b>Janela livre</b>
              <span className="sub">{fmtHour(gap.from)}–{fmtHour(gap.to)}</span>
            </div>
          )}
          {dueTasks.map((t) => (
            <button key={t.id} className="row" onClick={() => nav({ name: "materia", id: t.subjectId, view: "quadro" })}>
              <b>{t.title}</b>
              <span className={`chip ${t.due! < today ? "c-rose" : "c-butter"}`}>{t.due! < today ? "atrasada" : "vence hoje"}</span>
            </button>
          ))}
        </section>
    ),
    semana: (
        <section className="panel">
          <div className="panel-h">
            <h3>Progresso da semana</h3>
            <select className="mini-select" value={prefs.weeklyGoal / 60} onChange={(e) => setPrefs({ weeklyGoal: Number(e.target.value) * 60 })} aria-label="Meta semanal">
              {[3, 5, 8, 10, 15, 20].map((h) => <option key={h} value={h}>meta {h}h</option>)}
            </select>
          </div>
          <div className="bars">
            {week.map((m, i) => (
              <div key={i} className={"bar-col" + (i === weekdayIndex(now) ? " today" : "")}>
                <span className="sub">{m ? fmtMin(m) : ""}</span>
                <i style={{ height: `${Math.max(4, (m / maxBar) * 90)}px` }} />
                <b>{DAYS[i]}</b>
              </div>
            ))}
          </div>
          <div className="meter"><i style={{ width: `${goalPct}%` }} /></div>
          <span className="sub">{fmtMin(weekTotal)} de {fmtMin(prefs.weeklyGoal)} ({goalPct}%)</span>
        </section>
    ),
    materias: (
        <section className="panel">
          <h3>Matérias</h3>
          {subjects.map((s) => {
            const p = progress(tasks, s.id);
            const next = upcoming.find((e) => e.subjectId === s.id);
            return (
              <button key={s.id} className={`subj c-${s.color}`} onClick={() => nav({ name: "materia", id: s.id, view: "quadro" })}>
                <div className="exam-top">
                  <i className="dot" />
                  <b>{s.name}</b>
                  <span className="sub">{p.open} abertas{next ? ` · prova em ${daysUntil(next.date, now)}d` : ""}</span>
                </div>
                <div className="meter"><i style={{ width: `${p.pct}%` }} /></div>
              </button>
            );
          })}
        </section>
    ),
    som: <SoundPanel />,
  };

  return (
    <div className="stack">
      <header className="mhead">
        <div>
          <h1>{greeting}{nickname && `, ${nickname}`}!</h1>
          <p className="sub">{now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        {days > 0 && <span className="chip c-butter">🔥 {days} {days === 1 ? "dia seguido" : "dias seguidos"}</span>}
        <RefreshButton />
        <button className="ghost" onClick={() => nav({ name: "ira" })}>🎓 IRA</button>
        <button className="ghost" onClick={() => nav({ name: "lacunas" })}>🧩 Lacunas</button>
        <button className="ghost" onClick={() => nav({ name: "constelacao" })}>✨ Constelação</button>
        <button className="ghost" onClick={() => nav({ name: "wrapped" })}>📊 Wrapped</button>
        <button className="ghost" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "✓ Concluir" : "✎ Personalizar"}</button>
        <button className="btn js-btn" onClick={() => nav({ name: "start" })}>⚡ Just Start</button>
        <button className="btn" onClick={() => setForm(form === "log" ? null : "log")}>+ Registrar estudo</button>
      </header>

      {form === "log" && <LogForm key={logSubject} defaultSubject={logSubject} onDone={() => setForm(null)} />}
      {editing && <p className="sub edit-hint">Arraste pelo ⠿ para reordenar, ↔ alterna largura total e Ocultar esconde o bloco. A ordem vale só para este espaço de trabalho.</p>}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={widgets.map((w) => w.id)} strategy={rectSortingStrategy}>
          <div className="dash">
            {widgets.map((w) => {
              const c = content[w.id];
              if (!editing && (w.hidden || !c)) return null;
              return (
                <Widget key={w.id} cfg={w} editing={editing} onChange={(p) => patchWidget(w.id, p)}>
                  {c ?? <section className="panel"><p className="sub">Sem conteúdo agora (aparece quando houver recomendações).</p></section>}
                </Widget>
              );
            })}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function Widget({ cfg, editing, onChange, children }: { cfg: WidgetCfg; editing: boolean; onChange: (p: Partial<WidgetCfg>) => void; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cfg.id, disabled: !editing });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : undefined }}
      className={"wd" + (cfg.wide ? " wide" : "") + (cfg.hidden ? " hidden" : "") + (editing ? " editing" : "") + (isDragging ? " dragging" : "")}
      data-widget={cfg.id}
    >
      {editing && (
        <div className="wd-bar">
          <button className="grip" aria-label={`Arrastar ${WIDGET_LABEL[cfg.id]}`} {...attributes} {...listeners}>⠿</button>
          <b>{WIDGET_LABEL[cfg.id]}</b>
          <button className="ghost" aria-pressed={!!cfg.wide} onClick={() => onChange({ wide: !cfg.wide })}>↔ Larga</button>
          <button className="ghost" onClick={() => onChange({ hidden: !cfg.hidden })}>{cfg.hidden ? "Mostrar" : "Ocultar"}</button>
        </div>
      )}
      {children}
    </div>
  );
}

function LogForm({ defaultSubject, onDone }: { defaultSubject: string; onDone: () => void }) {
  const subjects = useStore((s) => s.subjects);
  const [subjectId, setSubjectId] = useState(defaultSubject);
  const [minutes, setMinutes] = useState(25);
  const [date, setDate] = useState(isoDay(new Date()));
  return (
    <form
      className="panel form"
      onSubmit={(e) => {
        e.preventDefault();
        if (minutes > 0) addLog(subjectId || null, minutes, date);
        onDone();
      }}
    >
      <label>
        Matéria
        <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">— geral —</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <label>
        Minutos
        <input type="number" min={1} max={600} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
      </label>
      <label>
        Data
        <input type="date" value={date} max={isoDay(new Date())} onChange={(e) => setDate(e.target.value)} />
      </label>
      <div className="form-actions">
        {[15, 25, 45, 60].map((m) => <button key={m} type="button" className="ghost" onClick={() => setMinutes(m)}>{m} min</button>)}
        <button className="btn" type="submit">Salvar</button>
      </div>
    </form>
  );
}

function ExamForm({ onDone }: { onDone: () => void }) {
  const subjects = useStore((s) => s.subjects);
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [title, setTitle] = useState("Prova");
  const [date, setDate] = useState(isoDay(new Date()));
  return (
    <form
      className="mini-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (subjectId && title.trim() && date) addExam(subjectId, title.trim(), date);
        onDone();
      }}
    >
      <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} aria-label="Matéria">
        {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Título" />
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Data" />
      <button className="btn" type="submit">Adicionar</button>
    </form>
  );
}
