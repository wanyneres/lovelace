// Regra de senha do cadastro (e da nova senha): 8+ caracteres, 1 maiúscula e 1 caractere especial.
export const PASSWORD_RULES: { id: string; label: string; ok: (p: string) => boolean }[] = [
  { id: "len", label: "Pelo menos 8 caracteres", ok: (p) => [...p].length >= 8 },
  { id: "upper", label: "Uma letra maiúscula", ok: (p) => /\p{Lu}/u.test(p) },
  { id: "special", label: "Um caractere especial (ex.: ! @ # $ % &)", ok: (p) => /[^\p{L}\p{N}\s]/u.test(p) },
];

export const checkPassword = (p: string) => ({ ok: PASSWORD_RULES.every((r) => r.ok(p)), failed: PASSWORD_RULES.filter((r) => !r.ok(p)).map((r) => r.label) });
