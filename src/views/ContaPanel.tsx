import { changeUsername, signOut, syncNow, useAccount } from "../account";
import { getState } from "../store";
import { useState } from "react";

const LABEL = { synced: "☁ Tudo salvo na nuvem", pending: "Alterações a enviar…", syncing: "Enviando…", error: "⚠ Sem conexão: salvo só neste aparelho, tento de novo sozinho" } as const;

/** Painel "Conta" da tela Aparência: quem está logado, estado da sincronização, backup e sair. */
export default function ContaPanel() {
  const a = useAccount();
  const [msg, setMsg] = useState("");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [nameErr, setNameErr] = useState<string | null>(null);

  function backup() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(getState(), null, 2)], { type: "application/json" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `lovelace-backup-${new Date().toISOString().slice(0, 10)}.json` });
    link.click();
    URL.revokeObjectURL(url);
  }

  if (a.phase === "local")
    return (
      <section className="panel">
        <h3>Conta</h3>
        <p className="sub">Contas desativadas: seus dados ficam só neste aparelho. Para ter login e sincronização na nuvem, configure o Supabase (passo a passo no README).</p>
        <button className="btn" onClick={backup}>Baixar backup (JSON)</button>
      </section>
    );

  return (
    <section className="panel">
      <h3>Conta</h3>
      <p>Você está logado como <b>{a.email}</b></p>
      <p className="sub">Nome de usuário: {a.username ? <b>@{a.username}</b> : "ainda não definido"} {!editing && <button className="ghost" onClick={() => { setName(a.username ?? ""); setNameErr(null); setEditing(true); }}>{a.username ? "Trocar" : "Definir"}</button>}</p>
      {editing && (
        <form className="mini-form" noValidate onSubmit={async (e) => { e.preventDefault(); const err = await changeUsername(name); setNameErr(err); if (!err) setEditing(false); }}>
          <input value={name} autoCapitalize="none" spellCheck={false} aria-label="Nome de usuário" aria-invalid={!!nameErr} onChange={(e) => { setName(e.target.value); setNameErr(null); }} />
          <button className="btn" type="submit" disabled={a.busy}>Salvar</button>
          <button type="button" className="ghost" onClick={() => setEditing(false)}>Cancelar</button>
          {nameErr && <span className="field-err" role="alert">{nameErr}</span>}
        </form>
      )}
      <p className="sub" role="status">{LABEL[a.sync]}</p>
      <div className="form-actions">
        <button className="ghost" onClick={async () => setMsg((await syncNow()) ? "Tudo enviado." : "Não consegui enviar agora.")}>Sincronizar agora</button>
        <button className="ghost" onClick={backup}>Baixar backup (JSON)</button>
        <button className="btn" disabled={a.busy} onClick={async () => setMsg((await signOut()) ?? "")}>Sair da conta</button>
      </div>
      {msg && <p className="sub" role="status">{msg}</p>}
    </section>
  );
}
