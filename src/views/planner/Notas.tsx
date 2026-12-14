import { useState } from "react";
import { isoDay } from "../../insights";
import { gradeStats, hasGrade, weightOf, type GradeStatus } from "../../planner";
import { addExam, removeExam, updateExam, useStore } from "../../store";
import { isKnowledge, type Exam } from "../../types";

const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const TONE: Record<GradeStatus, string> = { vazio: "sky", andamento: "butter", garantida: "mint", impossivel: "rose", aprovada: "mint", reprovada: "rose" };

export default function Notas() {
  const allSubjects = useStore((s) => s.subjects);
  const subjects = allSubjects.filter((s) => !isKnowledge(s)); // conhecimentos não têm prova nem média
  const exams = useStore((s) => s.exams);
  const pass = useStore((s) => s.semester.passGrade);
  const [f, setF] = useState({ subjectId: "", kind: "prova" as NonNullable<Exam["kind"]>, title: "", date: isoDay(new Date()), weight: 1 });
  const subjectId = f.subjectId || subjects[0]?.id || "";

  const message = (s: ReturnType<typeof gradeStats>) =>
    s.status === "vazio" ? "Cadastre as avaliações da disciplina."
    : s.status === "aprovada" ? "Aprovada com a média final."
    : s.status === "reprovada" ? "Média final abaixo do mínimo."
    : s.status === "garantida" ? "Aprovação garantida, mesmo tirando 0 nas restantes."
    : s.status === "impossivel" ? `Mesmo com 10 nas restantes, não chega a ${fmt(pass)}.`
    : `Precisa de média ${fmt(s.needed ?? 0)} nas avaliações restantes (peso ${fmt(s.remaining)}).`;

  return (
    <div className="stack">
      <form
        className="panel mini-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (subjectId && f.title.trim() && f.date) addExam(subjectId, f.title.trim(), f.date, { kind: f.kind, weight: f.weight > 0 ? f.weight : 1 });
          setF({ ...f, title: "" });
        }}
      >
        <select value={subjectId} onChange={(e) => setF({ ...f, subjectId: e.target.value })} aria-label="Disciplina">
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as typeof f.kind })} aria-label="Tipo">
          <option value="prova">Prova</option>
          <option value="trabalho">Trabalho</option>
        </select>
        <input value={f.title} placeholder="Título (ex.: P1, Trabalho final)" onChange={(e) => setF({ ...f, title: e.target.value })} aria-label="Título" />
        <input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} aria-label="Data" />
        <label className="check">peso <input type="number" min={0.5} step={0.5} value={f.weight} onChange={(e) => setF({ ...f, weight: Number(e.target.value) })} className="num" /></label>
        <button className="btn" type="submit" disabled={!f.title.trim()}>+ Avaliação</button>
      </form>

      <p className="sub">Cadastre todas as avaliações da disciplina com seus pesos: a conta de "quanto preciso tirar" usa a soma dos pesos como total. Média mínima do semestre: {fmt(pass)}.</p>

      <div className="dash">
        {subjects.map((s) => {
          const mine = exams.filter((e) => e.subjectId === s.id).sort((a, b) => a.date.localeCompare(b.date));
          const st = gradeStats(mine, pass);
          return (
            <section key={s.id} className={`panel c-${s.color}`}>
              <div className="panel-h">
                <h3>{s.name}</h3>
                <span className={`chip c-${TONE[st.status]}`}>{st.current === null ? "sem notas" : `média ${fmt(st.current)}`}</span>
              </div>
              <p className="sub">{message(st)}</p>
              {mine.map((e) => (
                <div key={e.id} className="grade-row">
                  <span title={e.kind === "trabalho" ? "Trabalho" : "Prova"}>{e.kind === "trabalho" ? "📄" : "🎯"}</span>
                  <span className="grade-title">
                    <b>{e.title}</b>
                    <span className="sub">{e.date.split("-").reverse().join("/")}</span>
                  </span>
                  <label className="check">peso
                    <input className="num" type="number" min={0.5} step={0.5} defaultValue={weightOf(e)} key={`w${e.id}${e.weight}`} onBlur={(ev) => updateExam(e.id, { weight: Number(ev.target.value) > 0 ? Number(ev.target.value) : 1 })} />
                  </label>
                  <input
                    className="num grade"
                    placeholder="nota"
                    inputMode="decimal"
                    aria-label={`Nota de ${e.title}`}
                    defaultValue={hasGrade(e) ? String(e.grade).replace(".", ",") : ""}
                    key={`g${e.id}${e.grade}`}
                    onBlur={(ev) => {
                      const raw = ev.target.value.trim().replace(",", ".");
                      const n = Number(raw);
                      updateExam(e.id, { grade: raw === "" || !Number.isFinite(n) ? null : Math.min(10, Math.max(0, n)) });
                    }}
                  />
                  <button className="x-inline" aria-label={`Remover ${e.title}`} onClick={() => removeExam(e.id)}>×</button>
                </div>
              ))}
              {mine.length === 0 && <p className="sub">Nenhuma avaliação ainda.</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
