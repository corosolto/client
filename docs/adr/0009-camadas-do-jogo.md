# 0009. Cada módulo do jogo tem uma camada

Status: aceita (23/12/2026)

## Contexto

O servidor de partidas roda a classe `Game` inteira para decidir tiro, dano e rodada. Com ela
vêm textura, som, HUD, página e até item da loja. Regra e visual dividem o mesmo método, e por
isso mexer num efeito pode mudar a partida, e renomear um método pode calar o servidor.

O dono decidiu separar o jogo do site em repositórios diferentes. Separar antes de arrumar as
dependências só espalharia o mesmo nó por dois lugares.

## Decisão

Todo módulo de `public/js` pertence a uma camada, declarada em `tools/eval/camadas.json`:

| Camada | O que é | Pode importar |
|---|---|---|
| `content` | dados e textos | nada |
| `core` | regra da partida | `content` |
| `view` | cena, personagens, arma na mão, efeitos e som | `core`, `content` |
| `maps` | cenário | `view`, `core`, `content` |
| `hud` | o que fica por cima da partida | `core`, `content` |
| `net` | partida online | `core`, `content` |
| `online` | conta, loja, social e páginas do site | `content` |
| `app` | abertura, menus e lançamento da partida | todas |

`content` e `core` também não tocam a página (`document`, `window`, `fetch`…), e de fora só
importam o `three`, pela matemática.

Na dúvida, pergunte quem precisa do módulo quando não há tela. Se o servidor precisa, é `core`
ou `content`. Se só o jogador vê ou ouve, é `view`, `maps` ou `hud`.

`npm run eval:camadas` reprova qualquer furo novo. Os que já existiam estão em `dividas`, e essa
lista só diminui.

## Consequências

- Módulo novo precisa de uma linha em `camadas.json`.
- Quando a regra precisa de algo do visual, ela recebe de quem cria a partida ou avisa por evento.
- O tamanho de `dividas` mede quanto falta para o servidor rodar só a regra.
- Os arquivos continuam onde estão. Eles vão para pastas com o nome da camada quando a dívida
  dela acabar, porque mover antes quebraria quem lê o código pelo caminho.
