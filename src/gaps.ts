// Knowledge Gaps: acha lacunas e pré-requisitos a revisar a partir das estrelas da Constelação (funções puras).
// Só `import type`, para o teste rodar direto no Node (tests/gaps.test.ts).
import type { Exam, Exercise, Star, Subject } from "./types";

export const DAY = 86400000;
/** Dias sem revisar até o pré-requisito "esfriar", por confiança (1 = difícil, 2 = ok, 3 = dominado). */
export const STALE_DAYS = { 1: 3, 2: 14, 3: 45 } as const;

export type GapKind = "missing" | "weak" | "stale";
/** needed: quem depende direto dela; blocks: quantas estrelas dependem dela, direta ou indiretamente. */
export type Gap = { star: Star; kind: GapKind; score: number; needed: Star[]; blocks: number; days: number };

export const isLit = (s: Star) => !s.dark;
export const confOf = (s: Star) => s.conf ?? 2;
export const learnedOn = (s: Star) => s.learnedAt ?? s.at;
const lastTouch = (s: Star) => s.reviewedAt ?? learnedOn(s);

/**
 * Lacunas, da mais urgente para a menos:
 * - missing: conceito que você precisa e ainda não aprendeu (estrela apagada);
 * - weak: aprendido, mas marcado como difícil;
 * - stale: pré-requisito de algo e sem revisão há tempo demais (só entra se alguém depende dele, para não virar ruído).
 * Quanto mais estrelas dependem dela (cadeia inteira, tolera ciclos), mais sobe na lista.
 */
export function findGaps(stars: Star[], now: number): Gap[] {
  const byId = new Map(stars.map((s) => [s.id, s]));
  const direct = new Map<string, Star[]>(); // id → quem precisa dele
  for (const s of stars) for (const n of s.needs ?? []) if (byId.has(n) && n !== s.id) direct.set(n, [...(direct.get(n) ?? []), s]);

  const blocksOf = (id: string) => {
    const seen = new Set<string>([id]);
    const queue = [id];
    while (queue.length) for (const d of direct.get(queue.shift()!) ?? []) if (!seen.has(d.id)) (seen.add(d.id), queue.push(d.id));
    return seen.size - 1;
  };

  const out: Gap[] = [];
  for (const s of stars) {
    const needed = direct.get(s.id) ?? [];
    const blocks = blocksOf(s.id);
    const days = Math.max(0, Math.floor((now - lastTouch(s)) / DAY));
    const over = days - STALE_DAYS[confOf(s)];
    if (s.dark) out.push({ star: s, kind: "missing", score: 100 + 10 * blocks, needed, blocks, days });
    else if (confOf(s) === 1) out.push({ star: s, kind: "weak", score: 60 + 10 * blocks, needed, blocks, days });
    else if (blocks > 0 && over > 0) out.push({ star: s, kind: "stale", score: 30 + 5 * blocks + Math.min(20, Math.floor(over / 7)), needed, blocks, days });
  }
  return out.sort((a, b) => b.score - a.score || a.star.name.localeCompare(b.star.name));
}

export type Signal = { subjectId: string; reasons: string[] };
const MIN_EXERCISES = 10, WEAK_RATE = 0.6;

/** Matérias com sinal de lacuna: poucos acertos nos exercícios (a partir de 10 feitos) ou prova/trabalho corrigido abaixo da média. */
export function subjectSignals(exercises: Exercise[], exams: Exam[], subjects: Subject[], passGrade: number): Signal[] {
  const out: Signal[] = [];
  for (const sub of subjects) {
    const reasons: string[] = [];
    const mine = exercises.filter((e) => e.subjectId === sub.id);
    const done = mine.reduce((a, e) => a + e.done, 0);
    const ok = mine.reduce((a, e) => a + e.correct, 0);
    if (done >= MIN_EXERCISES && ok / done < WEAK_RATE) reasons.push(`Você acertou ${Math.round((ok / done) * 100)}% dos exercícios (${ok} de ${done}).`);
    for (const e of exams) if (e.subjectId === sub.id && typeof e.grade === "number" && e.grade < passGrade) reasons.push(`${e.title}: nota ${String(e.grade).replace(".", ",")}, abaixo da média ${String(passGrade).replace(".", ",")}.`);
    if (reasons.length) out.push({ subjectId: sub.id, reasons });
  }
  return out;
}
