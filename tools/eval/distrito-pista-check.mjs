/*
 * Aparência de Distrito Rural a 1600×864. Referência: juízo de 13/12/2026
 * gauntlet-javaporco-cd-r3, dados/pixels.json e dados/bordas.json.
 * Entrada: juízo previa-javaporco-cd-juizo-r1, 7244cdea, seção 5.
 * Nos dois recortes da entrada, o piso é o detalhe do Antes pareado.
 * Uso: node tools/eval/distrito-pista-check.mjs PASTA PREFIXO_BASE PREFIXO_CAND
 * Arquivos: PREFIXO-distrito_rural-QUALIDADE-POSE.png. Poses do juízo nas fotos.
 * Mutantes: recapture com o grão do albedo neutralizado ou com a borda de ombros
 * sobrepostos de a16d5bce ou sem o grão a meia distância. Os defeitos devem
 * falhar nas cláusulas correspondentes.
 */
import { join } from 'node:path';
import sharp from 'sharp';

const W = 1600, H = 864;
const entrada = [
  ['entrada-oeste', 180, 520, 200, 60],
  ['entrada-centro', 620, 520, 200, 60],
];
const poses = [
  ['d01-sulco', 620, 450, 250, 350],
  ['d01-cruzamento', 500, 640, 600, 200],
  ['saida', 100, 560, 800, 250],
];
// O pior quociente aprovado no pixel de referência do M1 foi 5,96/6,01.
// A margem até 0,97 cobre a quantização do comparativo entre renderizadores.
const FRACAO_DO_DETALHE = .97;
// A borda aprovada mediu até 0,096 m no M1 e 0,11 m na bancada.
const BORDA_MAX_M = .12;

function detalhe(d, w, h) {
  const l = Float64Array.from({length:w*h}, (_, i) => .2126*d[3*i]+.7152*d[3*i+1]+.0722*d[3*i+2]);
  const passo = w+1;
  const integral = new Float64Array(passo*(h+1));
  for (let y=0; y<h; y++) {
    let soma=0;
    for (let x=0; x<w; x++) {
      soma += l[y*w+x];
      integral[(y+1)*passo+x+1] = integral[y*passo+x+1] + soma;
    }
  }
  let erro=0;
  for (let y=2; y<h-2; y++) for (let x=2; x<w-2; x++) {
    const ini=(y-2)*passo, fim=(y+3)*passo;
    const media=(integral[fim+x+3]-integral[fim+x-2]-integral[ini+x+3]+integral[ini+x-2])/25;
    erro+=Math.abs(l[y*w+x]-media);
  }
  return { detalhe:erro/((w-4)*(h-4)), luma:l.reduce((a,b)=>a+b,0)/l.length };
}

const median = a => [...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
function borda(d, norte, x26) {
  // Plano zenital a 3 m, FOV 40°. A câmera do sul enxerga a pista na metade de cima.
  const metrosPorPixel = 6*Math.tan(20*Math.PI/180)/H;
  const colunas = x26 ? 1200 : W;
  const linhas = Array.from({length:H}, (_, y) => {
    const rgb = [0,0,0];
    for (let x=0; x<colunas; x++) for (let j=0; j<3; j++) rgb[j] += d[3*(y*W+x)+j];
    return rgb.map(v=>v/colunas);
  });
  if (!norte) linhas.reverse();
  const amostrar = (a,b) => [0,1,2].map(j=>median(linhas.slice(a,b).map(c=>c[j])));
  const pasto=amostrar(0,120), pista=amostrar(H-120,H);
  const eixo=pista.map((v,j)=>v-pasto[j]);
  const norma=eixo.reduce((s,v)=>s+v*v,0);
  if (norma < 64) throw Error('A câmera zenital perdeu a separação pista/pasto.');
  const t=linhas.map(c=>c.reduce((s,v,j)=>s+(v-pasto[j])*eixo[j],0)/norma);
  const suave=t.map((_,y)=>{
    const viz=t.slice(Math.max(0,y-3),y+4);
    return viz.reduce((a,b)=>a+b,0)/viz.length;
  });
  let g=4;
  for (let i=5; i<H-4; i++) if (suave[i+1]-suave[i-1]>suave[g+1]-suave[g-1]) g=i;
  let a=g,z=g;
  while(a>0 && suave[a]>.1) a--;
  while(z<H-1 && suave[z]<.9) z++;
  if (a===0 || z===H-1) throw Error('A borda não tem ambos os patamares no quadro.');
  return { larguraM:(z-a)*metrosPorPixel, centroPx:g };
}

export function mutarPista(fonte, defeito) {
  const trocar = (orig, nova) => {
    if (fonte.split(orig).length !== 2) throw Error(`Fonte da mutação ausente: ${defeito}`);
    fonte = fonte.replace(orig, nova);
  };
  if (defeito === 'sem-grao') {
    trocar('clamp(.87+(dot(grao,vec3(.73,1.08,.27))-.19)*6.8,.48,1.35)', '.87');
    trocar('relevo.xy*=mix(.62,.98,nitidezGrao);', 'relevo.xy*=.62;');
  } else if (defeito === 'sem-grao-entrada') {
    trocar('float misturaPedrisco = smoothstep(11.0,20.0,pegadaGrao);', 'float misturaPedrisco = 0.0;');
  } else if (defeito === 'borda-difusa') {
    // Reproduz os três ombros translúcidos da árvore a16d5bce.
    trocar("for (const {pts,largura} of ESTRADAS_RURAIS) caminho(pts,largura,'#967452');", `
    for (const [extra, cor] of [[.92,'rgba(143,111,76,.14)'],[.60,'rgba(147,114,80,.36)'],[.28,'rgba(153,119,85,.65)'],[0,'#967452']]) {
      for (const {pts,largura} of ESTRADAS_RURAIS) caminho(pts,largura+extra,cor);
    }`);
  } else throw Error(`Mutação desconhecida: ${defeito}`);
  return fonte;
}

async function ler(dir, fase, q, id, rect) {
  const arquivo=join(dir,`${fase}-distrito_rural-${q}-${id}.png`);
  const img=sharp(arquivo);
  const {width,height}=await img.metadata();
  if (width!==W || height!==H) throw Error(`Dimensões inválidas: ${arquivo}`);
  if (rect) img.extract(rect);
  return img.toColourspace('srgb').removeAlpha().raw().toBuffer();
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file://').href) {
  const [dir = process.env.JAVAPORCOS_VISUAL_DIR,
    base = process.env.JAVAPORCOS_VISUAL_BASE,
    candidato = process.env.JAVAPORCOS_VISUAL_DISTRITO] = process.argv.slice(2);
  if (!dir || !base || !candidato) throw Error('Informe PASTA PREFIXO_BASE PREFIXO_CAND.');
  for (const q of ['low','med']) {
    for (const [id,left,top,width,height] of poses) {
      const rect={left,top,width,height};
      const antes=detalhe(await ler(dir,base,q,id,rect),width,height);
      const depois=detalhe(await ler(dir,candidato,q,id,rect),width,height);
      const passou=depois.detalhe>=antes.detalhe*FRACAO_DO_DETALHE;
      console.log(JSON.stringify({q,id,antes,depois,passou}));
      if (!passou) process.exitCode=1;
    }
    for (const [id,left,top,width,height] of entrada) {
      const rect = {left,top,width,height};
      const medir = async fase => detalhe(await ler(dir,fase,q,'entrada',rect),width,height);
      const antes = await medir(base);
      const depois = await medir(candidato);
      const passou = depois.detalhe >= antes.detalhe;
      console.log(JSON.stringify({q,id,rect,antes,depois,passou}));
      if (!passou) process.exitCode = 1;
    }
    for(const polar of ['norte','sul']) for(const x of [16,26]) {
      const id=`${polar}-x${x}`;
      const antes=borda(await ler(dir,base,q,id),polar==='norte',x===26);
      const depois=borda(await ler(dir,candidato,q,id),polar==='norte',x===26);
      const passou=depois.larguraM<=BORDA_MAX_M;
      console.log(JSON.stringify({q,id,antes,depois,passou}));
      if (!passou) process.exitCode=1;
    }
  }
}
