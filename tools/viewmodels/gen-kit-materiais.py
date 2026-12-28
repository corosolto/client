"""Desenha os seis ladrilhos de material das armas em 1ª pessoa (feitos por código, sem fonte externa).
Cada pixel leva R,G = normal tangente e B = variação de aspereza e de tom (128 = neutro).
O ruído nasce no domínio da frequência, então emenda nas quatro bordas.
uso: python3 tools/viewmodels/gen-kit-materiais.py   (numpy e Pillow)"""
from pathlib import Path
import numpy as np
from PIL import Image

SAIDA = Path(__file__).resolve().parents[2] / 'public/models/vm-kit'
N = 512
fx = np.fft.fftfreq(N)[None, :] * N
fy = np.fft.fftfreq(N)[:, None] * N


def ruido(semente, centro, largura, alonga=1.0):
    """Ruído periódico com pico em `centro` ciclos por ladrilho; alonga > 1 estica ao longo de u."""
    r = np.random.default_rng(semente).standard_normal((N, N))
    f = np.hypot(fx * alonga, fy)
    peso = np.exp(-((np.log2(np.maximum(f, 1e-3)) - np.log2(centro)) ** 2) / (2 * largura ** 2))
    peso[0, 0] = 0
    z = np.real(np.fft.ifft2(np.fft.fft2(r) * peso))
    return z / z.std()


def riscos(semente, n, comprimento, inclina=0.35):
    """Riscos finos, quase no eixo da arma, com emenda periódica."""
    g = np.random.default_rng(semente)
    z = np.zeros((N, N))
    for _ in range(n):
        x, y, a = g.uniform(0, N), g.uniform(0, N), g.normal(0, inclina)
        passos = int(g.uniform(.3, 1) * comprimento)
        t = np.arange(passos)
        forca = g.uniform(.3, 1) * np.sin(np.pi * (t + .5) / passos)
        px, py = (x + t * np.cos(a)) % N, (y + t * np.sin(a)) % N
        i, j = py.astype(int), px.astype(int)
        np.maximum.at(z, (i, j), forca)
        np.maximum.at(z, ((i + 1) % N, j), forca * (py - i))
    return z


def grava(nome, altura, relevo, tom):
    dx = (np.roll(altura, -1, 1) - np.roll(altura, 1, 1)) * relevo
    dy = (np.roll(altura, -1, 0) - np.roll(altura, 1, 0)) * relevo
    z = 1 / np.sqrt(dx * dx + dy * dy + 1)
    rgb = np.stack([-dx * z * .5 + .5, -dy * z * .5 + .5, np.clip(tom * .5 + .5, 0, 1)], -1)
    im = Image.fromarray(np.round(rgb * 255).astype(np.uint8))
    im.save(SAIDA / f'{nome}.webp', quality=86, method=6)
    im.resize((N // 2, N // 2), Image.BOX).save(SAIDA / f'{nome}-256.webp', quality=86, method=6)
    print(nome, *(f'{(SAIDA / (nome + s + ".webp")).stat().st_size / 1024:.0f}KB' for s in ('', '-256')))


def main():
    SAIDA.mkdir(parents=True, exist_ok=True)
    mancha = ruido(1, 4, .7)
    fosco = ruido(2, 90, .55)
    r = riscos(3, 26, 150)
    grava('aco-fosfatizado', fosco - 2.2 * r, .075, .20 * fosco + .22 * mancha - .5 * r)

    escova = ruido(4, 70, .8, 22)
    r = riscos(5, 34, 260, .12)
    grava('aco-acetinado', escova - 1.4 * r, .06, .26 * escova + .18 * ruido(6, 5, .7) + .5 * r)

    seda = ruido(7, 120, .45)
    r = riscos(8, 20, 110, .6)
    grava('aluminio', seda - 1.6 * r, .045, .12 * seda + .26 * ruido(9, 5, .8) - .45 * r)

    casca = ruido(10, 44, .5)
    r = riscos(11, 18, 120, .7)
    grava('polimero-fosco', casca + .4 * seda - 1.2 * r, .06, .14 * casca + .24 * ruido(12, 4, .8) - .4 * r)

    grao = np.tanh(1.6 * ruido(13, 62, .22))
    grava('polimero-granulado', grao, .16, -.42 * grao + .14 * ruido(14, 4, .8))

    veio = ruido(15, 15, .75, 14)
    fibra = ruido(16, 90, .7, 26)
    poro = np.clip(ruido(17, 60, .5, 12) - 1.5, 0, None)
    anel = np.sin(2 * np.pi * (6 * np.arange(N)[:, None] / N) + 1.5 * ruido(18, 3, .5, 5))
    grava('madeira', .5 * fibra + .5 * veio - 2.4 * poro, .05, .24 * veio + .17 * anel + .13 * fibra - .7 * poro)


if __name__ == '__main__':
    main()
