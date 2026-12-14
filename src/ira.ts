// IRA e MP da UnB, conforme a Resolução CEG nº 0001/2020 (Art. 2º e 3º). Funções puras (tests/ira.test.ts).
//
//   IRA = Σ(Eᵢ · Crᵢ · Seᵢ) / Σ(Crᵢ · Seᵢ)   — todas as disciplinas cursadas com menção
//   MP  = Σ(Dᵢ · Eᵢ) / Σ Dᵢ                    — só disciplinas do módulo integrante (o módulo livre fica de fora)
//
// Eᵢ: SS = 5, MS = 4, MM = 3, MI = 2, II = 1, SR = 0. Crᵢ/Dᵢ: créditos. Seᵢ: semestre em que a disciplina foi cursada, com máximo 6.
import type { IraCourse } from "./types";

export const MENTIONS = { SS: 5, MS: 4, MM: 3, MI: 2, II: 1, SR: 0 } as const;
export type Mention = keyof typeof MENTIONS;
export const SE_MAX = 6;

/** Peso do semestre: o semestre cursado (a partir de 1), limitado a 6. */
export const weightOfSemester = (se: number) => Math.min(SE_MAX, Math.max(1, Math.floor(se) || 1));

function avg(rows: { num: number; den: number }[]) {
  const den = rows.reduce((a, r) => a + r.den, 0);
  return den > 0 ? rows.reduce((a, r) => a + r.num, 0) / den : null; // sem créditos não há média
}

export const ira = (cs: IraCourse[]) =>
  avg(cs.map((c) => { const w = c.credits * weightOfSemester(c.semester); return { num: MENTIONS[c.mention] * w, den: w }; }));

export const mp = (cs: IraCourse[]) => avg(cs.filter((c) => !c.free).map((c) => ({ num: MENTIONS[c.mention] * c.credits, den: c.credits })));

/** Valor para exibir: 4 casas, vírgula decimal (a resolução não define o arredondamento). */
export const fmt = (n: number | null) => (n === null ? "–" : n.toFixed(4).replace(".", ","));
