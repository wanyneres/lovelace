import { useEffect, useMemo, useRef, useState } from "react";
import { addLog, moveTask, useStore } from "../store";
import { isoDay } from "../insights";
import { pickTask, shrink, suggestSteps, type Step } from "../juststart";
import type { Nav, Task } from "../types";

type Phase = "pick" | "plan" | "run" | "done";
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const CHEERS = ["Você começou. Essa era a parte mais difícil.", "Já saiu do zero, e isso conta.", "Começar é o que mais pesa, e você fez isso."];

export default function JustStart({ taskId, nav }: { taskId?: string; nav: Nav }) {
  const tasks = useStore((s) => s.tasks);
  const subjects = useStore((s) => s.subjects);
  const exams = useStore((s) => s.exams);
  const [task, setTask] = useState<Task | null>(() => tasks.find((t) => t.id === taskId && t.status !== "done") ?? null);
  const [free, setFree] = useState("");
  const [phase, setPhase] = useState<Phase>(task ? "plan" : "pick");
  const [sel, setSel] = useState(0);
  const [own, setOwn] = useState("");
  const [ownMin, setOwnMin] = useState<2 | 3 | 5>(2);
  const [step, setStep] = useState<Step | null>(null);

  const [left, setLeft] = useState(0);
  const [paused, setPaused] = useState(false);
  const [logged, setLogged] = useState(0);
  const planned = useRef(0); // duração total desta rodada, em segundos
  const endAt = useRef(0);
  const pausedLeft = useRef(0);
  const cheer = useRef(CHEERS[Math.floor(Math.random() * CHEERS.length)]);

  const open = useMemo(() => tasks.filter((t) => t.status !== "done"), [tasks]);
  const suggested = useMemo(() => pickTask(tasks, exams, isoDay(new Date())), [tasks, exams]);
  const title = task?.title ?? free.trim();
  const options = useMemo(() => suggestSteps(title, task?.tag), [title, task?.tag]);
  const subjectName = (id?: string) => subjects.find((s) => s.id === id);

  function choose(t: Task | null) {
    setTask(t);
    setSel(0);
    setOwn("");
    setPhase("plan");
  }

  function startRun(s: Step) {
    setStep(s);
    planned.current = s.minutes * 60;
    endAt.current = Date.now() + planned.current * 1000;
    setLeft(planned.current);
    setPaused(false);
    setPhase("run");
    // Começar já conta: o card sai de "A fazer"/"Revisar" para "Estudando".
    if (task && task.status !== "doing") moveTask(task.id, "doing", null);
  }

  /** Encerra a rodada e registra o tempo realmente trabalhado (menos de 20 s não conta). */
  function finishRun() {
    const elapsed = planned.current - Math.max(0, paused ? pausedLeft.current : Math.ceil((endAt.current - Date.now()) / 1000));
    const mins = elapsed >= 20 ? Math.max(1, Math.round(elapsed / 60)) : 0;
    if (mins) addLog(task?.subjectId ?? null, mins, isoDay(new Date()));
    planned.current = 0; // evita registrar duas vezes se o timer disparar de novo
    setLogged(mins);
    setPhase("done");
  }
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;

  useEffect(() => {
    if (phase !== "run" || paused) return undefined;
    const id = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000));
      setLeft(s);
      document.title = `${mmss(s)} · Just Start`;
      if (s === 0) finishRef.current();
    }, 250);
    return () => {
      window.clearInterval(id);
      document.title = "Lovelace";
    };
  }, [phase, paused]);

  function togglePause() {
    if (paused) {
      endAt.current = Date.now() + pausedLeft.current * 1000;
      setPaused(false);
    } else {
      pausedLeft.current = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000));
      setLeft(pausedLeft.current);
      setPaused(true);
    }
  }

  const leave = () => {
    if (phase === "run") finishRun();
    nav({ name: "hoje" });
  };

  const back = (
    <button className="ghost" onClick={leave}>← Sair</button>
  );

  if (phase === "pick")
    return (
      <div className="stack js">
        <header className="mhead">
          <div>
            <h1>⚡ Just Start</h1>
            <p className="sub">Sem pensar no tamanho da tarefa: escolha uma e eu mostro só o primeiro passo, de 2 a 5 minutos.</p>
          </div>
          {back}
        </header>
        {suggested && (
          <section className="panel js-suggested">
            <span className="pill-tag">✦ Sugerida</span>
            <h2>{suggested.title}</h2>
            <span className="sub">{subjectName(suggested.subjectId)?.name}{suggested.due ? ` · prazo ${suggested.due.split("-").reverse().slice(0, 2).join("/")}` : ""}</span>
            <button className="btn" onClick={() => choose(suggested)}>Começar esta</button>
          </section>
        )}
        <section className="panel">
          <h3>Outras tarefas</h3>
          {open.filter((t) => t.id !== suggested?.id).slice(0, 10).map((t) => (
            <button key={t.id} className="row" onClick={() => choose(t)}>
              <b>{t.title}</b>
              <span className="sub"><i className={`dot c-${subjectName(t.subjectId)?.color ?? "lilac"}`} /> {subjectName(t.subjectId)?.name}</span>
            </button>
          ))}
          {open.length === 0 && <p className="sub">Nenhuma tarefa aberta. Escreva abaixo o que está te travando.</p>}
        </section>
        <form className="panel mini-form" onSubmit={(e) => (e.preventDefault(), free.trim() && choose(null))}>
          <input value={free} onChange={(e) => setFree(e.target.value)} placeholder="Ou escreva o que está te travando…" aria-label="Tarefa avulsa" />
          <button className="btn" type="submit" disabled={!free.trim()}>Continuar</button>
        </form>
      </div>
    );

  if (phase === "plan") {
    const active: Step = own.trim() ? { text: own.trim(), minutes: ownMin } : options[Math.min(sel, options.length - 1)];
    return (
      <div className="stack js">
        <header className="mhead">
          <div>
            <h1>{title}</h1>
            <p className="sub">Não precisa fazer tudo. Escolha só o primeiro passo, bem pequeno.</p>
          </div>
          {back}
        </header>
        <section className="panel">
          {options.map((o, i) => (
            <button key={o.text} className={"js-step" + (!own.trim() && i === sel ? " on" : "")} onClick={() => (setSel(i), setOwn(""))}>
              <span className="js-min">{o.minutes} min</span>
              <span>{o.text}</span>
            </button>
          ))}
          <div className="mini-form">
            <input value={own} onChange={(e) => setOwn(e.target.value)} placeholder="Ou escreva o seu primeiro passo…" aria-label="Seu primeiro passo" />
            {own.trim() && ([2, 3, 5] as const).map((m) => (
              <button key={m} className={"ghost" + (ownMin === m ? " on" : "")} onClick={() => setOwnMin(m)}>{m} min</button>
            ))}
          </div>
        </section>
        <div className="js-actions">
          <button className="btn big" onClick={() => startRun(active)}>⚡ Começar ({active.minutes} min)</button>
          <button className="ghost" onClick={() => setPhase("pick")}>Trocar tarefa</button>
        </div>
      </div>
    );
  }

  if (phase === "run" && step) {
    const pct = planned.current ? 1 - left / planned.current : 0;
    const C = 2 * Math.PI * 96;
    return (
      <div className="stack js js-run">
        <p className="sub">{title}</p>
        <h2 className="js-now">{step.text}</h2>
        <div className="js-ring" aria-label={`Faltam ${mmss(left)}`}>
          <svg width="220" height="220" viewBox="0 0 220 220">
            <circle cx="110" cy="110" r="96" className="track" />
            <circle cx="110" cy="110" r="96" className="prog" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} transform="rotate(-90 110 110)" />
          </svg>
          <b>{mmss(left)}</b>
        </div>
        <p className="sub">{paused ? "Pausado." : "Só este passo. Quando acabar, você decide se continua."}</p>
        <div className="js-actions">
          <button className="btn" onClick={finishRun}>Terminei</button>
          <button className="ghost" onClick={togglePause}>{paused ? "Continuar" : "Pausar"}</button>
          <button className="ghost" onClick={() => startRun(shrink(step))}>Travei, deixa menor</button>
          {back}
        </div>
      </div>
    );
  }

  return (
    <div className="stack js js-run">
      <h1>{logged ? "Feito! 🎉" : "Tudo bem."}</h1>
      <p className="sub">{logged ? `${cheer.current} ${logged} min registrado${logged === 1 ? "" : "s"} no seu estudo.` : "Menos de 20 segundos não entra no registro, mas tentar já ajuda. Dá para recomeçar quando quiser."}</p>
      <div className="js-actions">
        <button className="btn" onClick={() => startRun({ text: step?.text ?? "Continue de onde parou", minutes: 5 })}>+5 min</button>
        <button className="ghost" onClick={() => setPhase("plan")}>Outro passo</button>
        {task && <button className="ghost" onClick={() => (moveTask(task.id, "done", null), nav({ name: "hoje" }))}>Marcar tarefa como concluída</button>}
        <button className="ghost" onClick={() => nav({ name: "hoje" })}>Por hoje chega</button>
      </div>
    </div>
  );
}
