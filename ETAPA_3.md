# Etapa 3 — Óleo: arremesso, manchas e derrapagem

## Implementação

- `E` lança o óleo para frente. A lógica procura o rival elegível mais próximo dentro de `oilRange`, priorizando um alvo na mesma região lateral; sem alvo, o projétil percorre o alcance configurado.
- `S + E` lança o óleo para trás e procura o rival elegível mais próximo nessa direção.
- O projétil percorre uma trajetória em arco e deixa uma mancha no ponto de aterrissagem.
- `R.oilShots` mantém os projéteis em voo; `R.slicks` mantém as manchas ativas, com tempo de ativação e duração. A lista de manchas é limitada a seis: ao criar uma sétima, a mais antiga é removida.
- A mancha só pode atingir carros depois de terminar o tempo de ativação. Cada mancha afeta cada carro no máximo uma vez.
- O contato sem escudo aplica perda instantânea de velocidade, deslocamento lateral e giro visual temporário. O efeito decai até o carro recuperar a direção; o jogador volta a acelerar normalmente e os rivais retomam a velocidade-alvo da IA.
- `shieldAbsorb(R, car, 'oleo')` permite que o escudo consuma o impacto sem aplicar a penalidade de velocidade ou a derrapagem.
- Quando uma mancha lançada pelo jogador atinge um rival, o jogador recebe nitro, inclusive se o rival absorver o contato com escudo.
- Rivais e autopilot procuram uma faixa lateral alternativa antes de alcançar manchas armadas. O autopilot sempre tenta desviar; a intensidade de desvio dos rivais é configurável.
- Os elementos visuais são criados em pools fixos: seis grupos de mancha e quatro grupos de projétil. A atualização reutiliza essas malhas, sem criar novos objetos a cada quadro ou a cada aterrissagem.
- As manchas usam base escura e anéis turquesa, violeta e coral para manter contraste em diferentes condições de iluminação, inclusive noite e chuva. O material não depende da iluminação ambiente.
- O comando `R` limpa o estado de derrapagem ao recolocar o jogador na pista.

## Arquivos alterados

| Arquivo | Alteração |
|---|---|
| `index.html` | Estado de projéteis/manchas, lançamento frontal/traseiro, mira de rivais, temporização, colisão, derrapagem, recompensa de nitro, desvio da IA, eventos e pools 3D |
| `config.js` | Seis parâmetros de ajuste do óleo e da derrapagem |
| `hud.js` | Indicação `E / S+E` quando o item armazenado é óleo |
| `audio.js` | Sons de lançamento e contato com óleo |
| `brief.md` | Atualização dos controles e das funcionalidades implementadas |
| `CHANGELOG.md` | Registro das etapas concluídas |

## Parâmetros novos

| Parâmetro | Valor inicial | Descrição |
|---|---:|---|
| `oilRange` | 42 m | Alcance máximo do lançamento e da busca por alvo |
| `oilTime` | 10 s | Tempo de vida da mancha após aterrissar |
| `oilSlow` | 0,24 | Fração da velocidade perdida no contato sem escudo |
| `slipTime` | 1,8 s | Duração do deslocamento lateral e do giro temporário |
| `oilHitNitro` | 0,18 | Nitro concedido ao jogador por acertar um rival |
| `aiSlickDodge` | 1,0 | Intensidade do desvio de manchas pelos rivais; zero desativa a tentativa |

O tempo de ativação da mancha é de 0,72 s e o tempo inicial de segurança do lançador é de 2,2 s. Esses valores são constantes internas, não parâmetros expostos.

## Eventos

Os eventos ficam em `window.game.events`. São emitidos eventos `oil` com ações `thrown`, `landed`, `removed`, `expired` e `hit`, além dos eventos detalhados:

- `oil-throw`: direção do lançamento (`forward` ou `backward`) e alvo, quando encontrado.
- `oil-land`: aterrissagem da mancha.
- `oil-hit`: contato com jogador ou rival; informa se o escudo absorveu.
- `slip`: início da derrapagem sem absorção.
- `oil-reward`: nitro concedido após atingir um rival.

Os eventos anteriores de `use` e `shield` continuam preservados. A absorção do óleo usa o motivo `oleo` no evento `shield`.

## Verificações realizadas

- `node --check` passou em `config.js`, `track3d.js`, `hud.js`, `audio.js`, `world3d.js`, `models3d.js`, `art.js` e no script principal extraído de `index.html`.
- Teste isolado aprovado para consumo do item por `E`, lançamento para frente e para trás, seleção de alvo em ambas as direções incluindo cruzamento do início/fim da pista, tempo de ativação, perda de velocidade e derrapagem de rival, recompensa de nitro, absorção pelo escudo, derrapagem do jogador, limite de seis manchas e desvio da IA.
- A inspeção do código confirmou que os pools visuais são criados uma vez por corrida e reutilizados durante a atualização.
- **Não foi possível concluir a validação visual em navegador/WebGL neste ambiente:** o Chromium disponível não inicializou o contexto gráfico e ficou bloqueado durante a tentativa headless. Portanto, a legibilidade visual da mancha à noite/chuva e a estabilidade após três voltas ainda precisam de conferência local.

## Como testar manualmente

1. Abra `index.html?scene=play&give=oleo` para iniciar uma corrida com óleo no estoque.
2. Pressione `E`: deve aparecer o projétil em arco e, após aterrissar, uma mancha à frente.
3. Inicie outra corrida com `?scene=play&give=oleo`, segure `S` e pressione `E`: o projétil deve ser lançado para trás.
4. Observe os rivais ao se aproximarem de uma mancha armada: eles devem tentar mudar de faixa. Repita com `?auto=1` para conferir o desvio do autopilot.
5. Para testar a colisão do jogador com uma mancha independente, abra o console durante a corrida e execute `window.game.state.slicks.push({id:'teste-jogador',z:window.game.state.player.z,x:window.game.state.player.x,armT:0,ownerSafeT:0,life:5,totalLife:5,owner:'rival',hitCars:[]})`. Sem escudo, o jogador deve perder velocidade e derrapar.
6. Repita com `?scene=play&give=escudo`, ative o escudo com `E` e injete a mesma mancha: o contato deve ser absorvido sem aplicar derrapagem.
7. Observe `window.game.events` e procure `oil-throw`, `oil-land`, `oil-hit`, `slip` e `oil-reward`.
8. Repita em `weather=noite` e `weather=chuva`; confira a leitura da mancha. Faça três voltas e verifique que os objetos visuais não aumentam continuamente.

**Limitação:** os testes automatizados cobriram a lógica isolada. A validação de colisão em pista real, a reação visual dos carros, o desvio em cada traçado e a contagem de objetos após três voltas ainda exigem execução no navegador. Nenhum commit foi criado.
