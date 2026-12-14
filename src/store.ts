import { useSyncExternalStore } from "react";
import { COLORS, type ClassBlock, type Page, type Prefs, type State, type Status, type Task } from "./types";

// shortcut: persistência em localStorage (≈5 MB), upgrade para SQLite/arquivos quando passar disso.
const KEY = "estudo:v1";

export const uid = () => crypto.randomUUID();

function seed(): State {
  const now = Date.now();
  return {
    subjects: [
      { id: "s1", name: "Matemática", color: "lilac" },
      { id: "s2", name: "História", color: "peach" },
      { id: "s3", name: "Inglês", color: "rose" },
      { id: "s4", name: "Programação", color: "sky" },
    ],
    pages: [
      { id: "p1", subjectId: "s1", title: "Funções do 2º grau", tag: "Aula", icon: { kind: "emoji", value: "📐" }, cover: { kind: "color", value: "lilac" }, content: "<h2>O que é</h2><p>Escreva suas anotações aqui.</p>", updatedAt: now },
      { id: "p2", subjectId: "s1", title: "Resumo da prova", tag: "Resumo", icon: { kind: "emoji", value: "📝" }, cover: { kind: "color", value: "mint" }, content: "", updatedAt: now - 1 },
      { id: "p3", subjectId: "s2", title: "Revolução Industrial", tag: "Aula", icon: { kind: "emoji", value: "🏭" }, cover: { kind: "color", value: "peach" }, content: "", updatedAt: now - 2 },
    ],
    tasks: [
      { id: "t1", subjectId: "s1", title: "Lista de exercícios 3", tag: "Exercício", status: "todo" },
      { id: "t2", subjectId: "s1", title: "Ler capítulo 4", tag: "Leitura", status: "todo" },
      { id: "t3", subjectId: "s1", title: "Resumo da Aula 07", tag: "Resumo", status: "doing" },
      { id: "t4", subjectId: "s1", title: "Flashcards da Aula 06", tag: "Revisão", status: "review" },
      { id: "t5", subjectId: "s1", title: "Plano da matéria", tag: "Visão geral", status: "done" },
    ],
    classes: [
      { id: "c1", subjectId: "s1", title: "Matemática", kind: "aula", day: 0, start: 8, end: 10, room: "Sala B2" },
      { id: "c2", subjectId: "s4", title: "Programação", kind: "aula", day: 1, start: 10, end: 12, room: "Laboratório" },
      { id: "c3", subjectId: null, title: "Bloco de estudo", kind: "estudo", day: 1, start: 14, end: 16, room: "Revisão" },
      { id: "c4", subjectId: "s3", title: "Inglês", kind: "aula", day: 2, start: 16, end: 18, room: "Online" },
    ],
    prefs: { theme: "auto", font: "Nunito" },
  };
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...seed(), ...JSON.parse(raw) };
  } catch {
    /* dados corrompidos: volta ao exemplo */
  }
  return seed();
}

let state: State = load();
const subs = new Set<() => void>();

function set(fn: (s: State) => State) {
  state = fn(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    alert("Sem espaço para salvar. Use imagens menores ou apague capas antigas.");
  }
  subs.forEach((f) => f());
}

/** Use só seletores que devolvem partes existentes do estado (sem criar objetos novos). */
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => sel(state),
  );
}

// ---------- ações ----------
export const addSubject = (name: string) =>
  set((s) => ({ ...s, subjects: [...s.subjects, { id: uid(), name, color: COLORS[s.subjects.length % COLORS.length] }] }));

export const removeSubject = (id: string) =>
  set((s) => ({
    ...s,
    subjects: s.subjects.filter((x) => x.id !== id),
    pages: s.pages.filter((x) => x.subjectId !== id),
    tasks: s.tasks.filter((x) => x.subjectId !== id),
    classes: s.classes.filter((x) => x.subjectId !== id),
  }));

export function addPage(subjectId: string): string {
  const id = uid();
  set((s) => {
    const color = s.subjects.find((x) => x.id === subjectId)?.color ?? "lilac";
    const page: Page = { id, subjectId, title: "Sem título", tag: "Aula", icon: { kind: "emoji", value: "📄" }, cover: { kind: "color", value: color }, content: "", updatedAt: Date.now() };
    return { ...s, pages: [page, ...s.pages] };
  });
  return id;
}

export const updatePage = (id: string, patch: Partial<Page>) =>
  set((s) => ({ ...s, pages: s.pages.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p)) }));

export const removePage = (id: string) => set((s) => ({ ...s, pages: s.pages.filter((p) => p.id !== id) }));

export const addTask = (subjectId: string, status: Status, title: string) =>
  set((s) => ({ ...s, tasks: [...s.tasks, { id: uid(), subjectId, title, tag: "Tarefa", status }] }));

export const removeTask = (id: string) => set((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));

/** Move o card para a coluna `status`, antes de `beforeId` (ou no fim da lista, se null). */
export const moveTask = (id: string, status: Status, beforeId: string | null) =>
  set((s) => {
    const t = s.tasks.find((x) => x.id === id);
    if (!t) return s;
    const rest = s.tasks.filter((x) => x.id !== id);
    const i = beforeId ? rest.findIndex((x) => x.id === beforeId) : -1;
    const moved: Task = { ...t, status };
    if (i < 0) rest.push(moved);
    else rest.splice(i, 0, moved);
    return { ...s, tasks: rest };
  });

export const addClass = (b: Omit<ClassBlock, "id">) => set((s) => ({ ...s, classes: [...s.classes, { ...b, id: uid() }] }));
export const removeClass = (id: string) => set((s) => ({ ...s, classes: s.classes.filter((c) => c.id !== id) }));
export const setPrefs = (p: Partial<Prefs>) => set((s) => ({ ...s, prefs: { ...s.prefs, ...p } }));

/** Devolve o bloco que bate de horário com `b` no mesmo dia, se houver. */
export const findConflict = (classes: ClassBlock[], b: Pick<ClassBlock, "day" | "start" | "end">) =>
  classes.find((c) => c.day === b.day && b.start < c.end && c.start < b.end);
