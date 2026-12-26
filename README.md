# Vem Girar! — Roleta de Filmes e Jogos

[![Testes](https://github.com/PatrickCaramico/Girando/actions/workflows/testes.yml/badge.svg)](https://github.com/PatrickCaramico/Girando/actions/workflows/testes.yml)
[![Versão](https://img.shields.io/github/v/release/PatrickCaramico/Girando?label=vers%C3%A3o)](https://github.com/PatrickCaramico/Girando/releases/latest)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-7B2FD6)](LICENSE)

Roletas independentes para decidir em segundos o que assistir ou jogar: **Juntos**, **Só Eu**, **Jogos** e as que você criar.
HTML, CSS e JavaScript puro: sem instalação, sem build, sem login e sem chave de API.

**[Abrir o Vem Girar!](https://patrickcaramico.github.io/Girando/)** no celular ou no computador.

![Roleta com fatias coloridas por gênero, no tema neon](docs/desktop.png)

![A mesma roleta no tema pastel](docs/pastel.png)

<img src="docs/celular.png" alt="Tema pastel no celular" width="280">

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
2. Arraste a pasta extraída do lançamento para a página.
3. Abra o endereço gerado no celular e no PC.

Para atualizar, arraste a pasta de novo em *Deploys*, no mesmo site. Suas listas não são afetadas.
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
2. Dê um nome e escolha o tipo: *Filmes*, *Séries* (duração por episódio), *Jogos* ou
   *Livre* (restaurantes, passeios, tarefas). Subtítulo e ícone são opcionais.

Cada roleta tem lista, histórico, notas, filtros e estatísticas próprios, e todas entram no backup. O limite é 12.
Para renomear, trocar a cor, duplicar ou excluir, abra a roleta e toque em *Roleta*, no topo da lista.
Juntos, Só Eu e Jogos podem ser renomeadas, mas não excluídas.

## Cores por gênero

O **gênero principal** do item define a cor da fatia: romance é rosa, terror é preto, comédia é amarela.
Ao editar um item, *Cor da letra* deixa escolher preta ou branca para aquele gênero. No automático, o app usa a mais legível.
Um gênero que o app não conhece ganha uma cor calculada pelo nome, sempre a mesma em qualquer aparelho.
A legenda mostra os gêneros na roleta. Tocar em um deles filtra e deixa todas as fatias da mesma cor. Quem está sem gênero usa as cores da roleta.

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

Os outros gêneros usam a comemoração padrão. Ligue ou desligue no botão *Roleta Viva*. O som respeita o volume geral;
com o confete desligado ou com movimento reduzido no sistema, não há partículas.

## Máquina do tempo

O relógio no topo mostra o que mudou em cada versão e permite usar uma anterior.

- **Suas listas não correm risco.** A 1.0 e a 2.0 não conhecem as roletas criadas por você, então abrem com uma
  *cópia separada* de Juntos, Só Eu e Jogos. O que você mudar lá fica só lá.
- Antes de cada troca, o app guarda uma cópia de segurança neste navegador. Dá para restaurá-la na mesma janela.
- A faixa no topo da versão antiga traz de volta para a mais nova.
- Quando sair uma versão nova com o app aberto, aparece um aviso. Ele nunca recarrega sozinho.

## Backup e troca de aparelho

As listas ficam salvas **neste navegador, neste endereço**. O arquivo aberto no PC, o site no PC e o site no celular
são três cópias separadas. Limpar os dados do navegador apaga tudo, então vale baixar um backup de vez em quando.

- **Salvar:** ícone de download no topo → *Baixar backup*.
- **Restaurar ou levar para outro aparelho:** mesmo lugar → *Restaurar backup* e escolha o arquivo `.json`.
  O app confere o arquivo, pede confirmação e permite desfazer.

## Atalhos

| Tecla | Ação |
|---|---|
| Espaço | Girar |
| 1 / 2 / 3 | As três primeiras roletas (Juntos, Só Eu e Jogos) |
| F | Ampliar a roleta ou voltar |
| Esc | Fechar janela ou sair do modo ampliado |

## O que está pronto

- Roleta em Canvas com sorteio justo (`crypto`), ponteiro que quica, som, confete e resultado lido da posição final do disco.
- Aceitar, girar de novo, vetar, marcar como assistido/jogado e remover, com desfazer nas ações destrutivas.
- Modo eliminação (com todos ou com 8, 5 ou 3 finalistas) e "não repetir os últimos N".
- Melhor de 3 entre dois finalistas, com placar.
- Mandar o resultado no WhatsApp: abre a conversa com o texto pronto, e você escolhe para quem enviar.
- Estatísticas de cada roleta: nota média, tempo, ritmo por mês, gêneros e favoritos.
- Instalável no celular e no PC, com uso sem internet.
- Lista com formulário completo, adição rápida, colar vários, busca, status, notas, comentários e histórico.
- Filtros por plataforma, gênero e duração; backup em JSON e lista em texto.
- Celular, tablet e desktop; teclado, leitor de tela e movimento reduzido.

## Decisões tomadas

- **Aceitar não tira o filme da fila**: ele só sai quando você marca como assistido.
- **Veto e filtros valem para agora.** Aceitar ou marcar como assistido libera os vetos; fechar a aba limpa os dois.
- **Não repetir** começa em 3 e sempre deixa pelo menos 2 opções na roda. O modo eliminação ignora essa regra.
- **Na eliminação, quem é sorteado sai** e o último que sobra vence. Só o vencedor vai para o histórico.
- **No melhor de 3** as chances são sempre 50/50, mesmo que um dos filmes tenha prioridade maior.
- **Fechar o resultado sem escolher** registra "Sem decisão".
- **Filtro de duração** deixa de fora quem não tem duração informada (há uma opção para incluir). A lista inicial
  veio sem gênero e duração: preencha pelo lápis conforme quiser usar esses filtros.
- **Excluir pela lista** não pergunta, mas dá para desfazer. Remover pelo cartão do resultado pergunta antes.
- **`Título (2021)`**: quatro números entre parênteses são ano e ficam no título.
- **Configurações**: giro, não repetir e fatias são de cada roleta; som e confete valem para todas.
- **O tipo da roleta não muda depois de criada**, porque trocaria o sentido das durações (minutos ou horas).
- **Séries usam as plataformas e os gêneros dos filmes.** Quem abre a versão 2.1.0 vê essas roletas como de filmes; ao voltar, são de séries.
- **Duplicar** devolve todos os itens para a fila, sem notas nem histórico.
- **Restaurar um backup substitui tudo**, como antes. Se houver roletas suas que não estão nele, o aviso diz quais.
- **Roleta Viva nas disputas:** na eliminação e no melhor de 3, só o vencedor final ganha o efeito do gênero.
- **Lista inicial sem gênero**: as cores aparecem conforme você preenche. O app não adivinha.
- **Uma versão antiga só abre sem internet** se já tiver sido aberta antes naquele aparelho.
- **Fontes**: Unbounded e Figtree vêm do Google Fonts quando há internet. Sem ela, entram as do sistema.

## Arquivos

- `js/data.js`: roletas originais, tipos, lista inicial, exemplos e plataformas
- `js/core.js`: regras, armazenamento, migração e sorteio (sem tela)
- `js/cores.js` e `js/generos.js`: temas, contraste, cor e efeito de cada gênero
- `js/wheel.js`: desenho e giro
- `js/fx.js` e `js/viva.js`: som, confete e Roleta Viva
- `js/app.js`: interface
- `js/versoes.js` e `js/viagem.js`: linha do tempo e troca de versão
- `versoes/`: cópias das versões anteriores, geradas das tags
- `sw.js`, `manifest.json` e `icones/`: instalação e uso sem internet
- `testes/core.test.js`: testes (`npm test`, sem instalar nada)
- `Dockerfile` e `.github/workflows/`: testes automáticos e publicação do pacote a cada lançamento

### Lançar uma versão nova

1. Suba o número em `package.json`, `js/data.js` e `sw.js`, e inclua a versão em `js/versoes.js` e no `CHANGELOG.md`.
2. Rode `node ferramentas/arquivar.mjs`, que copia a versão anterior da tag para `versoes/`.
3. Rode `npm test`: ele confere se tudo isso bate.

## Próximas ideias

- Capas, sinopses, gênero e duração automáticos (TMDB, IGDB), que exigem chave
- Sincronizar celular e PC

## Licença

[MIT](LICENSE). As mudanças de cada versão estão no [CHANGELOG](CHANGELOG.md).
