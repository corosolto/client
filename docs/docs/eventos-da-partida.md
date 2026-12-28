---
id: eventos-da-partida
title: Eventos da partida
sidebar_label: Eventos da partida
sidebar_position: 10
description: O que o Game avisa para quem está fora dele, e a regra para acrescentar um evento.
---

# Eventos da partida

O `Game` recebe `aoEvento` no construtor e chama essa função a cada decisão da regra. É a saída
oficial para o servidor, o HUD, o som e a telemetria. **Não troque método privado do `Game` para
descobrir o que aconteceu:** quando o método muda de nome, quem escutava fica surdo sem erro nenhum.
Foi assim que o tiro de bot online ficou mudo de 14/10 a 23/12/2026
([corosolto/backend#271](https://github.com/corosolto/backend/pull/271)).

```js
new Game({ /* … */, aoEvento: ({ tipo, ...dados }) => { /* leia, não altere */ } });
```

| `tipo` | Quando | Dados |
|---|---|---|
| `tiro` | arma de fogo disparou, antes do dano | `autor`, `arma` |
| `dano` | depois do dano e, se houve, da morte | `vitima`, `autor`, `arma`, `cabeca`, `vidaAntes`, `morreu` |
| `arma-caiu` | a arma já está no chão | `drop` |
| `arma-sumiu` | a arma já saiu do chão | `drop` |
| `granada` | a granada já está no ar | `granada` |
| `estouro` | antes do efeito e do dano | `granada` |
| `renasceu` | o corpo já está vivo no lugar novo, seja bot ou jogador | `corpo`, `penteAntes` |
| `rodada-posta` | todos já estão nos lugares da rodada | `rodada` |
| `rodada-fim` | o placar da rodada já contou, também no domínio das bandeiras | `rodada`, `vencedor` (`null` ou `draw` no empate), `origem` (`dominacao` quando um time segurou todas as bandeiras; `tempo` em todo outro fim: relógio, alvo de abates ou de capturas) |
| `captura` | uma vez por corpo dentro do anel | `corpo` |
| `objetivo` | aviso do modo de objetivo (Javaporcos) | `evento` |

Os dados trazem os objetos vivos do jogo, não cópias. Leia na hora ou copie o que precisar.

Três casos que surpreendem quem escuta:

- A rodada 1 é posta dentro de `game.start()`. Os avisos dela chegam antes de `start()` voltar.
- Ao pôr a rodada, o chão é esvaziado sem `arma-sumiu`. As armas novas são avisadas antes de
  `rodada-posta`, então quem guarda a lista do chão confere `game.drops` nesse aviso.
- O javaporco usa um corpo de bot. A entrada e a fuga dele saem em `objetivo` (`BOAR_SPAWN` e
  `BOAR_LOST`), não em `renasceu` e `dano`.

## Regras

- Quem escuta não muda a partida. Regra que o servidor precisa trocar (armadura, compra) não é evento.
- O nome do evento é contrato entre repositórios. Renomear ou tirar um exige mudar o servidor antes.
- Evento novo entra em `TIPOS` de `tools/eval/eventos-partida-check.mjs`, com o gabarito dele.

`npm run eval:eventos-partida` joga partidas semeadas e confere os avisos com duas testemunhas: a
troca de métodos que o servidor faz hoje, na mesma ordem, e o estado do jogo a cada quadro.
