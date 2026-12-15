import type { Editor, Range } from "@tiptap/core";
import type { Item } from "./extensions";

/** math: abre o diálogo de fórmula. subpage: cria uma subpágina e devolve o id. newSync: cria um bloco sincronizado vazio e devolve o id. syncs: blocos sincronizados que já existem. */
export type Actions = { math: (kind: "block" | "inline") => void; subpage: () => string; newSync: () => string; syncs: { id: string; label: string }[] };

const p = (text = "") => ({ type: "paragraph", content: text ? [{ type: "text", text }] : undefined });
const h = (level: number, text: string) => ({ type: "heading", attrs: { level }, content: [{ type: "text", text }] });
const bullets = (...t: string[]) => ({ type: "bulletList", content: t.map((x) => ({ type: "listItem", content: [p(x)] })) });
const todos = (...t: string[]) => ({ type: "taskList", content: t.map((x) => ({ type: "taskItem", attrs: { checked: false }, content: [p(x)] })) });
const note = (text: string) => ({ type: "callout", attrs: { color: "lilac", emoji: "💡" }, content: [p(text)] });
const cut = (e: Editor, r: Range) => e.chain().focus().deleteRange(r);

/** Modelos do "/template". */
const TEMPLATES: [string, object[]][] = [
  ["Anotação de aula", [h(2, "Aula: tema"), p(), h(3, "Pontos principais"), bullets("", ""), h(3, "Dúvidas"), bullets(""), h(3, "Para revisar"), todos("")]],
  ["Resumo de prova", [h(2, "Resumo da prova"), note("Matéria, data e conteúdo cobrado"), h(3, "Conceitos"), bullets("", ""), h(3, "Fórmulas"), p(), h(3, "Checklist"), todos("Refazer exercícios", "Revisar erros")]],
  ["Reunião", [h(2, "Reunião"), p("Data e participantes"), h(3, "Pauta"), bullets("", ""), h(3, "Decisões"), bullets(""), h(3, "Próximos passos"), todos("")]],
];

/** Blocos do menu "/". `cmd` é o comando digitado (ex.: /h1). `run` já recebe o texto "/algo" a apagar (range). */
export const blockItems = (a: Actions): Item[] => [
  { label: "Texto", hint: "parágrafo", cmd: "texto", run: (e, r) => cut(e, r).setParagraph().run() },
  { label: "Título 1", hint: "#", cmd: "h1", run: (e, r) => cut(e, r).setHeading({ level: 1 }).run() },
  { label: "Título 2", hint: "##", cmd: "h2", run: (e, r) => cut(e, r).setHeading({ level: 2 }).run() },
  { label: "Título 3", hint: "###", cmd: "h3", run: (e, r) => cut(e, r).setHeading({ level: 3 }).run() },
  {
    label: "Página",
    hint: "criar subpágina",
    cmd: "pagina",
    run: (e, r) => {
      const id = a.subpage();
      cut(e, r).insertContent([{ type: "pageRef", attrs: { id, title: "Sem título" } }, { type: "text", text: " " }]).run();
    },
  },
  { label: "Lista com marcadores", hint: "-", cmd: "lista", run: (e, r) => cut(e, r).toggleBulletList().run() },
  { label: "Lista numerada", hint: "1.", cmd: "numerada", run: (e, r) => cut(e, r).toggleOrderedList().run() },
  { label: "Lista de tarefas", hint: "[ ]", cmd: "todo", run: (e, r) => cut(e, r).toggleTaskList().run() },
  {
    label: "Lista recolhível",
    hint: "toggle",
    cmd: "toggle",
    run: (e, r) =>
      cut(e, r)
        .insertContent({ type: "details", content: [{ type: "detailsSummary", content: [{ type: "text", text: "Toggle" }] }, { type: "detailsContent", content: [p()] }] })
        .run(),
  },
  { label: "Citação", hint: ">", cmd: "citacao", run: (e, r) => cut(e, r).setBlockquote().run() },
  { label: "Divisor", hint: "---", cmd: "divisor", run: (e, r) => cut(e, r).setHorizontalRule().run() },
  { label: "Callout", hint: "caixa de destaque", cmd: "callout", run: (e, r) => cut(e, r).insertContent({ type: "callout", attrs: { color: "lilac", emoji: "💡" }, content: [p()] }).run() },
  { label: "Tabela simples", hint: "3×3", cmd: "tabela", run: (e, r) => cut(e, r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { label: "Link para página", hint: "[[", cmd: "link", run: (e, r) => cut(e, r).insertContent("[[").run() },
  { label: "Código", hint: "```", cmd: "codigo", run: (e, r) => cut(e, r).setCodeBlock().run() },
  { label: "Equação matemática", hint: "LaTeX", cmd: "latex", run: (e, r) => (cut(e, r).run(), a.math("block")) },
  { label: "Fórmula na linha", hint: "$LaTeX$", cmd: "inline", run: (e, r) => (cut(e, r).run(), a.math("inline")) },
  { label: "Sumário", hint: "índice automático de títulos", cmd: "sumario", run: (e, r) => cut(e, r).insertContent({ type: "toc" }).run() },
  { label: "Botão", hint: "abre uma tela, página ou link", cmd: "botao", run: (e, r) => cut(e, r).insertContent({ type: "botao" }).run() },
  { label: "Bloco sincronizado (novo)", hint: "reutilizar entre páginas", cmd: "sync", run: (e, r) => cut(e, r).insertContent({ type: "syncBlock", attrs: { sid: a.newSync() } }).run() },
  ...a.syncs.map((s) => ({ label: `Bloco sincronizado: ${s.label}`, hint: "já existente", cmd: "sync", run: (e: Editor, r: Range) => cut(e, r).insertContent({ type: "syncBlock", attrs: { sid: s.id } }).run() })),
  { label: "Breadcrumb", hint: "caminho da página", cmd: "breadcrumb", run: (e, r) => cut(e, r).insertContent({ type: "breadcrumb" }).run() },
  ...[2, 3, 4, 5].map((n) => ({
    label: `${n} colunas`,
    hint: "layout dividido",
    cmd: `${n}col`,
    run: (e: Editor, r: Range) => cut(e, r).insertContent({ type: "columns", content: Array.from({ length: n }, () => ({ type: "column", content: [p()] })) }).run(),
  })),
  ...[1, 2, 3].map((n) => ({
    label: `Título recolhível ${n}`,
    hint: "título expansível",
    cmd: `toggleh${n}`,
    run: (e: Editor, r: Range) =>
      cut(e, r)
        .insertContent({ type: "details", attrs: { level: n }, content: [{ type: "detailsSummary", content: [{ type: "text", text: `Título ${n}` }] }, { type: "detailsContent", content: [p()] }] })
        .run(),
  })),
  { label: "Mermaid", hint: "diagrama a partir de código", cmd: "mermaid", run: (e, r) => cut(e, r).insertContent({ type: "mermaid" }).run() },
  { label: "Abas", hint: "conteúdo em abas", cmd: "abas", run: (e, r) => cut(e, r).insertContent({ type: "tabs", content: [1, 2].map((i) => ({ type: "tab", attrs: { title: `Aba ${i}` }, content: [p()] })) }).run() },
  ...TEMPLATES.map(([name, content]) => ({ label: `Template: ${name}`, hint: "blocos prontos", cmd: "template", run: (e: Editor, r: Range) => cut(e, r).insertContent(content).run() })),
];

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Filtra o menu pelo que foi digitado depois da "/": casa com o nome, a dica e o comando. */
export const matchItems = (items: Item[], query: string) => {
  const q = norm(query);
  return items.filter((i) => norm(`${i.label} ${i.hint ?? ""} ${i.cmd ?? ""}`).includes(q));
};
