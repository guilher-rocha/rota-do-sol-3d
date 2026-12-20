# Etapa 6 — Conferência no navegador, arte dos obstáculos e fusão com a versão do amigo

## Conferido no navegador (as etapas 1 a 5 nunca tinham sido vistas rodando)

Com o navegador headless e WebGL, cada etapa foi aberta e fotografada:

| Etapa | Como foi aberta | Resultado |
|---|---|---|
| 1 Itens | corrida normal | itens na pista, HUD do slot |
| 2 Escudo | `?scene=play&give=escudo&useat=0.05` | bolha turquesa, "Escudo ativado · 6.0 s", barra no HUD |
| 3 Óleo | `?scene=play&slicktest=1` e `give=oleo&useat=…` | mancha e galão aparecem; o lançamento mostra "Óleo lançado à frente!" |
| 4 Rampas | `?scene=play&ramp=1&rampback=120` | rampa na pista, "SALTO!" e "NO AR" |
| 5 Campeonato, oficina | `?scene=champion&champtest=1`, `?scene=shop` | tela de campeão com troféu e classificação; oficina com as três melhorias |

## Corrigido

- **Motor infinito ao voltar ao menu.** Só a corrida, o resultado, o campeão, o título e a pausa atualizavam o som; garagem, oficina e figuras não. O último som da corrida (o carro segue em piloto automático depois da chegada) ficava preso. Agora qualquer outra cena desliga motor, pneus, vento e chuva ao entrar (`SOUND_SCENES` em `index.html`).
- **Mensagens empilhadas se sobrepondo** ("Pouso concluído!", "SALTO!", "Óleo lançado…"): o espaçamento agora usa a altura de cada linha (`hud.js` `drawMessages`).
- **Tela de campeão sem campeonato** quebrava (`CHAMP.final` nulo); agora volta à garagem.
- **`blockedAt: -Infinity`** nas caixas era lido como valor não finito pela checagem; agora `-1e9`.

## Carros tremendo na tela (principalmente com rivais perto)

Medido passo a passo na simulação (variação da velocidade entre passos, em mm, e inversões de direção lateral em ~4 s, largada na Orla Dourada):

| carro | antes: lateral / inversões | depois |
|---|---|---|
| Téo, colado no jogador | 41 / 44 | 3 / 3 |
| Nina | 9 / 12 | 1,6 / 1 |
| piloto automático (demo, pós-chegada) | 131 / 149 | 9 / 9 |
| velocidade ao longo da pista, rivais | ~3 | ~3 (nunca foi o problema) |

Causas e correções (`index.html`):
- Ao ultrapassar um carro no meio da pista o rival **sorteava o lado a cada passo**, e a faixa-alvo pulava de um lado para o outro. Agora o lado é o que ele já ocupa (`passSide`), mantido por 0,8 s.
- O movimento lateral tinha velocidade constante e invertia na hora; agora tem **velocidade que acelera e desacelera** (`c.vx`).
- A separação entre rivais e o contato com o jogador empurravam a cada passo; agora **desfazem só a sobreposição**.
- O piloto automático tinha zona morta (liga-desliga); agora a direção é **proporcional e suavizada**, com folga no acelerador.
- O desenho agora **interpola** carros e câmera entre o passo anterior e o atual (`ALPHA`), para monitores acima de 60 Hz ou quadros irregulares.

## Arte dos obstáculos (`obstacles3d.js`, novo)

- **Mancha de óleo:** poça irregular com respingos, superfície escura espelhada com iridescência e uma borda arco-íris sem iluminação, legível à noite e na chuva.
- **Galão de óleo** em voo: lata coral com aros, tampa, bico e gota, girando.
- **Rampa:** deck de chapas com setas amarelas e pretas, laterais listradas, trilhos e beiral amarelos, bandeiras e luzes que piscam nos cantos, setas pintadas no asfalto e cones na entrada.
- **Folha de figuras** (`?scene=figures`): os 7 carros atrás e os obstáculos na frente sobre uma faixa de asfalto, cada um com o nome.

## Trazido da versão do amigo (`Rota do Sol 3D etapa 5 (1)`)

- **Dificuldade Lendário** (Fácil 0,97 · Normal 1,04 · Difícil 1,11 · Lendário 1,18) e prêmio que sobe com a dificuldade.
- Rivais mais agressivos: aceleração maior, quase sem aliviar quando estão na frente, e 1% mais fortes por melhoria comprada.
- **3 carros novos:** Onda 72 (Kombi, 1100), Caiçara 4x4 (picape, 2000) e Raio X (supercarro, 4500). Os rivais também correm com eles.
- **Itens** como objetos reconhecíveis num pedestal de luz: cilindro de nitro, escudo com estrela e tambor de óleo; faixas um pouco mais para dentro. Substituíram as caixas com ícones que eu tinha feito.
- Arquivos copiados inteiros: `art.js`, `config.js`, `extras.js`, `track3d.js`, `models3d.js`, `ETAPA_5.md`. Fundidos à mão: `index.html`, `hud.js`, `world3d.js`.

## Parâmetros de teste novos (só para checagem; o jogador nunca precisa deles)

`useat=N` usa o item guardado aos N segundos · `useback=1` lança o óleo para trás · `rampback=N` distância até a rampa, em segmentos · `slicktest=1` mancha e galão parados à frente · `champtest=1` um campeonato terminado para ver a tela final.

## Não verificado

O som (só ouvindo); o desempenho num computador comum (a checagem roda sem placa de vídeo); a sensação dos rivais no Lendário.
