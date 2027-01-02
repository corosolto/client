# Invasão do Morro — PR #1885

- PR: https://github.com/corosolto/client/pull/1885 (rascunho, base `staging`).
- Capturas: `staging` em `cb706184e78e4a9db09fe14be1a17c6077360f92` e head de mobiliário `d96fbbe5beb01e38d8ad29a533c469d96df48782`.
- Prancha `invasao-morro-1885-antes-depois.jpg`: antes à esquerda, depois à direita, em oito linhas.
- Ordem: laje/mesa, laje/sofá, bar/mesa, bar/sinuca, bar/tijolos, pátio/tijolos, pátio/areia, avenida/areia.
- Pares capturados no Chrome headless, mapview, 1200×800, FOV 55°, sem HUD; são câmeras novas, não as oito históricas de arte.
- Câmeras em coordenadas da planta (x, y, altura): origem → alvo:
  `(-13,24,14.85)→(-14.8,20.4,13.7)`; `(-8.3,25.5,14.85)→(-11.6,22.8,13.7)`;
  `(-13.2,-28.8,6.05)→(-16.4,-32.6,4.9)`; `(-20.2,-26.4,6.05)→(-23.6,-30,4.95)`;
  `(-12.6,-23,6.05)→(-16,-26.4,4.9)`; `(19.2,29.3,14.85)→(16.4,26.2,13.7)`;
  `(22,31.2,14.85)→(19.4,34.6,13.7)`; `(-11,-48,1.65)→(-7.2,-44.4,0.5)`.
- O head inclui os commits da pilha anterior; o antes é `staging`, não o head do #1884.
- Na imagem, blocos simples viram mesa com banquetas, sofá, sinuca, tijolos perfurados e sacos empilhados; não é aprovação artística.
- `node tools/eval/invasao-morro-check.mjs` passou no head de mobiliário; não mede a aparência.
- Aguardar o #1884, ainda em rascunho, e então atualizar a branch, renovar checks, verificar revisões, tirar de rascunho e mergear.
- A régua estética com mutação e a revisão independente ainda não foram feitas; as artes de referência não foram encontradas.
