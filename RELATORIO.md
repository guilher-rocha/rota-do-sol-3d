# Relatório do Projeto Final — Rota do Sol 3D

**Disciplina:** Programação com Agentes (Atividade 05 – Projeto Final)  
**Professor:** Andrei Formiga  
**Repositório:** [github.com/guilher-rocha/rota-do-sol-3d](https://github.com/guilher-rocha/rota-do-sol-3d)  

**Integrantes do Grupo:**
- Ernandes Tavares Costa Leitão
- Guilherme Rocha Cruz
- Lucas Freire de Lima
- Scarlatti Bervely Livia Sousa Medeiros de Moura

---

## 1. Introdução e Experiência Prévia

O **Rota do Sol 3D** é um jogo de corrida arcade 3D executado diretamente no navegador, desenvolvido em HTML/JavaScript com **Three.js** (`vendor/three.js` v0.186.1) e **Web Audio API**, sem necessidade de servidor ou etapa de *build*.

O projeto se conecta à proposta da **Atividade 05 – Projeto Final** sob duas frentes: (1) todo o ciclo de concepção, modelagem 3D procedural, evolução incremental e verificação foi conduzido com o apoio de **agentes de codificação**; e (2) o próprio jogo implementa **agentes autônomos** (7 rivais com IA, desvio de obstáculos, *catchup* adaptativo, rádio com personalidades e piloto automático).

### Experiência prévia do grupo
Antes deste projeto, o grupo possuía familiaridade básica/acadêmica com lógica de programação e noções de desenvolvimento web (HTML e JavaScript), mas **pouca ou nenhuma experiência prévia com computação gráfica 3D em Three.js, síntese de áudio via Web Audio API e arquitetura completa de jogos** (física de veículos, controle de câmera, *level of detail* e geração procedural de pistas). Sem o uso de agentes de codificação, construir um jogo 3D com modelagem procedural de carros, texturas geradas em código e sistema de campeonato demandaria um tempo de estudo muito superior ao disponível para a disciplina.

---

## 2. Visão Geral do Jogo e Arquitetura

- **Gênero:** Corrida arcade 3D com câmera atrás do carro (perseguição, câmera alta e câmera de capô).
- **3 Pistas Litorâneas (`track3d.js`):** *Orla Dourada* (calçadão), *Baía do Farol* (falésias, túnel e farol) e *Costa do Recife* (vila de pescadores e dunas).
- **7 Modelos de Carro (`models3d.js`):** *Brisa*, *Coral GT*, *Maré 68*, *Tubarão R*, *Onda 72* (Kombi), *Caiçara 4x4* (picape) e *Raio X* (supercarro), modelados em código por seções (*loft* em quads), com caixas de roda recortadas, LOD para rivais distantes e exportação `.glb` na garagem.
- **Climas (`world3d.js`):** sol, pôr do sol, nublado, chuva, noite, tempestade e **dinâmico** (muda durante a prova, alterando aderência, visibilidade e vida na praia).
- **Áudio Procedural (`audio.js`):** 4 faixas musicais (*Brisa de Verão*, *Bossa Turbo*, *Tempestade Neon*, *Samba do Farol*) mais sons de motor, pneus, chuva, ondas, trovões e itens.
- **Modos:** Corrida rápida configurável, **Campeonato** de 3 etapas (`extras.js`) e **Oficina** com melhorias de Motor, Pneus e Nitro (4 níveis cada).

### Organização dos Módulos

| Arquivo | Linhas | Responsabilidade |
|---|---:|---|
| `index.html` | 1429 | Loop principal da simulação, física, colisões, estado da corrida, câmera e cenas |
| `models3d.js` | 1125 | Modelagem 3D procedural dos 7 carros, LOD, rodas e exportação `.glb` |
| `world3d.js` | 608 | Cenário 3D, mar, céu, iluminação e sistemas de clima |
| `art.js` | 574 | Texturas procedurais em código (pintura metálica, asfalto, areia, rocha, fachadas) |
| `hud.js` | 550 | Interface 2D sobreposta (velocímetro, posição, voltas, nitro, item, mensagens, telas) |
| `track3d.js` | 465 | Geração das 3 pistas, planejamento determinístico de caixas de itens e rampas |
| `life.js` | 295 | Vida na praia (banhistas, surfistas, gaivotas, caranguejos, cães e golfinhos) |
| `audio.js` | 288 | Síntese e reprodução via Web Audio (músicas e efeitos) |
| `extras.js` | 259 | Campeonato, oficina, moedas, desbloqueios e rádio/histórico de rivais |
| `obstacles3d.js` | 189 | Malhas 3D de obstáculos e itens (mancha de óleo, galão em voo, rampas sinalizadas) |
| `config.js` | 69 | Parâmetros centralizados (`window.CONFIG`) |

---

## 3. Relato do Desenvolvimento por Etapas

O desenvolvimento seguiu uma abordagem incremental guiada por especificação (`brief.md`) e entregas documentadas (`ETAPA_1.md` a `ETAPA_6.md`), utilizando agentes de codificação com suporte a *skills* especializadas (como a *skill* `3d-modeling-specialist`, citada no `brief.md` para refinar os modelos 3D dos carros) e validação em navegador headless.

### Prompts principais utilizados na concepção
- **Prompt inicial (base do jogo):** *"quero que faça um jogo de corrida, faça ele passando por praias, coloque uma musica legal, pode fazer bem completo, mais de um modelo de carro, efeitos, climas como chuvas, pode capriichar, resto de outras informações pode escolher"*
- **Prompt de evolução 3D:** *"muito bom, bora testar uma outra skill? https://mcpmarket.com/tools/skills/3d-modeling-specialist quero que faça o modelo 3d desse jogo, os efeitos estão bons e a musica bossa turbo foi uma das melhores, capriche no modelo principalmente dos carros, leve isso como um desafio"*

A partir dessa base, as novas funcionalidades foram divididas em etapas isoladas para evitar que o agente alterasse tudo de uma vez e para facilitar os testes:

1. **Etapa 1 — Caixas de Item, Coleta, Estoque e HUD (`ETAPA_1.md`):** Planejamento determinístico por *seed* (`itemPlan` em `track3d.js`), gerando grupos de 3 itens (nitro, escudo e óleo) fora de túneis e largada, com reaparecimento em 12 s (`itemRespawn`), slot único no HUD e eventos `pickup` / `use` em `window.game.events`.
2. **Etapa 2 — Escudo (`ETAPA_2.md`):** Proteção temporária de 6 s (`shieldTime`) ativada por `E`, função reutilizável `shieldAbsorb` integrada a colisões com obstáculos, rivais e paredes de túneis (preservando penalidades de areia, poças e chuva), além de bolha 3D translúcida e efeitos de quebra.
3. **Etapa 3 — Óleo: Arremesso, Manchas e Derrapagem (`ETAPA_3.md`):** Lançamento frontal (`E`) e traseiro (`S + E`) com busca por alvo dentro de 42 m (`oilRange`), trajetória em arco, limite de 6 manchas ativas, tempo de armamento (0,72 s), derrapagem (`slipTime = 1,8 s`), recompensa de nitro (`oilHitNitro = 0,18`), desvio pela IA (`aiSlickDodge`) e pools 3D reutilizáveis.
4. **Etapa 4 — Rampas e Saltos (`ETAPA_4.md`):** Duas rampas determinísticas por pista (`rampPlan`), física balística vertical (`jumpGravity = 12 m/s²`, `rampLaunch = 7,2 m/s`, `rampMinSpeed = 110 km/h`), controle aéreo reduzido (`airSteer = 0,35`) e desvio automático pelos rivais.
5. **Etapa 5 — Campeonato, Garagem, Rivais e Vida na Praia (`ETAPA_5.md`):** Adição do campeonato de 3 etapas, sistema de moedas e oficina, 9 pilotos rivais com rádio e personalidades, vida na praia sensível ao clima e revisão solicitada pelo grupo trazendo dificuldade *Lendário*, rivais mais competitivos, objetos 3D reconhecíveis nos itens e 3 novos carros (*Onda 72*, *Caiçara 4x4* e *Raio X*).
6. **Etapa 6 — Conferência Visual, Correções e Fusão (`ETAPA_6.md`):** Como as etapas 1 a 5 haviam sido validadas apenas por checagem sintática (`node --check`) e testes isolados devido a limitações anteriores de WebGL, a Etapa 6 executou a conferência real em navegador headless com WebGL (`evidence/*.png`). Esse passo revelou e corrigiu problemas importantes (retrabalho necessário):
   - Motor tocando em loop ao voltar ao menu (`SOUND_SCENES`);
   - Mensagens sobrepostas no HUD e erro ao abrir tela de campeão sem campeonato;
   - **Tremor (*jitter*) dos carros na tela:** corrigido ao estabilizar o lado de ultrapassagem (`passSide` por 0,8 s), suavizar velocidade lateral (`c.vx`), resolver apenas sobreposição em colisões e interpolar quadros (`ALPHA`), reduzindo a variação lateral do piloto automático de 131 mm (149 inversões) para 9 mm (9 inversões).

---

## 4. Conclusões e Comentários

- **Impacto da experiência prévia:** A pouca experiência prévia do grupo com Three.js e Web Audio não impediu a entrega de um jogo completo porque os agentes assumiram a implementação de baixo nível (geometria em quads, shaders/materiais, síntese de som), permitindo que o grupo atuasse na definição de requisitos, validação de jogabilidade e ajustes de parâmetros (`config.js`). Para evoluir o projeto profissionalmente no futuro, seria necessário aprofundar o estudo em otimização WebGL e arquitetura de *game loops*.
- **Aprendizado e reprodutibilidade:** O grupo aprendeu na prática como especificar funcionalidades em etapas pequenas, usar *seeds* determinísticas para testes reproduzíveis e instrumentar eventos (`window.game.events`) e parâmetros de URL (`?ramp=1`, `?give=escudo`, `?auto=1`, `?scene=figures`) para validar cada entrega. Sem agentes, o grupo não conseguiria produzir um projeto dessa escala no mesmo prazo.
- **Legibilidade e manutenção:** A divisão em módulos (`config.js`, `track3d.js`, `models3d.js`, `audio.js`, `hud.js`, `extras.js`, `life.js`, `obstacles3d.js`) tornou o código organizado e relativamente legível. Entretanto, `index.html` cresceu para 1.429 linhas concentrando física, estado da corrida, câmera e loop principal — em uma eventual refatoração, extrair essas rotinas para módulos dedicados (`physics.js`, `race.js`) facilitaria a manutenção.
- **Déficit de compreensão (*comprehension debt*) e validação:** Como grande parte da matemática 3D e da física foi gerada pelo agente, existe um grau natural de *comprehension debt* se o grupo precisasse reescrever algoritmos do zero sem assistência. Para mitigar esse risco e garantir que cada modificação foi bem-sucedida, o grupo não confiou apenas na resposta do agente: combinou inspeção de sintaxe (`node --check`), testes unitários isolados, telemetria de eventos e validação visual por capturas de tela em `evidence/`.
