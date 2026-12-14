import { useState } from "react";
import { pickPhrase } from "../phrases";

let lastPhrase: string | null = null;

/** Tela de carregamento: estrelas cadentes, uma frase e o botãozinho "Carregando…". Cada vez que aparece, sorteia uma frase nova. */
export default function Splash() {
  const [phrase] = useState(() => (lastPhrase = pickPhrase(lastPhrase)));
  return (
    <div className="splash" role="status" aria-live="polite" aria-label="Carregando">
      <div className="splash-sky" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 11) % 100}%`, top: `${(i * 53 + 7) % 100}%`, animationDelay: `${(i % 5) * 0.4}s` }} />)}
        <b className="shooting s1">★</b>
        <b className="shooting s2">★</b>
        <b className="shooting s3">★</b>
      </div>
      <div className="splash-body">
        <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width={72} height={72} />
        <p className="splash-phrase">{phrase}</p>
        <span className="splash-btn"><span className="spinner" aria-hidden="true" /> Carregando…</span>
      </div>
    </div>
  );
}
