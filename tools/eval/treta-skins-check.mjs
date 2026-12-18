// Os GLBs Mint originais só tinham Idle. Ausência de combate ou pesos de mão
// não pode passar como skin jogável. Mutação opera numa cópia em memória.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {TRETA_SKINS,TRETA_COIN_ART} from '../../public/js/treta-catalog.js';
import {readGLB,accessor} from './tp-mount-probe.mjs';
import {carregarPalco,medirPalco} from './treta-stage-node.mjs';
const manifest=JSON.parse(fs.readFileSync('public/models/skins/manifest.json'));
if(process.argv.includes('--mutations')){
 for(const [id,message] of [['sem-combate','clipe shoot ausente'],['sem-flexao','osso Curl_R ausente'],['vitrine-parada','vitrine parada'],['palco-antigo','palco parado'],['palco-primeiro-clipe','palco parado'],['palco-sem-mixer','palco parado'],['moeda-sem-giro','moeda: palco parado'],['palco-sem-quadro','palco sem quadro'],['vitrine-uma-vez','palco parado'],['moeda-pausada','moeda: palco parado'],['palco-vazio','palco vazio'],['palco-invisivel','palco vazio'],['ossos-congelados','palco parado'],['relogio-parado','palco parado'],['sem-canvas','palco fora da página'],['movimento-invertido','palco parado'],['ignora-reducao','movimento reduzido ignorado'],['canvas-removido','palco fora da página'],['oculto-descarta','carga em aba oculta'],['gira-reduzido','movimento reduzido ignorado'],['oculto-destaca','carga em aba oculta'],['descarte-limpa-host','vitrine reaberta'],['ultimo-assume-host','vitrine reaberta']]){
  const r=spawnSync(process.execPath,[new URL(import.meta.url).pathname,`--mutante=${id}`],{encoding:'utf8'});
  assert(r.status!==0 && r.stderr.includes(message),`Mutante ${id} não foi detectado pelo contrato esperado`);
 }
 console.log('PASS: 23/23 mutações de asset e vitrine detectadas');process.exit(0);
}
const mutation=process.argv.find(a=>a.startsWith('--mutante='))?.split('=')[1];
let mutated=false;
// vitrine-parada: a escolha volta a aceitar o showroomIdle de um quadro só
const fonteClipe=fs.readFileSync('public/js/treta-stage-clipe.js','utf8');
const parada=fonteClipe.replace("=== (coin ? 'CoinSpin' : 'showroomIdle') && vivo(c))","=== (coin ? 'CoinSpin' : 'showroomIdle'))");
if(mutation==='vitrine-parada'){assert(parada!==fonteClipe,'MUTANTE NÃO APLICOU');mutated=true;}
// palco-*: o treta-stage.js real roda no Node; um palco que toca clipe parado reprova pela medição
const antigo="const spin=gltf.animations.find(c=>c.name===(this.coin?'CoinSpin':'showroomIdle')) || gltf.animations.find(c=>/idle|spin/i.test(c.name)) || gltf.animations[0];";
const fontePalco=fs.readFileSync('public/js/treta-stage.js','utf8');
const palcos={'palco-antigo':['const spin=clipeDaVitrine(gltf.animations,this.coin);',antigo],'palco-primeiro-clipe':['}else mixer.clipAction(spin).play();','}else mixer.clipAction(this.coin?spin:gltf.animations[0]).play();'],
 'palco-sem-mixer':['else for(const mixer of this.mixers)mixer.update(delta);','else if(this.coin)for(const mixer of this.mixers)mixer.update(delta);'],
 'moeda-sem-giro':['action.stop();mixer.clipAction(spin).play();','action.stop();'],
 'palco-sem-quadro':['this.renderer.render(this.scene,this.camera);});','});'],
 'vitrine-uma-vez':['}else mixer.clipAction(spin).play();','}else{const a=mixer.clipAction(spin);a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;a.play();}'],
 'moeda-pausada':['action.stop();mixer.clipAction(spin).play();','action.stop();mixer.clipAction(spin).play();mixer.timeScale=0;'],
 'palco-vazio':['this.model=new THREE.Group();this.scene.add(this.model);','this.model=new THREE.Group();'],
 'palco-invisivel':['this.model=new THREE.Group();this.scene.add(this.model);','this.model=new THREE.Group();this.scene.add(this.model);this.model.visible=false;'],
 'ossos-congelados':['if(!this.coin)mixer.update(0);','if(!this.coin){mixer.update(0);asset.updateMatrixWorld(true);asset.traverse(o=>{if(o.isBone)o.matrixAutoUpdate=false;});}'],
 'relogio-parado':['this.clock=new THREE.Clock();','this.clock=new THREE.Clock(false);'],
 'sem-canvas':['host.append(this.renderer.domElement);',''],
 'movimento-invertido':["'(prefers-reduced-motion: reduce)'","'(prefers-reduced-motion: no-preference)'"],
 'ignora-reducao':["this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;",'this.reduced=false;'],
 'canvas-removido':['getSize(new THREE.Vector3());this.resize();','getSize(new THREE.Vector3());this.resize();this.renderer.domElement.remove();'],
 'oculto-descarta':['if(this.disposed){this.disposeModel(gltf.scene);return;}','if(this.disposed||document.hidden){this.disposeModel(gltf.scene);return;}'],
 'gira-reduzido':['if(this.model && !this.reduced){if(!this.coin)this.model.rotation.y+=delta*.25;','if(this.model && !this.coin)this.model.rotation.y+=delta*.25;if(this.model && !this.reduced){'],
 'oculto-destaca':['getSize(new THREE.Vector3());this.resize();','getSize(new THREE.Vector3());this.resize();if(document.hidden)this.renderer.domElement.remove();'],
 'descarte-limpa-host':['this.renderer.forceContextLoss();this.renderer.domElement.remove();',"this.renderer.forceContextLoss();this.host.textContent='';"],
 'ultimo-assume-host':['getSize(new THREE.Vector3());this.resize();','getSize(new THREE.Vector3());this.resize();this.host.replaceChildren(this.renderer.domElement);']};
let fonteMutada=null;
if(palcos[mutation]){fonteMutada=fontePalco.replace(...palcos[mutation]);assert(fonteMutada!==fontePalco,'MUTANTE NÃO APLICOU');mutated=true;}
const TretaStage=await carregarPalco(fonteMutada);
const {clipeDaVitrine}=await import(mutation==='vitrine-parada'?'data:text/javascript,'+encodeURIComponent(parada):'../../public/js/treta-stage-clipe.js');
const states=['idle','walk','run','shoot','death','crouch','crouchwalk','jump'];
let bytes=0,vertices=0;const paradas=[];
for(const spec of TRETA_SKINS){
 const entry=manifest.skins[spec.id];assert(entry,`${spec.id}: manifest ausente`);
 assert.equal(entry.character,spec.character,`${spec.id}: personagem trocado`);
 assert(/^\/models\/skins\/[a-z0-9-]+\.glb$/.test(entry.model),`${spec.id}: caminho inválido`);
 const file=`public${entry.model}`,data=fs.readFileSync(file);
 assert.equal(createHash('sha256').update(data).digest('hex'),entry.sha256,`${spec.id}: hash divergente; regenere manifest`);
 assert(fs.statSync(`public${entry.poster}`).size>1000,`${spec.id}: poster real ausente`);
 assert(data.length<1500000,`${spec.id}: GLB excede orçamento de 1.5 MB`);bytes+=data.length;
 const g=readGLB(file),j=g.json;
 if(mutation && !mutated){
  if(mutation==='sem-combate'){const n=j.animations.length;j.animations=j.animations.filter(a=>a.name!=='shoot');assert(j.animations.length<n,'MUTANTE NÃO APLICOU');}
  else if(mutation==='sem-flexao'){const joint=j.skins[0].joints.find(i=>j.nodes[i].name==='Curl_R');assert(joint!==undefined,'MUTANTE NÃO APLICOU');j.nodes[joint].name='BrokenGrip';}
  else throw new Error('Mutante desconhecido');mutated=true;
 }
 const names=new Set(j.animations.map(a=>a.name));
 for(const state of [...states,'showroomIdle'])assert(names.has(state),`${spec.id}: clipe ${state} ausente; retarget necessário`);
 const clips=j.animations.map(a=>({name:a.name,duration:Math.max(...a.samplers.map(x=>accessor(g,x.input).at(-1)))}));
 const vitrine=clipeDaVitrine(clips);
 assert(vitrine.duration>.2,`${spec.id}: vitrine parada (${vitrine.name} com ${vitrine.duration.toFixed(3)} s)`);
 if(clipeDaVitrine(clips)!==clips.find(c=>c.name==='showroomIdle'))paradas.push(spec.id);
 const palco=await medirPalco(TretaStage,entry.model);
 assert(palco.quadros>=palco.passos,`${spec.id}: palco sem quadro (${palco.quadros} quadros em ${palco.passos} passos)`);
 assert(palco.malhas>0,`${spec.id}: palco vazio (${palco.malhas} malhas visíveis)`);
 assert(palco.canvasNoHost,`${spec.id}: palco fora da página (canvas do renderer fora do host no fim da janela)`);
 assert(palco.ossosMexeram>=8,`${spec.id}: palco parado (${palco.clipes.join(', ')}, ${palco.ossosMexeram}/${palco.ossos} ossos mexeram)`);
 for(const skin of j.skins){
  const joints=skin.joints.map(i=>j.nodes[i].name);
  assert.equal(joints.length,26,`${spec.id}: rig não é o derivado esperado`);
  for(const name of ['Head','Hips','RightHand','LeftHand','Curl_R','Curl_L'])assert(joints.includes(name),`${spec.id}: osso ${name} ausente`);
  const weightsByJoint=new Array(joints.length).fill(0);
  for(const node of j.nodes.filter(n=>n.skin===j.skins.indexOf(skin)))for(const p of j.meshes[node.mesh].primitives){
   const ids=accessor(g,p.attributes.JOINTS_0),weights=accessor(g,p.attributes.WEIGHTS_0);vertices+=weights.length/4;
   for(let i=0;i<weights.length;i+=4){
    let total=0;for(let k=0;k<4;k++){assert(ids[i+k]<joints.length,`${spec.id}: joint inválido`);assert(weights[i+k]>=0,`${spec.id}: peso negativo`);total+=weights[i+k];weightsByJoint[ids[i+k]]+=weights[i+k];}
    assert(Math.abs(total-1)<.001,`${spec.id}: pesos não normalizados`);
   }
  }
  for(const curl of ['Curl_R','Curl_L'])assert(weightsByJoint[joints.indexOf(curl)]>10,`${spec.id}: ${curl} sem geometria ponderada`);
 }
 for(const state of states){
  const anim=j.animations.find(a=>a.name===state);assert(anim.channels.length>20,`${spec.id}: ${state} incompleto`);
  const times=accessor(g,anim.samplers[0].input);assert(times.at(-1)>.2,`${spec.id}: ${state} sem duração`);
 }
}
for(const opcoes of [{coin:true},{coin:true,celebrate:true}]){
 const palco=await medirPalco(TretaStage,TRETA_COIN_ART.model,opcoes);
 assert(palco.quadros>=palco.passos,`moeda: palco sem quadro (${palco.quadros} quadros em ${palco.passos} passos)`);
 assert(palco.malhas>0,`moeda: palco vazio (${palco.malhas} malhas visíveis)`);
 assert(palco.canvasNoHost,`moeda: palco fora da página (canvas do renderer fora do host no fim da janela)`);
 assert(palco.nosMexeram>=1 && palco.clipes.length>0 && palco.clipes.every(c=>c.startsWith('CoinSpin')),`moeda: palco parado (${JSON.stringify(opcoes)}: ${palco.clipes.join(', ')})`);
}
// com prefers-reduced-motion: reduce, o palco desenha a skin e a moeda sem mexer nada, nem girar
for(const [nome,model,opcoes] of [[TRETA_SKINS[0].id,manifest.skins[TRETA_SKINS[0].id].model,{}],['moeda',TRETA_COIN_ART.model,{coin:true}]]){
 const palco=await medirPalco(TretaStage,model,opcoes,{reduzido:true});
 assert(palco.quadros>=palco.passos && palco.malhas>0 && palco.canvasNoHost,`${nome}: palco reduzido não desenha (${palco.quadros} quadros, ${palco.malhas} malhas)`);
 assert(palco.nosMexeram===0 && palco.giro<1e-3,`${nome}: movimento reduzido ignorado (${palco.nosMexeram} nós mexeram, giro ${palco.giro.toFixed(3)} rad)`);
}
// a carga que termina com a aba oculta ainda monta o modelo; ao voltar, a vitrine desenha e mexe
for(const [nome,model,opcoes] of [[TRETA_SKINS[0].id,manifest.skins[TRETA_SKINS[0].id].model,{}],['moeda',TRETA_COIN_ART.model,{coin:true}]]){
 const palco=await medirPalco(TretaStage,model,opcoes,{ocultoNaCarga:true});
 assert(palco.malhas>0 && palco.nosMexeram>=1 && palco.quadros>=palco.passos && palco.canvasNoHost,`${nome}: carga em aba oculta deixou a vitrine vazia, parada ou fora da página (${palco.malhas} malhas, ${palco.nosMexeram} nós mexeram, canvas no host: ${palco.canvasNoHost})`);
}
// vitrine fechada e reaberta durante a carga: o descarte do palco antigo não apaga o novo
// as duas cargas terminam em qualquer ordem: a antiga antes ou depois da nova
for(const ordem of ['antigo-primeiro','antigo-por-ultimo'])for(const [nome,model,opcoes] of [[TRETA_SKINS[0].id,manifest.skins[TRETA_SKINS[0].id].model,{}],['moeda',TRETA_COIN_ART.model,{coin:true}]]){
 const palco=await medirPalco(TretaStage,model,opcoes,{reaberto:ordem});
 assert(palco.malhas>0 && palco.nosMexeram>=1 && palco.quadros>=palco.passos && palco.canvasNoHost,`${nome} (${ordem}): vitrine reaberta ficou vazia, parada ou fora da página (${palco.malhas} malhas, ${palco.nosMexeram} nós mexeram, canvas no host: ${palco.canvasNoHost})`);
}
assert(!mutation || mutated,'MUTANTE NÃO APLICOU');
console.log(`PASS: ${TRETA_SKINS.length} assets, ${vertices} vértices, ${(bytes/1e6).toFixed(2)} MB; clips, pesos, rig, hashes e posters`);
console.log(`vitrine: ${TRETA_SKINS.length-paradas.length} com showroomIdle animado, ${paradas.length} caem no idle por showroomIdle parado: ${paradas.join(', ')}`);
