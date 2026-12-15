import { useState } from "react";
import type { EstagioTab, Nav } from "../../types";
import Calendario from "./Calendario";
import Diario from "./Diario";
import Projetos from "./Projetos";
import Tarefas from "./Tarefas";
import Visao from "./Visao";

const TABS: [EstagioTab, string][] = [["visao", "Visão geral"], ["diario", "Diário"], ["tarefas", "Tarefas"], ["projetos", "Projetos"], ["calendario", "Calendário"]];

export default function Estagio({ nav, initial }: { nav: Nav; initial?: EstagioTab }) {
  const [tab, setTab] = useState<EstagioTab>(initial ?? "visao");
  return (
    <div className="estagio">
      <header>
        <h1>Estágio</h1>
        <p className="sub">Sua central de organização e evolução profissional, separada das disciplinas e dos conhecimentos. Não registre credenciais, dados de clientes, código ou documentos confidenciais da empresa sem autorização dela.</p>
      </header>
      <div className="est-tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={"chip " + (tab === id ? "c-lilac" : "")} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      {tab === "visao" && <Visao go={setTab} nav={nav} />}
      {tab === "diario" && <Diario nav={nav} />}
      {tab === "tarefas" && <Tarefas nav={nav} />}
      {tab === "projetos" && <Projetos />}
      {tab === "calendario" && <Calendario nav={nav} />}
    </div>
  );
}
