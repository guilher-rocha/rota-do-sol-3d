# Etapa 4 — Rampas e saltos

## Implementação

- `rampPlan(T)` cria duas rampas por pista usando um gerador aleatório derivado da seed própria da pista (`T.def.seed`). A seleção evita a zona de largada, túneis, trechos com curva ou inclinação acentuada, áreas com pouca folga e caixas de itens.
- Cada entrada de `T.ramps` registra identificador, segmento, posição longitudinal (`z`), faixa (`x`), largura, comprimento e altura.
- `rampY(T, z, x)` calcula a elevação progressiva da superfície da rampa sem modificar a malha original da estrada.
- As rampas são malhas 3D em forma de cunha, com corpo coral e bordas amarelas emissivas. Elas são criadas ao anexar a corrida e removidas/dispostas quando a corrida anterior deixa a cena.
- O jogador acompanha a inclinação da rampa no solo. Ao cruzar a extremidade, decola somente se estiver dentro da faixa e acima de `rampMinSpeed`.
- Durante o voo, a altura e a velocidade vertical são integradas pela gravidade. O jogador recebe controle lateral reduzido (`airSteer`); colisões com carros, obstáculos, túneis, poças, óleo e coleta de caixas ficam suspensas até o pouso.
- O pouso ocorre quando a altura relativa à estrada chega a zero. A sombra do carro é mantida na altura da pista, com opacidade reduzida conforme a altura do salto.
- Rivais e autopilot mudam de faixa antes de chegar às rampas. A IA não decola.
- A câmera acompanha a altura do jogador, inclusive na câmera de capô. O HUD mostra o tempo no ar e mensagens de salto/pouso.
- `?ramp=N` posiciona o jogador antes da rampa de índice `N`, inicia a corrida sem contagem regressiva e fornece velocidade inicial de teste. O índice é baseado em 1.

## Arquivos alterados

| Arquivo | Alteração |
|---|---|
| `track3d.js` | Planejamento determinístico das rampas e função `rampY` |
| `index.html` | Estado vertical, decolagem, física, pouso, prevenção de colisões no ar, desvio da IA, geometria 3D, câmera e parâmetro `?ramp=N` |
| `config.js` | Sete parâmetros de salto/rampa |
| `hud.js` | Indicador de tempo no ar e atualização dos controles |
| `audio.js` | Sons de decolagem e pouso |
| `brief.md` | Controles e funcionalidades atualizados |
| `CHANGELOG.md` | Registro da etapa |
| `ETAPA_4.md` | Este relatório |

## Parâmetros novos

| Parâmetro | Valor inicial | Unidade / finalidade |
|---|---:|---|
| `jumpGravity` | 12 | m/s², gravidade durante o salto |
| `rampLaunch` | 7,2 | m/s, velocidade vertical inicial |
| `rampHeight` | 1,4 | m, altura da saída da rampa |
| `rampLength` | 18 | m, comprimento físico da rampa |
| `rampMinSpeed` | 110 | km/h, velocidade mínima para decolar |
| `airSteer` | 0,35 | intensidade relativa da direção no ar |
| `rampsPerTrack` | 2 | quantidade planejada por pista (mínimo de duas) |

## Cálculo de calibração inicial

A trajetória é aproximada por movimento balístico vertical, partindo da altura `h = 1,4 m`, com velocidade vertical `v₀ = 7,2 m/s` e gravidade `g = 12 m/s²`.

- Tempo até retornar ao nível da estrada: `t = (v₀ + √(v₀² + 2gh)) / g ≈ 1,37 s`.
- Altura máxima acima da estrada: `h + v₀² / (2g) = 3,56 m`.
- Mantendo a velocidade horizontal constante, o alcance estimado é de aproximadamente 41,9 m a 110 km/h e 99,0 m a 260 km/h.

Esses alcances são estimativas cinemáticas, não medições de gameplay: aceleração, desaceleração, direção e variação da velocidade durante o voo alteram a distância real. Na simulação isolada com passo de 1/60 s, a rotina pousou em 84 passos (1,40 s), diferença esperada pela integração discreta.

## Eventos

- `jump` com `action: 'takeoff'`: decolagem, rampa e velocidade no instante do salto.
- `jump` com `action: 'land'`: pouso e duração do voo.
- `ramp-takeoff` e `ramp-land`: aliases simples para inspeção dos eventos.
- `ramp-test-position`: informa qual rampa foi selecionada pelo parâmetro de teste.

## Testes executados

- Sintaxe JavaScript verificada com `node --check` nos scripts externos e no JavaScript inline de `index.html`.
- Teste isolado de planejamento: as três pistas geraram duas rampas cada.
- Validação de posicionamento: em cada rampa, os 29 segmentos de verificação não atravessam túneis, mantêm `|cphys| ≤ 1,35`, inclinação `≤ 0,05`, folga `≥ 1,8` e distância segura das caixas.
- Reprodutibilidade: duas construções independentes com as mesmas seeds produziram os mesmos segmentos de rampa.
- Teste isolado da física: velocidade acima do limite gerou decolagem e evento de pouso; velocidade abaixo do limite não gerou decolagem.
- `rampY` foi verificada no ponto médio, retornando metade da altura da rampa.
- Não foi possível concluir a validação visual em navegador: a automação Chromium foi bloqueada pelo ambiente ao abrir a origem local (`ERR_BLOCKED_BY_ADMINISTRATOR`) e a tentativa headless direta excedeu o tempo limite. Portanto, aparência, câmera, sombra e desempenho precisam de confirmação manual no navegador.

## Instruções de teste manual

1. Inicie `index.html?scene=play&ramp=1` para testar a primeira rampa da pista selecionada.
2. Segure `W` ou `↑` para manter a velocidade e atravessar a rampa.
3. Observe o evento `jump` com `action: 'takeoff'`, o indicador `NO AR` e depois `action: 'land'` em `window.game.events`.
4. Troque `ramp=1` por `ramp=2` e `track=0`, `track=1` ou `track=2` para testar as outras rampas/pistas.
5. Para verificar a condição de baixa velocidade, reduza `window.game.state.player.speed` para abaixo de `MAXS * (110 / 260)` antes de cruzar a extremidade da rampa; o evento de decolagem não deve ocorrer.
6. Teste `?auto=1` para observar o autopilot desviando das rampas e completando a corrida sem saltar.

## Compatibilidade e limitações

- A malha original da estrada em `world3d.js` não foi modificada; as rampas são objetos separados.
- As etapas anteriores permanecem integradas: itens, escudo e óleo continuam ativos no solo.
- A aparência em sol, chuva e noite, a estabilidade da câmera de capô e o comportamento visual da sombra não foram confirmados em navegador nesta execução.
- Nenhum commit foi criado.
