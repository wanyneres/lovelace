import { useMemo, useState, type SyntheticEvent } from "react";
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
import { addTask, moveTask, removeTask, useStore } from "../store";
import { COLORS, STATUSES, type Status, type Task } from "../types";
import { InlineAdd } from "../ui";

const tagColor = (tag: string) => COLORS[[...tag].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const stop = (e: SyntheticEvent) => e.stopPropagation();

function CardView({ t, lift }: { t: Task; lift?: boolean }) {
  return (
    <article className={"kcard" + (lift ? " lift" : "")}>
      <h3>{t.title}</h3>
      <span className={`tag c-${tagColor(t.tag)}`}>{t.tag}</span>
    </article>
  );
}

function SortableCard({ t }: { t: Task }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: t.id });
  return (
    <div
      ref={setNodeRef}
      className="kwrap"
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.35 : 1 }}
      {...attributes}
      {...listeners}
    >
      <CardView t={t} />
      <button className="x" aria-label="Apagar card" onMouseDown={stop} onTouchStart={stop} onPointerDown={stop} onClick={() => removeTask(t.id)}>
        ×
      </button>
    </div>
  );
}

function Column({ status, label, color, tasks, subjectId }: { status: Status; label: string; color: string; tasks: Task[]; subjectId: string }) {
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
            <SortableCard key={t.id} t={t} />
          ))}
        </div>
      </SortableContext>
      <InlineAdd label="Novo card" onAdd={(title) => addTask(subjectId, status, title)} />
    </section>
  );
}

export default function Kanban({ subjectId }: { subjectId: string }) {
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
          <Column key={s.id} status={s.id} label={s.label} color={s.color} subjectId={subjectId} tasks={mine.filter((t) => t.status === s.id)} />
        ))}
      </div>
      <DragOverlay>{active ? <CardView t={active} lift /> : null}</DragOverlay>
    </DndContext>
  );
}
