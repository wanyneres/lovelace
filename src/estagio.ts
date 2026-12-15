// Contas do diário de estágio (puras, para testar). Só `import type`, para rodar no Node.
import type { InternEntry, InternKind, InternStatus, Internship } from "./types";

const DAY = 86_400_000;

export const KINDS: { id: InternKind; label: string; icon: string }[] = [
  { id: "tarefa", label: "Tarefa", icon: "✅" },
  { id: "aprendizado", label: "Aprendizado", icon: "💡" },
  { id: "feedback", label: "Feedback", icon: "💬" },
  { id: "reuniao", label: "Reunião", icon: "🤝" },
  { id: "bug", label: "Bug", icon: "🐛" },
  { id: "insight", label: "Insight", icon: "✨" },
  { id: "duvida", label: "Dúvida", icon: "❓" },
  { id: "conquista", label: "Conquista", icon: "🏆" },
  { id: "experimento", label: "Experimento", icon: "🧪" },
  { id: "bloqueio", label: "Bloqueio", icon: "🚧" },
  { id: "codereview", label: "Code review", icon: "🔍" },
  { id: "documentacao", label: "Documentação", icon: "📄" },
  { id: "reflexao", label: "Reflexão", icon: "🪞" },
  { id: "treinamento", label: "Treinamento", icon: "🎓" },
];
export const kindOf = (k: InternKind) => KINDS.find((x) => x.id === k) ?? KINDS[0];

/** Tipos cujo tempo conta como "horas de aprendizado". */
const LEARNING: InternKind[] = ["aprendizado", "treinamento"];

/** Tarefa: status atual (o formato antigo só tinha `done`). */
export const statusOf = (e: InternEntry): InternStatus => e.status ?? (e.done ? "concluida" : "aberta");

const dayNum = (iso: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
};
const todayNum = (now: Date) => Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY);

/** Dias desde o início do estágio (0 no primeiro dia). null se a data é vazia, inválida ou futura. */
export function daysSince(start: string, now: Date): number | null {
  const s = dayNum(start);
  if (s === null) return null;
  const d = todayNum(now) - s;
  return d < 0 ? null : d;
}
/** Dias que faltam para o término previsto. null se vazio, inválido ou já passou. */
export function daysLeft(end: string, now: Date): number | null {
  const e = dayNum(end);
  if (e === null) return null;
  const d = e - todayNum(now);
  return d < 0 ? null : d;
}
/** Quanto do estágio já passou, em % (0–100). null sem as duas datas ou se o término não é depois do início. */
export function progress(start: string, end: string, now: Date): number | null {
  const s = dayNum(start);
  const e = dayNum(end);
  if (s === null || e === null || e <= s) return null;
  return Math.round(Math.min(1, Math.max(0, (todayNum(now) - s) / (e - s))) * 100);
}

export const greeting = (now: Date) => (now.getHours() < 12 ? "Bom dia" : now.getHours() < 18 ? "Boa tarde" : "Boa noite");

/** Tecnologias de um registro (separadas por vírgula). */
export const techList = (e: Pick<InternEntry, "tech">) => (e.tech ?? "").split(",").map((t) => t.trim()).filter(Boolean);

/** Tecnologias citadas, da mais usada para a menos (empate: ordem alfabética), sem diferenciar maiúsculas. */
export function techCounts(log: InternEntry[]): { tech: string; n: number }[] {
  const map = new Map<string, { tech: string; n: number }>();
  for (const e of log) {
    for (const t of techList(e)) {
      const k = t.toLowerCase();
      const cur = map.get(k);
      if (cur) cur.n++;
      else map.set(k, { tech: t, n: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.n - a.n || a.tech.localeCompare(b.tech));
}

/** Minutos dedicados a aprender (aprendizados e treinamentos). */
export const learningMinutes = (log: InternEntry[]) => log.filter((e) => LEARNING.includes(e.kind)).reduce((a, e) => a + (e.minutes ?? 0), 0);

/** Tarefas para hoje: em andamento ou com prazo até hoje (atrasadas incluídas). Atrasadas primeiro, depois por prazo. */
export function todayPriorities(log: InternEntry[], now: Date, max = 5): InternEntry[] {
  const today = todayNum(now);
  const due = (e: InternEntry) => (e.due ? dayNum(e.due) : null);
  return log
    .filter((e) => e.kind === "tarefa" && statusOf(e) !== "concluida" && (statusOf(e) === "andamento" || (due(e) !== null && due(e)! <= today)))
    .sort((a, b) => (due(a) ?? Infinity) - (due(b) ?? Infinity) || Number(statusOf(b) === "andamento") - Number(statusOf(a) === "andamento"))
    .slice(0, max);
}

/** Resumo dos últimos 7 dias (hoje incluído), só com o que foi registrado. */
export function weekRecap(log: InternEntry[], now: Date) {
  const t = todayNum(now);
  const inWeek = log.filter((e) => {
    const d = dayNum(e.day);
    return d !== null && d <= t && d > t - 7;
  });
  const kinds = KINDS.map((k) => ({ kind: k.id, n: inWeek.filter((e) => e.kind === k.id).length })).filter((k) => k.n > 0).sort((a, b) => b.n - a.n);
  return {
    total: inWeek.length,
    kinds,
    minutes: inWeek.reduce((a, e) => a + (e.minutes ?? 0), 0),
    tasksDone: inWeek.filter((e) => e.kind === "tarefa" && statusOf(e) === "concluida").length,
    techs: techCounts(inWeek),
  };
}

/** Marcos da linha do tempo: o início do estágio e as conquistas registradas, em ordem de data. */
export function milestones(info: Pick<Internship, "start">, log: InternEntry[]): { day: string; label: string; icon: string }[] {
  const list = log.filter((e) => e.kind === "conquista").map((e) => ({ day: e.day, label: e.text, icon: kindOf(e.kind).icon }));
  if (dayNum(info.start) !== null) list.push({ day: info.start, label: "Início do estágio", icon: "🚀" });
  return list.sort((a, b) => a.day.localeCompare(b.day));
}

export function byDay(log: InternEntry[]): Map<string, InternEntry[]> {
  const map = new Map<string, InternEntry[]>();
  for (const e of log) map.set(e.day, [...(map.get(e.day) ?? []), e]);
  return map;
}

/** "90" → "1h30"; "45" → "45 min". */
export const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m} min`);
