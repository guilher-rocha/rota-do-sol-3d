# Rota do Sol 3D

Jogo de corrida arcade 3D no navegador desenvolvido com **Three.js** e **Web Audio API**, ambientado em pistas litorâneas com clima dinâmico, modelagem procedural de carros, itens de corrida, rampas, campeonato e oficina.

> **Relatório acadêmico (Atividade 05 – Projeto Final):** consulte [RELATORIO.md](./RELATORIO.md) para a documentação técnica completa sobre a arquitetura do jogo, o processo de desenvolvimento iterativo com agentes e o comportamento da IA dos rivais.

## Principais Recursos

- **3 Pistas Litorâneas:** Orla Dourada (calçadão), Baía do Farol (falésias, túnel e farol) e Costa do Recife (vila de pescadores e dunas).
- **7 Modelos de Carro em 3D Procedural:** Brisa, Coral GT, Maré 68, Tubarão R, Onda 72, Caiçara 4x4 e Raio X, com 7 cores, sistema de LOD e exportação `.glb` na garagem.
- **Climas e Efeitos:** Sol, pôr do sol, nublado, chuva, noite, tempestade e dinâmico; chuva reduz aderência, poças espirram e a noite aciona faróis e iluminação da pista.
- **Mecânicas Arcade:** Drift que carrega o nitro, largada perfeita, caixas de itens (nitro, escudo temporário e óleo lançável à frente ou para trás) e rampas com física de salto.
- **Campeonato e Oficina:** 3 etapas com pontuação, sistema de moedas, melhorias de Motor, Pneus e Nitro, rádio de 9 rivais com personalidades e vida na praia.
- **Áudio Procedural:** 4 faixas musicais (*Brisa de Verão*, *Bossa Turbo*, *Tempestade Neon*, *Samba do Farol*) e efeitos sonoros sintetizados via Web Audio.

## Controles

- **Dirigir / Ajustar no ar:** `W A S D` ou `Setas`
- **Drift:** `Espaço`
- **Nitro:** `Shift` ou `N`
- **Usar item / Lançar óleo à frente:** `E`
- **Lançar óleo para trás:** `S + E`
- **Voltar à pista:** `R`
- **Trocar câmera:** `C`
- **Trocar música:** `T`
- **Pausar / Mudo:** `P` / `M`

## Como Executar

Não é necessário instalar dependências nem rodar build. Basta abrir [`index.html`](./index.html) em um navegador moderno com suporte a WebGL, ou iniciar um servidor estático local:

```bash
python3 -m http.server 8000
```

E acessar `http://localhost:8000`.

## Estrutura do Projeto

- [`index.html`](./index.html) — Loop principal, física, colisões, câmera e gerenciamento de cenas
- [`models3d.js`](./models3d.js) — Modelagem 3D procedural dos carros, LOD e exportação `.glb`
- [`world3d.js`](./world3d.js) — Cenário, mar, iluminação e climas
- [`track3d.js`](./track3d.js) — Traçado das pistas, itens e rampas
- [`obstacles3d.js`](./obstacles3d.js) — Arte 3D de manchas de óleo, galão e rampas
- [`art.js`](./art.js) — Texturas procedurais
- [`hud.js`](./hud.js) — HUD e telas de interface
- [`audio.js`](./audio.js) — Músicas e efeitos via Web Audio
- [`extras.js`](./extras.js) — Campeonato, oficina, moedas e rádio dos rivais
- [`life.js`](./life.js) — Elementos vivos da praia
- [`config.js`](./config.js) — Parâmetros de ajuste do jogo
- [`ETAPA_1.md`](./ETAPA_1.md) a [`ETAPA_6.md`](./ETAPA_6.md) e [`CHANGELOG.md`](./CHANGELOG.md) — Histórico detalhado das entregas
- [`evidence/`](./evidence/) — Capturas de tela e registros de verificação em navegador headless
