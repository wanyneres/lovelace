// Contas do diário de estágio (puras, para testar).
import type { InternEntry } from "./types";

const DAY = 86_400_000;

/** Dias desde o início do estágio (0 no primeiro dia). null se a data é vazia, inválida ou futura. */
export function daysSince(start: string, now: Date): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return null;
  const [y, m, d] = start.split("-").map(Number);
  const diff = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(y, m - 1, d)) / DAY);
  return diff < 0 ? null : diff;
}

/** Tecnologias citadas, da mais usada para a menos (empate: ordem alfabética), sem diferenciar maiúsculas. */
export function techCounts(log: InternEntry[]): { tech: string; n: number }[] {
  const map = new Map<string, { tech: string; n: number }>();
  for (const e of log) {
    const t = e.tech?.trim();
    if (!t) continue;
    const k = t.toLowerCase();
    const cur = map.get(k);
    if (cur) cur.n++;
    else map.set(k, { tech: t, n: 1 });
  }
  return [...map.values()].sort((a, b) => b.n - a.n || a.tech.localeCompare(b.tech));
}
