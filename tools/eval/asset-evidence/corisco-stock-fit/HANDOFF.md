# Corisco/M4 — coronha fora do corpo, mão de apoio de volta ao guarda-mão

Base `cb706184e78e4a9db09fe14be1a17c6077360f92`. A guarda `stockFit` do Tiradentes foi portada para o
Corisco/M4 (`def.id === 'corisco'`, `weaponId === 'm4'`, arma `m4`, corpo Studio `f68261d144cc…`), com o
orçamento de 32 passadas de CCD no apoio (`tpMount.stockIk`) declarado no mesmo ponto. Módulo corrigido:
SHA-256 `fb81f43b729ecb1476c36d550e941ce9bf8f5a04937bd0cc735d7475b848dc82`. O candidato da lane
(`5a11fc33…`, 8 passadas) e a variante `experiment-ik32-scoped.patch` (`f128ccde…`) estão em
`HANDOFF-lane-vps.md`; a corrigida reproduz a variante **bit a bit nos 15 estados** da sonda.

## Sonda de estoque (`stock-clearance-probe.mjs`, Node 22, `STUDIO_PACK_ROOT`)

`supportSurfaceMm = [p95, máximo]` da palma de apoio aos triângulos do guarda-mão; `quadros` = amostras
de braço/tronco dentro da M4. Saídas em `sonda/`. Salto pelo caminho do jogador (`-setAr.mjs`: `setAr(true)`
→ `setAr(false)` no quadro 40, como `corpo-3p.js`).

| estado | controle sem coronha | candidato 8 passadas | corrigido 32 passadas |
|---|---|---|---|
| caminhada | 7,49 / 7,56 · 65 quadros | 13,90 / 14,11 · 0 | **7,49 / 7,50** · 0 |
| corrida | 7,30 / 7,31 · 76 | 9,55 / 9,80 · 0 | 7,40 / 7,41 · 0 |
| agachado | 7,21 / 7,21 · 72 | 15,06 / 15,08 · 0 | 7,48 / 7,48 · 0 |
| agachado-andando | 7,32 / 7,41 · 80 | 11,68 / 14,05 · 0 | 7,40 / 7,44 · 0 |
| salto (jogador) | 10,72 / 10,85 · 15 | 12,46 / 14,21 · 0 | 7,50 / 7,67 · 0 |
| tiro | 7,35 / 7,41 · 71 | 15,65 / 15,67 · 0 | 8,32 / 8,34 · 0 |
| lateral | 7,23 / 7,24 · 71 | 7,51 / 7,53 · 0 | 7,36 / 7,37 · 0 |
| costas | 8,00 / 8,06 · 33 | 22,51 / 22,72 · 0 | 14,04 / 15,14 · 0 |
| recarga andando (retorno) | 7,36 · 144 | 12,92 · 0 | 7,41 · 0 |
| **total de quadros com interseção** | **800** (808 no caminho do jogador) | **0** | **0** |

O pico de 353/310 mm do quadro 36 só aparece na sonda histórica, que chama `jump()` direto sem `setAr`. Punho direito
colado à pega em todos os estados (erro 0). Controles: hash do corpo mutado → idêntico ao controle (800);
Tiradentes/carbina idêntico à base (0); Corisco/carbina idêntico à lane (1083); Vlad/G3SG1 idêntico (1104).

## Prova visual (`captura-antes-depois.mjs`, mounttest.html, Chrome + SwiftShader, quadro 40 da caminhada)

Mesmo servidor, mesma pose (`walk`, t = 0,794 s), só o `glbchars.js` trocado pela rota. Corpo `f68261d1…`
e M4 `e0904b47…` conferidos pelo SHA do que a página carregou (`captura.json`). `capturas/comparativo-*.png`
são recortes 3× de perfil e 3/4: controle | antes | depois, em duas linhas.

- **com porte.glb (caminho normal do jogo):** antes e depois são **pixel-idênticos** (residual palma→alvo
  2,03 mm nos dois; controle 0,87). Com os clipes do porte, 8 passadas já convergem; as 32 não mudam a pose.
- **sem porte.glb (postura de reserva, o que a sonda CPU mede — no Node o `porte.glb` nunca carrega):**
  antes deixa a mão **23,17 mm** atrás do guarda-mão (mão aberta no espaço, visível); depois encosta
  (1,17 mm; controle 4,27). É aqui que a regressão existe e onde a correção age.

## Resíduos conhecidos (números, não tolerâncias)

- **Costas 8,06 → 15,14 mm:** em 63 dos 80 quadros o guarda-mão está fora do alcance do braço esquerdo com a
  arma empurrada pela coronha; o IK estica e para. Mais passadas não resolvem (40 → 14,00). Precisa de olho no jogo.
- Tiro 7,41 → 8,34 mm; parado/recarga 6,91 → 7,28 mm (piso convergido — o controle não convergia e caía mais perto).
- Tiradentes/carbina já rodava sem convergir na base (caminhada 37,9 mm, 207/246 quadros fora de alcance): pré-existente, não tocado.
- Custo (medição da lane, Node sintético): p95 da chamada de IK 0,05 → 0,18 ms; sem saída antecipada (resíduo > 1 mm).

## Reprodução

```sh
export STUDIO_PACK_ROOT=/var/lib/corosolto/studio-packs
node --test tools/eval/corisco-stock-fit.test.mjs            # régua: 0 interseções, caminhada ≤ 7,56 mm, mutantes
node tools/eval/asset-evidence/corisco-stock-fit/stock-clearance-probe.mjs --character=corisco --weapon=m4 --trial=native
node tools/eval/asset-evidence/corisco-stock-fit/stock-clearance-probe-setAr.mjs --character=corisco --weapon=m4 --trial=native
node tools/eval/asset-evidence/corisco-stock-fit/captura-antes-depois.mjs <antes.mjs> <controle.mjs> <pasta>
```
