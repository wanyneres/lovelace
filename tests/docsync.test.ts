// Regressão da perda de dados de 16/12/2026: um aparelho desatualizado não pode sobrescrever o que o outro escreveu.
import assert from "node:assert/strict";
import { createDocSync, merge, type Base, type DocRemote } from "../src/docSync.ts";

type Page = { id: string; title: string; content: string };
type S = { pages: Page[]; tasks: { id: string; title: string }[]; profile: { name: string; city: string } };
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
let clock = 1000;

function cloud() {
  let doc: { data: unknown; at: number } | null = null;
  const api: DocRemote = {
    async pull() {
      return doc && clone(doc);
    },
    async push(data, at, base) {
      if ((doc ? doc.at : null) !== base) return false;
      doc = clone({ data, at });
      return true;
    },
  };
  return { api, data: () => doc!.data as S };
}
function device(api: DocRemote, state: S, at = ++clock) {
  let cur = { state: clone(state), at };
  let base: Base<S> | null = null;
  const sync = createDocSync<S>(api, {
    get: () => cur,
    set: (s, t) => void (cur = { state: clone(s), at: t }),
    loadBase: () => base,
    saveBase: (b) => void (base = b && clone(b)),
    hydrate: (d) => clone(d as S),
    now: () => ++clock,
  });
  const edit = (f: (s: S) => void) => {
    const s = clone(cur.state);
    f(s);
    cur = { state: s, at: ++clock };
  };
  return { ...sync, edit, state: () => cur.state };
}
const start: S = { pages: [{ id: "a", title: "Fundamentos", content: "v1" }], tasks: [], profile: { name: "", city: "" } };
const page = (s: S, id: string) => s.pages.find((p) => p.id === id);
async function two() {
  const c = cloud();
  const laptop = device(c.api, start);
  await laptop.push();
  const desktop = device(c.api, start, 1);
  await desktop.pull();
  return { c, laptop, desktop };
}

// o incidente: laptop escreve muito; desktop, parado na versão velha, corrige uma palavra
{
  const { c, laptop, desktop } = await two();
  laptop.edit((s) => (s.pages.push({ id: "b", title: "Aula 3", content: "muito texto" }), s.tasks.push({ id: "t1", title: "Onboarding 1" })));
  await laptop.push();
  desktop.edit((s) => (s.profile.city = "Brasília"));
  await desktop.push();
  assert.equal(page(c.data(), "b")?.content, "muito texto");
  assert.deepEqual(c.data().tasks.map((t) => t.title), ["Onboarding 1"]);
  assert.equal(c.data().profile.city, "Brasília");
}
// mesma página escrita nos dois: os dois textos sobrevivem
{
  const { c, laptop, desktop } = await two();
  laptop.edit((s) => (s.pages[0].content = "do laptop"));
  await laptop.push();
  desktop.edit((s) => (s.pages[0].content = "do desktop"));
  await desktop.push();
  assert.deepEqual(c.data().pages.map((p) => p.content).sort(), ["do desktop", "do laptop"]);
}
// apagar de propósito continua apagando
{
  const { c, laptop, desktop } = await two();
  laptop.edit((s) => (s.pages = []));
  await laptop.push();
  desktop.edit((s) => s.tasks.push({ id: "t2", title: "nova" }));
  await desktop.push();
  assert.equal(c.data().pages.length, 0);
}
// apagou num, editou no outro: a edição ganha
{
  const { c, laptop, desktop } = await two();
  laptop.edit((s) => (s.pages = []));
  await laptop.push();
  desktop.edit((s) => (s.pages[0].content = "ainda uso"));
  await desktop.push();
  assert.equal(page(c.data(), "a")?.content, "ainda uso");
}
// app recém-atualizado (sem base) com cópia local velha mas data mais nova: não apaga a nuvem
{
  const c = cloud();
  const laptop = device(c.api, { ...start, pages: [...start.pages, { id: "b", title: "Aula 3", content: "texto" }] });
  await laptop.push();
  const old = device(c.api, { ...start, pages: [] }, ++clock + 10_000);
  await old.pull();
  await old.push();
  assert.equal(page(c.data(), "b")?.content, "texto");
}
// sem alterações locais, buscar só traz a nuvem
{
  const { laptop, desktop } = await two();
  laptop.edit((s) => (s.pages[0].content = "v2"));
  await laptop.push();
  assert.equal(await desktop.pull(), false);
  assert.equal(desktop.state().pages[0].content, "v2");
  assert.equal(desktop.state().pages.length, 1);
}
// ordem das chaves (jsonb) não conta como alteração
assert.deepEqual(merge({ a: 1, b: 2 }, { b: 2, a: 1 }, { a: 1, b: 3 }), { a: 1, b: 3 });
// falha de rede não altera nada e deixa pendente
{
  const c = cloud();
  let down = false;
  const api: DocRemote = { pull: () => c.api.pull(), push: (...a) => (down ? Promise.reject(new Error("offline")) : c.api.push(...a)) };
  const d = device(api, start);
  await d.push();
  d.edit((s) => (s.pages[0].content = "offline"));
  down = true;
  await assert.rejects(d.push(), /offline/);
  assert.equal(d.dirty(), true);
  down = false;
  await d.push();
  assert.equal(page(c.data(), "a")?.content, "offline");
}

console.log("docsync: ok");
