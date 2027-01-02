/* RÉGUA DA QUALIDADE ADAPTATIVA — desce quando sofre, sobe quando folga, e NÃO fica vaivém.
   ═══════════════════════════════════════════════════════════════════════════════════
   O painel diz que 20% das amostras de FPS ficam abaixo de 30. O jogo tinha três qualidades
   fixas e uma detecção de máquina fraca que roda UMA vez, no boot, e só se o jogador nunca
   salvou preferência — depois disso, nada mais observa o quadro. Mapa caro, partida cheia e
   granada fumaça acontecem DEPOIS do boot.

   A parte difícil de uma escada adaptativa não é descer: é não virar pisca-pisca. Máquina que
   fica exatamente no limiar sobe, sofre, desce, folga, sobe de novo — e o jogador vê a imagem
   mudar de nitidez a cada poucos segundos, o que é PIOR que jogar um degrau abaixo o tempo
   todo. Por isso a política tem três defesas, e esta régua cobra as três:

     faixa morta   descer exige 115% do orçamento; subir exige 75% — entre as duas, nada.
     tempos assimétricos   3 s para descer, 12 s para subir.
     catraca   depois de 2 idas e voltas ao mesmo degrau, ele vira o piso da sessão.

   E cobra o VETO DO DONO: nenhum degrau pode mexer em jogabilidade (arma no chão, alcance,
   legibilidade do inimigo, HUD). Quem perde quadro não pode perder também a informação.

   USO
     node tools/eval/qualidade-adaptativa-check.mjs
     node tools/eval/qualidade-adaptativa-check.mjs --mutar=sem-histerese   # limiar único
     node tools/eval/qualidade-adaptativa-check.mjs --mutar=sem-catraca
     node tools/eval/qualidade-adaptativa-check.mjs --mutar=sem-sobrevivencia
     node tools/eval/qualidade-adaptativa-check.mjs --mutar=sem-efeitos
     node tools/eval/qualidade-adaptativa-check.mjs --mutar=topo-borrado
     node tools/eval/qualidade-adaptativa-check.mjs --mutar=ajuste-borra
     node tools/eval/qualidade-adaptativa-check.mjs --mutar=folga-frouxa
     node tools/eval/qualidade-adaptativa-check.mjs --mutar=folga-impossivel   # celular travado em 60 cobrado como PC
      node tools/eval/qualidade-adaptativa-check.mjs --mutar=hd-no-fundo
   ═══════════════════════════════════════════════════════════════════════════════════ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { codigoDaPagina } from './lib/codigo-da-pagina.mjs';
import { codigoDoJogo } from './lib/codigo-do-jogo.mjs';
import { EscadaAdaptativa, DEGRAUS, CAMPOS_PERMITIDOS, MARGEM_DESCE, MARGEM_SOBE, DESCE_APOS_S, SOBE_APOS_S, dprDoDegrau } from '../../public/js/qualidade-adaptativa.js';
import { nivelHD as nivelHDReal } from '../../public/js/hd_kit.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const MUTAR = (process.argv.slice(2).find((a) => a.startsWith('--mutar=')) || '').split('=')[1] || '';
let ok = 0, falhas = 0;
const cobra = (c, m) => { if (c) { ok++; console.log(`  ok   ${m}`); } else { falhas++; console.log(`  FALHA ${m}`); } };
if (MUTAR) console.log(`\n  [MUTANTE: ${MUTAR}] — a régua TEM que reprovar`);

// o mutante desfaz a defesa no OBJETO, sem tocar no arquivo: a política é a mesma classe
function escada(opts) {
  const e = new EscadaAdaptativa(MUTAR === 'sem-sobrevivencia'
    ? { ...opts, teto: DEGRAUS.length - 2 }
    : opts);
  if (MUTAR === 'sem-histerese') {
    const j = e._janela.bind(e);
    e._janela = function (mediaMs, seg) {
      // limiar ÚNICO nos dois sentidos e sem carência: o pisca-pisca que a faixa morta evita
      this._carencia = 0;
      const alto = mediaMs > this.orcamentoMs, baixo = mediaMs <= this.orcamentoMs;
      this._sofrendo = alto ? this._sofrendo + seg : 0;
      this._folgado = baixo ? this._folgado + seg : 0;
      if (this._sofrendo >= 1 && this.degrau < this.teto) return this._mover(+1);
      if (this._folgado >= 1 && this.degrau > this.tetoSessao) return this._mover(-1);
      return null;
    };
  }
  if (MUTAR === 'sem-catraca') { e._mover = EscadaAdaptativa.prototype._mover.bind(e); e.viagens = { get: () => 0, set: () => {} }; }
  return e;
}
const roda = (e, ms, segundos) => {
  const eventos = [];
  for (let s = 0; s < segundos; s++) {
    const dt = typeof ms === 'function' ? ms(s) : ms;
    for (let i = 0; i < Math.max(1, Math.round(1000 / dt)); i++) {
      const r = e.quadro(dt);
      if (r !== null) eventos.push({ s, degrau: r });
    }
  }
  return eventos;
};

console.log('\n· a escada desce quando o jogo sofre');

// QA1 · sofrimento sustentado desce (é o mínimo: sem isto a escada não existe)
const e1 = escada({});
const ev1 = roda(e1, 40, 20);
cobra(ev1.length > 0 && e1.degrau > 0, `QA1 · 40 ms por quadro desceu ${e1.degrau} degrau(s) em 20 s`);

/* QA2 · UM degrau por vez. Queda livre até o mínimo no primeiro engasgo é o que faz o jogador
   perder sombra e nitidez por causa de uma granada de fumaça. */
const passos = ev1.map((x) => x.degrau);
cobra(passos.every((d, i) => i === 0 || d === passos[i - 1] + 1),
  `QA2 · um degrau por vez, nunca queda livre (${passos.join('→')})`);

// QA3 · engasgo CURTO não mexe em nada: 3 quadros ruins não são 3 segundos ruins
const e3 = escada({});
roda(e3, (s) => (s < 1 ? 60 : 8), 10);
cobra(e3.degrau === 0, `QA3 · um segundo ruim seguido de folga não muda a qualidade (degrau ${e3.degrau})`);

console.log('\n· e não vira pisca-pisca');

/* QA4 · A CLÁUSULA QUE ESTA RÉGUA EXISTE PARA COBRAR. Máquina EXATAMENTE no limiar: alterna
   sofrer e folgar. Com faixa morta e catraca isso estabiliza; sem elas, muda para sempre. */
const e4 = escada({});
const ev4 = roda(e4, (s) => (Math.floor(s / 6) % 2 ? 40 : 9), 240);
const tarde = ev4.filter((x) => x.s > 120).length;
/* O total importa tanto quanto o fim: QUALQUER política acaba parando ao bater no degrau mais
   fundo. O que separa a boa da ruim é quantas vezes a tela mudou até lá — com faixa morta são
   ~6 mudanças; com limiar único, 20. Sem esta parte o mutante `sem-histerese` passava verde. */
cobra(tarde === 0 && ev4.length <= DEGRAUS.length + 2,
  `QA4 · alternando no limiar, a escada mudou ${ev4.length} vezes em 4 min (teto ${DEGRAUS.length + 2}) e parou aos ${ev4.length ? ev4[ev4.length - 1].s : 0} s`);

/* QA5 · A CATRACA, medida no padrão que a exige: sofrer 8 s e folgar 18 s dá tempo de subir
   E de descer, então a máquina faz idas e voltas de verdade. A catraca converge isso — cada
   par de voltas ao mesmo degrau o transforma em piso — em vez de deixar o vaivém eterno. */
const e5 = escada({});
const janelaAssentamento = DEGRAUS.length * 60;
const ev5 = roda(e5, (s) => ((s % 26) < 8 ? 40 : 8), janelaAssentamento + 300);
const cedo = ev5.filter((x) => x.s <= janelaAssentamento).length;
const depois = ev5.filter((x) => x.s > janelaAssentamento).length;
cobra(e5.tetoSessao > 0 && depois === 0,
  `QA5 · idas e voltas viram piso de sessão e a escada assenta (piso ${e5.tetoSessao}; ${cedo} mudanças nos ${janelaAssentamento / 60} min iniciais contra ${depois} nos 5 seguintes)`);

/* QA6 · SUBIR É MAIS LENTO QUE DESCER, e não por gosto: descer tarde custa quadros que o
   jogador sente; subir cedo custa a volta imediata. */
cobra(SOBE_APOS_S >= DESCE_APOS_S * 3 && MARGEM_SOBE < 1 && MARGEM_DESCE > 1,
  `QA6 · ${DESCE_APOS_S}s para descer contra ${SOBE_APOS_S}s para subir, com faixa morta de ${MARGEM_SOBE}–${MARGEM_DESCE}×`);

// QA7 · máquina folgada VOLTA a subir (escada que só desce é qualidade fixa com passo extra)
const e7 = escada({ degrau: 3 });
roda(e7, 6, 60);
cobra(e7.degrau < 3, `QA7 · com folga sustentada a escada sobe de volta (3 → ${e7.degrau})`);

/* QA13 · O CELULAR TRAVADO EM 60. O laço dele nunca entrega quadro abaixo de 16,7 ms, e a folga de PC (75% do orçamento)
   pede 12,5: até 25/12/2026 nenhum aparelho subia do degrau 6, e o jogo ficava em 440x205 num iPhone 14 Pro.
   Aqui o quadro custa `fixo + porPixel * dpr²` e sai no próximo múltiplo de 16,7 ms, como numa tela de verdade. */
const VSYNC = 1000 / 60;
const aparelho = (fixo, porPixel, segundos) => {
  const e = escada({ degrau: 6, cadenciaFixa: MUTAR !== 'folga-impossivel' }), subiu = []; let ruins = 0, mudou = 0;
  for (let ms = 0; ms < segundos * 1000;) {
    const d = dprDoDegrau(e.degrau, { toque: true, tela: 3 }), dt = Math.max(1, Math.ceil((fixo + porPixel * d * d) / VSYNC - 1e-6)) * VSYNC;
    if (dt > VSYNC * 1.5) ruins += dt; ms += dt; const r = e.quadro(dt); if (r !== null) { mudou++; subiu.push([Math.round(ms / 1000), r]); }
  }
  return { e, ruins: ruins / 1000, mudou, subiu };
};
const forte = aparelho(4, 3, 120), chegou = forte.subiu.find(([, d]) => d === 0)?.[0];
cobra(chegou <= 75, `QA13 · celular com folga, travado em 60, chega ao degrau 0 em ${chegou ?? 'nunca'} s (teto 75)`);
// o do meio não aguenta o topo: para no degrau mais nítido que cabe em 60 e não fica indo e voltando
const meio = aparelho(4, 6, 600), pontos = dprDoDegrau(meio.e.degrau, { toque: true, tela: 3 });
cobra(pontos > 1 && meio.mudou <= 9 && meio.ruins <= 16,
  `QA17 · celular médio para em ${pontos} pontos por pixel (degrau ${meio.e.degrau}), com ${meio.mudou} mudanças e ${meio.ruins.toFixed(0)} s ruins em 10 min`);
// o fraco só aguenta o degrau em que nasceu: tenta, volta, e para de tentar
const fraco = aparelho(2, 38, 600);
cobra(fraco.e.degrau === 6 && fraco.mudou <= 4 && fraco.ruins <= 16,
  `QA14 · celular no limite termina no degrau ${fraco.e.degrau}, com ${fraco.mudou} mudanças e ${fraco.ruins.toFixed(0)} s ruins em 10 min`);
// QA19 · perdendo um quadro em cada dez o celular fica onde está: folga frouxa o faria subir e piorar
const beira = escada({ degrau: 4, cadenciaFixa: true }); if (MUTAR === 'folga-frouxa') beira.margemSobe = MARGEM_DESCE;
for (let n = 0; n < 60 * 60; n++) beira.quadro(n % 10 ? VSYNC : VSYNC * 2);
cobra(beira.degrau === 4, `QA19 · celular travado que perde 1 quadro em 10 não troca de degrau (terminou no ${beira.degrau})`);

const fonteMain = fs.readFileSync(path.join(RAIZ, 'public/js/main.js'), 'utf8');
cobra(/if \(POINTER_COARSE && !cadencia\.aceita/.test(fonteMain) && /cadenciaFixa: POINTER_COARSE/.test(fonteMain),
  'QA15 · quem o laço trava em 60 é quem a escada mede como travado');

console.log('\n· e nenhum degrau toca em jogabilidade');

/* QA8 · o veto do dono vira lista FECHADA. Um degrau que apagasse arma do chão ou encurtasse
   alcance ganharia FPS e perderia o jogo — e ninguém veria no gráfico. */
const forasteiros = DEGRAUS.flatMap((d) => Object.keys(d).filter((k) => !CAMPOS_PERMITIDOS.includes(k)));
cobra(forasteiros.length === 0,
  `QA8 · os degraus só mexem em ${CAMPOS_PERMITIDOS.length} campos de imagem${forasteiros.length ? ` — apareceu ${forasteiros.join(', ')}` : ''}`);
cobra(DEGRAUS[0].dpr === 1 && DEGRAUS[DEGRAUS.length - 1].dpr < 1 && DEGRAUS.every((d, i) => i === 0 || d.dpr <= DEGRAUS[i - 1].dpr),
  'QA9 · a escada é monótona: nenhum degrau mais fundo desenha MAIS pixels que o anterior');
/* QA16 · O CELULAR TEM TRÊS PONTOS POR PIXEL LÓGICO. Com o topo em 1, o jogo pronto ocupava um nono da tela dele e saía borrado. */
const toque = DEGRAUS.map((_, i) => (MUTAR === 'topo-borrado' ? DEGRAUS[i].dpr : dprDoDegrau(i, { toque: true, tela: 3 })));
cobra(toque[0] >= 1.5 && toque[6] <= 0.6 && toque.every((d, i) => i === 0 || (d < toque[i - 1] && d >= toque[i - 1] * 0.7))
  && DEGRAUS.every((_, i) => dprDoDegrau(i, { toque: true, tela: 1 }) <= 1) && DEGRAUS.every((d, i) => dprDoDegrau(i, { base: 1 }) === d.dpr),
`QA16 · no toque os pontos vão de ${toque[6]} a ${toque[0]} em passos curtos, sem passar da tela do aparelho, e o PC não muda`);
/* QA18 · A PARTIDA E OS AJUSTES REPÕEM 0,75. Quem não devolver o degrau logo depois deixa o celular borrado até a próxima troca. */
const fontePagina = codigoDaPagina();
const ligado = MUTAR === 'ajuste-borra' ? fontePagina.replace('applySettingsLive();', 'if (game) game.applySettings();') : fontePagina;
if (MUTAR === 'ajuste-borra' && ligado === fontePagina) { console.error('o mutante ajuste-borra não achou o trecho'); process.exit(2); }
cobra(/setPixelRatio\(dprDoDegrau\(i, \{ toque: MOBILE_AUTO, tela: devicePixelRatio/.test(ligado) && /if \(ADAPTATIVA && \(MOBILE_AUTO \|\| escada\.degrau\)\) aplicaDegrau/.test(ligado)
  && ligado.split('game.applySettings();').length === 2 && /game\.applySettings\(\);\n\s*if \(ADAPTATIVA && MOBILE_AUTO\) aplicaDegrau\(escada\.degrau\)/.test(ligado),
'QA18 · começar a partida ou mexer num ajuste devolve ao celular a densidade do degrau');
const e9b = escada({ degrau: DEGRAUS.length - 2 });
roda(e9b, 40, 12);
cobra(DEGRAUS.at(-1).dpr <= 0.5 && e9b.degrau === DEGRAUS.length - 1,
  `QA9b · sofrimento no antigo mínimo chega ao degrau de sobrevivência em DPR ${DEGRAUS.at(-1).dpr}`);

/* QA10 · O MATO. Medido no `corrego`, que é o mapa mais caro do catálogo: a grama custa
   4.142 triângulos POR TUFO e são ~1.700 tufos — 7 de cada 8 triângulos do mapa. O degrau
   mínimo corta a distância dela e leva 8,55 M para 4,76 M (−44%), sem diferença visível na
   figura A/B: o que some está além de ~30 m, atrás de parede na maior parte do tempo. */
const matos = DEGRAUS.map((d) => d.mato);
cobra(matos.every((m) => typeof m === 'number' && m > 0 && m <= 1),
  `QA10 · todo degrau declara o alcance da vegetação (${matos.join(' → ')})`);
cobra(matos.every((m, i) => i === 0 || m <= matos[i - 1]) && matos[matos.length - 1] <= 0.5,
  'QA10b · e ele só encurta degrau abaixo, chegando a menos da metade no mínimo');

/* QA10c · partículas, cápsulas e marcas não podem continuar com o orçamento cheio quando
   a imagem já caiu para sobrevivência: são draw calls decorativos no pior momento. */
const efeitos = MUTAR === 'sem-efeitos' ? DEGRAUS.map(() => 1) : DEGRAUS.map((d) => d.efeitos);
cobra(efeitos.every((f) => typeof f === 'number' && f > 0 && f <= 1)
  && efeitos.every((f, i) => i === 0 || f <= efeitos[i - 1]) && efeitos.at(-1) <= 0.25,
`QA10c · o orçamento de efeitos só cai, chegando a ${Math.round(efeitos.at(-1) * 100)}% no fundo`);

// QA10d · o kit HD dos mapas pesa na escada: completo no topo, só cai, e some nos dois degraus do fundo
// Lê o USO: o nível que o jogo decide em cada degrau (nivelHD de hd_kit.js), e confere que ele é o campo da tabela.
let nivelHD = nivelHDReal;
if (MUTAR === 'hd-no-fundo') {
  const arquivoKit = new URL('../../public/js/hd_kit.js', import.meta.url);
  const fonte = fs.readFileSync(arquivoKit, 'utf8');
  const retornoDoDegrau = 'return DEGRAUS[degrau]?.hd ?? 0;';
  if (fonte.split(retornoDoDegrau).length !== 2) throw new Error('hd-no-fundo: retorno de nivelHD não é único');
  const escadaReal = new URL('./qualidade-adaptativa.js', arquivoKit).href;
  const mutado = fonte.replace(retornoDoDegrau, 'return HD_COMPLETO;')
    .replace("'./qualidade-adaptativa.js'", JSON.stringify(escadaReal));
  ({ nivelHD } = await import(`data:text/javascript,${encodeURIComponent(mutado)}`));
}
const hd = DEGRAUS.map((_, degrau) => nivelHD({ degrau }));
cobra(hd[0] === 3 && hd.every((n, i) => Number.isInteger(n) && (i === 0 || n <= hd[i - 1])) && hd.at(-1) === 0 && hd.at(-2) === 0
  && DEGRAUS.every((d, i) => d.hd === hd[i]),
  `QA10d · o nível do kit HD só cai com a escada (${hd.join(' ')})`);

/* QA11 · e o corte CHEGA à tela. Lê o uso, não a declaração: uma tabela bonita com um
   `atualizaCortes` que ninguém chama é a lição do BUG-02 outra vez. */
const qualidade = fs.readFileSync(path.join(RAIZ, 'public/js/mapquality.js'), 'utf8');
const game = codigoDoJogo();
const mainJs = fs.readFileSync(path.join(RAIZ, 'public/js/main.js'), 'utf8');
const gpuParticles = fs.readFileSync(path.join(RAIZ, 'public/js/gpuparticles.js'), 'utf8');
const mainComEfeitos = MUTAR === 'sem-efeitos'
  ? mainJs.replace('game?.aplicarEfeitosAdaptativos?.(d.efeitos ?? 1);', '')
  : mainJs;
const corte = (qualidade.match(/export function atualizaCortes[\s\S]*?\n\}/) || [''])[0];
cobra(/corteVegetacao\(\)/.test(corte) && /im\.userData\.corte \* f/.test(corte),
  'QA11 · o corte multiplica a distância do mapa pelo fator do degrau');
cobra(/if \(!render\) return;\s*this\._apresentarQuadro\(dt\)/.test(game)
  && /_apresentarQuadro\(dt\) \{\s*atualizaCortes\(this\.world\.root/.test(game),
  'QA11b · e roda uma vez por quadro DESENHADO, depois do portão de render');
cobra(/definirCorteVegetacao\(d\.mato/.test(mainJs),
  'QA11c · quem escreve o fator é a escada, no mesmo lugar que aplica o degrau');
cobra(/aplicarEfeitosAdaptativos\?\.\(d\.efeitos/.test(mainComEfeitos)
  && /aplicarEfeitosAdaptativos\(fator/.test(game)
  && /_limiteCasings/.test(game) && /_limiteDecals/.test(game) && /_limiteBloodDecals/.test(game)
  && /setBudget\(factor/.test(gpuParticles) && /setDrawRange\(0, this\.limit\)/.test(gpuParticles),
`QA12 · o degrau chega a partículas, cápsulas e marcas de combate`);

if (MUTAR) {
  console.log(`\n${falhas ? 'MUTANTE REPROVADO COMO DEVIA' : 'MUTAÇÃO PASSOU SEM SER VISTA'} — ${ok} ok, ${falhas} falha(s)`);
  process.exit(falhas ? 0 : 1);
}
console.log(`\n${falhas ? 'REPROVADO' : 'APROVADO'} — ${ok} ok, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
