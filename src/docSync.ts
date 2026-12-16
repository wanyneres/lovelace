// Sincronização do documento do usuário sem perder dados: só envia se a nuvem ainda está na versão que este aparelho conhece;
// se outro aparelho salvou antes, junta as duas versões (mesclagem de três vias) e tenta de novo. Puro: sem rede nem DOM.

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const hasIds = (v: unknown): v is Obj[] => Array.isArray(v) && v.every((x) => isObj(x) && typeof x.id === "string");

// o jsonb do Postgres reordena as chaves, então comparar com JSON.stringify puro daria "diferente" à toa
const canon = (v: unknown): string =>
  JSON.stringify(v, (_k, x) => (isObj(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
const eq = (a: unknown, b: unknown) => a === b || canon(a) === canon(b);

/** Junta `local` e `remote`, que partiram de `base`. O que só um lado mudou vale; nunca descarta texto de página. */
export function merge<T>(base: unknown, local: T, remote: T): T {
  return mergeValue(base, local, remote, "") as T;
}

function mergeValue(b: unknown, l: unknown, r: unknown, key: string): unknown {
  if (eq(l, r)) return l;
  if (eq(l, b)) return r;
  if (eq(r, b)) return l;
  if (l === undefined) return r; // apagado de um lado e alterado do outro: a alteração fica
  if (r === undefined) return l;
  if (hasIds(l) && hasIds(r)) return mergeList(hasIds(b) ? b : [], l, r, key);
  if (isObj(l) && isObj(r)) {
    const bo = isObj(b) ? b : {};
    const out: Obj = {};
    for (const k of new Set([...Object.keys(r), ...Object.keys(l)])) {
      const v = mergeValue(bo[k], l[k], r[k], k);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return l;
}

function mergeList(b: Obj[], l: Obj[], r: Obj[], key: string): Obj[] {
  const by = (xs: Obj[]) => new Map(xs.map((x) => [x.id as string, x]));
  const [B, L, R] = [by(b), by(l), by(r)];
  const out: Obj[] = [];
  for (const id of new Set([...R.keys(), ...L.keys()])) {
    const [x, y, z] = [B.get(id), L.get(id), R.get(id)];
    const v = mergeValue(x, y, z, "") as Obj | undefined;
    if (v === undefined) continue;
    out.push(v);
    // a mesma página foi escrita nos dois aparelhos: o texto da nuvem vira uma cópia, para nada sumir
    if (key === "pages" && y && z && !eq(y.content, z.content) && !eq(y.content, x?.content) && !eq(z.content, x?.content)) {
      const copy = `${id}-conflito`;
      if (!L.has(copy) && !R.has(copy)) out.push({ ...z, id: copy, title: `${z.title || "Sem título"} (versão do outro aparelho)` });
    }
  }
  return out;
}

/** at: versão na nuvem. localAt: `changedAt` deste aparelho quando ele estava igual a essa versão. */
export type Base<S> = { at: number; localAt: number; data: S };
export type DocRemote = {
  pull(): Promise<{ data: unknown; at: number } | null>;
  /** Grava só se a nuvem ainda está na versão `base` (null = ainda não existe). false = outro aparelho gravou antes. */
  push(data: unknown, at: number, base: number | null): Promise<boolean>;
};
export type DocLocal<S> = {
  get(): { state: S; at: number };
  /** Troca o estado deste aparelho (veio da nuvem ou de uma mesclagem). */
  set(state: S, at: number): void;
  loadBase(): Base<S> | null;
  saveBase(b: Base<S> | null): void;
  hydrate(data: unknown): S;
  now(): number;
};

export function createDocSync<S>(remote: DocRemote, local: DocLocal<S>) {
  let base = local.loadBase();
  let queue: Promise<unknown> = Promise.resolve();
  // envio e busca nunca rodam ao mesmo tempo
  const serial = <T>(fn: () => Promise<T>): Promise<T> => {
    const p = queue.then(fn);
    queue = p.catch(() => undefined);
    return p;
  };
  const setBase = (b: Base<S> | null) => local.saveBase((base = b));
  const dirty = () => !base || local.get().at !== base.localAt;

  function absorb(doc: { data: unknown; at: number }) {
    const theirs = local.hydrate(doc.data);
    const mine = local.get();
    // sem base (app recém-atualizado): só há o que juntar se este aparelho mudou depois da nuvem
    if (base ? !dirty() : mine.at <= doc.at) local.set(theirs, doc.at);
    else local.set(merge(base?.data, mine.state, theirs), local.now());
    setBase({ at: doc.at, localAt: eq(local.get().state, theirs) ? local.get().at : -1, data: theirs });
  }

  return {
    /** Envia o estado deste aparelho, mesclando antes se outro aparelho salvou no meio do caminho. */
    push: () =>
      serial(async () => {
        for (let i = 0; i < 5; i++) {
          const { state, at } = local.get();
          const next = Math.max(at, (base?.at ?? 0) + 1);
          if (await remote.push(state, next, base ? base.at : null)) return setBase({ at: next, localAt: at, data: state });
          const doc = await remote.pull();
          if (doc) absorb(doc);
          else setBase(null);
        }
        throw new Error("sync: conflito repetido");
      }),
    /** Busca a nuvem e traz o que houver de novo. Devolve true se há algo local para enviar. */
    pull: () =>
      serial(async () => {
        const doc = await remote.pull();
        if (doc && doc.at !== base?.at) absorb(doc);
        return !doc || dirty();
      }),
    dirty,
  };
}
