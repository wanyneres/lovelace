// Just Start: transforma uma tarefa intimidante num primeiro passo de 2 a 5 minutos.
// Regras simples por palavra-chave (sem IA). Só `import type`, para rodar direto no Node nos testes.
import type { Exam, Task } from "./types";

export type Step = { text: string; minutes: 2 | 3 | 5 };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const RULES: { words: string[]; steps: Step[] }[] = [
  {
    words: ["exercicio", "lista", "questao", "questoes", "resolver", "prova", "simulado", "calculo"],
    steps: [
      { text: "Abra a lista e copie o enunciado da primeira questão", minutes: 2 },
      { text: "Resolva só a questão que parecer mais fácil", minutes: 5 },
    ],
  },
  {
    words: ["ler", "leitura", "capitulo", "artigo", "livro", "paper", "texto"],
    steps: [
      { text: "Abra o material e leia só o primeiro parágrafo", minutes: 2 },
      { text: "Leia a primeira seção e sublinhe 3 ideias", minutes: 5 },
    ],
  },
  {
    words: ["resumo", "resumir", "anotar", "anotacoes", "mapa mental", "fichamento"],
    steps: [
      { text: "Escreva o título e 3 tópicos que você já lembra, sem consultar", minutes: 3 },
      { text: "Escreva 3 frases explicando o tema com suas palavras", minutes: 5 },
    ],
  },
  {
    words: ["revisar", "revisao", "rever", "estudar", "memorizar", "decorar"],
    steps: [
      { text: "Leia só os títulos e marque 1 ponto que você não lembra", minutes: 3 },
      { text: "Explique em voz alta o tópico mais fácil, como se desse aula", minutes: 5 },
    ],
  },
  {
    words: ["escrever", "redacao", "relatorio", "trabalho", "ensaio", "artigo cientifico", "tcc"],
    steps: [
      { text: "Escreva uma frase ruim sobre o tema (pode apagar depois)", minutes: 2 },
      { text: "Liste 3 tópicos que o texto precisa ter", minutes: 5 },
    ],
  },
  {
    words: ["codigo", "programar", "implementar", "projeto", "app", "bug", "funcao"],
    steps: [
      { text: "Abra o projeto e rode ele uma vez", minutes: 2 },
      { text: "Escreva o nome de uma função e um comentário do que ela faz", minutes: 5 },
    ],
  },
  {
    words: ["flashcard", "cartao", "cartoes", "vocabulario", "ingles", "idioma", "palavras"],
    steps: [
      { text: "Escolha 3 palavras ou conceitos e escreva cada um num cartão", minutes: 3 },
      { text: "Faça 5 cartões e teste você mesmo", minutes: 5 },
    ],
  },
];

/** Passos que servem para qualquer tarefa; o primeiro é o mais fácil de todos. */
const GENERIC: Step[] = [
  { text: "Abra o material e deixe tudo pronto na tela", minutes: 2 },
  { text: "Escreva em 1 frase qual é a primeira coisa a fazer", minutes: 3 },
  { text: "Trabalhe só no primeiro pedacinho, sem pensar no resto", minutes: 5 },
];

/** 2 a 3 opções de primeiro passo, do menor para o maior. Sempre inclui um passo de 2 minutos. */
export function suggestSteps(title: string, tag = ""): Step[] {
  const text = ` ${norm(`${title} ${tag}`)} `;
  const rule = RULES.find((r) => r.words.some((w) => text.includes(` ${w}`) || text.includes(` ${w} `)));
  const steps = rule ? [...rule.steps] : [];
  if (!steps.some((s) => s.minutes === 2)) steps.unshift(GENERIC[0]);
  if (steps.length < 3) steps.push(rule ? GENERIC[1] : GENERIC[2]);
  const seen = new Set<string>();
  return steps.filter((s) => !seen.has(s.text) && seen.add(s.text)).sort((a, b) => a.minutes - b.minutes);
}

/** "Travei": devolve um passo ainda menor (sempre 2 minutos). */
export const shrink = (current: Step): Step =>
  current.minutes === 2 && current.text === GENERIC[0].text
    ? { text: "Só sente, respire e abra o material. Pode parar depois", minutes: 2 }
    : GENERIC[0];

/** Tarefa para sugerir primeiro: vence antes > já em andamento > matéria com prova mais próxima. */
export function pickTask(tasks: Task[], exams: Exam[], today: string): Task | undefined {
  const examOf = (subjectId: string) => exams.filter((e) => e.subjectId === subjectId && e.date >= today).map((e) => e.date).sort()[0] ?? "9999";
  const rank = (t: Task) => [t.due ?? "9999", t.status === "doing" ? 0 : 1, examOf(t.subjectId)] as const;
  return tasks
    .filter((t) => t.status !== "done")
    .sort((a, b) => {
      const [x, y] = [rank(a), rank(b)];
      return x[0].localeCompare(y[0]) || x[1] - y[1] || x[2].localeCompare(y[2]);
    })[0];
}
