import { useEffect } from "react";
import type { FontKey, Prefs } from "./types";

// Fontes empacotadas no app (funcionam sem internet).
import "@fontsource/geist-sans/400.css";
import "@fontsource/geist-sans/600.css";
import "@fontsource/geist-sans/700.css";
import "@fontsource/geist-sans/800.css";
import "@fontsource/nunito/400.css";
import "@fontsource/nunito/600.css";
import "@fontsource/nunito/700.css";
import "@fontsource/nunito/800.css";
import "@fontsource/quicksand/400.css";
import "@fontsource/quicksand/600.css";
import "@fontsource/quicksand/700.css";
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "@fontsource/lora/400.css";
import "@fontsource/lora/600.css";
import "@fontsource/lora/700.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/caveat/400.css";
import "@fontsource/caveat/700.css";

export const FONTS: { key: FontKey; label: string; css: string }[] = [
  { key: "Geist", label: "Geist", css: "'Geist Sans', system-ui, sans-serif" },
  { key: "Nunito", label: "Nunito", css: "'Nunito', system-ui, sans-serif" },
  { key: "Quicksand", label: "Quicksand", css: "'Quicksand', system-ui, sans-serif" },
  { key: "Poppins", label: "Poppins", css: "'Poppins', system-ui, sans-serif" },
  { key: "Lora", label: "Lora (serifa)", css: "'Lora', Georgia, serif" },
  { key: "Atkinson", label: "Atkinson (leitura fácil)", css: "'Atkinson Hyperlegible', system-ui, sans-serif" },
  { key: "Caveat", label: "Caveat (letra de mão)", css: "'Caveat', cursive" },
];

import { ROLE_NAMES, deriveTheme } from "./colors";
import type { Look } from "./types";

const PALETTE_KEYS = ["--bg", "--side", "--col", "--card", "--line", "--dot", "--ink", "--mute", "--shadow", ...ROLE_NAMES.flatMap((r) => [`--${r}`, `--${r}D`])];

/** CSS do papel de parede (gradiente, cor ou imagem). */
export const wallpaperCss = (w: Look["wallpaper"]) => (w.kind === "image" ? `center / cover no-repeat url("${w.value}")` : w.kind === "none" ? "none" : w.value);

/** Aplica a aparência do espaço de trabalho ativo no <html>: tema, paleta, fonte e atributos de estilo. O modo "auto" acompanha o sistema. */
export function useLookEffect(look: Look) {
  const palKey = look.palette ? look.palette.colors.join(",") : "";
  useEffect(() => {
    const root = document.documentElement;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = look.theme === "dark" || (look.theme === "auto" && mq.matches);
      root.dataset.theme = dark ? "dark" : "light";
      PALETTE_KEYS.forEach((k) => root.style.removeProperty(k));
      if (look.palette?.colors.length) for (const [k, v] of Object.entries(deriveTheme(look.palette.colors, dark))) root.style.setProperty(k, v);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look.theme, palKey]);

  useEffect(() => {
    const f = FONTS.find((x) => x.key === look.font) ?? FONTS[0];
    document.documentElement.style.setProperty("--font", f.css);
  }, [look.font]);

  useEffect(() => {
    // zoom (WebView2/Chromium/WebKit) escala o texto e o layout juntos, já que o CSS inteiro usa px.
    document.documentElement.style.setProperty("--zoom", String(Math.min(150, Math.max(80, look.fontSize || 100)) / 100));
  }, [look.fontSize]);

  useEffect(() => {
    const d = document.documentElement.dataset;
    d.icons = look.icons;
    d.round = look.round;
    d.density = look.density;
    d.sidebar = look.sidebar;
    d.motion = look.motion;
    d.wall = look.wallpaper.kind === "none" ? "off" : "on";
  }, [look.icons, look.round, look.density, look.sidebar, look.motion, look.wallpaper.kind]);
}
