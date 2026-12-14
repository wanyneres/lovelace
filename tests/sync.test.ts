// Rodar: npm test
import assert from "node:assert/strict";
import { checkPassword } from "../src/password.ts";
import { createSyncer, friendlyAuthError, reconcile, type SyncStatus, type Timers } from "../src/syncCore.ts";

// ---- reconcile ----
assert.equal(reconcile(null, null), "fresh");
assert.equal(reconcile({ at: 5 }, null), "push-local"); // conta nova com dados deste aparelho
assert.equal(reconcile(null, { at: 5 }), "use-remote"); // aparelho novo: baixa tudo
assert.equal(reconcile({ at: 10 }, { at: 5 }), "push-local"); // alterou offline depois do último envio
assert.equal(reconcile({ at: 5 }, { at: 10 }), "use-remote"); // outro aparelho salvou depois
assert.equal(reconcile({ at: 7 }, { at: 7 }), "use-remote");

// ---- syncer com relógio manual ----
function manual() {
  let now = 0, id = 0;
  const q = new Map<number, { at: number; fn: () => void }>();
  const timers: Timers = { set: (fn, ms) => (q.set(++id, { at: now + ms, fn }), id), clear: (h) => void q.delete(h as number) };
  const advance = async (ms: number) => {
    now += ms;
    for (const [k, v] of [...q]) if (v.at <= now) (q.delete(k), v.fn());
    await new Promise((r) => setImmediate(r)); // deixa os envios assíncronos terminarem
  };
  return { timers, advance, pending: () => q.size };
}
function setup(failures = 0) {
  const clock = manual();
  const statuses: SyncStatus[] = [];
  const pushes: number[] = [];
  let version = 0, fail = failures, gate: (() => void) | null = null, block = false;
  const s = createSyncer({
    delay: 100, retry: 1000, timers: clock.timers, onStatus: (x) => statuses.push(x),
    push: async () => {
      const v = version; // lê o estado mais recente na hora do envio
      if (block) await new Promise<void>((r) => (gate = r));
      if (fail > 0) { fail--; throw new Error("rede"); }
      pushes.push(v);
    },
  });
  return { s, clock, statuses, pushes, bump: () => { version++; s.schedule(); }, hold: () => (block = true), release: () => { block = false; gate?.(); } };
}

{ // várias alterações seguidas viram um envio só, com o estado mais novo
  const t = setup();
  t.bump(); t.bump(); t.bump();
  assert.equal(t.s.status, "pending");
  await t.clock.advance(99);
  assert.deepEqual(t.pushes, []);
  await t.clock.advance(1);
  assert.deepEqual(t.pushes, [3]);
  assert.equal(t.s.status, "synced");
  assert.deepEqual(t.statuses, ["pending", "syncing", "synced"]);
}
{ // alteração durante um envio gera um segundo envio
  const t = setup();
  t.hold(); t.bump();
  await t.clock.advance(100);
  assert.equal(t.s.status, "syncing");
  t.bump(); // chega enquanto o primeiro envio está parado
  t.release();
  await t.clock.advance(100);
  await t.clock.advance(0);
  assert.equal(t.pushes.at(-1), 2);
  assert.equal(t.s.status, "synced");
}
{ // falha: status de erro, tenta de novo sozinho e conclui
  const t = setup(2);
  t.bump();
  await t.clock.advance(100);
  assert.equal(t.s.status, "error");
  await t.clock.advance(1000);
  assert.equal(t.s.status, "error"); // 2ª falha
  await t.clock.advance(1000);
  assert.equal(t.s.status, "synced");
  assert.deepEqual(t.pushes, [1]);
}
{ // flush envia na hora e diz se deu certo
  const t = setup();
  t.bump();
  assert.equal(await t.s.flush(), true);
  assert.deepEqual(t.pushes, [1]);
  assert.equal(t.clock.pending(), 0); // sem timer sobrando
  const f = setup(1); // falha no flush: devolve false (para não apagar dados locais ao sair)
  f.bump();
  assert.equal(await f.s.flush(), false);
  assert.equal(f.s.status, "error");
  const g = setup();
  assert.equal(await g.s.flush(), true); // nada pendente
  assert.deepEqual(g.pushes, []);
}

// ---- mensagens de erro ----
assert.equal(friendlyAuthError("Invalid login credentials"), "E-mail ou senha incorretos.");
assert.match(friendlyAuthError("User already registered"), /já tem conta/);
assert.match(friendlyAuthError("Email not confirmed"), /Confirme seu e-mail/);
assert.match(friendlyAuthError("Password should be at least 6 characters"), /6 caracteres/);
assert.match(friendlyAuthError("TypeError: Failed to fetch"), /Sem conexão/);
assert.match(friendlyAuthError("Unable to validate email address: invalid format"), /e-mail válido/);
assert.equal(friendlyAuthError("connection pool exhausted"), "Não foi possível concluir. Tente de novo.");

assert.match(friendlyAuthError("New password should be different from the old password."), /diferente/);
assert.match(friendlyAuthError("Email link is invalid or has expired"), /link expirou/);
assert.match(friendlyAuthError("Auth session missing!"), /link expirou/);
assert.match(friendlyAuthError("Database error saving new user"), /nome de usuário não está disponível/);
assert.match(friendlyAuthError("username taken"), /nome de usuário não está disponível/);
assert.match(friendlyAuthError("Password is known to be weak and easy to guess"), /comum/);

// ---- regra de senha ----
assert.equal(checkPassword("Abcdef1!").ok, true);
assert.equal(checkPassword("Senha@forte").ok, true);
assert.equal(checkPassword("Ação!Forte").ok, true); // acentos e maiúscula Unicode
assert.deepEqual(checkPassword("abcdefg!").failed, ["Uma letra maiúscula"]);
assert.deepEqual(checkPassword("Abcdefgh1").failed, ["Um caractere especial (ex.: ! @ # $ % &)"]); // número não conta como especial
assert.deepEqual(checkPassword("Ab1!").failed, ["Pelo menos 8 caracteres"]);
assert.equal(checkPassword("Abcd efg").ok, false); // espaço não é caractere especial
assert.equal(checkPassword("").failed.length, 3);
assert.equal(checkPassword("Abcdef!").ok, false); // 7 caracteres
assert.equal(checkPassword("Abcdef!g").ok, true); // exatamente 8

assert.match(friendlyAuthError("Could not find the function public.username_available(u) in the schema cache"), /schema\.sql/);
console.log("sync: ok");
