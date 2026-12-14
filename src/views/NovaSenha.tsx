import { useState } from "react";
import { cancelRecovery, setNewPassword, useAccount } from "../account";
import { PASSWORD_RULES } from "../password";

/** Aberta pelo link de recuperação do e-mail: define a nova senha. */
export default function NovaSenha() {
  const { email, busy } = useAccount();
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const mismatch = again !== "" && pw !== again;

  return (
    <div className="auth">
      <form
        className="panel auth-card"
        onSubmit={async (e) => {
          e.preventDefault();
          if (pw !== again) return setError("As senhas não são iguais.");
          setError(await setNewPassword(pw));
        }}
      >
        <div className="logo"><i /> lovelace</div>
        <h1>Criar nova senha</h1>
        <p className="sub">Conta: <b>{email}</b></p>
        <label>Nova senha<input type="password" required autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <ul className="rules" aria-label="Requisitos da senha">
          {PASSWORD_RULES.map((r) => <li key={r.id} className={r.ok(pw) ? "ok" : ""}>{r.ok(pw) ? "✓" : "○"} {r.label}</li>)}
        </ul>
        <label>Repita a senha<input type="password" required autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></label>
        {mismatch && <span className="sub">As senhas não são iguais.</span>}
        {error && <p className="auth-msg err" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={busy}>{busy ? "Aguarde…" : "Salvar nova senha"}</button>
        <button type="button" className="ghost" onClick={() => void cancelRecovery()}>Cancelar</button>
      </form>
    </div>
  );
}
