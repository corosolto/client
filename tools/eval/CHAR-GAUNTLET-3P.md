# Gauntlet de terceira pessoa

O modo `--3p` de `char-gauntlet.mjs` usa o construtor de personagem de partida, o controller de animação, os GLBs de arma e o encaixe de armadura da revisão servida. O modo padrão continua a medir o preview do seletor, conforme o [PR #1179](https://github.com/corosolto/client/pull/1179).

Na VPS, instale os pacotes do projeto e o Chromium do Playwright para a varredura. A prova visual usa o Chrome, FFmpeg e WebGL AMD/RADV. O navegador serializa com `with-browser-lock.sh`. Shards podem ser despachados independentemente em hosts diferentes, ou enfileirados no mesmo host. Use `PORTA` para resolver colisões ao servir localmente.

## Varredura e prova

```bash
BASE=https://staging.corosolto.com.br tools/eval/with-browser-lock.sh \
  node tools/eval/char-gauntlet.mjs --3p --sem-servidor --stage=sweep --label=190-sweep \
  --avatar-inventory=/caminho/avatar-inventory.json --audit-by-character=/caminho/audit-by-character.json

sg render -c 'BASE=https://staging.corosolto.com.br tools/eval/with-browser-lock.sh \
  node tools/eval/char-gauntlet.mjs --3p --sem-servidor --stage=pilot --label=190-pilot \
  --ids=lobisomem,canarinho --weapons=pistol,revolver38,deagle,knife,ak'
```

Para uma candidata publicada, passe sua URL em `BASE` e fixe o SHA esperado em `--expect-sha`. Para um checkout no mesmo VPS, omita `BASE` e `--sem-servidor` e use o runtime local comitado. `CHROME_BIN` permite informar outro executável. `--allow-software` gera material de depuração com o renderer explícito na matriz. A prova visual no VPS exige AMD/RADV.

Cada JSON de entrada aceita um array de strings ou de objetos com `id`, `characterId` ou `character_id`. Também aceita um objeto indexado pelo ID. Um desses formatos pode estar dentro de `ids`, `avatars`, `characters`, `byCharacter` ou `results`. A comparação usa os IDs exatos. O inventário define o universo e a auditoria precisa cobri-lo integralmente. A matriz lista divergências com o roster servido, declarações de GLB ausentes e falhas observadas de carregamento. Sem os dois JSONs, a contagem vale como cobertura provisória do build.

Use `--probe-renderer` para ler o WebGL AMD/RADV durante a varredura no VPS. A prova de varredura continua sendo a medição do rig, com ou sem esse probe. A varredura guarda sinais objetivos para cada combinação de personagem, arma, estado e kit. A amostra profunda combina relatos, controles, casos com alertas, extremos de distância/caixa e representantes de rig. Use `--stage=visual --triage=/caminho/matrix.json` com outro label após a primeira passada. `--ids` permite selecionar controles ou reexecutar um caso corrigido. O ranking ordena erros de execução, falhas de contrato e alertas de revisão. O campo `inclusion` guarda o motivo da seleção. Compare a mesma seleção e os mesmos parâmetros antes e depois do fix.

A matriz fica em `artifacts/gauntlet/<label>/<sha>/shard-<i>-of-<n>/matrix.json`. Cada célula lista medidas no tempo, vistas de frente, três quartos, lado, costas e detalhe da mão, além de WebM para locomoção. As vistas mostram a pose ao final da janela de amostragem. O clipe começa na transição do idle para a pose, em cena controlada. `--resume` reaproveita um checkpoint de mesmo SHA, código do harness, plano e renderer. Erros e evidência ausente são recapturados. O último personagem em andamento pode ser recapturado integralmente após interrupção.

Divida com `--shard=1/2` e `--shard=2/2`. Una os relatórios após ambas as execuções com:

```bash
node tools/eval/char-gauntlet.mjs --3p --label=190-sweep \
  --merge=/caminho/shard-1-of-2/matrix.json,/caminho/shard-2-of-2/matrix.json
```

O índice agregado referencia as matrizes originais. A seleção visual pode receber o índice agregado ou as matrizes de varredura separadas em `--triage`. A cobertura oficial exige os arquivos canônicos concordantes entre si e com o build, a grade padrão inteira e todas as células medidas. Casos com falhas objetivas ainda contam como medidos. Células com erro, fora da amostra ou atribuídas a outro shard ficam explícitas. Código de saída `0` indica execução sem falhas objetivas, `1` indica erro de execução e `2` indica divergência de inventário ou falha objetiva.

## Interpretação

Distâncias são no espaço de mundo. A mão direita usa a âncora de palma do mount quando disponível. A esquerda usa a âncora do solver quando disponível. Distância ao socket de apoio é nula para armas de uma mão. Ângulos são em radianos, com produto escalar em `barrelDotForward` e `headTorsoDot`. As caixas de arma e kit fornecem triagem de sobreposição. A confirmação de interpenetração entre superfícies requer revisão visual. Confira orelhas, cabeça, torso, antebraço e dedos nas vistas e no clipe. A ausência de alerta automático deixa a aprovação estética em aberto.

`--mutant=frozen` congela a atualização do controller em movimento. `--mutant=drop-kit` retira o capacete antes da última medida. Para testar, repita a célula `--stage=sweep --ids=lobisomem --weapons=pistol --states=walk --kits=on` com labels separados. Compare `failures` na matriz. Na candidata que implementa a postura corrigida, `--actor=match --mutant=old-stance` desliga o overlay via `postura3p=0` para repetir o defeito da mão em partida. O gate global continua usando as réguas existentes.

A cena controlada isola o rig e seu equipamento. A QA em partida usa o mapa Piscina Treta, o mock de Passe, o teleporte para o deck e a câmera 3P. Para confirmar um relato nessa camada, repita a célula correspondente com a fixture da Doutora e verifique ID, arma, mapa, vida, SHA e renderer. Para a variante de jogador remoto, passe `--actor=remote`: o mesmo rig recebe movimento e agachamento por `Netcode.updateRemoteBot` com buffer sintético e relógio controlado. A matriz registra posição e pose separadamente. Transporte WebSocket, colisão do jogador e compra no menu ficam fora da medição desta CLI.

## Sentinelas e identidade do asset

O piloto verifica se a mão livre cruza o quadril no Lobisomem e no Mandrake com `pistol` em idle sem kit. O eixo da esquerda vem dos dois ossos do quadril. A matriz também registra a distância da mão ao quadril e ao torso e a altura em relação ao grip para revisão da altura do porte. No Lobisomem, a régua do capacete usa raios no eixo vertical da peça para medir a altura dos vértices da cabeça sobre o casco. O colete usa KIT1/KIT2 da régua `tp3-kit-run1h-check.mjs`, que mede a profundidade relativa aos vértices do tronco e a posição do topo em relação à linha dos ombros. A fração de vértices deformados fora da profundidade local do colete serve para triagem. A imagem continua necessária para localizar quais superfícies se sobrepõem. A locomoção com faca e os relatos das outras pistolas exigem sua própria evidência.

`--actor=match --stage=pilot --ids=lobisomem --weapons=pistol,g3sg1` aplica a fixture da Doutora diretamente na partida hospedada, em idle. A fixture remove fumaça e cegueira por flash durante a coleta. As capturas usam a câmera de jogo e revalidam o personagem, a arma, o kit, a vida, o mapa, o SHA e o renderer. A cena de rig testa também as transições e escolhe a frente pelos ossos do template. O detalhe da mão escolhe um ângulo por raios até a arma e registra quando o corpo tapa os dois pontos amostrados.

O campo `asset` de um personagem do Studio registra versão, URL do manifesto e SHA-256 de manifesto e modelo já verificados pelo carregador real do runtime. Um erro de carga guarda o código original em `assetError`. Para conferir identidades de packs, use `--stage=sweep --ids=tiradentes,corisco --weapons=ak --states=idle --kits=off`.
