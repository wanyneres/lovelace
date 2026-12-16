import { useEffect, useRef, useState, type DragEvent } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import type { SuggestionProps } from "@tiptap/suggestion";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { TableKit } from "@tiptap/extension-table";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import { Extension } from "@tiptap/core";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Markdown } from "@tiptap/markdown";
import { common, createLowlight } from "lowlight";
import { addPage, removePage, uid, updatePage, useStore } from "../store";
import { COLORS, INTERN_SUBJECT, type Nav, type Page } from "../types";
import { ConfirmButton, IconView, Popover, coverStyle, readImage } from "../ui";
import { Callout, Column, Columns, DetailsContent, DetailsSummary, PageRef, ToggleBlock, suggestionExtension, type Item } from "../editor/extensions";
import { blockItems, matchItems, norm } from "../editor/blocks";
import { Botao, Breadcrumb, Mermaid, SyncBlock, Tab, Tabs, Toc } from "../editor/nodes";
import { MathDialog, SuggestMenu, type MathTarget } from "../editor/widgets";

const lowlight = createLowlight(common);
const LANGS = ["javascript", "typescript", "python", "java", "c", "cpp", "csharp", "rust", "go", "sql", "bash", "json", "xml", "css", "markdown", "plaintext"];
const MARKS = [["#fff3a3", "amarelo"], ["#ffd1dc", "rosa"], ["#c9f0dd", "verde"]];
const TEXT_COLORS = ["#e03131", "#e8590c", "#2f9e44", "#1c7ed6", "#7048e8", "#d6336c"];
const CALLOUT_EMOJIS = ["💡", "⚠️", "📌", "✅", "❓", "🔥"];

type MenuState = { kind: "slash" | "ref"; query: string; rect: DOMRect | null; command: (i: Item) => void };

const EMOJIS = ["📚", "🧠", "✏️", "🌸", "⭐", "🎧", "🔬", "💡", "📝", "🌙", "🍀", "☕", "📐", "🏭", "🎨", "🧪", "💻", "🌍", "🎵", "🔥", "🦋", "🍓", "🐱", "🚀"];

const ALIGNED = ["paragraph", "heading", "image"];
const ALIGNS = [[null, "⇤", "Alinhar à esquerda"], ["center", "↔", "Centralizar"], ["right", "⇥", "Alinhar à direita"]] as const;
/** Alinhamento de texto e imagem; esquerda é o padrão (sem atributo). */
const Align = Extension.create({
  name: "align",
  addGlobalAttributes: () => [{
    types: ALIGNED,
    attributes: {
      align: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-align"),
        renderHTML: (a) => (a.align ? { "data-align": a.align } : {}),
      },
    },
  }],
});

export default function PageView({ id, nav }: { id: string; nav: Nav }) {
  const page = useStore((s) => s.pages.find((p) => p.id === id));
  if (!page) return <div className="empty">Página não encontrada.</div>;
  return <PageEditor key={page.id} page={page} nav={nav} />;
}

function PageEditor({ page, nav }: { page: Page; nav: Nav }) {
  const subject = useStore((s) => s.subjects.find((x) => x.id === page.subjectId));
  const intern = page.subjectId === INTERN_SUBJECT;
  const [pop, setPop] = useState<null | "cover" | "icon">(null);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(page.content);

  const navRef = useRef(nav);
  navRef.current = nav;
  const pages = useStore((s) => s.pages);
  const subjects = useStore((s) => s.subjects);
  const syncBlocks = useStore((s) => s.syncBlocks);
  const live = useRef({ pages, subjects, syncBlocks });
  live.current = { pages, subjects, syncBlocks };
  const [menu, setMenu] = useState<MenuState | null>(null);
  const menuRef = useRef(menu);
  menuRef.current = menu;
  const [idx, setIdx] = useState(0);
  const idxRef = useRef(0);
  idxRef.current = idx;
  const [math, setMath] = useState<MathTarget | null>(null);
  const editorRef = useRef<ReturnType<typeof useEditor>>(null);

  /** Itens do menu: blocos ("/") ou páginas ("[["), filtrados pelo texto digitado. */
  const itemsFor = (kind: "slash" | "ref", query: string): Item[] => {
    const q = norm(query);
    if (kind === "slash") {
      const syncs = live.current.syncBlocks.map((b) => ({ id: b.id, label: b.html.replace(/<[^>]+>/g, " ").trim().slice(0, 30) || "vazio" }));
      return matchItems(blockItems({ math: (k) => setMath({ kind: k, pos: null, latex: "" }), subpage: () => addPage(page.subjectId, page.id), newSync: uid, syncs }), query);
    }
    return live.current.pages
      .filter((p) => p.id !== page.id && norm(p.title).includes(q))
      .slice(0, 30)
      .map((p) => ({
        label: p.title || "Sem título",
        hint: live.current.subjects.find((s) => s.id === p.subjectId)?.name,
        run: (e, r) => e.chain().focus().deleteRange(r).insertContent([{ type: "pageRef", attrs: { id: p.id, title: p.title } }, { type: "text", text: " " }]).run(),
      }));
  };
  const suggestRender = (kind: "slash" | "ref") => () => {
    const show = (p: SuggestionProps<Item, Item>) => setMenu({ kind, query: p.query, rect: p.clientRect?.() ?? null, command: p.command });
    return {
      onStart: (p: SuggestionProps<Item, Item>) => (setIdx(0), show(p)),
      onUpdate: (p: SuggestionProps<Item, Item>) => (p.query !== menuRef.current?.query && setIdx(0), show(p)),
      onExit: () => setMenu(null),
      onKeyDown: ({ event }: { event: KeyboardEvent }) => {
        const m = menuRef.current;
        if (!m) return false;
        const list = itemsFor(m.kind, m.query);
        const n = Math.max(list.length, 1);
        if (event.key === "ArrowDown") return setIdx((idxRef.current + 1) % n), true;
        if (event.key === "ArrowUp") return setIdx((idxRef.current + n - 1) % n), true;
        if ((event.key === "Enter" || event.key === "Tab") && list[idxRef.current]) return m.command(list[idxRef.current]), true;
        return false;
      },
    };
  };

  const unsaved = useRef(false);
  const editor = useEditor({
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({ codeBlock: false }),
      Placeholder.configure({ placeholder: 'Escreva suas anotações… "/" abre os blocos, "[[" linka uma página' }),
      CodeBlockLowlight.configure({ lowlight }),
      TableKit,
      TaskList,
      TaskItem.configure({ nested: true }),
      ToggleBlock.configure({ persist: true }),
      DetailsSummary,
      DetailsContent,
      Highlight.configure({ multicolor: true }),
      TextStyle,
      Color,
      Align,
      Image.configure({ allowBase64: true, resize: { enabled: true, directions: ["bottom-left", "bottom-right"], minWidth: 60, minHeight: 30, alwaysPreserveAspectRatio: true } }),
      Mathematics.configure({
        katexOptions: { throwOnError: false },
        inlineOptions: { onClick: (node, pos) => setMath({ kind: "inline", pos, latex: node.attrs.latex }) },
        blockOptions: { onClick: (node, pos) => setMath({ kind: "block", pos, latex: node.attrs.latex }) },
      }),
      Callout,
      Columns,
      Column,
      Tabs,
      Tab,
      Toc,
      Botao.configure({ nav: (r) => navRef.current(r) }),
      SyncBlock,
      Mermaid,
      Breadcrumb.configure({ pageId: page.id, nav: (r) => navRef.current(r) }),
      PageRef.configure({ open: (id) => navRef.current({ name: "pagina", id }) }),
      suggestionExtension("slashMenu", "/", { items: () => [], render: suggestRender("slash") }),
      suggestionExtension("pageLinkMenu", "[[", { allowSpaces: true, items: () => [], render: suggestRender("ref") }),
      Markdown,
    ],
    editorProps: {
      // deixa espaço embaixo para o cursor não ficar atrás da barra de abas (celular)
      scrollMargin: { top: 20, bottom: 130, left: 0, right: 0 },
      scrollThreshold: { top: 20, bottom: 130, left: 0, right: 0 },
      handlePaste: (_v, e) => takeImages(e.clipboardData?.files),
      handleDrop: (_v, e) => takeImages((e as globalThis.DragEvent).dataTransfer?.files),
    },
    content: page.content,
    onUpdate: ({ editor }) => {
      latest.current = editor.getHTML();
      unsaved.current = true;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => ((unsaved.current = false), updatePage(page.id, { content: latest.current })), 400);
    },
  });

  editorRef.current = editor;

  // Ao sair da página, grava o que ainda estava no "debounce".
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      // só o que ainda não foi gravado: regravar sempre passaria por cima do que chegou da nuvem
      if (unsaved.current) updatePage(page.id, { content: latest.current });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  async function pickCover(f?: File) {
    if (!f) return;
    try {
      updatePage(page.id, { cover: { kind: "image", value: await readImage(f, 1600, "image/jpeg") } });
      setPop(null);
    } catch {
      alert("Não consegui ler essa imagem.");
    }
  }
  async function pickIcon(f?: File) {
    if (!f) return;
    try {
      updatePage(page.id, { icon: { kind: "image", value: await readImage(f, 160, "image/png") } });
      setPop(null);
    } catch {
      alert("Não consegui ler essa imagem.");
    }
  }
  /** Insere imagens (reduzidas a 1200 px, JPEG) no cursor. Devolve true se havia imagem, para o editor não tratar o evento. */
  function takeImages(files?: FileList | null) {
    const imgs = [...(files ?? [])].filter((f) => f.type.startsWith("image/"));
    if (!imgs.length) return false;
    void (async () => {
      for (const f of imgs) {
        try {
          editorRef.current?.chain().focus().setImage({ src: await readImage(f, 1200, "image/jpeg"), alt: f.name }).run();
        } catch {
          alert("Não consegui ler essa imagem.");
        }
      }
    })();
    return true;
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    void pickCover(e.dataTransfer.files[0]);
  };

  const tb = (label: string, active: boolean, run: () => void, title?: string) => (
    <button className={active ? "on" : ""} title={title} onMouseDown={(e) => e.preventDefault()} onClick={run}>
      {label}
    </button>
  );

  function saveMath(latex: string) {
    if (!editor || !math) return;
    const c = editor.chain().focus();
    if (math.pos === null) (math.kind === "block" ? c.insertBlockMath({ latex }) : c.insertInlineMath({ latex })).run();
    else (math.kind === "block" ? c.updateBlockMath({ latex, pos: math.pos }) : c.updateInlineMath({ latex, pos: math.pos })).run();
    setMath(null);
  }
  function deleteMath() {
    if (!editor || !math || math.pos === null) return;
    const c = editor.chain().focus();
    (math.kind === "block" ? c.deleteBlockMath({ pos: math.pos }) : c.deleteInlineMath({ pos: math.pos })).run();
    setMath(null);
  }
  // shortcut: baixa via <a download>; no app Tauri troque pelo plugin de diálogo/arquivos.
  function exportMd() {
    if (!editor) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([`# ${page.title}\n\n${editor.getMarkdown()}\n`], { type: "text/markdown" }));
    a.download = (page.title || "pagina").replace(/[\\/:*?"<>|]/g, "-") + ".md";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  async function importMd(f?: File) {
    if (f && editor) editor.chain().focus().insertContent(await f.text(), { contentType: "markdown" }).run();
  }

  return (
    <div className="page">
      <div className="crumbs">
        <button className="ghost" onClick={() => (intern ? nav({ name: "estagio", tab: "diario" }) : subject && nav({ name: "materia", id: subject.id, view: "galeria" }))}>
          ← {intern ? "Estágio" : (subject?.name ?? "Matérias")}
        </button>
        <ConfirmButton
          label="Excluir página"
          onConfirm={() => {
            removePage(page.id);
            nav(intern ? { name: "estagio", tab: "diario" } : subject ? { name: "materia", id: subject.id, view: "galeria" } : { name: "hoje" });
          }}
        />
      </div>

      <div className="cover" style={coverStyle(page.cover)}>
        <div className="cover-actions">
          <button onClick={() => setPop("cover")}>Trocar capa</button>
          {page.cover && <button onClick={() => updatePage(page.id, { cover: null })}>Remover</button>}
        </div>
      </div>
      <button className="icon-big" aria-label="Trocar ícone" onClick={() => setPop("icon")}>
        <IconView icon={page.icon} size={40} />
      </button>

      {pop === "cover" && (
        <Popover onClose={() => setPop(null)} style={{ top: 130, right: 24 }}>
          <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
            <b>↑ Enviar imagem</b>
            <span>Arraste aqui ou clique para escolher</span>
            <input type="file" accept="image/*" hidden onChange={(e) => void pickCover(e.target.files?.[0])} />
          </label>
          <h6>Cores</h6>
          <div className="swatches">
            {COLORS.map((c) => (
              <button
                key={c}
                aria-label={c}
                className={`sw c-${c}` + (page.cover?.kind === "color" && page.cover.value === c ? " on" : "")}
                onClick={() => {
                  updatePage(page.id, { cover: { kind: "color", value: c } });
                  setPop(null);
                }}
              />
            ))}
          </div>
        </Popover>
      )}
      {pop === "icon" && (
        <Popover onClose={() => setPop(null)} style={{ top: 190, left: 24 }}>
          <div className="emojis">
            {EMOJIS.map((e) => (
              <button
                key={e}
                onClick={() => {
                  updatePage(page.id, { icon: { kind: "emoji", value: e } });
                  setPop(null);
                }}
              >
                {e}
              </button>
            ))}
          </div>
          <label className="btn wide">
            ↑ Enviar imagem como ícone
            <input type="file" accept="image/*" hidden onChange={(e) => void pickIcon(e.target.files?.[0])} />
          </label>
        </Popover>
      )}

      <input className="title" value={page.title} placeholder="Sem título" onChange={(e) => updatePage(page.id, { title: e.target.value })} />
      <input className="tag-input" value={page.tag} placeholder="Tag" onChange={(e) => updatePage(page.id, { tag: e.target.value })} />

      {editor && (
        <div className="toolbar">
          {tb("B", editor.isActive("bold"), () => editor.chain().focus().toggleBold().run(), "Negrito")}
          {tb("I", editor.isActive("italic"), () => editor.chain().focus().toggleItalic().run(), "Itálico")}
          {tb("U", editor.isActive("underline"), () => editor.chain().focus().toggleUnderline().run(), "Sublinhado")}
          {tb("S", editor.isActive("strike"), () => editor.chain().focus().toggleStrike().run(), "Tachado")}
          {tb("</>", editor.isActive("code"), () => editor.chain().focus().toggleCode().run(), "Código na linha")}
          {MARKS.map(([c, n]) => (
            <button key={c} className={"mark" + (editor.isActive("highlight", { color: c }) ? " on" : "")} style={{ background: c }} title={"Marca-texto " + n} aria-label={"Marca-texto " + n} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleHighlight({ color: c }).run()} />
          ))}
          {TEXT_COLORS.map((c) => (
            <button key={c} className={"mark" + (editor.isActive("textStyle", { color: c }) ? " on" : "")} style={{ background: c }} title="Cor do texto" aria-label={"Cor do texto " + c} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().setColor(c).run()} />
          ))}
          <input type="color" className="tcolor" aria-label="Outra cor do texto" title="Outra cor do texto" value={editor.getAttributes("textStyle").color ?? "#888888"} onChange={(e) => editor.chain().focus().setColor(e.target.value).run()} />
          {tb("A✕", false, () => editor.chain().focus().unsetColor().run(), "Voltar à cor padrão do texto")}
          <i className="sep" />
          {ALIGNS.map(([v, icon, label]) => (
            <span key={label} style={{ display: "contents" }}>{tb(icon, ALIGNED.some((t) => editor.isActive(t, { align: v })), () => ALIGNED.reduce((c, t) => c.updateAttributes(t, { align: v }), editor.chain().focus()).run(), label)}</span>
          ))}
          <i className="sep" />
          {tb("H1", editor.isActive("heading", { level: 1 }), () => editor.chain().focus().toggleHeading({ level: 1 }).run())}
          {tb("H2", editor.isActive("heading", { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run())}
          {tb("H3", editor.isActive("heading", { level: 3 }), () => editor.chain().focus().toggleHeading({ level: 3 }).run())}
          {tb("•", editor.isActive("bulletList"), () => editor.chain().focus().toggleBulletList().run(), "Lista")}
          {tb("1.", editor.isActive("orderedList"), () => editor.chain().focus().toggleOrderedList().run(), "Lista numerada")}
          {tb("☑", editor.isActive("taskList"), () => editor.chain().focus().toggleTaskList().run(), "Lista de tarefas")}
          {tb("❝", editor.isActive("blockquote"), () => editor.chain().focus().toggleBlockquote().run(), "Citação")}
          {tb("{ }", editor.isActive("codeBlock"), () => editor.chain().focus().toggleCodeBlock().run(), "Bloco de código")}
          <label className="tbl" title="Inserir imagem">
            🖼
            <input type="file" accept="image/*" multiple hidden onChange={(e) => (takeImages(e.target.files), (e.target.value = ""))} />
          </label>
          {tb("Σ", false, () => setMath({ kind: "block", pos: null, latex: "" }), "Fórmula LaTeX")}
          <i className="sep" />
          {editor.isActive("codeBlock") && (
            <select aria-label="Linguagem" value={editor.getAttributes("codeBlock").language ?? ""} onChange={(e) => editor.chain().focus().updateAttributes("codeBlock", { language: e.target.value || null }).run()}>
              <option value="">auto</option>
              {LANGS.map((l) => <option key={l}>{l}</option>)}
            </select>
          )}
          {editor.isActive("table") && (
            <>
              {tb("+ linha", false, () => editor.chain().focus().addRowAfter().scrollIntoView().run())}
              {tb("+ coluna", false, () => editor.chain().focus().addColumnAfter().run())}
              {tb("− linha", false, () => editor.chain().focus().deleteRow().run())}
              {tb("− coluna", false, () => editor.chain().focus().deleteColumn().run())}
              {tb("🗑 tabela", false, () => editor.chain().focus().deleteTable().run())}
            </>
          )}
          {editor.isActive("callout") && (
            <>
              {COLORS.map((c) => (
                <button key={c} className={`sw mini c-${c}`} aria-label={"Cor " + c} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().updateAttributes("callout", { color: c }).run()} />
              ))}
              {tb(editor.getAttributes("callout").emoji, false, () => {
                const cur = CALLOUT_EMOJIS.indexOf(editor.getAttributes("callout").emoji);
                editor.chain().focus().updateAttributes("callout", { emoji: CALLOUT_EMOJIS[(cur + 1) % CALLOUT_EMOJIS.length] }).run();
              }, "Trocar emoji")}
            </>
          )}
          <span className="grow" />
          {tb("↓ .md", false, exportMd, "Exportar como Markdown")}
          <label className="tbl" title="Importar Markdown">
            ↑ .md
            <input type="file" accept=".md,.markdown,.txt,text/markdown" hidden onChange={(e) => (void importMd(e.target.files?.[0]), (e.target.value = ""))} />
          </label>
        </div>
      )}
      <EditorContent editor={editor} className="editor" />
      {menu && <SuggestMenu items={itemsFor(menu.kind, menu.query)} index={idx} rect={menu.rect} onPick={menu.command} />}
      {math && <MathDialog key={String(math.pos) + math.kind} target={math} onSave={saveMath} onDelete={deleteMath} onClose={() => setMath(null)} />}
    </div>
  );
}
