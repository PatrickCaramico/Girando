/* Vem Girar! — dados iniciais e textos de cada roleta.
   Tudo fica pendurado em um único objeto global (GA) para funcionar também
   abrindo o index.html direto do disco (módulos ES não funcionam em file://). */
var GA = globalThis.GA || (globalThis.GA = {});

GA.VERSAO_APP = '2.0.0'; // igual em package.json e sw.js (há teste)

GA.ROLETAS = {
  juntos: {
    nome: 'Juntos',
    sub: 'Com a Lara',
    tipo: 'filmes',
    feito: 'assistido',
    feitos: 'Assistidos',
    marcar: 'Marcar como assistido',
    pergunta: 'O que vamos assistir hoje?',
    convite: 'A roleta decidiu! Hoje vamos assistir:',
    // Paletas: alternam tons escuros e claros para vizinhas nunca se confundirem.
    paleta: ['#4C1D95', '#FF9BD2', '#2B2F8F', '#C77DFF', '#7B2FD6', '#B9C4FF'],
    vazio: 'Coloquem aqui os filmes que vocês querem ver juntos.'
  },
  solo: {
    nome: 'Só Eu',
    sub: 'Minha sessão',
    tipo: 'filmes',
    feito: 'assistido',
    feitos: 'Assistidos',
    marcar: 'Marcar como assistido',
    pergunta: 'O que eu vou assistir hoje?',
    convite: 'A roleta decidiu! Hoje vou assistir:',
    paleta: ['#0B4F6C', '#5CE1E6', '#1B2F7A', '#8AB6FF', '#5B2BB0', '#A5F3FC'],
    vazio: 'Aquele filme que só você quer ver mora aqui.'
  },
  jogos: {
    nome: 'Jogos',
    sub: 'Próxima partida',
    tipo: 'jogos',
    feito: 'jogado',
    feitos: 'Jogados',
    marcar: 'Marcar como jogado',
    pergunta: 'O que eu vou jogar hoje?',
    convite: 'A roleta decidiu! Hoje vou jogar:',
    paleta: ['#0B5D4B', '#5EF2B0', '#12456B', '#4FD8E0', '#1D6B45', '#B7F7C9'],
    vazio: 'Junte aqui o backlog e deixe a roleta escolher.'
  }
};

GA.PLATAFORMAS = {
  filmes: ['Netflix', 'Prime Video', 'HBO Max', 'Disney+', 'Cinema', 'Outro'],
  jogos: ['Xbox/Game Pass', 'PC/Steam', 'PlayStation', 'Outro']
};

// Lista inicial da roleta Juntos. Só é usada na primeira abertura.
GA.LISTA_INICIAL = `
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
Paixão Sufocante
Karatê Kid: Lendas
O Bad Boy e Eu
Duna: Parte 1 (Prime Video)
Duna: Parte 2 (Prime Video)
Destruição Final
Anora (Netflix)
Boulevard (Netflix)
`;

// Exemplos opcionais ("Carregar exemplos"). Duração: minutos em filmes, horas em jogos.
GA.EXEMPLOS = {
  solo: [
    { titulo: 'Interestelar', tags: ['Ficção científica', 'Drama'], duracao: 169 },
    { titulo: 'Mad Max: Estrada da Fúria', tags: ['Ação'], duracao: 120 },
    { titulo: 'Blade Runner 2049', tags: ['Ficção científica'], duracao: 164 },
    { titulo: 'Parasita', tags: ['Suspense', 'Drama'], duracao: 132 },
    { titulo: 'Whiplash: Em Busca da Perfeição', tags: ['Drama', 'Música'], duracao: 107 },
    { titulo: 'Corra!', tags: ['Terror', 'Suspense'], duracao: 104 },
    { titulo: 'Ilha do Medo', tags: ['Suspense'], duracao: 138 },
    { titulo: 'O Grande Hotel Budapeste', tags: ['Comédia'], duracao: 99 }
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
