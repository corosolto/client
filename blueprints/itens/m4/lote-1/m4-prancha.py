# Composição da folha de item da M4 (§10.6). Só cola os PNGs-fonte (traço do GLB) em 1:1
# e desenha por cima, em camada de composição: rótulos, âncoras (ponto + direções +Y e +Z),
# barra de escala e o boneco de 1,8 m com a arma na mesma escala. Não toca no traço.
# Uso: python m4-prancha.py <dir_fontes> <saida.png>
import sys, json, math
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1:3]
V = json.load(open(f'{src}/vistas-m4.json'))['vistas']
A = json.load(open(f'{src}/ancoras-m4.json'))
PXPM = V['perfil']['px_por_metro']
FB = ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSansBold.ttf', 26)
FM = ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSans.ttf', 20)
FS = ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSans.ttf', 16)
RED, GRN, BLU, GRY = (205, 0, 55), (0, 140, 60), (0, 90, 220), (90, 90, 90)
COR = {'punho': (205, 0, 55), 'guarda': (230, 120, 0), 'boca': (130, 0, 170), 'coronha': (0, 120, 120)}

img = {k: Image.open(f"{src}/{V[k]['arquivo']}").convert('RGB') for k in V}
pad, title = 60, 70
GAP = 300
W = pad + img['perfil'].width + GAP + img['frente'].width + GAP + img['costas'].width + GAP
LB = 120                                 # faixa branca de rótulos (acima do perfil, abaixo do topo)
row1 = title + 40 + LB + 10 + img['perfil'].height
row2 = 60 + img['topo'].height + LB + 110
mann_px_m = 380                         # escala do painel do boneco: 380 px por metro
row3 = 60 + int(1.8 * mann_px_m) + 80
H = row1 + row2 + row3 + 80
c = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(c)
d.text((pad, 18), 'M4 · folha de item (§10.6) · traço derivado de public/models/weapons/m4.glb · ortográfica, mesma escala nas 4 vistas (2000 px = 1 m)', fill=(30, 30, 30), font=FB)

pos = {}
x = pad; y = title + 40 + LB + 10
pos['perfil'] = (x, y); x += img['perfil'].width + GAP
pos['frente'] = (x, y); x += img['frente'].width + GAP
pos['costas'] = (x, y)
pos['topo'] = (pad, row1 + 60)
NOME_Y = {}
NOME = {'perfil': 'PERFIL (lado -X, boca à direita)', 'frente': 'FRENTE (boca)', 'costas': 'COSTAS (coronha)', 'topo': 'TOPO (boca à direita)'}
for k, (px, py) in pos.items():
    c.paste(img[k], (px, py))
    d.text((px, py - (LB + 30 if k == 'perfil' else 34)), NOME[k], fill=RED, font=FM)

def arrow(x0, y0, vx, vy, col, L=46, lab=None):
    n = math.hypot(vx, vy)
    if n < 0.2:                         # eixo perpendicular à tela: ponto (sai) ou xis (entra)
        return
    ux, uy = vx / n, vy / n; x1, y1 = x0 + ux * L, y0 + uy * L
    d.line([x0, y0, x1, y1], fill=col, width=3)
    a = math.atan2(uy, ux)
    for s in (2.6, -2.6):
        d.line([x1, y1, x1 - 12 * math.cos(a + s * 0.35), y1 - 12 * math.sin(a + s * 0.35)], fill=col, width=3)

def perp_symbol(x0, y0, sign, col, lab):
    # +Z saindo da tela = círculo com ponto; entrando = círculo com xis
    r = 9; d.ellipse([x0 + 22 - r, y0 - 30 - r, x0 + 22 + r, y0 - 30 + r], outline=col, width=2)
    if sign > 0: d.ellipse([x0 + 19, y0 - 33, x0 + 25, y0 - 27], fill=col)
    else: d.line([x0 + 16, y0 - 36, x0 + 28, y0 - 24], fill=col, width=2); d.line([x0 + 16, y0 - 24, x0 + 28, y0 - 36], fill=col, width=2)

LABELS = []
MOSTRAR = {'perfil': ['coronha', 'punho', 'guarda', 'boca'], 'topo': ['coronha', 'punho', 'guarda', 'boca'], 'frente': ['boca'], 'costas': ['coronha']}
for k, nomes in MOSTRAR.items():
    px, py = pos[k]; up = V[k]['cima_mais_Y_na_tela']; fw = V[k]['frente_mais_Z_na_tela']
    for n in nomes:
        ax, ay = V[k]['ancoras_px'][n]; X, Y = px + ax, py + ay; col = COR[n]
        r = 8; d.ellipse([X - r, Y - r, X + r, Y + r], outline=col, width=3); d.line([X - 14, Y, X + 14, Y], fill=col, width=2); d.line([X, Y - 14, X, Y + 14], fill=col, width=2)
        if math.hypot(*up) >= 0.2: arrow(X, Y, up[0], up[1], GRN, lab='+Y')
        else:
            # no topo a câmera olha -Y: +Y sai da tela (círculo com ponto, acima do marcador)
            r2 = 9; d.ellipse([X - r2, Y - 34 - r2, X + r2, Y - 34 + r2], outline=GRN, width=2); d.ellipse([X - 3, Y - 37, X + 3, Y - 31], fill=GRN)
        if math.hypot(*fw) >= 0.2: arrow(X, Y, fw[0], fw[1], BLU, lab='+Z')
        else:
            # na frente a câmera olha -Z: +Z sai da tela; nas costas olha +Z: +Z entra
            perp_symbol(X, Y, 1 if k == 'frente' else -1, BLU, '+Z')
        LABELS.append((k, n, X, Y, col))

# Rótulos fora do traço: perfil na faixa de cima, topo na faixa de baixo, frente/costas
# abaixo da vista. Cada rótulo tem fundo branco e uma linha-guia fina até a âncora.
BOXES = []
def place(k, n, X, Y, col, tx, ty):
    p = A['ancoras'][n]['ponto']
    t1, t2 = n, f"({p[0]:+.3f}, {p[1]:+.3f}, {p[2]:+.3f}) m"
    w = max(d.textlength(t1, font=FS), d.textlength(t2, font=FS)) + 12; h = 44
    bx0, by0 = int(tx), int(ty); box = (bx0, by0, bx0 + int(w), by0 + h)
    # linha-guia: da borda do rótulo mais próxima até a borda do marcador
    gx = min(max(X, box[0] + 6), box[2] - 6); gy = box[3] if ty < Y else box[1]
    ang = math.atan2(gy - Y, gx - X); sx, sy = X + 16 * math.cos(ang), Y + 16 * math.sin(ang)
    d.line([sx, sy, gx, gy], fill=col, width=1)
    d.rectangle(box, fill='white', outline=col, width=1)
    d.text((bx0 + 6, by0 + 3), t1, fill=col, font=FS); d.text((bx0 + 6, by0 + 23), t2, fill=col, font=FS)
    BOXES.append((k, n, box))
for k in ('perfil', 'topo', 'frente', 'costas'):
    px, py = pos[k]; items = sorted([l for l in LABELS if l[0] == k], key=lambda l: l[2])
    if k == 'perfil': ty = py - LB + 8
    elif k == 'topo': ty = py + img[k].height + 30
    else: ty = py + img[k].height + 14
    nextx = px
    for (_, n, X, Y, col) in items:
        w = 230
        tx = max(nextx, min(X - w / 2, px + img[k].width - w)) if k in ('perfil', 'topo') else px
        place(k, n, X, Y, col, tx, ty); nextx = tx + w + 20

# conferência automática: nenhum rótulo sobre traço da fonte nem sobre outro rótulo
def art_dark_in(box):
    for k, (px, py) in pos.items():
        ix0, iy0 = max(box[0], px), max(box[1], py); ix1, iy1 = min(box[2], px + img[k].width), min(box[3], py + img[k].height)
        if ix0 < ix1 and iy0 < iy1:
            reg = img[k].crop((ix0 - px, iy0 - py, ix1 - px, iy1 - py)).convert('L')
            if min(reg.getdata()) < 128: return k
    return None
CHECK = []
for i, (k, n, b) in enumerate(BOXES):
    hit = art_dark_in(b)
    over = [m for (k2, m, b2) in BOXES[i + 1:] if not (b[2] <= b2[0] or b2[2] <= b[0] or b[3] <= b2[1] or b2[3] <= b[1])]
    CHECK.append({'vista': k, 'ancora': n, 'caixa': list(b), 'sobre_traco': hit, 'sobre_outro_rotulo': over})
json.dump(CHECK, open(out.replace('.png', '-rotulos.json'), 'w'), indent=2, ensure_ascii=False)
bad = [x for x in CHECK if x['sobre_traco'] or x['sobre_outro_rotulo']]
print('rotulos:', len(CHECK), 'com conflito:', len(bad))

# barra de 10 cm em cada linha
for (bx, by) in [(pos['topo'][0], row1 + 60 + img['topo'].height + LB + 40)]:
    L = int(0.10 * PXPM); d.line([bx, by, bx + L, by], fill=(0, 0, 0), width=4)
    for t in (0, L): d.line([bx + t, by - 8, bx + t, by + 8], fill=(0, 0, 0), width=3)
    d.text((bx + L + 10, by - 12), '10 cm (200 px)', fill=(0, 0, 0), font=FM)

# boneco de 1,8 m com a arma na mesma escala (painel reduzido, 380 px/m)
oy = row1 + row2 + 70; ground = oy + int(1.8 * mann_px_m); bx = pad + 140
d.text((pad, oy - 40), 'ESCALA REAL · boneco de 1,8 m e a M4 com 0,84 m, os dois a 380 px por metro (composição)', fill=RED, font=FM)
h = 1.8 * mann_px_m; head = h / 7.5
col = (150, 150, 150)
d.ellipse([bx - head * 0.42, ground - h, bx + head * 0.42, ground - h + head], outline=col, width=3)
sh = ground - h + head * 1.25
d.line([bx, ground - h + head, bx, ground - h * 0.48], fill=col, width=3)
d.line([bx - head * 0.9, sh, bx + head * 0.9, sh], fill=col, width=3)
d.line([bx - head * 0.9, sh, bx - head * 1.1, ground - h * 0.45], fill=col, width=3)
d.line([bx + head * 0.9, sh, bx + head * 1.1, ground - h * 0.45], fill=col, width=3)
d.line([bx, ground - h * 0.48, bx - head * 0.5, ground], fill=col, width=3)
d.line([bx, ground - h * 0.48, bx + head * 0.5, ground], fill=col, width=3)
d.line([pad, ground, bx + 900, ground], fill=(180, 180, 180), width=2)
# cota de 1,8 m
d.line([bx - 120, ground - h, bx - 120, ground], fill=(0, 0, 0), width=2)
for t in (ground - h, ground): d.line([bx - 130, t, bx - 110, t], fill=(0, 0, 0), width=2)
d.text((bx - 115, ground - h / 2), '1,8 m', fill=(0, 0, 0), font=FM)
# a arma: o perfil-fonte reduzido para 380 px/m (sem esticar), apoiada na altura do quadril
k = mann_px_m / PXPM
gp = img['perfil'].resize((round(img['perfil'].width * k), round(img['perfil'].height * k)), Image.LANCZOS)
gx = bx + 160; gy = int(ground - h * 0.55 - gp.height / 2)
c.paste(gp, (gx, gy))
gl = int(0.84 * mann_px_m); m = round(V['perfil']['margem_px'] * k)
d.line([gx + m, gy + gp.height + 14, gx + m + gl, gy + gp.height + 14], fill=(0, 0, 0), width=2)
d.text((gx + m + gl // 2 - 30, gy + gp.height + 20), '0,84 m', fill=(0, 0, 0), font=FM)

leg = 'Âncoras no gun-space de weaponModel(\'m4\') (grip na origem, cano +Z, cima +Y, metros): punho e guarda = gripPoints, boca = measureGun, coronha = método derivado (2% mais recuados em -Z). Seta verde = +Y, seta azul = +Z (círculo com ponto: eixo saindo da tela; com xis: entrando). Tudo em cor é composição.'
d.text((pad, H - 50), leg, fill=GRY, font=FS)
c.save(out)
print(c.size)
