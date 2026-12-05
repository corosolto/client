// Folha de blueprint de personagem: prompts por prancha e medidas da folha gerada.
// Regras e limites vêm da skill qualidade-personagem §10 (traço → cor → 3D); nada aqui gera imagem.
import { randomBytes } from 'node:crypto';
import { constants, lstatSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, parse, resolve, sep } from 'node:path';
import sharp from 'sharp';

// Id de ficha e de item vira nome de arquivo: só [a-z0-9-], e todo caminho final fica no destino.
const ID_SEGURO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const idSeguro = (id, oque) => {
  if (typeof id !== 'string' || !ID_SEGURO.test(id)) throw new Error(`${oque}: id inválido ${JSON.stringify(id)} (use só a-z, 0-9 e -)`);
  return id;
};
export function dentroDe(destino, ...partes) {
  const raiz = resolve(destino);
  const alvo = resolve(raiz, ...partes);
  if (!alvo.startsWith(raiz + sep)) throw new Error(`caminho ${alvo} fora de ${raiz}`);
  return alvo;
}

const lstatOuNada = (p) => { try { return lstatSync(p); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };

// Destino pedido não pode ser link simbólico nem passar por um; sem pedido, é um diretório novo desta execução.
export function conferirDestino(pedido) {
  const alvo = resolve(pedido);
  let p = parse(alvo).root;
  for (const parte of alvo.slice(p.length).split(sep).filter(Boolean)) {
    p = join(p, parte);
    const s = lstatOuNada(p);
    if (!s) break;
    if (s.isSymbolicLink()) throw new Error(`destino ${alvo}: ${p} é link simbólico (passe o caminho real)`);
    if (!s.isDirectory()) throw new Error(`destino ${alvo}: ${p} não é diretório`);
  }
  return alvo;
}
export function abrirDestino(pedido, prefixo, base = tmpdir()) {
  if (!pedido) return mkdtempSync(join(realpathSync(base), prefixo));
  const alvo = conferirDestino(pedido);
  mkdirSync(alvo, { recursive: true, mode: 0o700 });
  const real = realpathSync(alvo);
  if (real !== alvo || lstatSync(alvo).isSymbolicLink()) throw new Error(`destino ${alvo} é link simbólico ou resolve para ${real}`);
  return real;
}
// Diretório onde outro programa nosso escreve: sem link, do próprio usuário e fechado à escrita de outros.
export function conferirDirPrivado(pedido, oque) {
  const alvo = resolve(pedido);
  let pai;
  try { pai = realpathSync(dirname(alvo)); } catch { throw new Error(`${oque} ${alvo}: o diretório pai não existe`); }
  const real = join(pai, basename(alvo));
  if (!lstatOuNada(real)) mkdirSync(real, { mode: 0o700 });
  const s = lstatSync(real);
  if (s.isSymbolicLink()) throw new Error(`${oque} ${real} é link simbólico`);
  if (!s.isDirectory()) throw new Error(`${oque} ${real} não é diretório`);
  if (s.uid !== process.getuid()) throw new Error(`${oque} ${real} pertence a outro usuário`);
  if (s.mode & 0o022) throw new Error(`${oque} ${real} está aberto à escrita de outros (chmod 700)`);
  return real;
}
// Nunca abre arquivo existente: grava um novo com O_EXCL e, ao sobrescrever, troca a entrada por rename.
export function escreverDentro(raiz, nome, dados, { sobrescreve = false } = {}) {
  const alvo = dentroDe(raiz, nome);
  if (dirname(alvo) !== resolve(raiz)) throw new Error(`${nome}: só arquivo direto no destino ${raiz}`);
  const s = lstatOuNada(alvo);
  if (s?.isSymbolicLink()) throw new Error(`${alvo} é link simbólico: nada foi gravado`);
  if (s && !(sobrescreve && s.isFile())) throw new Error(`${alvo} já existe: nada foi gravado`);
  const novo = (caminho) => writeFileSync(caminho, dados, { flag: constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, mode: 0o600 });
  if (!s) { novo(alvo); return alvo; }
  const provisorio = join(dirname(alvo), `.${basename(alvo)}.${randomBytes(8).toString('hex')}.tmp`);
  novo(provisorio);
  try { renameSync(provisorio, alvo); } catch (e) { rmSync(provisorio, { force: true }); throw e; }
  return alvo;
}
export const PRANCHAS = ['item', 'p1-traco', 'p1-cor', 'p2-maos', 'p3-expressoes'];

// §10.2 P1: erro máximo entre vistas, em fração da altura. §10.3: corte da silhueta cor × traço.
export const ERRO_ALTURA_MAX = 0.02;
export const IOU_COR_MIN = 0.97;
// §0.2: 1,8 m a 20 m em 1080p.
export const ALTURA_20M_PX = 56;

const TRACO = [
  'LINE STYLE (strict): pure black line art on a pure white background. One ink colour only (#141414).',
  'NO grey, NO hatching, NO shading, NO shadows, NO texture, NO colour, NO filled areas.',
  'Volume comes only from the outline and a few section lines (the wrap of an arm, a leg, the torso).',
  'Exactly two line weights: a thick outer contour (about 1/300 of the figure height) and thin inner lines (half of that).',
  'Orthographic projection: no perspective, no vanishing point, no foreshortening, no camera tilt.',
  'NO text, letters, numbers, labels, arrows, measurement lines, grid, frame, logo, watermark or signature anywhere in the image.',
].join(' ');

/* A boca fechada vale para a pose neutra; a P3 pede boca aberta e sorriso largo em colunas
   próprias, e a regra comum não pode desmentir isso no mesmo prompt (#1520). */
const ROSTO_BASE = 'FACE: an original cartoon face. It is NOT a portrait or likeness of any real person, painting, actor, or film/TV/game version of this figure. Big eyes with a clear white sclera, strongly marked eyebrows';
const ROSTO = `${ROSTO_BASE}, closed mouth with a defined shape.`;
const ROSTO_EXPRESSOES = `${ROSTO_BASE}. The mouth follows each column: closed with a defined shape only in the neutral column.`;

const quem = (f) => (f.genero === 'f' ? 'ONE adult woman' : 'ONE adult man');

export function exige(f) {
  idSeguro(f?.id, 'ficha');
  const b = f.blueprint;
  const falta = ['cabecas', 'formaPropria', 'acenoBrasileiro', 'valores', 'itensFixos', 'maos'].filter((k) => b?.[k] == null);
  if (!b || falta.length) throw new Error(`ficha ${f.id}: falta blueprint.${falta.join(', blueprint.') || '*'}`);
  if (!(b.cabecas >= 5 && b.cabecas <= 6) && !b.decisaoProporcao) {
    throw new Error(`ficha ${f.id}: blueprint.cabecas=${b.cabecas} fora de 5–6 sem blueprint.decisaoProporcao (skill §1, §8.7)`);
  }
  if (!Array.isArray(b.itensFixos)) throw new Error(`ficha ${f.id}: blueprint.itensFixos tem de ser lista`);
  for (const i of b.itensFixos) idSeguro(i?.id, `ficha ${f.id}, item fixo`);
  if (!b.acenoBrasileiro.fonte) throw new Error(`ficha ${f.id}: blueprint.acenoBrasileiro sem fonte (skill §7)`);
  return b;
}

const itensTexto = (b) => b.itensFixos.map((i) => `${i.nome} (${i.descricao})`).join('; ');

function personagem(f, b) {
  return [
    `WHO: ${f.identidade}`,
    `OUTFIT: ${f.roupa}`,
    `BODY: ${f.corpo}`,
    `PROPORTION (the most important rule): stylised cartoon cast, exactly ${b.cabecas} heads tall. Big head, big hands, big feet, short legs for the height. Not realistic anatomy.`,
    `SIGNATURE SHAPE (must read in a solid black silhouette, from the front and from the side): ${b.formaPropria}`,
    `BRAZILIAN CUE (clearly visible): ${b.acenoBrasileiro.oque}`,
    b.itensFixos.length ? `ALWAYS-WORN ITEMS (drawn on the body, identical in every view): ${itensTexto(b)}.` : '',
    'Nothing important is thin: no rod, strap, feather or tail thinner than a finger.',
    f.naoExagerar ? `Do NOT exaggerate: ${f.naoExagerar}.` : '',
    ROSTO,
  ].filter(Boolean).join('\n');
}

const BUILDERS = {
  'p1-traco': (f, b) => ({
    aspect: '3:2',
    refs: 'folhas de item aprovadas (uma por item fixo), se existirem',
    prompt: [
      `Character turnaround sheet. ${quem(f)}, drawn three times, full body, the SAME character in every view, side by side from left to right in this order: FRONT view, RIGHT PROFILE view (exactly 90°, nose pointing to the right edge of the image), BACK view.`,
      'All three figures at the same scale: the top of the highest point on one shared horizontal line and the soles of the feet on one shared ground line. Clear empty white space between the figures; they never touch or overlap.',
      'POSE in every view: A-pose. Arms straight, about 40° away from the torso. Legs apart. Hands EMPTY and open, five fingers spread apart from each other and away from the body. NO weapon, nothing held, nothing in the hands. Clothing, hair, straps and bags do not touch the arms or the legs.',
      'The three views show the same pieces on the same side of the body: anything on his left hip in the front view is on his left hip in the back view.',
      '',
      personagem(f, b),
      '',
      TRACO,
    ].join('\n'),
  }),
  'p1-cor': (f, b) => ({
    aspect: '3:2',
    refs: 'OBRIGATÓRIA: a P1 de traço aprovada, como imagem 1',
    prompt: [
      'Image 1 is the approved line turnaround of this character (front, right profile, back). Colour it.',
      'Paint flat colour INSIDE the existing lines. Do NOT redraw, move, add or remove any line. Do NOT change the silhouette, the pose, the proportions or the position of the three figures. Keep the pure white background and keep the black lines.',
      'Flat colour with ONE painted shadow step per colour (a slightly darker flat shape, hard edge). NO gradients, NO gloss, NO white highlights, NO rim light, NO texture noise, NO photographic detail. Matte everywhere.',
      `THREE clearly separated values: LIGHT = ${b.valores.claro}; MID = ${b.valores.medio}; DARK = ${b.valores.escuro}. Never dark on dark: neighbouring pieces must differ in value.`,
      `ONE dominant colour: ${b.valores.dominante}. ONE accent, used sparingly: ${b.valores.acento}.`,
      `Skin: ${b.valores.pele}. Hair and beard are shapes with two values (base plus a lighter tip), with a painted direction, not noise.`,
      'Eyes keep a clear white sclera. NO text, letters, numbers, labels, logo, watermark or signature.',
    ].join('\n'),
  }),
  'p2-maos': (f, b) => ({
    aspect: '3:2',
    refs: 'a P1 de traço aprovada, como imagem 1',
    prompt: [
      `Hand sheet for the character in image 1 (${quem(f)}). ${b.maos.dedos} fingers per hand. ${b.maos.descricao}`,
      'Two rows, RIGHT hand on the top row and LEFT hand on the bottom row. Each row, left to right: open hand seen from the palm; open hand seen from the back; hand closed around a simple cylinder grip (pistol-grip thickness, thumb on the opposite side from the fingers); hand closed from below around a simple round bar (handguard thickness).',
      'Every finger is separate and complete, with each knuckle joint marked by one short section line. No fused fingers, no mitten. The grip objects are plain cylinders with no detail.',
      'Same big cartoon hand proportion as image 1.',
      '',
      TRACO,
    ].join('\n'),
  }),
  'p3-expressoes': (f) => ({
    aspect: '3:2',
    refs: 'a P1 de traço aprovada, como imagem 1',
    prompt: [
      `Expression sheet for the character in image 1 (${quem(f)}): head and shoulders only, the same head, hat and hair as image 1.`,
      'Two rows of four heads. Top row: FRONT view. Bottom row: THREE-QUARTER view. Columns, left to right: neutral; attacking (brows down, teeth set); hurt (one eye shut, mouth open); victory (wide grin).',
      'The eyes, the mouth and the expression must read without zooming. Same scale for all eight heads.',
      ROSTO_EXPRESSOES,
      '',
      TRACO,
    ].join('\n'),
  }),
};

export function montarPrancha(ficha, prancha, { item } = {}) {
  const b = exige(ficha);
  if (prancha === 'item') {
    const alvo = b.itensFixos.find((i) => i.id === item);
    if (!alvo) throw new Error(`ficha ${ficha.id}: --item deve ser um de ${b.itensFixos.map((i) => i.id).join(', ') || '(nenhum item fixo)'}`);
    return {
      id: `${ficha.id}-bp-item-${alvo.id}`,
      aspect: '3:2',
      refs: 'nenhuma',
      prompt: [
        `Item sheet: ${alvo.nome}. ${alvo.descricao}`,
        `The item alone, no body, no mannequin, no hands. Three views side by side at the same scale, left to right: FRONT, RIGHT SIDE (90°), BACK${alvo.topo ? ', plus a TOP view on the far right' : ''}. Bases on one shared line.`,
        `Kind: ${alvo.tipo}. It belongs to a stylised cartoon character ${b.cabecas} heads tall: chunky, simple shapes, nothing thin.`,
        '',
        TRACO,
      ].join('\n'),
    };
  }
  const montar = BUILDERS[prancha];
  if (!montar) throw new Error(`prancha desconhecida: ${prancha} (use ${PRANCHAS.join(', ')})`);
  return { id: `${ficha.id}-bp-${prancha}`, ...montar(ficha, b) };
}

/* ------------------------------- medidas ------------------------------- */

const FUNDO_MIN = 235;

export async function lerMascara(entrada, tamanho) {
  let img = sharp(entrada).flatten({ background: '#ffffff' }).removeAlpha();
  if (tamanho) img = img.resize(tamanho.w, tamanho.h, { fit: 'fill', kernel: 'nearest' });
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  const claro = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) claro[i] = Math.min(data[i * c], data[i * c + 1], data[i * c + 2]) >= FUNDO_MIN ? 1 : 0;
  // Figura = tudo que o branco da borda não alcança: o miolo branco do traço conta como figura.
  const fora = new Uint8Array(w * h);
  const pilha = [];
  const tenta = (i) => { if (claro[i] && !fora[i]) { fora[i] = 1; pilha.push(i); } };
  for (let x = 0; x < w; x++) { tenta(x); tenta((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { tenta(y * w); tenta(y * w + w - 1); }
  while (pilha.length) {
    const i = pilha.pop();
    const x = i % w;
    if (x > 0) tenta(i - 1);
    if (x < w - 1) tenta(i + 1);
    if (i >= w) tenta(i - w);
    if (i < w * (h - 1)) tenta(i + w);
  }
  const figura = new Uint8Array(w * h);
  let area = 0;
  for (let i = 0; i < w * h; i++) if (!fora[i]) { figura[i] = 1; area++; }
  return { w, h, figura, area };
}

export function separarVistas({ w, h, figura, area }) {
  const coluna = new Uint32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) coluna[x] += figura[y * w + x];
  const vistas = [];
  let ini = -1;
  for (let x = 0; x <= w; x++) {
    const cheia = x < w && coluna[x] > 0;
    if (cheia && ini < 0) ini = x;
    if (!cheia && ini >= 0) { vistas.push({ x0: ini, x1: x - 1 }); ini = -1; }
  }
  for (const v of vistas) {
    v.area = 0; v.topo = h; v.chao = -1;
    for (let y = 0; y < h; y++) for (let x = v.x0; x <= v.x1; x++) if (figura[y * w + x]) { v.area++; if (y < v.topo) v.topo = y; if (y > v.chao) v.chao = y; }
    v.altura = v.chao - v.topo + 1;
  }
  // Respingo solto não é vista: menos de 2 % da tinta total fica de fora.
  return vistas.filter((v) => v.area >= area * 0.02);
}

export function medirTurnaround(mascara) {
  const vistas = separarVistas(mascara);
  const falhas = [];
  if (vistas.length !== 3) falhas.push(`vistas: achei ${vistas.length}, a P1 pede 3 (frente, perfil, costas) separadas por branco`);
  const altura = vistas.reduce((s, v) => s + v.altura, 0) / (vistas.length || 1);
  const faixa = (k) => (vistas.length ? (Math.max(...vistas.map((v) => v[k])) - Math.min(...vistas.map((v) => v[k]))) / altura : 0);
  const erros = { topo: faixa('topo'), chao: faixa('chao'), altura: faixa('altura') };
  if (vistas.length === 3) {
    for (const [k, e] of Object.entries(erros)) {
      if (e > ERRO_ALTURA_MAX) falhas.push(`${k}: ${(e * 100).toFixed(1)} % entre vistas, teto ${(ERRO_ALTURA_MAX * 100).toFixed(0)} % (skill §10.2 P1)`);
    }
  }
  return { vistas, alturaMedia: altura, erros, falhas };
}

export function iou(a, b) {
  if (a.w !== b.w || a.h !== b.h) throw new Error('iou: máscaras de tamanhos diferentes');
  let inter = 0, uniao = 0;
  for (let i = 0; i < a.figura.length; i++) { inter += a.figura[i] & b.figura[i]; uniao += a.figura[i] | b.figura[i]; }
  return uniao ? inter / uniao : 0;
}

export function pngSilhueta({ w, h, figura }) {
  const px = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) px[i] = figura[i] ? 0 : 232;
  return sharp(px, { raw: { width: w, height: h, channels: 1 } }).png().toBuffer();
}

// §0.2: a vista reduzida a 56 px de altura e ampliada sem suavizar.
export async function png20m(entrada, vista, vezes = 8) {
  const reduzida = await sharp(entrada).flatten({ background: '#ffffff' })
    .extract({ left: vista.x0, top: vista.topo, width: vista.x1 - vista.x0 + 1, height: vista.altura })
    .resize({ height: ALTURA_20M_PX }).png().toBuffer();
  const meta = await sharp(reduzida).metadata();
  return sharp(reduzida).resize(meta.width * vezes, meta.height * vezes, { kernel: 'nearest' }).png().toBuffer();
}

// Arredonda para fora, sem passar da borda: `para` é o tamanho real da imagem que vai ser recortada.
export function escalarVista(vista, de, para) {
  const x0 = Math.floor(vista.x0 * para.w / de.w);
  const x1 = Math.ceil((vista.x1 + 1) * para.w / de.w) - 1;
  const topo = Math.floor(vista.topo * para.h / de.h);
  const altura = Math.ceil((vista.topo + vista.altura) * para.h / de.h) - topo;
  return { x0, x1, topo, altura };
}

export async function pngGradeDeCabecas(entrada, medida, cabecas) {
  const { width: w, height: h } = await sharp(entrada).metadata();
  const topo = Math.min(...medida.vistas.map((v) => v.topo));
  const chao = Math.max(...medida.vistas.map((v) => v.chao));
  const passo = (chao - topo + 1) / cabecas;
  const linhas = [];
  for (let k = 0; k <= Math.ceil(cabecas); k++) {
    const y = Math.min(chao, Math.round(topo + k * passo));
    linhas.push(`<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="#d0342c" stroke-width="1"/>`);
  }
  linhas.push(`<line x1="0" y1="${chao}" x2="${w}" y2="${chao}" stroke="#1f6fd0" stroke-width="1"/>`);
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${linhas.join('')}</svg>`);
  return sharp(entrada).flatten({ background: '#ffffff' }).composite([{ input: svg }]).png().toBuffer();
}
