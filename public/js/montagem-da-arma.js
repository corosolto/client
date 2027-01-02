/* Como a arma em 1ª pessoa nasce: a lente, a luz própria, as malhas e a pose de mira.
   Quem a move a cada quadro é arma-na-mao.js. */
import * as THREE from 'three';
import { AUTHORED_VM_ENABLED, createAuthoredViewModels } from './authoredvm.js';
import { byId } from './characters.js';
import { maosFpSuportadas } from './data/fp-maos.js';
import { gloveSkinStyle } from './data/glove-skin-definitions.js';
import { factionColor } from './factions.js';
import { buildFPArms, FP_OFF } from './fparms.js';
import { FX_CLARAO } from './game.js';
import { KnifeMeleeViewModel } from './meleevm.js';
import { RecoilAxis, ViewModelRig } from './springs.js';
import { VM_FRAME } from './vmattach.js';
import { ONE_HANDED, WEAPON_IDS, gripPoints, hasWeapon, preloadWeapons, weaponCFG, weaponModel } from './weapons.js';

const QS = new URLSearchParams(location.search);
const NODE_RUNTIME = typeof process !== 'undefined' && Boolean(process.versions?.node);
/* KILL-SWITCH DA RODADA DE MATERIAL: ?vmmat=legacy devolve, de uma vez, o clamp
   `min(metalness, 0.55)` do viewmodel E o orçamento fixo de 7,60 unidades de luz da vmScene.
   Está aqui em cima, num lugar só, porque as duas coisas são UMA correção (ver o bloco do
   `fixVmMaterials`): a arma ficou branca porque o material perdeu metalicidade E porque a
   luz era 2,7× a do mapa. Desfazer uma sem a outra troca um defeito por outro. A conta que
   justifica a troca é analítica (tools/eval/mat_shade.py) e não passou por GPU nenhuma —
   esta querystring é a saída honesta caso a GPU do dono discorde da conta. */
const VM_MAT_LEGACY = QS.get('vmmat') === 'legacy';
// FOV da vmCamera com HORIZONTAL constante (GAUNTLET 2.0 — bug 3:2): referência 16:9
// (fov vertical 70). Em telas mais altas (MacBook 3024×1964 ≈ 1.54:1) o FOV horizontal
// encolhia e o VM invadia a tela; aqui o vertical abre p/ compensar — em 16:9 retorna
// exatamente 70 (comportamento de referência inalterado).
// GUNFEEL: V0 70→62. O viewmodel do CS2/Valorant é MAIS FECHADO que o mundo — lente
// fechada = menos distorção de perspectiva na borda do quadro (é ela que abria o
// antebraço em "tubo"). Par NEUTRO em tamanho aparente com VM_SHRINK 0.72→0.62:
//   (0.62/1.0683) ÷ (0.72/1.2448) = 1.003   [H = tan(V0/2)·16/9 = meia-tangente
// HORIZONTAL, constante em qualquer aspecto por construção desta função]
// — a arma NÃO cresce na tela, a regra do dono continua valendo. O que a lente fechada
// muda é só o MAPEAMENTO: um ponto a x/|z| fixo anda ~+3,3%W p/ a direita e ~+4%H p/
// baixo — e é exatamente esse deslocamento que leva a borda esquerda do VM da AK de
// 0,600 (baseline, à esquerda da régua CS2) para 0,634 (dentro de 0,62–0,65).
// CORREÇÃO R2: a doc dizia 0.64, o código sempre teve 0.62. ?vmwide=1 reverte o PAR
// inteiro (70 + 0.72) — nunca mexa em um sem o outro, senão a arma cresce/encolhe.
/* ===== ENQUADRAMENTO DO VIEWMODEL — look Quake 4 / UT / Halo =====
   Diagnóstico (refs do dono: Quake 4, Halo Infinite, UT): nas refs a câmera olha POR TRÁS
   e AO LONGO da arma — traseira grande, boca pequena, cano convergindo pro centro, peça
   deformada por perspectiva. O nosso frame mostrava a arma de FLANCO (espessura uniforme
   da coronha à boca, dava pra ler o nome na madeira da SVD) = retrato de catálogo.
   A causa NÃO era ângulo (o cano já está paralelo à mira, rotation.set(0,0,roll) — regra
   dura) e sim DISTÂNCIA + LENTE: arma longe do olho com lente fechada = projeção quase
   ortográfica. O remédio é o oposto da receita CS2/Valorant: lente ABERTA, arma PERTO,
   coronha CORTADA pela borda direita.
   (O bloco ?vmlook=quake|halo|cs que morava aqui foi REMOVIDO: editava o pipeline Tripo,
   morto desde que o padrão é MINT_VM — os presets renderizavam idênticos no caminho ativo
   e só enganavam. O tuning real acontece nos 5 knobs abaixo + VM_FRAME do vmattach.js.)

   5 KNOBS por querystring (defaults = o valor de produção):
     ?vmfov=N   lente do VM em graus (V0 em 16:9). O item nº1 do look: lente aberta =
                perspectiva forte = traseira grande e boca pequena (razão de escorço ≥1,8).
     ?vmzmul=N  multiplica o recuo de tamanho aparente do Zg (<1 aproxima a arma do olho).
     ?vmnearx=N trava de borda (fração da meia-largura). >1 deixa a coronha SAIR pelo
                canto — em Quake 4/UT a traseira é cortada pela borda, é assinatura do look.
     ?vmtanh=N  sobrescreve o tanH de TODAS as classes (compensa a lente aberta puxando a
                arma pro centro; sem isso ela cai em cima da mira).
     ?vmtanb=N  sobrescreve o tanBarrel (ângulo do cano abaixo do eixo, na tela).
   Mexa nos cinco JUNTOS: isolado, cada um piora (só abrir FOV joga a arma pro meio; só
   aproximar estoura a coronha; só subir tanH com lente fechada manda a arma pra fora). */
/* Lente base do VM em 16:9. Histórico: 70 → 62 → 64 (CS2/Valorant) → 92 (Quake 4, rejeitado
   pelo dono no A/B) → 80 (look CS 1.6 "escolhido no olho") → 42 (RODADA DA REFERÊNCIA MEDIDA).
   POR QUE 80 ERA A CAUSA RAIZ DO "a arma está 2 a 4× menor": V0=80 em 16:9 dá meia-tangente
   HORIZONTAL 1,4917, ou seja 112° de FOV horizontal no viewmodel. O tamanho angular da arma é
   S·L/(Zg·2H) e o teto GEOMÉTRICO dele é L/(back·2H) — o `back` (coronha atrás do grip) não
   deixa o grip se aproximar mais que isso sem a coronha atravessar a lente (VM8). Com H=1,49
   esse teto era ~8,5% de área para a AK, contra os 8,11-13,09% MEDIDOS na referência
   (tools/eval/ref-measure.py sobre references/viewmodel/): a faixa da VM5 era inalcançável
   para 26/26 armas por LENTE, não por tuning. Nenhum valor de vmScale/recuoZ/minz/zMul
   resolve — a busca está em tools/eval/vm-solve.mjs (Hde(), busca em 2 estágios).
   V0=42 dá H=0,6824 (68° horizontal). Medido depois da troca, no vm_mint_audit.json:
   AK 11,7% de área (ref 8,11 piso / M4 9,78 / Vandal 13,09), boca em 0,572 (ref 0,513-0,598),
   borda esquerda 0,591 (ref 0,520-0,565), eixo 30,6° (ref CS 27,3° e 34,8°).
   Par do tanH 0,20 e do tanBarrel 0,22 do VM_FRAME — os três SÓ funcionam juntos (ver o
   bloco de ?vmfov/?vmtanh/?vmtanb acima). */
const VM_FOV_DEFAULT = 42;
const VM_KNOB = (() => {
  const q = new URLSearchParams(location.search);
  const num = (k) => { const v = q.get(k); return (v !== null && v !== '' && !isNaN(+v)) ? +v : null; };
  // ?vmpitch= / ?vmyaw= (RODADA DO GRIP + PITCH): inclinação própria da arma em GRAUS,
  // sobrescrevendo TODAS as classes de uma vez — mesmo espírito do ?vmtanh=. Em graus e não
  // em rad porque este knob é para olhar na tela e comparar com a foto, não para a matemática.
  // ?vmroll= completa o trio: roll é a inclinação LATERAL da arma (girar em torno do cano),
  // que é o "tá muito inclinada pro lado" — pitch/yaw sozinhos não a alcançavam.
  return { zmul: num('vmzmul'), nearx: num('vmnearx'), tanh: num('vmtanh'), tanb: num('vmtanb'),
    pitch: num('vmpitch'), yaw: num('vmyaw'), roll: num('vmroll') };
})();
export function vmFovForAspect(aspect) {
  const _q = new URLSearchParams(location.search);
  // FOV base do viewmodel (V0 vale em 16:9; a função mantém a meia-tangente HORIZONTAL
  // constante em qualquer aspecto). Tunável ao vivo com ?vmfov=N.
  const REF = 16 / 9, V0 = (_q.get('vmfov') ? +_q.get('vmfov') : (_q.get('vmwide') === '1' ? 70 : VM_FOV_DEFAULT)) * Math.PI / 180;
  const halfH = Math.atan(Math.tan(V0 / 2) * REF);
  return 2 * Math.atan(Math.tan(halfH) / aspect) * 180 / Math.PI;
}
/* ===================== G3-R1: VIEWMODEL = OS 26 GLBs DA MINT =====================
   A 1ª pessoa usava um pipeline PRÓPRIO — 8 GLBs-herói da Tripo (arms_*.glb, 18 MB cada)
   + um kit de textura-variante e attachments procedurais sobre ~5 malhas base. Resultado
   medido: 26 armas viravam 8 identidades + 5 bases, que é exatamente a reclamação do dono
   ("várias armas têm visuais iguais, perderam a identidade dos models do mint.gg"). A 3ª
   pessoa e o chão, enquanto isso, sempre usaram os 26 GLBs da Mint — um por arma, com
   identidade própria e com len/rot/gripZ JÁ MEDIDOS em weapons.js.
   Existe UM caminho só para as 26 armas: GLB da Mint + braços FP (buildFPArms) + IK no
   grip real (poseToWeapon). O pipeline Tripo viveu atrás do kill-switch ?tripovm=1 para
   A/B e foi REMOVIDO em 07/08/2026 (pedido do dono): 154 MB de public/models/fpvm no
   repo/deploy sem nenhum jogador baixar. Foram juntos: SNIPER_VM/RIFLE_VM/PISTOL_VM/
   SHOTGUN_VM, DED_VM, staticVmKey, vmPreloadClasses, _buildStaticVmClass,
   _ensureStaticVm, _rebuildStaticVmClass e o bloco ?tvm=1. O histórico está no git. */

export class MontagemDaArma {
  // IBL: env map procedural HDR-ish (equirect 512×256 em FLOAT) -> scene.environment.
  // ANTES: um gradiente sRGB 16×128 hardcoded. Como canvas é 8 bits, o "sol" não podia
  // passar de 1.0 linear — nenhum material tinha reflexo especular com range, e a mesma
  // faixa dusk servia pros 4 mapas (meio-dia de Brasília com céu de pôr do sol).
  // AGORA: DataTexture FloatType, então o disco solar vale ~55 em linear (HDR de verdade)
  // e o PMREM gera os mips de rugosidade com highlight que sobrevive ao tonemap. Modelo:
  // gradiente zênite→horizonte + glow de Mie ao redor do sol + disco + chão com albedo +
  // haze no horizonte. Direção/cor do sol vêm do próprio DirectionalLight do mapa
  // (this.world.sun), então cada mapa ganha o SEU céu. Isso melhora TODOS os materiais
  // PBR de uma vez (é o único ambiente que o jogo tem além do hemi).
  // Intensidade exposta em ?env=<mult> (default 1.0); ?env=0 volta pro ambiente só-hemi.
  _buildEnv() {
    try {
      const mult = (() => { const v = parseFloat(new URLSearchParams(location.search).get('env')); return isFinite(v) ? v : 1.0; })();
      if (mult <= 0) { this.scene.environment = null; this._vmEnv = null; return; }
      const W = 512, H = 256;
      const sun = this.world && this.world.sun;
      const sd = new THREE.Vector3(0.35, 0.75, -0.25);
      if (sun && sun.position && sun.position.lengthSq() > 0.001) sd.copy(sun.position).normalize();
      const sc = new THREE.Color(sun ? sun.color.getHex() : 0xffe8c8);
      // energia do céu acompanha (de leve) a intensidade do sol do mapa: mapa de fim de
      // tarde não recebe o mesmo ambiente de um meio-dia.
      const sunI = Math.min(3.2, Math.max(0.6, sun ? sun.intensity : 1.6));
      const skyE = mult * (0.62 + 0.14 * sunI);
      const zen = [0.075, 0.16, 0.36], hor = [0.55, 0.62, 0.72];   // linear (sRGB primaries)
      const gnd = [0.085, 0.078, 0.066];                            // albedo do chão * bounce
      const data = new Float32Array(W * H * 4);
      for (let j = 0; j < H; j++) {
        const v = (j + 0.5) / H, phi = (v - 0.5) * Math.PI;
        const sy = Math.sin(phi), cy = Math.cos(phi);
        for (let i = 0; i < W; i++) {
          const u = (i + 0.5) / W, th = (u - 0.5) * Math.PI * 2;
          const dx = cy * Math.cos(th), dz = cy * Math.sin(th);
          const cosS = dx * sd.x + sy * sd.y + dz * sd.z;
          let r, g2, b;
          if (sy >= 0) {
            const t = Math.pow(1 - sy, 5);                       // zênite -> horizonte
            r = zen[0] + (hor[0] - zen[0]) * t;
            g2 = zen[1] + (hor[1] - zen[1]) * t;
            b = zen[2] + (hor[2] - zen[2]) * t;
            const mie = Math.pow(Math.max(cosS, 0), 6) * 0.45 + Math.pow(Math.max(cosS, 0), 48) * 1.1;
            r += mie * sc.r; g2 += mie * sc.g * 0.92; b += mie * sc.b * 0.72;
            if (cosS > 0.99965) { r += 55 * sc.r; g2 += 55 * sc.g; b += 55 * sc.b; }   // disco (~1.5°)
          } else {
            // chão: albedo * irradiância do céu, clareando no horizonte (haze/poeira)
            const t = Math.pow(1 + sy, 8);
            r = gnd[0] * (1 + 3.2 * t); g2 = gnd[1] * (1 + 3.0 * t); b = gnd[2] * (1 + 2.6 * t);
          }
          const o = (j * W + i) * 4;
          data[o] = r * skyE; data[o + 1] = g2 * skyE; data[o + 2] = b * skyE; data[o + 3] = 1;
        }
      }
      const tex = this._texLocal(new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType));
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.LinearSRGBColorSpace;   // já está em linear, sem decode
      tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      const pmrem = new THREE.PMREMGenerator(this.renderer); pmrem.compileEquirectangularShader();
      if (this._envRT) this._envRT.dispose();
      this._envRT = pmrem.fromEquirectangular(tex);
      // IBL só no viewmodel (dono, 13/10/2026, #832): os mapas foram aprovados com o IBL preto e
      // lavavam com ele; a arma ganha volume. A vmScene recebe a textura no construtor.
      this.scene.environment = null;
      this._vmEnv = this._envRT.texture;
      tex.dispose(); pmrem.dispose();
    } catch (e) { console.warn('env map', e); }
  }

  _montaArma() {
    this.vm = this._buildViewModels();
    // VM em CENA PRÓPRIA (port do CoD: viewScene/viewCamera separados, render/index.js):
    // a arma ganha rig de luz dedicado (key/fill/rim/bounce) que NÃO depende do sol do
    // mapa — legível no escuro, rim recortando a silhueta, sem estourar no claro. O
    // composer desenha essa cena por cima do mundo (RenderPass clear=false/clearDepth=
    // true, ver bloom.js/stylize.js); sem pós (quality low/?bloom=0) há fallback no tick.
    // vm.root continua recebendo os mesmos transforms em view space (kick/bob/sway/ADS).
    // Os moldes autorados chegam a oito unidades após normalizar a câmera; far=50 evita
    // cortar a arma sem alterar pose, escala ou enquadramento.
    this.vmCamera = new THREE.PerspectiveCamera(vmFovForAspect(this.camera.aspect), this.camera.aspect, 0.01, 50);
    /* RE-ENQUADRA com a lente de verdade: o 1º _vmFrame(true) rodou DENTRO do
       _buildViewModels (linha 622), ANTES desta vmCamera existir — a trava de borda usou o
       fallback de 62° e o cache de aspecto (_vmFrameAspect) impedia o recálculo pra
       sempre. Descoberto na rodada do look Quake 4: ?vmfov= mudava a lente mas NÃO a trava,
       e a arma encolhia. Aqui o aspecto não mudou, então força. */
    if (this._vmFrame) this._vmFrame(true);
    this.vmScene = new THREE.Scene();
    this.vmScene.environment = this._vmEnv || null;   // IBL só aqui: a cena do mapa fica sem (ver _buildEnv)
    this.vmScene.add(this.vm.root);
    // BUG-75: arma visível é o GLB do Coro Solto; mãos com pele/roupa do personagem.
    // Tudo-ou-nada (vmlaunch.js): sem a chave nenhum controlador nasce e tudo fica no fparms.
    const authoredDef = byId(this.playerCharId);
    const authoredPal = authoredDef?.pal || { skin: 0xd9a066, shirt: 0x27364a };
    this.vm.authored = AUTHORED_VM_ENABLED ? createAuthoredViewModels(this.vm.root, () => {
      if (!this._disposed && this.vm) this._applyVmVisibility();
    }, { id: this.playerCharId, faction: this.playerFaction, gloveSkinId: this.playerGloveId, weaponSkins: this.playerWeaponSkins, skin: authoredPal.skin, sleeve: authoredPal.shirt, accent: authoredPal.pants }) : null;
    {
      /* ORÇAMENTO DE LUZ DO VIEWMODEL — MAT2. O rig abaixo (key/fill/sky/rim/bounce+hemi)
         somava 7,60 unidades FIXAS, contra 2,60 (ferro_velho) a 3,60 (praca_poderes) dos mapas:
         a mesma arma recebia 2,1× a 2,9× mais luz na mão do que no chão, e é metade da queixa
         "na mão fica branca, no chão fica escura" (a outra metade era o clamp de metalness,
         ver `fixVmMaterials`). Um número fixo aqui também é frágil por construção: qualquer
         mapa novo com outro sol reabre a divergência sem ninguém perceber.
         Então o nível PASSA A SEGUIR O MAPA: soma o que o mapa REALMENTE acendeu (direcional
         + hemisférica + ambiente; pontual fica fora — é local, com decaimento, e não banha a
         cena) e escala o rig inteiro pra 1,15× disso. A FORMA do rig (5 direções, cores,
         proporção entre elas) é preservada — ela foi calibrada e não é o defeito.
         POR QUE 1,15 E NÃO 1,00: a arma na mão está sempre no primeiro plano e precisa ficar
         legível também quando o jogador está na sombra; 15% acima é o menor empurrão que
         mantém isso. Medido em tools/eval/mat_shade.py: com 1,15× a MESMA arma sai +3,8 L*
         (praca_poderes) e +1,9 L* (ferro_velho) em relação ao drop no chão, contra +14,7 / +13,2
         de antes. Kill-switch: ?vmlux=<k> força o multiplicador do rig, sem piso nem teto
         (?vmlux=1 reproduz as 7,60 unidades antigas em qualquer mapa — conferido); e
         ?vmmat=legacy volta o rig E o material de uma vez só. */
      const LUX_RIG = 7.60;            // soma nominal das intensidades escritas abaixo
      /* game.js:818 — FATOR DE NÍVEL, agora MEDIDO em vez de argumentado. A rodada passada
         escolheu 1,15 ("a arma na mão precisa ficar legível na sombra") sem medir nada, e o
         preço apareceu na cromaticidade: com 1,15 a arma na mão fica +5,5 L* acima do drop
         no praca_poderes, e no AgX (bloom.js, sat 1,12) mais luminância no MESMO albedo marrom sai
         como mais CROMA — é metade do "dourado" que o dono viu. Com 1,00 a arma na mão é a
         MESMA arma do chão, que é literalmente o que o MAT1 cobra. O MAT2 continua verde:
         a faixa dele é [0,80-1,40] e 1,00 está no meio. Kill-switch de sempre: ?vmlux=<k>. */
      const VM_LUX_FATOR = 1.00;
      const luxMapa = (() => {
        let s = 0;
        this.scene.traverse((o) => {
          if (!o.isLight || !(o.intensity > 0)) return;
          if (o.isDirectionalLight || o.isHemisphereLight || o.isAmbientLight) s += o.intensity;
        });
        return s;
      })();
      const luxOv = parseFloat(QS.get('vmlux'));
      // piso 0,30: um mapa noturno não pode apagar a arma da mão do jogador (é HUD, não cenário)
      const vmK = VM_MAT_LEGACY ? 1
        : isFinite(luxOv) ? luxOv
          : Math.min(1, Math.max(0.30, (VM_LUX_FATOR * luxMapa) / LUX_RIG));
      this._vmLux = { luxMapa: +luxMapa.toFixed(3), vmK: +vmK.toFixed(4), soma: +(LUX_RIG * vmK).toFixed(3) };
      /* ===== TINTA DO RIG — game.js:824-900 =====================================
         O QUE O DONO VIU: "a mesma arma no chão sai cinza-escura correta, na mão sai
         DOURADA/BRONZE". A rodada passada casou o NÍVEL de luz (bloco acima, MAT2) e
         declarou o caso resolvido porque o ΔL* mão−chão caiu de 15,5 pra 5,3. Errado
         pela metade: L* é só claridade. Medido agora com a* e b* (tools/eval/mat_shade.py
         ganhou `srgb_to_lab`, e o MAT1 ganhou o Δa*b*), com o rig FIXO de cores abaixo:
             praca_poderes        AK  na mão C* 7,05 h 36,9°  |  no chão C* 3,47 h 27,3°  (2,03×)
             praca_poderes        AKM na mão C*10,58          |  no chão C* 5,63          (1,88×)
             ferro_velho  AKM na mão C* 8,62          |  no chão C*13,15          (0,66×)
         Ou seja: no praca_poderes a arma na mão fica DUAS VEZES mais saturada (e no matiz do
         ouro, 30-55°); no ferro velho ela fica DESSATURADA. É o MESMO defeito nos dois
         sinais, e a causa não é o env map (na época a vmScene usava o MESMO
         `scene.environment` do mapa) — é ESTE rig: as 6 cores abaixo são CONSTANTES
         enquanto o sol de cada mapa vai de #fff4e2 (praca_poderes, quase branco) a #ffc07a
         (ferro_velho, laranja de fim de tarde). O nível seguia o mapa; a COR não seguia.
         CORREÇÃO: um ganho cromático por canal que faz a cor SOMADA do rig bater com a cor
         SOMADA das luzes do mapa, preservando (a) a forma do rig — as 5 direções e o
         contraste quente/frio entre elas, que foram calibrados e não são o defeito — e
         (b) a luminância, porque o nível já é assunto do vmK. A conta é feita em espaço
         LINEAR (é onde o shader multiplica) e o ganho é normalizado pela luminância, então
         ele muda MATIZ e CROMA e não mexe em L*.
         Kill-switch: ?vmmat=legacy volta tudo (material + nível + tinta); ?vmtint=0 volta
         só a tinta, pra separar as duas coisas num A/B se a GPU do dono discordar. */
      const s2l = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
      const l2s = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
      const linDe = (hex) => [s2l(((hex >> 16) & 255) / 255), s2l(((hex >> 8) & 255) / 255), s2l((hex & 255) / 255)];
      const lum = (v) => 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
      /* DUAS FORMAS FORAM MEDIDAS, E A ESCOLHA É POR NÚMERO (registro de experimento):
         (A) POR PAPEL — key/rim herdam a cor da direcional mais forte do mapa, fill/sky a
             cor de céu da hemisférica, bounce/hemi a cor de chão. Fisicamente mais bonito
             de explicar. MEDIDO: Δa*b* mediano por mapa 1,33 / 1,29 / 0,40 / 0,16 / 0,60.
         (B) GANHO POR CANAL — um ganho cromático único que faz a cor SOMADA do rig bater
             com a cor SOMADA das luzes do mapa. MEDIDO: 1,08 / 0,86 / 0,81 / 0,12 / 0,43.
         (B) ganha em 4 dos 5 mapas e na média (0,66 contra 0,76), então (B) fica. Anoto (A)
         porque a intuição diz o contrário e a próxima pessoa vai querer tentar de novo. */
      const corDoMapa = (() => {
        const a = [0, 0, 0];
        this.scene.traverse((o) => {
          if (!o.isLight || !(o.intensity > 0)) return;
          let c = null;
          if (o.isDirectionalLight || o.isAmbientLight) c = linDe(o.color.getHex());
          else if (o.isHemisphereLight) {
            const s = linDe(o.color.getHex()), g = linDe(o.groundColor.getHex());
            c = [(s[0] + g[0]) / 2, (s[1] + g[1]) / 2, (s[2] + g[2]) / 2];
          } else return;
          for (let k = 0; k < 3; k++) a[k] += c[k] * o.intensity;
        });
        return a;
      })();
      // o rig, com as intensidades NOMINAIS (o vmK é escalar e sai na divisão)
      const RIG = [
        [0xffe8c4, 3.2, -0.45, 0.75, 0.55],    // key: quente, cima-frente-esquerda
        [0x9ec4ff, 0.8, 0.6, -0.15, 0.5],      // fill: frio, baixo-frente-direita
        [0xa8c8ff, 0.25, 0.55, 0.35, 0.75],    // sky fill: fria, do lado oposto à key
        // NOTA (R6.8): a fill camera-locked foi medida inútil (mediana 7.9→8.0) — quem
        // carrega a AK é o piso emissivo por-classe (emisI 5, mediana 7.9→36.7). Removida
        // porque gessificava os metais claros (shotgun).
        [0xffd7a8, 1.6, 0.2, 0.35, -0.9],      // rim: quente, por trás — recorta a silhueta
        [0xffb87a, 0.85, -0.2, -0.86, 0.47],   // bounce: chão quente vindo de baixo
      ];
      const HEMI_RIG = [0x8fb6ff, 0x36302a, 0.9];
      /* CASAMENTO POR PAPEL — TENTADO E MEDIDO PIOR, FICA COMO REGISTRO.
         A ideia (boa no papel): cada luz do rig imita uma fonte real, então que tire a cor
         dela — key/rim do sol do mapa, fill/sky do céu da hemisférica, bounce/hemi do chão.
         Δa*b* mediano por mapa (awp / praca / pool / havan / ferro):
             só por papel            1,33 · 1,29 · 0,40 · 0,16 · 0,60   (média 0,756)
             papel + ganho por canal 1,30 · 0,65 · 0,29 · 0,08 · 0,20   (média 0,505)
             SÓ ganho por canal      0,84 · 0,40 · 0,64 · 0,09 · 0,19   (média 0,432)  <- fica
         O ganho por canal sozinho ganha porque ele corrige a irradiância SOMADA, que é o
         que o sombreamento integra; o casamento por papel acerta a cor de cada fonte mas
         erra a mistura (5 direções do rig contra 1 sol do mapa). Anotado porque a intuição
         diz o contrário e a próxima pessoa vai querer refazer. */
      /* PASSO 2 — GANHO POR CANAL sobre o rig JÁ casado por papel: corrige o resto da
         diferença entre a cor somada do rig e a cor somada das luzes do mapa. */
      const corDoRig = (() => {
        const a = [0, 0, 0];
        for (const [hex, i] of RIG) { const c = linDe(hex); for (let k = 0; k < 3; k++) a[k] += c[k] * i; }
        const s = linDe(HEMI_RIG[0]), g = linDe(HEMI_RIG[1]);
        for (let k = 0; k < 3; k++) a[k] += ((s[k] + g[k]) / 2) * HEMI_RIG[2];
        return a;
      })();
      const semTinta = VM_MAT_LEGACY || QS.get('vmtint') === '0';
      const ganho = (() => {
        if (semTinta) return [1, 1, 1];
        // canal do rig ou do mapa em ~0 => ganho 1 nesse canal (não inventa cor onde não há)
        const g = [0, 1, 2].map((k) => (corDoRig[k] > 1e-6 && corDoMapa[k] > 1e-6 ? corDoMapa[k] / corDoRig[k] : 1));
        const L = lum(g);
        return L > 1e-6 ? g.map((v) => v / L) : [1, 1, 1];   // normaliza: muda COR, não NÍVEL
      })();
      /* Aplica o ganho a UMA cor e devolve {hex, mult}: se algum canal estoura 1,0 o
         excesso vai pra INTENSIDADE em vez de ser cortado — cortar mudaria justamente a
         cor que a gente está tentando acertar. */
      const tinge = (hex) => {
        const c = linDe(hex).map((v, k) => v * ganho[k]);
        const m = Math.max(c[0], c[1], c[2], 1e-9);
        const esc = m > 1 ? m : 1;
        const s = c.map((v) => Math.round(Math.min(1, Math.max(0, l2s(v / esc))) * 255));
        return { hex: (s[0] << 16) | (s[1] << 8) | s[2], mult: esc };
      };
      // direções fixas em VIEW SPACE (a vmCamera nunca se move — posiciona uma vez só)
      const aplicadas = [];
      for (const [hex, i, x, y, z] of RIG) {
        const t = tinge(hex);
        const l = new THREE.DirectionalLight(t.hex, i * vmK * t.mult);
        l.position.set(x, y, z); l.castShadow = false; this.vmScene.add(l, l.target);
        aplicadas.push({ orig: hex, novo: t.hex, i: +(i * vmK * t.mult).toFixed(4) });
      }
      {
        const ts = tinge(HEMI_RIG[0]), tg = tinge(HEMI_RIG[1]);
        // a hemisférica tem duas cores e UMA intensidade: usa o maior estouro pras duas,
        // senão o céu e o chão sairiam com pesos relativos diferentes do original
        const mult = Math.max(ts.mult, tg.mult);
        const rec = (t) => {
          if (mult === t.mult) return t.hex;
          const c = linDe(t.hex).map((v) => v * (t.mult / mult));
          const s = c.map((v) => Math.round(Math.min(1, Math.max(0, l2s(v))) * 255));
          return (s[0] << 16) | (s[1] << 8) | s[2];
        };
        this.vmScene.add(new THREE.HemisphereLight(rec(ts), rec(tg), HEMI_RIG[2] * vmK * mult));
        aplicadas.push({ orig: HEMI_RIG[0], novo: rec(ts), i: +(HEMI_RIG[2] * vmK * mult).toFixed(4) });
      }
      this._vmTinta = { semTinta, ganho: ganho.map((v) => +v.toFixed(4)),
        corMapa: corDoMapa.map((v) => +v.toFixed(4)), corRig: corDoRig.map((v) => +v.toFixed(4)), luzes: aplicadas };
      // muzzle flash CoD: point light quente NA CENA DO VM pulsando ~45ms a cada tiro —
      // ilumina o viewmodel por dentro (a vmScene é renderizada à parte, então a luz do
      // mundo não pega na arma). Sempre presente com intensidade 0 (sem recompilar shader).
      this._vmFlashLight = new THREE.PointLight(0xffd9a0, 0, 3, 2);
      this._vmFlashLight.position.set(0.1, -0.06, -0.75);   // boca do cano em view space (pose GAUNTLET 2.0)
      this.vmScene.add(this._vmFlashLight);
      this._vmFlash = { t: 1, life: 0.045, peak: 1.0 };
      // Clarão dos tiros por opção do jogador; faíscas ficam de fora (BUG-174; a
      // fumaça do cano saiu de vez no BUG-185). Fatores medidos no dev.html. Régua: eval:fxFlash.
      const _fx = FX_CLARAO[this.settings.fxFlash] ?? 1;
      this._fxTune = { light: _fx, flash: _fx, spark: 1 };   // multiplicadores de FX (dev.html game-backed); BUG-185: fumaça do cano removida
    }
    this.scene.userData.vmPass = { scene: this.vmScene, camera: this.vmCamera };
    // Faca melee autossuficiente (piloto knife-hires, BUG-75 M8): o módulo já
    // estava na árvore e o game referenciava vm.melee em 12 pontos sem construí-lo.
    this.vm.melee = !AUTHORED_VM_ENABLED ? null : new KnifeMeleeViewModel({
      parent: this.vmScene,
      profile: {
        id: this.playerCharId,
        faction: this.playerFaction,
        gloveSkinId: this.playerGloveId,
        skin: this.playerDef?.pal?.skin,
        sleeve: this.playerDef?.pal?.shirt,
        accent: factionColor(this.playerFaction),
      },
      knifeSkinId: this.playerKnifeSkinId,
      onReady: () => {
        if (this._disposed) return;
        this._applyVmVisibility();
        if (this.player.weapon === 'knife') this.vm.melee.draw();
      },
    });
    // Pose de ADS (iron-sight) POR CLASSE (R7.5): delta aplicado ao vm.root conforme adsF
    // 0→1 — x/y/z deslocam, s = scale-down, rx/ry nivelam a pose baked. LIMITAÇÃO MEDIDA
    // (6 sweeps de captura, r75): o arms_rifle.glb é mesh ÚNICO com o cano baked em
    // diagonal (cant no roll) e o braço de apoio envolve o near-plane da câmera — qualquer
    // centralização forte varre o braço pela lente (por isso o damp 0.12 da R5). A pose
    // final é rotação-dominante: a arma VIRA e SOBE em direção ao centro de forma legível
    // sem invadir a tela. Pistol mantém a curva antiga ×0.35 ("mira pelo slide", aprovada).
    this._adsPose = {
      rifle:  { x: -0.03, y: 0.005, z: -0.04, s: 1, rx: 0, ry: 0 },   // rx/ry zerados (G2-R6A): a pose forward já nasce nivelada — a rotação era p/ corrigir a diagonal baked antiga
      shotgun:{ x: -0.03, y: 0.005, z: -0.04, s: 1, rx: 0, ry: 0 },   // G2-R14A: ADS da shotgun (mesma receita do rifle — mesh baked impede sight picture, VM desliza)
      pistol: { x: -0.06, y: 0.0175, z: -0.035, s: 1, rx: 0, ry: 0 },
      _hip:   { x: -0.02, y: 0.006, z: -0.012, s: 1, rx: 0, ry: 0 },
    };
    // Boca REAL do cano por classe (R7.6): média dos vértices no 4% mais profundo (-z) do
    // mesh estático do VM, medida em probe headless (view space == camera space — vmCamera
    // e câmera principal dividem a orientação). Antes o flash/tracer nasciam de um ponto
    // fixo da câmera a ~250px da arma ("impacto na parede", crítico R7.5).
    this._vmMuzzle = {
      rifle:   new THREE.Vector3(0.245, -0.144, -0.352),
      shotgun: new THREE.Vector3(0.221, -0.214, -0.355),
      pistol:  new THREE.Vector3(0.036, 0.018, -0.29),   // centro da face do cano (bore) — calibrado em captura hip+kick
      awp:     new THREE.Vector3(0.076, -0.191, -0.427),
      knife:   new THREE.Vector3(0.2, -0.12, -0.4),
    };
    // boca por ARMA medida no GLB pelo _vmFrame (origem do flash/tracer). Lookup
    // arma→fallback no _muzzleWorld.
    Object.assign(this._vmMuzzle, this._vmMuzzleExt || {});
  }

  _buildViewModels({ fallback = false, root = null } = {}) {
    root ||= new THREE.Group();
    if (AUTHORED_VM_ENABLED && !fallback) {
      this._vmFrame = () => {};
      this._vmMontarTardio = null;
      this._weaponOnly = false;
      return {
        root, models: Object.create(null), awp: null, pistol: null, knife: null, arms: null,
        grip: Object.create(null), ads: Object.create(null), rot: Object.create(null),
        kick: 0, kickSide: 0, bobPhase: 0,
        rig: new ViewModelRig({ bobGain: 0 }),
        recoil: new RecoilAxis(11, 0.5, 0.12, 0.15),
      };
    }
    const dark = c => new THREE.MeshLambertMaterial({ color: c });
    // First-person arms inherit the selected character's skin + sleeve colors.
    const pdef = byId(this.playerCharId);
    const pal = (pdef && pdef.pal) || { skin: 0xd9a066, shirt: 0x3a4a5a };
    // Luva equipada vence a cor do time também no caminho legado usado pelas skins de arma.
    const GLOVE = { E: 0xd83232, B: 0x28c858, U: 0x8a3ffc, M: 0x9d4edd };
    const cosmeticGlove = gloveSkinStyle(this.playerGloveId);
    const skinMat = dark(cosmeticGlove ? Number.parseInt(cosmeticGlove.glove.slice(1), 16) : pal.skin);
    if (!cosmeticGlove && GLOVE[this.playerFaction]) skinMat.color.lerp(new THREE.Color(GLOVE[this.playerFaction]), 0.85);
    const sleeveMat = dark(cosmeticGlove ? Number.parseInt(cosmeticGlove.sleeve.slice(1), 16) : pal.shirt);
    const skin = skinMat; // legacy alias
    // A curled gripping hand built from two-segment fingers (proximal + distal phalanx),
    // a slimmer palm and an angled thumb — reads as an actual gripping hand, not a brick.
    const fpArm = (w = 0.08) => {
      const g = new THREE.Group();
      const sc = w / 0.08; // callers pass a smaller w for pistols/knife → scale the whole hand
      const knuckle = new THREE.Group(); g.add(knuckle);
      // palm — flattened capsule laid across the grip (X axis), slimmer (mão menos "blocão")
      const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.030, 0.052, 4, 8), skinMat);
      palm.rotation.z = Math.PI / 2; palm.scale.set(1, 1, 0.5);
      palm.castShadow = false; knuckle.add(palm);
      // four two-segment fingers wrapping over the grip, spaced along Z (mais longos e finos)
      const proxGeo = new THREE.CapsuleGeometry(0.0072, 0.030, 3, 6);
      const distGeo = new THREE.CapsuleGeometry(0.0064, 0.026, 3, 6);
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Group();
        const prox = new THREE.Mesh(proxGeo, skinMat);
        prox.rotation.set(0.5, 0, Math.PI / 2); prox.position.set(0, 0.012, 0);
        const dist = new THREE.Mesh(distGeo, skinMat);
        dist.rotation.set(1.15, 0, Math.PI / 2); dist.position.set(-0.017, -0.006, 0);
        f.add(prox, dist);
        f.position.set(0.004, 0.024, -0.026 + i * 0.016);
        knuckle.add(f);
      }
      // thumb on the near side, angled up along the grip
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.038, 3, 6), skinMat);
      thumb.rotation.set(0.35, 0, 0.55); thumb.position.set(-0.03, 0.004, 0.026);
      thumb.castShadow = false; knuckle.add(thumb);
      knuckle.scale.setScalar(sc);
      // Forearm angled toward the screen's bottom corner, carrying the sleeve colour;
      // a rounded cuff at the wrist. Capsule/cylinder → no hard box edges.
      const fore = new THREE.Group();
      fore.rotation.set(0.78, 0.62, 0);
      const L = 0.38 * sc;
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(w * 0.46, L, 4, 10), sleeveMat);
      sleeve.rotation.x = Math.PI / 2; sleeve.position.set(0, 0, L * 0.5 + 0.04);
      sleeve.castShadow = false; fore.add(sleeve);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.56, w * 0.52, 0.04, 12), skinMat);
      cuff.rotation.x = Math.PI / 2; cuff.position.set(0, 0, 0.05);
      cuff.castShadow = false; fore.add(cuff);
      g.add(fore);
      return g;
    };
    // Support (front) hand: palm + two-segment curled fingers only, no receding sleeve.
    const frontHand = (sc = 1) => {
      const g = new THREE.Group();
      const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.029, 0.048, 4, 8), skinMat);
      palm.rotation.z = Math.PI / 2; palm.scale.set(1, 1, 0.5); palm.castShadow = false; g.add(palm);
      const proxGeo = new THREE.CapsuleGeometry(0.0068, 0.028, 3, 6);
      const distGeo = new THREE.CapsuleGeometry(0.006, 0.024, 3, 6);
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Group();
        const prox = new THREE.Mesh(proxGeo, skinMat);
        prox.rotation.set(0.55, 0, Math.PI / 2); prox.position.set(0, 0.011, 0);
        const dist = new THREE.Mesh(distGeo, skinMat);
        dist.rotation.set(1.2, 0, Math.PI / 2); dist.position.set(-0.015, -0.006, 0);
        f.add(prox, dist);
        f.position.set(0.004, 0.022, -0.024 + i * 0.015);
        g.add(f);
      }
      g.scale.setScalar(sc);
      return g;
    };
    // AWP (right-handed)
    const awp = new THREE.Group();
    awp.add(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.5), dark(0x2e4a2e)));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.55, 6), dark(0x1a1a1a));
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.01, -0.5); awp.add(barrel);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.17, 8), dark(0x111111));
    scope.rotation.x = Math.PI / 2; scope.position.set(0, 0.085, -0.05); awp.add(scope);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.2), dark(0x3a2a1e)); stock.position.set(0, -0.05, 0.28); awp.add(stock);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.03), dark(0x888888)); bolt.position.set(0.05, 0.03, 0.05); awp.add(bolt);
    const handR = fpArm(); handR.name = 'handR'; handR.position.set(0, -0.085, 0.02); awp.add(handR);
    const handL = frontHand(0.95); handL.name = 'handL'; handL.position.set(0.005, -0.04, -0.3); awp.add(handL);
    awp.position.set(0.26, -0.23, -0.5); awp.rotation.y = 0.03;
    // rifles genéricos (ak / m4 / mp5 / shotgun / deagle)
    const mkRifle = (bodyC, woodC, len, magH) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, len), bodyC));
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.4, 6), dark(0x1a1a1a));
      b.rotation.x = Math.PI / 2; b.position.set(0, 0.01, -len / 2 - 0.18); g.add(b);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.18), woodC); stock.position.set(0, -0.04, len / 2 - 0.05); g.add(stock);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, magH, 0.07), dark(0x2a2a2a));
      mag.position.set(0, -0.06 - magH / 2, -0.05); g.add(mag);
      const hR = fpArm(); hR.name = 'handR'; hR.position.set(0, -0.085, 0.1); g.add(hR);
      const hL = frontHand(0.95); hL.name = 'handL'; hL.position.set(0.005, -0.04, -len / 3); g.add(hL);
      g.position.set(0.26, -0.23, -0.5); g.rotation.y = 0.03;
      return g;
    };
    const ak = mkRifle(dark(0x2a2a2a), dark(0x6b4f2c), 0.55, 0.16);
    const m4 = mkRifle(dark(0x333333), dark(0x2a2a2a), 0.52, 0.13);
    const mp5 = mkRifle(dark(0x2e2e2e), dark(0x2e2e2e), 0.4, 0.14);
    const shotgun = mkRifle(dark(0x1a1a1a), dark(0x7a5230), 0.5, 0.08);
    const deagle = new THREE.Group();
    deagle.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.26), dark(0x8a8a8a)));
    const dgrip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.07), dark(0xc9a227));
    dgrip.position.set(0, -0.1, 0.09); dgrip.rotation.x = 0.25; deagle.add(dgrip);
    const handD = fpArm(0.075, 0.1, 0.08); handD.name = 'handR'; handD.position.set(0, -0.1, 0.09); deagle.add(handD);
    deagle.position.set(0.24, -0.2, -0.42);
    // pistol
    const pistol = new THREE.Group();
    pistol.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.22), dark(0x333333)));
    const pgrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.06), dark(0x3a2a1e));
    pgrip.position.set(0, -0.09, 0.08); pgrip.rotation.x = 0.25; pistol.add(pgrip);
    const handP = fpArm(0.075, 0.1, 0.08); handP.name = 'handR'; handP.position.set(0, -0.1, 0.08); pistol.add(handP);
    pistol.position.set(0.24, -0.2, -0.42);
    // knife
    const knife = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.05, 0.3), dark(0xb8c0c8)); blade.position.z = -0.2; knife.add(blade);
    knife.add(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.06, 0.12), dark(0x2a1e14)));
    const handK = fpArm(0.07, 0.08, 0.08); handK.name = 'handR'; handK.position.set(0, -0.02, 0.03); knife.add(handK);
    knife.position.set(0.28, -0.22, -0.4); knife.rotation.set(-0.2, 0.4, -0.45);   // roll/yaw: lâmina de aço legível apontando p/ o centro (r5t-knife-d)
    root.add(awp, ak, m4, mp5, shotgun, deagle, pistol, knife);
    const models = { awp, ak, m4, mp5, shotgun, deagle, pistol, knife };
    // Swap the procedural box guns for the real weapon GLBs where available: add the
    // real model (barrel rotated to point into the screen) and hide the box meshes,
    // keeping the first-person hand. Falls back to the box gun if a model is missing.
    // Align the hands to the REAL weapon: the GLB's grip point sits at the model-group
    // origin (weapons.js), pulled GRIP_Z back toward the camera. The trigger hand wraps
    // the grip; the support hand wraps the handguard ~55% of the way from grip to muzzle
    // (two-handed weapons only). Derived from each weapon's CFG (len/gripZ), not guesses.
    const alignHands = (g, id) => {
      // O grip nasce na origem do grupo (mountRw não desloca), então GRIP_Z = 0.
      const GRIP_Z = 0;
      const gp = gripPoints(id);   // espaço do GLB (cano +Z); aqui o cano é -Z → z' = GRIP_Z - z
      const hR = g.getObjectByName('handR'), hL = g.getObjectByName('handL');
      if (hR) hR.position.set(gp.grip.x, -0.03, GRIP_Z - gp.grip.z);
      if (hL) {
        if (!gp.fore) hL.visible = false;
        else hL.position.set(gp.fore.x, gp.fore.y, GRIP_Z - gp.fore.z);
      }
    };
    /* MATERIAL DO VIEWMODEL — a rodada que FECHOU o defeito "arma branca na mão, escura no
       chão". A rodada anterior deixou o diagnóstico aritmético certo escrito aqui e não
       mexeu, por medo justificado de trocar branco por PRETO sem poder renderizar. O que
       mudou: agora existe medição. Ver tools/eval/mat-check.mjs + tools/eval/mat_shade.py.

       O DIAGNÓSTICO, CONFIRMADO TEXEL A TEXEL (mat_shade.py lê os 26 GLB):
        1) os 26 GLB declaram metallicFactor/roughnessFactor AUSENTES, que pela spec glTF
           §material valem 1,0 — e trazem mapa metallicRoughness. O fator MULTIPLICA a
           textura. `metalness = min(metalness, 0.55)` nunca foi um teto: multiplicava a
           metalicidade de TODO texel por 0,55.
        2) e o mapa ORM da Mint é BEM AUTORADO: metalicidade bimodal (madeira/polímero perto
           de 0, aço perto de 1) — mediana da fração metálica 0,47, p90 típico 0,95. Ou seja,
           o fator 1,0 estava CERTO e o clamp é que estragava: 45% de cada texel de aço virava
           albedo difuso, que num metal claro é o branco leitoso do print.
        3) `roughness = max(roughness, 0.45)` era NO-OP (max(1,0 ; 0,45) = 1,0).
        4) a vmScene somava 7,60 unidades de luz contra 2,60-3,60 dos 5 mapas (2,1× a 2,9×).

       A MEDIDA (analítica, sem GPU: avalia o MeshStandardMaterial do three + AgX do bloom.js
       sobre os texels reais dos GLB, com as luzes medidas em runtime pelo harness):
         ANTES  (metal 0,55 · 7,60 lux): a MESMA arma sai +14,7 L* na mão vs no chão (praca_poderes),
                +13,2 L* no ferro_velho. 26/26 armas acima de +8. É o "cromado".
         DEPOIS (metal 1,0  · 1,15× o orçamento do mapa): +3,8 L* (praca_poderes) / +1,9 (ferrovelho).
       E O MEDO DO PRETO, MEDIDO: com metalness de volta a 1,0 e o IBL presente, a fração de
       amostra abaixo de L* 12 na 1ª pessoa fica em 2,5% (praca_poderes) — CONTRA 9% da MESMA arma
       no chão, que é o caminho que o dono elogiou. Não escurece: converge para o chão.

       O CLAMP NÃO FOI DELETADO, FOI CONDICIONADO. Ele existia para um modo de falha real: SEM
       ambiente (?env=0, ou PMREM falhando) metalness 1,0 lê como silhueta preta mesmo. Então
       ele agora dispara EXATAMENTE nesse caso e só nele — a condição é medida (`temEnv`), não
       assumida. Com env, o material do VM é O MESMO OBJETO do drop e do 3ª pessoa (nem clone),
       que é a tradução literal da invariante MAT1.
       KILL-SWITCH: ?vmmat=legacy volta ao clamp 0,55 + 7,60 lux desta linha para baixo, para
       o dono desfazer numa querystring se a GPU dele discordar da conta. */
    const temEnv = !!this._vmEnv;   // _buildEnv() rodou lá em cima (mesmo frame)
    const fixVmMaterials = (obj) => obj.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (!VM_MAT_LEGACY && temEnv) return;   // MAT1: mesmo GLB, mesmo material, nos 3 caminhos
      const onBeforeCompile = o.material.onBeforeCompile;
      const customProgramCacheKey = o.material.customProgramCacheKey;
      o.material = o.material.clone();
      o.material.onBeforeCompile = onBeforeCompile;
      o.material.customProgramCacheKey = customProgramCacheKey;
      if ('metalness' in o.material) o.material.metalness = Math.min(o.material.metalness, 0.55);
      if ('roughness' in o.material) o.material.roughness = Math.max(o.material.roughness, 0.45);
      o.material.envMapIntensity = 1.2;
    });
    // Monta o GLB da Mint dentro do grupo do viewmodel da arma.
    // Escala VM_FRAME.vmScale × cfg.vm e GRIP EXATAMENTE NA ORIGEM do
    // grupo (position.z = 0). Ter o grip na origem é o que torna o enquadramento derivável
    // (_vmFrame) e o que dá ao IK/animação um ponto de empunhadura único e confiável — o
    // +0.12 legado era um chute que deslocava o grip e obrigava a compensar em 3 lugares.
    const semMalha = new Set();
    const mountRw = (g, id) => {
      /* Sem malha propria nao monta a de outro: `weaponModel` cai na awp e o
         `alignHands` poe a mao no grip da arma PEDIDA (BUG-76). */
      if (!hasWeapon(id)) { semMalha.add(id); return null; }
      const rw = weaponModel(id, this.playerWeaponSkins[id] || null);
      if (!rw) return null;
      rw.name = 'rw';                    // espaço local: grip na origem, cano +Z (IK mira nele)
      // vmRotY (flip 180 só no FP) era um curativo pra um `rot` errado; com o rot medido
      // (weapons.js, p90) ele não é mais necessário — e aqui ele MENTIRIA sobre pra onde
      // o cano aponta, que é justamente o bug "miro no meio do mapa e a arma aponta pra
      // baixo". Sumiu junto com o caminho Tripo, o único que ainda honrava o legado.
      rw.rotation.y = Math.PI;   // cano +Z -> -Z (frente da câmera)
      rw.scale.multiplyScalar(VM_FRAME.vmScale * (weaponCFG(id).vm ?? 1));
      fixVmMaterials(rw);
      g.add(rw);
      return rw;
    };
    for (const id in models) {
      const rw = mountRw(models[id], id);
      if (!rw) continue;
      models[id].children.forEach((ch) => { if (ch.isMesh) ch.visible = false; });
      alignHands(models[id], id);
    }
    // Build first-person viewmodels for the extended arsenal (weapons without a box
    // group): real GLB + a hand, positioned like the AWP viewmodel.
    for (const id of WEAPON_IDS) {
      if (models[id]) continue;
      const g = hasWeapon(id) ? new THREE.Group()
        : mkRifle(dark(0x333333), dark(0x3a2a1e), weaponCFG(id).len * 0.6, 0.1);
      mountRw(g, id);
      const hR = fpArm(); hR.name = 'handR'; hR.scale.setScalar(0.85); g.add(hR);   // fallback menor (proporção)
      if (!ONE_HANDED.has(id)) { const hL = frontHand(0.95); hL.name = 'handL'; hL.scale.setScalar(0.85); g.add(hL); }
      alignHands(g, id);
      g.position.copy(awp.position); g.rotation.copy(awp.rotation);
      root.add(g); models[id] = g;
    }
    /* O `rw` era montado uma vez so, no boot, com o que estivesse em cache — e a
       partida pre-carrega so as armas que sorteou. Monta o que faltou quando chega. */
    // Em node (arnês) a URL relativa do GLB não resolve e a rejeição vira erro não
    // tratado: o boot da régua morre antes de medir. No navegador nada muda.

    /* EM OCIOSO, nunca no construtor: aqui ainda não existe `window.__game` e o pedido
       caía na janela bloqueante da eval:armas (ARM1/ARM3 — ver BUG-179 em KNOWN-BUGS). */
    if (semMalha.size && !NODE_RUNTIME) {
      const pendentes = [...semMalha];
      /* Teto de 5 s: o rIC puro nunca dispara quando todo frame renderiza devagar. */
      const ocioso = (typeof requestIdleCallback === 'function')
        ? (f) => requestIdleCallback(f, { timeout: 5000 })
        : ((f) => setTimeout(f, 1200));
      ocioso(() => {
        preloadWeapons(pendentes).then(() => {
          for (const id of pendentes) {
            const g = models[id];
            if (!g || g.getObjectByName('rw') || !hasWeapon(id)) continue;
            if (!mountRw(g, id)) continue;
            g.children.forEach((ch) => { if (ch.isMesh) ch.visible = false; });
            alignHands(g, id);
          }
          if (this._vmFrame) this._vmFrame(true);
        }).catch(() => {});
      });
    }
    for (const k in models) models[k].visible = k === 'awp';
    /* ===== ENQUADRAMENTO DERIVADO (G3-R1) — nenhuma tabela por arma =====
       Coloca cada uma das 26 armas na tela a partir do que weapons.js JÁ mede (len, gripZ,
       vm) e de 4 números por classe (VM_FRAME, vmattach.js). Sai daqui, POR ARMA:
         g.position  = (gx, gy, -Zg)  — grip do GLB no ponto certo do quadrante inferior direito
         vm.grip[id] = ponto de empunhadura exposto (o agente de animação prende a mão nele)
         vm.ads[id]  = delta que leva a ALÇA DE MIRA ao centro exato da tela
         _vmMuzzleExt[id] = BOCA DO CANO medida no GLB (origem do flash e do tracer)
       Propriedades provadas em tools/eval/vm-mint-audit.mjs (26/26 aprovadas):
         • o ângulo do cano na tela é atan(|gy|/gx) e NÃO depende do aspecto -> 16:9 e 3:2
           leem os mesmos 12,5° (o bug 3:2 morre por construção, não por tuning);
         • a coronha nunca cruza a lente (nenhum frame de arma cortada/invertida);
         • o grip cai sempre no mesmo pixel -> trocar de arma não reenquadra a tela;
         • dist(ombro, grip) < alcance do braço em TODAS -> nenhuma mão solta no ar.
       O eixo horizontal é o único aspecto-dependente do FOV do VM, e vmFovForAspect já o
       mantém constante; o vertical é convertido AQUI a partir do aspecto atual — por isso
       o recálculo em troca de resolução (chamado do _updatePlayer, custo zero quando igual). */
    const gripPt = {}, adsPt = {}, vmRot = {};
    this._vmFrame = (force) => {
      const asp = (this.vmCamera && this.vmCamera.aspect) || this.camera.aspect || 16 / 9;
      if (!force && this._vmFrameAspect === asp) return;
      this._vmFrameAspect = asp;
      for (const id of Object.keys(models)) {
        const g = models[id], rw = g.getObjectByName('rw');
        if (!rw) continue;
        const met = (rw.userData && rw.userData.metrics) || null;
        const cfg = weaponCFG(id);
        const S = VM_FRAME.vmScale * (cfg.vm ?? 1);
        const t = VM_FRAME.cls[VM_FRAME.classOf[id] || 'rifle'];
        // caixa medida no GLB (metros reais, grip na origem, cano +Z); fallback analítico
        // len·gripZ / len·(1-gripZ) se a medição não veio (GLB ausente).
        const back = S * (met ? Math.max(0, -met.box.min.z) : cfg.len * (1 - cfg.gripZ));
        const fwd = S * (met ? Math.max(0.001, met.box.max.z) : cfg.len * cfg.gripZ);
        let Zg = Math.max(back + t.clear, t.minz, fwd / t.fwdTan) * (VM_FRAME.zMul[id] || 1);
        /* TRAVA DE BORDA (P0.1) — a coronha pode projetar até NEAR_X da meia-largura.
           Sintoma medido em /root/shots/p0/_probe.json (ak, 3:2): a caixa do viewmodel ia
           de NDC x 0,227 a 2,114 e o centro caía em 1,17, ou seja, a maior parte da arma
           estava fora do quadro à direita; o que sobrava na tela era o antebraço enorme e a
           ponta do cano. A causa é geométrica, não de tuning: a arma é uma linha em
           x = Zg·tanH que vai de z = −(Zg−back) até z = −(Zg+fwd). O ponto MAIS PERTO da
           lente (a coronha, em z = −(Zg−back)) é o que projeta mais largo, porque a divisão
           perspectiva usa esse z pequeno. Com back ≈ 0,24 m e Zg = 0,345 a coronha ficava a
           10,4 cm do olho — a 62° de lente isso explode.
           Em vez de chutar `clear` até parar de doer, resolve-se a desigualdade:
             (Zg·tanH) / (Zg − back) ≤ NEAR_X · halfTanH
           que dá o Zg mínimo que mantém a coronha dentro de NEAR_X da largura.
           LOOK QUAKE 4/UT (rodada do enquadramento): NEAR_X > 1 deixa a coronha SAIR pela
           borda direita de propósito — traseira cortada pelo canto é assinatura do look
           (e é o que faz a traseira projetar ENORME: perspectiva com z pequeno). */
        /* RECUO DE TAMANHO APARENTE (P0.2). A fórmula de enquadramento é INVARIANTE À
           ESCALA: back, fwd e gx crescem todos com vmScale, então mexer em vmScale move a
           arma junto e o tamanho na tela não muda — foi por isso que baixar vmScale nunca
           resolveu o "as armas tomam a tela". O que muda o tamanho aparente é a razão
           (comprimento da arma / distância do grip): empurrar Zg pra trás sem mexer no
           comprimento encolhe a arma e mantém o grip no MESMO ponto em NDC (porque
           gx = Zg·tanH também escala). O fator mora em VM_FRAME.recuoZ (?vmzmul= ao vivo):
           <1 APROXIMA a arma do olho — é o que deixa a peça grande E escorçada ao mesmo
           tempo (razão traseira/boca ≥ 1,8, a métrica que separa FPS de foto de catálogo). */
        Zg *= (VM_KNOB.zmul ?? VM_FRAME.recuoZ);
        const tanH = VM_KNOB.tanh ?? t.tanH;        // ?vmtanh= sobrescreve TODAS as classes
        const tanB = VM_KNOB.tanb ?? VM_FRAME.tanBarrel;
        {
          const NEAR_X = VM_KNOB.nearx ?? VM_FRAME.nearX;   // fração da meia-largura da tela
          const halfTanH = Math.tan(THREE.MathUtils.degToRad(((this.vmCamera && this.vmCamera.fov) || 62) / 2)) * asp;
          const lim = NEAR_X * halfTanH;
          if (lim > tanH + 1e-3 && back > 0) Zg = Math.max(Zg, (back * lim) / (lim - tanH));
        }
        const gx = Zg * tanH, gy = -gx * tanB;
        g.position.set(gx, gy, -Zg);
        // A faca sobe e afasta para manter punho, guarda e lâmina juntos no canto.
        if (id === 'knife') g.position.add(new THREE.Vector3(.045, .035, 0));
        /* INCLINAÇÃO PRÓPRIA DA ARMA (RODADA DO GRIP + PITCH). Antes daqui só existia o
           `roll`; pitch e yaw eram literais zero, e era isso que amarrava rigidamente a boca
           ao grip e tornava VM8 ∩ VM9 ∩ VM12 uma interseção VAZIA para qualquer parâmetro
           (a conta está em vmattach.js, no bloco de VM_FRAME.cls, e roda em
           `node tools/eval/vm-solve.mjs --prova-vazio`).
           A BALA NÃO SEGUE A ARMA — e nunca seguiu: `_tryShoot` tira a direção de
           `camera.quaternion` e o clarão de `camera.getWorldDirection()`. O viewmodel é
           decorativo (é o que o CS 1.6 faz). O que segue a arma é só a ORIGEM do clarão e do
           tracer, `_vmMuzzleExt[id]`, que sai de `rw.localToWorld` DENTRO deste grupo e
           portanto já nasce girada: o fogo continua saindo da boca desenhada.
           A faca não tem cano e mantém a pose CS própria (knifeRot). */
        const pit = VM_KNOB.pitch != null ? VM_KNOB.pitch * Math.PI / 180 : (t.pitch || 0);
        const yaw = VM_KNOB.yaw != null ? VM_KNOB.yaw * Math.PI / 180 : (t.yaw || 0);
        const rol = VM_KNOB.roll != null ? VM_KNOB.roll * Math.PI / 180 : (t.roll || 0);
        if (id === 'knife') g.rotation.set(VM_FRAME.knifeRot[0], VM_FRAME.knifeRot[1], VM_FRAME.knifeRot[2]);
        else g.rotation.set(pit, yaw, rol);
        // guardado por arma para o ADS conseguir zerar pitch/yaw por frame (vmAdsRot).
        // `ads:false` na faca: a pose dela é identidade, não inclinação de cano.
        vmRot[id] = { pitch: g.rotation.x, yaw: g.rotation.y, roll: g.rotation.z, ads: id !== 'knife' };
        g.updateWorldMatrix(false, false);
        gripPt[id] = g.position.clone();
        if (met) {
          rw.updateWorldMatrix(true, false);
          // boca do cano em espaço do vm.root (== view space: o vm.root está em identidade
          // aqui e a vmCamera fica na origem). Vira a origem do flash/tracer no _flash.
          // /met.norm: as medidas vêm em metros reais (espaço do PAI do wrap) e o
          // localToWorld do rw já aplica a escala dele — sem dividir, a escala entraria
          // duas vezes e o clarão nasceria fora do cano.
          (this._vmMuzzleExt || (this._vmMuzzleExt = {}))[id] = rw.localToWorld(met.muzzle.clone().divideScalar(met.norm));
          // ADS: o delta leva a ALÇA (x,y) ao eixo da câmera. adsPullZ traz a arma um
          // pouco pra perto sem encostar a coronha na lente (clear ≥ adsPullZ + folga).
          const s = rw.localToWorld(met.sight.clone().divideScalar(met.norm));
          adsPt[id] = new THREE.Vector3(-s.x, -s.y, VM_FRAME.adsPullZ);
        } else adsPt[id] = new THREE.Vector3(0, 0, 0);
      }
      if (this._vmMuzzle) Object.assign(this._vmMuzzle, this._vmMuzzleExt || {});
    };
    // Braços FP vêm do personagem; se falharem, mostramos só a arma, nunca mãos genéricas.
    let arms = null;
    const _qsHands = new URLSearchParams(location.search).get('hands');
    // SÓ-ARMA por padrão, estilo UNREAL TOURNAMENT. Skins usam as mãos do viewmodel
    // autorado; o legado conserva as mãos procedurais apenas como fallback de carga.
    const WEAPON_ONLY = _qsHands !== '1' || !maosFpSuportadas(this.playerCharId);
    if (!FP_OFF && !WEAPON_ONLY) arms = buildFPArms({ id: this.playerCharId, team: this.playerFaction });
    if (arms) {
      root.add(arms.group);
      // Quem posiciona as armas é o _vmFrame, que deriva o ponto POR ARMA de len/gripZ e
      // garante alcance do braço arma a arma (medido em vm-mint-audit.mjs: folga mínima
      // 0,117 m em 26). A tabela antiga de 3 mounts fixos por classe pendurava uma AWP e
      // uma UZI no MESMO ponto — daí "mão solta no ar". Foi embora com o caminho Tripo.
      for (const k in models) {
        const g = models[k];
        const hR = g.getObjectByName('handR'), hL = g.getObjectByName('handL');
        if (hR) hR.visible = false;
        if (hL) hL.visible = false;
      }
    }
    // A skin que degradar ao modelo legado mantém mãos nos grips; sem skin, o modo
    // só-arma preserva o visual arcade.
    if (WEAPON_ONLY) for (const k in models) models[k].traverse((o) => {
      if (o.name === 'handR' || o.name === 'handL') o.visible = Boolean(this.playerWeaponSkins[k]);
    });
    this._weaponOnly = WEAPON_ONLY;
    // grip/ads expostos no objeto do VM (G3-R1): `grip[id]` é o PONTO DE EMPUNHADURA em
    // espaço do vm.root — contrato combinado com o agente de animação, que prende a mão nele
    // em todos os frames (saque/recarga/tiro) em vez de chutar um offset por classe.
    // `ads[id]` é o delta que centraliza a alça de mira. Ambos repovoados pelo _vmFrame.
    /* BUG-04 — o ViewModelRig (springs.js) estava escrito, TESTADO (vmrig-test.mjs, e a
       invariante RIG rodando em cima dele) e NUNCA IMPORTADO: o game.js só trazia o
       RecoilAxis. Ou seja, a régua validava código que não rodava, e o jogador ficava sem
       a recarga em fases e sem o carregador caindo. Aqui ele entra no viewmodel.
       O QUE O RIG PASSA A MANDAR: recarga (5 fases), saque, sway e respiração de idle.
       O QUE FICA NO CAMINHO ANTIGO, e por quê:
         • coice — os GANHOS (0.070/0.050/…) são lidos do TEXTO deste arquivo por
           tools/eval/vm-kick-sim.mjs (VM7/VM8). Trocar a fonte do coice cegaria as duas.
         • pose de ADS — `_adsPose`+`STATIC_CLASS` são lidos pelo auditor e pela AUD1.
         • bob — travado em `p.stepPhase`, o MESMO contador que dispara o som de passo
           (daí `bobGain: 0`: o rig calcula bobAmp, mas não soma deslocamento). */
    const vmObj = { root, models, awp, pistol, knife, arms, grip: gripPt, ads: adsPt, rot: vmRot, kick: 0, kickSide: 0, bobPhase: 0, rig: new ViewModelRig({ bobGain: 0 }), recoil: new RecoilAxis(11, 0.5, 0.12, 0.15) };
    // R1.b — ACÚMULO EM RAJADA. O 3º/4º argumento do RecoilAxis é o residual (tau, share):
    // a fatia do coice que NÃO volta pela mola e decai por `approach` com constante de tempo
    // tau. Com (0.28, 0.30) o resíduo de um tiro ainda valia ~70% quando o próximo saía
    // (600 RPM = 0,1 s entre tiros): o k empilhava de 0,77 (1 tiro) para 1,36 sustentado e a
    // arma ficava PRESA no alto durante a rajada inteira. Com (0.12, 0.15) o resíduo cai a
    // ~43% em 0,1 s e o k sustentado fica <= 1,0 — a curva volta a ~zero entre tiros, que é
    // o que dá a leitura de "cada tiro é um evento" em vez de "arma tremendo".
    this._vmFrame(true);   // 1º enquadramento (aspecto atual da câmera principal)
    // Monta o GLB de arma que chegou DEPOIS do preload (troca de arma / fim do preload
    // ocioso) e re-enquadra. Idempotente. Causa e medição: BUG-111 (KNOWN-BUGS.md).
    this._vmMontarTardio = (id) => {
      const g = models[id];
      if (!g || g.getObjectByName('rw')) return false;
      const rw = mountRw(g, id);
      if (!rw) return false;
      g.children.forEach((ch) => { if (ch.isMesh) ch.visible = false; });   // a caixa ficava visível por cima do GLB (BUG-121)
      alignHands(g, id);
      if (this._weaponOnly) g.traverse((o) => { if (o.name === 'handR' || o.name === 'handL') o.visible = false; });
      this._vmFrame(true);
      return true;
    };
    return vmObj;
  }
}
