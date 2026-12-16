// Servidor de mentira para testar contas em desenvolvimento (liga com localStorage["estudo:fake"] = "1"). Guarda tudo no localStorage.
import type { Remote, Session } from "../cloud";

const read = <T>(k: string, d: T): T => JSON.parse(localStorage.getItem(k) ?? "null") ?? d;
const write = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));
type U = { pw: string; id: string; username?: string };
const users = () => read<Record<string, U>>("estudo:fake:users", {});
const byName = (n: string) => Object.entries(users()).find(([, u]) => u.username === n.toLowerCase());

export const fakeRemote: Remote = {
  async session() {
    // link de recuperação de mentira: #type=recovery&fake_token=...
    const t = new URLSearchParams(location.hash.slice(1)).get("fake_token");
    const email = t ? read<Record<string, string>>("estudo:fake:tokens", {})[t] : null;
    if (email && users()[email]) {
      const s = { userId: users()[email].id, email };
      write("estudo:fake:session", s);
      return s;
    }
    return read<Session | null>("estudo:fake:session", null);
  },
  async signIn(email, pw) {
    const u = users()[email];
    if (!u || u.pw !== pw) throw new Error("Invalid login credentials");
    const s = { userId: u.id, email };
    write("estudo:fake:session", s);
    return s;
  },
  async signUp(email, pw, username) {
    if (users()[email]) throw new Error("User already registered");
    if (byName(username)) throw new Error("Database error saving new user");
    if (pw.length < 6) throw new Error("Password should be at least 6 characters");
    write("estudo:fake:users", { ...users(), [email]: { pw, id: crypto.randomUUID(), username: username.toLowerCase() } });
    return this.signIn(email, pw);
  },
  async signOut() {
    localStorage.removeItem("estudo:fake:session");
  },
  async emailForUsername(n) {
    return byName(n)?.[0] ?? null;
  },
  async usernameAvailable(n) {
    return !byName(n);
  },
  async getUsername(id) {
    return Object.values(users()).find((u) => u.id === id)?.username ?? null;
  },
  async setUsername(id, n) {
    const taken = byName(n);
    if (taken && taken[1].id !== id) throw new Error("username taken");
    const u = users();
    const e = Object.keys(u).find((k) => u[k].id === id)!;
    write("estudo:fake:users", { ...u, [e]: { ...u[e], username: n.toLowerCase() } });
  },
  async resetPassword(email) {
    if (!users()[email]) return; // como o Supabase: não revela se existe
    const token = crypto.randomUUID();
    write("estudo:fake:tokens", { ...read("estudo:fake:tokens", {}), [token]: email });
    write("estudo:fake:outbox", [...read<unknown[]>("estudo:fake:outbox", []), { to: email, link: `${location.origin}/#type=recovery&fake_token=${token}` }]);
  },
  async updatePassword(pw) {
    const s = read<Session | null>("estudo:fake:session", null);
    if (!s) throw new Error("Auth session missing!");
    const u = users();
    if (u[s.email].pw === pw) throw new Error("New password should be different from the old password.");
    write("estudo:fake:users", { ...u, [s.email]: { ...u[s.email], pw } });
    return s;
  },
  async pull(id) {
    return read(`estudo:fake:data:${id}`, null);
  },
  async push(id, data, at, base) {
    if (localStorage.getItem("estudo:fake:offline") === "1") throw new Error("Failed to fetch");
    const cur = read<{ at: number } | null>(`estudo:fake:data:${id}`, null);
    if ((cur ? cur.at : null) !== base) return false;
    write(`estudo:fake:data:${id}`, { data, at });
    return true;
  },
};
