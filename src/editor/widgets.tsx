import { useEffect, useMemo, useRef, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import type { Item } from "./extensions";

/** Lista flutuante do menu "/" e "[[", posicionada no cursor. */
export function SuggestMenu({ items, index, rect, onPick }: { items: Item[]; index: number; rect: DOMRect | null; onPick: (i: Item) => void }) {
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest" });
  }, [index]);
  if (!rect) return null;
  const top = rect.bottom + 6 + 280 > window.innerHeight ? Math.max(8, rect.top - 286) : rect.bottom + 6;
  return (
    <div className="suggest" role="listbox" style={{ top, left: Math.min(rect.left, window.innerWidth - 260) }}>
      {items.length === 0 && <div className="suggest-empty">Nada encontrado</div>}
      {items.map((it, i) => (
        <button key={i + it.label} ref={i === index ? active : null} role="option" aria-selected={i === index} className={i === index ? "on" : ""} onMouseDown={(e) => (e.preventDefault(), onPick(it))}>
          <b>{it.label}</b>
          {(it.cmd || it.hint) && <span>{it.cmd ? "/" + it.cmd : it.hint}</span>}
        </button>
      ))}
    </div>
  );
}

export type MathTarget = { kind: "block" | "inline"; pos: number | null; latex: string };

/** Janela para escrever/editar uma fórmula LaTeX, com prévia ao vivo. */
export function MathDialog({ target, onSave, onDelete, onClose }: { target: MathTarget; onSave: (latex: string) => void; onDelete: () => void; onClose: () => void }) {
  const [latex, setLatex] = useState(target.latex);
  const html = useMemo(() => katex.renderToString(latex || "\\text{prévia}", { throwOnError: false, displayMode: target.kind === "block" }), [latex, target.kind]);
  return (
    <div className="modal" onMouseDown={onClose}>
      <form
        className="modal-box"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (latex.trim()) onSave(latex.trim());
          else onClose();
        }}
      >
        <h3>Fórmula LaTeX</h3>
        <textarea autoFocus rows={3} value={latex} placeholder="\frac{-b \pm \sqrt{b^2-4ac}}{2a}" onChange={(e) => setLatex(e.target.value)} onKeyDown={(e) => e.key === "Escape" && onClose()} />
        <div className="math-preview" dangerouslySetInnerHTML={{ __html: html }} />
        <div className="form-actions">
          {target.pos !== null && <button type="button" className="ghost" onClick={onDelete}>Excluir</button>}
          <button type="button" className="ghost" onClick={onClose}>Cancelar</button>
          <button className="btn" type="submit">Salvar</button>
        </div>
      </form>
    </div>
  );
}
