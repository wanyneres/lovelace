// Conta do usuário: login, cadastro, sair e sincronização dos dados com a nuvem.
import { useSyncExternalStore } from "react";
import { loadRemote, openedByRecoveryLink, recoveryLinkFailed, type Remote, type Session } from "./cloud";
import { checkPassword } from "./password";
import { classifyLogin, normalizeUsername, validateUsername } from "./identity";
import { bindStorage, clearCache, freshState, getChangedAt, getState, hydrate, onLocalChange, readCache } from "./store";
import { createSyncer, friendlyAuthError, type SyncStatus } from "./syncCore";
import { createDocSync } from "./docSync";
import type { State } from "./types";

/** loading: descobrindo se há sessão · anon: precisa entrar · signed: logado · local: sem contas (sem .env), dados só neste aparelho. */
export type Account = { phase: "loading" | "anon" | "recovery" | "signed" | "local"; email: string | null; sync: SyncStatus; busy: boolean; notice: string | null; username: string | null; refreshing: boolean; gen: number };
let acc: Account = { phase: "loading", email: null, sync: "synced", busy: false, notice: null, username: null, refreshing: false, gen: 0 };
const subs = new Set<() => void>();
const update = (p: Partial<Account>) => ((acc = { ...acc, ...p }), subs.forEach((f) => f()));
export const useAccount = () =>
  useSyncExternalStore(
    (cb) => (subs.add(cb), () => void subs.delete(cb)),
    () => acc,
  );

const LEGACY_KEY = "estudo:v1"; // dados de antes das contas
const userKey = (id: string) => `estudo:v1:${id}`;
let remote: Remote | null = null;
let session: Session | null = null;
let syncer: ReturnType<typeof createSyncer> | null = null;
let stopListening: (() => void) | null = null;

/** Erro que já vem em português e deve ser mostrado como está. */
class UserError extends Error {}
const msgOf = (e: unknown) => (e instanceof Error ? e.message : String((e as { message?: unknown } | null)?.message ?? e));
const errText = (e: unknown) => (e instanceof UserError ? e.message : friendlyAuthError(msgOf(e)));

export async function initAccount() {
  try {
    remote = await loadRemote();
    if (!remote) return update({ phase: "local" });
    const s = await remote.session();
    if (openedByRecoveryLink() || recoveryLinkFailed()) {
      // veio do link do e-mail: com sessão, pede a nova senha; sem sessão, o link expirou ou já foi usado
      if (s && !recoveryLinkFailed()) return update({ phase: "recovery", email: s.email });
      history.replaceState(null, "", location.pathname);
      return update({ phase: "anon", notice: "O link expirou ou já foi usado. Peça um novo em “Esqueci a senha”." });
    }
    if (s) await enter(s);
    else update({ phase: "anon" });
  } catch {
    update({ phase: remote ? "anon" : "local" }); // sessão salva inválida ou sem rede: pede o login
  }
}

function makeDocSync(r: Remote, userId: string) {
  const k = userKey(userId);
  return createDocSync<State>(
    { pull: () => r.pull(userId), push: (data, at, base) => r.push(userId, data, at, base) },
    {
      get: () => ({ state: getState(), at: getChangedAt() }),
      set: (state, at) => {
        if (session?.userId !== userId) return; // saiu da conta no meio de um envio
        bindStorage(k, state, at);
        update({ gen: acc.gen + 1 }); // refaz o editor aberto com o que chegou
      },
      loadBase: () => {
        try {
          return JSON.parse(localStorage.getItem(k + ":base") ?? "null");
        } catch {
          return null;
        }
      },
      saveBase: (b) => {
        if (session?.userId !== userId) return;
        try {
          if (b) localStorage.setItem(k + ":base", JSON.stringify(b));
          else localStorage.removeItem(k + ":base");
        } catch {
          localStorage.removeItem(k + ":base"); // sem espaço: melhor sem base (mescla somando) do que com uma base velha
        }
      },
      hydrate,
      now: Date.now,
    },
  );
}
let docSync: ReturnType<typeof makeDocSync> | null = null;

/** Carrega os dados da pessoa (cópia do aparelho + nuvem, mescladas) e liga a sincronização. */
async function enter(s: Session) {
  const r = remote!;
  const k = userKey(s.userId);
  const local = readCache(k);
  let doc = null, offline = false;
  try {
    doc = await r.pull(s.userId);
  } catch (e) {
    // só falha de rede vale como "offline"; erro do banco (permissão, tabela ausente) aparece como erro
    if (!/fetch|network|timeout/i.test(msgOf(e))) throw e;
    offline = true;
  }
  if (offline && !local) throw new Error("Sem conexão com a internet. Conecte-se para entrar pela primeira vez neste aparelho.");

  let state = local?.state ?? freshState();
  let at = local?.at ?? 0;
  let importedLegacy = false;
  if (!local && !doc) {
    const legacy = readCache(LEGACY_KEY);
    importedLegacy = !!legacy && confirm("Encontrei dados salvos neste aparelho de antes das contas. Importar para esta conta?");
    state = importedLegacy ? legacy!.state : freshState();
    at = Date.now();
  }
  if (!local) clearCache(k); // uma base antiga sem a cópia correspondente não vale nada

  session = s;
  bindStorage(k, state, at);
  const ds = (docSync = makeDocSync(r, s.userId));
  const needsPush = offline ? ds.dirty() : await ds.pull();
  syncer?.stop();
  stopListening?.();
  syncer = createSyncer({ delay: 1500, retry: 15000, onStatus: (sync) => update({ sync }), push: () => ds.push() });
  stopListening = onLocalChange(() => syncer?.schedule());
  update({ phase: "signed", email: s.email, sync: "synced", username: null });
  r.getUsername(s.userId).then((username) => session?.userId === s.userId && update({ username }), () => undefined); // opcional: se falhar, só não mostra
  if (needsPush) {
    syncer.schedule(0);
    if (importedLegacy) void syncer.flush().then((ok) => ok && clearCache(LEGACY_KEY)); // só apaga a cópia antiga depois de estar na nuvem
  }
}

async function guarded(fn: () => Promise<void>): Promise<string | null> {
  update({ busy: true });
  try {
    await fn();
    return null;
  } catch (e) {
    console.error("[conta]", e); // a mensagem original fica no console (F12) para diagnóstico
    return errText(e);
  } finally {
    update({ busy: false });
  }
}

/** Entra com e-mail OU nome de usuário. Devolve uma mensagem de erro, ou null se deu certo. */
export const signIn = (identifier: string, password: string) =>
  guarded(async () => {
    const id = classifyLogin(identifier);
    if ("error" in id) throw new UserError(id.error);
    let email = id.value;
    if (id.kind === "username") {
      const found = await remote!.emailForUsername(id.value);
      if (!found) throw new Error("Invalid login credentials"); // mesma mensagem de senha errada: não revela se o usuário existe
      email = found;
    }
    await enter(await remote!.signIn(email, password));
  });

/** Devolve erro, ou null. `confirm` = true quando o projeto exige confirmar o e-mail antes de entrar. */
export async function signUp(email: string, password: string, username: string): Promise<{ error: string | null; confirm: boolean }> {
  let confirmEmail = false;
  const error = await guarded(async () => {
    const u = normalizeUsername(username);
    if (!(await remote!.usernameAvailable(u))) throw new Error("username taken");
    const s = await remote!.signUp(email.trim(), password, u);
    if (s) await enter(s);
    else confirmEmail = true;
  });
  return { error, confirm: confirmEmail };
}

/** Pede o e-mail com o link de recuperação. */
export const requestPasswordReset = (identifier: string) =>
  guarded(async () => {
    const id = classifyLogin(identifier);
    if ("error" in id) throw new UserError(id.error);
    const email = id.kind === "email" ? id.value : await remote!.emailForUsername(id.value);
    if (email) await remote!.resetPassword(email); // usuário inexistente: finge que enviou, para não revelar quem tem conta
  });

/** Define ou troca o nome de usuário da conta logada. Devolve erro, ou null. */
export async function changeUsername(raw: string): Promise<string | null> {
  const bad = validateUsername(raw);
  if (bad) return bad;
  if (!remote || !session) return "Entre na conta primeiro.";
  const u = normalizeUsername(raw);
  return guarded(async () => {
    await remote!.setUsername(session!.userId, u);
    update({ username: u });
  });
}

/** Define a nova senha (aberta pelo link do e-mail) e já entra na conta. */
export async function setNewPassword(password: string): Promise<string | null> {
  const bad = checkPassword(password);
  if (!bad.ok) return `A senha precisa ter: ${bad.failed.join(", ").toLowerCase()}.`;
  return guarded(async () => {
    const s = await remote!.updatePassword(password);
    history.replaceState(null, "", location.pathname); // tira o código do link do endereço
    update({ notice: null });
    await enter(s);
  });
}

/** Troca a senha da conta logada, conferindo a atual antes. Devolve erro, ou null. */
export async function changePassword(current: string, next: string): Promise<string | null> {
  if (!remote || !session) return "Entre na conta primeiro.";
  const bad = checkPassword(next);
  if (!bad.ok) return `A senha precisa ter: ${bad.failed.join(", ").toLowerCase()}.`;
  return guarded(async () => {
    try {
      await remote!.signIn(session!.email, current);
    } catch (e) {
      if (/invalid login/i.test(msgOf(e))) throw new UserError("A senha atual está incorreta.");
      throw e;
    }
    await remote!.updatePassword(next);
  });
}

/** Desiste da troca de senha e volta ao login. */
export async function cancelRecovery() {
  await remote?.signOut().catch(() => undefined);
  history.replaceState(null, "", location.pathname);
  update({ phase: "anon", email: null });
}

/** Envia o que falta, apaga a cópia deste aparelho (ela fica na nuvem) e volta à tela de login. */
export async function signOut(): Promise<string | null> {
  if (!remote || !session) return null;
  update({ busy: true });
  try {
    const sent = (await syncer?.flush()) ?? true;
    if (!sent && !confirm("Não consegui enviar suas últimas alterações (sem conexão?). Se sair agora, elas serão perdidas. Sair mesmo assim?")) return "Cancelado. Suas alterações continuam salvas neste aparelho.";
    syncer?.stop();
    stopListening?.();
    syncer = stopListening = docSync = null;
    await remote.signOut().catch(() => undefined);
    clearCache(userKey(session.userId));
    session = null;
    bindStorage(null, freshState(), 0); // nada do usuário fica em memória nem é gravado
    update({ phase: "anon", email: null, sync: "synced" });
    return null;
  } finally {
    update({ busy: false });
  }
}

/** Tempo mínimo da tela de carregamento, para dar tempo de ler a frase. */
export const MIN_SPLASH_MS = 1500;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Busca a versão mais nova dos dados na nuvem (enviando antes o que estiver pendente). Sem conta, só mostra a tela. */
async function pullLatest(): Promise<string | null> {
  if (acc.phase !== "signed" || !docSync || !syncer) return null;
  try {
    if (!(await syncer.flush())) return "Não consegui enviar suas últimas alterações (sem conexão?). Elas continuam salvas neste aparelho.";
    if (await docSync.pull()) syncer.schedule(0);
    return null;
  } catch {
    return "Sem conexão: mostrando o que está salvo neste aparelho.";
  }
}

/** Atualiza com a tela de carregamento. Devolve um aviso se não deu para buscar na nuvem. */
export async function refresh(): Promise<string | null> {
  if (acc.refreshing) return null;
  update({ refreshing: true });
  try {
    return (await Promise.all([pullLatest(), wait(MIN_SPLASH_MS)]))[0];
  } finally {
    update({ refreshing: false });
  }
}

export const syncNow = () => syncer?.flush() ?? Promise.resolve(true);

// ao fechar ou esconder a aba, tenta enviar o que estiver pendente; ao voltar a rede, também
if (typeof window !== "undefined") {
  document.addEventListener("visibilitychange", () => void (document.visibilityState === "hidden" ? syncer?.flush() : pullLatest())); // ao voltar para o app, busca o que outro aparelho salvou
  window.addEventListener("online", () => void syncer?.flush());
}
