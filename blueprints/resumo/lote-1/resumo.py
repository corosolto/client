# Prancha-resumo por personagem: compõe PNGs já existentes na pre-producao, sem redesenhar.
# Uso: python resumo.py <raiz_pp> <sha_pp> <saida_dir>
import sys, os, json, hashlib
from PIL import Image, ImageDraw, ImageFont

ROOT, SHA, OUT = sys.argv[1:4]
os.makedirs(OUT, exist_ok=True)
W, PAD, GAP = 2000, 40, 24
FB = ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSansBold.ttf', 40)
FH = ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSansBold.ttf', 24)
FM = ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSans.ttf', 20)
FS = ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSans.ttf', 15)
RED, GRY, INK = (190, 20, 50), (95, 95, 95), (25, 25, 25)
ACEITE_P1 = 'P1 aceita pelo Lampião (commit 6bc86b0)'
COR = 'cor e textura pintadas sobre a P1 aceita; sem aprovação registrada no RECIBO'
B1520 = 'Nota #1520: esta P3 veio do prompt do lote 1, que define a boca expressão por expressão (fechada só no neutro). A contradição da #1520 é do gerador novo (tools/personagens/blueprint.mjs) e não está nesta folha.'

def sha(p): return hashlib.sha256(open(p, 'rb').read()).hexdigest()

CHARS = {
  'dom-pedro-i': ('DOM PEDRO I', [
    [('P1 · traço, 4 vistas', 'rodada-2/p1.png', ACEITE_P1)],
    [('Cor', 'cor-textura/cor.png', COR), ('Textura', 'cor-textura/textura.png', '')],
    [('P2 · mãos', 'p2/p2-maos.png', 'aprovado_por: Lampião (recibo-p2.json)'),
     ('P3 · expressões', 'p3/p3-expressoes.png', 'aprovado_por: Lampião (recibo-p3.json)', B1520)],
  ]),
  'tiradentes': ('TIRADENTES', [
    [('P1 · traço, 4 vistas', 'rodada-2/p1.png', ACEITE_P1)],
    [('Cor', 'cor-textura/cor.png', COR), ('Textura', 'cor-textura/textura.png', '')],
    [('P2 · mãos', 'p2/p2-maos.png', 'aprovado_por: Lampião (recibo-p2.json)'),
     ('P3 · expressões', 'p3/p3-expressoes.png', 'aprovado_por: Lampião (recibo-p3.json)', B1520)],
    [('P4 · arma na mão (fuzil)', 'p4/p4-fuzil.png', 'aprovado_por: Lampião (recibo-p4.json)')],
  ]),
  'corisco': ('CORISCO', [
    [('P1 · traço, 4 vistas', 'rodada-2/p1.png', ACEITE_P1)],
    [('Cor', 'cor-textura/cor.png', COR), ('Textura', 'cor-textura/textura.png', '')],
    [('P2 · mãos', 'p2/p2-maos.png', 'aprovado_por: Lampião (recibo-p2.json)'),
     ('P3 · expressões', 'p3/p3-expressoes.png', 'aprovado_por: Lampião (recibo-p3.json, arte 5ab1c8d9); boca definida por expressão, sem a contradição da #1520; vitória em 3/4 espelhada na revisão, declarado no recibo')],
    [('P4 · arma na mão (fuzil)', 'p4/p4-fuzil.png', 'aprovado_por: Lampião (recibo-p4.json)')],
    [('Item fixo · chapéu', 'itens-fixos/chapeu/folha-chapeu.png', 'folha de item aceita (dados no diretório)'),
     ('Item fixo · bornais', 'itens-fixos/bornais/folha-bornais.png', 'folha de item aceita; cartucheiras pendentes de fonte')],
  ]),
}

def wrap(d, text, font, w):
    out, line = [], ''
    for word in text.split():
        t = (line + ' ' + word).strip()
        if d.textlength(t, font=font) > w and line: out.append(line); line = word
        else: line = t
    if line: out.append(line)
    return out

INDEX = []
for cid, (nome, rows) in CHARS.items():
    base = f'{ROOT}/blueprints/{cid}/lote-1'
    blocks, fontes = [], []
    tmp = ImageDraw.Draw(Image.new('RGB', (10, 10)))
    for row in rows:
        n = len(row); cw = (W - 2 * PAD - GAP * (n - 1)) // n
        cells = []
        for cell in row:
            titulo, rel, status = cell[0], cell[1], cell[2]
            aviso = cell[3] if len(cell) > 3 else None
            if rel:
                p = f'{base}/{rel}'; im = Image.open(p).convert('RGB')
                im = im.resize((cw, round(im.height * cw / im.width)), Image.LANCZOS)
                fontes.append((f'blueprints/{cid}/lote-1/{rel}', sha(p)))
            else:
                im = Image.new('RGB', (cw, round(cw * 0.45)), (246, 240, 240))
                dd = ImageDraw.Draw(im); dd.rectangle([0, 0, cw - 1, im.height - 1], outline=RED, width=4)
                for i, l in enumerate(wrap(dd, 'P3 PENDENTE', FB, cw - 40)): dd.text((20, im.height // 2 - 40 + i * 44), l, fill=RED, font=FB)
            st = wrap(tmp, status, FS, cw) if status else []
            av = wrap(tmp, aviso, FM, cw - 20) if aviso else []
            cells.append((titulo, im, st, av))
        hmax = max(30 + c[1].height + 6 + 18 * len(c[2]) + (len(c[3]) * 24 + 16 if c[3] else 0) for c in cells)
        blocks.append((cw, cells, hmax))
    foot = [f'Fontes (privadas): pre-producao@{SHA}'] + [f'{f}  ·  sha256 {h[:16]}…' for f, h in fontes]
    H = 120 + sum(b[2] + GAP for b in blocks) + 30 + 20 * len(foot) + 40
    c = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(c)
    d.text((PAD, 28), f'{nome} · prancha-resumo do lote 1', fill=INK, font=FB)
    d.text((PAD, 80), 'Composição dos PNGs já existentes na pre-producao, sem redesenho nem arte nova. Aceite final: Ruben.', fill=GRY, font=FM)
    y = 120
    for cw, cells, hmax in blocks:
        x = PAD
        for titulo, im, st, av in cells:
            d.text((x, y), titulo, fill=RED, font=FH); yy = y + 30
            c.paste(im, (x, yy)); d.rectangle([x, yy, x + im.width - 1, yy + im.height - 1], outline=(200, 200, 200))
            yy += im.height + 6
            for l in st: d.text((x, yy), l, fill=GRY, font=FS); yy += 18
            if av:
                d.rectangle([x, yy + 4, x + cw, yy + 12 + 24 * len(av)], fill=(255, 236, 200), outline=RED, width=2)
                for i, l in enumerate(av): d.text((x + 10, yy + 8 + 24 * i), l, fill=RED, font=FM)
            x += cw + GAP
        y += hmax + GAP
    d.line([PAD, y, W - PAD, y], fill=(200, 200, 200), width=2); y += 14
    for i, l in enumerate(foot): d.text((PAD, y + 20 * i), l, fill=GRY if i else INK, font=FS)
    out = f'{OUT}/resumo-{cid}.png'; c.save(out, optimize=True)
    INDEX.append({'personagem': nome, 'arquivo': os.path.basename(out), 'tamanho': list(c.size), 'fontes': [{'caminho': f, 'sha256': h} for f, h in fontes]})
    print(out, c.size)
json.dump({'pre_producao': SHA, 'pranchas': INDEX}, open(f'{OUT}/indice.json', 'w'), indent=2, ensure_ascii=False)
