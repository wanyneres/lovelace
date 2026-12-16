export type ColorKey = "lilac" | "peach" | "mint" | "sky" | "butter" | "rose";
export const COLORS: ColorKey[] = ["lilac", "peach", "mint", "sky", "butter", "rose"];

/** kind: "disciplina" (da universidade, com provas e notas) ou "conhecimento" (algo que você quer aprender por conta própria). Sem kind = disciplina. */
export type Subject = { id: string; name: string; color: ColorKey; kind?: "disciplina" | "conhecimento" };
export const isKnowledge = (s: Subject) => s.kind === "conhecimento";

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
  /** Subpágina: id da página-mãe (usado no breadcrumb). */
  parent?: string;
  updatedAt: number;
};

export type Status = "todo" | "doing" | "review" | "done";
export const STATUSES: { id: Status; label: string; color: ColorKey }[] = [
  { id: "todo", label: "A fazer", color: "sky" },
  { id: "doing", label: "Estudando", color: "lilac" },
  { id: "review", label: "Revisar", color: "peach" },
  { id: "done", label: "Concluído", color: "mint" },
];

/** due: data de entrega no formato AAAA-MM-DD (opcional). */
export type Task = { id: string; subjectId: string; title: string; tag: string; status: Status; due?: string };

/** Avaliação (prova ou trabalho). date: AAAA-MM-DD; weight: peso na média (padrão 1); grade: nota 0–10 depois de corrigida. */
export type Exam = { id: string; subjectId: string; title: string; date: string; kind?: "prova" | "trabalho"; weight?: number; grade?: number | null };

/** Sessão de estudo gerada pelo plano automático. start/end em horas (8.5 = 08:30). logId: registro criado ao marcar como feita. */
export type PlanItem = { id: string; subjectId: string; date: string; start: number; end: number; reason: string; done?: boolean; logId?: string };

/** Semestre letivo. passGrade: média mínima para passar. */
export type Semester = { name: string; start: string; end: string; passGrade: number };

export type PlanTab = "calendario" | "grade" | "notas" | "plano";

/** Registro de tempo estudado. date: AAAA-MM-DD; minutes > 0. */
export type StudyLog = { id: string; subjectId: string | null; date: string; minutes: number };

/** Exercícios resolvidos num dia: `done` feitos, `correct` acertados (0 ≤ correct ≤ done). */
export type Exercise = { id: string; subjectId: string | null; date: string; done: number; correct: number };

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

/**
 * Conceito. at: quando foi criado (define a ordem no céu). dark: conceito que você precisa e ainda não aprendeu (lacuna);
 * learnedAt: quando acendeu. needs: ids dos pré-requisitos. conf: confiança (1 difícil, 2 ok, 3 dominado). reviewedAt: última revisão.
 * src: origem automática (ex.: "sql:c3"), para não ganhar a mesma estrela duas vezes.
 */
export type Star = { id: string; name: string; subjectId: string | null; at: number; src?: string; dark?: boolean; learnedAt?: number; needs?: string[]; conf?: 1 | 2 | 3; reviewedAt?: number };

/** Disciplina na calculadora de IRA (UnB). free: módulo livre (fora da MP). planned: ainda não cursada, só simulação. */
export type IraCourse = { id: string; name: string; mention: "SS" | "MS" | "MM" | "MI" | "II" | "SR"; credits: number; semester: number; free?: boolean; planned?: boolean };

/** Bloco sincronizado: o mesmo conteúdo (HTML) aparece em várias páginas. */
export type SyncBlock = { id: string; html: string };

/** Id "matéria" das páginas do diário de estágio (não existe em `subjects`, então elas não aparecem nas matérias). */
export const INTERN_SUBJECT = "__estagio";

/** Estágio: dados do contrato. start e end (término previsto): yyyy-mm-dd, "" se não informado. */
export type Internship = { company: string; role: string; supervisor: string; start: string; end: string };
export type InternKind = "tarefa" | "aprendizado" | "feedback" | "reuniao" | "bug" | "insight" | "duvida" | "conquista" | "experimento" | "bloqueio" | "codereview" | "documentacao" | "reflexao" | "treinamento";
export type InternStatus = "aberta" | "andamento" | "concluida";
/**
 * Registro do diário de estágio. text: título. day: yyyy-mm-dd. tech: tecnologias separadas por vírgula.
 * status/due só valem para tarefas (done é o formato antigo: true = concluída). pageId: página (editor de blocos) do registro, criada ao abrir.
 */
export type InternEntry = { id: string; day: string; kind: InternKind; text: string; tech?: string; done?: boolean; status?: InternStatus; due?: string; minutes?: number; difficulty?: 1 | 2 | 3; projectId?: string; pageId?: string };
export type InternProject = { id: string; name: string; done?: boolean };
export type EstagioTab = "visao" | "diario" | "tarefas" | "projetos" | "calendario";

export type FontKey = "Geist" | "Nunito" | "Quicksand" | "Poppins" | "Lora" | "Atkinson" | "Caveat";
/** weeklyGoal: meta de estudo por semana, em minutos. */
export type Prefs = { weeklyGoal: number };

export type SoundKind = "chuva" | "ondas" | "vento" | "marrom" | "branco";

/** Aparência de um espaço de trabalho. */
export type Look = {
  theme: "light" | "dark" | "auto";
  font: FontKey;
  /** Tamanho do texto em %, 80–150 (100 = padrão). */
  fontSize: number;
  /** null = paleta pastel padrão; senão 1 a 8 cores (#rrggbb) das quais o tema é derivado. */
  palette: { name: string; colors: string[] } | null;
  /** value: gradiente CSS, cor #rrggbb ou imagem (data URL). dim: 0–0.9 (véu da cor de fundo); blur: px. */
  wallpaper: { kind: "none" | "gradient" | "color" | "image"; value: string; dim: number; blur: number };
  icons: "pontos" | "emoji" | "letras";
  round: "reto" | "suave" | "redondo";
  density: "compacta" | "confortavel" | "ampla";
  sidebar: "esquerda" | "direita" | "mini";
  motion: "off" | "normal" | "cheia";
  sound: { kind: SoundKind | null; volume: number };
};

export type WidgetId = "foco" | "recos" | "provas" | "hoje" | "semana" | "materias" | "som";
export type WidgetCfg = { id: WidgetId; hidden?: boolean; wide?: boolean };

/** Espaço de trabalho: aparência + organização do Painel. Os dados (matérias, páginas…) são compartilhados. */
export type Workspace = { id: string; name: string; emoji: string; look: Look; widgets: WidgetCfg[] };

/** Perfil do usuário. photo: data URL (JPEG pequeno) ou "". */
export type Profile = { photo: string; name: string; nickname: string; birthday: string; city: string; pronouns: string; bio: string; university: string; course: string; term: string; graduation: string; interests: string; interning: boolean; github: string; linkedin: string; site: string };

export type State = {
  profile: Profile;
  subjects: Subject[];
  pages: Page[];
  tasks: Task[];
  classes: ClassBlock[];
  exams: Exam[];
  logs: StudyLog[];
  semester: Semester;
  plan: PlanItem[];
  prefs: Prefs;
  exercises: Exercise[];
  stars: Star[];
  iraCourses: IraCourse[];
  internship: Internship;
  internLog: InternEntry[];
  internProjects: InternProject[];
  syncBlocks: SyncBlock[];
  workspaces: Workspace[];
  activeWorkspace: string;
};

export type Route =
  | { name: "hoje" }
  | { name: "materias" }
  | { name: "grafo" }
  | { name: "planejador"; tab?: PlanTab }
  | { name: "start"; taskId?: string }
  | { name: "materia"; id: string; view: "galeria" | "quadro" }
  | { name: "pagina"; id: string }
  | { name: "grade" }
  | { name: "wrapped" }
  | { name: "sql" }
  | { name: "constelacao" }
  | { name: "lacunas" }
  | { name: "ira" }
  | { name: "estagio"; tab?: EstagioTab }
  | { name: "perfil" }
  | { name: "aparencia" };
export type Nav = (r: Route) => void;
