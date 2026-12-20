# Game Brief: Rota do Sol 3D

## In your words
quero que faça um jogo de corrida, faça ele passando por praias, coloque uma musica legal, pode fazer bem completo, mais de um modelo de carro, efeitos, climas como chuvas, pode capriichar, resto de outras informações pode escolher

After play: muito bom, bora testar uma outra skill? https://mcpmarket.com/tools/skills/3d-modeling-specialist quero que faça o modelo 3d desse jogo, os efeitos estão bons e a musica bossa turbo foi uma das melhores, capriche no modelo principalmente dos carros, leve isso como um desafio

**Pitch:** Corrida arcade em pseudo-3D pela orla: 8 carros disputam 3 voltas entre coqueiros, falésias e o mar batendo na areia, com sol, pôr do sol, noite, chuva ou tempestade mudando a pista no meio da prova. *(provisional)*

**Genre:** racing (arcade, câmera atrás do carro) *(inferred (strong))*

**Controls:** setas ou WASD dirigem; Espaço segura o drift; Shift (ou N) usa o nitro; E usa o item armazenado; com óleo, E lança à frente e S + E lança atrás; no ar, setas/WASD ajustam a direção do salto; R volta à pista; C troca a câmera; T troca a música; P pausa; M muda o som. *(provisional)*

**Question:** correr pela orla, na chuva ou no sol, e disputar posição é divertido por 3 voltas?

**Hooks:** o clima muda a pista (chuva tira aderência, poças espirram, noite pede farol) e o drift enche o nitro. *(provisional)*

**Intent:**

## Look and references
- Look: arcade ensolarado e saturado, em 3D (three.js) numa ilha cercada de mar; mar turquesa com espuma quebrando na areia ao lado da pista, areia dourada, zebras coral e brancas, coqueiros curvados, calçadão listrado. Paleta: céu azul (fundo), turquesa (mar e destaques do HUD), coral (zebras, perigo), amarelo-sol (texto de destaque), navy translúcido (painéis). Detalhe de assinatura: a espuma das ondas pulsando na beira da pista e o farol girando à noite. Every figure drawn, no emoji, no plain circles. *(provisional)*
- References: corridas arcade de estrada em 3D (sensação de velocidade e cenário passando nas laterais). *(guessed)*
- View: 3D (three.js) · Camera: chase atrás do carro, câmera alta e câmera de capô (C troca).
- Cars: modelados em código por seções (loft em quads), caixas de roda recortadas, pintura com verniz, vidros, cromados, rodas com pneu, aro, disco e pinça; LOD para rivais distantes; exportáveis em .glb na garagem. Texturas feitas em código: pintura com flocos metálicos, frisos de porta e decalques, pneus com banda e letras, fibra de carbono, couro; asfalto com relevo, areia com marolas, grama, rocha com estratos, tábuas, fachadas com sacadas.
- Music: quatro músicas (Brisa de Verão, Bossa Turbo, Tempestade Neon, Samba do Farol).

## First minute
Tela de título com a orla passando ao fundo; Enter abre a garagem, onde o jogador escolhe carro, cor, pista, clima, voltas e dificuldade com as setas. Enter larga: semáforo 3-2-1, quem acelera no último instante ganha "largada perfeita". A primeira reta ensina acelerar e desviar dos rivais; a primeira curva média mostra que dá para frear ou segurar Espaço para derrapar, e o drift enche a barra de nitro. Antes do fim da primeira volta o jogador gasta o nitro numa reta e passa dois carros: o gancho paga *(provisional)*.

## Challenge
Os rivais saem na frente (o jogador larga em último) e ficam próximos, com leve ajuda para quem está atrás. A primeira curva fechada chega por volta dos 30 s; sair na areia custa velocidade (menos para o buggy), bater num coqueiro quase para o carro. Chuva e tempestade reduzem a aderência e a visibilidade; o clima dinâmico vira no meio da corrida. Perder é terminar fora do pódio; recomeçar é um toque *(provisional)*.

## Core loop
- Acelerar, desviar e escolher a linha nas curvas.
- Segurar o drift nas curvas para encher o nitro; gastar o nitro nas retas para ultrapassar.
- Cada volta melhora a posição; terminar no pódio fecha a corrida e grava o recorde da pista.
- Trocar carro, pista ou clima e tentar de novo.

## Goal & fail state
- Terminar as voltas em 1º lugar (vitória), no pódio (bom) ou fora dele (tente de novo). Recordes de volta e de corrida por pista ficam salvos. *(provisional)*

## Features
- [x] Corrida de 3 voltas contra 7 rivais, com posição, volta e tempos na tela e tela final com classificação
- [x] 4 modelos de carro com silhuetas e atributos diferentes (buggy, esportivo, conversível clássico, hatch de rali) e 7 cores
- [x] 3 pistas de praia: orla com calçadão, falésias com túnel e farol, vila de pescadores e dunas
- [x] Climas: sol, pôr do sol, nublado, chuva, noite, tempestade e dinâmico (muda durante a prova)
- [ ] Música própria tocada pelo Web Audio, 4 faixas trocáveis, mais motor, pneus, chuva, ondas e trovões
- [x] Efeitos: drift com fumaça, nitro com chama, poeira de areia, respingos, gotas na tela, raios, faróis e luzes noturnas
- [x] Drift que enche o nitro; largada perfeita; voltar à pista com R
- [x] Caixas de itens: nitro, escudo e óleo; escudo temporário e manchas de óleo com derrapagem
- [x] Rampas nas pistas, saltos com gravidade, pouso e desvio pela IA
- [x] Rivais com linhas limpas e leve ajuda para quem está atrás

## Your systems
- mais de um modelo de carro · in the slice
- climas como chuvas · in the slice
- musica · in the slice
- efeitos · in the slice

## Keep
-

## Avoid
- Nome, arte, personagens e layout de qualquer jogo de corrida existente.

## Out of scope
- Melhorias e ajustes de carro: add it as a feature
- Campeonato de várias pistas em sequência: grow it
- Tela dividida para dois jogadores: change it after play
- Corridas online e fantasmas compartilhados: needs a server

## Build order
1. Uma corrida completa numa pista de praia: largada, 3 voltas contra rivais, chegada com classificação.
2. Carros diferentes, climas e efeitos.
3. Música, sons e as outras pistas.

---
**Kill condition:** se dirigir na chuva continuar sem graça depois de duas rodadas de ajuste. *(guessed)*

**Who it's for / what they feel:** quem gosta de corrida arcade de fliperama: velocidade, sol e mar, partidas de 3 minutos. *(guessed)*

**Games you love / don't:**
