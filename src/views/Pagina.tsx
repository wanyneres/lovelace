import { useEffect, useRef, useState, type DragEvent } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { removePage, updatePage, useStore } from "../store";
import { COLORS, type Nav, type Page } from "../types";
import { ConfirmButton, IconView, Popover, coverStyle, readImage } from "../ui";

const EMOJIS = ["📚", "🧠", "✏️", "🌸", "⭐", "🎧", "🔬", "💡", "📝", "🌙", "🍀", "☕", "📐", "🏭", "🎨", "🧪", "💻", "🌍", "🎵", "🔥", "🦋", "🍓", "🐱", "🚀"];

export default function PageView({ id, nav }: { id: string; nav: Nav }) {
  const page = useStore((s) => s.pages.find((p) => p.id === id));
  if (!page) return <div className="empty">Página não encontrada.</div>;
  return <PageEditor key={page.id} page={page} nav={nav} />;
}

function PageEditor({ page, nav }: { page: Page; nav: Nav }) {
  const subject = useStore((s) => s.subjects.find((x) => x.id === page.subjectId));
  const [pop, setPop] = useState<null | "cover" | "icon">(null);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(page.content);

  const editor = useEditor({
    extensions: [StarterKit, Placeholder.configure({ placeholder: "Escreva suas anotações…" })],
    content: page.content,
    onUpdate: ({ editor }) => {
      latest.current = editor.getHTML();
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => updatePage(page.id, { content: latest.current }), 400);
    },
  });

  // Ao sair da página, grava o que ainda estava no "debounce".
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      if (latest.current !== page.content) updatePage(page.id, { content: latest.current });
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
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    void pickCover(e.dataTransfer.files[0]);
  };

  const tb = (label: string, active: boolean, run: () => void) => (
    <button className={active ? "on" : ""} onMouseDown={(e) => e.preventDefault()} onClick={run}>
      {label}
    </button>
  );

  return (
    <div className="page">
      <div className="crumbs">
        <button className="ghost" onClick={() => subject && nav({ name: "materia", id: subject.id, view: "galeria" })}>
          ← {subject?.name ?? "Matérias"}
        </button>
        <ConfirmButton
          label="Excluir página"
          onConfirm={() => {
            removePage(page.id);
            nav(subject ? { name: "materia", id: subject.id, view: "galeria" } : { name: "hoje" });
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
          {tb("B", editor.isActive("bold"), () => editor.chain().focus().toggleBold().run())}
          {tb("I", editor.isActive("italic"), () => editor.chain().focus().toggleItalic().run())}
          {tb("H2", editor.isActive("heading", { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run())}
          {tb("•", editor.isActive("bulletList"), () => editor.chain().focus().toggleBulletList().run())}
          {tb("1.", editor.isActive("orderedList"), () => editor.chain().focus().toggleOrderedList().run())}
          {tb("❝", editor.isActive("blockquote"), () => editor.chain().focus().toggleBlockquote().run())}
        </div>
      )}
      <EditorContent editor={editor} className="editor" />
    </div>
  );
}
