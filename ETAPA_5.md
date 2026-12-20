# Etapa 5 — Campeonato, garagem, rivais e vida na praia

- **Rádio dos rivais**: 9 pilotos com apelido e personalidade (brincalhão, durão, zen, esnobe). Comentam largada, ultrapassagens, batidas, óleo, escudo, chuva e vitória.
- **Campeonato**: 3 etapas (as 3 pistas, com o clima de cada uma). Pontos 10-8-6-5-4-3-2-1. Troféu de ouro/prata/bronze e prêmio em moedas. Tela de campeão com confete.
- **Dinheiro**: moedas por posição, dificuldade e bônus. Gaste na Oficina (Motor, Pneus, Nitro, 4 níveis cada) ou em carros e cores.
- **Carros**: Brisa e Coral GT já são seus; Maré 68 (1500) e Tubarão R (2500) são bloqueados. 3 cores pagas (350 cada).
- **Histórico** contra cada rival (vitórias/derrotas) salvo no navegador.
- **Vida na praia**: banhistas, fila no quiosque, rede de vôlei, torcida na largada, surfistas, gaivotas, caranguejos, cães, golfinhos. Somem com chuva/noite.
- Novos arquivos: `extras.js`, `life.js`. Teste: abra `index.html?unlock=1` para liberar tudo sem salvar.
- Não salvo entre recargas: progresso do campeonato em andamento.

## Revisão (ajustes pedidos)
- **Itens da pista**: agora cada item é um objeto reconhecível sobre uma plataforma luminosa com feixe de luz: tanque azul com raio (nitro), escudo com estrela (escudo) e barril com gota (óleo). Faixas um pouco mais para dentro da pista.
- **Dificuldade**: rivais mais rápidos (Fácil 0,97 / Normal 1,04 / Difícil 1,11 / novo **Lendário** 1,18), aceleração maior, quase sem "freio" quando estão na frente, e cada melhoria que você compra deixa os rivais um pouco mais fortes. Prêmio em moedas sobe com a dificuldade.
- **3 carros novos** (modelos 3D completos, com preço): Onda 72 (Kombi com pranchas no teto, 1100), Caiçara 4x4 (picape com prancha e cooler na caçamba, 2000) e Raio X (supercarro, 4500). Os rivais também correm com eles.
