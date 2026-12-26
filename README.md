# Vem Girar! — Roleta de Filmes e Jogos

[![Testes](https://github.com/PatrickCaramico/Girando/actions/workflows/testes.yml/badge.svg)](https://github.com/PatrickCaramico/Girando/actions/workflows/testes.yml)
[![Versão](https://img.shields.io/github/v/release/PatrickCaramico/Girando?label=vers%C3%A3o)](https://github.com/PatrickCaramico/Girando/releases/latest)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-7B2FD6)](LICENSE)

Três roletas independentes (**Juntos**, **Só Eu** e **Jogos**) para decidir em segundos o que assistir ou jogar.
HTML, CSS e JavaScript puro: sem instalação, sem build, sem login e sem chave de API.

**[Abrir o Vem Girar!](https://patrickcaramico.github.io/Girando/)** no celular ou no computador.

![Roleta de jogos no computador, com a lista ao lado](docs/desktop.png)

<img src="docs/celular.png" alt="A mesma roleta no celular" width="280">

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
| 1 / 2 / 3 | Juntos / Só Eu / Jogos |
| Esc | Fechar janela |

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
- **Fontes**: Unbounded e Figtree vêm do Google Fonts quando há internet. Sem ela, entram as do sistema.

## Arquivos

- `js/data.js`: lista inicial, exemplos, plataformas e cores
- `js/core.js`: regras, armazenamento e sorteio (sem tela)
- `js/wheel.js`: desenho e giro
- `js/fx.js`: som e confete
- `js/app.js`: interface
- `sw.js`, `manifest.json` e `icones/`: instalação e uso sem internet
- `testes/core.test.js`: testes das regras (`npm test`, sem instalar nada)
- `Dockerfile` e `.github/workflows/`: testes automáticos e publicação do pacote a cada lançamento

## Próximas ideias

- Capas, sinopses, gênero e duração automáticos (TMDB, IGDB), que exigem chave
- Sincronizar celular e PC

## Licença

[MIT](LICENSE). As mudanças de cada versão estão no [CHANGELOG](CHANGELOG.md).
