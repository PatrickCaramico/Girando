# Vem Girar! — Roleta de Filmes, Jogos e Tabuleiro

[![Testes](https://github.com/PatrickCaramico/Girando/actions/workflows/testes.yml/badge.svg)](https://github.com/PatrickCaramico/Girando/actions/workflows/testes.yml)
[![Versão](https://img.shields.io/github/v/release/PatrickCaramico/Girando?label=vers%C3%A3o)](https://github.com/PatrickCaramico/Girando/releases/latest)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-7B2FD6)](LICENSE)

Roletas independentes para decidir em segundos o que assistir ou jogar: **Juntos**, **Só Eu**, **Jogos** e as que você criar.
HTML, CSS e JavaScript puro: sem instalação, sem login e sem chave de API. Funciona sem internet.

**[Abrir o Vem Girar!](https://patrickcaramico.github.io/Girando/)** no celular ou no computador.

![Roleta com fatias coloridas por gênero, no tema neon](docs/desktop.webp)

![A mesma roleta no tema pastel](docs/pastel.webp)

![Roleta de tabuleiro para 2 jogadores, com o contador explicando quem ficou de fora](docs/tabuleiro.webp)

<img src="docs/celular-neon.webp" alt="Tema neon no celular" width="280"> <img src="docs/celular.webp" alt="Tema pastel no celular" width="280"> <img src="docs/ideias.webp" alt="Ideias pra vocês, com o motivo de cada sugestão" width="280"> <img src="docs/climas.webp" alt="Três perguntas para decidir" width="280">

## Usar no computador

1. Baixe o `vem-girar-*.zip` do [último lançamento](https://github.com/PatrickCaramico/Girando/releases/latest) e extraia.
2. Dê dois cliques em `index.html`.

### Com Docker

```bash
docker run --rm -p 8080:80 ghcr.io/patrickcaramico/girando:latest
```

Depois abra <http://localhost:8080>.

## Publicar a sua cópia no Netlify

1. Entre em <https://app.netlify.com/drop>.
2. Arraste a pasta extraída do `vem-girar-*.zip` do lançamento para a página. Ela já vem minificada e com os cabeçalhos de segurança (`_headers`).
3. Abra o endereço gerado no celular e no PC.

Para atualizar, arraste a pasta de novo em *Deploys*, no mesmo site. Se o site estiver ligado ao repositório no GitHub, não precisa: o `netlify.toml` cuida de tudo a cada mudança na `main`. Suas listas não são afetadas.
Quem tiver o link vê o app com a lista inicial, mas nunca as suas mudanças: elas ficam só no seu navegador.

## Instalar no celular

Não precisa de loja de aplicativos. Abra no celular o endereço do app: o
[GitHub Pages](https://patrickcaramico.github.io/Girando/) ou o seu no Netlify.

**Android (Chrome)**

1. Abra o endereço no Chrome.
2. Toque no ícone de ajustes do app, no canto de cima, e vá até *Usar como aplicativo*.
3. Toque em *Instalar* e confirme.

Se o botão não aparecer, abra o menu do Chrome (três pontinhos) e toque em *Adicionar à tela inicial* ou *Instalar app*.

**iPhone e iPad (Safari)**

1. Abra o endereço no Safari.
2. Toque em *Compartilhar* (o quadrado com a seta para cima).
3. Escolha *Adicionar à Tela de Início* e toque em *Adicionar*.

**No computador (Chrome ou Edge)**, use o mesmo botão *Instalar* em *Configurações → Usar como aplicativo*.

Bom saber:

- Abra uma vez com internet. Depois disso, o app funciona sem conexão.
- Escolha um endereço só e instale por ele: cada endereço guarda as próprias listas.
- No iPhone, o app instalado pode começar com a lista inicial, separado do Safari. Se você já mudou algo no
  navegador, baixe um backup antes e restaure dentro do app instalado.

## Criar as suas roletas

1. Toque em *+ Nova roleta*, ao lado das abas (no celular, só o *+*).
2. Dê um nome e escolha o tipo: *Filmes*, *Séries* (duração por episódio), *Jogos*,
   *Tabuleiro* ou *Livre* (restaurantes, passeios, tarefas). Subtítulo e ícone são opcionais.

Cada roleta tem lista, histórico, notas, filtros e estatísticas próprios, e todas entram no backup. O limite é 12.
Para renomear, trocar a cor, duplicar ou excluir, abra a roleta e toque em *Roleta*, no topo da lista.
Juntos, Só Eu e Jogos podem ser renomeadas, mas não excluídas.

Em *Comece de um modelo* há roletas prontas ("Só Terror", "Jogos Coop", "Restaurantes"…), com tudo editável antes de criar.
*Sugerir nome* combina o tipo com um clima, e pode ser tocado até agradar.

## Jogos de tabuleiro

O tipo *Tabuleiro* guarda, em cada jogo, o número de jogadores, a duração da partida (pode ser faixa: 30–60), a categoria, a complexidade, a idade e as expansões.
O modelo *Noite de tabuleiro* começa vazio ou com oito clássicos de exemplo, que se apagam de uma vez.

- **Quantos vão jogar?** Toque em + e − e a roda fica só com os jogos que servem. O contador diz quantos ficaram de fora e por quê. Jogo sem número de jogadores fica de fora enquanto houver um número escolhido.
- **Situação:** *Emprestado* e *Quero comprar* ficam na lista e fora da roda. Em *Mais filtros* dá para incluí-los.
- **Registrar partida** guarda data, quem jogou, quem venceu (também *Todo mundo* ou *Ninguém ou empate*) e a diversão. **O jogo continua na roleta.** Para apagar uma partida, abra *Registrar partida* do mesmo jogo.
- **Quem começa?** rola um dado e escolhe o primeiro jogador entre os nomes marcados. O jogo sorteado não muda.
- **Estreia:** quem nunca foi à mesa ganha um selo. Em *Configurações*, *Dar vez às estreias* dobra a chance deles.
- **Estatísticas:** partidas, tempo de mesa, mais jogados, vitórias por pessoa e o esquecido há mais tempo.

## Ideias e catálogo

*Ideias pra vocês* sugere o que ver ou jogar a partir de um catálogo de cerca de 350 títulos que vem dentro do app.

- Cada cartão diz por que apareceu. *Adicionar*, *Já vi*, *Depois* (volta em uns dias) e *Não quero* (não volta) ensinam o gosto de vocês.
- Ele nunca sugere o que já está em alguma roleta, foi visto ou recusado. O aprendizado fica no aparelho.
- Em *Configurações*, a estrela marca as plataformas que vocês têm: elas ganham prioridade.
- Uma coleção (Natal, Halloween, para chorar…) vira roleta em um toque.

O mesmo catálogo preenche os itens que você adiciona. Só um título reconhecido sem dúvida é completado sozinho, e só nos campos vazios.
Com títulos parecidos o app pergunta. O que ele não conhece entra normalmente, sem gênero, e aparece em *Cuidar da lista*.
**A plataforma é uma sugestão de 26/12/2026:** os catálogos mudam, então confira antes. Depois de três meses sem nova curadoria, o próprio app avisa.

## Quem sai e quem fica na roleta

O nome sorteado **continua na roda** e pode sair de novo. Ele só sai quando você:

- marca como assistido ou jogado (*Já assisti*, no resultado, na lista ou em *Já saíram*). Em roletas de tabuleiro, registrar a partida não tira o jogo;
- desativa ou exclui o item;
- veta na sessão, usa um filtro, está numa disputa ou a saga espera a parte anterior.

**Já saíram**, embaixo da roleta, é o histórico de giros: título, quando saiu e o que vocês decidiram. É diferente de *Assistidos*, que fica na lista.
Limpar os giros não apaga itens, notas nem assistidos.

Quem preferir pode ligar *Descansar os últimos sorteados (opcional)* em *Configurações*.

## Decidir rápido

- **Climas:** *Noite com a Lara*, *Sexta do Terror*, *Sessão rápida*… aplicam os filtros e já giram. Em *Editar* dá para mudar, excluir ou salvar o filtro atual como um clima novo, para uma roleta ou para todas.
- **Não sei o que quero:** três perguntas montam o filtro. Se nada combinar, ele afrouxa e avisa.
- **Fichas de veto:** em *Configurações → A dois*, cada um tem um veto por noite (dá para mudar). Acabou a ficha, a roleta manda. A noite vira às 5h.
- **Chance inteligente:** opcional e desligada de início. O que espera há meses ganha fatia maior, e *Ver por quê* explica cada chance.

## Cuidar da lista

O botão reúne *Completar informações*, *Caixa de entrada*, *Organizar* e a saúde da lista (repetidos, esquecidos, sempre vetados, continuações).

- **Importar:** cole texto ou links, ou abra um CSV do Letterboxd ou de planilha (título, ano, nota, data). A prévia deixa corrigir tudo antes.
- **Compartilhar para o app:** no Android, com o app instalado, *Vem Girar!* aparece no menu Compartilhar. O iPhone não oferece isso a apps da web: use *Colar* na caixa de entrada.
- **Organizar:** arraste pela alça (ou use as setas nela) e mude gênero, plataforma ou status de vários. As abas também se arrastam: no celular, segure um instante.
- **Sagas:** preencha *Saga* e *Parte* no item. A parte 2 só entra na roda depois da 1, a não ser que você toque em *Sortear mesmo assim*.

## Compartilhar, TV e retrospectiva

- **Mandar uma cópia** (em *Roleta*) gera link e QR Code com os títulos da fila. Notas, comentários, observações e histórico não vão. O conteúdo fica depois do `#` do endereço, que o navegador não envia ao servidor.
- No resultado: *Marcar horário* (Google Agenda ou um arquivo de lembrete), *WhatsApp* e *Imagem*.
- **Modo TV:** em *Ampliar*, qualquer tecla ou uma sacudida no celular gira, e a tela não apaga.
- **Retrospectiva:** em *Estatísticas*, o mês ou o ano de vocês em uma imagem.

## Sincronizar celular e PC

É opcional. Sem configurar nada, o app funciona completo e as listas ficam só no aparelho.
Para ligar, o dono do site cria um projeto gratuito no [Supabase](https://supabase.com) uma vez, em uns 10 minutos:

1. Crie uma conta e um projeto em <https://supabase.com/dashboard>. Escolha a região *São Paulo* e guarde a senha do banco: o app não precisa dela.
2. Em **Authentication → Sign In / Providers**, ligue **Allow anonymous sign-ins** e salve. Ninguém precisa de e-mail ou senha.
3. Em **SQL Editor**, cole todo o conteúdo de [`nuvem/supabase.sql`](nuvem/supabase.sql) e clique em **Run**.
4. Em **Project Settings → API Keys**, copie a chave **pública** (*publishable*, começa com `sb_publishable_`). O endereço do projeto fica em **Data API** e termina em `.supabase.co`.
5. Cole os dois em `js/config.js`, na pasta que você publica, e publique o site. Esse arquivo fica separado do pacote justamente para isso; nos aparelhos que já têm o app, a mudança vale na segunda abertura.

> **Nunca** cole a chave secreta (`sb_secret_…` ou `service_role`). O app se recusa a usá-la. A pública pode ficar no site porque as
> tabelas são fechadas: só dá para chamar as funções do arquivo SQL, e cada uma confere se aquele aparelho tem acesso.

Depois, nos aparelhos:

1. No primeiro, *Configurações → Sincronizar aparelhos → Começar por aqui*.
2. Toque em *Conectar outro aparelho* e aponte a câmera do outro para o QR Code, ou digite o código. Ele vale 10 minutos, uma vez.
3. Se os dois tiverem listas, escolha entre juntar, usar a nuvem ou usar o aparelho. Antes, fica guardada uma cópia dos dois lados.

Como se comporta:

- **Sem internet** tudo funciona, e o que mudou sobe depois. O topo da lista mostra *Sincronizado* ou quantas mudanças esperam.
- **Mudou nos dois lados?** Fica a mais recente, item por item, e a outra continua disponível em *Conflitos resolvidos*. Editar vence excluir.
- **Roleta a dois:** *Roleta → Usar com outra pessoa* convida por link. Vocês veem a mesma lista, quem adicionou e a nota de cada um. As outras roletas não aparecem.
- **Girar ao vivo:** a roda anda igual em todos os aparelhos, com veto e votação entre finalistas. Dá para convidar alguém só por hoje.
- *Baixar tudo* e *Apagar tudo da nuvem* ficam na mesma janela.
- Tema, tamanho e som são de cada aparelho.
- O plano gratuito do Supabase pausa projetos parados por cerca de uma semana. As listas continuam nos aparelhos; reative no painel e a sincronização volta.

## Cores por gênero

O **gênero principal** do item define a cor da fatia: romance é rosa, terror é preto, comédia é amarela.
Ao editar um item, *Cor da letra* deixa escolher preta ou branca para aquele gênero. No automático, o app usa a mais legível.
Um gênero que o app não conhece ganha uma cor calculada pelo nome, sempre a mesma em qualquer aparelho.
Vizinhas do mesmo gênero alternam entre tons próximos, menos **Romance, que tem um rosa só**: ali quem separa as fatias é uma linha mais forte.
O botão *Gêneros* abre a legenda, com quantos títulos há de cada um. Tocar em um deles filtra e deixa todas as fatias da mesma cor. Quem está sem gênero usa as cores da roleta.

## Temas e tamanhos

O sol ou a lua no topo troca entre pastel e neon. Em *Configurações → Aparência* há mais opções:

- **Tema:** Neon, Pastel ou Automático, que segue o claro/escuro do sistema.
- **Itens da lista:** Compacto, Confortável ou Grande.

O botão *Ampliar* (tecla F) deixa só a roleta na tela, bom para a TV. *Voltar* ou Esc desfaz.

## Roleta Viva

Com ela ligada, o brilho acompanha o gênero no fim do giro e o resultado comemora no clima dele.

| Gênero | Efeito |
|---|---|
| Terror | Risada, sinos, névoa, lua e morcegos |
| Ação, Guerra | Explosão, faíscas e uma tremidinha |
| Romance | Corações e arpejo |
| Comédia | Confete em dobro e assobio |
| Ficção científica | Estrelas, feixe de luz e laser |
| Suspense, Mistério, Crime | Batimento cardíaco e bordas escurecendo |
| Drama | Chuva e piano |
| Animação, Fantasia | Bolhas, brilhos e sininhos |
| Corrida / Tiro / Puzzle / Plataforma | Motor / mira / peças / moedas |
| Aventura, RPG, Roguelike, Metroidvania | Fanfarra |
| Roletas de tabuleiro, qualquer categoria | Dados rolando e peões pulando |

Os outros gêneros usam a comemoração padrão. Ligue ou desligue no botão *Roleta Viva*. O som respeita o volume geral;
com o confete desligado ou com movimento reduzido no sistema, não há partículas.

## Máquina do tempo

O relógio no topo mostra o que mudou em cada versão e permite usar uma anterior.

- **Suas listas não correm risco.** A 1.0 e a 2.0 não conhecem as roletas criadas por você, então abrem com uma
  *cópia separada* de Juntos, Só Eu e Jogos. O que você mudar lá fica só lá.
- Antes de cada troca, o app guarda uma cópia de segurança neste navegador. Dá para restaurá-la na mesma janela.
- A faixa no topo da versão antiga traz de volta para a mais nova.
- Quando sair uma versão nova, ela é baixada por trás e vale na próxima abertura. Com o app aberto, aparece um aviso com *Atualizar agora*. Ele nunca recarrega sozinho.

## Backup e troca de aparelho

As listas ficam salvas **neste navegador, neste endereço**. O arquivo aberto no PC, o site no PC e o site no celular
são três cópias separadas. Limpar os dados do navegador apaga tudo, então vale baixar um backup de vez em quando.

- **Salvar:** ícone de download no topo → *Baixar backup*.
- **Pela câmera:** *Mostrar QR Code* leva o backup inteiro, quando ele é pequeno o bastante.
- **Restaurar ou levar para outro aparelho:** mesmo lugar → *Restaurar backup* e escolha o arquivo `.json`.
  O app confere o arquivo, pede confirmação e permite desfazer.

### Cópias automáticas

O app guarda sozinho como suas listas estavam em cada dia em que algo mudou, e fica com os **últimos 7**.
Para voltar: *Configurações → Cópias automáticas → Restaurar* e confirme. O que você tinha antes vira uma cópia também.

Elas ficam só neste navegador, então não substituem o backup baixado. Se fizer mais de um mês do último e as listas tiverem mudado,
aparece um lembrete, no máximo a cada duas semanas. Ali mesmo há um medidor do espaço usado, com aviso a partir de 80%.

## Atalhos

| Tecla | Ação |
|---|---|
| Espaço | Girar |
| 1 / 2 / 3 | As três primeiras roletas (Juntos, Só Eu e Jogos) |
| F | Ampliar a roleta ou voltar |
| Ctrl + K | Buscar em todas as roletas |
| Qualquer tecla | No modo ampliado, girar |
| Esc | Fechar janela ou sair do modo ampliado |

## O que está pronto

- Roleta em Canvas com sorteio justo (`crypto`), ponteiro que quica, som, confete e resultado lido da posição final do disco.
- Combinar, girar de novo, vetar, marcar como assistido/jogado e remover, com desfazer nas ações destrutivas.
- Modo eliminação (com todos ou com 8, 5 ou 3 finalistas).
- Melhor de 3 entre dois finalistas, com placar.
- Mandar o resultado no WhatsApp: abre a conversa com o texto pronto, e você escolhe para quem enviar.
- Estatísticas de cada roleta: nota média, tempo, ritmo por mês, gêneros e favoritos.
- Instalável no celular e no PC, com uso sem internet.
- Lista com formulário completo, adição rápida, colar vários, busca, status, notas, comentários e histórico.
- Filtros por plataforma, gênero e duração; backup em JSON e lista em texto.
- Ideias, climas, sagas, importação, links, retrospectiva e sincronização opcional, explicados acima.
- Celular, tablet e desktop; teclado, leitor de tela e movimento reduzido.

## Decisões tomadas

- **Combinar (*Vamos assistir*) não tira o filme da fila**: ele só sai quando você marca como assistido.
- **A lista abre ou fecha por aparelho.** Essa preferência não vai para o backup nem para a nuvem. Ela começa aberta, para quem chega saber onde adicionar.
- **Veto e filtros valem para agora.** Combinar ou marcar como assistido libera os vetos; fechar a aba limpa os dois.
- **Descansar os últimos sorteados** vem desligado. Na 2.2.2 ele foi zerado uma vez em todas as roletas, e em backups mais antigos ao restaurar. Se você religar, a escolha fica.
  Ligado, sempre deixa pelo menos 2 opções na roda, e o modo eliminação ignora essa regra.
- **Me surpreenda** dobra a chance de quem nunca saiu, sem tirar ninguém.
- **Na eliminação, quem é sorteado sai** e o último que sobra vence. Só o vencedor vai para o histórico.
- **No melhor de 3** as chances são sempre 50/50, mesmo que um dos filmes tenha prioridade maior.
- **Fechar o resultado sem escolher** registra "Sem decisão".
- **Filtro de duração** deixa de fora quem não tem duração informada (há uma opção para incluir). Use
  *Completar informações* para preencher o que falta.
- **Excluir pela lista** não pergunta, mas dá para desfazer. Remover pelo cartão do resultado pergunta antes.
- **`Título (2021)`**: quatro números entre parênteses são ano e ficam no título.
- **Configurações**: giro, descanso e fatias são de cada roleta; som e confete valem para todas.
- **O tipo da roleta não muda depois de criada**, porque trocaria o sentido das durações (minutos ou horas).
- **Séries usam as plataformas e os gêneros dos filmes.** Quem abre a versão 2.1.0 vê essas roletas como de filmes; ao voltar, são de séries.
- **Tabuleiro é gravado como um tipo de jogos.** Quem abre uma versão anterior vê a roleta como de jogos, com minutos lidos como horas; ao voltar, está tudo como antes, partidas incluídas.
- **Tempo de mesa** é uma estimativa: usa a duração informada de cada jogo, e uma faixa conta pelo meio.
- **Vitória de *Todo mundo*** conta para cada pessoa que jogou, o que combina com jogos cooperativos.
- **O catálogo de tabuleiro** segue as edições mais comuns. Se a sua caixa disser outra coisa, vale a caixa: edite o item.
- **Duplicar** devolve todos os itens para a fila, sem notas nem histórico.
- **Restaurar um backup substitui tudo**, como antes. Se houver roletas suas que não estão nele, o aviso diz quais.
- **Roleta Viva nas disputas:** na eliminação e no melhor de 3, só o vencedor final ganha o efeito do gênero.
- **Lista inicial classificada uma vez só.** Ao atualizar para a 2.2.1 (ou restaurar um backup mais antigo), os filmes iniciais da Juntos ganham gênero e duração
  onde estava vazio. Se depois você apagar um desses campos, ele continua apagado. Os quatro filmes da lista oficial sem plataforma ficam sem.
- **Destruição Final 1 e 2.** Quem já usava recebe a correção uma vez: o item antigo é renomeado, sem perder nada, e o 2 entra logo depois. A marca mora na roleta,
  então vale também para backup antigo e sincronização, e quem apagar o 2 não o vê voltar.
- **O catálogo foi feito à mão.** Ano e duração foram comparados com o Wikidata durante a curadoria; no uso, o app não consulta nada na internet.
- **Áudio dublado** só é preenchido quando se sabe. Senão fica *Não sei*, e o filtro *Só dublado* deixa o item de fora.
- **Sessão rápida** é filme de até 90 minutos, episódio de até 30 ou jogo de até 4 horas.
- **Sempre vetado** quer dizer desativar, nunca excluir.
- **Sincronizar sem e-mail:** o código no outro aparelho substitui conta e senha. Quem perder todos os aparelhos conectados perde o acesso à nuvem, então o backup continua valendo.
- **Restaurar um backup pausa a sincronização** e pergunta de novo o que fazer, para não apagar nada nos outros aparelhos.
- **A visita de uma noite** acompanha, veta e vota, mas não muda a lista nem gira.
- **Uma versão antiga só abre sem internet** se já tiver sido aberta antes naquele aparelho.
- **O app abre pelo que está guardado** e só depois procura novidade. Por isso a versão nova aparece na abertura seguinte, e não na mesma.
- **Uma semana sem mexer não gera cópias iguais:** a cópia do dia só entra se algo mudou desde a última.
- **Listas com mais de 200 itens à vista** aparecem aos poucos, conforme você rola. Ao organizar, aparecem todos.
- **Gravar espera um quarto de segundo**, para juntar toques seguidos. Fechar ou esconder a página grava na hora.
- **As versões arquivadas ficam inteiras no repositório**, iguais às tags, e são minificadas só no que vai para o ar.
- **A política de segurança libera sempre `*.supabase.co`**, porque o `config.js` é preenchido depois do pacote pronto. Um Supabase em endereço próprio precisa entrar no `connect-src` do `_headers`.
- **No GitHub Pages não há cabeçalhos de segurança**, porque ele não permite configurá-los. O resto é igual.
- **Fontes**: Unbounded e Figtree vêm do Google Fonts quando há internet. Sem ela, entram as do sistema.

## Arquivos

- `js/data.js`: roletas originais, tipos, lista inicial, exemplos e plataformas
- `js/core.js`: regras, armazenamento, migração e sorteio (sem tela)
- `js/cores.js` e `js/generos.js`: temas, contraste, cor e efeito de cada gênero
- `js/wheel.js`: desenho e giro
- `js/fx.js` e `js/viva.js`: som, confete e Roleta Viva
- `js/app.js`: base da interface: estado, desenho, giro e itens
- `js/copias.js`: cópias automáticas, lembrete e espaço (sem tela)
- `js/tabuleiro.js`: partidas, vitórias e números dos jogos de tabuleiro (sem tela)
- `js/catalogo.js`: catálogo de títulos; `js/ideias.js`, `js/decisao.js` e `js/listas.js`: regras de sugestão, climas e listas (sem tela)
- `js/partilha.js` e `js/qr.js`: links, agenda e QR Code
- `js/sinc.js`, `js/config.js` e `nuvem/supabase.sql`: sincronização opcional
- `js/telas-*.js`: telas de cada uma dessas partes
- `js/versoes.js` e `js/viagem.js`: linha do tempo e troca de versão
- `versoes/`: cópias das versões anteriores, geradas das tags
- `sw.js`, `manifest.json` e `icones/`: instalação e uso sem internet
- `testes/`: testes de lógica (`npm test`, sem instalar nada), com uma imitação da nuvem para testar a sincronização
- `testes/navegador/`: testes no navegador, acessibilidade e capturas de referência
- `ferramentas/publicar.mjs`: monta a pasta `publicar/`; `ferramentas/servir.mjs`: servidor local, com os cabeçalhos do Netlify
- `ferramentas/catalogo.mjs`: compara o catálogo com o Wikidata, só para a curadoria
- `Dockerfile` e `.github/workflows/`: testes automáticos e publicação da página e do pacote

### Mexer no código

O `index.html` da raiz abre direto do disco, com o código legível: é só editar e recarregar. O que vai para o ar é montado à parte:

```bash
npm install          # uma vez
npm run publicar     # monta publicar/: um .js, um .css, _headers e a lista do que fica guardado
npm run navegador    # testes no navegador, em cima dessa pasta
```

Na primeira vez, `npx playwright install chromium` baixa o navegador dos testes. Para usar o Edge ou o Chrome já instalado, defina `NAVEGADOR=msedge` ou `NAVEGADOR=chrome`.
Mudou o visual de propósito? Refaça as capturas com `ATUALIZAR=1`.

### Lançar uma versão nova

1. Suba o número em `package.json`, `js/data.js`, `sw.js` e no começo do `index.html`, e inclua a versão em `js/versoes.js` e no `CHANGELOG.md`.
2. Rode `node ferramentas/arquivar.mjs`, que copia a versão anterior da tag para `versoes/`.
3. Rode `npm test`: ele confere se tudo isso bate. Depois, `npm run navegador`.
4. Compacte o conteúdo de `publicar/` como `vem-girar-X.zip` e anexe ao lançamento.

## Próximas ideias

- **v3:** integração opcional com API (TMDB para filmes e séries, RAWG para jogos), com a chave de cada usuário, para capas, sinopses e títulos fora do catálogo

## Licença

[MIT](LICENSE). As mudanças de cada versão estão no [CHANGELOG](CHANGELOG.md).
