// Executa montagem e atualização reais do HUD TP; não substitui QA no navegador.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
let source=readFileSync(new URL('../../public/js/tp/hud.js',import.meta.url),'utf8');
let painel=readFileSync(new URL('../../src/pages/index.astro',import.meta.url),'utf8');
const mutant=process.argv.find(a=>a.startsWith('--mutante='))?.split('=')[1];
const edits={
  'painel-camera-b':['<span>N</span><span>Alternar câmera</span>','<span>B</span><span>Alternar câmera</span>'],
  'tp-chip-b':['|| CAMERA.first)} · N`','|| CAMERA.first)} · B`'],
};
if(process.argv.includes('--mutantes')){
  for(const [name,clauses] of Object.entries({
    'painel-camera-b':['Painel CONTROLES: câmera no N, loja no B'],
    'tp-chip-b':['first','third','shoulder'].map(mode=>'TP chip atualizado anuncia N: '+mode),
  })){
    const r=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--mutante='+name],{encoding:'utf8'});
    assert.equal(r.status,1,name);assert.ok(r.stdout.includes('Mutação aplicada: '+name),'mutação aplicada: '+name);
    const failed=r.stderr.split('\n').filter(line=>line.startsWith('FAIL '));
    assert.equal(failed.length,clauses.length,name);
    for(const clause of clauses)assert.ok(failed.some(line=>line.startsWith('FAIL '+clause+':')),clause);
    console.log('PASS mutante aplicado e cláusula esperada: '+name);
  }
  process.exit(0);
}
if(mutant){const e=edits[mutant];assert.ok(e);assert.equal((source+painel).split(e[0]).length,2);source=source.replace(...e);painel=painel.replace(...e);console.log('Mutação aplicada: '+mutant);}
const element=(tag,cls,txt)=>({tagName:tag,className:cls||'',dataset:{},children:[],own:txt||'',
  append(...items){this.children.push(...items);},prepend(...items){this.children.unshift(...items);},
  get textContent(){return this.own+this.children.map(c=>c.textContent).join('');},
  set textContent(v){this.own=v;this.children=[];},
});
const hud=element('div'),actions=element('div'),chip=element('span');
const context=vm.createContext({
  el:element,tr:x=>x,$:id=>id==='hud-actions'?actions:null,
  document:{createTextNode:txt=>element('text','',txt),querySelector:()=>chip},
});
const a=source.indexOf('function montarHud(hud) {'),b=source.indexOf('function atualizarAbates()',a);
assert.ok(a>=0&&b>a);
vm.runInContext(source.slice(a,b),context);
context.hud=hud;context.g={camView:'first'};
let failures=0;
const check=(name,fn)=>{try{fn();console.log('PASS '+name);}catch(e){failures++;console.error('FAIL '+name+': '+e.message);}};
// A lista de teclas saiu do HUD em 23/12/2026 e mora só no painel da pausa.
check('Painel CONTROLES: câmera no N, loja no B',()=>{
  assert.deepEqual(painel.match(/<span>[^<]*<\/span><span>(?:Alternar câmera|Comprar)<\/span>/g),
    ['<span>B</span><span>Comprar</span>','<span>N</span><span>Alternar câmera</span>']);
});
vm.runInContext('montarHud(hud)',context);
for(const mode of ['first','third','shoulder'])check('TP chip atualizado anuncia N: '+mode,()=>{
  context.g.camView=mode;vm.runInContext('atualizarCamera(g)',context);
  assert.match(chip.textContent,/ · N$/);assert.doesNotMatch(chip.textContent,/ · B$/);
});
process.exitCode=failures?1:0;
