// Constelação de conhecimentos: cada conceito aprendido é uma estrela; as de uma matéria formam uma constelação.
// Funções puras (só `import type`) para o teste rodar direto no Node (tests/constellation.test.ts).
import type { ColorKey, Star, Subject } from "./types";

/** Cores claras (fixas): o céu é sempre escuro, em qualquer tema. */
export const STAR_COLOR: Record<ColorKey, string> = { lilac: "#c9bcff", peach: "#ffc4a3", mint: "#a8ecc8", sky: "#a5d3ff", butter: "#ffe28a", rose: "#ffb3cc" };
export const LOOSE_ID = "_soltas";
export const LOOSE_NAME = "Céu aberto";

export type PlacedStar = Star & { x: number; y: number; color: ColorKey; twinkle: number };
export type Group = { id: string; name: string; color: ColorKey; cx: number; cy: number; stars: PlacedStar[]; lines: { from: string; to: string }[] };
export type Sky = { groups: Group[]; box: { x: number; y: number; w: number; h: number } };

/** Hash estável de texto → [0, 1). */
function hash(s: string, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}

const STEP = 34;
const radiusOf = (n: number) => STEP * Math.sqrt(n) + 50;

/**
 * Posições determinísticas: dentro da constelação, espiral áurea com um pouco de variação por estrela
 * (a n-ésima estrela não muda de lugar quando chegam as próximas); cada estrela liga à mais próxima entre as anteriores.
 * As constelações ficam num anel, longe umas das outras.
 */
export function layout(stars: Star[], subjects: Subject[]): Sky {
  const byGroup = new Map<string, Star[]>();
  const known = new Set(subjects.map((s) => s.id));
  for (const st of stars) {
    const g = st.subjectId && known.has(st.subjectId) ? st.subjectId : LOOSE_ID;
    byGroup.set(g, [...(byGroup.get(g) ?? []), st]);
  }
  const defs = [...subjects.map((s) => ({ id: s.id, name: s.name, color: s.color })), { id: LOOSE_ID, name: LOOSE_NAME, color: "butter" as ColorKey }].filter((d) => byGroup.has(d.id));

  const total = defs.reduce((a, d) => a + radiusOf(byGroup.get(d.id)!.length), 0);
  const ring = defs.length < 2 ? 0 : Math.max(Math.max(...defs.map((d) => radiusOf(byGroup.get(d.id)!.length))) * 1.3, (total * 1.15) / Math.PI);
  let used = 0;
  const groups: Group[] = defs.map((d) => {
    const mine = [...byGroup.get(d.id)!].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
    const r = radiusOf(mine.length);
    const ang = ((used + r) / total) * Math.PI * 2 - Math.PI / 2;
    used += r;
    const cx = Math.cos(ang) * ring, cy = Math.sin(ang) * ring;
    const placed: PlacedStar[] = mine.map((st, i) => {
      const a = i * 2.39996 + (hash(st.id, 1) - 0.5) * 0.9;
      const rad = STEP * Math.sqrt(i) * (0.85 + hash(st.id, 2) * 0.3);
      return { ...st, x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad, color: d.color, twinkle: hash(st.id, 3) };
    });
    const lines = placed.slice(1).map((p, i) => {
      let best = placed[0], bd = Infinity;
      for (const q of placed.slice(0, i + 1)) {
        const dist = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
        if (dist < bd) (bd = dist), (best = q);
      }
      return { from: best.id, to: p.id };
    });
    return { id: d.id, name: d.name, color: d.color, cx, cy, stars: placed, lines };
  });

  const pts = groups.flatMap((g) => g.stars);
  const pad = 70, minW = 420, minH = 320;
  const x0 = Math.min(...pts.map((p) => p.x), 0), x1 = Math.max(...pts.map((p) => p.x), 0);
  const y0 = Math.min(...pts.map((p) => p.y), 0), y1 = Math.max(...pts.map((p) => p.y), 0);
  const w = Math.max(x1 - x0 + pad * 2, minW), h = Math.max(y1 - y0 + pad * 2, minH);
  return { groups, box: { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h } };
}

export const RANKS = [
  { min: 0, name: "Céu vazio" },
  { min: 1, name: "Primeira luz" },
  { min: 5, name: "Constelação nascente" },
  { min: 15, name: "Observadora" },
  { min: 30, name: "Astrônoma" },
  { min: 60, name: "Cartógrafa celeste" },
  { min: 100, name: "Via Láctea" },
];

/** Título pelo total de estrelas e o quanto falta para o próximo (`next` null no topo). */
export function rankOf(n: number) {
  const level = RANKS.reduce((a, r, i) => (n >= r.min ? i : a), 0);
  const next = RANKS[level + 1] ?? null;
  return { level, name: RANKS[level].name, next, left: next ? next.min - n : 0, progress: next ? (n - RANKS[level].min) / (next.min - RANKS[level].min) : 1 };
}
