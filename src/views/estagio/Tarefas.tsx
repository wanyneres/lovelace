import { useState, type SyntheticEvent } from "react";
import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { fmtMin, statusOf } from "../../estagio";
import { isoDay } from "../../insights";
import { addInternEntry, openInternPage, removeInternEntry, updateInternEntry, useStore } from "../../store";
import type { InternEntry, InternStatus, Nav } from "../../types";
import { InlineAdd } from "../../ui";

const COLS: { id: InternStatus; label: string; color: string }[] = [
  { id: "aberta", label: "A fazer", color: "peach" },
  { id: "andamento", label: "Em andamento", color: "butter" },
  { id: "concluida", label: "Concluído", color: "mint" },
];
const stop = (e: SyntheticEvent) => e.stopPropagation();
const guard = { onMouseDown: stop, onTouchStart: stop, onPointerDown: stop };

function Card({ e, nav, lift }: { e: InternEntry; nav?: Nav; lift?: boolean }) {
  const project = useStore((s) => s.internProjects.find((p) => p.id === e.projectId)?.name);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: e.id, disabled: lift });
  const late = !!e.due && e.due < isoDay(new Date()) && statusOf(e) !== "concluida";
  return (
    <div ref={lift ? undefined : setNodeRef} className="kwrap" style={{ opacity: isDragging ? 0.35 : 1 }} {...(lift ? {} : { ...attributes, ...listeners })}>
      <article className={"kcard" + (lift ? " lift" : "")}>
        <h3>{e.text}</h3>
        <div className="kmeta">
          {project && <span className="tag c-lilac">📁 {project}</span>}
          {lift ? e.due && <span className="due">{e.due.split("-").reverse().slice(0, 2).join("/")}</span> : (
            <>
              <input type="date" className={"due" + (late ? " late" : "")} value={e.due ?? ""} title="Prazo" aria-label="Prazo" {...guard} onChange={(ev) => updateInternEntry(e.id, { due: ev.target.value || undefined })} />
              <input type="number" className="est-min" min={0} max={1440} value={e.minutes ?? ""} placeholder="min" title={e.minutes ? `Tempo investido: ${fmtMin(e.minutes)}` : "Tempo investido (minutos)"} aria-label="Tempo investido em minutos" {...guard} onChange={(ev) => updateInternEntry(e.id, { minutes: Number(ev.target.value) || undefined })} />
            </>
          )}
        </div>
      </article>
      {!lift && nav && (
        <>
          <button className="go" aria-label="Abrir página da tarefa" title="Anotações desta tarefa" {...guard} onClick={() => { const id = openInternPage(e.id); if (id) nav({ name: "pagina", id }); }}>📝</button>
          <button className="x" aria-label="Apagar tarefa" {...guard} onClick={() => removeInternEntry(e.id)}>×</button>
        </>
      )}
    </div>
  );
}

function Column({ col, items, nav }: { col: (typeof COLS)[number]; items: InternEntry[]; nav: Nav }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.id });
  return (
    <section className={"kcol" + (isOver ? " over" : "")}>
      <div className="kcol-h"><i className={`dot c-${col.color}`} />{col.label}<span className={`count c-${col.color}`}>{items.length}</span></div>
      <div ref={setNodeRef} className="kcol-body">{items.map((e) => <Card key={e.id} e={e} nav={nav} />)}</div>
      <InlineAdd label="Nova tarefa" onAdd={(text) => addInternEntry({ kind: "tarefa", text, status: col.id })} />
    </section>
  );
}

export default function Tarefas({ nav }: { nav: Nav }) {
  const log = useStore((s) => s.internLog);
  const tasks = log.filter((e) => e.kind === "tarefa");
  const [active, setActive] = useState<InternEntry | null>(null);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }));
  function end(ev: DragEndEvent) {
    setActive(null);
    const to = ev.over?.id as InternStatus | undefined;
    if (to && COLS.some((c) => c.id === to)) updateInternEntry(String(ev.active.id), { status: to });
  }
  return (
    <>
      <p className="sub">Arraste os cartões entre as colunas. Cada tarefa também aparece no Diário e pode ter uma página de anotações (📝).</p>
      <DndContext sensors={sensors} onDragStart={(ev) => setActive(tasks.find((t) => t.id === ev.active.id) ?? null)} onDragEnd={end} onDragCancel={() => setActive(null)}>
        <div className="board">
          {COLS.map((c) => <Column key={c.id} col={c} nav={nav} items={tasks.filter((t) => statusOf(t) === c.id)} />)}
        </div>
        <DragOverlay>{active ? <Card e={active} lift /> : null}</DragOverlay>
      </DndContext>
    </>
  );
}
