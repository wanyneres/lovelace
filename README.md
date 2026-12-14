# Estudo

Aplicativo de estudos inspirado no Notion, com visual *soft pastel*. Feito com **Tauri 2** (desktop e mobile) + **React + TypeScript**.

## O que já funciona (v0.1)

- **Matérias** com **galeria de páginas** (cards com capa e ícone) e **quadro Kanban**.
- **Kanban** com arrastar e soltar entre colunas (mouse; no toque, segure ~0,25 s).
- **Editor de páginas** (TipTap): negrito, itálico, título, listas e citação. Salva sozinho.
- **Capa e ícone personalizados**: envie uma imagem (ela é reduzida antes de salvar), escolha uma cor ou um emoji.
- **Grade horária** semanal (seg–sáb) com aulas e blocos de estudo, e aviso de conflito de horário.
- **Hoje**: sugestão do que estudar agora, aulas do dia, resumo do quadro e páginas recentes.
- **Aparência**: tema Claro / Escuro / Automático e 6 fontes (empacotadas no app, funcionam offline).
- Layout responsivo: barra lateral no desktop, barra de abas embaixo no celular.

## Como rodar

Pré-requisitos: [Node.js 20+](https://nodejs.org) e [Rust](https://rustup.rs). No Windows, instale também o *Microsoft C++ Build Tools* (carga "Desenvolvimento para desktop com C++") e o WebView2 (já vem no Windows 11). Veja o guia oficial: <https://tauri.app/start/prerequisites/>.

```bash
npm install

# só a interface, no navegador (http://localhost:1420) — não precisa de Rust
npm run dev

# app desktop (abre a janela do Tauri)
npm run tauri dev

# gerar o instalador
npm run tauri build
```

### Celular

```bash
npm run tauri android init   # uma vez; precisa de Android Studio, SDK e NDK
npm run tauri android dev
```

iOS exige macOS + Xcode (`npm run tauri ios init`). Detalhes: <https://tauri.app/start/prerequisites/#mobile>.

## Estrutura

```
src/
  store.ts        estado + ações (persistido em localStorage)
  types.ts        tipos (Matéria, Página, Tarefa, Bloco da grade, Preferências)
  theme.ts        tema, fontes e hook que aplica no <html>
  ui.tsx          componentes pequenos (InlineAdd, Popover, leitura de imagem)
  views/          Hoje, Materias, Materia, Pagina, Kanban, Grade, Aparencia
  styles.css      tokens de cor (claro/escuro) e estilos
src-tauri/        casca Tauri (Rust), janela e ícones
```

## Limites conhecidos

- Os dados ficam no `localStorage` do app (cerca de 5 MB). Para muitas imagens, o próximo passo é gravar arquivos e usar SQLite.
- Sem sincronização entre aparelhos ainda.
- Sem menu `/` nem blocos de banco de dados dentro das páginas.
- A casca Tauri (Rust) ainda não foi compilada em todas as plataformas; a interface web foi testada no navegador.

## Próximos passos

Flashcards com repetição espaçada (FSRS), modo foco (pomodoro), links `[[entre páginas]]`, menu `/`, importar Markdown, SQLite + sincronização.
