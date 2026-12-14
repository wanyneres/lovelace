import { useEffect } from "react";
import type { FontKey, Prefs } from "./types";

// Fontes empacotadas no app (funcionam sem internet).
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
  { key: "Nunito", label: "Nunito", css: "'Nunito', system-ui, sans-serif" },
  { key: "Quicksand", label: "Quicksand", css: "'Quicksand', system-ui, sans-serif" },
  { key: "Poppins", label: "Poppins", css: "'Poppins', system-ui, sans-serif" },
  { key: "Lora", label: "Lora (serifa)", css: "'Lora', Georgia, serif" },
  { key: "Atkinson", label: "Atkinson (leitura fácil)", css: "'Atkinson Hyperlegible', system-ui, sans-serif" },
  { key: "Caveat", label: "Caveat (letra de mão)", css: "'Caveat', cursive" },
];

/** Aplica tema e fonte no <html>. O modo "auto" acompanha o sistema. */
export function usePrefsEffect(prefs: Prefs) {
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = prefs.theme === "dark" || (prefs.theme === "auto" && mq.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [prefs.theme]);

  useEffect(() => {
    const f = FONTS.find((x) => x.key === prefs.font) ?? FONTS[0];
    document.documentElement.style.setProperty("--font", f.css);
  }, [prefs.font]);
}
