// Regras de sincronização (puras, sem rede nem DOM): decidir quem vence no login, adiar e repetir envios, traduzir erros.

export type Snap = { at: number };
export type Decision = "fresh" | "push-local" | "use-remote" | "use-local";

/**
 * Login: compara a cópia deste aparelho com a da nuvem.
 * `at` = momento (ms) da última alteração feita pelo usuário. Se o aparelho tem alteração mais nova que a nuvem
 * (feita offline), ela é enviada; senão a nuvem vence. Empate = nuvem.
 */
export function reconcile(local: Snap | null, remote: Snap | null): Decision {
  if (!remote) return local ? "push-local" : "fresh";
  if (!local) return "use-remote";
  return local.at > remote.at ? "push-local" : "use-remote";
}

export type SyncStatus = "synced" | "pending" | "syncing" | "error";
export type Timers = { set: (fn: () => void, ms: number) => unknown; clear: (h: unknown) => void };
const realTimers: Timers = { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) };

/**
 * Envia as alterações para a nuvem sem enviar a cada tecla: agrupa por `delay` ms, envia um por vez
 * (mudança durante um envio gera outro envio depois) e tenta de novo após `retry` ms se falhar.
 * `push` deve ler o estado MAIS RECENTE na hora de enviar.
 */
export function createSyncer(o: { push: () => Promise<void>; delay: number; retry: number; onStatus: (s: SyncStatus) => void; timers?: Timers }) {
  const t = o.timers ?? realTimers;
  let timer: unknown;
  let dirty = false;
  let inflight: Promise<void> | null = null;
  let status: SyncStatus = "synced";
  const setStatus = (s: SyncStatus) => {
    if (s !== status) o.onStatus((status = s));
  };

  const arm = (ms: number) => {
    if (timer !== undefined) t.clear(timer);
    timer = t.set(() => void run(), ms);
  };

  function run(): Promise<void> {
    if (inflight) return inflight;
    timer = undefined;
    inflight = (async () => {
      try {
        while (dirty) {
          dirty = false;
          setStatus("syncing");
          await o.push();
        }
        setStatus(dirty ? "pending" : "synced");
      } catch {
        dirty = true;
        setStatus("error");
        arm(o.retry);
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  }

  return {
    /** Avisa que algo mudou. */
    schedule(ms = o.delay) {
      dirty = true;
      if (!inflight) setStatus("pending");
      arm(ms);
    },
    /** Envia agora (ex.: antes de sair). Devolve true se não sobrou nada sem enviar. */
    async flush() {
      if (timer !== undefined) (t.clear(timer), (timer = undefined));
      if (inflight) await inflight;
      if (dirty) await run();
      return !dirty;
    },
    stop() {
      if (timer !== undefined) (t.clear(timer), (timer = undefined));
    },
    get status() {
      return status;
    },
  };
}

/** Mensagens de erro do login em português. Desconhecidas viram um aviso genérico (sem vazar detalhes técnicos). */
export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "E-mail ou senha incorretos.";
  if (m.includes("already registered") || m.includes("already been registered")) return "Esse e-mail já tem conta. Use “Entrar”.";
  if (m.includes("not confirmed")) return "Confirme seu e-mail antes de entrar: veja sua caixa de entrada (e o spam).";
  if (m.includes("at least") && m.includes("character")) return "A senha precisa ter pelo menos 6 caracteres.";
  if (m.includes("valid email") || m.includes("invalid email") || m.includes("unable to validate email")) return "Digite um e-mail válido.";
  if (m.includes("different from the old")) return "A nova senha precisa ser diferente da anterior.";
  if (m.includes("expired") || m.includes("invalid or has") || m.includes("session missing") || m.includes("otp")) return "O link expirou ou já foi usado. Peça um novo.";
  if (m.includes("weak") || m.includes("pwned")) return "Essa senha é muito comum ou já vazou. Escolha outra.";
  if (m.includes("username taken") || m.includes("saving new user") || m.includes("duplicate key")) return "Esse nome de usuário não está disponível.";
  if (m.includes("could not find the function") || m.includes("schema cache") || m.includes("does not exist") || m.includes("permission denied")) return "O banco de dados ainda não foi configurado. Rode o arquivo supabase/schema.sql no Supabase (SQL Editor).";
  if (m.includes("rate limit") || m.includes("too many")) return "Muitas tentativas. Espere alguns minutos e tente de novo.";
  if (m.includes("failed to fetch") || m.includes("network") || m.includes("sem conexão")) return "Sem conexão com a internet.";
  return "Não foi possível concluir. Tente de novo.";
}
