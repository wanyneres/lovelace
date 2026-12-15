import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useStore } from "../store";
import { buildGraph, neighborsOf, tick, type GNode } from "../graph";
import { INTERN_SUBJECT, type Nav } from "../types";

type View = { x: number; y: number; k: number };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const KIND_LABEL = { subject: "Matéria", page: "Página", tag: "Tag" } as const;

export default function Grafo({ nav }: { nav: Nav }) {
  const allPages = useStore((s) => s.pages);
  const pages = useMemo(() => allPages.filter((p) => p.subjectId !== INTERN_SUBJECT), [allPages]);
  const subjects = useStore((s) => s.subjects);
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 560 });
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const [, setFrame] = useState(0);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [showTags, setShowTags] = useState(true);
  const [showRefs, setShowRefs] = useState(true);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  // Mantém a posição dos nós que já existiam quando as páginas mudam (o grafo não "pula").
  const known = useRef(new Map<string, GNode>());
  const graph = useMemo(() => {
    const g = buildGraph(pages, subjects);
    g.nodes = g.nodes.map((n) => {
      const old = known.current.get(n.id);
      return old ? Object.assign(old, { label: n.label, color: n.color, ref: n.ref }) : n;
    });
    known.current = new Map(g.nodes.map((n) => [n.id, n]));
    return g;
  }, [pages, subjects]);

  // O que está visível depois dos filtros; só isso entra na simulação.
  const shown = useMemo(() => {
    const subjectOf = new Map(pages.map((p) => [`p:${p.id}`, p.subjectId]));
    const nodes = graph.nodes.filter((n) => (n.kind === "subject" ? !hidden.has(n.ref) : n.kind === "page" ? !hidden.has(subjectOf.get(n.id) ?? "") : showTags));
    const ids = new Set(nodes.map((n) => n.id));
    const links = graph.links.filter((l) => ids.has(l.source) && ids.has(l.target) && (l.kind !== "ref" || showRefs));
    return { nodes, links, ids };
  }, [graph, hidden, showTags, showRefs, pages]);

  const degree = useMemo(() => {
    const d = new Map<string, number>();
    for (const l of shown.links) (d.set(l.source, (d.get(l.source) ?? 0) + 1), d.set(l.target, (d.get(l.target) ?? 0) + 1));
    return d;
  }, [shown]);
  const radius = (n: GNode) => (n.kind === "subject" ? 22 : n.kind === "tag" ? 9 : 9 + Math.min(degree.get(n.id) ?? 0, 6) * 1.5);

  // Simulação: roda enquanto houver movimento e esfria sozinha.
  const alpha = useRef(1);
  const raf = useRef(0);
  const run = () => {
    if (raf.current) return;
    const step = () => {
      raf.current = 0;
      alpha.current = Math.max(0.02, alpha.current * 0.985);
      const energy = tick(shown.nodes, shown.links, alpha.current);
      setFrame((f) => f + 1);
      if (energy > 0.05 || alpha.current > 0.1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };
  useEffect(() => {
    alpha.current = 1;
    run();
    return () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // A roda do mouse precisa de listener não-passivo para poder impedir a rolagem da página.
  useEffect(() => {
    const el = svg.current;
    if (!el) return undefined;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, Math.exp(-e.deltaY * 0.0015));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  function zoomAt(mx: number, my: number, factor: number) {
    const v = viewRef.current;
    const k = clamp(v.k * factor, 0.25, 3);
    const r = k / v.k;
    setView({ k, x: mx - (mx - v.x) * r, y: my - (my - v.y) * r });
  }

  // Arrastar nó, arrastar o fundo (pan) e pinça com dois dedos.
  const drag = useRef<{ id: string | null; sx: number; sy: number; moved: boolean; vx: number; vy: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef(0);
  const toWorld = (cx: number, cy: number) => {
    const r = svg.current!.getBoundingClientRect(), v = viewRef.current;
    return { x: (cx - r.left - r.width / 2 - v.x) / v.k, y: (cy - r.top - r.height / 2 - v.y) / v.k };
  };
  function down(e: PointerEvent, id: string | null) {
    e.stopPropagation();
    svg.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = Math.hypot(a.x - b.x, a.y - b.y);
      drag.current = null;
      return;
    }
    drag.current = { id, sx: e.clientX, sy: e.clientY, moved: false, vx: viewRef.current.x, vy: viewRef.current.y };
    const n = id && known.current.get(id);
    if (n) n.fixed = true;
  }
  function move(e: PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = svg.current!.getBoundingClientRect();
      if (pinch.current) zoomAt((a.x + b.x) / 2 - r.left - r.width / 2, (a.y + b.y) / 2 - r.top - r.height / 2, d / pinch.current);
      pinch.current = d;
      return;
    }
    const d = drag.current;
    if (!d) return;
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 4) d.moved = true;
    if (!d.moved) return;
    if (d.id) {
      const n = known.current.get(d.id);
      if (n) {
        const w = toWorld(e.clientX, e.clientY);
        n.x = w.x;
        n.y = w.y;
        alpha.current = Math.max(alpha.current, 0.35);
        run();
      }
    } else setView({ ...viewRef.current, x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy });
  }
  function up(e: PointerEvent) {
    pointers.current.delete(e.pointerId);
    pinch.current = 0;
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const n = d.id ? known.current.get(d.id) : undefined;
    if (n) n.fixed = false;
    if (!d.moved) setSelected(d.id); // clique: seleciona o nó (ou limpa a seleção no fundo)
  }

  const q = query.trim().toLowerCase();
  const matches = q ? new Set(shown.nodes.filter((n) => n.label.toLowerCase().includes(q)).map((n) => n.id)) : null;
  const focus = hover ?? selected;
  const near = focus ? neighborsOf(shown.links, focus) : null;
  const dim = (id: string) => (matches ? !matches.has(id) : near ? id !== focus && !near.has(id) : false);

  const sel = selected ? shown.nodes.find((n) => n.id === selected) : undefined;
  const selLinks = sel ? [...neighborsOf(shown.links, sel.id)].map((id) => shown.nodes.find((n) => n.id === id)!).filter(Boolean) : [];
  const pageSubject = (n: GNode) => (n.kind === "page" ? subjects.find((s) => s.id === pages.find((p) => p.id === n.ref)?.subjectId)?.name : undefined);

  const bridges = useMemo(() => {
    const sub = new Map(pages.map((p) => [`p:${p.id}`, p.subjectId]));
    const refs = shown.links.filter((l) => l.kind === "ref" && sub.get(l.source) !== sub.get(l.target)).length;
    const tags = shown.nodes.filter((n) => n.kind === "tag" && new Set(shown.links.filter((l) => l.source === n.id).map((l) => sub.get(l.target))).size > 1).length;
    return refs + tags;
  }, [shown, pages]);

  const toggle = (id: string) => setHidden((h) => (h.has(id) ? new Set([...h].filter((x) => x !== id)) : new Set(h).add(id)));
  const reset = () => {
    setView({ x: 0, y: 0, k: 1 });
    shown.nodes.forEach((n, i) => ((n.x += ((i * 37) % 21) - 10), (n.y += ((i * 53) % 21) - 10)));
    alpha.current = 1;
    run();
  };

  const pos = (id: string) => known.current.get(id)!;
  const labelsOn = view.k >= 0.55;

  return (
    <div className="stack grafo-page">
      <header className="mhead">
        <div>
          <h1>Segundo cérebro</h1>
          <p className="sub">
            {pages.length} páginas · {shown.links.length} conexões · {bridges} {bridges === 1 ? "ponte" : "pontes"} entre matérias
          </p>
        </div>
        <input className="search" placeholder="Buscar no grafo…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar no grafo" />
      </header>

      <div className="gfilters">
        {subjects.map((s) => (
          <button key={s.id} className={`chip c-${s.color}` + (hidden.has(s.id) ? " off" : "")} aria-pressed={!hidden.has(s.id)} onClick={() => toggle(s.id)}>
            {s.name}
          </button>
        ))}
        <label className="check"><input type="checkbox" checked={showTags} onChange={(e) => setShowTags(e.target.checked)} /> Tags</label>
        <label className="check"><input type="checkbox" checked={showRefs} onChange={(e) => setShowRefs(e.target.checked)} /> Links [[ ]]</label>
      </div>

      <div className="graph" ref={box}>
        {pages.length === 0 && <div className="graph-empty">Crie páginas para ver o grafo. Use <b>[[</b> no editor e a mesma <b>tag</b> em matérias diferentes para criar conexões.</div>}
        <svg ref={svg} width={size.w} height={size.h} onPointerDown={(e) => down(e, null)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" className="arrow" />
            </marker>
          </defs>
          <g transform={`translate(${size.w / 2 + view.x} ${size.h / 2 + view.y}) scale(${view.k})`}>
            {shown.links.map((l) => {
              const a = pos(l.source), b = pos(l.target);
              let { x: x2, y: y2 } = b;
              if (l.kind === "ref") {
                const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, r = radius(b) + 3;
                (x2 = b.x - ((b.x - a.x) / d) * r), (y2 = b.y - ((b.y - a.y) / d) * r);
              }
              const on = focus && (l.source === focus || l.target === focus);
              return <line key={l.source + l.target + l.kind} className={`edge ${l.kind}` + (on ? " on" : focus || matches ? " dim" : "")} x1={a.x} y1={a.y} x2={x2} y2={y2} markerEnd={l.kind === "ref" ? "url(#arrow)" : undefined} />;
            })}
            {shown.nodes.map((n) => (
              <g
                key={n.id}
                className={`gnode ${n.kind} c-${n.color}` + (dim(n.id) ? " dim" : "") + (n.id === selected ? " sel" : "") + (matches?.has(n.id) ? " hit" : "")}
                transform={`translate(${n.x} ${n.y})`}
                onPointerDown={(e) => down(e, n.id)}
                onPointerEnter={() => setHover(n.id)}
                onPointerLeave={() => setHover(null)}
              >
                <circle r={radius(n)} />
                {n.kind === "tag" && <text className="hash" y={4}>#</text>}
                {(labelsOn || n.id === focus || matches?.has(n.id) || n.kind === "subject") && (
                  <text className="glabel" y={radius(n) + 14}>{n.label.length > 24 ? n.label.slice(0, 23) + "…" : n.label}</text>
                )}
              </g>
            ))}
          </g>
        </svg>

        <div className="gtools">
          <button aria-label="Aproximar" onClick={() => zoomAt(0, 0, 1.25)}>+</button>
          <button aria-label="Afastar" onClick={() => zoomAt(0, 0, 0.8)}>−</button>
          <button aria-label="Reorganizar" title="Centralizar e reorganizar" onClick={reset}>⟲</button>
        </div>

        {sel && (
          <aside className="gpanel">
            <button className="x" aria-label="Fechar" onClick={() => setSelected(null)}>×</button>
            <span className="sub">{KIND_LABEL[sel.kind]}{pageSubject(sel) ? ` · ${pageSubject(sel)}` : ""}</span>
            <h3>{sel.label}</h3>
            {sel.kind === "page" && <button className="btn" onClick={() => nav({ name: "pagina", id: sel.ref })}>Abrir página</button>}
            {sel.kind === "subject" && <button className="btn" onClick={() => nav({ name: "materia", id: sel.ref, view: "galeria" })}>Abrir matéria</button>}
            <h6>Conexões ({selLinks.length})</h6>
            {selLinks.length === 0 && <p className="sub">Nada conectado ainda. Linke com [[ ou use uma tag em comum.</p>}
            <div className="gneigh">
              {selLinks.map((n) => (
                <button key={n.id} className={`chip c-${n.color}`} onClick={() => setSelected(n.id)}>
                  {n.kind === "tag" ? "#" : ""}{n.label}
                </button>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
