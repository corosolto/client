#!/usr/bin/env node
/* Cabeçalho v3 fora da aba JOGAR, celular em pé (390 e 360). Doutora, 04/12, dab912aa8 em 390:
   ARMÁRIO 344-429 (0/9 toques), CLÃ 449-493. Larguras: ABAS abaixo. Mutantes: --mutantes. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const raiz = fileURLToPath(new URL('../../', import.meta.url));
const ARQ = ['public/style.css', 'public/social.css', 'public/treta.css', 'public/css/tp/gravacao.css', 'public/css/tp/passe.css', 'public/css/tp/lobby.css'];
const LOBBY = 'public/css/tp/lobby.css';
const folhas = () => Object.fromEntries(ARQ.map((a) => [a, readFileSync(raiz + a, 'utf8')]));
/* Ordem de carga: treta e social antes; style e as folhas tp por cima (index.astro). */
const FOLHAS_ORDEM = ['public/treta.css', 'public/social.css', 'public/style.css', 'public/css/tp/gravacao.css', 'public/css/tp/passe.css', LOBBY];

function regras(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [], media = []; let ini = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === '{') {
      const cab = css.slice(ini, i).trim();
      if (cab.startsWith('@')) { media.push(cab); ini = i + 1; continue; }
      const fim = css.indexOf('}', i);
      if (!media.some((m) => !m.startsWith('@media'))) out.push({ sel: cab, corpo: css.slice(i + 1, fim), media: [...media] });
      i = fim; ini = i + 1;
    } else if (css[i] === '}') { media.pop(); ini = i + 1; }
  }
  return out;
}
const partir = (s, sep) => { const r = []; let n = 0, b = '', q = ''; for (const c of s) { if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if ('([{'.includes(c)) n++; else if (')]}'.includes(c)) n--; if (c === sep && !n && !q) { r.push(b); b = ''; } else b += c; } r.push(b); return r.map((x) => x.trim()).filter(Boolean); };
function mediaVale(m, c) {
  return partir(m.replace(/^@media\s*/, ''), ',').some((q) => q.replace(/(\))\s*and\s*(\()/g, '$1&$2').split('&').every((f) => {
    const [, k, v] = /^\(?\s*([\w-]+)\s*:?\s*([^)]*)\)?$/.exec(f.trim()) || [];
    const n = parseFloat(v);
    switch (k) {
      case 'min-width': return c.w >= n; case 'max-width': return c.w <= n;
      case 'min-height': return c.h >= n; case 'max-height': return c.h <= n;
      case 'orientation': return (c.h >= c.w ? 'portrait' : 'landscape') === v.trim();
      case 'pointer': return c.ponteiro === v.trim();
      case 'prefers-reduced-motion': case 'min-aspect-ratio': case 'max-aspect-ratio': return false;
      case 'hover': return v.trim() === (c.ponteiro === 'fine' ? 'hover' : 'none');
      default: throw new Error(`media que a régua não sabe ler: ${m}`);
    }
  }));
}

/* getBoundingClientRect no Chrome, 390x844, base 4ff5ee64: base/v1/novo dão a mesma largura por aba. */
const ABAS = {
  pt: { jogar: 62.6, passe: 60, ranking: 79.9, loja: 49.9, armario: 84.9, cla: 44 },
  en: { jogar: 48.7, passe: 50.6, ranking: 124.2, loja: 51.7, armario: 70.1, cla: 50.4 },
};
function arvore(c) {
  const e = (tag, id, cls, attrs = {}, filhos = []) => { const x = { tag, id, cls: cls.split(' ').filter(Boolean), attrs, filhos, pai: null }; filhos.forEach((f) => { f.pai = x; }); return x; };
  const abas = Object.keys(ABAS.pt).map((a) => e('button', '', 'tp-lobby-aba', { 'data-tp-aba': a }));
  const header = e('header', '', 'hub-header', {}, [
    e('a', '', 'hub-logo-link', {}, [e('img', '', 'hub-logo')]),
    e('nav', '', 'tp-lobby-abas', {}, abas),
    e('button', 'hub-treta-wallet', 'hub-header-action treta-header-wallet'),
    e('button', 'hub-music-toggle', 'hub-header-action hub-music-toggle'),
    e('button', 'hub-record', 'hub-header-action'),
    e('button', 'hub-social-resume', 'hub-header-action', c.volta ? {} : { hidden: '' }),
    e('div', '', 'hub-identity-wrap', {}, [e('button', 'hub-account-login', 'hub-identity', { 'data-state': 'guest' })]),
    e('button', 'hub-settings', 'hub-header-action hub-settings'),
    e('a', 'tp-lobby-amigos', 'tp-lobby-hdr'),
    e('div', '', 'tp-lobby-mais', {}, [e('button', 'tp-lobby-mais', 'tp-lobby-hdr tp-lobby-mais__botao')]),
  ]);
  const painel = e('section', 'hub-shop', 'hub-pane treta-store');
  return { header, painel, raiz: e('html', '', '', { 'data-ui': 'v3', 'data-home-ui': 'hub' }, [e('body', '', '', {}, [e('div', 'main-menu', 'screen cs-screen', { 'data-hub-tab': c.aba, 'data-hub-net': 'sp' }, [e('div', 'hub-ui', 'hub-ui', {}, [header, painel])])])]) };
}
const desc = (n) => n.filhos.flatMap((f) => [f, ...desc(f)]);
function composto(s, n) {
  let r = s;
  while (r) {
    let m;
    if ((m = /^\*/.exec(r))) {}
    else if ((m = /^[a-zA-Z][\w-]*/.exec(r))) { if (n.tag !== m[0]) return false; }
    else if ((m = /^#([\w-]+)/.exec(r))) { if (n.id !== m[1]) return false; }
    else if ((m = /^\.([\w-]+)/.exec(r))) { if (!n.cls.includes(m[1])) return false; }
    else if ((m = /^\[([\w-]+)(?:([~^$*|]?)=["']?([^"'\]]*)["']?)?\]/.exec(r))) { const v = n.attrs[m[1]]; if (v === undefined) return false; if (m[3] !== undefined && (m[2] || v !== m[3])) return false; }
    else if (r.startsWith(':root')) { m = [':root']; if (n.pai) return false; }
    else if ((m = /^:(not|is|where|has)\(/.exec(r))) {
      let k = m[0].length, d = 1; while (d) { if (r[k] === '(') d++; else if (r[k] === ')') d--; k++; }
      const dentro = partir(r.slice(m[0].length, k - 1), ',');
      const ok = m[1] === 'has' ? dentro.some((x) => desc(n).some((f) => casa(x, f))) : dentro.some((x) => casa(x, n));
      if (m[1] === 'not' ? ok : !ok) return false;
      m = [r.slice(0, k)];
    } else return false;
    r = r.slice(m[0].length);
  }
  return true;
}
function casa(sel, n) {
  const p = partir(sel.replace(/\s*([>+~])\s*(?![^[]*\])/g, ' $1 '), ' ');
  const sobe = (i, no) => {
    if (!composto(p[i], no)) return false;
    if (!i) return true;
    if (p[i - 1] === '>') return !!no.pai && sobe(i - 2, no.pai);
    if ('+~'.includes(p[i - 1])) return false;
    for (let a = no.pai; a; a = a.pai) if (sobe(i - 1, a)) return true;
    return false;
  };
  return sobe(p.length - 1, n);
}
function peso(sel) {
  let a = 0, b = 0;
  const s = sel.replace(/:where\([^)]*\)/g, '').replace(/:(not|is|has)\(/g, ' ');
  a = (s.match(/#[\w-]+/g) || []).length;
  b = (s.match(/\.[\w-]+|\[[^\]]*\]|:root|:(?!:)(?:hover|focus-visible|active|disabled)/g) || []).length;
  return a * 1000 + b * 10 + (s.replace(/[#.][\w-]+|\[[^\]]*\]|:[\w-]+/g, ' ').match(/[a-zA-Z][\w-]*/g) || []).length;
}
const CURTAS = { margin: ['margin-left', 'margin-right'], padding: ['padding-left', 'padding-right'] };
function expandir(k, v) {
  if (CURTAS[k]) { const t = partir(v, ' '); const dir = t[1] ?? t[0]; return [[CURTAS[k][0], t[3] ?? dir], [CURTAS[k][1], dir]]; }
  if (k === 'flex') { const t = partir(v, ' '); return v === 'none' ? [['flex-shrink', '0'], ['flex-basis', 'auto']] : t.length === 3 ? [['flex-shrink', t[1]], ['flex-basis', t[2]]] : [['flex-shrink', t[1] ?? '1'], ['flex-basis', '0px']]; }
  if (k === 'gap') { const t = partir(v, ' '); return [['row-gap', t[0]], ['column-gap', t[1] ?? t[0]]]; }
  return [[k, v]];
}
function criarEstilo(css, c) {
  const ativas = FOLHAS_ORDEM.flatMap((a) => regras(css[a])).filter((r) => r.media.every((m) => mediaVale(m, c)));
  const t = arvore(c);
  const vars = {};
  for (const r of ativas) if (/^:root(\[data-ui=["']?v3["']?\])?$/.test(r.sel)) for (const d of partir(r.corpo, ';')) if (d.startsWith('--')) { const k = d.indexOf(':'); vars[d.slice(0, k)] = d.slice(k + 1).trim(); }
  const st = (n) => {
    const v = {};
    if ('hidden' in n.attrs) v.display = { v: 'none', p: -1 };
    for (const r of ativas) for (const sel of partir(r.sel, ',')) {
      if (sel.includes('::') || !casa(sel, n)) continue;
      const p0 = peso(sel);
      for (const d of partir(r.corpo, ';')) {
        const k = d.indexOf(':'); if (k < 0) continue;
        let val = d.slice(k + 1).trim(); const imp = /!important$/.test(val); val = val.replace(/\s*!important$/, '');
        for (let i = 0; i < 5; i++) val = val.replace(/var\((--[\w-]+)\)/g, (m, x) => vars[x] ?? m);
        const p = p0 + (imp ? 1e6 : 0);
        for (const [kk, vv] of expandir(d.slice(0, k).trim(), val)) if (!v[kk] || p >= v[kk].p) v[kk] = { v: vv, p };
      }
    }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.v]));
  };
  return { t, st };
}
const px = (v, d = 0) => (/^-?[\d.]+(px)?$/.test(v || '') ? parseFloat(v) : d);

/* 'T$ · ENTRAR' a 14 px no Chrome: caixa 221,6-328. */
const CARTEIRA = 106.4;
function medir(css, c) {
  const { t, st } = criarEstilo(css, c), H = st(t.header), abasNo = t.header.filhos[1];
  if (H.display !== 'flex') throw new Error(`cabeçalho deveria ser flex, é ${H.display}`);
  const erros = [], pl = px(H['padding-left']), pr = px(H['padding-right']), gap = px(H['column-gap']), quebra = H['flex-wrap'] === 'wrap';
  const itens = t.header.filhos.map((n, i) => ({ n, i, s: st(n) })).filter((x) => x.s.display !== 'none').sort((a, b) => (px(a.s.order) - px(b.s.order)) || a.i - b.i);
  const rotulo = (n) => n.id || n.cls[0];
  const alturas = [], linhas = [[]]; let x = pl; const faixa = c.w - pl - pr;
  const maxDe = (s) => { const m = px(s['max-width'], Infinity), w = px(s.width, Infinity); return Math.min(m, w); };
  for (const it of itens) {
    const { n, s } = it; let w, abas = null;
    if (n === abasNo) {
      const as = n.filhos.map((a) => ({ id: a.attrs['data-tp-aba'], s: st(a) })).filter((a) => a.s.display !== 'none');
      const ag = px(s['column-gap']), vg = px(s['row-gap']), dobra = quebra && s['flex-wrap'] === 'wrap';
      const teto = quebra && s['flex-basis'] === '100%' ? faixa : Infinity;
      let ax = 0, ln = 1, larg = 0;
      abas = as.map((a) => {
        const aw = Math.max(ABAS[c.lang || 'pt'][a.id], px(a.s['min-width']));
        if (dobra && ax && ax + aw > teto) { ax = 0; ln++; }
        const q = { id: a.id, x: ax, w: aw, ln }; ax += aw + ag; larg = Math.max(larg, ax - ag); return q;
      });
      w = teto === Infinity ? larg : teto; alturas.push(ln * 44 + (ln - 1) * vg);
      if (/auto|scroll/.test(s['overflow-x'] || s.overflow || '')) erros.push('abas dependem de arrastar');
    } else {
      const s0 = n.cls[0] === 'hub-identity-wrap' || n.cls[0] === 'tp-lobby-mais' ? st(n.filhos[0]) : s;
      w = quebra && s['flex-basis'] === '100%' ? faixa : n.cls[0] === 'hub-logo-link' ? (px(s.width) || px(st(n.filhos[0]).width) + px(st(n.filhos[0])['margin-right'])) : quebra ? maxDe(s0) : px(s0['min-width']);
      if (!Number.isFinite(w)) { erros.push(`${rotulo(n)} sem teto de largura: a linha pode quebrar a mais`); w = faixa; }
    }
    if (quebra && linhas.at(-1).length && x + gap + w > c.w - pr + 0.01) { linhas.push([]); x = pl; }
    if (linhas.at(-1).length) x += gap;
    if (n.id === 'hub-treta-wallet' && quebra && w < CARTEIRA) erros.push(`carteira com teto ${w}px corta o texto de ${CARTEIRA}px`);
    const ini = x; x += w;
    linhas.at(-1).push(rotulo(n));
    if (abas) for (const a of abas) { if (ini + a.x + a.w > c.w) erros.push(`aba ${a.id} vai até x>=${ini + a.x + a.w} numa tela de ${c.w}`); }
    else if (x > c.w) erros.push(`${rotulo(n)} vai até x>=${x} numa tela de ${c.w}`);
  }
  const alt = px(H.height), topo = px(st(t.painel).top, NaN), usa = (linhas.length - 1) * (44 + px(H['row-gap'])) + (alturas[0] || 44);
  if (!Number.isFinite(topo)) throw new Error('topo do painel não lido');
  if (usa > alt) erros.push(`${linhas.length} linhas (abas ${alturas[0]}px) pedem ${usa}px e o cabeçalho tem ${alt}`);
  if (alt > topo) erros.push(`cabeçalho (${alt}px) cobre o painel (topo em ${topo})`);
  return { erros, linhas };
}
const semBloco = (css) => {
  const ini = css[LOBBY].indexOf('@media (orientation:portrait) and (pointer:coarse) and (max-width:760px){');
  if (ini < 0) return css;
  return { ...css, [LOBBY]: css[LOBBY].slice(0, ini) + css[LOBBY].slice(css[LOBBY].indexOf('\n}\n', ini) + 3) };
};
/* O bloco novo não pode mudar nada fora do seu caso. */
const FORA = [
  ['844x390 toque, loja', { w: 844, h: 390, ponteiro: 'coarse', aba: 'loja' }],
  ['janela 390x844 com mouse, loja', { w: 390, h: 844, ponteiro: 'fine', aba: 'loja' }],
  ['1920x1080, loja', { w: 1920, h: 1080, ponteiro: 'fine', aba: 'loja' }],
  ['390x844 toque, JOGAR', { w: 390, h: 844, ponteiro: 'coarse', aba: 'jogar' }],
];
const todos = (t) => [t.header, ...desc(t.header), t.painel];
const PE = { w: 390, h: 844, ponteiro: 'coarse' };
function rodar(css) {
  const falhas = [];
  for (const aba of ['loja', 'comunidade']) for (const volta of [false, true]) for (const w of [390, 360]) for (const lang of ['pt', 'en']) {
    const { erros } = medir(css, { ...PE, w, lang, aba, volta });
    if (erros.length) falhas.push(...erros.map((e) => `CP1 ${w} ${lang} ${aba}${volta ? ' com VOLTAR' : ''}: ${e}`));
  }
  const velho = folhasDe(css);
  for (const [nome, c] of FORA) {
    const a = criarEstilo(css, c), b = criarEstilo(velho, c), A = todos(a.t), B = todos(b.t);
    if (A.some((n, i) => JSON.stringify(Object.entries(a.st(n)).sort()) !== JSON.stringify(Object.entries(b.st(B[i])).sort()))) falhas.push(`CP2 ${nome}: o conserto em pé mudou este caso`);
  }
  return falhas;
}
let referencia = null;
const folhasDe = () => referencia;

const original = folhas();
referencia = semBloco(original);
const CAB = '(orientation:portrait) and (pointer:coarse) and (max-width:760px)';
const MUTANTES = {
  'sem-conserto': ['CP1', (c) => semBloco(c)[LOBBY]],
  'sem-quebra': ['CP1', (c) => c[LOBBY].replace('flex-wrap:wrap;align-content:center', 'flex-wrap:nowrap;align-content:center')],
  'abas-roláveis': ['CP1', (c) => c[LOBBY].replace('min-width:0;flex-wrap:wrap;gap:4px 20px', 'min-width:0;overflow-x:auto')],
  'abas-numa-linha': ['CP1', (c) => c[LOBBY].replace('min-width:0;flex-wrap:wrap;gap:4px 20px', 'min-width:0;gap:4px 20px')],
  'carteira-sem-teto': ['CP1', (c) => c[LOBBY].replace('max-width:108px;', '')],
  'carteira-cortada': ['CP1', (c) => c[LOBBY].replace('max-width:108px;', 'max-width:70px;')],
  'conta-larga': ['CP1', (c) => c[LOBBY].replace('max-width:64px;', 'max-width:110px;')],
  'cabecalho-baixo': ['CP1', (c) => c[LOBBY].replace('height:148px;gap', 'height:100px;gap')],
  'painel-sob-topo': ['CP1', (c) => c[LOBBY].replace('.hub-pane{top:152px}', '.hub-pane{top:126px}')],
  'painel-sob-voltar': ['CP1', (c) => c[LOBBY].replace('.hub-pane{top:200px}', '.hub-pane{top:152px}')],
  'voltar-sem-altura': ['CP1', (c) => c[LOBBY].replace('.hub-header{height:196px}', '.hub-header{height:148px}')],
  'vaza-jogar': ['CP2', (c) => c[LOBBY].replaceAll('#main-menu:not([data-hub-tab="jogar"]) #hub-ui', '#main-menu #hub-ui')],
  'vaza-mouse': ['CP2', (c) => c[LOBBY].replace(CAB, '(orientation:portrait) and (max-width:760px)')],
  'vaza-deitado': ['CP2', (c) => c[LOBBY].replace(CAB, '(pointer:coarse)')],
};
const falhas = rodar(original);
if (process.argv.includes('--linhas')) console.log(JSON.stringify(medir(original, { ...PE, aba: 'loja' }).linhas));
if (falhas.length) { console.log(`CABEÇALHO EM PÉ: VERMELHO (${falhas.length})\n  ${falhas.join('\n  ')}`); process.exit(1); }
console.log('CABEÇALHO EM PÉ: VERDE · nada fora de 390 nem 360 px, cabeçalho acima do painel, outros casos iguais');
if (process.argv.includes('--mutantes')) {
  let ruim = 0;
  for (const [nome, [quer, f]] of Object.entries(MUTANTES)) {
    const lobby = f(original);
    if (lobby === original[LOBBY]) throw new Error(`MUTANTE NÃO APLICOU: ${nome}`);
    const r = rodar({ ...original, [LOBBY]: lobby }), ok = r.some((x) => x.startsWith(quer));
    if (!ok) ruim++;
    console.log(`  ${ok ? 'morreu' : 'SOBREVIVEU'} ${nome}: ${r[0] || 'nenhuma falha'}`);
  }
  process.exit(ruim ? 1 : 0);
}
