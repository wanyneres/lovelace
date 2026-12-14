import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Valores esperados pelo Tauri (porta fixa e host para testar no celular).
const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  base: process.env.VITE_BASE || "/", // /lovelace/ ao publicar no GitHub Pages
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  envPrefix: ["VITE_", "TAURI_ENV_*"],
  build: { target: "es2021" },
});
