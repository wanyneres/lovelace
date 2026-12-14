import { useMemo, useState, type ReactNode, type SyntheticEvent } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { isoDay } from "../insights";
import { addTask, moveTask, removeTask, setTaskDue, useStore } from "../store";
import { COLORS, STATUSES, type Nav, type Status, type Task } from "../types";
import { InlineAdd } from "../ui";

const tagColor = (tag: string) => COLORS[[...tag].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const stop = (e: SyntheticEvent) => e.stopPropagation();

function CardView({ t, lift, extra }: { t: Task; lift?: boolean; extra?: ReactNode }) {
  return (
    <article className={"kcard" + (lift ? " lift" : "")}>
      <h3>{t.title}</h3>
      <div className="kmeta">
        <span className={`tag c-${tagColor(t.tag)}`}>{t.tag}</span>
        {extra ?? (t.due && <span className="due">{t.due.split("-").reverse().slice(0, 2).join("/")}</span>)}
      </div>
    </article>
  );
}

function SortableCard({ t, nav }: { t: Task; nav: Nav }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: t.id });
  return (
    <div
      ref={setNodeRef}
      className="kwrap"
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.35 : 1 }}
      {...attributes}
      {...listeners}
    >
      <CardView
        t={t}
        extra={
          <input
            type="date"
            className={"due" + (t.due && t.due < isoDay(new Date()) && t.status !== "done" ? " late" : "")}
            value={t.due ?? ""}
            title="Prazo"
            onMouseDown={stop}
            onTouchStart={stop}
            onPointerDown={stop}
            onChange={(e) => setTaskDue(t.id, e.target.value || undefined)}
          />
        }
      />
      {t.status !== "done" && (
        <button className="go" aria-label="Just Start: começar esta tarefa" title="Just Start: só o primeiro passo" onMouseDown={stop} onTouchStart={stop} onPointerDown={stop} onClick={() => nav({ name: "start", taskId: t.id })}>
          ⚡
        </button>
      )}
      <button className="x" aria-label="Apagar card" onMouseDown={stop} onTouchStart={stop} onPointerDown={stop} onClick={() => removeTask(t.id)}>
        ×
      </button>
    </div>
  );
}

function Column({ status, label, color, tasks, subjectId, nav }: { status: Status; label: string; color: string; tasks: Task[]; subjectId: string; nav: Nav }) {
  const { setNodeRef, isOver } = useDroppable({ id: "col:" + status });
  return (
    <section className={"kcol" + (isOver ? " over" : "")}>
      <div className="kcol-h">
        <i className={`dot c-${color}`} />
        {label}
        <span className={`count c-${color}`}>{tasks.length}</span>
      </div>
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="kcol-body">
          {tasks.map((t) => (
            <SortableCard key={t.id} t={t} nav={nav} />
          ))}
        </div>
      </SortableContext>
      <InlineAdd label="Novo card" onAdd={(title) => addTask(subjectId, status, title)} />
    </section>
  );
}

export default function Kanban({ subjectId, nav }: { subjectId: string; nav: Nav }) {
  const all = useStore((s) => s.tasks);
  const mine = useMemo(() => all.filter((t) => t.subjectId === subjectId), [all, subjectId]);
  const [active, setActive] = useState<Task | null>(null);
  // Mouse arrasta direto; no toque é preciso segurar ~0,25 s (assim a tela ainda rola).
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );

  function onEnd(e: DragEndEvent) {
    setActive(null);
    if (!e.over) return;
    const id = String(e.active.id);
    const overId = String(e.over.id);
    if (overId.startsWith("col:")) return moveTask(id, overId.slice(4) as Status, null);
    if (overId === id) return;
    const target = mine.find((t) => t.id === overId);
    const dragged = mine.find((t) => t.id === id);
    if (!target || !dragged) return;
    const col = mine.filter((t) => t.status === target.status);
    // Descendo na mesma coluna o card entra depois do alvo; nos demais casos, antes.
    const down = dragged.status === target.status && col.findIndex((t) => t.id === id) < col.findIndex((t) => t.id === overId);
    const before = down ? (col[col.findIndex((t) => t.id === overId) + 1]?.id ?? null) : overId;
    moveTask(id, target.status, before);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={(e) => setActive(mine.find((t) => t.id === e.active.id) ?? null)}
      onDragEnd={onEnd}
      onDragCancel={() => setActive(null)}
    >
      <div className="board">
        {STATUSES.map((s) => (
          <Column key={s.id} status={s.id} label={s.label} color={s.color} subjectId={subjectId} nav={nav} tasks={mine.filter((t) => t.status === s.id)} />
        ))}
      </div>
      <DragOverlay>{active ? <CardView t={active} lift /> : null}</DragOverlay>
    </DndContext>
  );
}
