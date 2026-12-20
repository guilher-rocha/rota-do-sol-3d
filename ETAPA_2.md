# Etapa 2 — Escudo

## Implementação

- A tecla `E`, quando o estoque contém `escudo`, consome o item e ativa `pl.shield` pelo tempo definido em `tune.shieldTime`.
- O tempo inicial configurado é de **6 segundos**.
- Foi criada a função reutilizável `shieldAbsorb(R, car, motivo)`, que retorna `true` quando absorve um impacto e encerra o escudo daquele carro.
- A absorção foi integrada às colisões do jogador com obstáculos laterais, rivais e paredes de túneis.
- A proteção cancela a perda de velocidade causada pelo impacto e preserva o deslocamento lateral necessário para afastar o carro.
- Foi incluída uma pequena janela de proteção contra a repetição do mesmo impacto, evitando que uma colisão contínua aplique a penalidade de velocidade imediatamente após a quebra do escudo.
- O escudo não interfere na penalidade de areia, água, poças ou perda de aderência da chuva: esses caminhos continuam sem chamar `shieldAbsorb`.
- A função também aceita carros rivais com `car.shield` ativo. A ativação e o uso autônomo de itens pela IA continuam fora do escopo desta etapa opcional.

## Visual, HUD e áudio

- Bolha 3D elipsoidal translúcida turquesa, pulsante e posicionada ao redor do carro.
- Nos dois segundos finais, a bolha muda para amarelo e pulsa mais rapidamente como aviso de expiração.
- Ao absorver um impacto, a bolha desaparece e produz um anel expansivo, partículas, flash discreto, tremor reduzido e som de quebra.
- O HUD exibe o tempo restante e uma barra de duração, mesmo depois de o item ser consumido.
- A bolha do jogador fica oculta na câmera de capô (`camMode === 2`) para não obstruir a visão.
- Foram adicionados sons de ativação, quebra e expiração.

## Arquivos alterados

| Arquivo | Alteração |
|---|---|
| `index.html` | Estado do escudo, ativação, temporizador, função `shieldAbsorb`, integração com colisões, eventos e efeitos 3D |
| `config.js` | Novo parâmetro `shieldTime` |
| `hud.js` | Indicador do tempo restante e barra de duração |
| `audio.js` | Sons de ativação, quebra e expiração |

## Parâmetros novos

| Parâmetro | Valor inicial | Descrição |
|---|---:|---|
| `shieldTime` | 6 s | Duração máxima do escudo após a ativação |

## Eventos

O array `window.game.events` recebe:

- `use`: item consumido, preservando o evento da Etapa 1.
- `shield` com `action: 'activated'`: escudo ativado.
- `shield` com `action: 'absorbed'`: impacto absorvido; inclui `car` e `reason`.
- `shield` com `action: 'expired'`: tempo esgotado.
- Para facilitar diagnóstico, também são emitidos os eventos detalhados `shield-activated`, `shield-absorbed` e `shield-expired`.

Motivos de absorção atualmente integrados: `obstaculo`, `carro` e `parede-tunel`.

## Verificações realizadas

- `node --check` executado com sucesso em `config.js`, `track3d.js`, `hud.js`, `audio.js`, `world3d.js`, `models3d.js` e `art.js`.
- O script principal embutido em `index.html` foi extraído e passou em `node --check`.
- Teste isolado da lógica de escudo aprovado: ativação, consumo do item, contagem regressiva, absorção de apenas um impacto, encerramento do escudo e emissão dos eventos.
- A inspeção do fluxo confirmou que areia, água, poças e chuva não chamam `shieldAbsorb`.
- A inspeção da renderização confirmou que a bolha é ocultada na câmera de capô.

**Limitação:** não foi possível validar visualmente o jogo em navegador/WebGL neste ambiente. Portanto, a aparência final da bolha, do anel e das partículas, assim como a regressão visual nas condições de sol, chuva e noite, ainda precisa ser conferida ao executar o projeto localmente.

## Como testar manualmente

1. Abra o jogo com `?scene=play&give=escudo` para iniciar uma corrida com o escudo no estoque.
2. Pressione `E`. O slot deve ser esvaziado, a bolha deve aparecer e o HUD deve iniciar a contagem de 6 segundos.
3. Mude entre as câmeras com `C`. Na câmera de capô, a bolha não deve bloquear a visão; o indicador do HUD deve continuar visível.
4. Colida com um obstáculo lateral, um rival ou uma parede de túnel enquanto o escudo estiver ativo. O escudo deve quebrar, emitir o efeito visual/sonoro e impedir a perda normal de velocidade daquele impacto.
5. Observe `window.game.events` e procure os eventos `shield` com `action` `activated` e `absorbed`.
6. Inicie novamente com `?scene=play&give=escudo` e evite impactos. O escudo deve expirar após 6 segundos, com aviso visual nos dois segundos finais e evento `shield` com `action: 'expired'`.
7. Repita em sol, chuva e noite. Confirme que areia, água e poças continuam aplicando suas penalidades normalmente.

A Etapa 3 (óleo) não foi implementada nesta entrega.
