# Vlad/G3SG1 — interseções e afastamento no pouso

Branch `t3/vlad-g3sg1-landing-intersections`, 02/01/2027.

## Entregue
- Na baixa, no dip do pouso e na descida do pulo, o Vlad segura a G3SG1 em porte cruzado: arma diante do peito, coronha à direita do ombro, as duas mãos nela. Andar, mirar, recarregar e atirar não mudam.
- Régua `tools/eval/porte-pouso-check.mjs` (`npm run eval:portepouso`, na suite fast): PP1 = nenhum quadro com interseção corpo×arma do impacto até a baixa assentada; PP2 = palma da mão de apoio a ≤ 20 mm do guarda-mão (teto de `chupa-support-contact.test.mjs`).
- Mutantes que a régua exige que falhem: `sem-o-par` (o antes) e `sem-apoio` (IK da mão de apoio desligado).

## Medido na pilha real (camada de porte pronta)
| cenário | antes: quadros com interseção, folga | depois |
|---|---|---|
| jogador, sintético 40+40 | 40/40, 311,1 mm | 0/40, 1,0 mm |
| pulo de 5,6 m/s | 49/49, 311,1 mm | 0/49, 1,0 mm |
| queda de 15 cm | 74/74, 311,1 mm | 0/74, 1,0 mm |
| queda de 30 cm | 71/71, 311,1 mm | 0/71, 1,0 mm |
| queda de 1 m | 62/62, 311,1 mm | 0/62, 1,0 mm |
| bot, sintético 40+40 | 40/40, 173,4 mm | 0/40, 1,0 mm |

O "antes" é o mutante `sem-o-par`, igual ao código da base. Capturas antes/depois no jogo real: branch de prova `proofs/vlad-g3sg1-landing`, ligadas no corpo do PR (fora do repositório: a LX1 não aceita evidência de PR versionada).

## Não mudou
- A sonda legada do handoff (53 quadros, 78,93 mm) dá exatamente o mesmo antes e depois: não espera `porte.pronto` e roda o clipe `idle`, pose que o jogo não usa.
- No ar e nos estados de cano à frente as interseções continuam: o braço do Vlad fica a 99,3% do alcance e a coronha da G3SG1 (41,9 cm atrás do guarda-mão) cai sobre o ombro. A régua reporta o ar (24/40 no sintético, 23/31 no pulo), não afirma.
- Só `vlad:g3sg1` tem porte cruzado. A régua é genérica (`--id`, `--arma`) e os outros pares seguem reprovando no pouso (medido: mandrake/ak, 12 quadros, folga até 53,7 mm).

## Mudança de produto
- Parado, o Vlad passa a segurar a G3SG1 cruzada diante do peito, com as duas mãos na arma.
- Em queda curta não há tempo de antecipar: a arma entra cruzada no primeiro quadro do impacto.
- `setAr` recebe `vel.y` (`corpo-3p.js`); a antecipação no ar usa a velocidade de queda.

## Dívida
- O porte cruzado já é dado por par (tabela `CRUZ`), mas a aplicação são três blocos `if (cruz …)` novos no `update` de `glbchars.js`; a próxima leva deve mover isso para a camada de porte como estado de dados, sem ramo novo no controlador.
