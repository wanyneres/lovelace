import { useSyncExternalStore } from "react";
import { isoDay } from "./insights";
import { KINDS } from "./estagio";
import { migrateWorkspaces } from "./looks";
import { COLORS, type ClassBlock, type Exam, type Exercise, INTERN_SUBJECT, type InternEntry, type InternProject, type Internship, type IraCourse, type Look, type Page, type PlanItem, type Prefs, type Profile, type Semester, type Star, type State, type Status, type Task, type WidgetCfg, type Workspace } from "./types";

// shortcut: persistência em localStorage (≈5 MB), upgrade para SQLite/arquivos quando passar disso.
const KEY = "estudo:v1";

export const uid = () => crypto.randomUUID();

const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return isoDay(d);
};

function seed(): State {
  const now = Date.now();
  return {
    subjects: [
      { id: "s1", name: "Matemática", color: "lilac" },
      { id: "s2", name: "História", color: "peach" },
      { id: "s3", name: "Inglês", color: "rose" },
      { id: "s4", name: "Programação", color: "sky" },
      { id: "s5", name: "Git e GitHub", color: "mint", kind: "conhecimento" },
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
    exams: [
      { id: "e1", subjectId: "s1", title: "Prova 1", date: inDays(6) },
      { id: "e2", subjectId: "s2", title: "Seminário", date: inDays(13) },
    ],
    logs: [],
    semester: { name: "Semestre atual", start: inDays(-35), end: inDays(84), passGrade: 6 },
    plan: [],
    exercises: [],
    stars: [],
    iraCourses: [],
    internship: { company: "", role: "", supervisor: "", start: "", end: "" },
    internLog: [],
    internProjects: [],
    syncBlocks: [],
    profile: { photo: "", name: "", nickname: "", birthday: "", city: "", pronouns: "", bio: "", university: "", course: "", term: "", graduation: "", interests: "", interning: false, github: "", linkedin: "", site: "" },
    prefs: { weeklyGoal: 600 },
    ...migrateWorkspaces({}),
  };
}

/** Completa um documento salvo (por versões antigas do app ou vindo da nuvem) com os campos novos. Lixo vira o exemplo. */
export function hydrate(saved: unknown): State {
  const base = seed();
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return base;
  const sv = saved as Partial<State> & { prefs?: Partial<Prefs> };
  // `prefs` e `semester` são mesclados campo a campo; tema e fonte antigos (em `prefs`) viram o primeiro espaço de trabalho.
  return { ...base, ...sv, internship: { ...base.internship, ...sv.internship }, profile: { ...base.profile, ...sv.profile }, prefs: { ...base.prefs, ...sv.prefs }, semester: { ...base.semester, ...sv.semester }, ...migrateWorkspaces(sv as Parameters<typeof migrateWorkspaces>[0]) };
}

/** Cópia salva neste aparelho: o estado e o momento (ms) da última alteração. */
export function readCache(k: string): { state: State; at: number } | null {
  try {
    const raw = localStorage.getItem(k);
    if (!raw) return null;
    return { state: hydrate(JSON.parse(raw)), at: Number(localStorage.getItem(k + ":at")) || 0 };
  } catch {
    return null; // dados corrompidos
  }
}
export const clearCache = (k: string) => (localStorage.removeItem(k), localStorage.removeItem(k + ":at"), localStorage.removeItem(k + ":base"));

// `key` = onde gravar neste aparelho. Sem contas é a chave antiga; com contas, uma por pessoa; null = ninguém logado (não grava nada).
let key: string | null = KEY;
let state: State = readCache(KEY)?.state ?? seed();
let changedAt = readCache(KEY)?.at ?? 0;
const subs = new Set<() => void>();
const changeSubs = new Set<() => void>();

function persist() {
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem(key + ":at", String(changedAt));
  } catch {
    alert("Sem espaço para salvar. Use imagens menores ou apague capas antigas.");
  }
}

function set(fn: (s: State) => State) {
  state = fn(state);
  changedAt = Date.now();
  persist();
  subs.forEach((f) => f());
  changeSubs.forEach((f) => f());
}

export const getState = () => state;
export const getChangedAt = () => changedAt;
export const freshState = seed;
/** Avisa quando o USUÁRIO altera algo (não quando o estado é trocado por `bindStorage`). */
export const onLocalChange = (f: () => void) => (changeSubs.add(f), () => void changeSubs.delete(f));
/** Troca o estado inteiro (login, logout) e passa a gravar em `k`. */
export function bindStorage(k: string | null, next: State, at: number) {
  key = k;
  state = next;
  changedAt = at;
  persist();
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
export const addSubject = (name: string, kind: "disciplina" | "conhecimento" = "disciplina") =>
  set((s) => ({ ...s, subjects: [...s.subjects, { id: uid(), name, color: COLORS[s.subjects.length % COLORS.length], kind }] }));
/** Move a matéria entre Disciplinas e Conhecimentos (nada do conteúdo muda). */
export const setSubjectKind = (id: string, kind: "disciplina" | "conhecimento") => set((s) => ({ ...s, subjects: s.subjects.map((x) => (x.id === id ? { ...x, kind } : x)) }));

export const removeSubject = (id: string) =>
  set((s) => ({
    ...s,
    subjects: s.subjects.filter((x) => x.id !== id),
    pages: s.pages.filter((x) => x.subjectId !== id),
    tasks: s.tasks.filter((x) => x.subjectId !== id),
    classes: s.classes.filter((x) => x.subjectId !== id),
    exams: s.exams.filter((x) => x.subjectId !== id),
    logs: s.logs.filter((x) => x.subjectId !== id),
    exercises: s.exercises.filter((x) => x.subjectId !== id),
    stars: s.stars.map((x) => (x.subjectId === id ? { ...x, subjectId: null } : x)), // a estrela fica, no céu aberto
    plan: s.plan.filter((x) => x.subjectId !== id),
  }));

export function addPage(subjectId: string, parent?: string): string {
  const id = uid();
  set((s) => {
    const color = s.subjects.find((x) => x.id === subjectId)?.color ?? "lilac";
    const page: Page = { id, subjectId, title: "Sem título", tag: "Aula", icon: { kind: "emoji", value: "📄" }, cover: { kind: "color", value: color }, content: "", updatedAt: Date.now(), ...(parent ? { parent } : {}) };
    return { ...s, pages: [page, ...s.pages] };
  });
  return id;
}

export const updatePage = (id: string, patch: Partial<Page>) =>
  set((s) => ({ ...s, pages: s.pages.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p)) }));

export const setSyncBlock = (id: string, html: string) =>
  set((s) => ({ ...s, syncBlocks: s.syncBlocks.some((b) => b.id === id) ? s.syncBlocks.map((b) => (b.id === id ? { id, html } : b)) : [...s.syncBlocks, { id, html }] }));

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

export const setTaskDue = (id: string, due: string | undefined) =>
  set((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, due } : t)) }));

export const addExam = (subjectId: string, title: string, date: string, extra: Pick<Exam, "kind" | "weight"> = {}) =>
  set((s) => ({ ...s, exams: [...s.exams, { id: uid(), subjectId, title, date, ...extra }] }));
export const updateExam = (id: string, patch: Partial<Exam>) =>
  set((s) => ({ ...s, exams: s.exams.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));

export const setSemester = (patch: Partial<Semester>) => set((s) => ({ ...s, semester: { ...s.semester, ...patch } }));

/** Troca as sessões futuras ainda não feitas pelas novas; o que já passou ou foi feito fica. */
export const replacePlan = (from: string, items: Omit<PlanItem, "id">[]) =>
  set((s) => ({
    ...s,
    plan: [...s.plan.filter((p) => p.done || p.date < from), ...items.map((p) => ({ ...p, id: uid() }))],
  }));
export const removePlanItem = (id: string) => set((s) => ({ ...s, plan: s.plan.filter((p) => p.id !== id) }));
/** Marca a sessão como feita (registra o tempo no estudo) ou desfaz (remove o registro). */
export const togglePlanDone = (id: string, today: string) =>
  set((s) => {
    const p = s.plan.find((x) => x.id === id);
    if (!p) return s;
    if (p.done)
      return { ...s, logs: s.logs.filter((l) => l.id !== p.logId), plan: s.plan.map((x) => (x.id === id ? { ...x, done: false, logId: undefined } : x)) };
    const logId = uid();
    const minutes = Math.round((p.end - p.start) * 60);
    return {
      ...s,
      logs: [...s.logs, { id: logId, subjectId: p.subjectId, minutes, date: p.date < today ? p.date : today }],
      plan: s.plan.map((x) => (x.id === id ? { ...x, done: true, logId } : x)),
    };
  });
export const removeExam = (id: string) => set((s) => ({ ...s, exams: s.exams.filter((e) => e.id !== id) }));

export const addLog = (subjectId: string | null, minutes: number, date: string) =>
  set((s) => ({ ...s, logs: [...s.logs, { id: uid(), subjectId, minutes, date }] }));

/** Registra exercícios do dia. Valores inválidos são ajustados: done ≥ 1 e 0 ≤ correct ≤ done. */
export const addExercises = (subjectId: string | null, date: string, done: number, correct: number) => {
  const n = Math.max(1, Math.floor(done) || 0);
  const ok = Math.min(n, Math.max(0, Math.floor(correct) || 0));
  set((s) => ({ ...s, exercises: [...s.exercises, { id: uid(), subjectId, date, done: n, correct: ok } satisfies Exercise] }));
};
export const removeExercise = (id: string) => set((s) => ({ ...s, exercises: s.exercises.filter((e) => e.id !== id) }));

/** Acende uma estrela. Devolve o id, ou null se o nome é vazio ou a origem automática já tem estrela. */
export function addStar(name: string, subjectId: string | null, src?: string, dark?: boolean): string | null {
  const n = name.trim().slice(0, 80);
  if (!n || (src && state.stars.some((x) => x.src === src))) return null;
  const id = uid();
  set((s) => ({ ...s, stars: [...s.stars, { id, name: n, subjectId, at: Date.now(), ...(src ? { src } : {}), ...(dark ? { dark: true } : {}) }] }));
  return id;
}
export const removeStar = (id: string) =>
  set((s) => ({ ...s, stars: s.stars.filter((x) => x.id !== id).map((x) => (x.needs?.includes(id) ? { ...x, needs: x.needs.filter((n) => n !== id) } : x)) }));
const patchStar = (id: string, p: Partial<Star>) => set((s) => ({ ...s, stars: s.stars.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
/** A lacuna foi aprendida: a estrela apagada acende. */
export const learnStar = (id: string) => patchStar(id, { dark: false, learnedAt: Date.now() });
/** Revisão feita: zera a contagem de dias e guarda como foi (1 difícil, 3 dominado). */
export const reviewStar = (id: string, conf: 1 | 2 | 3) => patchStar(id, { conf, reviewedAt: Date.now() });
/** "Para entender `id`, preciso de `text`": liga a uma estrela de mesmo nome ou cria uma estrela apagada na mesma matéria. */
export function addPrereq(id: string, text: string): boolean {
  const n = text.trim().slice(0, 80);
  const me = state.stars.find((x) => x.id === id);
  if (!me || !n || n.toLowerCase() === me.name.trim().toLowerCase()) return false;
  const hit = state.stars.find((x) => x.id !== id && x.name.trim().toLowerCase() === n.toLowerCase());
  if (hit?.needs?.includes(id)) return false; // evita o par A↔B; ciclos maiores o diagnóstico tolera
  if (hit && me.needs?.includes(hit.id)) return false;
  const need = hit?.id ?? uid();
  set((s) => ({
    ...s,
    stars: [
      ...s.stars.map((x) => (x.id === id ? { ...x, needs: [...(x.needs ?? []), need] } : x)),
      ...(hit ? [] : [{ id: need, name: n, subjectId: me.subjectId, at: Date.now(), dark: true } satisfies Star]),
    ],
  }));
  return true;
}
export const removePrereq = (id: string, need: string) =>
  set((s) => ({ ...s, stars: s.stars.map((x) => (x.id === id ? { ...x, needs: (x.needs ?? []).filter((n) => n !== need) } : x)) }));

// ---------- calculadora de IRA ----------
const clampInt = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.floor(n) || min));
const cleanIra = (c: Omit<IraCourse, "id">): Omit<IraCourse, "id"> => ({ ...c, name: c.name.trim().slice(0, 80), credits: clampInt(c.credits, 1, 99), semester: clampInt(c.semester, 1, 99) });
export const addIraCourse = (c: Omit<IraCourse, "id">) => set((s) => ({ ...s, iraCourses: [...s.iraCourses, { ...cleanIra(c), id: uid() }] }));
export const updateIraCourse = (id: string, p: Partial<Omit<IraCourse, "id">>) =>
  set((s) => ({ ...s, iraCourses: s.iraCourses.map((x) => (x.id === id ? { id, ...cleanIra({ ...x, ...p }) } : x)) }));
export const setProfile = (profile: Profile) => set((s) => ({ ...s, profile }));
export const setInternship = (p: Partial<Internship>) => set((s) => ({ ...s, internship: { ...s.internship, ...p } }));

const cleanMinutes = (n?: number) => (n && n > 0 ? Math.min(1440, Math.floor(n)) : undefined);
export const addInternEntry = (e: Omit<InternEntry, "id" | "day" | "pageId"> & { day?: string }) => {
  const text = e.text.trim().slice(0, 120);
  if (!text) return;
  const tech = e.tech?.trim().slice(0, 80);
  const entry: InternEntry = { ...e, id: uid(), day: e.day || isoDay(new Date()), text, tech: tech || undefined, minutes: cleanMinutes(e.minutes), ...(e.kind === "tarefa" ? { status: e.status ?? "aberta" } : {}) };
  set((s) => ({ ...s, internLog: [...s.internLog, entry] }));
};
export const updateInternEntry = (id: string, p: Partial<Omit<InternEntry, "id">>) =>
  set((s) => ({
    ...s,
    internLog: s.internLog.map((x) => (x.id === id ? { ...x, ...p, ...("text" in p ? { text: (p.text ?? "").slice(0, 120) } : {}), ...("minutes" in p ? { minutes: cleanMinutes(p.minutes) } : {}) } : x)),
  }));
/** Abre (criando na primeira vez) a página do registro: um editor de blocos na "matéria" do estágio. Devolve o id da página. */
export function openInternPage(id: string): string | null {
  const e = state.internLog.find((x) => x.id === id);
  if (!e) return null;
  if (e.pageId && state.pages.some((p) => p.id === e.pageId)) return e.pageId;
  const k = KINDS.find((x) => x.id === e.kind) ?? KINDS[0];
  const pid = addPage(INTERN_SUBJECT);
  updatePage(pid, { title: e.text, tag: k.label, icon: { kind: "emoji", value: k.icon } });
  updateInternEntry(id, { pageId: pid });
  return pid;
}
const blankPage = (html: string) => html.replace(/<p>(<br[^>]*>)?<\/p>/g, "").trim() === "";
/** Apaga o registro. A página dele só vai junto se estiver vazia ou se `withPage` (quando o usuário já confirmou). */
export const removeInternEntry = (id: string, withPage = false) =>
  set((s) => {
    const e = s.internLog.find((x) => x.id === id);
    const drop = e?.pageId && s.pages.find((p) => p.id === e.pageId && (withPage || blankPage(p.content))) ? e.pageId : null;
    return { ...s, internLog: s.internLog.filter((x) => x.id !== id), pages: drop ? s.pages.filter((p) => p.id !== drop) : s.pages };
  });
export const addInternProject = (name: string) => {
  const n = name.trim().slice(0, 80);
  if (n) set((s) => ({ ...s, internProjects: [...s.internProjects, { id: uid(), name: n }] }));
};
export const updateInternProject = (id: string, p: Partial<Omit<InternProject, "id">>) =>
  set((s) => ({ ...s, internProjects: s.internProjects.map((x) => (x.id === id ? { ...x, ...p, ...("name" in p ? { name: (p.name ?? "").slice(0, 80) } : {}) } : x)) }));
export const removeInternProject = (id: string) =>
  set((s) => ({ ...s, internProjects: s.internProjects.filter((x) => x.id !== id), internLog: s.internLog.map((e) => (e.projectId === id ? { ...e, projectId: undefined } : e)) }));
export const removeIraCourse = (id: string) => set((s) => ({ ...s, iraCourses: s.iraCourses.filter((x) => x.id !== id) }));

export const addClass = (b: Omit<ClassBlock, "id">) => set((s) => ({ ...s, classes: [...s.classes, { ...b, id: uid() }] }));
export const removeClass = (id: string) => set((s) => ({ ...s, classes: s.classes.filter((c) => c.id !== id) }));
export const setPrefs = (p: Partial<Prefs>) => set((s) => ({ ...s, prefs: { ...s.prefs, ...p } }));

// ---------- espaços de trabalho (aparência + layout do Painel; os dados são compartilhados) ----------
export const activeOf = (s: State): Workspace => s.workspaces.find((w) => w.id === s.activeWorkspace) ?? s.workspaces[0];
const mapActive = (s: State, fn: (w: Workspace) => Workspace): State => ({ ...s, workspaces: s.workspaces.map((w) => (w.id === s.activeWorkspace ? fn(w) : w)) });
export const setLook = (p: Partial<Look>) => set((s) => mapActive(s, (w) => ({ ...w, look: { ...w.look, ...p } })));
/** Altera um widget lendo o estado atual (seguro para cliques em sequência). */
export const patchWidget = (id: WidgetCfg["id"], p: Partial<WidgetCfg>) =>
  set((s) => mapActive(s, (w) => ({ ...w, widgets: w.widgets.map((x) => (x.id === id ? { ...x, ...p } : x)) })));
export const setWidgets = (widgets: WidgetCfg[]) => set((s) => mapActive(s, (w) => ({ ...w, widgets })));
export const switchWorkspace = (id: string) => set((s) => (s.workspaces.some((w) => w.id === id) ? { ...s, activeWorkspace: id } : s));
/** Cria um espaço a partir do atual (mesma aparência e painel) e já entra nele. */
export const addWorkspace = (name: string, emoji: string) =>
  set((s) => {
    const cur = activeOf(s);
    const w: Workspace = { id: uid(), name, emoji, look: structuredClone(cur.look), widgets: structuredClone(cur.widgets) };
    return { ...s, workspaces: [...s.workspaces, w], activeWorkspace: w.id };
  });
export const updateWorkspace = (id: string, p: Partial<Pick<Workspace, "name" | "emoji">>) =>
  set((s) => ({ ...s, workspaces: s.workspaces.map((w) => (w.id === id ? { ...w, ...p } : w)) }));
export const removeWorkspace = (id: string) =>
  set((s) => {
    if (s.workspaces.length < 2) return s; // sempre sobra um
    const workspaces = s.workspaces.filter((w) => w.id !== id);
    return { ...s, workspaces, activeWorkspace: s.activeWorkspace === id ? workspaces[0].id : s.activeWorkspace };
  });

/** Devolve o bloco que bate de horário com `b` no mesmo dia, se houver. */
export const findConflict = (classes: ClassBlock[], b: Pick<ClassBlock, "day" | "start" | "end">) =>
  classes.find((c) => c.day === b.day && b.start < c.end && c.start < b.end);
