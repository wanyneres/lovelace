// Frases da tela de carregamento: motivadoras ou engraçadinhas, no jeitinho brasileiro.
export const PHRASES = [
  "Respira fundo: o sol nasce pra todo mundo ☀️",
  "Café na mão, foco no coração ☕",
  "Calma, calma, tô carregando o cérebro…",
  "Estudar hoje pra não chorar na prova amanhã 😅",
  "Um passinho de cada vez, igual formiguinha 🐜",
  "Procrastinar é humano. Começar é divino.",
  "Já já a gente chega lá, tipo ônibus lotado: devagar, mas chega 🚌",
  "Bora, que o diploma não vai se imprimir sozinho 🎓",
  "Carregando… igual feijão na panela de pressão 🫘",
  "Faltou foco? Sobrou estrela. Faz um pedido ✨",
  "Mais um pouquinho e isso vira hábito 💪",
  "Seu eu do futuro agradece. Até mandou um pix de gratidão.",
  "A estrela cadente tá passando: pede pra passar de ano 🌠",
  "Quem estuda um tiquinho por dia não precisa de milagre na véspera.",
  "Dá-lhe revisão, que a constância é a mãe da aprovação 📚",
  "Ô trem bão, já já tá pronto, sô!",
  "Nem o soninho derrota quem tem planner 😴",
  "Vai com calma, mas vai. Quem desiste não tem história pra contar.",
  "Hidrata aí, ajeita a postura e bora de novo 💧",
  "Seu esforço de hoje é o orgulho de amanhã 🌱",
  "Aguenta firme: até a Wi-Fi do pensamento demora pra conectar.",
  "Tá difícil? Tá. Mas você é mais teimoso(a) que a matéria 😤",
];

/** Sorteia uma frase diferente da última mostrada. `rand` devolve um número em [0, 1). */
export function pickPhrase(last: string | null, rand: () => number = Math.random, list: string[] = PHRASES): string {
  const pool = list.length > 1 ? list.filter((p) => p !== last) : list;
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
}
