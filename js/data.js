/* Vem Girar! — dados iniciais e textos de cada roleta.
   Tudo fica pendurado em um único objeto global (GA) para funcionar também
   abrindo o index.html direto do disco (módulos ES não funcionam em file://). */
var GA = globalThis.GA || (globalThis.GA = {});

GA.VERSAO_APP = '2.2.4'; // igual em package.json e sw.js (há teste)

// Textos que acompanham o tipo da roleta.
GA.TIPOS = {
  filmes: {
    nomeTipo: 'Filmes', figura: 'filme', feito: 'assistido', feitos: 'Assistidos', marcar: 'Marcar como assistido', vamos: 'Vamos assistir', ja: 'Já assisti',
    onde: 'Plataforma', semOnde: 'Sem plataforma', tempo: 'de filme', generos: 'Gêneros mais vistos',
    vazio: 'Coloque aqui o que você quer ver.'
  },
  // Séries são gravadas como filmes + subtipo: usam as mesmas plataformas e gêneros, e a 2.1.0, que não as conhece, não estraga nada.
  series: {
    comoTipo: 'filmes',
    nomeTipo: 'Séries', figura: 'tv', feito: 'assistido', feitos: 'Assistidos', marcar: 'Marcar como assistida', vamos: 'Vamos assistir', ja: 'Já assisti',
    onde: 'Plataforma', semOnde: 'Sem plataforma', tempo: 'em um episódio de cada', generos: 'Gêneros mais vistos',
    pergunta: 'Que série vamos ver hoje?', convite: 'A roleta decidiu! Hoje a série é:',
    vazio: 'Coloque aqui as séries que você quer ver.'
  },
  jogos: {
    nomeTipo: 'Jogos', figura: 'jogo', feito: 'jogado', feitos: 'Jogados', marcar: 'Marcar como jogado', vamos: 'Vamos jogar', ja: 'Já joguei',
    onde: 'Plataforma', semOnde: 'Sem plataforma', tempo: 'jogando', generos: 'Gêneros mais jogados',
    vazio: 'Junte aqui o backlog e deixe a roleta escolher.'
  },
  // Tabuleiro usa o mesmo truque, com 'jogos'. As 2.2.x apagam subtipo que não conhecem, então a definição leva também
  // `modo`, um campo a mais que todas elas guardam (ver criarDefinicao).
  tabuleiro: {
    comoTipo: 'jogos',
    nomeTipo: 'Tabuleiro', figura: 'dado', feito: 'jogado', feitos: 'Jogados', marcar: 'Registrar partida', vamos: 'Vamos jogar', ja: 'Registrar partida',
    onde: 'Onde', semOnde: 'Sem lugar', tempo: 'de mesa', generos: 'Categorias mais jogadas',
    pergunta: 'O que vamos jogar na mesa hoje?', convite: 'A roleta decidiu! Hoje o jogo é:',
    vazio: 'Coloque aqui os jogos da sua prateleira.'
  },
  livre: {
    nomeTipo: 'Livre', figura: 'estrela', feito: 'concluído', feitos: 'Concluídos', marcar: 'Marcar como concluído', vamos: 'Vamos nessa', ja: 'Já fizemos',
    onde: 'Local', semOnde: 'Sem local', tempo: 'no total', generos: 'Categorias mais escolhidas',
    vazio: 'Restaurantes, passeios, tarefas: o que você quiser sortear.'
  }
};

// As três originais. Não podem ser excluídas, mas aceitam outro nome, subtítulo e cor.
// As criadas pela pessoa ficam junto dos dados, em estado.definicoes.
GA.ROLETAS = {
  juntos: {
    nome: 'Juntos', sub: 'Com a Lara', tipo: 'filmes', cor: 'roxo',
    pergunta: 'O que vamos assistir hoje?',
    convite: 'A roleta decidiu! Hoje vamos assistir:',
    vazio: 'Coloquem aqui os filmes que vocês querem ver juntos.'
  },
  solo: {
    nome: 'Só Eu', sub: 'Minha sessão', tipo: 'filmes', cor: 'ciano',
    pergunta: 'O que eu vou assistir hoje?',
    convite: 'A roleta decidiu! Hoje vou assistir:',
    vazio: 'Aquele filme que só você quer ver mora aqui.'
  },
  jogos: {
    nome: 'Jogos', sub: 'Próxima partida', tipo: 'jogos', cor: 'verde',
    pergunta: 'O que eu vou jogar hoje?',
    convite: 'A roleta decidiu! Hoje vou jogar:'
  }
};

// Ícones que uma roleta pode usar (símbolos do index.html).
GA.ICONES = { filme: 'Claquete', jogo: 'Controle', coracao: 'Coração', estrela: 'Estrela', lua: 'Lua', garfo: 'Garfo e faca', tv: 'TV', eliminar: 'Troféu', dado: 'Dado', peao: 'Peão' };
GA.ICONES_NOVOS = ['dado', 'peao']; // de 2.2.3 em diante: as versões antigas trocam por "sem ícone", e a definição guarda uma cópia em `desenho`

GA.PLATAFORMAS = {
  filmes: ['Netflix', 'Prime Video', 'HBO Max', 'Disney+', 'Cinema', 'Outro'],
  jogos: ['Xbox/Game Pass', 'PC/Steam', 'PlayStation', 'Outro'],
  livre: ['Em casa', 'Na rua', 'Entrega', 'Outro']
};

// Lista inicial da roleta Juntos: a lista oficial do Patrick, 40 filmes. Só é usada na primeira abertura;
// quem já tinha dados recebe a correção do Destruição Final em acertarJuntos (ideias.js).
GA.LISTA_INICIAL = `
Paixão Sufocante
Karatê Kid: Lendas
O Bad Boy e Eu
Duna: Parte 1 (Prime Video)
Duna: Parte 2 (Prime Video)
Destruição Final 1 (Prime Video)
Destruição Final 2 (Prime Video)
Anora (Netflix)
Boulevard (Netflix)
Um Verdadeiro Cavalheiro
Cinzas (Netflix)
Todo Tempo Que Temos (Prime Video)
Você + Eu (Prime Video)
Você Me Deixa Louca (Prime Video)
Quando as Luzes Se Apagam (Prime Video)
Saltburn (Prime Video)
O Mapa das Pequenas Coisas Perfeitas (Prime Video)
Beijar É a Parte Fácil (Netflix)
72 Horas em Miami (Netflix)
O Que Ficou para Trás (Netflix)
Má Influência (Netflix)
Resident Evil (HBO Max)
Verity (Prime Video)
A Morte de um Unicórnio (Prime Video)
Viajar É Preciso (Netflix)
A Maldição da Múmia (HBO Max)
O Poço (Netflix)
Amor com Fetiche (Netflix)
As Ovelhas Detetives (Prime Video)
A Mulher na Cabine 10 (Netflix)
Bagagem de Risco (Netflix)
Babygirl (Prime Video)
Amores Materialistas (Prime Video)
Um Dia Daqueles (Prime Video)
Dupla Perigosa (Prime Video)
De Volta à Ação (Netflix)
Ricky Stanicky (Prime Video)
Atraídos pelo Destino (Prime Video)
A Hipótese do Amor (Prime Video)
De Férias com Você (Netflix)
`;

// Exemplos opcionais ("Carregar exemplos"). Duração: minutos em filmes, horas em jogos.
GA.EXEMPLOS = {
  // Só os nomes: jogadores, duração, categoria e complexidade vêm do catálogo.
  tabuleiro: ['Catan', 'Ticket to Ride', 'Azul', 'Dixit', 'Uno', 'Pandemic', 'Codenames', 'War'].map((titulo) => ({ titulo })),
  livre: [
    { titulo: 'Pizza', plataforma: 'Entrega', tags: ['Italiano'], duracao: 60 },
    { titulo: 'Sushi', plataforma: 'Na rua', tags: ['Japonês'], duracao: 90 },
    { titulo: 'Hambúrguer', plataforma: 'Na rua', tags: ['Lanche'], duracao: 60 },
    { titulo: 'Macarrão de forno', plataforma: 'Em casa', tags: ['Italiano'], duracao: 75 },
    { titulo: 'Noite de petiscos', plataforma: 'Em casa', tags: ['Lanche'], duracao: 45 }
  ],
  filmes: [
    { titulo: 'Interestelar', tags: ['Ficção científica', 'Drama'], duracao: 169 },
    { titulo: 'Mad Max: Estrada da Fúria', tags: ['Ação'], duracao: 120 },
    { titulo: 'Blade Runner 2049', tags: ['Ficção científica'], duracao: 164 },
    { titulo: 'Parasita', tags: ['Suspense', 'Drama'], duracao: 132 },
    { titulo: 'Whiplash: Em Busca da Perfeição', tags: ['Drama', 'Música'], duracao: 107 },
    { titulo: 'Corra!', tags: ['Terror', 'Suspense'], duracao: 104 },
    { titulo: 'Ilha do Medo', tags: ['Suspense'], duracao: 138 },
    { titulo: 'O Grande Hotel Budapeste', tags: ['Comédia'], duracao: 99 }
  ],
  series: [
    { titulo: 'Stranger Things', plataforma: 'Netflix', tags: ['Ficção científica', 'Terror'], duracao: 55 },
    { titulo: 'Dark', plataforma: 'Netflix', tags: ['Suspense', 'Ficção científica'], duracao: 55 },
    { titulo: 'The Last of Us', plataforma: 'HBO Max', tags: ['Drama', 'Aventura'], duracao: 55 },
    { titulo: 'Friends', plataforma: 'HBO Max', tags: ['Comédia', 'Romance'], duracao: 22 },
    { titulo: 'The Boys', plataforma: 'Prime Video', tags: ['Ação'], duracao: 60 },
    { titulo: 'The Mandalorian', plataforma: 'Disney+', tags: ['Aventura', 'Ficção científica'], duracao: 40 }
  ],
  jogos: [
    { titulo: 'Hades', plataforma: 'PC/Steam', tags: ['Roguelike', 'Ação'], duracao: 22 },
    { titulo: 'Hollow Knight', plataforma: 'PC/Steam', tags: ['Metroidvania'], duracao: 27 },
    { titulo: 'Celeste', plataforma: 'PC/Steam', tags: ['Plataforma'], duracao: 8 },
    { titulo: 'Portal 2', plataforma: 'PC/Steam', tags: ['Puzzle'], duracao: 9 },
    { titulo: 'Forza Horizon 5', plataforma: 'Xbox/Game Pass', tags: ['Corrida'], duracao: 20 },
    { titulo: 'Halo Infinite', plataforma: 'Xbox/Game Pass', tags: ['Tiro'], duracao: 11 },
    { titulo: 'God of War', plataforma: 'PlayStation', tags: ['Ação', 'Aventura'], duracao: 21 },
    { titulo: "Marvel's Spider-Man", plataforma: 'PlayStation', tags: ['Ação', 'Aventura'], duracao: 17 }
  ]
};
