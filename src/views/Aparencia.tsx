import { useState, type ReactNode } from "react";
import { PRESET_PALETTES } from "../colors";
import { extractPalette } from "../colors";
import { imagePixels, wallpaperDataUrl } from "../image";
import { playAmbient, stopAmbient } from "../sound";
import { activeOf, addWorkspace, removeWorkspace, setLook, switchWorkspace, updateWorkspace, useStore } from "../store";
import { FONTS } from "../theme";
import type { Look } from "../types";
import ContaPanel from "./ContaPanel";
import SoundPanel from "./SoundPanel";

function Seg<T extends string>({ value, options, onPick, label }: { value: T; options: readonly (readonly [T, string])[]; onPick: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} className={value === v ? "on" : ""} aria-pressed={value === v} onClick={() => onPick(v)}>{text}</button>
      ))}
    </div>
  );
}

const Row = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="opt"><span className="sub">{title}</span>{children}</div>
);

const gradientOf = (colors: string[]) => {
  const c = colors.length >= 3 ? colors.slice(0, 3) : [...colors, ...colors, ...colors].slice(0, 3);
  return `linear-gradient(135deg, ${c.join(", ")})`;
};

export default function Aparencia() {
  const workspaces = useStore((s) => s.workspaces);
  const ws = useStore(activeOf);
  const look = ws.look;
  const [msg, setMsg] = useState("");
  const colors = look.palette?.colors ?? [];

  /** Aplica uma paleta. O papel de parede em gradiente (ou vazio) acompanha as novas cores. */
  function applyPalette(name: string, cs: string[]) {
    const follow = look.wallpaper.kind === "none" || look.wallpaper.kind === "gradient";
    setLook({ palette: { name, colors: cs }, ...(follow ? { wallpaper: { ...look.wallpaper, kind: "gradient", value: gradientOf(cs) } } : {}) });
  }

  async function fromImage(file?: File) {
    if (!file) return;
    try {
      const found = extractPalette(await imagePixels(file), 6);
      if (!found.length) return setMsg("Não achei cores nessa imagem (só branco ou transparente?).");
      applyPalette(file.name.replace(/\.[^.]+$/, "") || "Da imagem", found);
      setMsg(`${found.length} cores extraídas e aplicadas.`);
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  async function wallFromImage(file?: File) {
    if (!file) return;
    try {
      setLook({ wallpaper: { ...look.wallpaper, kind: "image", value: await wallpaperDataUrl(file) } });
      setMsg("");
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  const set = <K extends keyof Look>(k: K, v: Look[K]) => setLook({ [k]: v } as Partial<Look>);
  const wall = look.wallpaper;

  return (
    <div className="stack">
      <h1>Aparência</h1>

      <ContaPanel />

      <section className="panel">
        <h3>Espaços de trabalho</h3>
        <p className="sub">Cada espaço guarda a própria aparência, o layout do Painel e o som. As matérias, páginas e tarefas são as mesmas em todos.</p>
        <div className="fonts">
          {workspaces.map((w) => (
            <button key={w.id} className={w.id === ws.id ? "on" : ""} onClick={() => { switchWorkspace(w.id); if (w.look.sound.kind) void playAmbient(w.look.sound.kind, w.look.sound.volume); else stopAmbient(); }}>
              <b>{w.emoji}</b>{w.name}
            </button>
          ))}
          <button onClick={() => addWorkspace(`Espaço ${workspaces.length + 1}`, "🌙")}><b>＋</b>Novo (copia este)</button>
        </div>
        <div className="mini-form">
          <input value={ws.emoji} maxLength={4} style={{ width: 56 }} aria-label="Emoji do espaço" onChange={(e) => updateWorkspace(ws.id, { emoji: e.target.value || "📚" })} />
          <input value={ws.name} aria-label="Nome do espaço" onChange={(e) => updateWorkspace(ws.id, { name: e.target.value })} />
          {workspaces.length > 1 && <button className="ghost danger" onClick={() => confirm(`Apagar o espaço "${ws.name}"? Seus dados de estudo não são afetados.`) && removeWorkspace(ws.id)}>Apagar espaço</button>}
        </div>
      </section>

      <section className="panel">
        <h3>Paleta de cores</h3>
        <p className="sub">Envie uma imagem com a paleta (print, foto, referência do Pinterest) e o app inteiro se adapta: fundos, cartões, cores das matérias e papel de parede. O contraste do texto é ajustado sozinho.</p>
        <label className="btn upload">
          🎨 Enviar imagem da paleta
          <input type="file" accept="image/*" hidden onChange={(e) => { void fromImage(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {msg && <p className="sub" role="status">{msg}</p>}
        {look.palette && (
          <>
            <div className="swatches" aria-label={`Paleta ${look.palette.name}`}>
              {colors.map((c, i) => (
                <span key={i} className="sw">
                  <input type="color" value={c} aria-label={`Cor ${i + 1}`} onChange={(e) => applyPalette(look.palette!.name, colors.map((x, j) => (j === i ? e.target.value : x)))} />
                  {colors.length > 1 && <button aria-label={`Remover cor ${i + 1}`} onClick={() => applyPalette(look.palette!.name, colors.filter((_, j) => j !== i))}>×</button>}
                </span>
              ))}
              {colors.length < 8 && <button className="sw add" aria-label="Adicionar cor" onClick={() => applyPalette(look.palette!.name, [...colors, "#9aa6d8"])}>＋</button>}
            </div>
            <p className="sub">Paleta atual: <b>{look.palette.name}</b></p>
          </>
        )}
        <div className="presets">
          {PRESET_PALETTES.map((p) => (
            <button key={p.name} className={look.palette?.name === p.name ? "on" : ""} onClick={() => applyPalette(p.name, p.colors)}>
              <span className="mini-sw">{p.colors.slice(0, 5).map((c) => <i key={c} style={{ background: c }} />)}</span>
              {p.name}
            </button>
          ))}
          <button className={!look.palette ? "on" : ""} onClick={() => setLook({ palette: null })}>Pastel padrão</button>
        </div>
      </section>

      <section className="panel">
        <h3>Tema e fonte</h3>
        <Row title="Modo"><Seg label="Modo" value={look.theme} onPick={(v) => set("theme", v)} options={[["light", "☀ Claro"], ["dark", "☾ Escuro"], ["auto", "Automático"]]} /></Row>
        <div className="fonts">
          {FONTS.map((f) => (
            <button key={f.key} className={look.font === f.key ? "on" : ""} style={{ fontFamily: f.css }} onClick={() => set("font", f.key)}>
              <b>Aa</b>{f.label}
            </button>
          ))}
        </div>
        <label className="vol sub">Tamanho do texto: {look.fontSize}%<input type="range" min={80} max={150} step={5} value={look.fontSize} aria-label="Tamanho do texto" onChange={(e) => set("fontSize", Number(e.target.value))} /></label>
        <p className="sample">Revisar o resumo da aula · 25 min. O rápido jabuti pulou sobre o cão preguiçoso.</p>
      </section>

      <section className="panel">
        <h3>Papel de parede</h3>
        <Row title="Tipo">
          <Seg label="Papel de parede" value={wall.kind} onPick={(k) => setLook({ wallpaper: { ...wall, kind: k, value: k === "gradient" ? gradientOf(colors.length ? colors : ["#e4ddfb", "#ffe3d3", "#d6eafb"]) : k === "color" ? (colors[0] ?? "#e4ddfb") : wall.value } })} options={[["none", "Nenhum"], ["gradient", "Gradiente"], ["color", "Cor"], ["image", "Imagem"]]} />
        </Row>
        {wall.kind === "color" && <Row title="Cor"><input type="color" value={wall.value} aria-label="Cor do fundo" onChange={(e) => setLook({ wallpaper: { ...wall, value: e.target.value } })} /></Row>}
        {wall.kind === "image" && (
          <label className="btn upload">
            🖼 {wall.value ? "Trocar imagem" : "Escolher imagem"}
            <input type="file" accept="image/*" hidden onChange={(e) => { void wallFromImage(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        )}
        {wall.kind !== "none" && (
          <>
            <label className="vol sub">Véu (legibilidade)<input type="range" min={0} max={0.9} step={0.05} value={wall.dim} aria-label="Véu" onChange={(e) => setLook({ wallpaper: { ...wall, dim: Number(e.target.value) } })} /></label>
            <label className="vol sub">Desfoque<input type="range" min={0} max={24} step={1} value={wall.blur} aria-label="Desfoque" onChange={(e) => setLook({ wallpaper: { ...wall, blur: Number(e.target.value) } })} /></label>
          </>
        )}
      </section>

      <section className="panel">
        <h3>Layout e estilo</h3>
        <Row title="Ícones"><Seg label="Ícones" value={look.icons} onPick={(v) => set("icons", v)} options={[["pontos", "Cores"], ["emoji", "Emoji"], ["letras", "Letras"]]} /></Row>
        <Row title="Cantos"><Seg label="Cantos" value={look.round} onPick={(v) => set("round", v)} options={[["reto", "Retos"], ["suave", "Suaves"], ["redondo", "Redondos"]]} /></Row>
        <Row title="Espaçamento"><Seg label="Espaçamento" value={look.density} onPick={(v) => set("density", v)} options={[["compacta", "Compacto"], ["confortavel", "Confortável"], ["ampla", "Amplo"]]} /></Row>
        <Row title="Barra lateral"><Seg label="Barra lateral" value={look.sidebar} onPick={(v) => set("sidebar", v)} options={[["esquerda", "Esquerda"], ["direita", "Direita"], ["mini", "Só ícones"]]} /></Row>
        <Row title="Animações"><Seg label="Animações" value={look.motion} onPick={(v) => set("motion", v)} options={[["off", "Desligadas"], ["normal", "Suaves"], ["cheia", "Cheias"]]} /></Row>
        <p className="sub">Os blocos do Painel (ordem, largura, ocultar) são editados no próprio Painel, em “Personalizar”.</p>
      </section>

      <SoundPanel />
    </div>
  );
}
