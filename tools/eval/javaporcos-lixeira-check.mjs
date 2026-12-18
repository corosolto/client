/*
 * Registra luma Rec.709 e resíduo médio absoluto da janela 5×5 em 1600×864.
 * Poses c05-lixo-avenida, câmera do juízo gauntlet-javaporco-cd-r3 de 13/12/2026.
 * Em pé, a base no M1 mede 1,19 e 2,15 de detalhe. O piso editorial em
 * média é 2,16. A luma usa a base local com tolerância de ±3,5.
 * A base local revirada mede 1,86 e 2,07 de detalhe.
 */
import { join } from 'node:path';
import sharp from 'sharp';

const estados = [
  ['inteiro', { left:750, top:235, width:115, height:95 }],
  ['revirado', { left:762, top:345, width:117, height:72 }],
];
const centesimo = x => +x.toFixed(2);
const faixaRevirada = (referencia, teto) =>
  [.87, teto].map(fator => centesimo(referencia * fator));

const limites = {
  inteiro: { low:{ luma:69.26, detalhe:[1.19,2.50] }, med:{ luma:65.03, detalhe:[2.16,2.85] } },
  revirado: { low:{ luma:63.14, detalhe:faixaRevirada(1.86,1.30) },
    med:{ luma:39.48, detalhe:faixaRevirada(2.07,1.15) } },
};

export function mutarTratamento(fonte) {
  const aplicar = "aplicarChapa(node, mapa, estado === 'revirado');";
  if (fonte.split(aplicar).length !== 2) throw Error('A aplicação da chapa da avenida não foi encontrada.');
  return fonte.replace(aplicar, 'void mapa;');
}

export async function medirCaixa(arquivo, recorte) {
  const img = sharp(arquivo);
  const { width, height } = await img.metadata();
  if (width !== 1600 || height !== 864) throw new Error(`Dimensões inválidas: ${arquivo}`);
  const rgb = await img.toColourspace('srgb').removeAlpha().extract(recorte).raw().toBuffer();
  const { width: w, height: h } = recorte;
  const luma = Float64Array.from({ length:w*h },
    (_, i) => .2126*rgb[3*i]+.7152*rgb[3*i+1]+.0722*rgb[3*i+2]);
  let soma = 0;
  for (let y=2; y<h-2; y++) for (let x=2; x<w-2; x++) {
    let media=0;
    for (let j=y-2; j<=y+2; j++) for (let i=x-2; i<=x+2; i++) media+=luma[j*w+i];
    soma+=Math.abs(luma[y*w+x]-media/25);
  }
  return { detalhe:+(soma/((w-4)*(h-4))).toFixed(2), luma:+(luma.reduce((a,b)=>a+b,0)/luma.length).toFixed(2) };
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file://').href) {
  const pasta = process.env.JAVAPORCOS_VISUAL_DIR;
  const prefixo = process.env.JAVAPORCOS_VISUAL_CIDADE;
  const args = process.argv.slice(2);
  const quadros = args.length || !pasta || !prefixo ? args
    : estados.flatMap(([estado]) => ['low','med'].map(perfil =>
      join(pasta, `${prefixo}-invasao_javaporcos-${perfil}-c05-lixo-avenida${estado==='revirado'?'-revirada':''}.png`)));
  if (quadros.length !== 4) throw Error('Informe INTEIRO_LOW INTEIRO_MED REVIRADO_LOW REVIRADO_MED.');
  let indice=0;
  for (const [estado, recorte] of estados) for (const perfil of ['low','med']) {
    const arquivo=quadros[indice++];
    const medido=await medirCaixa(arquivo,recorte);
    const ref=limites[estado][perfil];
    const luma=Math.abs(medido.luma-ref.luma)<=3.5;
    const detalhe=medido.detalhe>=ref.detalhe[0] && medido.detalhe<=ref.detalhe[1];
    const passou=luma && detalhe;
    console.log(JSON.stringify({estado,perfil,arquivo,medido,ref,luma,detalhe,passou}));
    if (!passou) process.exitCode=1;
  }
}
