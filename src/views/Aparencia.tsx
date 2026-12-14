import { setPrefs, useStore } from "../store";
import { FONTS } from "../theme";

export default function Aparencia() {
  const prefs = useStore((s) => s.prefs);
  return (
    <div className="stack">
      <h1>Aparência</h1>

      <section className="panel">
        <h3>Tema</h3>
        <div className="seg">
          {(
            [
              ["light", "☀ Claro"],
              ["dark", "☾ Escuro"],
              ["auto", "Automático"],
            ] as const
          ).map(([v, label]) => (
            <button key={v} className={prefs.theme === v ? "on" : ""} onClick={() => setPrefs({ theme: v })}>
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h3>Fonte</h3>
        <div className="fonts">
          {FONTS.map((f) => (
            <button key={f.key} className={prefs.font === f.key ? "on" : ""} style={{ fontFamily: f.css }} onClick={() => setPrefs({ font: f.key })}>
              <b>Aa</b>
              {f.label}
            </button>
          ))}
        </div>
        <p className="sample">Revisar o resumo da aula · 25 min. O rápido jabuti pulou sobre o cão preguiçoso.</p>
      </section>
    </div>
  );
}
