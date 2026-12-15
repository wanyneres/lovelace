import { Extension, Node, mergeAttributes, type Editor, type Range } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import Suggestion, { type SuggestionOptions } from "@tiptap/suggestion";
import { PluginKey } from "@tiptap/pm/state";
import { Details, DetailsContent, DetailsSummary } from "@tiptap/extension-details";
import { useStore } from "../store";

/** Atributo do nó guardado no HTML como `data-*` (evita o `id` padrão do TipTap). */
export const attr = (key: string, name: string, fallback = "") => ({
  default: fallback,
  parseHTML: (el: HTMLElement) => el.getAttribute(name) ?? fallback,
  renderHTML: (a: Record<string, string>) => ({ [name]: a[key] }),
});

/** Bloco de destaque com cor e emoji (as cores são as mesmas `c-<cor>` do resto do app). */
export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes: () => ({ color: attr("color", "data-color", "lilac"), emoji: attr("emoji", "data-emoji", "💡") }),
  parseHTML: () => [{ tag: "div[data-callout]" }],
  renderHTML: ({ node, HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-callout": "", class: `callout c-${node.attrs.color}` }), 0],
  renderMarkdown: (node, h) => h.renderChildren(node.content ?? [], "\n\n").split("\n").map((l: string, i: number) => `> ${i === 0 ? node.attrs?.emoji + " " : ""}${l}`).join("\n"),
});

/** 2 a 5 colunas lado a lado; cada coluna aceita qualquer bloco. */
export const Columns = Node.create({
  name: "columns",
  group: "block",
  content: "column{2,5}",
  isolating: true,
  parseHTML: () => [{ tag: "div[data-columns]" }],
  renderHTML: () => ["div", { "data-columns": "", class: "columns" }, 0],
  // shortcut: no Markdown as colunas viram blocos em sequência; não voltam como colunas ao importar.
  renderMarkdown: (node, h) => h.renderChildren(node.content ?? [], "\n\n"),
});
export const Column = Node.create({
  name: "column",
  content: "block+",
  isolating: true,
  parseHTML: () => [{ tag: "div[data-column]" }],
  renderHTML: () => ["div", { "data-column": "", class: "column" }, 0],
  renderMarkdown: (node, h) => h.renderChildren(node.content ?? [], "\n\n"),
});

function PageRefView({ node, extension }: NodeViewProps) {
  const page = useStore((s) => s.pages.find((p) => p.id === node.attrs.id));
  const emoji = page?.icon.kind === "emoji" ? page.icon.value : "📄";
  return (
    <NodeViewWrapper as="span" className={"page-ref" + (page ? "" : " broken")} onClick={() => page && extension.options.open(page.id)}>
      {emoji} {page ? page.title || "Sem título" : (node.attrs.title || "página removida")}
    </NodeViewWrapper>
  );
}

/** Link para outra página. Mostra o título atual da página (não o de quando foi inserido). */
export const PageRef = Node.create<{ open: (id: string) => void }>({
  name: "pageRef",
  group: "inline",
  inline: true,
  atom: true,
  addOptions: () => ({ open: () => {} }),
  addAttributes: () => ({ id: attr("id", "data-page-ref"), title: attr("title", "data-title") }),
  parseHTML: () => [{ tag: "a[data-page-ref]" }],
  renderHTML: ({ node, HTMLAttributes }) => ["a", mergeAttributes(HTMLAttributes, { class: "page-ref" }), node.attrs.title || "página"],
  renderText: ({ node }) => `[[${node.attrs.title}]]`,
  renderMarkdown: (node) => `[[${node.attrs?.title ?? ""}]]`,
  addNodeView: () => ReactNodeViewRenderer(PageRefView),
});

/** Item do menu "/" ou "[[". */
export type Item = { label: string; hint?: string; cmd?: string; run: (editor: Editor, range: Range) => void };

/** Liga o plugin de sugestão do TipTap a um menu React (ver `Pagina.tsx`). */
export const suggestionExtension = (name: string, char: string, options: Omit<SuggestionOptions<Item, Item>, "editor" | "char" | "pluginKey">) =>
  Extension.create({
    name,
    addProseMirrorPlugins() {
      return [Suggestion<Item, Item>({ editor: this.editor, pluginKey: new PluginKey(name), char, command: ({ editor, range, props }) => props.run(editor, range), ...options })];
    },
  });

// Toggle: o Markdown padrão vira ":::details"; aqui sai como <details> (HTML válido em Markdown).
export const ToggleBlock = Details.extend({
  // level 1–3: toggle com aparência de título (0 = toggle comum).
  addAttributes() {
    return { ...this.parent?.(), level: { default: 0, parseHTML: (el: HTMLElement) => Number(el.getAttribute("data-level")) || 0, renderHTML: (a: Record<string, number>) => (a.level ? { "data-level": a.level } : {}) } };
  },
  renderMarkdown: (node, h) => {
    const [summary, ...body] = node.content ?? [];
    return `<details>\n<summary>${h.renderChildren(summary?.content ?? [])}</summary>\n\n${h.renderChildren(body.flatMap((b) => b.content ?? []), "\n\n")}\n\n</details>`;
  },
});
export { DetailsContent, DetailsSummary };
