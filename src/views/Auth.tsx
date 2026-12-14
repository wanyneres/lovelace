import { useState } from "react";
import { requestPasswordReset, signIn, signUp, useAccount } from "../account";
import { classifyLogin, validateEmail, validateUsername } from "../identity";
import { PASSWORD_RULES, checkPassword } from "../password";

type Mode = "entrar" | "criar" | "esqueci";
type Errors = Partial<Record<"login" | "username" | "email" | "password", string>>;

/** Tela de entrar / criar conta / recuperar senha. */
export default function Auth() {
  const { busy, notice: startNotice } = useAccount();
  const [mode, setMode] = useState<Mode>("entrar");
  const [login, setLogin] = useState(""); // e-mail ou usuário (entrar e esqueci)
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(startNotice);

  const go = (m: Mode) => {
    setMode(m);
    setErrors({});
    setError(null);
    setNotice(null);
  };
  const clear = (k: keyof Errors) => setErrors((e) => ({ ...e, [k]: undefined }));
  const flag = (k: keyof Errors, err: string | null) => setErrors((e) => ({ ...e, [k]: err ?? undefined }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === "criar") {
      const found: Errors = {};
      const u = validateUsername(username), m = validateEmail(email), p = checkPassword(password);
      if (u) found.username = u;
      if (m) found.email = m;
      if (!p.ok) found.password = `A senha precisa ter: ${p.failed.join(", ").toLowerCase()}.`;
      setErrors(found);
      if (Object.keys(found).length) return;
      const r = await signUp(email, password, username);
      setError(r.error);
      if (r.confirm) {
        go("entrar");
        setNotice("Conta criada! Enviamos um e-mail de confirmação: clique no link e depois entre aqui.");
      }
      return;
    }

    // entrar e esqueci: o campo aceita e-mail ou usuário
    const id = classifyLogin(login);
    if ("error" in id) return setErrors({ login: id.error });
    setErrors({});
    if (mode === "entrar") return setError(await signIn(login, password));
    const err = await requestPasswordReset(login);
    setError(err);
    if (!err) setNotice("Se essa conta existir, enviamos um link para criar uma nova senha no e-mail dela. Confira também o spam.");
  }

  const title = { entrar: "Bem-vindo de volta", criar: "Criar sua conta", esqueci: "Recuperar senha" }[mode];
  const lead = {
    entrar: "Entre para recuperar tudo o que você já estudou.",
    criar: "Seus dados ficam salvos na sua conta e voltam em qualquer aparelho.",
    esqueci: "Digite seu e-mail ou usuário e enviaremos um link para criar uma nova senha.",
  }[mode];

  return (
    <div className="auth">
      <form className="panel auth-card" onSubmit={submit} noValidate>
        <div className="logo"><i /> lovelace</div>
        <h1>{title}</h1>
        <p className="sub">{lead}</p>

        {mode === "criar" ? (
          <>
            <Field label="Nome de usuário" error={errors.username}>
              <input type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} aria-invalid={!!errors.username} value={username} placeholder="ex.: maria_silva" onChange={(e) => (setUsername(e.target.value), clear("username"))} onBlur={() => username && flag("username", validateUsername(username))} />
            </Field>
            <Field label="E-mail" error={errors.email}>
              <input type="text" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} aria-invalid={!!errors.email} value={email} placeholder="voce@exemplo.com" onChange={(e) => (setEmail(e.target.value), clear("email"))} onBlur={() => email && flag("email", validateEmail(email))} />
            </Field>
          </>
        ) : (
          <Field label="E-mail ou usuário" error={errors.login}>
            <input type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} aria-invalid={!!errors.login} value={login} onChange={(e) => (setLogin(e.target.value), clear("login"))} onBlur={() => { if (login) { const c = classifyLogin(login); flag("login", "error" in c ? c.error : null); } }} />
          </Field>
        )}

        {mode !== "esqueci" && (
          <Field label="Senha" error={errors.password}>
            <input type="password" autoComplete={mode === "entrar" ? "current-password" : "new-password"} aria-invalid={!!errors.password} value={password} onChange={(e) => (setPassword(e.target.value), clear("password"))} />
          </Field>
        )}
        {mode === "criar" && (
          <ul className="rules" aria-label="Requisitos da senha">
            {PASSWORD_RULES.map((r) => <li key={r.id} className={r.ok(password) ? "ok" : ""}>{r.ok(password) ? "✓" : "○"} {r.label}</li>)}
          </ul>
        )}

        {error && <p className="auth-msg err" role="alert">{error}</p>}
        {notice && <p className="auth-msg ok" role="status">{notice}</p>}
        <button className="btn" type="submit" disabled={busy}>{busy ? "Aguarde…" : { entrar: "Entrar", criar: "Criar conta", esqueci: "Enviar link" }[mode]}</button>
        {mode === "entrar" && <button type="button" className="ghost" onClick={() => go("esqueci")}>Esqueci a senha</button>}
        <button type="button" className="ghost" onClick={() => go(mode === "entrar" ? "criar" : "entrar")}>
          {mode === "entrar" ? "Ainda não tenho conta" : mode === "criar" ? "Já tenho conta" : "Voltar ao login"}
        </button>
      </form>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label>
      {label}
      {children}
      {error && <span className="field-err" role="alert">{error}</span>}
    </label>
  );
}
