# Retoque determinístico: acrescenta o bloco liso do carregador ao close da tentativa 7.
# Desenha o fundo do bloco e as duas laterais; cada lateral sobe, na direção perpendicular ao
# receptor, a partir do canto de baixo até tocar o primeiro traço escuro (o fundo do receptor).
# Só pinta pixels hoje brancos (>= 245); nenhum traço existente é apagado, movido ou escurecido.
# Uso: python p4carregador.py <fonte> <spec.json> <saida.png>
import sys, json, math
import numpy as np
from PIL import Image, ImageDraw
src, spec, out = sys.argv[1:4]
S = json.load(open(spec))['carregador']
im = Image.open(src).convert('RGB'); A = np.array(im); g = A.mean(2); H, W = g.shape
ux, uy = S['direcao_para_baixo']; n = math.hypot(ux, uy); ux, uy = ux / n, uy / n
tx, ty = S['direcao_ao_longo_do_receptor']; n = math.hypot(tx, ty); tx, ty = tx / n, ty / n
D = S['canto_inf_tras']; C = (D[0] + tx * S['largura_px'], D[1] + ty * S['largura_px'])
def climb(p):
    # sobe a partir de p (oposto a 'para baixo') até achar pixel escuro; devolve o ponto de contato
    for s in range(1, 400):
        x, y = p[0] - ux * s, p[1] - uy * s
        if g[int(round(y)), int(round(x))] < 128: return (x, y), s
    raise SystemExit('lateral não encontrou o receptor')
topD, sD = climb(D); topC, sC = climb(C)
w = S['espessura_linha_px']
layer = Image.new('L', im.size, 0); dl = ImageDraw.Draw(layer)
for p, q in [(topD, D), (D, C), (C, topC)]: dl.line([tuple(p), tuple(q)], fill=255, width=w)
for p in (C, D): dl.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill=255)
ink = np.array(layer) > 0; paint = ink & (g >= 245)
O = A.copy(); O[paint] = (20, 20, 20); Image.fromarray(O).save(out)
changed = np.any(O != A, axis=2)
print(json.dumps({'canto_inf_tras': D, 'canto_inf_frente': [round(C[0], 1), round(C[1], 1)], 'contato_lateral_tras': [round(topD[0], 1), round(topD[1], 1)], 'contato_lateral_frente': [round(topC[0], 1), round(topC[1], 1)],
  'altura_lateral_px': [sD, sC], 'pixels_pintados': int(changed.sum()), 'pixels_nao_brancos_alterados': int((changed & (g < 245)).sum())}))
