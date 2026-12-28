/* ============================================================================
   graffiti-census.mjs — QUANTA PAREDE O JOGADOR VÊ PELADA, MEDIDO NO NAVEGADOR.
   ----------------------------------------------------------------------------
   POR QUE ESTA RÉGUA EXISTE E POR QUE A `decal-probe` NÃO BASTAVA

   A `decal-probe` roda em node e diz "quebrada: 334 decalques". O dono andou
   pelo mapa e disse "tem 10-15% de arte urbana". As duas coisas são verdade ao
   mesmo tempo, e a diferença é o instrumento:

     · em node NENHUM GLB carrega. Os barracos da Quebrada, as empenas da Brasília
       e as fachadas do Ferro Velho não existem, então `medirParede` mede contra a
       caixa procedural e TODA peça é aceita;
     · no navegador o GLB desenha a parede alguns centímetros fora do plano
       declarado, com micro-recuos. `medirParede` devolve null e a peça MORRE
       calada — `return null` dentro de `decal()`, sem aviso, sem contagem.

   Ou seja: a régua antiga conta o que foi PEDIDO, não o que foi PINTADO. Esta
   conta o que foi pintado, e mede contra o que o dono realmente cobrou: não
   "quantas peças", e sim QUANTO DA PAREDE QUE APARECE ANDANDO tem arte.

   ── O CRITÉRIO ─────────────────────────────────────────────────────────────
   1. PONTO DE VISTA = waypoint do mapa. É por onde bot e jogador andam de fato;
      medir a partir da bounding box premiaria parede de fundo que ninguém vê.
   2. De cada waypoint, 16 raios em 3 alturas até 7 m; o primeiro acerto em
      malha VISÍVEL, OPACA e QUASE VERTICAL é uma "placa" de parede.
   3. Placas são deduplicadas por célula de 1,5 m + direção da normal: a mesma
      empena vista de 4 waypoints conta UMA vez.
   4. Uma placa está PINTADA se existe quad de arte (`decal:*` / `mural:*`) com
      normal alinhada (dot > 0,6), com o ponto da placa dentro do retângulo do
      quad (folga de 0,35 m) e a menos de 0,6 m do plano dele.

   COBERTURA = pintadas / total. É esse número que o dono pediu em 90-95% na
   Quebrada e no Piscina, 60% na Brasília.

   O relatório também cospe as PIORES CÉLULAS de 8 m (as regiões peladas, com
   coordenada) — porque "cobertura 41%" não diz onde pintar, e a lista diz.

   Uso:
     node tools/eval/serve.mjs 4510 &          # e BASE=http://127.0.0.1:4510 em cada comando
     node tools/eval/graffiti-census.mjs        # os 11 mapas abertos (MA1, 27/09)
     node tools/eval/graffiti-census.mjs quebrada
     JSON=1 node ...                            # despeja o JSON cru
     --mutante=sem-layout-piscina | --mutante=peca-no-ar | --mutante=demais
   ============================================================================ */
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { avaliarMapa, coberturaPasse, gravarOut } from './graffiti-census-accept.mjs';
import { censoEgo } from './ego-graffiti-census.mjs';
import { exigeAcervo } from './lib/acervo-de-grafite.mjs';
const BASE = process.env.BASE;
if (!BASE) { console.error('BASE ausente: aponte para o SEU servidor (ex.: node tools/eval/serve.mjs 4510 & BASE=http://127.0.0.1:4510 npm run eval:grafite). Sem padrão de propósito: localhost:8123 costuma ser o servidor de outra sessão, com outra árvore.'); process.exit(2); }
const ARGS = process.argv.slice(2);
const ONLY = ARGS.find((arg) => !arg.startsWith('--'));
const OUT = ARGS.find((arg) => arg.startsWith('--out='))?.slice(6) || '';
const MUTANTE = ARGS.find((arg) => arg.startsWith('--mutante='))?.slice(10) || '';
// Fornecida mas inválida aborta ANTES de qualquer import/launch: Ego mal configurado
// não pode cair silenciosamente no Playwright (R1 achado 2). NaN é falsy — testar o RAW.
const EGO_SPACE_RAW = process.env.EGO_TASK_SPACE;
const EGO_SPACE = EGO_SPACE_RAW === undefined || EGO_SPACE_RAW === '' ? 0 : Number(EGO_SPACE_RAW);
if (EGO_SPACE_RAW !== undefined && EGO_SPACE_RAW !== ''
    && (!Number.isSafeInteger(EGO_SPACE) || EGO_SPACE <= 0)) {
  console.error(`EGO_TASK_SPACE inválido (${EGO_SPACE_RAW}): inteiro positivo, ou ausente para o caminho CI`);
  process.exit(2);
}
const EGO_PAGE = process.env.EGO_PAGE || 'p2';
const MUTANTES = new Set(['', 'sem-layout-piscina', 'peca-no-ar', 'demais']);
if (!MUTANTES.has(MUTANTE)) { console.error(`mutante desconhecido: ${MUTANTE}`); process.exit(2); }
if (EGO_SPACE && process.env.JSON === '1' && !OUT) { console.error('no caminho Ego use --out=ARQUIVO privado: JSON=1 sobrescreveria o tracked tools/eval/graffiti_census.json'); process.exit(2); }
const MAPS = ['praca_poderes', 'piscina_treta', 'loja_h', 'ferro_velho', 'quebrada',
  'amazonia', 'escadao', 'corrego', 'lajes', 'posto_treta', 'velho_oeste'];
// Filtro desconhecido reprova ANTES de iniciar backend: sem isto o comando encerrava 0
// sem avaliar nenhum mapa (R1 achado 4 — falso GREEN vazio).
if (ONLY && !MAPS.includes(ONLY)) {
  console.error(`mapa desconhecido: ${ONLY} (válidos: ${MAPS.join(', ')})`);
  process.exit(2);
}
/* As metas do dono (07/08), em cobertura de placa de parede. Quebrada e Piscina são
   "os mapas mais degradados" e vão a 90%; Brasília é cidade oficial e vai a 60%;
   Loja H e Ferro Velho são pátio murado — a meta vale pro muro, que é quase tudo
   que eles têm de parede. */
/* Loja H e Ferro Velho baixaram de 85 em 07/08 por DECISÃO DE ARTE, não por dívida:
   a Loja H só é pichada por fora (a zona limpa está declarada no mapa e a régua a
   respeita) e no Ferro Velho lataria e mato não recebem tinta — e essas superfícies
   CONTINUAM contando como placa de parede aqui, porque elas são parede que o jogador
   vê. Cobrar 85 delas seria a régua brigando com o pedido do dono. */
// Pisos medidos nas três faixas; aumente-os quando a cobertura melhorar.
// loja_h 43→49 em 13/08: medido 49,4% (1,6 m 62,7 · 3,2 m 28 · 5,0 m 54,4) depois da
// fachada greco-romana virar pintável, já com o filtro de âncora baixa do #260 (que
// tirou da conta a tinta em caixa procedural — o 1,6 m era 87,8% antes dele).
/* 13/10/2026 (PR #816): pisos remedidos depois do SUPORTE ESTRITO (graffiti_surface.js).
   As metas antigas foram medidas com arte que não tinha parede atrás: quad plano em
   coluna cilíndrica (Praça), tag em mato e capim (Ferro), borda fora da parede. Com a
   arte da MAIN e o suporte estrito, este censo mede Praça 1,5 · Piscina 29 · Loja H 17,9 ·
   Ferro 3,5 · Quebrada 15,9 · Escadão 6. O reasse novo mede Praça 0,6 · Piscina 69,3 ·
   Loja H 30,2 · Ferro 14,5 · Quebrada 44,1 · Escadão 11 · Posto 14,4 · Córrego 29,2 ·
   Lajes 3,3. O piso é o medido, sem folga; Córrego e Lajes SOBEM. A Praça fica em 0
   porque a altura do olho lá é pilotis redondo: subir esse número pede parede nova,
   não tinta. Peças na régua: tools/eval/graffiti_census.json deste commit.
   18/10/2026: depois do crescimento das geometrias da alpha.108 e do reasse editorial,
   os menores valores em duas passadas são Piscina 68,9 · Loja H 29,9 · Quebrada 43,8 ·
   Posto 13,9. Esses décimos viram o piso exato: perder mais uma placa cai outro décimo e
   continua reprovando. */
/* 30/10: Piscina cai a 59,2% ao retirar arte da faixa azul; cobertura e anti-flicker
   são invariantes incompatíveis nas mesmas placas. Este é o novo piso medido. */
const META = { praca_poderes: 0, piscina_treta: 59.2, loja_h: 29.9, ferro_velho: 14, quebrada: 43.8,
  escadao: 11, corrego: 29, posto_treta: 13.9, amazonia: 0, lajes: 3, velho_oeste: 0 };

/* TETO DE DENSIDADE (peças por placa de parede) — MA1, 27/09, medido ×1,35:
   praca 0,35→0,5 · piscina 0,63→0,85 · loja_h 0,51→0,7 · ferro 0,36→0,5 ·
   quebrada 0,59→0,8 · escadao 0,22→0,3 · corrego 0,16→0,25 · posto 0,18→0,25.
   Hoje morde regressão (levar peça nova sem tirar velha); reduzir de verdade é o
   regen do MA2 com a triagem que este censo cospe. */
const TETO = { praca_poderes: 0.5, piscina_treta: 0.85, loja_h: 0.7, ferro_velho: 0.5, quebrada: 0.8,
  escadao: 0.3, corrego: 0.25, posto_treta: 0.25, amazonia: 0.5, lajes: 0.5, velho_oeste: 0.5 };

/* ÓRFÃS TOLERADAS (medido em 27/09, censo v2): a reclamação do dono virou número —
   45 peças com NADA atrás (no ar ou em chão) em 7 mapas. Tolerância = dívida
   declarada no mesmo espírito do GRAF1 do KNOWN-RED ("272 com vão atrás" na régua
   vizinha): o gate morde ACIMA disso, o MA2 quita zerando cada mapa (quando zerar,
   apague a linha). Açoites com coordenada estão no graffiti_census.json → orfas.
   .amostra e no ../studio/studies/maps/GRAFITE-CENSO-11.md. */
// 13/10/2026: zero órfãs nos 11 mapas depois do suporte estrito; qualquer órfã reprova.
const ORFAS_TOLERADO = {};

// CHROME_BIN dirige o Chromium empacotado do Playwright (SwiftShader) — é o padrão
// do CI/headless documentado em docs/docs/instrumentacao-ai.md e o mesmo caminho que
// o select-inflate já usa. Sem a variável cai no canal 'chrome' do Chrome estável
// local, que é como o dono roda na bancada.
const CHROME_BIN = process.env.CHROME_BIN;
await exigeAcervo(BASE);

let browser = null;
if (!EGO_SPACE) {
  // Playwright só no ramo CI: Ego com Space válido não pode abortar por falta do
  // pacote global (R1 achado 5).
  const gRoot = execSync('npm root -g').toString().trim();
  const _pw = await import(pathToFileURL(`${gRoot}/playwright/index.js`).href);
  const chromium = _pw.chromium || _pw.default?.chromium;
  browser = await chromium.launch({
    ...(CHROME_BIN ? { executablePath: CHROME_BIN } : { channel: 'chrome' }),
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
  });
}

/* Roda DENTRO da página: precisa do THREE da própria página e da cena montada. */
const CENSO = async () => {
  const THREE = await import('./vendor/three.module.js');
  const { normalMundo } = await import('./js/graffiti_pass.js');
  /* ZONA LIMPA: parede que o mapa declara como "sem tinta de propósito". Sem ler isto,
     a régua cobraria a loja inteira da Loja H — 74% das placas dela — de uma decisão
     de direção de arte do dono. A declaração mora no mapa e viaja no layout assado;
     aqui só se lê, pra não existirem duas listas discordando. */
  const { GRAFITE } = await import('./js/graffiti_layout.js');
  const LIMPO = ((GRAFITE || {})[window.__mapId] || {}).limpo || [];
  const _limpo = (x, z) => LIMPO.some((b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1);
  const scene = window.__scene, W = window.__gworld;
  // A deduplicação vertical separa as três faixas por célula.
  const ALTURAS = [1.6, 3.2, 5.0], ALCANCE = 7, RAIOS = 16, CEL = 1.5, FOLGA = 0.35, PERTO = 0.6;

  /* --- 1. quads de arte ------------------------------------------------------
     Dois caminhos, porque há dois jeitos de arte existir no mapa:
     · MALHA POR PEÇA — as vagas escolhidas a dedo (porta de aço, muro do baile) e
       os murais de homenagem. Têm `geometry.parameters`, que é onde mora o tamanho;
     · MALHA JUNTA POR ARQUIVO — a passada procedural junta todas as peças do mesmo
       PNG numa geometria só pra não gastar 2.600 draw calls (graffiti_pass._juntar).
       Depois da junção não existe `parameters`, então o retângulo de cada peça vem
       de `root.userData.graffitiPecas`, que a passada escreve justamente pra régua
       continuar enxergando peça a peça. Sem isso a cobertura mediria 0 e a régua
       diria que a passada não fez nada. */
  const arte = [];
  const doPass = [];
  scene.traverse((o) => { if (o.userData && o.userData.graffitiPecas) doPass.push(...o.userData.graffitiPecas); });
  for (const p of doPass) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.ry, 0));
    arte.push({
      p: new THREE.Vector3(p.x, p.y, p.z),
      nor: new THREE.Vector3(0, 0, 1).applyQuaternion(q),
      eu: new THREE.Vector3(1, 0, 0).applyQuaternion(q),
      ev: new THREE.Vector3(0, 1, 0).applyQuaternion(q),
      hw: p.w / 2, hh: p.h / 2, file: 'decal:' + (p.f || 'peça'), w: p.w, h: p.h,
    });
  }
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const n = String(o.name);
    if (!n.startsWith('decal:') && !n.startsWith('mural:')) return;
    if (!(o.geometry.parameters && o.geometry.parameters.width)) return;   // malha junta: já entrou acima
    /* Arquivo com UMA peça só: `_juntar` reaproveita a PlaneGeometry já transladada
       para o mundo, então ela tem `parameters` mas a malha fica na origem. Ela já
       entrou acima por `graffitiPecas`; contar de novo aqui virava órfã "@0,0,0". */
    if (o.userData && o.userData.pecas) return;
    o.updateMatrixWorld(true);
    const p = o.getWorldPosition(new THREE.Vector3());
    const q = o.getWorldQuaternion(new THREE.Quaternion());
    const nor = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    const eu = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const ev = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const g = o.geometry.parameters || {};
    const sc = new THREE.Vector3(); o.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc);
    arte.push({
      p, nor, eu, ev, hw: (g.width || 0) * sc.x / 2, hh: (g.height || 0) * sc.y / 2,
      file: n, w: (g.width || 0) * sc.x, h: (g.height || 0) * sc.y,
    });
  });

  // --- 2. alvos pintáveis (o que serve de parede) -----------------------------
  const alvos = [];
  scene.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.material || !o.geometry) return;
    const n = String(o.name);
    if (n.startsWith('decal:') || n.startsWith('mural:')) return;
    const teste = (m) => m && m.visible !== false && !(m.transparent && (m.opacity === undefined || m.opacity < 0.9));
    const ok = Array.isArray(o.material) ? o.material.some(teste) : teste(o.material);
    if (!ok) return;
    let vis = true;
    o.traverseAncestors((a) => { if (!a.visible) vis = false; });
    if (vis) alvos.push(o);
  });

  // --- 3. placas de parede vistas dos waypoints -------------------------------
  const nodes = (W.waypoints && W.waypoints.nodes) || [];
  const rc = new THREE.Raycaster(); rc.far = ALCANCE;
  const placas = new Map();
  const o3 = new THREE.Vector3(), d3 = new THREE.Vector3();
  for (const nd of nodes) {
    const ox = nd.x !== undefined ? nd.x : nd[0], oz = nd.z !== undefined ? nd.z : nd[2];
    const baseY = nd.y !== undefined ? nd.y : 0;
    for (const alt of ALTURAS) {
      const oy = baseY + alt;
      for (let a = 0; a < RAIOS; a++) {
        const ang = (a / RAIOS) * Math.PI * 2;
        rc.set(o3.set(ox, oy, oz), d3.set(Math.sin(ang), 0, Math.cos(ang)).normalize());
        const hits = rc.intersectObjects(alvos, false);
        let h = null;
        for (const x of hits) if (x.distance > 0.25) { h = x; break; }
        if (!h || !h.face) continue;
        // MESMA função da passada (`normalMundo`), de propósito: régua e passada não
        // podem discordar por causa do instrumento. Em InstancedMesh a normal só sai
        // certa somando a matriz da instância.
        const nw = normalMundo(h);
        if (Math.abs(nw.y) > 0.45) continue;                    // chão/teto não é parede
        if (_limpo(h.point.x, h.point.z)) continue;              // declarada limpa: não é dívida
        /* FACE DE TRÁS NÃO É PAREDE PRA ESTA RÉGUA. Medido na Quebrada: das 114 placas
           que continuavam "peladas" com a cobertura em 85%, ~92 eram a face INTERNA do
           muro externo (x ≈ -26, normal apontando pra fora do mapa) — o raio entrava por
           um vão da pele de fora e acertava a casca por dentro. A captura do mesmo trecho
           mostra o muro pintado de "ZICA" de ponta a ponta. Com material FrontSide (o
           padrão), essa face é descartada pelo culling: o jogador NUNCA a vê, e cobrar
           tinta nela é a régua inventando dívida. DoubleSide continua contando, porque aí
           a face é mesmo desenhada. */
        const mat = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
        const doisLados = mat && mat.side === THREE.DoubleSide;
        if (!doisLados && nw.dot(d3) > 0) continue;
        if (nw.dot(d3) > 0) nw.negate();                        // normal virada pro observador
        const kx = Math.round(h.point.x / CEL), ky = Math.round(h.point.y / CEL), kz = Math.round(h.point.z / CEL);
        const kd = Math.round(Math.atan2(nw.x, nw.z) / (Math.PI / 4));
        const k = `${kx}|${ky}|${kz}|${kd}`;
        // `quem` é o nome da malha da placa: sem ele, "163 placas peladas" não diz se
        // falta tinta ou se aquilo nem é parede (poste, toldo, placa de rua)
        if (!placas.has(k)) {
          placas.set(k, {
            x: h.point.x, y: h.point.y, z: h.point.z, nx: nw.x, ny: nw.y, nz: nw.z,
            banda: alt,
            quem: String(h.object.name || h.object.type) + (h.object.isInstancedMesh ? '[inst]' : ''),
          });
        }
      }
    }
  }

  // --- 4. placa pintada? ------------------------------------------------------
  const v = new THREE.Vector3();
  let pintadas = 0;
  const celulas = new Map();                                   // 8 m: onde está pelada
  const quemPelado = new Map();                                // qual malha fica sem tinta
  const nuas = [];                                             // as primeiras, com coordenada pra ir olhar
  const porBanda = new Map();                                  // cobertura por faixa de altura
  for (const pl of placas.values()) {
    let ok = false;
    for (const A of arte) {
      if (A.nor.x * pl.nx + A.nor.y * pl.ny + A.nor.z * pl.nz < 0.6
        && -(A.nor.x * pl.nx + A.nor.y * pl.ny + A.nor.z * pl.nz) < 0.6) continue;
      v.set(pl.x - A.p.x, pl.y - A.p.y, pl.z - A.p.z);
      if (Math.abs(v.dot(A.nor)) > PERTO) continue;
      if (Math.abs(v.dot(A.eu)) > A.hw + FOLGA) continue;
      if (Math.abs(v.dot(A.ev)) > A.hh + FOLGA) continue;
      ok = true; break;
    }
    if (ok) pintadas++;
    else {
      quemPelado.set(pl.quem, (quemPelado.get(pl.quem) || 0) + 1);
      nuas.push({
        x: +pl.x.toFixed(1), y: +pl.y.toFixed(1), z: +pl.z.toFixed(1),
        ry: +Math.atan2(pl.nx, pl.nz).toFixed(2), quem: pl.quem,
      });
    }
    const ck = `${Math.round(pl.x / 8) * 8},${Math.round(pl.z / 8) * 8}`;
    const c = celulas.get(ck) || { t: 0, p: 0 };
    c.t++; if (ok) c.p++;
    celulas.set(ck, c);
    const b = porBanda.get(pl.banda) || { t: 0, p: 0 };
    b.t++; if (ok) b.p++;
    porBanda.set(pl.banda, b);
  }

  // --- 4b. peça órfã e densidade (MA1: "no ar, em grama, demais") -------------
  /* Cada quad de arte precisa de PAREDE ATRÁS. 5 raios (centro + 4 cantos a 70%)
     saem de 0,4 m à frente do quad na direção da normal invertida, alcance 1 m:
     sem acerto em nada opaco = NO AR (layout velho sobre geometria que mudou);
     maioria acertando quase-horizontal-deitada (|ny|>0,45) = EM CHÃO/GRAMA;
     parte sem acerto = BEIRANDO (meia peça pendurada — só report, é ajuste fino).
     O filtro `graffitiPecas` no hit tira a própria malha junta de decalque da
     conta, senão toda peça "ancoraria" nela mesma. */
  const rcO = new THREE.Raycaster(); rcO.far = 1.0;
  const orfas = { ar: 0, chao: 0, beirando: 0, amostra: [] };
  const reg = (A, tipo) => orfas.amostra.push({ tipo, file: String(A.file).slice(0, 40),
    x: +A.p.x.toFixed(1), y: +A.p.y.toFixed(1), z: +A.p.z.toFixed(1) });
  for (const A of arte) {
    if (A.file.startsWith('mural:')) continue;   // mural é vagas escolhidas a dedo, com moldura própria
    const origem = A.p.clone().addScaledVector(A.nor, 0.4);
    let sem = 0, noChao = 0;
    for (const [du, dv] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const o = origem.clone().addScaledVector(A.eu, du * A.hw * 0.7).addScaledVector(A.ev, dv * A.hh * 0.7);
      rcO.set(o, A.nor.clone().negate());
      const hits = rcO.intersectObjects(alvos, false)
        .filter((x) => x.distance > 0.05 && !(x.object.userData && x.object.userData.graffitiPecas));
      if (!hits.length) { sem++; continue; }
      if (Math.abs(normalMundo(hits[0]).y) > 0.45) noChao++;
    }
    if (sem === 5) { orfas.ar++; if (orfas.amostra.length < 12) reg(A, 'ar'); }
    else if (noChao >= 3) { orfas.chao++; if (orfas.amostra.length < 12) reg(A, 'chao'); }
    else if (sem >= 3) { orfas.beirando++; }
  }
  /* Densidade = peças por placa de parede. Cobertura diz se falta tinta; densidade
     diz se tem DEMASIADA — a outra metade da reclamação do dono. Peça conta na
     banda da sua altura central (mais próxima das faixas do censo). */
  const pecasPorBanda = new Map();
  for (const A of arte) {
    const banda = ALTURAS.slice().sort((a, b) => Math.abs(A.p.y - a) - Math.abs(A.p.y - b))[0];
    pecasPorBanda.set(banda, (pecasPorBanda.get(banda) || 0) + 1);
  }

  const peladas = [...celulas.entries()]
    .filter(([, c]) => c.t >= 3 && c.p / c.t < 0.6)
    .sort((a, b) => (a[1].p / a[1].t) - (b[1].p / b[1].t))
    .slice(0, 14)
    .map(([k, c]) => ({ xz: k, t: c.t, p: c.p, pct: Math.round(100 * c.p / c.t) }));

  const arqs = new Map();
  for (const A of arte) arqs.set(A.file, (arqs.get(A.file) || 0) + 1);
  const alturas = arte.map((A) => A.h).sort((x, y) => x - y);

  return {
    pecas: arte.length,
    arquivos: arqs.size,
    murais: arte.filter((A) => A.file.startsWith('mural:')).length,
    hMin: alturas[0] || 0, hMax: alturas[alturas.length - 1] || 0,
    hMed: alturas[Math.floor(alturas.length / 2)] || 0,
    placas: placas.size, pintadas,
    bandas: [...porBanda.entries()]
      .map(([alt, c]) => ({ alt, t: c.t, p: c.p, pct: c.t ? Math.round(1000 * c.p / c.t) / 10 : 0 }))
      .sort((a, b) => a.alt - b.alt),
    pelados: [...quemPelado.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8),
    amostraPelada: nuas.slice(0, 12),
    cobertura: placas.size ? Math.round(1000 * pintadas / placas.size) / 10 : 0,
    peladas,
    usados: [...arqs.keys()].sort(),
    contagemPorArquivo: Object.fromEntries([...arqs.entries()].sort((a, b) => a[0].localeCompare(b[0]))),
    orfas,
    densidade: {
      total: placas.size ? Math.round(100 * arte.length / placas.size) / 100 : 0,
      porBanda: [...porBanda.entries()].map(([alt, c]) => ({
        alt, pecas: pecasPorBanda.get(alt) || 0, placas: c.t, dens: c.t ? Math.round(100 * (pecasPorBanda.get(alt) || 0) / c.t) / 100 : 0,
      })).sort((a, b) => a.alt - b.alt),
    },
    waypoints: nodes.length,
  };
};


/* Mutação do layout assado, compartilhada pelos caminhos Playwright (page.route) e
   Ego (CDP Fetch): uma definição só para os dois não divergirem. */
const mutarLayout = (id, mutante, layout) => {
  if (mutante === 'sem-layout-piscina') {
    layout.piscina_treta = { ...layout.piscina_treta, pecas: [], murais: [] };
    return true;
  }
  if (mutante === 'peca-no-ar' && id === 'ferro_velho' && layout.ferro_velho?.pecas?.length) {
    layout.ferro_velho.pecas[0][2] += 2.5;
    return true;
  }
  if (mutante === 'demais' && id === 'ferro_velho' && layout.ferro_velho?.pecas?.length) {
    layout.ferro_velho.pecas = [...layout.ferro_velho.pecas, ...layout.ferro_velho.pecas.map((p) => [...p])];
    return true;
  }
  return false;
};

const out = {};
// A régua era só relatório: imprimia BAIXO e saía 0, então mesmo dentro de um portão
// ela nunca reprovava. Aqui ela vira PORTÃO — junta os mapas abaixo da meta e sai != 0
// no fim, com a lista nomeada. (issue #83: sem código de saída, o job de navegador não morde.)
const reprovados = [];
for (const id of MAPS) {
  if (ONLY && id !== ONLY) continue;
  let r;
  if (EGO_SPACE) {
    r = await censoEgo({ base: BASE, id, space: EGO_SPACE, page: EGO_PAGE, mutante: MUTANTE, censo: CENSO.toString(), muta: mutarLayout.toString() });
  } else {
    const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
    /* Mutantes: todos adulteram o LAYOUT assado em memória (rota), nunca o arquivo —
       o vermelho tem que vir do dado que a régua lê, não de edição de fonte. */
    if (MUTANTE) {
      await page.route('**/js/graffiti_layout.js*', async (route) => {
        const response = await route.fetch();
        const source = await response.text();
        const encoded = source.match(/^export const GRAFITE = (.+);$/m)?.[1];
        if (!encoded) throw new Error('layout de grafite não reconhecido pelo mutante');
        const layout = JSON.parse(encoded);
        if (!mutarLayout(id, MUTANTE, layout)) { await route.fallback(); return; }
        await route.fulfill({ response, body: source.replace(
          /^export const GRAFITE = .+;$/m,
          `export const GRAFITE = ${JSON.stringify(layout)};`,
        ) });
      });
    }
    page.on('pageerror', (e) => console.log('  [pageerror]', e.message));
    await page.goto(`${BASE}/mapview.html?map=${id}`, { waitUntil: 'networkidle' });
    // o 2º argumento é o ARG da função, não as opções — sem o `null` o timeout vira
    // o padrão de 30 s e o Ferro Velho/Loja H (GLB pesado) estoura antes de montar.
    await page.waitForFunction('window.MAPEVAL && window.MAPEVAL.ready===true', null, { timeout: 120000 });
    r = await page.evaluate(CENSO);
    await page.close();
  }
  out[id] = r;
  // Aceitação por contagem crua (tools/eval/graffiti-census-accept.mjs): r.cobertura
  // e r.densidade.total continuam no relatório, mas são apresentação, não portão.
  reprovados.push(...avaliarMapa(id, r, { META, TETO, ORFAS: ORFAS_TOLERADO }));
  const meta = META[id] || 0;
  const teto = TETO[id] || 0;
  const sinal = coberturaPasse(r.pintadas, r.placas, meta) ? 'OK  ' : 'BAIXO';
  console.log(`${sinal} ${id.padEnd(14)} cobertura ${String(r.cobertura).padStart(5)}%  (meta ${meta}%)  `
    + `${r.pintadas}/${r.placas} placas | ${r.pecas} peças (${r.murais} murais) | ${r.arquivos} arquivos | `
    + `altura ${r.hMin.toFixed(2)}–${r.hMax.toFixed(2)} m (mediana ${r.hMed.toFixed(2)})`);
  if (r.orfas && (r.orfas.ar || r.orfas.chao || r.orfas.beirando)) {
    console.log(`      órfãs: ${r.orfas.ar} no ar · ${r.orfas.chao} em chão · ${r.orfas.beirando} beirando`
      + (r.orfas.amostra.length ? '  (ex.: ' + r.orfas.amostra.slice(0, 3).map((o) => `${o.tipo} ${o.file} @${o.x},${o.y},${o.z}`).join(' | ') + ')' : ''));
  }
  if (r.densidade) console.log(`      densidade: ${r.densidade.total} peças/placa (teto ${teto}) · por faixa: `
    + r.densidade.porBanda.map((b) => `${b.alt.toFixed(1)}m ${b.pecas}/${b.placas}=${b.dens}`).join('   '));
  if (r.bandas && r.bandas.length) {
    console.log('      por faixa (altura · pintadas/placas · %):  '
      + r.bandas.map((b) => `${b.alt.toFixed(1)}m ${b.p}/${b.t} ${b.pct}%`).join('   '));
  }
  if (r.peladas.length) {
    console.log(`      peladas (x,z · pintadas/placas):  `
      + r.peladas.map((c) => `${c.xz} ${c.p}/${c.t}`).join('   '));
  }
  if (r.pelados && r.pelados.length) {
    console.log(`      malha sem tinta:  ` + r.pelados.map(([q, c]) => `${q}×${c}`).join('   '));
  }
}
if (browser) await browser.close();
// Guarda anti-GREEN-vazio: com infraestrutura disponível, encerrar sem nenhum mapa
// avaliado é falha de instrumento, não aprovação (R1 achado 4).
if (!Object.keys(out).length) { console.error('nenhum mapa foi avaliado — abortando sem veredito'); process.exit(2); }
if (OUT || process.env.JSON === '1') gravarOut(OUT || 'tools/eval/graffiti_census.json', out);
if (reprovados.length) {
  console.log(`\nPORTÃO VERMELHO — ${reprovados.length} reprovação(ões):`);
  for (const f of reprovados) {
    const motivo = f.cobertura !== undefined ? `cobertura ${f.cobertura}% < meta ${f.meta}% (${f.pintadas}/${f.placas} cruas)`
      : f.orfas !== undefined ? `${f.orfas} peça(s) órfã(s) (toleradas ${f.tolerado}) — no ar ou em chão`
      : `densidade ${f.densidade} peças/placa > teto ${f.teto} (${f.pecas}/${f.placas} cruas)`;
    console.log(`  ${f.id}: ${motivo}`);
  }
  process.exit(1);
}
