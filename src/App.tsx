import { useEffect, useState } from "react";
import { MIN_SPLASH_MS, initAccount, useAccount } from "./account";
import Splash from "./views/Splash";
import RefreshButton from "./views/RefreshButton";
import UpdateBanner from "./views/UpdateBanner";
import Auth from "./views/Auth";
import NovaSenha from "./views/NovaSenha";
import { activeOf, addSubject, switchWorkspace, useStore } from "./store";
import { useLookEffect, wallpaperCss } from "./theme";
import { playAmbient, stopAmbient } from "./sound";
import { isKnowledge, type Nav, type Route } from "./types";
import { InlineAdd } from "./ui";
import Aparencia from "./views/Aparencia";
import Grafo from "./views/Grafo";
import Hoje from "./views/Hoje";
import Planejador from "./views/Planejador";
import Wrapped from "./views/Wrapped";
import Constelacao from "./views/Constelacao";
import Lacunas from "./views/Lacunas";
import Ira from "./views/Ira";
import Estagio from "./views/estagio/Estagio";
import SqlPlayground from "./views/SqlPlayground";
import JustStart from "./views/JustStart";
import Materia from "./views/Materia";
import Materias from "./views/Materias";
import PageView from "./views/Pagina";
import Perfil from "./views/Perfil";

export default function App() {
  const account = useAccount();
  const [minDone, setMinDone] = useState(false);
  useEffect(() => {
    void initAccount();
    const t = setTimeout(() => setMinDone(true), MIN_SPLASH_MS); // a tela de carregamento fica o tempo de ler a frase
    return () => clearTimeout(t);
  }, []);
  if (account.phase === "loading" || !minDone) return <Splash />;
  return (
    <>
      {account.phase === "anon" ? <Auth /> : account.phase === "recovery" ? <NovaSenha /> : <AppShell />}
      {account.refreshing && <Splash />}
      <UpdateBanner />
    </>
  );
}

function AppShell() {
  const account = useAccount();
  const subjects = useStore((s) => s.subjects);
  const pages = useStore((s) => s.pages);
  const [route, setRoute] = useState<Route>({ name: "hoje" });
  // preferência só deste aparelho: não vai para a conta
  const [noSide, setNoSide] = useState(() => localStorage.getItem("estudo:noside") === "1");
  const toggleSide = () => setNoSide((v) => (localStorage.setItem("estudo:noside", v ? "0" : "1"), !v));
  const nav: Nav = (r) => setRoute(r);
  const workspaces = useStore((s) => s.workspaces);
  const active = useStore(activeOf);
  const look = active.look;
  useLookEffect(look);
  const wall = look.wallpaper;

  // Trocar de espaço (clique do usuário, então o navegador deixa tocar) liga o som ambiente do espaço ou desliga o atual.
  function enter(id: string) {
    if (id === active.id) return;
    switchWorkspace(id);
    const w = workspaces.find((x) => x.id === id);
    if (w?.look.sound.kind) void playAmbient(w.look.sound.kind, w.look.sound.volume);
    else stopAmbient();
  }
  const ico = (emoji: string, letter: string) => (look.icons === "emoji" ? emoji : look.icons === "letras" ? letter : "");

  const activeSubject =
    route.name === "materia" ? route.id : route.name === "pagina" ? pages.find((p) => p.id === route.id)?.subjectId : undefined;
  const is = (n: Route["name"]) => route.name === n;

  return (
    <div className={"app" + (noSide ? " noside" : "")}>
      <button className="side-toggle" aria-label={noSide ? "Mostrar barra lateral" : "Esconder barra lateral"} title={noSide ? "Mostrar barra lateral" : "Esconder barra lateral"} onClick={toggleSide}>
        {noSide ? "☰" : "‹"}
      </button>
      <div className="wall" style={{ background: wallpaperCss(wall), filter: wall.blur ? `blur(${wall.blur}px)` : undefined, transform: wall.blur ? "scale(1.08)" : undefined }} />
      <div className="wall-veil" style={{ opacity: wall.dim }} />
      <aside className="side">
        <div className="logo">
          <i /> lovelace
        </div>
        {workspaces.length > 1 && (
          <div className="ws-switch" role="tablist" aria-label="Espaços de trabalho">
            {workspaces.map((w) => (
              <button key={w.id} role="tab" aria-selected={w.id === active.id} className={w.id === active.id ? "on" : ""} title={w.name} onClick={() => enter(w.id)}>
                {w.emoji}<span className="ws-name"> {w.name}</span>
              </button>
            ))}
          </div>
        )}
        <nav className="nav">
          <button className={is("hoje") ? "on" : ""} onClick={() => nav({ name: "hoje" })}>
            <i className="c-lilac">{ico("🏠", "P")}</i> Painel
          </button>
          <button className={is("start") ? "on" : ""} onClick={() => nav({ name: "start" })}>
            <i className="c-mint">{ico("⚡", "J")}</i> {look.icons === "emoji" ? "" : "⚡ "}Just Start
          </button>
          <button className={is("grafo") ? "on" : ""} onClick={() => nav({ name: "grafo" })}>
            <i className="c-sky">{ico("🧠", "S")}</i> Segundo cérebro
          </button>
          <button className={is("planejador") || is("grade") ? "on" : ""} onClick={() => nav({ name: "planejador" })}>
            <i className="c-butter">{ico("🗓", "P")}</i> Planejador
          </button>
          <button className={is("constelacao") ? "on" : ""} onClick={() => nav({ name: "constelacao" })}>
            <i className="c-butter">{ico("✨", "C")}</i> Constelação
          </button>
          <button className={is("lacunas") ? "on" : ""} onClick={() => nav({ name: "lacunas" })}>
            <i className="c-sky">{ico("🧩", "L")}</i> Lacunas
          </button>
          <button className={is("ira") ? "on" : ""} onClick={() => nav({ name: "ira" })}>
            <i className="c-mint">{ico("🎓", "I")}</i> Calculadora de IRA
          </button>
          <button className={is("estagio") ? "on" : ""} onClick={() => nav({ name: "estagio" })}>
            <i className="c-peach">{ico("💼", "E")}</i> Estágio
          </button>
          <button className={is("sql") ? "on" : ""} onClick={() => nav({ name: "sql" })}>
            <i className="c-mint">{ico("🗄", "S")}</i> SQL Playground
          </button>
          <button className={is("wrapped") ? "on" : ""} onClick={() => nav({ name: "wrapped" })}>
            <i className="c-rose">{ico("📊", "W")}</i> Meu Wrapped
          </button>
          <button className={is("perfil") || is("aparencia") ? "on" : ""} onClick={() => nav({ name: "perfil" })}>
            <i className="nav-gear" aria-hidden="true">⚙️</i> Configurações
          </button>
        </nav>
        <div className="nav">
          <h6>DISCIPLINAS</h6>
          {subjects.filter((s) => !isKnowledge(s)).map((s) => (
            <button key={s.id} className={activeSubject === s.id ? "on" : ""} onClick={() => nav({ name: "materia", id: s.id, view: "galeria" })}>
              <i className={`dot c-${s.color}`} /> {s.name}
            </button>
          ))}
          <InlineAdd label="Nova disciplina" onAdd={(n) => addSubject(n, "disciplina")} />
        </div>
        <div className="nav">
          <h6>CONHECIMENTOS</h6>
          {subjects.filter(isKnowledge).map((s) => (
            <button key={s.id} className={activeSubject === s.id ? "on" : ""} onClick={() => nav({ name: "materia", id: s.id, view: "galeria" })}>
              <i className={`dot c-${s.color}`} /> {s.name}
            </button>
          ))}
          <InlineAdd label="Novo conhecimento" onAdd={(n) => addSubject(n, "conhecimento")} />
        </div>
        <RefreshButton className="sync-line" label="↻ Atualizar" />
        {account.phase === "signed" && (
          <button className={`sync-line s-${account.sync}`} onClick={() => nav({ name: "aparencia" })} title={account.email ?? ""}>
            {account.sync === "synced" ? "☁ Salvo" : account.sync === "error" ? "⚠ Offline" : "☁ Enviando…"}
          </button>
        )}
      </aside>

      <main className="main">
        {(is("perfil") || is("aparencia")) && (
          <div className="seg config-tabs" role="tablist" aria-label="Configurações">
            <button role="tab" aria-selected={is("perfil")} className={is("perfil") ? "on" : ""} onClick={() => nav({ name: "perfil" })}>🐰 Meu perfil</button>
            <button role="tab" aria-selected={is("aparencia")} className={is("aparencia") ? "on" : ""} onClick={() => nav({ name: "aparencia" })}>🎨 Aparência</button>
          </div>
        )}
        {route.name === "hoje" && <Hoje nav={nav} />}
        {route.name === "materias" && <Materias nav={nav} />}
        {route.name === "materia" && <Materia key={route.id} id={route.id} view={route.view} nav={nav} />}
        {route.name === "pagina" && <PageView key={account.gen} id={route.id} nav={nav} />}
        {route.name === "grafo" && <Grafo nav={nav} />}
        {route.name === "start" && <JustStart key={route.taskId ?? "-"} taskId={route.taskId} nav={nav} />}
        {route.name === "planejador" && <Planejador key="p" initial={route.tab} />}
        {route.name === "grade" && <Planejador key="g" initial="grade" />}
        {route.name === "wrapped" && <Wrapped />}
        {route.name === "sql" && <SqlPlayground />}
        {route.name === "constelacao" && <Constelacao />}
        {route.name === "lacunas" && <Lacunas nav={nav} />}
        {route.name === "ira" && <Ira />}
        {route.name === "estagio" && <Estagio key={route.tab ?? "-"} nav={nav} initial={route.tab} />}
        {route.name === "aparencia" && <Aparencia />}
        {route.name === "perfil" && <Perfil key={account.gen} />}
      </main>

      <nav className="tabbar">
        {(
          [
            ["hoje", "Painel", "lilac", "🏠"],
            ["materias", "Matérias", "mint", "📚"],
            ["grafo", "Cérebro", "sky", "🧠"],
            ["planejador", "Planejar", "butter", "🗓"],
            ["sql", "SQL", "mint", "🗄"],
            ["perfil", "Ajustes", "peach", "⚙️"],
          ] as const
        ).map(([n, label, c, e]) => (
          <button key={n} className={is(n) || (n === "perfil" && is("aparencia")) || (n === "planejador" && is("grade")) || (n === "materias" && activeSubject) ? "on" : ""} onClick={() => nav({ name: n })}>
            <i className={`c-${c}`}>{ico(e, label[0])}</i>
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
