# Lovelace

Aplicativo de estudos inspirado no Notion, com visual *soft pastel*. Feito com **Tauri 2** (desktop e mobile) + **React + TypeScript**.

## O que já funciona (v0.1)

- **Matérias** com **galeria de páginas** (cards com capa e ícone) e **quadro Kanban**.
- **Kanban** com arrastar e soltar entre colunas (mouse; no toque, segure ~0,25 s).
- **Editor de páginas** (TipTap), salva sozinho:
  - menu **"/"** com todos os blocos e **"[["** para linkar outra página (o link mostra o título atual e abre a página ao clicar);
  - **Markdown** ao digitar (`#`, `-`, `>`, ````, `**negrito**`…), mais importar e exportar `.md` na barra de ferramentas;
  - **LaTeX** (KaTeX): `$x^2$` na linha, `$$…$$` em bloco ou botão Σ; clique na fórmula para editar;
  - **código** com cores por linguagem (automática ou escolhida), **tabelas**, **toggles**, **2–4 colunas**, **destaques** coloridos (cor e emoji trocáveis), listas de tarefas, marca-texto, divisor.
  - **blocos extras** pelo menu "/" (digite o comando, ex.: `/h1`, `/todo`, `/5col`): subpágina (`/pagina`), sumário automático, breadcrumb, botão (abre uma tela, página ou link), bloco sincronizado (o mesmo conteúdo em várias páginas), diagrama **Mermaid**, **abas**, 2 a 5 colunas, títulos recolhíveis (`/toggleh1` a `/toggleh3`) e templates (aula, prova, reunião);
  - **cor do texto** (6 cores ou qualquer uma, com botão para voltar ao padrão) e **imagens** no meio da página: botão 🖼, colar ou arrastar; cada imagem é reduzida a 1200 px (JPEG) e salva dentro da página;
- **Capa e ícone personalizados**: envie uma imagem (ela é reduzida antes de salvar), escolha uma cor ou um emoji.
- **Planejador** (junta a grade horária): semestre com semana atual e dias restantes; **Calendário** mensal com provas, trabalhos, prazos, aulas e sessões de estudo; **Grade horária** semanal (seg–sáb) com aviso de conflito; **Notas** com pesos, média ponderada e quanto falta tirar para passar; **Plano de estudos** automático, que distribui blocos nas janelas livres (fora das aulas, domingo livre) priorizando provas e trabalhos próximos, de maior peso e com mais tarefas abertas. Sessões marcadas como feitas entram no registro de estudo; "Gerar de novo" mantém o que já foi feito.
- **Tela de carregamento**: ao recarregar a página (F5) e no botão **↻ Atualizar** (Painel e barra lateral) aparece uma estrela cadente com uma frase motivadora ou engraçada, escolhida ao acaso entre 22, sempre diferente da anterior. O botão busca na nuvem a versão mais recente dos seus dados (envia antes o que estiver pendente) e, sem conexão, avisa e mantém o que está no aparelho. A tela fica ao menos 1,5 s para dar tempo de ler; respeita a opção de animações *Desligadas* e o modo "reduzir movimento" do sistema.
- **SQL Playground**: banco SQLite de exemplo (alunos, cursos, matrículas) rodando dentro do app, sem internet. Escreva consultas (Ctrl + Enter), veja as tabelas e colunas, mexa à vontade (INSERT, UPDATE, DROP...) e use **Resetar** para voltar ao início. 10 desafios de fácil a difícil, com dica, solução e conferência automática do resultado (apelidos de coluna não importam; a ordem só conta se a solução usa ORDER BY). Desafios resolvidos ficam salvos só neste aparelho. Motor: sql.js, carregado só ao abrir a tela.
- **Constelação de conhecimentos** (gamificação): cada conceito aprendido vira uma estrela (nome + matéria). As estrelas da mesma matéria se ligam e formam uma constelação num céu noturno; clique numa estrela para ver a data ou apagá-la. Há um título que sobe com o total (Primeira luz → Observadora → Astrônoma → Via Láctea…) e uma barra até o próximo. Resolver um desafio do SQL Playground acende uma estrela sozinha (uma por desafio). As estrelas vão no mesmo documento que sincroniza com a conta.
- **Lacunas de conhecimento**: registre o que você sente que não sabe (estrela apagada, tracejada na Constelação) e ligue pré-requisitos ("para entender Derivadas, preciso de Limites"). O app lista o que revisar primeiro: lacunas, conceitos marcados como difíceis e pré-requisitos sem revisão há tempo demais (3, 14 ou 45 dias conforme a confiança). Quanto mais conceitos dependem de um (a cadeia toda conta), mais ele sobe. Mostra também matérias com sinais de lacuna: menos de 60% de acerto nos exercícios (a partir de 10 feitos) ou prova abaixo da média. Marque "Aprendi!", "Revisei e dominei" ou "Ainda difícil" para atualizar.
- **Calculadora de IRA (UnB)**: calcula o Índice de Rendimento Acadêmico pela fórmula oficial da Resolução CEG nº 0001/2020, IRA = Σ(E·Cr·Se) / Σ(Cr·Se), com E = SS 5, MS 4, MM 3, MI 2, II 1, SR 0, Cr = créditos e Se = semestre cursado (máximo 6); e a Média Ponderada, MP = Σ(D·E) / ΣD, só do módulo integrante. Cadastre disciplinas (menção, créditos, semestre, módulo livre) ou marque como "prevista" para simular o IRA projetado. A resolução não define arredondamento: o app mostra 4 casas.
- **Estágio** (Hub): seção própria, separada de disciplinas e conhecimentos, em abas. *Visão geral* (perfil com início e término previsto, progresso, indicadores, prioridades do dia, retrospectiva da semana, linha do tempo), *Diário* (14 tipos de registro, tecnologias, projeto, dificuldade, tempo, busca e filtros; cada registro abre uma página com editor de blocos), *Tarefas* (Kanban arrastável com prazo e tempo), *Projetos* e *Calendário* de atividades. Um aprendizado pode virar estrela na Constelação. Não registre credenciais nem dados confidenciais da empresa.
- **Disciplinas × Conhecimentos**: as matérias se dividem em *Disciplinas da universidade* (com provas, notas e média) e *Conhecimentos que quero adquirir* (ferramentas e assuntos por conta própria, como Git e GitHub ou SQL). Cada grupo tem sua seção na lateral e na lista de Matérias, e o botão "⇄ Mover" na matéria troca de grupo sem perder nada. Conhecimentos não aparecem na aba Notas do Planejador; tarefas, páginas, plano de estudos, Constelação e Lacunas funcionam igual nos dois. Matérias já existentes continuam como disciplinas.
- **Contas e sincronização**: login e cadastro com e-mail e senha (Supabase). Cada pessoa tem os próprios dados na nuvem; ao sair e entrar de novo, ou entrar em outro aparelho, tudo volta. Alterações offline ficam no aparelho e são enviadas quando a conexão volta. Sem o `.env` configurado, o app funciona como antes, só neste aparelho. Veja *Configurar contas* abaixo.
- **Meu Wrapped** (análises pessoais): resumo do período (7 dias, 30 dias, semestre ou tudo) com perfil divertido, tempo de estudo e comparação com o período anterior, dias estudando e maior sequência, exercícios resolvidos, taxa de acerto, conceitos aprendidos (páginas com anotações), matéria favorita, melhor dia e dia da semana favorito. Gráficos de horas por dia (ou por semana em períodos longos), distribuição por disciplina e taxa de acerto por disciplina. Exercícios são registrados em *+ Registrar exercícios*; o tempo vem dos registros de estudo e do Just Start.
- **Temas e espaços de trabalho** (tela Aparência): envie uma imagem com uma paleta de cores e o app extrai as cores dominantes e deriva o tema inteiro (fundos, cartões, cores das matérias, papel de parede em gradiente), com contraste do texto garantido nos modos claro e escuro; paletas prontas e cores editáveis; papel de parede (gradiente, cor ou imagem, com véu e desfoque); 6 fontes; ícones (cores, emoji ou letras); cantos, espaçamento, barra lateral (esquerda, direita ou só ícones) e animações; sons ambientes (chuva, ondas, vento, ruído marrom e branco) gerados offline. Cada **espaço de trabalho** guarda a própria aparência, som e layout do Painel (os blocos do Painel são arrastáveis, podem ficar largos ou ocultos, em *Personalizar*), enquanto matérias, páginas e tarefas são compartilhadas.
- **⚡ Just Start**: transforma uma tarefa intimidante num primeiro passo de 2 a 5 minutos. Escolha uma tarefa (a mais urgente vem sugerida, ou clique no ⚡ do card no Kanban), escolha ou escreva o primeiro passo e rode o timer. "Travei" troca por um passo ainda menor; ao terminar dá para continuar (+5 min), mudar de passo ou concluir a tarefa. Começar move o card para "Estudando" e o tempo (a partir de 20 s) entra no registro de estudo do Painel. Os passos vêm de regras por palavra-chave (exercício, ler, resumo, revisar, escrever, código…), sem IA.
- **Segundo cérebro**: grafo interativo com matérias, páginas e tags. Ligações: matéria–página, página–tag (tags usadas em 2+ páginas viram pontes entre matérias) e links `[[página]]` do editor. Arraste nós, dê zoom (roda ou pinça), busque, filtre por matéria, clique num nó para ver as conexões e abrir a página.
- **Painel** (tela inicial): foco do momento e recomendações calculadas por regras (provas próximas, tarefas atrasadas ou que vencem hoje, matérias paradas, janela livre na grade, meta semanal), próximas provas com progresso, aulas de hoje, gráfico de estudo da semana com meta e sequência de dias. Cards do Kanban aceitam prazo; o estudo é registrado em "+ Registrar estudo".
- **Aparência**: tema Claro / Escuro / Automático e 6 fontes (empacotadas no app, funcionam offline) e tamanho do texto de 80% a 150%.
- Layout responsivo: barra lateral no desktop, barra de abas embaixo no celular.

## Como rodar

Pré-requisitos: [Node.js 20+](https://nodejs.org) e [Rust](https://rustup.rs). No Windows, instale também o *Microsoft C++ Build Tools* (carga "Desenvolvimento para desktop com C++") e o WebView2 (já vem no Windows 11). Veja o guia oficial: <https://tauri.app/start/prerequisites/>.

```bash
npm install

# só a interface, no navegador (http://localhost:1420) — não precisa de Rust
npm run dev

# app desktop (abre a janela do Tauri)
npm run tauri dev

# testes da lógica do painel (Node 22.18+)
npm test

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
- Sem blocos de banco de dados dentro das páginas. No Markdown, colunas e destaques exportam de forma simplificada (não voltam como colunas/destaque ao importar); o export `.md` usa download do navegador e deve virar diálogo "Salvar como" no Tauri.
- A casca Tauri (Rust) ainda não foi compilada em todas as plataformas; a interface web foi testada no navegador.

## Próximos passos

Flashcards com repetição espaçada (FSRS), modo foco (pomodoro), links `[[entre páginas]]`, importar Markdown, SQLite + sincronização.

## Configurar contas (Supabase)

1. Crie um projeto gratuito em <https://supabase.com>.
2. No **SQL Editor**, cole e rode o conteúdo de `supabase/schema.sql` (cria a tabela `user_data` com segurança por linha: cada pessoa só acessa os próprios dados).
3. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (Project Settings > API, chave **anon/public**; nunca use a `service_role`).
4. Em **Authentication > Providers > Email**, escolha se o cadastro exige confirmação por e-mail. Para testar rápido, desligue "Confirm email".
5. Reinicie `npm run dev` (o Vite só lê o `.env` ao iniciar). Para gerar o app (`npm run tauri build`), o `.env` precisa existir nessa hora: as chaves entram no build.

Como funciona: o documento inteiro do app fica numa linha por pessoa, com cópia por conta no aparelho (`estudo:v1:<id>`). Em conflito, vence a alteração mais recente (a última a salvar). Ao sair da conta, a cópia local é apagada depois de enviar tudo.

### Nome de usuário

- No cadastro a pessoa escolhe um **usuário** (3 a 20 caracteres: letras sem acento, números e `_`; sempre minúsculo e único) além do e-mail. No login, o mesmo campo aceita **e-mail ou usuário**. Contas antigas, sem usuário, podem defini-lo em *Aparência > Conta*.
- Precisa rodar de novo o `supabase/schema.sql` (ele é repetível): cria a tabela `profiles`, o gatilho que grava o usuário no cadastro e as funções `email_for_username` e `username_available`.
- **Privacidade:** para entrar por usuário, o app precisa descobrir o e-mail dele antes do login, então `email_for_username` é chamável sem login. Na prática, quem souber um usuário consegue pedir o e-mail dessa conta ao banco. Se isso incomodar, use só e-mail no login (basta remover essa função).
- **E-mail inválido**: o app avisa o que está errado (falta o @, domínio sem ponto, espaços, etc.) antes de enviar, no cadastro, no login e na recuperação.

### Senhas e recuperação

- **Regra de senha** (cadastro e nova senha): 8 ou mais caracteres, uma maiúscula e um caractere especial. O app valida na tela, mas quem fala direto com a API ignora isso: para valer de verdade, defina o mesmo no Supabase em **Authentication > Sign In / Providers > Email** (Minimum password length = 8; Password requirements = maiúsculas + símbolos).
- **Hash da senha**: o app nunca guarda a senha. Ela viaja por HTTPS até o Supabase, que a guarda só como hash (bcrypt) e nunca a devolve. Fazer hash no app não ajudaria: o hash viraria a senha de fato e quem o roubasse entraria do mesmo jeito.
- **Recuperação**: em *Esqueci a senha* o Supabase envia um e-mail com um link de uso único. O link abre o app na tela *Criar nova senha*. Para funcionar, em **Authentication > URL Configuration** coloque o endereço do app em *Site URL* e em *Redirect URLs* (em desenvolvimento: `http://localhost:1420/`). O e-mail padrão do Supabase tem limite de poucos envios por hora; para uso real configure um SMTP próprio.
- **App de desktop (Tauri)**: o link do e-mail abre no navegador, não no app instalado. Para recuperar a senha por lá é preciso um endereço web do app (hospedado) em `VITE_AUTH_REDIRECT_URL`.

Limites: sem excluir conta pelo app, e dois aparelhos editando ao mesmo tempo sobrescrevem um ao outro (vale o mais recente).

## Instalador e atualização automática (Windows)

O app desktop se atualiza sozinho: ao abrir, ele procura uma versão nova nas *Releases* do GitHub e mostra "Nova versão X disponível → Atualizar agora". As atualizações são assinadas (a chave pública está em `src-tauri/tauri.conf.json`; a privada fica só com você, em `~/.tauri/lovelace.key`, e **nunca** vai para o git).

**Configuração (uma vez):** no GitHub, em *Settings → Secrets and variables → Actions*, crie:
- `TAURI_SIGNING_PRIVATE_KEY`: o conteúdo do arquivo `~/.tauri/lovelace.key`;
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: deixe vazio (a chave foi criada sem senha);
- `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`: os mesmos valores do seu `.env` (sem eles o instalador sai em modo "só neste aparelho").

**Publicar uma versão:** aumente `version` em `src-tauri/tauri.conf.json` e `package.json` (ex.: 0.1.1), faça commit e rode:

```
git tag v0.1.1
git push origin main --tags
```

O GitHub Actions gera o `.exe` e publica a Release (leva uns 10 min). Na primeira vez, baixe o `Lovelace_*_x64-setup.exe` da página de Releases; depois disso, os aparelhos se atualizam sozinhos. O endereço de atualização só funciona sem login se o repositório for **público**.
