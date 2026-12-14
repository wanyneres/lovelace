// Rodar: npm test
import assert from "node:assert/strict";
import { PRESET_PALETTES, ROLE_NAMES, contrast, deltaE, deriveTheme, extractPalette, hexToRgb, hsl, hexToHsl, rgbToHex } from "../src/colors.ts";
import { fillNoise } from "../src/sound.ts";
import { DEFAULT_LOOK, DEFAULT_WIDGETS, migrateWorkspaces, normalizeWidgets } from "../src/looks.ts";

// ---- conversões ----
assert.equal(rgbToHex(hexToRgb("#7c6be0")), "#7c6be0");
assert.equal(rgbToHex(hexToRgb("#abc")), "#aabbcc");
assert.ok(deltaE("#7c6be0", hsl(...(hexToHsl("#7c6be0") as [number, number, number]))) < 1.5, "hsl ida e volta");
assert.ok(Math.abs(contrast("#000000", "#ffffff") - 21) < 0.01);

// ---- extração: 5 cores em blocos + fundo branco + um pouco de ruído ----
const blocks = ["#6a70b0", "#74b8d4", "#8fb2da", "#e8855e", "#5f9c7a"];
const W = 100, H = 100, px = new Uint8ClampedArray(W * H * 4).fill(255); // tudo branco opaco
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const b = Math.floor(x / 20); // 5 faixas verticais
    if (y % 25 > 20) continue; // "frestas" brancas
    const [r, g, bl] = hexToRgb(blocks[b]);
    const o = (y * W + x) * 4;
    const jitter = ((x * 7 + y * 13) % 5) - 2; // ruído leve
    px.set([r + jitter, g + jitter, bl + jitter, 255], o);
  }
px.set([0, 0, 0, 0], 0); // um pixel transparente é ignorado
const got = extractPalette(px, 5);
assert.equal(got.length, 5);
for (const want of blocks) assert.ok(got.some((g) => deltaE(g, want) < 6), `faltou ${want} em ${got}`);
assert.equal(new Set(got).size, 5);
assert.deepEqual(extractPalette(new Uint8ClampedArray(40).fill(255), 5), []); // só branco: nada
assert.deepEqual(extractPalette([], 5), []);
assert.deepEqual(extractPalette(px, 5), got); // determinístico
// pedir mais cores do que existem devolve só as que existem
assert.ok(extractPalette(px, 12).length <= 6);

// ---- tema derivado: contraste garantido, claro e escuro, para vários tipos de entrada ----
const inputs: Record<string, string[]> = {
  oceano: got,
  uma: ["#e8855e"],
  cinza: ["#888888", "#aaaaaa"],
  muitas: ["#ff0000", "#00ff00", "#0000ff", "#ffff00", "#ff00ff", "#00ffff", "#000000", "#ffffff"],
  vazio: [],
  ...Object.fromEntries(PRESET_PALETTES.map((p) => [p.name, p.colors])),
};
for (const [name, colors] of Object.entries(inputs)) {
  for (const dark of [false, true]) {
    const t = deriveTheme(colors, dark);
    const tag = `${name}/${dark ? "escuro" : "claro"}`;
    assert.ok(contrast(t["--ink"], t["--bg"]) >= 7, `${tag}: texto sobre fundo ${contrast(t["--ink"], t["--bg"]).toFixed(1)}`);
    assert.ok(contrast(t["--mute"], t["--bg"]) >= 4.5, `${tag}: texto secundário`);
    for (const r of ROLE_NAMES) {
      assert.match(t[`--${r}`], /^#[0-9a-f]{6}$/, `${tag}: ${r}`);
      assert.ok(contrast(t[`--${r}D`], t[`--${r}`]) >= 4.5, `${tag}: ${r}D sobre ${r} = ${contrast(t[`--${r}D`], t[`--${r}`]).toFixed(1)}`);
    }
    // 6 matérias precisam ser distinguíveis entre si
    const fills = ROLE_NAMES.map((r) => t[`--${r}D`]);
    assert.equal(new Set(fills).size, 6, `${tag}: cores repetidas`);
  }
}
assert.deepEqual(deriveTheme(got, false), deriveTheme(got, false));
// claro é claro e escuro é escuro
assert.ok(hexToHsl(deriveTheme(got, false)["--bg"])[2] > 0.9 && hexToHsl(deriveTheme(got, true)["--bg"])[2] < 0.2);

// ---- espaços de trabalho: migração e widgets ----
const old = migrateWorkspaces({ prefs: { theme: "dark", font: "Lora" } });
assert.equal(old.workspaces.length, 1);
assert.deepEqual([old.workspaces[0].look.theme, old.workspaces[0].look.font, old.activeWorkspace], ["dark", "Lora", old.workspaces[0].id]);
assert.deepEqual(old.workspaces[0].widgets, DEFAULT_WIDGETS);
assert.deepEqual(migrateWorkspaces({}).workspaces[0].look, DEFAULT_LOOK);
assert.equal(migrateWorkspaces({ workspaces: [{ id: "w", name: "x", emoji: "x", look: { theme: "dark" }, widgets: [] }], activeWorkspace: "w" } as never).workspaces[0].look.fontSize, 100); // salvo antes do tamanho do texto ganha 100%
const partial = migrateWorkspaces({ workspaces: [{ id: "x", name: "N", emoji: "🌙", look: { theme: "light" } as never, widgets: [{ id: "hoje" }, { id: "lixo" as never }, { id: "hoje" }] }], activeWorkspace: "nao-existe" });
assert.equal(partial.activeWorkspace, "x");
assert.equal(partial.workspaces[0].look.wallpaper.dim, DEFAULT_LOOK.wallpaper.dim); // campos novos completados
assert.deepEqual(partial.workspaces[0].widgets.map((w) => w.id), ["hoje", "foco", "recos", "provas", "semana", "materias", "som"]);
assert.equal(normalizeWidgets("lixo").length, DEFAULT_WIDGETS.length);

// ---- ruído dos sons ambientes: dentro de [-1, 1], sem DC, e o marrom é bem mais grave que o branco ----
let seed = 1;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); // gerador fixo, para o teste não variar
for (const type of ["white", "brown"] as const) {
  const buf = new Float32Array(44100);
  fillNoise(type, buf, rand);
  assert.ok(buf.every((v) => v >= -1 && v <= 1 && Number.isFinite(v)), type + ": fora de [-1,1]");
  assert.ok(Math.abs(buf.reduce((a, v) => a + v, 0) / buf.length) < 0.1, type + ": deslocado do zero");
}
const [w, b] = [new Float32Array(44100), new Float32Array(44100)];
fillNoise("white", w, rand); fillNoise("brown", b, rand);
const roughness = (x: Float32Array) => x.slice(1).reduce((a, v, i) => a + Math.abs(v - x[i]), 0) / x.length; // média das variações entre amostras
assert.ok(roughness(b) < roughness(w) / 3, "marrom deveria variar bem menos de amostra para amostra");

console.log("theme: ok");
