// Cores: extrai uma paleta de uma imagem e deriva todas as variáveis de tema a partir dela (puro, sem DOM).
export type RGB = [number, number, number];
type HSL = [number, number, number]; // h 0–360, s e l 0–1

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function hexToRgb(hex: string): RGB {
  const h = hex.replace("#", "");
  const f = h.length === 3 ? h.replace(/./g, "$&$&") : h.padEnd(6, "0");
  return [parseInt(f.slice(0, 2), 16) || 0, parseInt(f.slice(2, 4), 16) || 0, parseInt(f.slice(4, 6), 16) || 0];
}
export const rgbToHex = ([r, g, b]: RGB) => "#" + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");

export function rgbToHsl([r, g, b]: RGB): HSL {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min, l = (max + min) / 2;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
export function hslToRgb([h, s, l]: HSL): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}
export const hsl = (h: number, s: number, l: number) => rgbToHex(hslToRgb([((h % 360) + 360) % 360, clamp(s, 0, 1), clamp(l, 0, 1)]));
export const hexToHsl = (hex: string) => rgbToHsl(hexToRgb(hex));

/** Luminância relativa (WCAG) e razão de contraste entre duas cores. */
const lum = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

function rgbToLab([r, g, b]: RGB): [number, number, number] {
  const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
/** Diferença perceptiva entre duas cores (ΔE76): ~2 mal se nota, 10+ é claramente diferente. */
export const deltaE = (a: string, b: string) => {
  const [p, q] = [rgbToLab(hexToRgb(a)), rgbToLab(hexToRgb(b))];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

/**
 * Cores dominantes de uma imagem. `px` é RGBA (como `getImageData().data`).
 * Agrupa pixels parecidos, ignora transparente e branco do fundo e escolhe `k` cores bem diferentes entre si
 * (a mais frequente primeiro; as outras pelo "mais distante das já escolhidas", ponderado pela frequência).
 */
export function extractPalette(px: ArrayLike<number>, k = 6): string[] {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  let total = 0;
  for (let i = 0; i + 3 < px.length; i += 4) {
    const [r, g, b, a] = [px[i], px[i + 1], px[i + 2], px[i + 3]];
    if (a < 128 || (r > 242 && g > 242 && b > 242)) continue;
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const c = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    c.n++; c.r += r; c.g += g; c.b += b;
    buckets.set(key, c);
    total++;
  }
  if (!total) return [];
  const cand = [...buckets.values()]
    .filter((c) => c.n >= Math.max(2, total * 0.01))
    .sort((a, b) => b.n - a.n)
    .map((c) => ({ hex: rgbToHex([c.r / c.n, c.g / c.n, c.b / c.n]), share: c.n / total }));
  if (!cand.length) return [];
  const picked = [cand[0]];
  while (picked.length < k) {
    let best: (typeof cand)[number] | null = null, bestScore = 0;
    for (const c of cand) {
      const d = Math.min(...picked.map((p) => deltaE(p.hex, c.hex)));
      const score = d >= 8 ? d * Math.sqrt(c.share) : 0;
      if (score > bestScore) (best = c), (bestScore = score);
    }
    if (!best) break;
    picked.push(best);
  }
  return picked.map((p) => p.hex);
}

/** Escolhe 6 cores-base distintas: a mais "viva" primeiro, depois as mais distantes; completa girando o matiz se faltar. */
function pickRoles(colors: string[]): string[] {
  const uniq = [...new Set(colors.map((c) => c.toLowerCase()))];
  if (!uniq.length) uniq.push("#7c6be0");
  const vivid = (c: string) => {
    const [, s, l] = hexToHsl(c);
    return s * (1 - Math.abs(l - 0.5) * 1.2);
  };
  const first = [...uniq].sort((a, b) => vivid(b) - vivid(a))[0];
  const out = [first];
  const rest = uniq.filter((c) => c !== first);
  while (out.length < 6 && rest.length) {
    rest.sort((a, b) => Math.min(...out.map((o) => deltaE(o, b))) - Math.min(...out.map((o) => deltaE(o, a))));
    out.push(rest.shift()!);
  }
  // poucas cores: gera vizinhas girando o matiz da paleta (±28°, ±56°…), sem sair do clima da imagem
  for (let i = 0; out.length < 6; i++) {
    const [h, s, l] = hexToHsl(uniq[i % uniq.length]);
    const step = 28 * (Math.floor(i / uniq.length) + 1) * (i % 2 ? -1 : 1);
    out.push(hsl(h + step, Math.max(s, 0.3), l));
  }
  return out;
}

export const ROLE_NAMES = ["lilac", "sky", "mint", "peach", "butter", "rose"] as const;

/** Ajusta a luminosidade de `fg` até ter contraste mínimo `min` com `bg` (clareando ou escurecendo). */
function ensureContrast(h: number, s: number, l: number, bg: string, min: number, dir: 1 | -1) {
  let L = l, hex = hsl(h, s, L);
  while (contrast(hex, bg) < min && L > 0.04 && L < 0.97) {
    L += 0.02 * dir;
    hex = hsl(h, s, L);
  }
  return hex;
}

/**
 * Variáveis CSS do tema (as mesmas de styles.css) derivadas de uma paleta.
 * Garante contraste: texto sobre o fundo ≥ 7, texto secundário ≥ 4,5 e cor forte de cada matéria sobre seu fundo pastel ≥ 4,5.
 */
/* shortcut: os matizes são girados em passos fixos de 38°, sem checar a distância em Lab. */
export function deriveTheme(colors: string[], dark: boolean): Record<string, string> {
  const roles = pickRoles(colors);
  const [h0, s0] = hexToHsl(roles[0]);
  const n = clamp(s0 * 0.45, 0.1, 0.38); // saturação dos neutros: puxa o clima da paleta sem pesar
  const v: Record<string, string> = {};

  if (dark) {
    Object.assign(v, { "--bg": hsl(h0, n * 0.9, 0.1), "--side": hsl(h0, n * 0.9, 0.13), "--col": hsl(h0, n * 0.9, 0.15), "--card": hsl(h0, n * 0.9, 0.18), "--line": hsl(h0, n * 0.8, 0.25), "--dot": hsl(h0, n * 0.8, 0.3) });
    v["--ink"] = hsl(h0, 0.3, 0.93);
    v["--mute"] = ensureContrast(h0, 0.14, 0.62, v["--bg"], 4.5, 1);
    v["--shadow"] = "rgba(0, 0, 0, 0.4)";
  } else {
    Object.assign(v, { "--bg": hsl(h0, n, 0.965), "--side": hsl(h0, n, 0.93), "--col": hsl(h0, n, 0.92), "--card": "#ffffff", "--line": hsl(h0, n * 0.9, 0.87), "--dot": hsl(h0, n * 0.8, 0.8) });
    v["--ink"] = ensureContrast(h0, clamp(n + 0.1, 0.2, 0.5), 0.2, v["--bg"], 7, -1);
    v["--mute"] = ensureContrast(h0, 0.14, 0.5, v["--bg"], 4.5, -1);
    const [r, g, b] = hexToRgb(v["--ink"]);
    v["--shadow"] = `rgba(${r}, ${g}, ${b}, 0.12)`;
  }

  const usedHues: number[] = [];
  ROLE_NAMES.forEach((name, i) => {
    let [h, s0r] = hexToHsl(roles[i]);
    // cinzas e cores muito próximas teriam o mesmo matiz: gira até ficar distinguível das anteriores
    const near = (x: number) => usedHues.some((u) => Math.min(Math.abs(u - x), 360 - Math.abs(u - x)) < 14);
    for (let t = 0; near(h) && t < 12; t++) h = (h + 38) % 360;
    usedHues.push(h);
    const s = clamp(s0r, 0.35, 0.8);
    if (dark) {
      const bg = hsl(h, s * 0.55, 0.22);
      v[`--${name}`] = bg;
      v[`--${name}D`] = ensureContrast(h, s, 0.7, bg, 4.5, 1);
    } else {
      const bg = hsl(h, s, 0.9);
      v[`--${name}`] = bg;
      v[`--${name}D`] = ensureContrast(h, s, 0.45, bg, 4.5, -1);
    }
  });
  return v;
}

/** Paletas prontas (cores em #rrggbb; o tema é derivado delas por `deriveTheme`). */
export const PRESET_PALETTES: { name: string; colors: string[] }[] = [
  { name: "Oceano", colors: ["#6a70b0", "#74b8d4", "#8fb2da", "#a9bddf", "#7ecfdc", "#b0d6ea"] },
  { name: "Floresta", colors: ["#5f9c7a", "#8fc29a", "#c6d98f", "#e3c98a", "#7aa6a0", "#b8a58a"] },
  { name: "Pôr do sol", colors: ["#e8855e", "#f2b36b", "#e9708f", "#c76fb0", "#f5d27a", "#9d6fc0"] },
  { name: "Lavanda", colors: ["#9a86e0", "#c3a8ee", "#e6a8d8", "#8fa5ec", "#b6e0e0", "#f0c4dd"] },
  { name: "Café", colors: ["#a47c5f", "#c9a37e", "#8d9a6b", "#d4a5a0", "#e0c58f", "#7f8f94"] },
  { name: "Rosa", colors: ["#e0669a", "#f4a6c0", "#c9779f", "#f2b5a7", "#d58bc6", "#f7cfdc"] },
  { name: "Mono azul", colors: ["#3f5f9a", "#5f82bd", "#86a5d6", "#a8c0e4", "#6d7fc4", "#4a8ab5"] },
];
