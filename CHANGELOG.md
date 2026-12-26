# Histórico de versões

## 2.2.4 — 26/12/2026

- **Romance tem um rosa só.** Todas as fatias de Romance usam o mesmo tom, no neon e no pastel. Uma linha mais forte separa as vizinhas. Os outros gêneros continuam alternando.
- **Abre muito mais rápido.** Da segunda visita em diante o app abre pelo que está guardado no aparelho e baixa a versão nova por trás. O que vai para o ar é um pacote minificado; o código do repositório continua legível.
- **Cópias automáticas:** uma por dia em que algo mudou, as últimas 7, com *Restaurar* em *Configurações*.
- **Lembrete de backup**, no máximo a cada duas semanas, quando faz mais de um mês do último e as listas mudaram. Um medidor mostra o espaço usado e avisa antes de encher.
- **Lista da Juntos atualizada:** Destruição Final vira 1 e 2, os dois no Prime Video. Quem já usa recebe a correção uma vez, sem perder nota, histórico nem outros filmes. O 2 espera o 1 ser assistido.
  Nada ficou pendente de conferência: a duração do 2 (98 min) é a do Wikidata e do IMDb; o Prime Video mostra 97 e o AdoroCinema, 99.
- **Lista inicial com 40 filmes.** Os quatro sem plataforma definida entram sem nenhuma. Nela, Duna: Parte 2 também espera a Parte 1.
- **Listas grandes leves:** só as linhas que mudaram são redesenhadas, e toques seguidos viram uma gravação só.
- **Novidades em três telas** na primeira abertura depois de atualizar, e sempre em *Versões*.
- **Mais seguro no Netlify:** o pacote traz uma política de conteúdo e outros cabeçalhos de proteção.
- **Link com imagem** ao mandar o endereço no WhatsApp. O catálogo mostra quando as plataformas foram conferidas e avisa depois de três meses.
- **Leitor de tela:** três rótulos corrigidos, achados pelos novos testes de acessibilidade.
- **Por dentro:** `app.js` dividido por tela, testes no navegador e de acessibilidade a cada mudança, e capturas do README em WebP.

Medido antes e depois, no mesmo computador, com processador 4× mais lento e rede de celular simulada (150 ms, 1,6 Mbps). Valores do meio de três rodadas:

| | 2.2.3 | 2.2.4 |
|---|---|---|
| Primeira visita: roleta pronta para girar | 4,5 s | 2,8 s |
| Segunda visita: roleta pronta para girar | 2,4 s | 0,64 s |
| Segunda visita: baixado da internet | 187 KB em 27 pedidos | 2 KB em 2 pedidos |
| Lighthouse: desempenho | 48 | 73 |
| Lighthouse: primeiro desenho / pronto para interagir | 4,1 s / 6,6 s | 2,2 s / 3,9 s |
| Lighthouse: peso e pedidos, com as fontes | 263 KB em 32 | 229 KB em 9 |
| Marcar um item numa lista de 1.000, no computador | 1,7 s | 0,04 s |
| Capturas do README | 2,4 MB | 0,75 MB |
| Versões antigas publicadas | 2,9 MB | 2,1 MB |

## 2.2.3 — 26/12/2026

- **Novo tipo de roleta: Tabuleiro.** Cada jogo tem número de jogadores, duração da partida, categoria com cor própria, complexidade, idade e expansões.
- **Quantos vão jogar?** Escolha o número e a roleta mostra só os jogos que servem. O contador explica quem ficou de fora.
- **Registrar partida** guarda quando foi, quem jogou, quem venceu e se foi divertido. O jogo continua na roleta; quem ainda não foi à mesa ganha o selo *estreia*.
- **Quem começa?** sorteia o primeiro jogador num dado, sem mexer no resultado.
- **Emprestado** e **Quero comprar** ficam na lista e fora da roda, com um filtro para incluir.
- **Climas da mesa:** *Só nós dois*, *Grupo cheio*, *Partida rápida*, *Todo mundo junto*, *Pra rir* e *Quebra-cabeça*.
- **Clássicos no catálogo:** Catan, Azul, Pandemic, War, Detetive e outros se preenchem num toque. O modelo *Noite de tabuleiro* pode começar com alguns de exemplo.
- **Números da mesa:** partidas, tempo jogado, vitórias por pessoa e o jogo esquecido há mais tempo.

## 2.2.2 — 26/12/2026

- **O nome sorteado continua na roleta.** Ele só sai quando você marca como assistido ou jogado, desativa, exclui, veta ou filtra. Descansar os últimos sorteados virou opcional e vem desligado, também para quem já usava o app.
- **Já saíram:** botão com contador que mostra cada giro, quando foi e o que vocês decidiram. Dá para marcar *Já assisti* dali mesmo.
- **Resultado mais claro:** *Vamos assistir* e *Girar de novo* mantêm o nome na roda; *Já assisti* tira e pede a nota.
- **Tela inicial mais limpa:** a roleta fica no centro, os climas ocupam uma fileira só e os botões viraram uma barra compacta.
- **Mais filtros** e **Gêneros** abrem por cima da roleta. Os filtros ligados aparecem como etiquetas que você tira com um toque.
- **Lista recolhível** também no computador. O aparelho lembra se você deixou aberta ou fechada.
- **Me surpreenda** não tira mais ninguém da roda: quem nunca saiu ganha uma fatia maior.

## 2.2.1 — 26/12/2026

- **Lista inicial classificada:** os 39 filmes da Juntos já vêm com gênero, plataforma e duração, então a roda nasce colorida.
- Quem já tinha a lista recebe isso uma única vez, **só nos campos vazios**. O que você preencheu ou mudou não é tocado, e dá para desfazer no aviso.
- **Atualização com internet ruim:** se a rede cair no meio, o app não mistura mais a página de uma versão com o código de outra.

## 2.2.0 — 26/12/2026

- **Ideias pra vocês:** sugestões de um catálogo dentro do app, que aprendem o gosto de vocês sem sair do aparelho, com o motivo de cada uma, coleções (Natal, Halloween, coop para dois…) e o botão *Surpreenda-me*.
- **Modelos de roleta** já com itens e um **gerador de nomes** por tema e clima.
- **Cadastro automático:** o app reconhece o título mesmo com erro de digitação e completa gênero, duração, ano e plataforma provável, sem apagar o que você escreveu.
- **Cuidar da lista:** completar informações em cartões, repetidos, esquecidos, sempre vetados e continuações fora de ordem.
- **Importar** texto, links e CSV do Letterboxd com prévia editável, e **caixa de entrada** para o que você compartilha de outros aplicativos.
- **Climas de um toque**, *Não sei o que quero* em três perguntas, **fichas de veto** por pessoa e chance inteligente opcional.
- **Em andamento**, busca em todas as roletas (Ctrl+K), mudar vários de uma vez e arrastar itens e roletas.
- **Sagas:** a continuação espera a parte anterior.
- **Compartilhar** roleta por link e QR Code, resultado em imagem, sessão na agenda, **modo TV** e **retrospectiva** com conquistas.
- **Sincronização opcional** entre celular e PC, **roleta compartilhada** com nota de cada um e **giro ao vivo** nos dois aparelhos. Depende de uma configuração, explicada no README; sem ela, tudo segue só no aparelho.
- As listas e os backups da 1.0, 2.0 e 2.1 continuam valendo.

## 2.1.1 — 26/12/2026

- **Botão de tema** no topo: sol para o pastel, lua para o neon.
- **Tema claro com fundo branco e letras pretas**, inclusive nas fatias.
- **Terror em preto**, com letras brancas, nos dois temas.
- **Cor da letra por gênero:** preta, branca ou automática, ao editar um item.
- **Filtro de gênero em um tom só:** todas as fatias ficam com a mesma cor, e os botões de filtro também.
- **Tipo Séries** ao criar uma roleta, com duração por episódio.

## 2.1.0 — 26/12/2026

- **Roletas personalizadas:** crie, edite, duplique e exclua, até 12 no total, cada uma com lista e histórico próprios.
- **Cores por gênero** nas fatias, na lista, no resultado e nas estatísticas, com legenda que filtra.
- **Tema pastel**, além do neon, e a opção de seguir o sistema.
- **Tamanhos:** roleta maior, botão Ampliar e itens da lista em três tamanhos.
- **Roleta Viva:** som e animação conforme o gênero sorteado.
- **Máquina do tempo:** visite a 1.0 e a 2.0 e volte sem perder nada, com aviso quando sair versão nova.
- As listas e os backups da 1.0 e da 2.0 continuam valendo.

## 2.0.0 — 26/12/2026

- **Nome novo:** o Gira Aí! agora se chama **Vem Girar!**
- **Melhor de 3:** dois finalistas, chances iguais, vence quem ganhar dois giros.
- **WhatsApp:** botão no resultado que abre a conversa com o texto pronto.
- **Estatísticas** de cada roleta: nota média, tempo, ritmo por mês, gêneros e favoritos.
- **Instalar como aplicativo** e usar sem internet.
- As listas e os backups da 1.0 continuam valendo.

## 1.0.0 — 26/12/2026

Primeira versão.

- Três roletas independentes: Juntos, Só Eu e Jogos.
- Sorteio justo, com o resultado lido da posição final do disco.
- Aceitar, vetar, girar de novo, marcar como assistido/jogado e remover, com desfazer.
- Modo eliminação e "não repetir os últimos N".
- Filtros por plataforma, gênero e duração.
- Adição rápida, em massa e por formulário; notas, comentários e histórico.
- Backup em JSON e exportação em texto.
- Som, confete, atalhos de teclado e layout para celular, tablet e desktop.
