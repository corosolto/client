# Composição das folhas dos itens fixos do Corisco (§10.6). Cola os PNGs-fonte em 1:1 e desenha
# por cima: âncoras (ponto + setas +Y/+Z ou símbolo de eixo perpendicular), rótulos em faixas brancas
# com linha-guia, barra de 10 cm, painel de camadas frente/trás, conferência da seleção sobre o
# personagem com cota de 1,8 m e um quadro de deformação. Não altera o traço.
# Uso: python itens-prancha.py <dir_item> <nome> <titulo> <saida.png>
import sys, json, math
from PIL import Image, ImageDraw, ImageFont

src, nome, titulo, out = sys.argv[1:5]
D = json.load(open(f'{src}/dados-{nome}.json'))
V = D['vistas']; ANC = D['ancoras']
PX = 2000
FB = ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSansBold.ttf', 26)
FM = ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSans.ttf', 20)
FS = ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSans.ttf', 16)
RED, GRN, BLU, GRY = (205, 0, 55), (0, 140, 60), (0, 90, 220), (90, 90, 90)
PAL = [(205, 0, 55), (230, 120, 0), (130, 0, 170), (0, 120, 120), (40, 90, 220), (120, 80, 0)]
COR = {k: PAL[i % len(PAL)] for i, k in enumerate(ANC)}

img = {k: Image.open(f"{src}/{V[k]['arquivo']}").convert('RGB') for k in V}
lay = {k: Image.open(f"{src}/camada-{k}.png").convert('RGB') for k in ('frente', 'tras')}
conf = {k: Image.open(f"{src}/conferencia-{k}.png").convert('RGB') for k in ('frente', 'perfil', 'costas')}
pad, GAP, LB = 60, 120, 110
order = ['frente', 'perfil', 'costas', 'topo']
W1 = pad + sum(img[k].width for k in order) + GAP * 3 + pad
rowH = max(img[k].height for k in order)
W2 = pad + lay['frente'].width + GAP + lay['tras'].width + pad
W3 = pad + sum(conf[k].width for k in conf) + 40 * 2 + 520
W = max(W1, W2 + 800, W3 + 200, 1800)
y_views = 70 + 40 + LB
y_lay = y_views + rowH + LB + 110
y_conf = y_lay + lay['frente'].height + 110
H = y_conf + max(c.height for c in conf.values()) + 120
c = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(c)
d.text((pad, 18), titulo, fill=(30, 30, 30), font=FB)

pos = {}; x = pad
for k in order: pos[k] = (x, y_views); x += img[k].width + GAP
NOME = {'frente': 'FRENTE', 'perfil': 'PERFIL DIREITO (frente à direita)', 'costas': 'COSTAS', 'topo': 'TOPO (frente para baixo)'}
for k in order:
    c.paste(img[k], pos[k]); d.text((pos[k][0], y_views - LB - 34), NOME[k], fill=RED, font=FM)

def arrow(x0, y0, vx, vy, col, L=40):
    n = math.hypot(vx, vy)
    ux, uy = vx / n, vy / n; x1, y1 = x0 + ux * L, y0 + uy * L
    d.line([x0, y0, x1, y1], fill=col, width=3); a = math.atan2(uy, ux)
    for s in (1, -1): d.line([x1, y1, x1 - 11 * math.cos(a + s * 0.45), y1 - 11 * math.sin(a + s * 0.45)], fill=col, width=3)
def perp(x0, y0, sign, col, dy):
    r = 8; cx, cy = x0 + 20, y0 + dy
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=col, width=2)
    if sign > 0: d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=col)
    else: d.line([cx - 5, cy - 5, cx + 5, cy + 5], fill=col, width=2); d.line([cx - 5, cy + 5, cx + 5, cy - 5], fill=col, width=2)

LABELS = []
for k in order:
    px, py = pos[k]; up = V[k]['cima_mais_Y_na_tela']; fw = V[k]['frente_mais_Z_na_tela']
    look = V[k]['eixos_tela']['olhar']
    for n, (ax, ay) in V[k]['ancoras_px'].items():
        X, Y = px + ax, py + ay; col = COR[n]
        d.ellipse([X - 7, Y - 7, X + 7, Y + 7], outline=col, width=3); d.line([X - 12, Y, X + 12, Y], fill=col, width=2); d.line([X, Y - 12, X, Y + 12], fill=col, width=2)
        if math.hypot(*up) >= 0.2: arrow(X, Y, up[0], up[1], GRN)
        else: perp(X, Y, 1 if look[1] < 0 else -1, GRN, -26)
        if math.hypot(*fw) >= 0.2: arrow(X, Y, fw[0], fw[1], BLU)
        else: perp(X, Y, 1 if look[2] < 0 else -1, BLU, 26)
        LABELS.append((k, n, X, Y, col))

BOXES = []
NUM = {n: i + 1 for i, n in enumerate(ANC)}
def art_dark(box):
    for k, (px, py) in pos.items():
        ix0, iy0 = max(box[0], px), max(box[1], py); ix1, iy1 = min(box[2], px + img[k].width), min(box[3], py + img[k].height)
        if ix0 < ix1 and iy0 < iy1 and min(img[k].crop((ix0 - px, iy0 - py, ix1 - px, iy1 - py)).convert('L').get_flattened_data()) < 128: return k
    return None
def overlaps(b):
    return any(not (b[2] <= o[0] or o[2] <= b[0] or b[3] <= o[1] or o[3] <= b[1]) for (_, _, o) in BOXES)
# balão numerado: procura em anéis crescentes a primeira posição em área branca sem bater em outro balão
for (k, n, X, Y, col) in LABELS:
    r = 13; placed = None
    for rad in range(60, 400, 12):
        for a in range(0, 360, 15):
            cx, cy = X + rad * math.cos(math.radians(a - 90)), Y + rad * math.sin(math.radians(a - 90))
            b = (int(cx - r - 3), int(cy - r - 3), int(cx + r + 3), int(cy + r + 3))
            if b[0] < 0 or b[1] < 70 or b[2] > W or b[3] > H: continue
            if art_dark(b) or overlaps(b): continue
            placed = (cx, cy, b); break
        if placed: break
    cx, cy, b = placed
    ang = math.atan2(cy - Y, cx - X)
    d.line([X + 14 * math.cos(ang), Y + 14 * math.sin(ang), cx - r * math.cos(ang), cy - r * math.sin(ang)], fill=col, width=1)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill='white', outline=col, width=2)
    t = str(NUM[n]); d.text((cx - d.textlength(t, font=FS) / 2, cy - 9), t, fill=col, font=FS)
    BOXES.append((k, n, b))
# tabela de âncoras (fora das vistas)
tx0 = pos['topo'][0] + img['topo'].width + 80 if False else W - 760
ty0 = y_lay - 40
d.text((tx0, ty0), 'ÂNCORAS (ponto em metros, direção cima +Y e frente +Z)', fill=RED, font=FM); ty0 += 30
for n, a in ANC.items():
    col = COR[n]; p = a['ponto']
    d.ellipse([tx0, ty0, tx0 + 24, ty0 + 24], outline=col, width=2); t = str(NUM[n]); d.text((tx0 + 12 - d.textlength(t, font=FS) / 2, ty0 + 3), t, fill=col, font=FS)
    d.text((tx0 + 34, ty0 + 2), n.replace('_', ' '), fill=col, font=FS)
    d.text((tx0 + 34, ty0 + 22), f"({p[0]:+.4f}, {p[1]:+.4f}, {p[2]:+.4f}) m · cima (0,1,0) · frente (0,0,1)", fill=(40, 40, 40), font=FS)
    met = a['metodo']; d.text((tx0 + 34, ty0 + 42), (met[:95] + '…') if len(met) > 96 else met, fill=GRY, font=FS)
    ty0 += 72

# barra de 10 cm
bx, by = pad, y_views + rowH + LB - 20
L = int(0.10 * PX); d.line([bx, by, bx + L, by], fill=(0, 0, 0), width=4)
for t in (0, L): d.line([bx + t, by - 8, bx + t, by + 8], fill=(0, 0, 0), width=3)
d.text((bx + L + 10, by - 12), '10 cm (200 px) · as 4 vistas na mesma escala (2000 px = 1 m)', fill=(0, 0, 0), font=FM)

# camadas
d.text((pad, y_lay - 40), 'CAMADAS (vista de frente): à esquerda o que fica À FRENTE do corpo, à direita o que fica ATRÁS do corpo; mesma escala', fill=RED, font=FM)
c.paste(lay['frente'], (pad, y_lay)); c.paste(lay['tras'], (pad + lay['frente'].width + GAP, y_lay))
cf = D['camadas_vista_frente']
d.text((pad, y_lay + lay['frente'].height + 8), f"frente: {cf['frente']['faces']} faces", fill=GRY, font=FS)
d.text((pad + lay['frente'].width + GAP, y_lay + lay['tras'].height + 8), f"atrás: {cf['tras']['faces']} faces", fill=GRY, font=FS)

# conferência + cota 1,8 m (500 px/m)
d.text((pad, y_conf - 40), 'CONFERÊNCIA DA SELEÇÃO sobre o personagem (frente, perfil direito, costas) · 500 px por metro · cota de 1,8 m', fill=RED, font=FM)
x = pad + 60
d.line([pad + 20, y_conf + conf['frente'].height - 30, pad + 20, y_conf + conf['frente'].height - 30 - int(1.8 * 500)], fill=(0, 0, 0), width=2)
d.text((pad + 26, y_conf + conf['frente'].height - 30 - int(0.9 * 500)), '1,8 m', fill=(0, 0, 0), font=FS)
for k in ('frente', 'perfil', 'costas'): c.paste(conf[k], (x, y_conf)); x += conf[k].width + 40
# quadro de deformação
tx, ty = x + 20, y_conf
d.text((tx, ty), 'DEFORMAÇÃO (pesos de esqueleto do GLB)', fill=RED, font=FM)
ty += 32
for j, w in D['deformacao']['pesos_medios_por_junta'].items(): d.text((tx, ty), f"{j}: {w:.3f}", fill=(30, 30, 30), font=FS); ty += 22
ty += 10
d.text((tx, ty), f"medidas (m): {D['bbox']['dimensoes_m']}", fill=(30, 30, 30), font=FS)

d.text((pad, H - 50), 'Âncoras no espaço do modelo (pose em T, pés em y=0, frente +Z, metros). Seta verde = +Y, seta azul = +Z; círculo com ponto = eixo saindo da tela, com xis = entrando. Tudo em cor é composição.', fill=GRY, font=FS)

# conferência automática de rótulos
def dark_in(box):
    for k, (px, py) in pos.items():
        ix0, iy0 = max(box[0], px), max(box[1], py); ix1, iy1 = min(box[2], px + img[k].width), min(box[3], py + img[k].height)
        if ix0 < ix1 and iy0 < iy1 and min(img[k].crop((ix0 - px, iy0 - py, ix1 - px, iy1 - py)).convert('L').get_flattened_data()) < 128: return k
    return None
CHECK = []
for i, (k, n, b) in enumerate(BOXES):
    over = [m for (k2, m, b2) in BOXES[i + 1:] if not (b[2] <= b2[0] or b2[2] <= b[0] or b[3] <= b2[1] or b2[3] <= b[1])]
    CHECK.append({'vista': k, 'ancora': n, 'numero': NUM[n], 'balao': list(b), 'sobre_traco': dark_in(b), 'sobre_outro_rotulo': over})
json.dump(CHECK, open(out.replace('.png', '-rotulos.json'), 'w'), indent=2, ensure_ascii=False)
print('rotulos', len(CHECK), 'conflitos', sum(1 for x in CHECK if x['sobre_traco'] or x['sobre_outro_rotulo']), c.size)
c.save(out)
