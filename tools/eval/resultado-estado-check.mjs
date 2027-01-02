import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { provaMutantes } from './lib/prova-mutantes.mjs';

provaMutantes(import.meta.url, { 'sem-empate': /^✗ resultado draw: renderização/, 'espaco-clica': /^✗ Espaço em botão com foco automático/ });
process.on('uncaughtException', (e) => { console.log(`✗ ${e.message.split('\n')[0]}`); process.exit(1); });

let fonte = readFileSync(new URL('../../public/js/tp/resultado.js', import.meta.url), 'utf8');
if (process.argv.includes('--mutante=sem-empate')) fonte = fonte.replace(" || fim.classList.contains('draw')", '');
if (process.argv.includes('--mutante=espaco-clica')) {
  const mudo = fonte.replace("'autoFoco' in alvo.dataset) e.preventDefault()", "'autoFoco' in alvo.dataset) {}");
  assert.notEqual(mudo, fonte, 'mutante espaco-clica não aplicou');
  fonte = mudo;
}
const trecho = fonte.match(/new MutationObserver\(\(\) => \{([\s\S]*?)\}\)\.observe\(fim,/);
assert.ok(trecho, 'observador real do fim da partida encontrado');
for (const [classes, esperado] of [['win', true], ['lose', true], ['draw', true], ['hidden draw', false], ['', false]]) {
  let pintou = false, encerrou = false;
  const raiz = { hidden: false }, fim = { dataset: {}, classList: { contains: (v) => classes.split(' ').includes(v) } };
  runInNewContext(trecho[1], { fim, raiz, pintar: () => { pintou = true; }, encerrar: () => { encerrou = true; } });
  assert.equal(pintou, esperado, `resultado ${classes || 'sem resultado'}: renderização`);
  assert.equal(encerrou, !esperado, `resultado ${classes || 'sem resultado'}: encerramento`);
  assert.equal(raiz.hidden, !esperado, `resultado ${classes || 'sem resultado'}: visibilidade`);
}
console.log('Resultado: vitória, derrota e empate renderizam; tela oculta encerra.');
const partilha = fonte.match(/const texto = (tr\([^;]+);/);
assert.ok(partilha, 'mensagem real de compartilhamento encontrada');
const textoEmpate = runInNewContext(partilha[1], { tr: (s) => s, fim: { classList: { contains: (v) => v === 'draw' } } });
assert.match(textoEmpate, /Empate/, 'compartilhar empate não anuncia derrota');

/* Quem pulava no fim da partida online saía da sala: o Espaço clicava no Lobby, que recebe foco sozinho. */
const pulo = fonte.match(/const pulo = (\(e\) => \{[\s\S]*?\n  \});/);
assert.ok(pulo && /addEventListener\('keyup', pulo, true\)/.test(fonte) && /addEventListener\('keydown', \(e\) => \{[\s\S]*?\n    pulo\(e\);/.test(fonte), 'tratamento do Espaço encontrado e ligado');
for (const [tecla, sozinho, dentro, barra] of [[' ', true, true, true], ['Enter', true, true, false], [' ', false, true, false], [' ', true, false, false]]) {
  const botao = { dataset: sozinho ? { autoFoco: '' } : {} };
  let barrou = false;
  runInNewContext(`(${pulo[1]})`, { document: { activeElement: botao }, raiz: { contains: () => dentro } })({ key: tecla, preventDefault: () => { barrou = true; } });
  assert.equal(barrou, barra, `${tecla === ' ' ? 'Espaço' : tecla} em botão com foco ${sozinho ? 'automático' : 'escolhido'}`);
}
console.log('Placar: Espaço só clica em botão que a pessoa escolheu; Enter continua valendo.');
