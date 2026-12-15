import { useEffect, useRef, useState, type FunctionComponent } from "react";
import { Node, mergeAttributes } from "@tiptap/core";
import { EditorContent, NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, type NodeViewProps } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { setSyncBlock, useStore } from "../store";
import type { Nav, Page, Route } from "../types";
import { attr } from "./extensions";

/** Bloco sem texto próprio (átomo) desenhado por um componente React. */
function atomBlock<O extends object>(name: string, view: FunctionComponent<NodeViewProps>, attrs: Record<string, unknown>, md: (a: Record<string, string>) => string, options?: O) {
  return Node.create<O>({
    name,
    group: "block",
    atom: true,
    addOptions: () => (options ?? {}) as O,
    addAttributes: () => attrs,
    parseHTML: () => [{ tag: `div[data-${name}]` }],
    renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { [`data-${name}`]: "" })],
    renderMarkdown: (node) => md(node.attrs ?? {}),
    addNodeView: () => ReactNodeViewRenderer(view),
  });
}

// ---------- Sumário ----------
function TocView({ editor }: NodeViewProps) {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    editor.on("update", f);
    return () => void editor.off("update", f);
  }, [editor]);
  const heads: { level: number; text: string; pos: number }[] = [];
  editor.state.doc.descendants((n, pos) => {
    if (n.type.name === "heading" && n.textContent.trim()) heads.push({ level: n.attrs.level, text: n.textContent, pos });
  });
  return (
    <NodeViewWrapper className="toc" contentEditable={false}>
      <b>Sumário</b>
      {heads.length === 0 ? (
        <span className="sub">Use títulos (H1 a H3) e eles aparecem aqui.</span>
      ) : (
        heads.map((h) => (
          <button key={h.pos} style={{ paddingLeft: (h.level - 1) * 16 }} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().setTextSelection(h.pos + 1).scrollIntoView().run()}>
            {h.text}
          </button>
        ))
      )}
    </NodeViewWrapper>
  );
}
export const Toc = atomBlock("toc", TocView, {}, () => "[Sumário]");

// ---------- Breadcrumb ----------
function BreadcrumbView({ extension }: NodeViewProps) {
  const pages = useStore((s) => s.pages);
  const subjects = useStore((s) => s.subjects);
  const { pageId, nav } = extension.options as { pageId: string; nav: Nav };
  const chain: Page[] = [];
  const seen = new Set<string>();
  for (let p = pages.find((x) => x.id === pageId); p && !seen.has(p.id); p = p.parent ? pages.find((x) => x.id === p!.parent) : undefined) {
    seen.add(p.id);
    chain.unshift(p);
  }
  const subject = subjects.find((s) => s.id === chain[0]?.subjectId);
  return (
    <NodeViewWrapper className="crumb-block" contentEditable={false}>
      {subject && (
        <>
          <button onClick={() => nav({ name: "materia", id: subject.id, view: "galeria" })}>{subject.name}</button>
          <span>›</span>
        </>
      )}
      {chain.map((p, i) => (
        <span key={p.id} className="crumb-item">
          {i === chain.length - 1 ? <b>{p.title || "Sem título"}</b> : <button onClick={() => nav({ name: "pagina", id: p.id })}>{p.title || "Sem título"}</button>}
          {i < chain.length - 1 && <span>›</span>}
        </span>
      ))}
    </NodeViewWrapper>
  );
}
export const Breadcrumb = atomBlock("breadcrumb", BreadcrumbView, {}, () => "", { pageId: "", nav: (() => {}) as Nav });

// ---------- Botão ----------
const TELAS: [string, string][] = [["start", "Just Start"], ["planejador", "Planejador"], ["constelacao", "Constelação"], ["lacunas", "Lacunas"], ["ira", "Calculadora de IRA"], ["estagio", "Estágio"], ["sql", "SQL Playground"], ["grafo", "Segundo cérebro"], ["wrapped", "Meu Wrapped"], ["hoje", "Painel"]];

function ButtonView({ node, updateAttributes, extension }: NodeViewProps) {
  const pages = useStore((s) => s.pages);
  const [cfg, setCfg] = useState(false);
  const { label, kind, value } = node.attrs as { label: string; kind: string; value: string };
  const nav = extension.options.nav as Nav;
  function run() {
    if (kind === "pagina" && pages.some((p) => p.id === value)) nav({ name: "pagina", id: value });
    else if (kind === "tela" && TELAS.some((t) => t[0] === value)) nav({ name: value } as Route);
    // shortcut: window.open; no app Tauri troque pelo plugin opener.
    else if (kind === "link" && /^https?:\/\//i.test(value)) window.open(value, "_blank", "noopener");
  }
  const defaultOf = (k: string) => (k === "tela" ? "start" : k === "pagina" ? (pages[0]?.id ?? "") : "");
  return (
    <NodeViewWrapper className="btn-block" contentEditable={false}>
      <button className="btn" onClick={run}>{label || "Botão"}</button>
      <button className="ghost" aria-label="Configurar botão" onClick={() => setCfg(!cfg)}>⚙</button>
      {cfg && (
        <div className="btn-cfg">
          <input aria-label="Texto do botão" value={label} maxLength={40} onChange={(e) => updateAttributes({ label: e.target.value })} />
          <select aria-label="Ação" value={kind} onChange={(e) => updateAttributes({ kind: e.target.value, value: defaultOf(e.target.value) })}>
            <option value="tela">Abrir uma tela</option>
            <option value="pagina">Abrir uma página</option>
            <option value="link">Abrir um link</option>
          </select>
          {kind === "tela" && (
            <select aria-label="Tela" value={value} onChange={(e) => updateAttributes({ value: e.target.value })}>
              {TELAS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          )}
          {kind === "pagina" && (
            <select aria-label="Página" value={value} onChange={(e) => updateAttributes({ value: e.target.value })}>
              {pages.map((p) => <option key={p.id} value={p.id}>{p.title || "Sem título"}</option>)}
            </select>
          )}
          {kind === "link" && <input aria-label="Endereço" placeholder="https://…" value={value} onChange={(e) => updateAttributes({ value: e.target.value })} />}
        </div>
      )}
    </NodeViewWrapper>
  );
}
export const Botao = atomBlock("botao", ButtonView, { label: attr("label", "data-label", "Botão"), kind: attr("kind", "data-kind", "tela"), value: attr("value", "data-value", "start") }, (a) => `[${a.label}]`, { nav: (() => {}) as Nav });

// ---------- Bloco sincronizado ----------
function SyncView({ node }: NodeViewProps) {
  const id = node.attrs.sid as string;
  const html = useStore((s) => s.syncBlocks.find((b) => b.id === id)?.html ?? "");
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef<string | null>(null);
  const flush = () => {
    window.clearTimeout(timer.current);
    if (pending.current !== null) setSyncBlock(id, pending.current);
    pending.current = null;
  };
  const ed = useEditor({
    extensions: [StarterKit],
    content: html,
    onUpdate: ({ editor }) => {
      pending.current = editor.getHTML();
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, 400);
    },
  });
  // Mudança vinda de outra página (ou da nuvem): atualiza, menos enquanto você digita aqui.
  useEffect(() => {
    if (ed && !ed.isFocused && pending.current === null && html !== ed.getHTML()) ed.commands.setContent(html, { emitUpdate: false });
  }, [html, ed]);
  useEffect(() => flush, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <NodeViewWrapper className="sync-block">
      <span className="sync-tag" contentEditable={false}>🔄 sincronizado</span>
      <EditorContent editor={ed} />
    </NodeViewWrapper>
  );
}
export const SyncBlock = atomBlock("syncBlock", SyncView, { sid: attr("sid", "data-sid") }, () => "");

// ---------- Mermaid ----------
function MermaidView({ node, updateAttributes }: NodeViewProps) {
  const code = node.attrs.code as string;
  const [edit, setEdit] = useState(false);
  const [svg, setSvg] = useState("");
  const [err, setErr] = useState("");
  const rid = useRef("mmd" + Math.random().toString(36).slice(2));
  useEffect(() => {
    let dead = false;
    const t = window.setTimeout(async () => {
      if (!code.trim()) return void (setSvg(""), setErr(""));
      try {
        const { default: mermaid } = await import("mermaid");
        mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: document.documentElement.dataset.theme === "dark" ? "dark" : "default" });
        const r = await mermaid.render(rid.current, code);
        if (!dead) (setSvg(r.svg), setErr(""));
      } catch (e) {
        document.getElementById("d" + rid.current)?.remove();
        if (!dead) setErr(e instanceof Error ? e.message.split("\n")[0] : "Diagrama inválido");
      }
    }, 400);
    return () => (dead = true, window.clearTimeout(t));
  }, [code]);
  return (
    <NodeViewWrapper className="mermaid-block" contentEditable={false}>
      <button className="ghost" onClick={() => setEdit(!edit)}>{edit ? "Ocultar código" : "✎ Editar código"}</button>
      {edit && <textarea aria-label="Código Mermaid" rows={6} spellCheck={false} value={code} onChange={(e) => updateAttributes({ code: e.target.value })} />}
      {err && <p className="mermaid-err">Erro no diagrama: {err}</p>}
      {svg && <div className="mermaid-svg" dangerouslySetInnerHTML={{ __html: svg }} />}
    </NodeViewWrapper>
  );
}
export const Mermaid = atomBlock("mermaid", MermaidView, { code: attr("code", "data-code", "graph TD\n  A[Início] --> B[Fim]") }, (a) => "```mermaid\n" + a.code + "\n```");

// ---------- Abas ----------
function TabsView({ node, editor, getPos }: NodeViewProps) {
  const [active, setActive] = useState(0);
  const cls = useRef("tabs-" + Math.random().toString(36).slice(2)).current;
  const n = node.childCount;
  const cur = Math.min(active, n - 1);
  const childPos = (i: number) => {
    let p = (getPos() ?? 0) + 1;
    for (let k = 0; k < i; k++) p += node.child(k).nodeSize;
    return p;
  };
  const rename = (i: number, title: string) => editor.view.dispatch(editor.state.tr.setNodeMarkup(childPos(i), undefined, { ...node.child(i).attrs, title }));
  const add = () => {
    editor.chain().insertContentAt((getPos() ?? 0) + node.nodeSize - 1, { type: "tab", attrs: { title: `Aba ${n + 1}` }, content: [{ type: "paragraph" }] }).run();
    setActive(n);
  };
  const del = (i: number) => editor.chain().deleteRange({ from: childPos(i), to: childPos(i) + node.child(i).nodeSize }).run();
  return (
    <NodeViewWrapper className={"tabs " + cls}>
      <div className="tabs-head" contentEditable={false}>
        {/* Só a aba ativa aparece: os filhos são do ProseMirror, então escondemos por CSS (nth-child). */}
        <style>{`.${cls} .tabs-body > * > [data-tab]:not(:nth-child(${cur + 1})) { display: none; }`}</style>
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className={i === cur ? "on" : ""}>
            <input aria-label={`Nome da aba ${i + 1}`} size={Math.max(4, String(node.child(i).attrs.title).length)} value={node.child(i).attrs.title} onFocus={() => setActive(i)} onChange={(e) => rename(i, e.target.value)} />
            {n > 1 && i === cur && <button aria-label="Remover aba" onClick={() => del(i)}>✕</button>}
          </span>
        ))}
        <button aria-label="Nova aba" onClick={add}>＋</button>
      </div>
      <NodeViewContent className="tabs-body" />
    </NodeViewWrapper>
  );
}
export const Tab = Node.create({
  name: "tab",
  content: "block+",
  isolating: true,
  addAttributes: () => ({ title: attr("title", "data-title", "Aba") }),
  parseHTML: () => [{ tag: "div[data-tab]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-tab": "" }), 0],
  renderMarkdown: (node, h) => `**${node.attrs?.title}**\n\n${h.renderChildren(node.content ?? [], "\n\n")}`,
});
export const Tabs = Node.create({
  name: "tabs",
  group: "block",
  content: "tab+",
  isolating: true,
  parseHTML: () => [{ tag: "div[data-tabs]" }],
  renderHTML: () => ["div", { "data-tabs": "" }, 0],
  renderMarkdown: (node, h) => h.renderChildren(node.content ?? [], "\n\n"),
  addNodeView: () => ReactNodeViewRenderer(TabsView),
});
