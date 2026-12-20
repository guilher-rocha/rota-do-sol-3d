# Etapa 1 — Caixas de item, coleta, estoque e HUD

## Implementação

- O planejamento das caixas foi adicionado a `track3d.js` por meio de `itemPlan(T)`.
- A distribuição usa uma seed própria por pista, sem consumir o gerador aleatório usado na decoração do cenário.
- Cada grupo contém três caixas, alinhadas às faixas: nitro, escudo e óleo. As posições evitam a área inicial/final e segmentos próximos de túneis.
- `newRace()` cria `R.boxes` a partir de `T.items`.
- A coleta ocorre durante a corrida ativa, apenas para o jogador controlado manualmente, considerando o deslocamento longitudinal e a posição lateral percorrida.
- Nitro é aplicado imediatamente. Escudo e óleo ocupam um único slot; se ele estiver ocupado, a caixa correspondente permanece disponível.
- Caixas coletadas reaparecem após o tempo configurado.
- As caixas possuem representação 3D colorida, rotação e flutuação. O HUD apresenta o slot e a tecla `E`.
- `E` consome o item e emite `use`, mas não aplica ainda os efeitos de escudo ou óleo, conforme o escopo desta etapa.
- Foram adicionados efeitos sonoros de coleta, tentativa com estoque cheio e consumo do item.

## Parâmetros novos em `config.js`

| Parâmetro | Valor inicial | Descrição |
|---|---:|---|
| `itemSpacing` | 150 | Espaçamento entre grupos, em segmentos da pista |
| `itemRespawn` | 12 s | Tempo para uma caixa reaparecer |
| `nitroBoxGain` | 0,35 | Quantidade de nitro recuperada por caixa azul |

## Eventos

- `pickup`: coleta concluída; inclui tipo do item, identificador da caixa, pista, tempo e nível de nitro.
- `pickup-blocked`: tentativa de coletar escudo/óleo com o slot ocupado.
- `use`: item consumido pela tecla `E`.
- `give`: item inicial atribuído pelo parâmetro de teste `give`.

Os eventos ficam disponíveis em `window.game.events`.

## Testes e verificação

- Verificação sintática com `node --check` em `config.js`, `track3d.js`, `hud.js`, `audio.js` e no script principal de `index.html`.
- Teste isolado da lógica de coleta: coleta de escudo, bloqueio por estoque cheio, coleta de nitro e consumo com evento `use`.
- Teste isolado do planejamento: 51 caixas na Orla Dourada, 39 na Baía do Farol e 42 na Costa do Recife; as posições geradas respeitam as zonas de início/fim e a margem de segurança dos túneis.
- A validação visual completa no navegador não foi concluída neste ambiente, pois o Chromium disponível não inicializou o contexto WebGL. Recomenda-se conferir visualmente as três pistas ao abrir o projeto localmente.

## Como testar manualmente

1. Abra o jogo e inicie uma corrida em cada uma das três pistas.
2. Procure os grupos de caixas coloridas e atravesse a faixa correspondente para coletá-las.
3. Verifique que a caixa azul aumenta a barra de nitro.
4. Colete escudo ou óleo e confirme que o slot do HUD é preenchido.
5. Com o slot ocupado, passe por outra caixa de escudo/óleo e confirme que ela não desaparece.
6. Aguarde 12 segundos para verificar o reaparecimento da caixa coletada.
7. Pressione `E` e confirme que o slot fica vazio e que aparece um evento `use` em `window.game.events`.
8. Use `?scene=play&give=escudo` ou `?scene=play&give=oleo` para iniciar uma corrida com o item correspondente no slot.

A coleta fica desativada durante a demonstração/autopilot. O parâmetro `?auto=1` continua disponível para a demonstração automática.
