/* Vem Girar! — catálogo local de ideias. Curadoria à mão; ano e duração comparados com o Wikidata (CC0) por ferramentas/catalogo.mjs.
   Uma linha por título:  tipo | título | ano | gêneros | duração | onde | por que vale | extras
     tipo     f filme, s série, j jogo, t jogo de tabuleiro
     duração  t minutos de uma partida típica; f minutos; s minutos por episódio; j horas da história principal, aproximadas
     onde     f/s N Netflix, P Prime Video, H HBO Max, D Disney+ — só quando a obra é do próprio serviço ou do estúdio dono dele, porque o resto
              muda de casa todo mês. Nos 40 da lista inicial vale a curadoria do Patrick (testes/curadoria-juntos.json, foto de 26/12/2026). j X Xbox, S PC/Steam, Y PlayStation. É sempre "provável, conferir".
     extras   o:nome original ou apelido (repete com +)  g:Saga#ordem  id:o id de antes, se o título mudou  c:coleções  pt (falado em português)
     só em t  p:mínimo-máximo#melhor com (4- é "4 ou mais")  w:leve, medio ou pesado  i:idade  d:faixa de minutos
              Jogadores, duração e idade comparados com o Wikidata e com as caixas das edições brasileiras onde há registro (26/12/2026);
              a complexidade é da curadoria. Sem ano, duração ou idade: não havia dado seguro, então fica vazio em vez de chutado.
   Coleções: natal, halloween, chorar, classicos, curtos, coop. */
(function () {
  'use strict';
  const GA = globalThis.GA;
  const CURADORIA = '2026-12-26';

  const LINHAS = `
f|Um Verdadeiro Cavalheiro|2024|Drama, Romance|110|N|Um acompanhante de luxo que esquece as próprias regras.|o:A True Gentleman
f|Cinzas|2024|Romance, Drama, Suspense|100|N|Um livro sai do papel e bagunça uma vida arrumada.|o:Kül+Ashes
f|Todo Tempo Que Temos|2024|Romance, Drama|107|P|Florence Pugh e Andrew Garfield num amor fora de ordem.|o:We Live in Time;c:chorar
f|Quando as Luzes Se Apagam|2016|Terror, Mistério|81|P|Curto, direto e você vai conferir o interruptor.|o:Lights Out;c:halloween
f|Saltburn|2023|Suspense, Drama, Comédia|131|P|Verão na mansão errada, com um final que rende assunto.|
f|O Mapa das Pequenas Coisas Perfeitas|2021|Romance, Fantasia, Drama|99|P|O mesmo dia repetido, só que a dois.|o:The Map of Tiny Perfect Things
f|O Que Ficou para Trás|2020|Terror, Drama, Suspense|93|N|Casa mal-assombrada com algo de verdade para dizer.|o:His House;c:halloween
f|Má Influência|2025|Romance, Suspense, Drama|106|N|Segurança, herdeira e um perseguidor no meio.|o:Mala influencia+Bad Influence
f|A Morte de um Unicórnio|2025|Terror, Comédia, Fantasia|107|P|Atropelaram um unicórnio. A família dele não gostou.|o:Death of a Unicorn
f|Viajar É Preciso|2012|Comédia, Romance|98|N|Casal estressado cai numa comunidade hippie.|o:Wanderlust
f|O Poço|2019|Suspense, Ficção científica, Drama|94|N|Ideia simples e cruel que não sai da cabeça.|o:El hoyo+The Platform
f|Amor com Fetiche|2022|Romance, Comédia|117|N|Contrato inusitado entre colegas de trabalho.|o:Love and Leashes
f|A Mulher na Cabine 10|2025|Suspense, Mistério|95|N|Ela viu alguém cair no mar. Ninguém acredita.|o:The Woman in Cabin 10
f|Bagagem de Risco|2024|Ação, Suspense|119|N|Véspera de Natal, aeroporto lotado e uma mala que não pode passar.|o:Carry-On;c:natal
f|Babygirl|2024|Suspense, Drama, Romance|114|P|Nicole Kidman arriscando a carreira por um estagiário.|
f|Amores Materialistas|2025|Romance, Comédia, Drama|116|P|Uma casamenteira entre o par perfeito e o ex.|o:Materialists
f|Um Dia Daqueles|2025|Comédia, Drama|97|P|Duas amigas têm um dia para salvar o aluguel.|o:One of Them Days
f|Dupla Perigosa|2026|Ação, Comédia, Crime|124|P|Dois irmãos que se detestam e muita pancadaria.|o:The Wrecking Crew
f|De Volta à Ação|2025|Ação, Comédia|114|N|Pais espiões arrancados da aposentadoria.|o:Back in Action
f|Ricky Stanicky|2024|Comédia|114|P|O amigo inventado precisa aparecer de verdade.|
f|De Férias com Você|2026|Romance, Comédia, Drama|118|N|Melhores amigos, uma viagem por ano e uma conversa adiada.|o:People We Meet on Vacation
f|Paixão Sufocante|2022|Drama, Romance, Suspense|118|N|Mergulho livre e um amor que tira o ar.|o:No Limit+Sous emprise
f|Karatê Kid: Lendas|2025|Ação, Drama, Aventura|94|P|Kung fu, karatê e dois mestres na mesma cozinha.|o:Karate Kid: Legends
f|O Bad Boy e Eu|2024|Romance, Drama|99|P|Líder de torcida, jogador e uma aposta.|o:The Bad Boy and Me
f|Duna: Parte 1|2021|Ficção científica, Aventura, Drama|155|P|Deserto, política e uma tela que pede para ser grande.|o:Dune+Duna;g:Duna#1
f|Duna: Parte 2|2024|Ficção científica, Aventura, Ação|166|P|A parte dos vermes gigantes. Melhor ainda que a primeira.|o:Dune: Part Two;g:Duna#2
f|Destruição Final 1|2020|Ação, Suspense, Drama|119|P|Um cometa, uma família e o relógio correndo.|o:Destruição Final: O Último Refúgio+Greenland+Destruição Final;g:Destruição Final#1;id:f-destruicao-final-o-ultimo-refugio-2020
f|Destruição Final 2|2026|Ação, Suspense, Drama|98|P|Saíram do abrigo. Agora falta achar onde viver.|o:Greenland 2: Migration+Greenland 2+Destruição Final 2: Migração;g:Destruição Final#2
f|Anora|2024|Drama, Comédia, Romance|139|N|Conto de fadas que desanda em uma madrugada caótica.|
f|Resident Evil: O Hóspede Maldito|2002|Terror, Ação|100||Laboratório subterrâneo, zumbis e a sala dos lasers.|g:Resident Evil (filmes)#1
f|Resident Evil 2: Apocalipse|2004|Terror, Ação|94||Agora é a cidade inteira.|o:Resident Evil: Apocalypse;g:Resident Evil (filmes)#2
f|Você + Eu|2026|Romance, Drama, Suspense|94|P|Romance francês de quem se odeia até não conseguir mais.|o:Você Eu: Contra o Mundo+Toi Moi
f|Beijar É a Parte Fácil|2026|Comédia, Romance, Drama|100|N|Comédia romântica de escola, com o aluno exemplar fora do roteiro.|o:Kissing Is the Easy Part
f|72 Horas em Miami|2026|Comédia, Crime|105|N|Kevin Hart na despedida de solteiro errada.|o:72 Hours
f|Verity|2026|Suspense, Mistério, Drama|117|P|O livro da Colleen Hoover que ninguém termina em paz.|
f|A Maldição da Múmia|2026|Terror, Suspense|134|H|A múmia sem aventura nenhuma, só pesadelo.|o:Maldição da Múmia+Lee Cronin's The Mummy
f|As Ovelhas Detetives|2026|Mistério, Comédia, Aventura|109|P|O pastor morreu e o rebanho investiga.|o:The Sheep Detectives
f|Atraídos pelo Destino|2026|Romance, Suspense, Drama|104|P|Do livro Marfil, de Mercedes Ron: ela, o segurança e um segredo.|o:Enfrentados: Marfil
f|A Hipótese do Amor|2026|Romance, Comédia|112|P|Namoro de mentira no laboratório.|o:The Love Hypothesis
f|Boulevard|2026|Romance, Drama|112|N|Dois jovens marcados e um endereço em comum.|
f|Você Me Deixa Louca|2025|Comédia, Romance, Fantasia|99|P|Realidades paralelas para consertar um namoro.|o:Svodish s uma
f|Resident Evil|2026|Terror, Ação, Ficção científica|94|H|O recomeço dos zumbis no cinema.|
f|Questão de Tempo|2013|Romance, Comédia|123||Viagem no tempo usada do jeito certo: para amar melhor.|o:About Time;c:chorar
f|Orgulho e Preconceito|2005|Romance, Drama|127||A cena da mão. Só isso já vale.|o:Pride & Prejudice
f|La La Land: Cantando Estações|2016|Musical, Romance|128||Colorido, dançante e com um final que divide casais.|o:La La Land;c:chorar
f|Diário de uma Paixão|2004|Romance, Drama|123||O padrão ouro do choro a dois.|o:The Notebook;c:chorar
f|Como Eu Era Antes de Você|2016|Romance, Drama|110|H|Comece leve, termine com lenço.|o:Me Before You;c:chorar
f|A Culpa É das Estrelas|2014|Romance, Drama|126|D|Dois adolescentes mais sábios que muito adulto.|o:The Fault in Our Stars;c:chorar
f|Brilho Eterno de uma Mente sem Lembranças|2004|Romance, Ficção científica|108||E se desse para apagar o ex da memória?|o:Eternal Sunshine of the Spotless Mind
f|10 Coisas que Eu Odeio em Você|1999|Romance, Comédia|97|D|Shakespeare no colegial, com Heath Ledger cantando na arquibancada.|o:10 Things I Hate About You;c:classicos
f|Podres de Ricos|2018|Romance, Comédia|120|H|Conhecer a sogra nunca foi tão caro.|o:Crazy Rich Asians
f|Amor a Toda Prova|2011|Romance, Comédia|118|H|Tem uma das melhores viradas da comédia romântica.|o:Crazy, Stupid, Love
f|A Proposta|2009|Romance, Comédia|108|D|Chefe terrível, noivado falso e uma avó impagável.|o:The Proposal
f|Todos Menos Você|2023|Romance, Comédia|103||Casal de mentira num casamento na Austrália.|o:Anyone but You
f|Para Todos os Garotos que Já Amei|2018|Romance, Comédia|99|N|Cartas secretas que foram parar no correio.|o:To All the Boys I've Loved Before;g:Para Todos os Garotos#1
f|Para Todos os Garotos: P.S. Ainda Amo Você|2020|Romance, Comédia|102|N|O segundo capítulo das cartas da Lara Jean.|o:To All the Boys: P.S. I Still Love You;g:Para Todos os Garotos#2
f|Vidas Passadas|2023|Drama, Romance|106||Dois amigos de infância e tudo o que não foi.|o:Past Lives;c:chorar
f|Nasce uma Estrela|2018|Musical, Drama|136|H|Gaga, Bradley Cooper e Shallow no volume máximo.|o:A Star Is Born;c:chorar
f|Casablanca|1942|Romance, Drama|102|H|Oitenta anos depois, continua afiado e romântico.|c:classicos
f|Titanic|1997|Romance, Drama|194|D|Cabiam os dois na porta? Vejam de novo e decidam.|c:classicos,chorar
f|Ghost: Do Outro Lado da Vida|1990|Romance, Fantasia|127||Argila, Unchained Melody e a Whoopi roubando o filme.|o:Ghost;c:classicos,chorar
f|Uma Linda Mulher|1990|Romance, Comédia|119|D|O sorriso da Julia Roberts sustenta tudo.|o:Pretty Woman;c:classicos
f|Superbad: É Hoje|2007|Comédia|113||Amizade, vexame e McLovin.|o:Superbad
f|As Branquelas|2004|Comédia|109||A sessão da tarde que todo mundo sabe de cor.|o:White Chicks;c:classicos
f|Se Beber, Não Case!|2009|Comédia|100|H|Uma ressaca contada de trás para a frente.|o:The Hangover;g:Se Beber, Não Case!#1
f|Se Beber, Não Case! Parte II|2011|Comédia|102|H|O mesmo erro, agora na Tailândia.|o:The Hangover Part II;g:Se Beber, Não Case!#2
f|Entre Facas e Segredos|2019|Mistério, Comédia|130||Quem matou o vovô? Apostem antes do final.|o:Knives Out;g:Benoit Blanc#1
f|Glass Onion: Um Mistério Knives Out|2022|Mistério, Comédia|139|N|Outro crime para o detetive de sotaque estranho.|o:Glass Onion: A Knives Out Mystery;g:Benoit Blanc#2
f|O Auto da Compadecida|2000|Comédia, Aventura|104||Chicó e João Grilo. Não sei, só sei que foi assim.|c:classicos;pt
f|Minha Mãe É uma Peça|2013|Comédia|85||Dona Hermínia ligando para saber onde você está.|pt
f|Que Horas Ela Volta?|2015|Drama, Comédia|112||Regina Casé enorme num filme que cutuca sem gritar.|o:The Second Mother;pt
f|Cidade de Deus|2002|Crime, Drama|130||Um dos melhores filmes do mundo é daqui.|o:City of God;c:classicos;pt
f|Central do Brasil|1998|Drama|113||Fernanda Montenegro escrevendo cartas para quem não sabe.|o:Central Station;c:classicos,chorar;pt
f|Tropa de Elite|2007|Ação, Crime|115||Capitão Nascimento em frases que viraram ditado.|o:Elite Squad;g:Tropa de Elite#1;pt
f|Tropa de Elite 2: O Inimigo Agora É Outro|2010|Ação, Crime|115||Maior, mais político e ainda melhor.|o:Elite Squad: The Enemy Within;g:Tropa de Elite#2;pt
f|Ainda Estou Aqui|2024|Drama|137||Fernanda Torres e o primeiro Oscar do Brasil.|o:I'm Still Here;c:chorar;pt
f|Bacurau|2019|Suspense, Faroeste|131||Uma cidade some do mapa e revida.|pt
f|Corra!|2017|Terror, Suspense|104||Conhecer os sogros, versão pesadelo.|o:Get Out;c:halloween
f|Nós|2019|Terror, Suspense|116||A família invadida por ela mesma.|o:Us;c:halloween
f|Um Lugar Silencioso|2018|Terror, Suspense|90||Assistam em silêncio. Pipoca é por conta e risco.|o:A Quiet Place;g:Um Lugar Silencioso#1;c:halloween
f|Um Lugar Silencioso: Parte II|2021|Terror, Suspense|97||A família sai de casa, sem fazer barulho.|o:A Quiet Place Part II;g:Um Lugar Silencioso#2;c:halloween
f|Invocação do Mal|2013|Terror|112|H|Palmas no escuro. Nunca mais.|o:The Conjuring;g:Invocação do Mal#1;c:halloween
f|Invocação do Mal 2|2016|Terror|134|H|O casal Warren em Londres, e a freira.|o:The Conjuring 2;g:Invocação do Mal#2;c:halloween
f|It: A Coisa|2017|Terror|135|H|Um palhaço, sete crianças e um bueiro.|o:It;g:It#1;c:halloween
f|It: Capítulo Dois|2019|Terror|169|H|Os mesmos amigos, adultos e com contas a acertar.|o:It Chapter Two;g:It#2;c:halloween
f|O Iluminado|1980|Terror|144|H|Um hotel vazio e o Jack Nicholson. Boa sorte.|o:The Shining;c:halloween,classicos
f|O Exorcista|1973|Terror|122|H|Cinquenta anos assustando gente crescida.|o:The Exorcist;c:halloween,classicos
f|Psicose|1960|Suspense, Terror|109||Depois dele, ninguém mais tomou banho em paz.|o:Psycho;c:classicos,halloween
f|Pânico|1996|Terror, Mistério|111||Qual é o seu filme de terror favorito?|o:Scream;c:halloween,classicos
f|Hereditário|2018|Terror, Drama|127||Para quem acha que já viu de tudo no terror.|o:Hereditary;c:halloween
f|Midsommar: O Mal Não Espera a Noite|2019|Terror, Drama|148||Terror de dia claro e a pior viagem de casal possível.|o:Midsommar
f|A Substância|2024|Terror, Ficção científica|141||Demi Moore, juventude engarrafada e um final sem freio.|o:The Substance
f|Invasão Zumbi|2016|Terror, Ação|118||Zumbis num trem e, sim, dá para chorar.|o:Train to Busan;c:halloween,chorar
f|O Que Fazemos nas Sombras|2014|Comédia, Terror|86||Vampiros dividindo a louça.|o:What We Do in the Shadows;c:halloween
f|Abracadabra|1993|Fantasia, Comédia|96|D|Três bruxas e um gato falante: Halloween sem susto.|o:Hocus Pocus;c:halloween
f|Os Fantasmas Se Divertem|1988|Comédia, Fantasia|92|H|Beetlejuice, Beetlejuice... melhor parar por aqui.|o:Beetlejuice;c:halloween,classicos
f|Seven: Os Sete Crimes Capitais|1995|Suspense, Crime|127|H|O que tem na caixa?|o:Se7en+Seven;c:classicos
f|Garota Exemplar|2014|Suspense, Mistério|149|D|O pior casal do cinema recente. Rende conversa.|o:Gone Girl
f|Ilha do Medo|2010|Suspense, Mistério|138||Vejam uma vez pelo susto, outra pelas pistas.|o:Shutter Island
f|O Silêncio dos Inocentes|1991|Suspense, Crime|118||Hannibal Lecter precisa de poucos minutos para mandar no filme.|o:The Silence of the Lambs;c:classicos
f|Parasita|2019|Suspense, Drama|132||Começa comédia, termina de boca aberta.|o:Parasite+Gisaengchung
f|Prisioneiros|2013|Suspense, Crime|153||Até onde um pai vai? Tenso do começo ao apito final.|o:Prisoners
f|Um Contratempo|2016|Suspense, Mistério|106||Espanhol cheio de reviravolta. Não procure nada antes.|o:Contratiempo+The Invisible Guest
f|O Sexto Sentido|1999|Suspense, Drama|107|D|Se ninguém contou o final ainda, corra.|o:The Sixth Sense;c:classicos
f|Mad Max: Estrada da Fúria|2015|Ação, Ficção científica|120|H|Uma perseguição de duas horas, e nenhuma sobra.|o:Mad Max: Fury Road
f|John Wick: De Volta ao Jogo|2014|Ação|101||Mexeram com o cachorro errado.|o:John Wick;g:John Wick#1
f|John Wick: Um Novo Dia para Matar|2017|Ação|122||Mais hotel, mais regras, mais tiros.|o:John Wick: Chapter 2;g:John Wick#2
f|Matrix|1999|Ficção científica, Ação|136|H|Pílula azul ou vermelha? Continua novo.|o:The Matrix;c:classicos;g:Matrix#1
f|Batman: O Cavaleiro das Trevas|2008|Ação, Crime|152|H|O Coringa de Heath Ledger. Precisa de mais?|o:The Dark Knight;g:Batman de Nolan#2
f|Batman Begins|2005|Ação, Aventura|140|H|Como o Batman virou Batman.|g:Batman de Nolan#1
f|Top Gun: Maverick|2022|Ação, Drama|131||Os aviões são de verdade, e dá para sentir.|
f|Missão: Impossível: Efeito Fallout|2018|Ação, Aventura|147||Tom Cruise pulando de tudo que é alto.|o:Mission: Impossible: Fallout+Mission: Impossible – Fallout
f|Tudo em Todo o Lugar ao Mesmo Tempo|2022|Ficção científica, Comédia|139||Multiverso, imposto de renda e um abraço em família.|o:Everything Everywhere All at Once;c:chorar
f|Interestelar|2014|Ficção científica, Drama|169|H|Espaço, tempo e um pai atrasado para casa.|o:Interstellar;c:chorar
f|A Origem|2010|Ficção científica, Ação|148|H|Sonho dentro do sonho. O pião caiu ou não?|o:Inception
f|A Chegada|2016|Ficção científica, Drama|116||Alienígenas para quem gosta de pensar e de chorar.|o:Arrival;c:chorar
f|Ela|2013|Ficção científica, Romance|126||Ele se apaixona pelo assistente de voz. Envelheceu bem demais.|o:Her
f|De Volta para o Futuro|1985|Ficção científica, Aventura|116||Roteiro perfeito a 88 milhas por hora.|o:Back to the Future;g:De Volta para o Futuro#1;c:classicos
f|De Volta para o Futuro II|1989|Ficção científica, Aventura|108||Skate voador e o futuro de 2015.|o:Back to the Future Part II;g:De Volta para o Futuro#2;c:classicos
f|Jurassic Park: O Parque dos Dinossauros|1993|Aventura, Ficção científica|127||O copo d'água tremendo ainda funciona.|o:Jurassic Park;c:classicos
f|E.T.: O Extraterrestre|1982|Ficção científica, Aventura|115||Bicicleta na lua e lágrima garantida.|o:E.T. the Extra-Terrestrial;c:classicos,chorar
f|O Senhor dos Anéis: A Sociedade do Anel|2001|Fantasia, Aventura|178|H|Separem uma noite inteira. Vale cada minuto.|o:The Lord of the Rings: The Fellowship of the Ring;g:O Senhor dos Anéis#1;c:classicos
f|O Senhor dos Anéis: As Duas Torres|2002|Fantasia, Aventura|179|H|Gollum, árvores que andam e o Abismo de Helm.|o:The Lord of the Rings: The Two Towers;g:O Senhor dos Anéis#2;c:classicos
f|O Senhor dos Anéis: O Retorno do Rei|2003|Fantasia, Aventura|201|H|O final que vocês merecem depois de tanto caminho.|o:The Lord of the Rings: The Return of the King;g:O Senhor dos Anéis#3;c:classicos
f|Harry Potter e a Pedra Filosofal|2001|Fantasia, Aventura|152|H|Voltar para Hogwarts sempre funciona.|o:Harry Potter and the Philosopher's Stone;g:Harry Potter#1
f|Harry Potter e a Câmara Secreta|2002|Fantasia, Aventura|161|H|Carro voador, diário suspeito e um elfo sem noção.|o:Harry Potter and the Chamber of Secrets;g:Harry Potter#2
f|Harry Potter e o Prisioneiro de Azkaban|2004|Fantasia, Aventura|142|H|Para muita gente, o melhor da série.|o:Harry Potter and the Prisoner of Azkaban;g:Harry Potter#3
f|O Labirinto do Fauno|2006|Fantasia, Drama|118||Conto de fadas sombrio e lindo.|o:El laberinto del fauno+Pan's Labyrinth
f|Forrest Gump: O Contador de Histórias|1994|Drama, Romance|142||Corre, Forrest. E prepara o lenço.|o:Forrest Gump;c:classicos,chorar
f|O Poderoso Chefão|1972|Crime, Drama|175||A proposta que ninguém recusa há cinquenta anos.|o:The Godfather;c:classicos;g:O Poderoso Chefão#1
f|Pulp Fiction: Tempo de Violência|1994|Crime, Comédia|154||Diálogos que viraram camiseta.|o:Pulp Fiction;c:classicos
f|Clube da Luta|1999|Drama, Suspense|139|D|Regra número um: não contar nada para quem não viu.|o:Fight Club;c:classicos
f|Um Sonho de Liberdade|1994|Drama, Crime|142|H|O favorito de quase todo mundo, com motivo.|o:The Shawshank Redemption;c:classicos,chorar
f|À Espera de um Milagre|1999|Drama, Fantasia|189|H|Longo, bonito e devastador.|o:The Green Mile;c:chorar,classicos
f|A Vida É Bela|1997|Drama, Comédia|116||Primeiro você ri. Depois não.|o:La vita è bella+Life Is Beautiful;c:chorar,classicos
f|Sempre ao Seu Lado|2009|Drama|93||O filme do cachorro na estação. Sabem o que esperar.|o:Hachi: A Dog's Tale+Hachiko;c:chorar
f|Extraordinário|2017|Drama|113||Gentil sem ser bobo.|o:Wonder;c:chorar
f|Intocáveis|2011|Comédia, Drama|112||Amizade improvável que melhora qualquer dia.|o:Intouchables
f|O Show de Truman|1998|Drama, Comédia|103||A vida dele é um reality, e só ele não sabe.|o:The Truman Show;c:classicos
f|A Viagem de Chihiro|2001|Animação, Fantasia|125||Uma casa de banhos para espíritos. Lindo do começo ao fim.|o:Spirited Away+Sen to Chihiro no Kamikakushi
f|O Castelo Animado|2004|Animação, Romance|119||Um castelo que anda e um mago vaidoso.|o:Howl's Moving Castle+Hauru no Ugoku Shiro
f|Your Name|2016|Animação, Romance|107||Troca de corpos que vira a maior saudade.|o:Kimi no Na wa+Seu Nome;c:chorar
f|Up: Altas Aventuras|2009|Animação, Aventura|96|D|Os dez primeiros minutos cobram pedágio em lágrimas.|o:Up;c:chorar
f|Viva: A Vida É uma Festa|2017|Animação, Musical|105|D|Lembre de mim. Você vai chorar cantando.|o:Coco;c:chorar
f|Divertida Mente|2015|Animação, Comédia|95|D|Explica sentimento melhor que muito livro.|o:Inside Out;g:Divertida Mente#1;c:chorar
f|Divertida Mente 2|2024|Animação, Comédia|96|D|A Ansiedade chegou, e a gente se reconhece.|o:Inside Out 2;g:Divertida Mente#2
f|Shrek|2001|Animação, Comédia|90||Camadas, como uma cebola.|c:classicos;g:Shrek#1
f|Shrek 2|2004|Animação, Comédia|93||A continuação que muita gente prefere.|g:Shrek#2
f|Homem-Aranha no Aranhaverso|2018|Animação, Ação|117||O gibi mais bonito que já se mexeu.|o:Spider-Man: Into the Spider-Verse;g:Aranhaverso#1
f|Homem-Aranha: Através do Aranhaverso|2023|Animação, Ação|140||Ainda mais bonito, e termina no susto.|o:Spider-Man: Across the Spider-Verse;g:Aranhaverso#2
f|Gato de Botas 2: O Último Pedido|2022|Animação, Aventura|102||Tem o vilão mais assustador de um filme infantil recente.|o:Puss in Boots: The Last Wish
f|O Robô Selvagem|2024|Animação, Drama|102||Uma robô, um ganso e zero chance de sair seco.|o:The Wild Robot;c:chorar
f|Klaus|2019|Animação, Comédia|97|N|A origem do Papai Noel, contada com carinho.|c:natal,chorar
f|Esqueceram de Mim|1990|Comédia|103|D|Natal, pizza e armadilhas caseiras.|o:Home Alone;g:Esqueceram de Mim#1;c:natal,classicos
f|Esqueceram de Mim 2: Perdido em Nova York|1992|Comédia|120|D|O mesmo descuido, em outra cidade.|o:Home Alone 2: Lost in New York;g:Esqueceram de Mim#2;c:natal
f|O Grinch|2000|Comédia, Fantasia|104||Jim Carrey verde e mal-humorado.|o:How the Grinch Stole Christmas;c:natal
f|O Amor Não Tira Férias|2006|Romance, Comédia|136||Troca de casas no Natal e quatro corações.|o:The Holiday;c:natal
f|Simplesmente Amor|2003|Romance, Comédia|135||Dez histórias, um aeroporto e cartazes na porta.|o:Love Actually;c:natal
f|Duro de Matar|1988|Ação|132|D|É filme de Natal, sim. Podem discutir durante os créditos.|o:Die Hard;c:natal,classicos
f|O Estranho Mundo de Jack|1993|Animação, Musical|76|D|Serve para o Halloween e para o Natal.|o:The Nightmare Before Christmas;c:natal,halloween
f|O Expresso Polar|2004|Animação, Aventura|100|H|Chocolate quente em forma de filme.|o:The Polar Express;c:natal
f|A Felicidade Não Se Compra|1946|Drama, Fantasia|130||O clássico de Natal que faz marmanjo chorar.|o:It's a Wonderful Life;c:natal,classicos,chorar
f|Um Duende em Nova York|2003|Comédia|97|H|Will Ferrell com espírito natalino em excesso.|o:Elf;c:natal
f|Whiplash: Em Busca da Perfeição|2014|Drama, Musical|106||Bateria com a tensão de um filme de ação.|o:Whiplash
f|O Grande Hotel Budapeste|2014|Comédia, Crime|100|D|Cada quadro dá vontade de emoldurar.|o:The Grand Budapest Hotel
f|Oppenheimer|2023|Drama|180||Três horas de conversa com tensão de bomba.|
f|Barbie|2023|Comédia, Fantasia|114|H|Rosa, engraçado e com mais assunto do que parece.|
f|Pobres Criaturas|2023|Comédia, Fantasia|141|D|Emma Stone descobrindo o mundo do zero.|o:Poor Things
f|1917|2019|Guerra, Drama|119||Uma corrida que parece feita sem cortes.|
f|O Resgate do Soldado Ryan|1998|Guerra, Drama|169||Os primeiros vinte minutos ainda impressionam.|o:Saving Private Ryan;c:classicos
f|Django Livre|2012|Faroeste, Ação|165||Tarantino, vingança e diálogos no ponto.|o:Django Unchained
f|Free Solo|2018|Documentário|100|D|Escalar sem corda. A mão sua no sofá.|
f|Professor Polvo|2020|Documentário|85|N|Um mergulhador, um polvo e uma amizade inesperada.|o:My Octopus Teacher
s|Dark|2017|Ficção científica, Mistério|55|N|Anotem os nomes. Vale montar a árvore genealógica.|
s|Stranger Things|2016|Ficção científica, Terror|60|N|Anos 80, bicicletas e um mundo invertido.|
s|Black Mirror|2011|Ficção científica, Suspense|60|N|Cada episódio é uma história: ótimo para sortear.|
s|A Maldição da Residência Hill|2018|Terror, Drama|55|N|Terror de família, com fantasmas escondidos no cenário.|o:The Haunting of Hill House;c:halloween
s|Bom Dia, Verônica|2020|Crime, Suspense|45|N|Policial brasileiro que não alivia.|pt
s|Sintonia|2019|Drama, Crime|45|N|Três amigos entre o funk, o crime e a fé.|pt
s|3%|2016|Ficção científica, Suspense|45|N|Só três por cento passam. Distopia feita aqui.|pt
s|O Gambito da Rainha|2020|Drama|55|N|Xadrez com emoção de final de campeonato.|o:The Queen's Gambit
s|Heartstopper|2022|Romance, Drama|30|N|Fofura em episódios curtos.|
s|Bridgerton|2020|Romance, Drama|60|N|Bailes, fofoca e muito olhar demorado.|
s|Round 6|2021|Suspense, Ação|55|N|Batatinha frita, um, dois, três.|o:Squid Game+Ojing-eo Geim
s|La Casa de Papel|2017|Crime, Suspense|50|N|Assalto com macacão vermelho e plano para tudo.|o:Money Heist
s|Wandinha|2022|Comédia, Mistério|50|N|Humor sombrio e uma dança que todo mundo tentou.|o:Wednesday;c:halloween
s|Ninguém Quer|2024|Romance, Comédia|25|N|Podcaster e rabino. Dá para ver em um fim de semana.|o:Nobody Wants This
s|Treta|2023|Comédia, Drama|35|N|Uma briga de trânsito que foge do controle.|o:Beef
s|Arcane|2021|Animação, Fantasia|42|N|Não precisa conhecer o jogo. É lindo e triste.|
s|One Piece: A Série|2023|Aventura, Fantasia|58|N|Piratas de coração aberto, para começar sem mil episódios.|o:One Piece
s|Game of Thrones|2011|Fantasia, Drama|57|H|Não se apeguem a ninguém.|
s|A Casa do Dragão|2022|Fantasia, Drama|60|H|Briga de família, com dragões.|o:House of the Dragon
s|The Last of Us|2023|Drama, Terror|55|H|O episódio 3 sozinho já vale a série.|c:chorar
s|Chernobyl|2019|Drama, Suspense|65|H|Cinco episódios que não deixam respirar.|
s|Succession|2018|Drama, Comédia|60|H|Ricos horríveis dizendo coisas terríveis muito bem.|
s|The White Lotus|2021|Comédia, Mistério|60|H|Férias de luxo e alguém que não volta delas.|
s|Friends|1994|Comédia, Romance|22|H|Vinte minutos de conforto.|c:classicos
s|The Big Bang Theory|2007|Comédia|22|H|Leve, rápido e bom para o jantar.|
s|Família Soprano|1999|Crime, Drama|55|H|Um chefão na terapia. Mudou a TV.|o:The Sopranos;c:classicos
s|Fleabag|2016|Comédia, Drama|27|P|Dois anos em doze episódios. O padre da segunda temporada.|
s|The Boys|2019|Ação, Comédia|60|P|Super-heróis sem nenhum caráter.|
s|Invencível|2021|Animação, Ação|45|P|Parece desenho de sábado. Não é.|o:Invincible
s|O Verão que Mudou Minha Vida|2022|Romance, Drama|45|P|Praia e dois irmãos para escolher.|o:The Summer I Turned Pretty
s|Maravilhosa Sra. Maisel|2017|Comédia, Drama|55|P|Diálogos na velocidade da luz.|o:The Marvelous Mrs. Maisel
s|Cangaço Novo|2023|Ação, Crime|50|P|Assalto a banco no sertão, com fôlego de cinema.|pt
s|Reacher|2022|Ação, Crime|50|P|Um homem enorme resolvendo problemas.|
s|O Mandaloriano|2019|Ficção científica, Aventura|40|D|Caçador de recompensas vira pai de bebê verde.|o:The Mandalorian
s|WandaVision|2021|Mistério, Comédia|35|D|Sitcom que vai ficando estranha.|
s|Loki|2021|Ficção científica, Aventura|50|D|Burocracia do tempo e um deus em crise.|
s|O Urso|2022|Drama, Comédia|30|D|Cozinha sob pressão. Sim, chef.|o:The Bear
s|Only Murders in the Building|2021|Mistério, Comédia|33|D|Três vizinhos, um crime e um podcast.|
s|Xógum: A Gloriosa Saga do Japão|2024|Drama, Guerra|60|D|Japão feudal com capricho em cada detalhe.|o:Shōgun+Shogun
s|Modern Family|2009|Comédia|22|D|Três famílias em uma. Bom para ver um só, ou seis.|
s|Lost|2004|Mistério, Aventura|43|D|A ilha que fez todo mundo teorizar.|c:classicos
s|Breaking Bad|2008|Crime, Drama|48|N|Do quadro-negro ao laboratório.|c:classicos
s|Demon Slayer|2019|Animação, Ação|24||Espadas, demônios e a animação que virou padrão.|o:Kimetsu no Yaiba
s|Fullmetal Alchemist: Brotherhood|2009|Animação, Aventura|24||Começo, meio e fim: o anime para quem não vê anime.|
s|Death Note|2006|Animação, Suspense|23||Gato e rato com um caderno mortal.|
s|Attack on Titan|2013|Animação, Ação|24||Muralhas, gigantes e segredos no porão.|o:Shingeki no Kyojin
j|It Takes Two|2021|Plataforma, Aventura|12|XSY|Feito só para dois. Cada fase inventa um jogo novo.|c:coop
j|Split Fiction|2025|Plataforma, Aventura|13|XSY|Dos mesmos criadores: ficção e fantasia em tela dividida.|c:coop
j|A Way Out|2018|Aventura, Ação|6|XSY|Fugir da cadeia em dupla, em uma noite ou duas.|c:coop,curtos
j|Overcooked! 2|2018|Simulação, Puzzle|8|XSY|Teste de casal em forma de cozinha.|c:coop
j|Unravel Two|2018|Plataforma, Puzzle|5|XSY|Dois bichinhos de lã ligados por um fio.|c:coop,curtos
j|Cuphead|2017|Plataforma, Ação|10|XSY|Desenho dos anos 30 e chefes sem piedade.|c:coop
j|Portal 2|2011|Puzzle|9|XS|O modo a dois tem campanha própria e muita risada.|c:coop;g:Portal#2
j|Portal|2007|Puzzle|3|XS|Três horas, uma arma de portais e nenhum bolo.|c:curtos;g:Portal#1
j|Stardew Valley|2016|Simulação, RPG|53|XSY|Fazendinha a dois. Só mais um dia, juro.|c:coop
j|Moving Out|2020|Simulação, Puzzle|7|XSY|Mudança com sofá voando pela janela.|c:coop
j|Haven|2020|RPG, Romance|9|XSY|Um casal fugitivo, controlado por um casal no sofá.|c:coop
j|Human Fall Flat|2016|Puzzle, Plataforma|5|XSY|Bonecos moles tentando fazer coisas simples.|c:coop,curtos
j|TMNT: Shredder's Revenge|2022|Ação|3|XSY|Pancadaria de fliperama com pizza.|o:Teenage Mutant Ninja Turtles: Shredder's Revenge+Tartarugas Ninja;c:coop,curtos
j|Minecraft|2011|Simulação, Aventura||XSY|Construir uma casa juntos, sem financiamento.|c:coop
j|Hades|2020|Roguelike, Ação|23|XSY|Morrer faz a história andar.|g:Hades#1
j|Hollow Knight|2017|Metroidvania, Aventura|27|XSY|Um reino de insetos, lindo e difícil.|g:Hollow Knight#1
j|Hollow Knight: Silksong|2025|Metroidvania, Aventura|30|XSY|A espera acabou. Agora é aguentar os chefes.|o:Silksong;g:Hollow Knight#2
j|Celeste|2018|Plataforma|8|XSY|Subir uma montanha e fazer as pazes com a ansiedade.|
j|Ori and the Will of the Wisps|2020|Metroidvania, Plataforma|12|XS|Um dos jogos mais bonitos que existem.|g:Ori#2
j|Ori and the Blind Forest|2015|Metroidvania, Plataforma|8|XS|Chora no prólogo e segue pulando.|g:Ori#1
j|Dead Cells|2018|Roguelike, Metroidvania|14|XSY|Só mais uma partida, às três da manhã.|
j|Balatro|2024|Roguelike, Estratégia||XSY|Pôquer quebrado do melhor jeito possível.|
j|Slay the Spire|2019|Roguelike, Estratégia||XSY|Cartas e uma torre que não acaba nunca.|
j|Vampire Survivors|2022|Roguelike, Ação||XSY|Trinta minutos por vez, em tese.|
j|INSIDE|2016|Puzzle, Plataforma|4|XSY|Sem uma palavra, e ninguém esquece o final.|c:curtos
j|LIMBO|2010|Puzzle, Plataforma|4|XSY|Preto e branco, silencioso e cruel.|c:curtos
j|Journey|2012|Aventura|2|SY|Duas horas no deserto que ficam com você.|c:curtos
j|What Remains of Edith Finch|2017|Aventura, Mistério|2|XSY|Uma casa, uma família e várias histórias em uma tarde.|c:curtos
j|Firewatch|2016|Aventura, Mistério|4|XSY|Verão numa torre de vigia, com uma voz no rádio.|c:curtos
j|A Short Hike|2019|Aventura|2|XSY|Um passeio curto até o topo. Abraço em forma de jogo.|c:curtos
j|Stray|2022|Aventura|5|XSY|Você é um gato. Tem botão de miar.|c:curtos
j|Untitled Goose Game|2019|Puzzle, Comédia|3|XSY|Um ganso terrível num lindo dia. Dá para jogar em dois.|c:curtos,coop
j|Superliminal|2019|Puzzle|3|XSY|Quebra-cabeças com perspectiva.|c:curtos
j|Gris|2018|Plataforma, Aventura|4|XSY|Uma aquarela jogável.|c:curtos
j|The Last of Us Part I|2022|Aventura, Ação|15|SY|Joel, Ellie e uma viagem que marca.|o:The Last of Us;g:The Last of Us#1
j|The Last of Us Part II|2020|Aventura, Ação|24|SY|Mais longo, mais pesado e corajoso.|o:The Last of Us Part 2;g:The Last of Us#2
j|God of War|2018|Ação, Aventura|21|SY|Pai e filho no gelo nórdico. Garoto!|g:God of War nórdico#1
j|God of War Ragnarök|2022|Ação, Aventura|26|SY|O fim do mundo, com um adolescente em casa.|o:God of War Ragnarok;g:God of War nórdico#2
j|Marvel's Spider-Man|2018|Ação, Aventura|17|SY|Balançar por Nova York já vale o jogo.|o:Spider-Man+Homem-Aranha;g:Marvel's Spider-Man#1
j|Marvel's Spider-Man 2|2023|Ação, Aventura|17|SY|Dois Aranhas e o Venom.|g:Marvel's Spider-Man#3
j|Horizon Zero Dawn|2017|RPG, Aventura|23|SY|Dinossauros robôs e uma boa pergunta por trás.|g:Horizon#1
j|Ghost of Tsushima|2020|Ação, Aventura|25|SY|Siga o vento. O modo foto vai roubar horas.|
j|Uncharted 4: A Thief's End|2016|Aventura, Ação|15|SY|Filme de aventura com controle na mão.|o:Uncharted 4;g:Uncharted#4
j|Halo: The Master Chief Collection|2014|Tiro, Ação|40|XS|Várias campanhas, e todas dá para fazer a dois.|c:coop
j|Forza Horizon 5|2021|Corrida|17|XSY|México, carros demais e rádio alto.|
j|Gears 5|2019|Tiro, Ação|11|XS|Tela dividida e motosserra na arma.|c:coop
j|Sea of Thieves|2018|Aventura, Ação||XSY|Vocês dois num barco furado, rindo.|c:coop
j|Cyberpunk 2077|2020|RPG, Tiro|25|XSY|Night City finalmente no ponto.|
j|The Witcher 3: Wild Hunt|2015|RPG, Aventura|52|XSY|As missões secundárias são melhores que muito jogo.|o:The Witcher 3;g:The Witcher#3
j|Red Dead Redemption 2|2018|Aventura, Ação|50|XSY|Ande devagar. O jogo é o caminho.|g:Red Dead Redemption#2
j|Elden Ring|2022|RPG, Ação|60|XSY|Se travou num chefe, vá passear e volte mais forte.|
j|Baldur's Gate 3|2023|RPG, Estratégia|68|XSY|Uma mesa de RPG inteira, e dá para jogar em dois.|c:coop
j|Clair Obscur: Expedition 33|2025|RPG|30|XSY|Turnos com reflexo e uma história de arrepiar.|o:Expedition 33
j|Persona 5 Royal|2019|RPG|100|XSY|Estudante de dia, ladrão de corações à noite.|o:Persona 5
j|Disco Elysium|2019|RPG, Mistério|23|XSY|Um detetive em frangalhos e o melhor texto dos jogos.|
j|Undertale|2015|RPG|6|XSY|Dá para não machucar ninguém.|c:curtos
j|Resident Evil 2|2019|Terror, Ação|9|XSY|O Mr. X andando no andar de cima.|o:Resident Evil 2 Remake
j|Resident Evil 4|2023|Terror, Ação|16|XSY|Uma vila, uma maleta e muita munição contada.|o:Resident Evil 4 Remake
j|Resident Evil Village|2021|Terror, Ação|10|XSY|Castelo, vampira de dois metros e meio e sustos.|
j|Alan Wake 2|2023|Terror, Mistério|17|XY|Parece série boa, dessas que confundem de propósito.|g:Alan Wake#2
j|Alan Wake Remastered|2021|Terror, Ação|11|XY|Lanterna na mão e um livro que se escreve sozinho.|o:Alan Wake;g:Alan Wake#1
j|Dead Space|2023|Terror, Ação|11|XSY|Nave vazia. Quer dizer, quase.|o:Dead Space Remake
j|Phasmophobia|2020|Terror, Simulação||XSY|Caçar fantasmas em dupla e correr gritando.|c:coop
j|Outer Wilds|2019|Aventura, Mistério|17|XSY|Não leiam nada. Só entrem na nave.|
j|Return of the Obra Dinn|2018|Mistério, Puzzle|9|XSY|Detetive num navio fantasma, caderno do lado.|
j|Horizon Chase Turbo|2018|Corrida|9|XSY|Brasileiro, colorido e com tela dividida.|c:coop
j|Rocket League|2015|Esporte, Corrida||XSY|Futebol de carro. Partidas de cinco minutos.|c:coop
j|Hi-Fi Rush|2023|Ação, Musical|11|XSY|Pancada no ritmo da música.|
j|Tetris Effect: Connected|2020|Puzzle, Musical|3|XSY|Tetris que arrepia. Sério.|o:Tetris Effect;c:coop,curtos
j|Among Us|2018|Mistério||XSY|Melhor com a sala cheia de suspeitos.|
j|Death's Door|2021|Ação, Aventura|9|XSY|Um corvo que trabalha buscando almas.|
j|Tunic|2022|Aventura, Puzzle|12|XSY|Uma raposinha e um manual cheio de segredos.|
j|Dave the Diver|2023|Aventura, Simulação|22|XSY|Mergulha de dia, serve sushi à noite.|
t|Catan|1995|Estratégia, Família|90||Trocar madeira por ovelha nunca foi tão pessoal.|o:Colonizadores de Catan+Settlers of Catan+The Settlers of Catan;p:3-4#4;w:medio;i:10;d:60-120
t|Ticket to Ride|2004|Família, Estratégia|45||Trilhos, bilhetes secretos e alguém fechando a sua rota.|o:Ticket to Ride América;p:2-5#4;w:leve;i:8;d:30-60
t|Azul|2017|Abstrato, Família|40||Azulejos lindos e umas maldades discretas.|p:2-4#2;w:leve;i:8;d:30-45
t|Carcassonne|2000|Família, Estratégia|40||Um mapa que nasce peça por peça.|p:2-5#2;w:leve;i:7;d:30-45
t|Dixit|2008|Party, Família|30||Uma carta estranha, uma dica mais estranha ainda.|p:3-8#6;w:leve;i:8
t|Coup|2012|Dedução, Cartas|15||Minta sobre duas cartas e torça.|p:2-6#5;w:leve
t|Uno|1971|Cartas, Família|30||Mais quatro. Sem ressentimentos.|p:2-10;w:leve;i:7
t|Truco||Cartas|30||Gritar faz parte da regra.|p:2-4#4;w:leve
t|War|1972|Guerra, Estratégia|120||Conquistar 24 territórios à sua escolha e perder amigos.|p:3-6;w:medio;i:10
t|Banco Imobiliário|1944|Família|90||O clássico que revela quem não sabe perder.|o:Monopoly;p:2-6;w:leve;i:8;d:60-180
t|Detetive||Dedução, Família|50||Quem foi, onde e com o quê.|o:Clue+Cluedo;p:3-8;w:leve;i:8;d:40-60
t|Pandemic|2008|Cooperativo, Estratégia|45||Vocês contra quatro doenças. Todo mundo ganha ou ninguém.|p:2-4#4;w:medio;i:8
t|Codenames|2015|Party, Dedução|15||Uma palavra, várias pistas e um assassino no meio.|o:Código Secreto;p:4-8#6;w:leve
t|Exploding Kittens|2015|Cartas, Party|15||Roleta-russa com gatinhos.|p:2-5#4;w:leve;i:7
t|Dobble|2009|Party, Família|15||Ache o símbolo igual antes dos outros. Vai ter grito.|o:Spot It!+Spot It;p:2-8;w:leve;i:7
t|A Ilha Proibida|2010|Cooperativo, Família|30||A ilha afunda enquanto vocês discutem o plano.|o:Forbidden Island+Ilha Proibida;p:2-4;w:leve;i:10
t|Hanabi|2010|Cooperativo, Cartas|25||Todo mundo vê as suas cartas, menos você.|p:2-5#4;w:leve;i:8
t|The Mind|2018|Cooperativo, Cartas|15||Jogar em ordem sem dizer uma palavra. Funciona, e assusta.|p:2-4#4;w:leve;i:8
t|The Crew|2019|Cooperativo, Cartas|20||Missões espaciais em forma de baralho.|o:The Crew: The Quest for Planet Nine;p:2-5#4;w:leve;i:10
t|Just One|2018|Party, Cooperativo|30||Dicas repetidas somem. Seja criativo, mas nem tanto.|p:3-7#6;w:leve;i:8
t|Mysterium|2015|Cooperativo, Dedução|45||Um fantasma que só sabe falar por sonhos.|p:2-7;w:leve;i:10
t|7 Wonders|2010|Estratégia, Cartas|30||Uma civilização em meia hora, com todos jogando ao mesmo tempo.|o:Seven Wonders;p:3-7;w:medio;i:10
t|7 Wonders Duel|2015|Estratégia, Cartas|30||A versão só para dois, e talvez a melhor.|p:2-2#2;w:medio;i:10
t|Splendor|2014|Estratégia, Família|30||Juntar joias, comprar cartas, juntar mais joias.|p:2-4#3;w:leve;i:10
t|Kingdomino|2016|Família, Estratégia|15||Dominó que vira reino.|p:2-4;w:leve;i:8
t|Patchwork|2014|Abstrato, Família|25||Uma colcha de retalhos bem competitiva, só para dois.|p:2-2#2;w:leve;i:8;d:15-30
t|Hive|2001|Abstrato, Estratégia|20||Xadrez de insetos, sem tabuleiro.|p:2-2#2;w:medio;i:9
t|Santorini|2016|Abstrato, Estratégia|20||Construir, subir e empurrar o plano do outro.|p:2-4#2;w:leve;i:8
t|Jaipur|2009|Cartas, Estratégia|30||Dois mercadores, camelos e pressa.|p:2-2#2;w:leve;i:10
t|King of Tokyo|2011|Dados, Família|30||Monstros gigantes rolando dados gigantes.|p:2-6;w:leve;i:8
t|Qwixx|2012|Dados, Família|15||Quatro dados coloridos e muita ganância.|p:2-5;w:leve;i:8
t|Sagrada|2017|Dados, Abstrato|40||Vitrais feitos de dados. Bonito até quando dá errado.|p:1-4;w:leve;i:14;d:30-45
t|Camel Up|2014|Família, Dados|25||Apostas numa corrida de camelos empilhados.|p:2-8;w:leve;i:8;d:20-30
t|Jenga|1983|Party, Família|20||Mão firme, respiração presa.|p:1-8;w:leve;i:6
t|Fantasma Blitz|2010|Party, Família|20||Reflexo, um fantasminha e tapas na mesa.|o:Geistesblitz+Ghost Blitz;p:2-8;w:leve;i:8
t|Concept|2013|Party, Família|40||Explicar tudo só com ícones.|p:4-12#6;w:leve;i:10
t|Imagem & Ação||Party, Família|||Quem desenha pior costuma ganhar mais risada.|o:Imagem e Ação+Pictionary;p:4-;w:leve;i:10
t|Sushi Go!|2013|Cartas, Família|15||Pega uma, passa o resto. E deixa o pudim.|p:2-5#4;w:leve;i:8
t|Love Letter|2012|Cartas, Dedução|20||Dezesseis cartas e uma princesa difícil.|p:2-4#4;w:leve;i:10
t|Bang!|2002|Cartas, Dedução|30||Faroeste em que só o xerife mostra quem é.|p:4-7#7;w:leve;i:10;d:20-40
t|Munchkin|2001|Cartas, Party|90||Mate monstros, roube tesouros, traia amigos.|p:3-6;w:leve;i:10;d:60-120
t|The Resistance: Avalon|2012|Dedução, Party|30||Merlin sabe quem mente. E precisa disfarçar.|o:Avalon;p:5-10#7;w:leve
t|Dominion|2008|Estratégia, Cartas|30||O baralho que você monta enquanto joga.|p:2-4;w:medio
t|Takenoko|2011|Família, Estratégia|45||Um panda faminto e um jardineiro paciente.|p:2-4;w:leve;i:8
t|Cascadia|2021|Família, Abstrato|40||Ursos, raposas e salmões, cada um no seu canto.|p:1-4;w:leve;i:10;d:30-45
t|Rummikub|1977|Família|60||Números, cores e a jogada perfeita que você quase viu.|p:2-4;w:leve;i:8
t|Scrabble|1948|Família|90||Sim, essa palavra existe. Pode conferir.|o:Palavras Cruzadas;p:2-4#2;w:medio;i:10
t|Dominó||Família|30||Bater na mesa faz parte.|o:Domino;p:2-4#4;w:leve
t|Damas||Abstrato|30||Regra simples, emboscada certa.|p:2-2#2;w:leve
t|Xadrez||Abstrato, Estratégia|||Um por um, há mais de mil anos.|p:2-2#2;w:pesado
t|Gamão||Dados, Abstrato|30||Metade sorte, metade culpa sua.|p:2-2#2;w:medio
t|Wingspan|2019|Estratégia, Cartas|55||Passarinhos, ovos e um comedouro de dados.|p:1-5#3;w:medio;i:10;d:40-70
t|Stone Age|2008|Estratégia, Dados|75||Caçar, colher e rolar dados na pré-história.|p:2-4#4;w:medio;i:10;d:60-90
t|Small World|2009|Guerra, Estratégia|60||Um mundo pequeno demais para tanto povo esquisito.|p:2-5#4;w:medio;i:8;d:40-80
t|As Ruínas Perdidas de Arnak|2020|Estratégia, Aventura|75||Expedição, cartas e uma ilha cheia de guardiões.|o:Lost Ruins of Arnak+Arnak;p:1-4;w:medio;i:12;d:30-120
t|Zombicide|2012|Cooperativo, Aventura|60||Todo mundo contra uma horda que não para de chegar.|p:1-6;w:medio
t|Terraforming Mars|2016|Estratégia|120||Deixar Marte habitável, carta por carta.|p:1-5#3;w:pesado;i:12
t|Scythe|2016|Estratégia, Guerra|100||Robôs gigantes numa Europa que não existiu.|p:1-5#4;w:pesado;i:14;d:90-115
t|Root|2018|Guerra, Estratégia|75||Bichinhos fofos em guerra, cada um com as próprias regras.|p:2-4#4;w:pesado;i:10;d:60-90
t|Spirit Island|2017|Cooperativo, Estratégia|105||Vocês são os espíritos da ilha. Os colonizadores que se cuidem.|p:1-4#2;w:pesado;i:13;d:90-120
t|Gloomhaven: Mandíbulas do Leão|2020|Aventura, Cooperativo|75||Uma campanha inteira, com tutorial que ensina de verdade.|o:Gloomhaven Jaws of the Lion+Gloomhaven: Jaws of the Lion;p:1-4;w:pesado;i:14;d:30-120
t|Ark Nova|2021|Estratégia|120||Montar um zoológico responsável. Leva a noite.|p:1-4#2;w:pesado;i:14;d:90-150
t|Brass: Birmingham|2018|Estratégia|90||Carvão, ferro e cerveja na revolução industrial.|p:2-4;w:pesado;i:14;d:60-120
`;
  const TIPOS = { f: 'filmes', s: 'series', j: 'jogos', t: 'tabuleiro' };
  const ONDE = { N: 'Netflix', P: 'Prime Video', H: 'HBO Max', D: 'Disney+', X: 'Xbox/Game Pass', S: 'PC/Steam', Y: 'PlayStation' };

  const lista = LINHAS.trim().split('\n').map((l) => {
    const [t, titulo, ano, generos, duracao, onde, porque, extras] = l.split('|');
    const x = { nomes: [titulo], colecoes: [] };
    for (const e of (extras || '').split(';')) {
      const v = e.slice(2);
      if (e.startsWith('o:')) x.nomes.push(...v.split('+'));
      else if (e.startsWith('g:')) { const [saga, ordem] = v.split('#'); x.saga = saga; x.ordem = Number(ordem); }
      else if (e.startsWith('id:')) x.id = e.slice(3);
      else if (e.startsWith('c:')) x.colecoes = v.split(',');
      else if (e.startsWith('p:')) {
        const [faixa, melhor] = v.split('#');
        const [min, max] = faixa.split('-').map(Number);
        Object.assign(x, { jogMin: min, ...(max && { jogMax: max }), ...(melhor && { melhorCom: Number(melhor) }) });
      } else if (e.startsWith('w:')) x.complexidade = v;
      else if (e.startsWith('i:')) x.idade = Number(v);
      else if (e.startsWith('d:')) [x.durMin, x.durMax] = v.split('-').map(Number);
      else if (e === 'pt') x.audio = 'dub';
    }
    // O id nasce do título e do ano: reordenar o arquivo não muda quem a pessoa já recusou.
    const id = `${t}-${GA.core.normalizar(titulo).replace(/ /g, '-')}${ano && '-' + ano}`;
    return { id, tipo: TIPOS[t], titulo, ano: Number(ano) || null, tags: generos.split(', '), duracao: Number(duracao) || null, plataformas: [...onde].map((o) => ONDE[o]), porque, ...x };
  });

  /** Meses inteiros desde que as plataformas foram conferidas. */
  const mesesDaCuradoria = (agora = new Date()) => Math.floor((agora - new Date(CURADORIA)) / (30 * 86400000));

  GA.catalogo = { CURADORIA, mesesDaCuradoria, lista, porId: new Map(lista.map((x) => [x.id, x])) };
})();
