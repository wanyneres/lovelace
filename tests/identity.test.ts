// Rodar: npm test
import assert from "node:assert/strict";
import { classifyLogin, normalizeUsername, validateEmail, validateUsername } from "../src/identity.ts";

// ---- e-mail ----
for (const ok of ["a@b.co", "maria.silva@gmail.com", "joao+estudo@mail.uni.edu.br", "ana_1@sub-dominio.com.br", "  ana@x.org  ", "josé@exemplo.com"]) assert.equal(validateEmail(ok), null, ok);
const bad: [string, RegExp][] = [
  ["", /Digite seu e-mail/],
  ["   ", /Digite seu e-mail/],
  ["mariagmail.com", /falta o @/], // o caso do pedido: sem arroba
  ["maria", /falta o @/],
  ["maria@@gmail.com", /só pode ter um @/],
  ["a@b@c.com", /só pode ter um @/],
  ["@gmail.com", /falta o nome antes do @/],
  ["maria@", /falta o domínio/],
  ["maria@gmail", /precisa de um ponto/],
  ["maria@.com", /ponto no lugar errado depois/],
  ["maria@gmail.", /ponto no lugar errado depois/],
  ["maria@gma..il.com", /ponto no lugar errado depois/],
  [".maria@gmail.com", /ponto no lugar errado antes/],
  ["ma..ria@gmail.com", /ponto no lugar errado antes/],
  ["ma ria@gmail.com", /espaços/],
  ["maria@gmail.c", /confira o domínio/],
  ["maria@gm_ail.com", /confira o domínio/],
  ["ma(ria@gmail.com", /caractere não permitido/],
];
for (const [v, re] of bad) assert.match(validateEmail(v) ?? "", re, JSON.stringify(v));
for (const [v] of bad.slice(1)) assert.match(validateEmail(v)!, /^(E-mail inválido|Digite)/, v); // sempre fala "inválido"

// ---- usuário ----
assert.equal(normalizeUsername("  @Maria_Silva "), "maria_silva");
for (const ok of ["abc", "maria_silva", "Ana123", "@joao", "a".repeat(20), "_x_"]) assert.equal(validateUsername(ok), null, ok);
assert.match(validateUsername("")!, /Escolha/);
assert.match(validateUsername("ab")!, /curto/);
assert.match(validateUsername("a".repeat(21))!, /longo/);
for (const v of ["maria silva", "maria@x", "joão", "ma.ria", "ma-ria", "maria!"]) assert.match(validateUsername(v)!, /inválido/, v);

// ---- campo de login ----
assert.deepEqual(classifyLogin("Maria@Gmail.com"), { kind: "email", value: "Maria@Gmail.com" });
assert.deepEqual(classifyLogin("  Maria_S "), { kind: "username", value: "maria_s" });
assert.deepEqual(classifyLogin("@maria"), { kind: "username", value: "maria" }); // @ na frente = usuário
assert.match((classifyLogin("") as { error: string }).error, /e-mail ou nome de usuário/);
assert.match((classifyLogin("mariagmail.com") as { error: string }).error, /falta o @/); // esqueceu o @
assert.match((classifyLogin("maria@gmail") as { error: string }).error, /precisa de um ponto/);
assert.match((classifyLogin("ab") as { error: string }).error, /curto/);
assert.match((classifyLogin("maria silva") as { error: string }).error, /inválido/);

console.log("identity: ok");
