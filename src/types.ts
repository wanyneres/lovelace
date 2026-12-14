export type ColorKey = "lilac" | "peach" | "mint" | "sky" | "butter" | "rose";
export const COLORS: ColorKey[] = ["lilac", "peach", "mint", "sky", "butter", "rose"];

export type Subject = { id: string; name: string; color: ColorKey };

/** Ícone da página: emoji ou imagem enviada (data URL). */
export type Icon = { kind: "emoji" | "image"; value: string };
/** Capa da página: cor pastel, imagem enviada (data URL) ou nenhuma. */
export type Cover = { kind: "color"; value: ColorKey } | { kind: "image"; value: string } | null;

export type Page = {
  id: string;
  subjectId: string;
  title: string;
  tag: string;
  icon: Icon;
  cover: Cover;
  content: string; // HTML do editor
  updatedAt: number;
};

export type Status = "todo" | "doing" | "review" | "done";
export const STATUSES: { id: Status; label: string; color: ColorKey }[] = [
  { id: "todo", label: "A fazer", color: "sky" },
  { id: "doing", label: "Estudando", color: "lilac" },
  { id: "review", label: "Revisar", color: "peach" },
  { id: "done", label: "Concluído", color: "mint" },
];

export type Task = { id: string; subjectId: string; title: string; tag: string; status: Status };

/** Bloco da grade horária. day: 0 = segunda … 5 = sábado. Horas em número (8.5 = 08:30). */
export type ClassBlock = {
  id: string;
  subjectId: string | null;
  title: string;
  kind: "aula" | "estudo";
  day: number;
  start: number;
  end: number;
  room: string;
};

export type FontKey = "Nunito" | "Quicksand" | "Poppins" | "Lora" | "Atkinson" | "Caveat";
export type Prefs = { theme: "light" | "dark" | "auto"; font: FontKey };

export type State = {
  subjects: Subject[];
  pages: Page[];
  tasks: Task[];
  classes: ClassBlock[];
  prefs: Prefs;
};

export type Route =
  | { name: "hoje" }
  | { name: "materias" }
  | { name: "materia"; id: string; view: "galeria" | "quadro" }
  | { name: "pagina"; id: string }
  | { name: "grade" }
  | { name: "aparencia" };
export type Nav = (r: Route) => void;
