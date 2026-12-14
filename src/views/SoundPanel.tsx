import { activeOf, setLook, useStore } from "../store";
import { SOUNDS, playAmbient, setAmbientVolume, stopAmbient, useAmbient } from "../sound";

/** Sons ambientes. O som escolhido fica salvo no espaço de trabalho e toca ao entrar nele. */
export default function SoundPanel() {
  const amb = useAmbient();
  const sound = useStore((s) => activeOf(s).look.sound);
  return (
    <section className="panel">
      <h3>Sons ambientes</h3>
      <div className="fonts">
        {SOUNDS.map((x) => {
          const on = amb.playing && amb.kind === x.kind;
          return (
            <button
              key={x.kind}
              className={on ? "on" : ""}
              aria-pressed={on}
              onClick={() => {
                if (on) {
                  stopAmbient();
                  setLook({ sound: { ...sound, kind: null } });
                } else {
                  void playAmbient(x.kind, sound.volume);
                  setLook({ sound: { ...sound, kind: x.kind } });
                }
              }}
            >
              <b>{x.emoji}</b>
              {x.label}
            </button>
          );
        })}
      </div>
      <label className="vol sub">
        Volume
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={sound.volume}
          aria-label="Volume"
          onChange={(e) => {
            const v = Number(e.target.value);
            setAmbientVolume(v);
            setLook({ sound: { ...sound, volume: v } });
          }}
        />
      </label>
      <p className="sub">O som escolhido toca ao entrar neste espaço de trabalho. Clique no som tocando para desligar.</p>
    </section>
  );
}
