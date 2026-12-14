import { useState } from "react";
import { refresh, useAccount } from "../account";

/** Atualiza os dados (busca a versão mais nova na nuvem) com a tela da estrela cadente. */
export default function RefreshButton({ className = "ghost", label = "↻ Atualizar" }: { className?: string; label?: string }) {
  const { refreshing } = useAccount();
  const [msg, setMsg] = useState("");
  return (
    <>
      <button className={className} disabled={refreshing} title="Buscar a versão mais recente dos seus dados" onClick={async () => { setMsg((await refresh()) ?? ""); setTimeout(() => setMsg(""), 5000); }}>{label}</button>
      {msg && <span className="sub" role="status">{msg}</span>}
    </>
  );
}
