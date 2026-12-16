// Acesso à nuvem (Supabase). Tudo que o app precisa fica atrás da interface `Remote`, que também permite trocar o servidor nos testes.
import type { SupabaseClient } from "@supabase/supabase-js";

export type Session = { userId: string; email: string };
export type Doc = { data: unknown; at: number };

export interface Remote {
  session(): Promise<Session | null>;
  signIn(email: string, password: string): Promise<Session>;
  /** Devolve null quando o projeto exige confirmação por e-mail antes de entrar. */
  signUp(email: string, password: string, username: string): Promise<Session | null>;
  /** E-mail da conta com esse usuário, ou null se não existir. */
  emailForUsername(username: string): Promise<string | null>;
  usernameAvailable(username: string): Promise<boolean>;
  getUsername(userId: string): Promise<string | null>;
  /** Define ou troca o usuário. Falha com "username taken" se já existir. */
  setUsername(userId: string, username: string): Promise<void>;
  signOut(): Promise<void>;
  /** Envia o e-mail com o link de recuperação. Não revela se o e-mail tem conta. */
  resetPassword(email: string): Promise<void>;
  /** Define a nova senha da sessão aberta pelo link de recuperação. */
  updatePassword(password: string): Promise<Session>;
  pull(userId: string): Promise<Doc | null>;
  /** Grava só se a nuvem ainda está na versão `base` (null = ainda não existe). false = outro aparelho gravou antes. */
  push(userId: string, data: unknown, at: number, base: number | null): Promise<boolean>;
}

// A página aberta pelo link do e-mail traz `type=recovery` no endereço; o cliente do Supabase apaga isso ao ler, então guardamos antes.
const urlParams = typeof location === "undefined" ? "" : `${location.hash.slice(1)}&${location.search.slice(1)}`;
const recoveryAtLoad = /(^|&)type=recovery(&|$)/.test(urlParams);
const linkErrorAtLoad = /(^|&)error(_code|_description)?=/.test(urlParams);
/** true quando o app foi aberto pelo link de recuperação de senha. */
export const openedByRecoveryLink = () => recoveryAtLoad;
/** true quando o link do e-mail veio com erro (expirado ou já usado). */
export const recoveryLinkFailed = () => linkErrorAtLoad;
/** Para onde o link do e-mail leva. No app de desktop defina VITE_AUTH_REDIRECT_URL com o endereço web do app. */
const redirectTo = () => import.meta.env.VITE_AUTH_REDIRECT_URL || `${location.origin}/`;

export const cloudConfigured = () => Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

function supabaseRemote(client: SupabaseClient): Remote {
  const toSession = (u: { id: string; email?: string | null } | null | undefined): Session | null => (u ? { userId: u.id, email: u.email ?? "" } : null);
  return {
    async session() {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      return toSession(data.session?.user);
    },
    async signIn(email, password) {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return toSession(data.user)!;
    },
    async signUp(email, password, username) {
      const { data, error } = await client.auth.signUp({ email, password, options: { data: { username }, emailRedirectTo: redirectTo() } });
      if (error) throw error;
      // e-mail já cadastrado (com confirmação ligada) volta sem erro e sem identidades: tratar como "já existe"
      if (data.user && data.user.identities?.length === 0) throw new Error("User already registered");
      return data.session ? toSession(data.user) : null;
    },
    async signOut() {
      const { error } = await client.auth.signOut();
      if (error) throw error;
    },
    async emailForUsername(username) {
      const { data, error } = await client.rpc("email_for_username", { u: username });
      if (error) throw error;
      return (data as string | null) || null;
    },
    async usernameAvailable(username) {
      const { data, error } = await client.rpc("username_available", { u: username });
      if (error) throw error;
      return data === true;
    },
    async getUsername(userId) {
      const { data, error } = await client.from("profiles").select("username").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data?.username ?? null;
    },
    async setUsername(userId, username) {
      const { error } = await client.from("profiles").upsert({ user_id: userId, username }, { onConflict: "user_id" });
      if (error?.code === "23505") throw new Error("username taken");
      if (error) throw error;
    },
    async resetPassword(email) {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: redirectTo() });
      if (error) throw error;
    },
    async updatePassword(password) {
      const { data, error } = await client.auth.updateUser({ password });
      if (error) throw error;
      return toSession(data.user)!;
    },
    async pull(userId) {
      const { data, error } = await client.from("user_data").select("data, client_updated_at").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data ? { data: data.data, at: Number(data.client_updated_at) } : null;
    },
    async push(userId, data, at, base) {
      const row = { data, client_updated_at: at, updated_at: new Date().toISOString() };
      if (base === null) {
        const { error } = await client.from("user_data").insert({ user_id: userId, ...row });
        if (error?.code === "23505") return false; // a linha já existe
        if (error) throw error;
        return true;
      }
      const { data: rows, error } = await client.from("user_data").update(row).eq("user_id", userId).eq("client_updated_at", base).select("user_id");
      if (error) throw error;
      return rows.length > 0;
    },
  };
}

/** null = contas desligadas (sem .env): o app funciona só neste aparelho, como antes. */
export async function loadRemote(): Promise<Remote | null> {
  // Só em desenvolvimento: servidor de mentira no localStorage, para testar o fluxo sem Supabase. Não entra no build final.
  if (import.meta.env.DEV && localStorage.getItem("estudo:fake") === "1") return (await import("./dev/fakeRemote")).fakeRemote;
  if (!cloudConfigured()) return null;
  const { createClient } = await import("@supabase/supabase-js");
  return supabaseRemote(createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, flowType: "implicit", detectSessionInUrl: true } }));
}
