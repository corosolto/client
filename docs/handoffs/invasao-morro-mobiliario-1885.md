# Invasão do Morro — PR #1885

- PR: https://github.com/corosolto/client/pull/1885 (base `staging`).
- Base `staging` incorporada por merge: `06cf9b884086a3b1f4cc041b57b4eeb7baeed422`.
- Capturas: `staging` em `c617883bcd530c8bb9a87d23323f37174c38fa85` e móveis sobre essa base; pares na branch `proofs/invasao-moveis-1885`.
- Chrome headless, mapview, 3:2, FOV 55°, sem HUD; são câmeras novas, não as oito históricas de arte.
- Ordem: laje/mesa, laje/sofá, bar/mesa, bar/sinuca, bar/tijolos, pátio/tijolos, pátio/areia, avenida/areia.
- Câmeras em coordenadas da planta (x, y, altura): origem → alvo:
  `(-13,24,14.85)→(-14.8,20.4,13.7)`; `(-8.3,25.5,14.85)→(-11.6,22.8,13.7)`;
  `(-13.2,-28.8,6.05)→(-16.4,-32.6,4.9)`; `(-20.2,-26.4,6.05)→(-23.6,-30,4.95)`;
  `(-12.6,-23,6.05)→(-16,-26.4,4.9)`; `(19.2,29.3,14.85)→(16.4,26.2,13.7)`;
  `(22,31.2,14.85)→(19.4,34.6,13.7)`; `(-11,-48,1.65)→(-7.2,-44.4,0.5)`.
- Revisão independente apontou desencontro de tiro nos sacos e de piso nos tijolos; a sonda confirmou ambos no pátio.
- `node tools/eval/invasao-moveis-colisao-check.mjs` mede a cobertura e o apoio reais; `--mutantes` restaura cada defeito em memória.
- No ponto dos sacos o tiro atravessava a pilha; depois da mudança encontra a geometria. No ponto dos tijolos o desnível medido passou de 0,20 m a 0,01 m.
- A régua cobre pontos da área antes desenhada, não toda a extensão do colisor; discrepâncias preexistentes nas pontas continuam fora do escopo.
- Revisão do bot: `invasao-moveis-sorte-check.mjs` mede sementes por posição e faces emitidas, com mutantes; a régua de colisão recusa controles de importação e substituição quebradas.
- O despacho separa as assinaturas de móveis e peças legadas; `invasao-moveis-despacho-check.mjs` cobra argumentos, tipos e precedência com mutantes.
- No shader, `roda` é selecionada antes de `pilha`; `TEMPO` é desgaste climático, não atributo temporal. Os apontamentos correspondentes do bot foram tratados no PR.
- Tijolos: a crítica independente aprovou a mitigação da trama preta na câmera do pátio, com ressalva de furos pouco definidos; movimento e outras distâncias não foram avaliados.
- `npm run eval:invasao_moveis_visual` compara a captura com o recorte de staging da prova e reintroduz a trama anterior como mutante; a referência é o jogo anterior, não a arte aprovada.
- Antes do merge: conferir CI e revisões no head final; a arquitetura fará a integração.
