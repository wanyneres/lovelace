// Padrões e migração dos espaços de trabalho (puro, sem React). Só `import type` para rodar no Node nos testes.
import type { Look, WidgetCfg, WidgetId, Workspace } from "./types";

export const DEFAULT_LOOK: Look = {
  theme: "auto",
  font: "Geist",
  fontSize: 100,
  palette: null,
  wallpaper: { kind: "none", value: "", dim: 0.6, blur: 0 },
  icons: "pontos",
  round: "suave",
  density: "confortavel",
  sidebar: "esquerda",
  motion: "normal",
  sound: { kind: null, volume: 0.4 },
};

export const WIDGET_IDS: WidgetId[] = ["foco", "recos", "provas", "hoje", "semana", "materias", "som"];
export const WIDGET_LABEL: Record<WidgetId, string> = { foco: "Foco agora", recos: "Recomendações", provas: "Próximas provas", hoje: "Hoje", semana: "Progresso da semana", materias: "Matérias", som: "Sons ambientes" };
export const DEFAULT_WIDGETS: WidgetCfg[] = [{ id: "foco", wide: true }, { id: "recos" }, { id: "provas" }, { id: "hoje" }, { id: "semana" }, { id: "materias" }, { id: "som", hidden: true }];

/** Mantém a ordem salva, descarta ids desconhecidos e acrescenta (no fim) os widgets novos. */
export function normalizeWidgets(saved: unknown): WidgetCfg[] {
  const list = Array.isArray(saved) ? (saved as WidgetCfg[]) : [];
  const seen = new Set<string>();
  const kept = list.filter((w) => WIDGET_IDS.includes(w?.id) && !seen.has(w.id) && seen.add(w.id));
  return [...kept, ...DEFAULT_WIDGETS.filter((w) => !seen.has(w.id))];
}

/** Completa um `Look` salvo por versões antigas com os campos que faltam. */
export const normalizeLook = (saved: Partial<Look> | undefined, fallback: Partial<Look> = {}): Look => ({
  ...DEFAULT_LOOK,
  ...fallback,
  ...saved,
  wallpaper: { ...DEFAULT_LOOK.wallpaper, ...saved?.wallpaper },
  sound: { ...DEFAULT_LOOK.sound, ...saved?.sound },
});

/**
 * Dados salvos antes dos espaços de trabalho tinham `prefs.theme` e `prefs.font`:
 * viram o primeiro espaço ("Estudo"), sem perder a escolha do usuário.
 */
export function migrateWorkspaces(saved: { workspaces?: Workspace[]; activeWorkspace?: string; prefs?: { theme?: Look["theme"]; font?: Look["font"] } }, id = "w1") {
  let workspaces: Workspace[];
  if (Array.isArray(saved.workspaces) && saved.workspaces.length) {
    workspaces = saved.workspaces.map((w) => ({ ...w, look: normalizeLook(w.look), widgets: normalizeWidgets(w.widgets) }));
  } else {
    const legacy: Partial<Look> = {};
    if (saved.prefs?.theme) legacy.theme = saved.prefs.theme;
    if (saved.prefs?.font) legacy.font = saved.prefs.font;
    workspaces = [{ id, name: "Estudo", emoji: "📚", look: normalizeLook(undefined, legacy), widgets: normalizeWidgets(undefined) }];
  }
  const active = workspaces.some((w) => w.id === saved.activeWorkspace) ? saved.activeWorkspace! : workspaces[0].id;
  return { workspaces, activeWorkspace: active };
}
