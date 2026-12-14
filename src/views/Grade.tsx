import { useState } from "react";
import { addClass, findConflict, removeClass, useStore } from "../store";
import type { ClassBlock } from "../types";

const DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const H0 = 7;
const H1 = 22;
const RH = 48; // altura de 1 hora, em px

export const fmtHour = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}`;
const HOURS = Array.from({ length: (H1 - H0) * 2 + 1 }, (_, i) => H0 + i / 2);

export default function Grade() {
  const classes = useStore((s) => s.classes);
  const subjects = useStore((s) => s.subjects);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ subjectId: "", title: "", kind: "aula" as ClassBlock["kind"], day: 0, start: 8, end: 10, room: "" });
  const [error, setError] = useState("");

  const colorOf = (c: ClassBlock) => (c.kind === "estudo" ? "butter" : (subjects.find((s) => s.id === c.subjectId)?.color ?? "lilac"));

  function submit() {
    const subject = subjects.find((s) => s.id === f.subjectId);
    const title = f.title.trim() || subject?.name || (f.kind === "estudo" ? "Bloco de estudo" : "");
    if (!title) return setError("Dê um nome ou escolha uma matéria.");
    if (f.end <= f.start) return setError("O fim precisa ser depois do início.");
    const clash = findConflict(classes, f);
    if (clash) return setError(`Conflita com "${clash.title}" (${fmtHour(clash.start)}–${fmtHour(clash.end)}).`);
    addClass({ subjectId: subject?.id ?? null, title, kind: f.kind, day: f.day, start: f.start, end: f.end, room: f.room });
    setError("");
    setOpen(false);
  }

  const hourOptions = (from: number) => HOURS.filter((h) => h >= from).map((h) => <option key={h} value={h}>{fmtHour(h)}</option>);
  const total = classes.reduce((a, c) => a + (c.end - c.start), 0);

  return (
    <div className="stack">
      <header className="mhead">
        <div>
          <h1>Grade horária</h1>
          <p className="sub">{total}h por semana · clique em + para marcar aulas e blocos de estudo</p>
        </div>
        <button className="btn" onClick={() => setOpen(!open)}>
          {open ? "Fechar" : "+ Adicionar"}
        </button>
      </header>

      {open && (
        <form
          className="panel form"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label>
            Matéria
            <select value={f.subjectId} onChange={(e) => setF({ ...f, subjectId: e.target.value })}>
              <option value="">— nenhuma —</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </label>
          <label>
            Nome (opcional)
            <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Bloco de estudo" />
          </label>
          <label>
            Tipo
            <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ClassBlock["kind"] })}>
              <option value="aula">Aula</option>
              <option value="estudo">Bloco de estudo</option>
            </select>
          </label>
          <label>
            Dia
            <select value={f.day} onChange={(e) => setF({ ...f, day: Number(e.target.value) })}>
              {DAYS.map((d, i) => (
                <option key={d} value={i}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            Início
            <select value={f.start} onChange={(e) => setF({ ...f, start: Number(e.target.value) })}>{hourOptions(H0).slice(0, -1)}</select>
          </label>
          <label>
            Fim
            <select value={f.end} onChange={(e) => setF({ ...f, end: Number(e.target.value) })}>{hourOptions(H0 + 0.5)}</select>
          </label>
          <label>
            Sala / observação
            <input value={f.room} onChange={(e) => setF({ ...f, room: e.target.value })} />
          </label>
          <div className="form-actions">
            {error && <span className="error">{error}</span>}
            <button className="btn" type="submit">Salvar</button>
          </div>
        </form>
      )}

      <div className="timetable">
        <div className="tt-head">
          <span />
          {DAYS.map((d) => (
            <b key={d}>{d}</b>
          ))}
        </div>
        <div className="tt-body">
          <div className="tt-hours">
            {Array.from({ length: H1 - H0 }, (_, i) => (
              <span key={i} style={{ height: RH }}>{fmtHour(H0 + i)}</span>
            ))}
          </div>
          {DAYS.map((_, day) => (
            <div key={day} className="tt-col" style={{ height: (H1 - H0) * RH }}>
              {classes
                .filter((c) => c.day === day)
                .map((c) => (
                  <div key={c.id} className={`block c-${colorOf(c)}`} style={{ top: (c.start - H0) * RH + 2, height: (c.end - c.start) * RH - 4 }}>
                    <button className="x" aria-label="Remover" onClick={() => removeClass(c.id)}>×</button>
                    <b>{c.title}</b>
                    <span>{fmtHour(c.start)}–{fmtHour(c.end)}</span>
                    {c.room && <span>{c.room}</span>}
                  </div>
                ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
