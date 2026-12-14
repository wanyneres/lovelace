import { useState } from "react";
import { addSubject, useStore } from "./store";
import { usePrefsEffect } from "./theme";
import type { Nav, Route } from "./types";
import { InlineAdd } from "./ui";
import Aparencia from "./views/Aparencia";
import Grade from "./views/Grade";
import Hoje from "./views/Hoje";
import Materia from "./views/Materia";
import Materias from "./views/Materias";
import PageView from "./views/Pagina";

export default function App() {
  const prefs = useStore((s) => s.prefs);
  const subjects = useStore((s) => s.subjects);
  const pages = useStore((s) => s.pages);
  const [route, setRoute] = useState<Route>({ name: "hoje" });
  const nav: Nav = (r) => setRoute(r);
  usePrefsEffect(prefs);

  const activeSubject =
    route.name === "materia" ? route.id : route.name === "pagina" ? pages.find((p) => p.id === route.id)?.subjectId : undefined;
  const is = (n: Route["name"]) => route.name === n;

  return (
    <div className="app">
      <aside className="side">
        <div className="logo">
          <i /> estudo
        </div>
        <nav className="nav">
          <button className={is("hoje") ? "on" : ""} onClick={() => nav({ name: "hoje" })}>
            <i className="c-lilac" /> Hoje
          </button>
          <button className={is("grade") ? "on" : ""} onClick={() => nav({ name: "grade" })}>
            <i className="c-butter" /> Grade horária
          </button>
          <button className={is("aparencia") ? "on" : ""} onClick={() => nav({ name: "aparencia" })}>
            <i className="c-peach" /> Aparência
          </button>
        </nav>
        <div className="nav">
          <h6>MATÉRIAS</h6>
          {subjects.map((s) => (
            <button key={s.id} className={activeSubject === s.id ? "on" : ""} onClick={() => nav({ name: "materia", id: s.id, view: "galeria" })}>
              <i className={`dot c-${s.color}`} /> {s.name}
            </button>
          ))}
          <InlineAdd label="Nova matéria" onAdd={addSubject} />
        </div>
      </aside>

      <main className="main">
        {route.name === "hoje" && <Hoje nav={nav} />}
        {route.name === "materias" && <Materias nav={nav} />}
        {route.name === "materia" && <Materia key={route.id} id={route.id} view={route.view} nav={nav} />}
        {route.name === "pagina" && <PageView id={route.id} nav={nav} />}
        {route.name === "grade" && <Grade />}
        {route.name === "aparencia" && <Aparencia />}
      </main>

      <nav className="tabbar">
        {(
          [
            ["hoje", "Hoje", "lilac"],
            ["materias", "Matérias", "mint"],
            ["grade", "Grade", "butter"],
            ["aparencia", "Aparência", "peach"],
          ] as const
        ).map(([n, label, c]) => (
          <button key={n} className={is(n) || (n === "materias" && activeSubject) ? "on" : ""} onClick={() => nav({ name: n })}>
            <i className={`c-${c}`} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
