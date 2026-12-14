import type { Editor, Range } from "@tiptap/core";
import type { Item } from "./extensions";

export type Actions = { math: (kind: "block" | "inline") => void };

const p = (text = "") => ({ type: "paragraph", content: text ? [{ type: "text", text }] : undefined });
const cut = (e: Editor, r: Range) => e.chain().focus().deleteRange(r);

/** Blocos do menu "/". `run` já recebe o texto "/algo" a apagar (range). */
export const blockItems = (a: Actions): Item[] => [
  { label: "Texto", hint: "parágrafo", run: (e, r) => cut(e, r).setParagraph().run() },
  { label: "Título 1", hint: "#", run: (e, r) => cut(e, r).setHeading({ level: 1 }).run() },
  { label: "Título 2", hint: "##", run: (e, r) => cut(e, r).setHeading({ level: 2 }).run() },
  { label: "Título 3", hint: "###", run: (e, r) => cut(e, r).setHeading({ level: 3 }).run() },
  { label: "Lista com marcadores", hint: "-", run: (e, r) => cut(e, r).toggleBulletList().run() },
  { label: "Lista numerada", hint: "1.", run: (e, r) => cut(e, r).toggleOrderedList().run() },
  { label: "Lista de tarefas", hint: "[ ]", run: (e, r) => cut(e, r).toggleTaskList().run() },
  { label: "Citação", hint: ">", run: (e, r) => cut(e, r).setBlockquote().run() },
  { label: "Código", hint: "```", run: (e, r) => cut(e, r).setCodeBlock().run() },
  { label: "Tabela", hint: "3×3", run: (e, r) => cut(e, r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  {
    label: "Toggle",
    hint: "bloco que abre e fecha",
    run: (e, r) =>
      cut(e, r)
        .insertContent({ type: "details", content: [{ type: "detailsSummary", content: [{ type: "text", text: "Toggle" }] }, { type: "detailsContent", content: [p()] }] })
        .run(),
  },
  ...[2, 3, 4].map((n) => ({
    label: `${n} colunas`,
    hint: "lado a lado",
    run: (e: Editor, r: Range) => cut(e, r).insertContent({ type: "columns", content: Array.from({ length: n }, () => ({ type: "column", content: [p()] })) }).run(),
  })),
  { label: "Destaque", hint: "caixa colorida", run: (e, r) => cut(e, r).insertContent({ type: "callout", attrs: { color: "lilac", emoji: "💡" }, content: [p()] }).run() },
  { label: "Fórmula (bloco)", hint: "LaTeX", run: (e, r) => (cut(e, r).run(), a.math("block")) },
  { label: "Fórmula (na linha)", hint: "$LaTeX$", run: (e, r) => (cut(e, r).run(), a.math("inline")) },
  { label: "Divisor", hint: "---", run: (e, r) => cut(e, r).setHorizontalRule().run() },
  { label: "Link para página", hint: "[[", run: (e, r) => cut(e, r).insertContent("[[").run() },
];

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
