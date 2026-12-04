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

const cache = new Map();
let nomes = null;
/* Descarta cedo o seletor cujo alvo tem id ou classe que a árvore não tem. */
function alcanca(sel) {
  if (!nomes) nomes = new Set(['loja', 'comunidade', 'sobre'].flatMap((aba) => { const r = arvore({ aba }).raiz; return [r, ...desc(r)].flatMap((n) => [n.id && `#${n.id}`, ...n.cls.map((k) => `.${k}`)]); }));
  let u = sel; for (let a = ''; a !== u;) { a = u; u = u.replace(/:\w+(?:-\w+)*\([^()]*\)/g, ':f'); }
  const alvo = u.split(/[\s>+~]+(?![^[]*\])/).filter(Boolean).at(-1).replace(/\[[^\]]*\]/g, '');
  return (alvo.match(/[#.][\w-]+/g) || []).every((x) => nomes.has(x));
}
function regras(css) {
  if (!cache.has(css)) cache.set(css, lerRegras(css).map((r) => {
    const sels = partir(r.sel, ',').filter((x) => !x.includes('::') && alcanca(x)).map((x) => ({ sel: x, p: peso(x) }));
    return { ...r, sels, decls: partir(r.corpo, ';').filter((d) => d.includes(':')) };
  }).filter((r) => r.sels.length));
  return cache.get(css);
}
function lerRegras(css) {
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
    e('div', '', 'hub-online'),
    e('button', 'hub-treta-wallet', 'hub-header-action treta-header-wallet', {}, [e('img', '', ''), e('b', 'hub-treta-total', '')]),
    e('button', 'hub-music-toggle', 'hub-header-action hub-music-toggle'),
    e('button', 'hub-record', 'hub-header-action'),
    e('button', 'hub-social-resume', 'hub-header-action', c.volta ? {} : { hidden: '' }),
    e('div', '', 'hub-identity-wrap', {}, [e('button', 'hub-account-login', 'hub-identity', { 'data-state': 'guest' }, [e('b', 'hub-identity-name', ''), e('span', 'hub-identity-cta', 'hub-identity-cta')]), e('a', 'hub-view-profile', 'hub-view-profile')]),
    e('button', 'hub-settings', 'hub-header-action hub-settings'),
    e('a', 'tp-lobby-amigos', 'tp-lobby-hdr'),
    e('div', '', 'tp-lobby-mais', {}, [e('button', 'tp-lobby-mais', 'tp-lobby-hdr tp-lobby-mais__botao'), e('div', 'tp-lobby-mais-menu', 'tp-lobby-mais__menu', {}, ['amigos', 'ajustes'].map((m) => e('button', '', 'tp-lobby-mais__item tp-lobby-so-compacto', { 'data-tp-mais': m })))]),
  ]);
  const painel = c.aba === 'sobre' ? e('section', 'hub-about', 'hub-pane hub-info') : c.aba === 'comunidade' ? e('section', 'hub-community', 'hub-pane hub-info') : e('section', 'hub-shop', 'hub-pane treta-store');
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
  if (k === 'inset') { const t = partir(v, ' '); return [['top', t[0]], ['right', t[1] ?? t[0]], ['bottom', t[2] ?? t[0]], ['left', t[3] ?? t[1] ?? t[0]]]; }
  if (k === 'font') { const m = /(?:^|\s)([\d.]+px)(?:\/|\s)/.exec(v); return m ? [['font-size', m[1]]] : [[k, v]]; }
  if (k === 'gap') { const t = partir(v, ' '); return [['row-gap', t[0]], ['column-gap', t[1] ?? t[0]]]; }
  return [[k, v]];
}
function criarEstilo(css, c) {
  const ativas = FOLHAS_ORDEM.flatMap((a) => regras(css[a])).filter((r) => r.media.every((m) => mediaVale(m, c)));
  const t = arvore(c);
  const vars = {};
  for (const r of ativas) if (/^:root(\[data-ui=["']?v3["']?\])?$/.test(r.sel)) for (const d of r.decls) if (d.startsWith('--')) { const k = d.indexOf(':'); vars[d.slice(0, k)] = d.slice(k + 1).trim(); }
  const memo = new Map();
  const st = (n) => { if (!memo.has(n)) memo.set(n, calcular(n)); return memo.get(n); };
  const calcular = (n) => {
    const v = {};
    if ('hidden' in n.attrs) v.display = { v: 'none', p: -1 };
    for (const r of ativas) for (const { sel, p: p0 } of r.sels) {
      if (!casa(sel, n)) continue;
      for (const d of r.decls) {
        const k = d.indexOf(':');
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

/* Largura do TEXTO no Chrome, px, e a letra em que foi medida; a régua escala pela letra do CSS. */
const CARTEIRA = { px: 92.4, letra: 14 };
const CONTA = { px: 69, letra: 13, quando: 'CONTINUAR' };
const ABA = { letra: 21, respiro: 8 };
const TOQUE = 44;
const sumiu = (n, st) => { for (let a = n; a; a = a.pai) { const s = st(a); if (s.display === 'none') return 'display:none'; if (/hidden|collapse/.test(s.visibility || '')) return `visibility:${s.visibility}`; if (s.opacity !== undefined && parseFloat(s.opacity) < 0.5) return `opacity:${s.opacity}`; if (a === n && s['pointer-events'] === 'none') return 'pointer-events:none'; } return ''; };
const porId = (t, id) => todos(t).find((n) => n.id === id || n.attrs['data-tp-aba'] === id || n.attrs['data-tp-mais'] === id || n.cls[0] === id);
/* Alvo de toque: nenhuma medida declarada abaixo de 44 px, e alguma que garanta os 44. */
function alvo(nome, s, erros) {
  for (const k of ['height', 'max-height', 'width', 'max-width']) {
    const v = px(s[k], NaN);
    if (v < TOQUE) erros.push(`${nome}: ${k}:${v}px, menos que ${TOQUE} de toque`);
  }
  if (Math.max(px(s.height), px(s['min-height'])) < TOQUE) erros.push(`${nome}: nada garante ${TOQUE}px de altura`);
}
function medir(css, c) {
  const { t, st } = criarEstilo(css, c), H = st(t.header), abasNo = t.header.filhos[1];
  if (H.display !== 'flex') throw new Error(`cabeçalho deveria ser flex, é ${H.display}`);
  const erros = [], pl = px(H['padding-left']), pr = px(H['padding-right']), gap = px(H['column-gap']), quebra = H['flex-wrap'] === 'wrap';
  for (const id of ['hub-logo-link', ...Object.keys(ABAS.pt), 'hub-record', 'hub-account-login', 'hub-treta-wallet', 'tp-lobby-mais', ...(c.volta ? ['hub-social-resume'] : [])]) {
    const n = todos(t).find((x) => x.tag !== 'div' && (x.id === id || x.attrs['data-tp-aba'] === id || x.cls[0] === id)), s = sumiu(n, st);
    if (s) erros.push(`${id} não aparece ou não recebe toque (${s})`);
    if (id !== 'hub-logo-link') alvo(id, st(n), erros);
  }
  if (quebra) {
    for (const id of ['hub-online', 'hub-view-profile']) if (st(porId(t, id)).display !== 'none') erros.push(`${id} volta a aparecer por cima das abas`);
    for (const id of ['amigos', 'ajustes']) if (st(porId(t, id)).display === 'none') erros.push(`${id} saiu do topo e não está no MAIS`);
  }
  const itens = t.header.filhos.map((n, i) => ({ n, i, s: st(n) })).filter((x) => x.s.display !== 'none' && x.s.position !== 'absolute').sort((a, b) => (px(a.s.order) - px(b.s.order)) || a.i - b.i);
  const rotulo = (n) => n.id || n.cls[0];
  const alturas = [], linhas = [[]]; let x = pl; const faixa = c.w - pl - pr;
  for (const it of itens) {
    const { n, s } = it; let w, abas = null;
    if (n === abasNo) {
      const as = n.filhos.map((a) => ({ id: a.attrs['data-tp-aba'], s: st(a) })).filter((a) => a.s.display !== 'none');
      const ag = px(s['column-gap']), vg = px(s['row-gap']), dobra = quebra && s['flex-wrap'] === 'wrap';
      const teto = quebra && s['flex-basis'] === '100%' ? faixa : Infinity;
      let ax = 0, ln = 1, larg = 0;
      abas = as.map((a) => {
        const letra = px(a.s['font-size'], ABA.letra), resp = px(a.s['padding-left']) + px(a.s['padding-right']);
        const natural = (ABAS[c.lang || 'pt'][a.id] - ABA.respiro) * letra / ABA.letra + resp;
        const aw = Math.max(natural, px(a.s['min-width']));
        if (dobra && ax && ax + aw > teto) { ax = 0; ln++; }
        const q = { id: a.id, x: ax, w: aw, ln }; ax += aw + ag; larg = Math.max(larg, ax - ag); return q;
      });
      w = teto === Infinity ? larg : teto;
      alturas.push(ln * Math.max(TOQUE, ...as.map((a) => px(a.s['min-height']))) + (ln - 1) * vg);
      if (quebra && ln > 2) erros.push(`abas em ${ln} linhas, o topo prevê 2`);
      if (/auto|scroll|hidden/.test(s['overflow-x'] || s.overflow || '')) erros.push('abas dependem de arrastar');
    } else {
      const s0 = n.cls[0] === 'hub-identity-wrap' || n.cls[0] === 'tp-lobby-mais' ? st(n.filhos[0]) : s;
      const teto = Math.min(px(s0['max-width'], Infinity), px(s0.width, Infinity)), piso = px(s0['min-width']);
      w = quebra && s['flex-basis'] === '100%' ? faixa : n.cls[0] === 'hub-logo-link' ? (px(s.width) || px(st(n.filhos[0]).width) + px(st(n.filhos[0])['margin-right'])) : quebra ? Math.max(teto, piso) : piso;
      if (n.cls[0] === 'hub-logo-link' && quebra && w < TOQUE) erros.push(`logo com ${w}px`);
      if (!Number.isFinite(w)) { erros.push(`${rotulo(n)} sem teto de largura: a linha pode quebrar a mais`); w = faixa; }
      if (quebra) for (const [id, txt, ref] of [['hub-treta-wallet', 'hub-treta-total', CARTEIRA], ['hub-identity-wrap', 'hub-identity-cta', CONTA]]) if (rotulo(n) === id) {
        const tx = st(porId(t, txt)), precisa = ref.px * px(tx['font-size'], ref.letra) / ref.letra + px(tx['padding-left']) + px(tx['padding-right']) + px(s0['padding-left']) + px(s0['padding-right']) + 2;
        if (precisa > w + 0.05) erros.push(`${id}: ${ref.quando || 'texto'} pede ${precisa.toFixed(1)}px e o teto é ${w}`);
      }
    }
    if (quebra && linhas.at(-1).length && x + gap + w > c.w - pr + 0.01) { linhas.push([]); x = pl; }
    if (linhas.at(-1).length) x += gap;
    const ini = x; x += w;
    linhas.at(-1).push(rotulo(n));
    if (abas) for (const a of abas) { if (ini + a.x + a.w > c.w) erros.push(`aba ${a.id} vai até x>=${(ini + a.x + a.w).toFixed(1)} numa tela de ${c.w}`); }
    else if (x > c.w) erros.push(`${rotulo(n)} vai até x>=${x} numa tela de ${c.w}`);
  }
  const alt = px(H.height), P = st(t.painel), usa = (linhas.length - 1) * (TOQUE + px(H['row-gap'])) + (alturas[0] || TOQUE);
  if (usa > alt) erros.push(`${linhas.length} linhas (abas ${alturas[0]}px) pedem ${usa}px e o cabeçalho tem ${alt}`);
  if (c.aba === 'sobre') {
    if (P.position !== 'relative' || H.position !== 'relative') throw new Error('SOBRE deixou de rolar como página: reveja a régua');
    if (P.top !== 'auto') erros.push(`painel relativo com top:${P.top}: desce ${P.top} abaixo do topo`);
  } else {
    const topo = px(P.top, NaN);
    if (!Number.isFinite(topo)) throw new Error('topo do painel não lido');
    if (alt > topo) erros.push(`cabeçalho (${alt}px) cobre o painel (topo em ${topo})`);
    if (quebra && topo - alt > 8) erros.push(`painel começa em ${topo}, ${topo - alt}px abaixo do topo`);
  }
  return { erros, linhas };
}
const semBloco = (css) => {
  const ini = css[LOBBY].indexOf('@media (orientation:portrait) and (pointer:coarse) and (max-width:760px){');
  if (ini < 0) return css;
  return { ...css, [LOBBY]: css[LOBBY].slice(0, ini) + css[LOBBY].slice(css[LOBBY].indexOf('.tp-gire__logo{', ini)) };
};
/* O bloco novo não pode mudar nada fora do seu caso. */
const FORA = [
  ['844x390 toque, loja', { w: 844, h: 390, ponteiro: 'coarse', aba: 'loja' }],
  ['janela 390x844 com mouse, loja', { w: 390, h: 844, ponteiro: 'fine', aba: 'loja' }],
  ['820x1180 toque, loja', { w: 820, h: 1180, ponteiro: 'coarse', aba: 'loja' }],
  ['844x390 toque, SOBRE', { w: 844, h: 390, ponteiro: 'coarse', aba: 'sobre' }],
  ['1920x1080, loja', { w: 1920, h: 1080, ponteiro: 'fine', aba: 'loja' }],
  ['390x844 toque, JOGAR', { w: 390, h: 844, ponteiro: 'coarse', aba: 'jogar' }],
];
const todos = (t) => [t.header, ...desc(t.header), t.painel];
const PE = { w: 390, h: 844, ponteiro: 'coarse' };
function rodar(css, quer = '') {
  const falhas = [];
  if (quer !== 'CP2') for (const aba of ['loja', 'comunidade', 'sobre']) for (const volta of [false, true]) for (const w of [744, 390, 360, 344, 320]) for (const lang of ['pt', 'en']) {
    const { erros } = medir(css, { ...PE, w, lang, aba, volta });
    if (erros.length) falhas.push(...erros.map((e) => `CP1 ${w} ${lang} ${aba}${volta ? ' com VOLTAR' : ''}: ${e}`));
    if (quer && falhas.length) return falhas;
  }
  if (quer === 'CP1') return falhas;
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
const PREFIXO = ':root[data-ui="v3"] #main-menu:not([data-hub-tab="jogar"]) #hub-ui ';
const mais = (regra) => (c) => c[LOBBY].replace(/\n\}\n@media \(orientation:portrait\) and \(pointer:coarse\) and \(max-width:359px\)/, (m) => `\n${PREFIXO}${regra}${m}`);
const MUTANTES = {
  'sem-conserto': ['CP1', (c) => semBloco(c)[LOBBY]],
  'sem-quebra': ['CP1', (c) => c[LOBBY].replace('flex-wrap:wrap;align-content:center', 'flex-wrap:nowrap;align-content:center')],
  'abas-roláveis': ['CP1', (c) => c[LOBBY].replace('min-width:0;flex-wrap:wrap;gap:4px 20px', 'min-width:0;overflow-x:auto')],
  'abas-numa-linha': ['CP1', (c) => c[LOBBY].replace('min-width:0;flex-wrap:wrap;gap:4px 20px', 'min-width:0;gap:4px 20px')],
  'carteira-sem-teto': ['CP1', (c) => c[LOBBY].replace('max-width:104px;', '')],
  'carteira-cortada': ['CP1', (c) => c[LOBBY].replace('max-width:104px;', 'max-width:70px;')],
  'conta-larga': ['CP1', (c) => c[LOBBY].replace('max-width:80px;', 'max-width:110px;')],
  'cabecalho-baixo': ['CP1', (c) => c[LOBBY].replace('height:148px;gap', 'height:100px;gap')],
  'painel-sob-topo': ['CP1', (c) => c[LOBBY].replace('.hub-pane:not(#hub-about){top:152px}', '.hub-pane:not(#hub-about){top:126px}')],
  'painel-sob-voltar': ['CP1', (c) => c[LOBBY].replace('.hub-pane:not(#hub-about){top:200px}', '.hub-pane:not(#hub-about){top:152px}')],
  'voltar-sem-altura': ['CP1', (c) => c[LOBBY].replace('.hub-header{height:196px}', '.hub-header{height:148px}')],
  'sobre-desce': ['CP1', (c) => c[LOBBY].replace('.hub-pane:not(#hub-about){top:152px}', '.hub-pane{top:152px}')],
  'sobre-desce-voltar': ['CP1', (c) => c[LOBBY].replace('.hub-pane:not(#hub-about){top:200px}', '.hub-pane{top:200px}')],
  'armario-oculto': ['CP1', mais('.tp-lobby-aba[data-tp-aba="armario"]{display:none}')],
  'armario-invisivel': ['CP1', mais('.tp-lobby-aba[data-tp-aba="armario"]{visibility:hidden}')],
  'mais-oculto': ['CP1', mais('.tp-lobby-mais{display:none}')],
  'voltar-oculto': ['CP1', mais('#hub-social-resume{display:none}')],
  'conta-20px': ['CP1', mais('#hub-account-login{max-width:20px}')],
  'conta-20px-sem-piso': ['CP1', mais('#hub-account-login{width:20px;min-width:0}')],
  'rec-20px': ['CP1', mais('#hub-record{width:20px}')],
  'mais-10px': ['CP1', mais('#tp-lobby-mais{width:10px;min-width:0}')],
  'mais-10px-com-piso': ['CP1', mais('#tp-lobby-mais{width:10px}')],
  'aba-altura-20': ['CP1', mais('.tp-lobby-aba{height:20px;min-height:0}')],
  'aba-piso-20': ['CP1', mais('.tp-lobby-aba{min-height:20px}')],
  'letra-aba-30': ['CP1', mais('.tp-lobby-aba{font-size:30px}')],
  'aba-padding-20': ['CP1', mais('.tp-lobby-aba{padding:0 20px}')],
  'carteira-letra-24': ['CP1', mais('#hub-treta-wallet>b{font-size:24px}')],
  'conta-corta-continuar': ['CP1', mais('#hub-account-login{max-width:64px}')],
  'sem-ajustes-no-mais': ['CP1', mais('.tp-lobby-mais__item[data-tp-mais="ajustes"]{display:none}')],
  'online-volta': ['CP1', mais('.hub-online{display:inline-flex}')],
  'perfil-volta': ['CP1', mais('#hub-view-profile{display:block}')],
  'painel-baixo-900': ['CP1', mais('.hub-pane:not(#hub-about){top:900px}')],
  'estreito-sem-ajuste': ['CP1', (c) => c[LOBBY].replace('(max-width:359px)', '(max-width:300px)')],
  'tablet-vaza': ['CP2', (c) => c[LOBBY].replace(CAB, '(orientation:portrait) and (pointer:coarse)')],
  'vaza-jogar': ['CP2', (c) => c[LOBBY].replaceAll('#main-menu:not([data-hub-tab="jogar"]) #hub-ui', '#main-menu #hub-ui')],
  'vaza-mouse': ['CP2', (c) => c[LOBBY].replace(CAB, '(orientation:portrait) and (max-width:760px)')],
  'vaza-deitado': ['CP2', (c) => c[LOBBY].replace(CAB, '(pointer:coarse)')],
};
const falhas = rodar(original);
if (process.argv.includes('--linhas')) console.log(JSON.stringify(medir(original, { ...PE, aba: 'loja' }).linhas));
if (falhas.length) { console.log(`CABEÇALHO EM PÉ: VERMELHO (${falhas.length})\n  ${falhas.join('\n  ')}`); process.exit(1); }
console.log('CABEÇALHO EM PÉ: VERDE · 320 a 744 px: botões inteiros, com 44 px, e painel logo abaixo do topo, outros casos iguais');
if (process.argv.includes('--mutantes')) {
  let ruim = 0;
  for (const [nome, [quer, f]] of Object.entries(MUTANTES)) {
    const lobby = f(original);
    if (lobby === original[LOBBY]) throw new Error(`MUTANTE NÃO APLICOU: ${nome}`);
    const r = rodar({ ...original, [LOBBY]: lobby }, quer), ok = r.some((x) => x.startsWith(quer));
    if (!ok) ruim++;
    console.log(`  ${ok ? 'morreu' : 'SOBREVIVEU'} ${nome}: ${r[0] || 'nenhuma falha'}`);
  }
  process.exit(ruim ? 1 : 0);
}
