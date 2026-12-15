import { useMemo, useState } from "react";
import { fmtMin, isoDay } from "../insights";
import { addExercises, removeExercise, useStore } from "../store";
import { INTERN_SUBJECT, type ColorKey } from "../types";
import { RANGES, wrapped, type Bucket, type Range } from "../wrapped";

const WEEKDAYS = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];
const short = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
const pct = (r: number | null) => (r === null ? "–" : `${Math.round(r * 100)}%`);
const hours = (m: number) => (m % 60 === 0 ? `${m / 60}h` : `${(m / 60).toFixed(1).replace(".", ",")}h`);

/** Passo "redondo" do eixo (em minutos) para ter ~4 linhas de grade. */
function niceStep(max: number) {
  const steps = [15, 30, 60, 120, 180, 240, 360, 600, 1200, 2400, 6000];
  return steps.find((s) => max / s <= 4) ?? 6000;
}

function Bars({ buckets, weekly }: { buckets: Bucket[]; weekly: boolean }) {
  const W = 640, H = 220, L = 38, B = 28, T = 10;
  const max = Math.max(...buckets.map((b) => b.min), 1);
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const bw = (W - L) / buckets.length;
  const every = Math.max(1, Math.ceil(buckets.length / 8)); // no máximo ~8 rótulos no eixo X
  const best = Math.max(...buckets.map((b) => b.min));
  const y = (m: number) => T + (H - T - B) * (1 - m / top);
  const label = (b: Bucket) => (weekly ? `${short(b.start)} – ${short(b.end)}` : short(b.start));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`Tempo estudado por ${weekly ? "semana" : "dia"}`}>
      {Array.from({ length: top / step + 1 }, (_, i) => i * step).map((m) => (
        <g key={m}>
          <line x1={L} x2={W} y1={y(m)} y2={y(m)} stroke="var(--line)" strokeWidth={1} />
          <text x={L - 6} y={y(m) + 4} textAnchor="end" className="tick">{m === 0 ? "0" : hours(m)}</text>
        </g>
      ))}
      {buckets.map((b, i) => {
        const h = (H - T - B) * (b.min / top);
        const x = L + i * bw + bw * 0.15;
        return (
          <g key={b.start}>
            <rect x={x} y={y(b.min)} width={bw * 0.7} height={Math.max(h, b.min ? 2 : 0)} rx={Math.min(6, bw * 0.3)} fill={b.min === best && best > 0 ? "var(--peachD)" : "var(--lilacD)"} opacity={b.min ? 1 : 0}>
              <title>{`${label(b)}: ${fmtMin(b.min)}`}</title>
            </rect>
            {i % every === 0 && <text x={x + bw * 0.35} y={H - 8} textAnchor="middle" className="tick">{weekly ? short(b.start) : buckets.length <= 7 ? short(b.start) : b.start.slice(8)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

function Donut({ parts, total }: { parts: { color: string; pct: number; label: string }[]; total: string }) {
  let acc = 0;
  return (
    <svg viewBox="0 0 42 42" className="donut" role="img" aria-label="Distribuição do tempo por disciplina">
      <circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--line)" strokeWidth="6" />
      {parts.map((p, i) => {
        const el = (
          <circle key={i} cx="21" cy="21" r="15.9155" fill="none" stroke={p.color} strokeWidth="6" strokeDasharray={`${Math.max(p.pct - 0.6, 0.1)} ${100 - Math.max(p.pct - 0.6, 0.1)}`} strokeDashoffset={25 - acc} >
            <title>{`${p.label}: ${p.pct}%`}</title>
          </circle>
        );
        acc += p.pct;
        return el;
      })}
      <text x="21" y="22.5" textAnchor="middle" className="donut-n">{total}</text>
    </svg>
  );
}

export default function Wrapped() {
  const logs = useStore((s) => s.logs);
  const exercises = useStore((s) => s.exercises);
  const allPages = useStore((s) => s.pages);
  const pages = useMemo(() => allPages.filter((p) => p.subjectId !== INTERN_SUBJECT), [allPages]);
  const subjects = useStore((s) => s.subjects);
  const semester = useStore((s) => s.semester);
  const [range, setRange] = useState<Range>("30d");
  const [form, setForm] = useState(false);
  const [now] = useState(() => new Date());
  const w = useMemo(() => wrapped({ logs, exercises, pages }, range, now, semester), [logs, exercises, pages, range, now, semester]);

  const name = (id: string | null) => subjects.find((s) => s.id === id)?.name ?? "Sem matéria";
  const color = (id: string | null) => {
    const c: ColorKey | undefined = subjects.find((s) => s.id === id)?.color;
    return c ? `var(--${c}D)` : "var(--mute)";
  };
  const recent = [...exercises].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const empty = w.totalMin === 0 && w.exercises.done === 0;

  return (
    <div className="stack wrapped">
      <header className="mhead">
        <div>
          <h1>Meu Wrapped</h1>
          <p className="sub">{short(w.from)} – {short(w.to)} · {w.days} {w.days === 1 ? "dia" : "dias"}</p>
        </div>
        <button className="btn" onClick={() => setForm(!form)}>+ Registrar exercícios</button>
      </header>

      <div className="seg" role="group" aria-label="Período">
        {RANGES.map(([r, label]) => <button key={r} className={range === r ? "on" : ""} aria-pressed={range === r} onClick={() => setRange(r)}>{label}</button>)}
      </div>

      {form && <ExerciseForm onDone={() => setForm(false)} />}

      <section className="hero c-lilac">
        <span className="pill-tag">{w.persona.emoji} Seu perfil no período</span>
        <h2>{w.persona.title}</h2>
        <p className="sub">{w.persona.text}</p>
      </section>

      {empty && <p className="sub">Nada registrado neste período ainda. Use “+ Registrar estudo” no Painel, o cronômetro do Just Start ou registre exercícios acima.</p>}

      <div className="stats">
        <div className="stat c-lilac">
          <span className="sub">Tempo de estudo</span>
          <b className="big">{fmtMin(w.totalMin)}</b>
          {w.deltaPct !== null && <span className="chip">{w.deltaPct >= 0 ? "▲" : "▼"} {Math.abs(w.deltaPct)}% vs. período anterior</span>}
          {w.deltaPct === null && w.prevMin === 0 && range !== "tudo" && <span className="sub">sem período anterior para comparar</span>}
        </div>
        <div className="stat c-mint">
          <span className="sub">Dias estudando</span>
          <b className="big">{w.activeDays}<small> de {w.days}</small></b>
          <span className="sub">maior sequência: {w.longestStreak} {w.longestStreak === 1 ? "dia" : "dias"}</span>
        </div>
        <div className="stat c-sky">
          <span className="sub">Exercícios resolvidos</span>
          <b className="big">{w.exercises.done}</b>
          <span className="sub">{w.exercises.correct} acertos</span>
        </div>
        <div className="stat c-peach">
          <span className="sub">Taxa de acerto</span>
          <b className="big">{pct(w.exercises.rate)}</b>
          <span className="sub">{w.exercises.rate === null ? "registre exercícios para ver" : w.exercises.best && w.exercises.weakest ? `melhor: ${name(w.exercises.best.subjectId)} (${pct(w.exercises.best.rate)})` : "—"}</span>
        </div>
        <div className="stat c-butter">
          <span className="sub">Conceitos aprendidos</span>
          <b className="big">{w.concepts}</b>
          <span className="sub">páginas com anotações no período</span>
        </div>
        <div className="stat c-rose">
          <span className="sub">Matéria favorita</span>
          <b className="big txt">{w.topSubject ? name(w.topSubject.subjectId) : "–"}</b>
          <span className="sub">{w.topSubject ? `${fmtMin(w.topSubject.min)} · ${w.topSubject.pct}% do tempo` : "sem registros"}</span>
        </div>
        <div className="stat c-lilac">
          <span className="sub">Melhor dia</span>
          <b className="big txt">{w.bestDay ? short(w.bestDay.date) : "–"}</b>
          <span className="sub">{w.bestDay ? fmtMin(w.bestDay.min) : "sem registros"}</span>
        </div>
        <div className="stat c-mint">
          <span className="sub">Dia da semana favorito</span>
          <b className="big txt">{w.bestWeekday === null ? "–" : WEEKDAYS[w.bestWeekday]}</b>
          <span className="sub">{w.bestWeekday === null ? "sem registros" : `${fmtMin(w.weekdayMin[w.bestWeekday])} no total`}</span>
        </div>
      </div>

      <section className="panel">
        <h3>Horas por {w.weekly ? "semana" : "dia"}</h3>
        <Bars buckets={w.buckets} weekly={w.weekly} />
        <p className="sub">A barra laranja é o {w.weekly ? "período" : "dia"} mais forte. Passe o mouse para ver o valor exato.</p>
      </section>

      <div className="dash">
        <section className="panel">
          <h3>Distribuição por disciplina</h3>
          {w.bySubject.length === 0 ? <p className="sub">Sem registros no período.</p> : (
            <div className="donut-row">
              <Donut total={fmtMin(w.totalMin)} parts={w.bySubject.map((s) => ({ color: color(s.subjectId), pct: s.pct, label: name(s.subjectId) }))} />
              <ul className="legend">
                {w.bySubject.map((s) => (
                  <li key={s.subjectId ?? "none"}><i style={{ background: color(s.subjectId) }} /> <b>{name(s.subjectId)}</b> <span className="sub">{fmtMin(s.min)} · {s.pct}%</span></li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="panel">
          <h3>Taxa de acerto por disciplina</h3>
          {w.exercises.bySubject.length === 0 ? <p className="sub">Registre exercícios para ver sua taxa de acerto.</p> : (
            <div className="hbars">
              {w.exercises.bySubject.map((s) => (
                <div key={s.subjectId ?? "none"} className="hbar">
                  <span><b>{name(s.subjectId)}</b> <span className="sub">{s.correct}/{s.done}</span></span>
                  <div className="meter" role="img" aria-label={`${pct(s.rate)} de acerto em ${name(s.subjectId)}`}><i style={{ width: `${Math.round(s.rate * 100)}%`, background: color(s.subjectId) }} /></div>
                  <b>{pct(s.rate)}</b>
                </div>
              ))}
              <p className="sub">Com menos de 5 exercícios, a taxa oscila muito: leia com cuidado.</p>
            </div>
          )}
        </section>
      </div>

      {recent.length > 0 && (
        <section className="panel">
          <h3>Últimos exercícios registrados</h3>
          {recent.map((e) => (
            <div key={e.id} className="row">
              <b>{name(e.subjectId)}</b>
              <span className="sub">{short(e.date)} · {e.correct}/{e.done} ({pct(e.correct / e.done)})</span>
              <button className="x-inline" aria-label="Remover registro" onClick={() => removeExercise(e.id)}>×</button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function ExerciseForm({ onDone }: { onDone: () => void }) {
  const subjects = useStore((s) => s.subjects);
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [done, setDone] = useState(10);
  const [correct, setCorrect] = useState(8);
  const [date, setDate] = useState(isoDay(new Date()));
  const bad = correct > done;
  return (
    <form className="panel form" onSubmit={(e) => { e.preventDefault(); if (!bad && done > 0 && date) { addExercises(subjectId || null, date, done, correct); onDone(); } }}>
      <label>Matéria
        <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">— geral —</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <label>Resolvidos<input type="number" min={1} max={500} value={done} onChange={(e) => setDone(Number(e.target.value))} /></label>
      <label>Acertos<input type="number" min={0} max={500} value={correct} onChange={(e) => setCorrect(Number(e.target.value))} /></label>
      <label>Data<input type="date" value={date} max={isoDay(new Date())} onChange={(e) => setDate(e.target.value)} /></label>
      {bad && <p className="sub" role="alert">Acertos não podem passar dos exercícios resolvidos.</p>}
      <div className="form-actions"><button className="btn" type="submit" disabled={bad}>Salvar</button></div>
    </form>
  );
}
