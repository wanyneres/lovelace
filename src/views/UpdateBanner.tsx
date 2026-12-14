import { useEffect, useState } from "react";

type Found = { version: string; install: () => Promise<void> };

/** No app desktop (Tauri): ao abrir, procura versão nova no GitHub e oferece instalar. No navegador não faz nada. */
export default function UpdateBanner() {
  const [found, setFound] = useState<Found | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  useEffect(() => {
    if (!("__TAURI_INTERNALS__" in window)) return;
    (async () => {
      try {
        const { check } = await import("@tauri-apps/plugin-updater");
        const update = await check();
        if (!update) return;
        setFound({
          version: update.version,
          install: async () => {
            await update.downloadAndInstall();
            const { relaunch } = await import("@tauri-apps/plugin-process");
            await relaunch();
          },
        });
      } catch {
        /* sem internet ou sem release ainda: segue sem avisar */
      }
    })();
  }, []);
  if (!found) return null;
  return (
    <div className="update-banner" role="status">
      <span>{state === "error" ? "Não deu para atualizar. Tente de novo." : state === "busy" ? "Baixando e instalando…" : `Nova versão ${found.version} disponível`}</span>
      <button className="btn" disabled={state === "busy"} onClick={async () => { setState("busy"); try { await found.install(); } catch { setState("error"); } }}>Atualizar agora</button>
      <button className="ghost" aria-label="Depois" onClick={() => setFound(null)}>×</button>
    </div>
  );
}
