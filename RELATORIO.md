# Relatório do Projeto Final — Rota do Sol 3D

**Disciplina:** Programação com Agentes (Atividade 05 – Projeto Final)  
**Professor:** Andrei Formiga  
**Projeto:** Rota do Sol 3D — Jogo de Corrida Arcade 3D no Navegador  

---

## 1. Introdução e Relação com Programação com Agentes

O **Rota do Sol 3D** é um jogo de corrida arcade 3D executado diretamente no navegador, desenvolvido em JavaScript com **Three.js** (`vendor/three.js` v0.186.1) e **Web Audio API**, sem necessidade de servidor ou etapa de build.

O projeto se conecta à proposta da **Atividade 05 – Projeto Final** sob duas perspectivas complementares:

1. **Desenvolvimento guiado por agentes (Agentic Coding):** todo o ciclo de concepção, modelagem 3D procedural, implementação incremental de mecânicas, depuração e verificação foi conduzido por meio de especificações estruturadas (`brief.md`), entregas incrementais documentadas (`ETAPA_1.md` a `ETAPA_6.md`), rastreamento de proveniência (`assets/provenance.yaml`) e checagens automatizadas em navegador headless (`evidence/self-check.tsv`).
2. **Agentes autônomos no domínio do jogo (IA dos rivais e piloto automático):** a corrida conta com até 7 carros rivais controlados por inteligência artificial, além de um modo de piloto automático (`?auto=1` e pós-chegada), capazes de perceber o traçado da pista, desviar de obstáculos dinâmicos (manchas de óleo e rampas), adaptar o ritmo (sistema de *catchup*) e reagir a eventos da corrida por meio de rádio com personalidades distintas.

---

## 2. Visão Geral do Jogo

- **Gênero:** Corrida arcade 3D com câmera atrás do carro (perseguição, câmera alta e câmera de capô).
- **Ambientação:** Pistas litorâneas em uma ilha cercada pelo mar, com ondas e espuma na areia, coqueiros, falésias, túneis, farol noturno e vida na praia (banhistas, surfistas, gaivotas, caranguejos, cães e golfinhos).
- **Modos e Progressão:**
  - Corrida rápida configurável (pista, clima, voltas, dificuldade).
  - **Campeonato** de 3 etapas (pontuação 10-8-6-5-4-3-2-1, troféus e tela de campeão).
  - **Oficina e Garagem:** sistema de moedas ganhas por posição, dificuldade e bônus, com melhorias de Motor, Pneus e Nitro (4 níveis cada), desbloqueio de carros e cores, além de exportação dos modelos 3D em `.glb`.

### 2.1 Pistas, Carros e Climas

- **3 Pistas (`track3d.js`):**
  1. *Orla Dourada* (orla com calçadão)
  2. *Baía do Farol* (falésias com túnel e farol)
  3. *Costa do Recife* (vila de pescadores e dunas)
- **7 Modelos de Carro (`models3d.js`):**
  - Modelos originais: *Brisa*, *Coral GT*, *Maré 68*, *Tubarão R*.
  - Modelos adicionados na Etapa 5/6: *Onda 72* (Kombi com pranchas), *Caiçara 4x4* (picape) e *Raio X* (supercarro).
  - Todos modelados proceduralmente em código por seções (*loft* em quads), com caixas de roda recortadas, pintura metálica com verniz, vidros, cromados, rodas detalhadas e sistema de LOD (*Level of Detail*) para rivais distantes.
- **Climas (`world3d.js`):** sol, pôr do sol, nublado, chuva, noite, tempestade e **dinâmico** (muda durante a corrida). O clima altera aderência da pista (`rainGrip`), visibilidade, iluminação (faróis à noite) e presença da vida na praia.

### 2.2 Controles

| Tecla / Comando | Ação |
|---|---|
| `W A S D` ou `Setas` | Acelerar, frear e esterçar (também ajusta direção no ar) |
| `Espaço` | Segurar para fazer *drift* (enche a barra de nitro) |
| `Shift` ou `N` | Ativar nitro |
| `E` | Usar item armazenado (escudo ou lançar óleo à frente) |
| `S + E` | Lançar óleo para trás |
| `R` | Retornar à pista |
| `C` | Alternar câmera (perseguição, alta, capô) |
| `T` | Trocar faixa de música |
| `P` | Pausar |
| `M` | Silenciar / ativar som |

---

## 3. Arquitetura do Projeto

O código é organizado de forma modular em JavaScript puro, carregado diretamente a partir de `index.html`:

| Arquivo | Linhas | Responsabilidade |
|---|---:|---|
| `index.html` | 1429 | Loop principal da simulação, física, colisões, estado da corrida, câmera e cenas |
| `models3d.js` | 1125 | Modelagem 3D procedural dos 7 carros, LOD, rodas e exportação `.glb` |
| `world3d.js` | 608 | Construção do cenário 3D, mar, céu, iluminação e sistemas de clima |
| `art.js` | 574 | Texturas procedurais em código (pintura metálica, asfalto, areia, rocha, fachadas) |
| `hud.js` | 550 | Interface 2D sobreposta (velocímetro, posição, voltas, nitro, item, mensagens, telas) |
| `track3d.js` | 465 | Geração das 3 pistas, planejamento determinístico de caixas de itens e rampas |
| `life.js` | 295 | Elementos vivos da praia (banhistas, surfistas, animais e torcida) |
| `audio.js` | 288 | Síntese e reprodução via Web Audio (4 músicas e efeitos de motor, pneus, chuva, itens) |
| `extras.js` | 259 | Campeonato, oficina, moedas, desbloqueios e rádio/histórico de rivais |
| `obstacles3d.js` | 189 | Malhas 3D de obstáculos e itens (mancha de óleo, galão em voo, rampas sinalizadas) |
| `config.js` | 69 | Parâmetros centralizados de física, IA, itens, rampas e câmera (`window.CONFIG`) |
| `vendor/three.js` | — | Biblioteca Three.js v0.186.1 empacotada para execução local sem servidor |

---

## 4. Processo de Desenvolvimento Iterativo com Agentes

O projeto foi construído e evoluído em etapas incrementais, cada uma com escopo definido, parâmetros expostos em `config.js`, eventos de telemetria em `window.game.events` e registro de testes:

- **Base e Brief (`brief.md`):** Definição da visão do jogo, estética litorânea, 4 faixas musicais (*Brisa de Verão*, *Bossa Turbo*, *Tempestade Neon*, *Samba do Farol*) e modelagem 3D detalhada dos carros.
- **Etapa 1 — Caixas de Item (`ETAPA_1.md`):** Planejamento determinístico por *seed* de pista (`itemPlan`), grupos de 3 itens (nitro, escudo e óleo), slot único no HUD, reaparecimento configurável (`itemRespawn = 12 s`) e eventos `pickup` / `use`.
- **Etapa 2 — Escudo (`ETAPA_2.md`):** Proteção temporária de 6 s (`shieldTime`), função reutilizável `shieldAbsorb` integrada a colisões com obstáculos, rivais e paredes de túneis (sem anular penalidades de areia, poças ou chuva), bolha 3D translúcida e efeitos de quebra.
- **Etapa 3 — Óleo (`ETAPA_3.md`):** Arremesso frontal (`E`) e traseiro (`S + E`) com mira em rivais dentro de `oilRange` (42 m), trajetória em arco, limite de 6 manchas ativas, tempo de armamento (0,72 s), derrapagem (`slipTime = 1,8 s`), recompensa de nitro ao acertar rivais (`oilHitNitro = 0,18`), absorção por escudo e pools 3D fixos para evitar alocação contínua.
- **Etapa 4 — Rampas e Saltos (`ETAPA_4.md`):** Planejamento determinístico de 2 rampas por pista (`rampPlan`) evitando túneis, curvas acentuadas e caixas; física balística vertical (`jumpGravity = 12 m/s²`, `rampLaunch = 7,2 m/s`, `rampMinSpeed = 110 km/h`), controle aéreo reduzido (`airSteer = 0,35`) e suspensão de colisões terrestres durante o voo.
- **Etapa 5 — Campeonato, Oficina e Vida na Praia (`ETAPA_5.md`):** Adição de campeonato de 3 etapas, economia de moedas, oficina de melhorias, 9 pilotos rivais com rádio e personalidades, vida na praia sensível ao clima, dificuldade *Lendário* e 3 novos carros.
- **Etapa 6 — Conferência Visual, Estabilização e Fusão (`ETAPA_6.md`):**
  - Verificação visual em navegador headless com WebGL (`evidence/*.png`).
  - Correção do áudio contínuo ao sair da corrida (`SOUND_SCENES`), sobreposição de mensagens no HUD e estado de campeonato nulo.
  - **Eliminação do tremor dos carros (jitter):** estabilização da escolha de lado de ultrapassagem (`passSide` mantido por 0,8 s), aceleração lateral suave (`c.vx`), resolução apenas de sobreposição em colisões, direção proporcional no piloto automático e interpolação visual entre passos (`ALPHA`). Na medição na Orla Dourada, a variação lateral do piloto automático caiu de 131 mm (149 inversões) para 9 mm (9 inversões).
  - Nova arte dedicada em `obstacles3d.js` e folha de figuras (`?scene=figures`).

---

## 5. Comportamento dos Agentes no Jogo (IA e Piloto Automático)

Os agentes autônomos do jogo operam em três camadas:

1. **Navegação e Ritmo:** Cada rival possui velocidade alvo configurada pela dificuldade (*Fácil* 0,97 · *Normal* 1,04 · *Difícil* 1,11 · *Lendário* 1,18), espalhamento (`aiSpread`), desaceleração em curvas (`aiCurveSlow`) e ajuste adaptativo (`catchup = 0,12`).
2. **Desvio de Obstáculos e Ultrapassagem:** Rivais e piloto automático detectam manchas de óleo armadas e rampas à frente, buscando faixas laterais livres antes de alcançá-las (`aiSlickDodge`), além de manterem o lado de ultrapassagem estável para evitar oscilações.
3. **Personalidade e Rádio:** 9 pilotos com perfis distintos (brincalhão, durão, zen, esnobe) reagem a largadas, ultrapassagens, colisões, óleo, escudo, chuva e vitória, mantendo histórico de vitórias/derrotas contra o jogador no navegador.

---

## 6. Verificação e Evidências

- **Checagem sintática:** Validação com `node --check` em todos os módulos JavaScript e no script embutido de `index.html`.
- **Testes isolados:** Validação da lógica de coleta de itens, ciclo de vida do escudo, lançamento/colisão/desvio de óleo e cinemática das rampas.
- **Evidências visuais (`evidence/`):** Capturas em navegador headless com WebGL (`SwiftShader`) cobrindo corrida ao sol (`race-sun.png`), chuva (`rain.png`), noite (`night.png`), túnel ao pôr do sol (`tunnel-sunset.png`), garagem (`garage.png`), exportação `.glb` (`garage-export.png`) e folha de figuras (`figures.png`), além do relatório estruturado em `evidence/self-check.tsv`.
- **Limitações registradas:** A avaliação subjetiva de áudio e o desempenho em hardware comum com placa de vídeo dedicada dependem de execução local interativa.

---

## 7. Como Executar Localmente

Por utilizar `vendor/three.js` empacotado localmente, não há dependências externas para instalar:

1. Clone o repositório ou extraia os arquivos.
2. Abra `index.html` diretamente no navegador (ou sirva a pasta com um servidor HTTP estático, como `python3 -m http.server`).
3. Parâmetros úteis de inspeção via URL:
   - `?auto=1` — ativa o modo de demonstração com piloto automático.
   - `?scene=figures` — exibe todos os 7 carros e obstáculos lado a lado.
   - `?unlock=1` — libera carros, cores e melhorias para teste sem salvar.
   - `?scene=play&give=escudo` ou `?scene=play&give=oleo` — inicia a corrida com item no slot.
   - `?scene=play&ramp=1` — posiciona o jogador antes da primeira rampa.
