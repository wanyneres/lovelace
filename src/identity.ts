// Validação de e-mail e nome de usuário (pura). Cada erro diz exatamente o que está errado.

/** null = e-mail válido; senão, a mensagem para mostrar. */
export function validateEmail(raw: string): string | null {
  const e = raw.trim();
  if (!e) return "Digite seu e-mail.";
  if (/\s/.test(e)) return "E-mail inválido: não pode ter espaços.";
  const ats = e.split("@").length - 1;
  if (ats === 0) return "E-mail inválido: falta o @.";
  if (ats > 1) return "E-mail inválido: só pode ter um @.";
  const [local, domain] = e.split("@");
  if (!local) return "E-mail inválido: falta o nome antes do @.";
  if (!domain) return "E-mail inválido: falta o domínio depois do @ (ex.: gmail.com).";
  if (!domain.includes(".")) return "E-mail inválido: o domínio precisa de um ponto (ex.: gmail.com).";
  if (/^\.|\.$|\.\./.test(domain)) return "E-mail inválido: ponto no lugar errado depois do @.";
  if (/^\.|\.$|\.\./.test(local)) return "E-mail inválido: ponto no lugar errado antes do @.";
  if (!/^[\p{L}\p{N}.!#$%&'*+/=?^_`{|}~-]+$/u.test(local)) return "E-mail inválido: caractere não permitido antes do @.";
  if (!/^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+$/u.test(domain) || domain.split(".").pop()!.length < 2) return "E-mail inválido: confira o domínio depois do @.";
  return null;
}

/** Usuário é sempre minúsculo e sem @ na frente. */
export const normalizeUsername = (s: string) => s.trim().replace(/^@/, "").toLowerCase();

export function validateUsername(raw: string): string | null {
  const u = normalizeUsername(raw);
  if (!u) return "Escolha um nome de usuário.";
  if (u.length < 3) return "Usuário muito curto: mínimo de 3 caracteres.";
  if (u.length > 20) return "Usuário muito longo: máximo de 20 caracteres.";
  if (!/^[a-z0-9_]+$/.test(u)) return "Usuário inválido: use só letras sem acento, números e _ (sem espaços nem @).";
  return null;
}

export type LoginId = { kind: "email" | "username"; value: string } | { error: string };

/** O campo de login aceita e-mail ou usuário: decide qual é e valida. Com @ no meio é e-mail; sem @ é usuário. */
export function classifyLogin(raw: string): LoginId {
  const t = raw.trim();
  if (!t) return { error: "Digite seu e-mail ou nome de usuário." };
  if (t.includes("@") && !t.startsWith("@")) {
    const err = validateEmail(t);
    return err ? { error: err } : { kind: "email", value: t };
  }
  const err = validateUsername(t);
  if (err) return { error: t.includes(".") ? "Digite um e-mail válido (falta o @) ou seu nome de usuário." : err };
  return { kind: "username", value: normalizeUsername(t) };
}
