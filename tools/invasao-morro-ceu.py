#!/usr/bin/env python3
"""Pinta o céu de fim de tarde da Invasão do Morro: véu claro de oeste a leste, sem foto e sem gerador de imagem.

As cores são as medidas no céu das 8 artes aprovadas (tools/eval/look-horizonte.py diz a do horizonte); a nuvem é ruído.
Uso: python3 tools/invasao-morro-ceu.py public/img/textures/sky_invasao_morro_tarde.webp
"""
import sys

import numpy as np
from PIL import Image

L, A = 4096, 2048
SOL = np.array([-120, 53.6, -8.4]) / np.linalg.norm([-120, 53.6, -8.4])   # o mesmo de LOOK.invasao_morro
sorte = np.random.default_rng(20261226)
GRADES = [sorte.random((64, 64)) for _ in range(6)]


def linear(c):
    c = np.asarray(c) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def ruido(u, v, k):
    g = GRADES[k % 6]
    x, y = np.floor(u), np.floor(v)
    a, b = u - x, v - y
    a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
    i, j = x.astype(int) % 64, y.astype(int) % 64
    p, q = (i + 1) % 64, (j + 1) % 64
    return (g[j, i] * (1 - a) + g[j, p] * a) * (1 - b) + (g[q, i] * (1 - a) + g[q, p] * a) * b


def fbm(u, v, oitavas, semente=0):
    s, t, w = 0, 0, 1.0
    for k in range(oitavas):
        s, t, w = s + w * ruido(u * 2 ** k + 17.3 * k + semente, v * 2 ** k + 9.1 * k, k + semente), t + w, w * .52
    return s / t


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# Altura em graus -> cor de tela que as artes mostram, já sem a nuvem.
FAIXAS = [(-90, (150, 128, 116)), (-4, (188, 164, 148)), (0, (250, 224, 201)), (8, (246, 222, 206)), (22, (224, 206, 207)), (45, (194, 185, 202)), (90, (154, 160, 190))]
az = ((np.arange(L) + .5) / L - .5) * 2 * np.pi
el = np.pi / 2 - (np.arange(A) + .5) / A * np.pi
graus = np.degrees(el)
base = np.stack([np.interp(graus, [f[0] for f in FAIXAS], linear([f[1] for f in FAIXAS])[:, c]) for c in range(3)], -1)
saida = np.empty((A, L, 3), np.float32)
for y0 in range(0, A, 128):
    e = el[y0:y0 + 128, None]
    dx, dy, dz = np.cos(e) * np.cos(az), np.sin(e) * np.ones_like(az), np.cos(e) * np.sin(az)
    cos = dx * SOL[0] + dy * SOL[1] + dz * SOL[2]
    c = np.repeat(base[y0:y0 + 128, None, :], L, 1)
    # Clarão largo do lado do sol; do outro lado o véu esfria um pouco e fica rosado.
    c = c * (1 + .30 * np.exp((cos - 1) * 2.2) + .9 * np.exp((cos - 1) * 26))[..., None]
    c = c * (1 + np.exp((cos - 1) * 5)[..., None] * np.array([.10, .0, -.14])) * (1 + suave(0, -1, cos)[..., None] * np.array([-.05, -.05, .02]))
    acima = dy > .01
    k = 1 / np.maximum(dy + .10, .02)
    u, v = dx * k, dz * k
    torto = fbm(u * .8, v * .8, 3, 2) - .5
    fio = fbm(u * .55 + torto * 1.4, v * 2.1 + torto * 1.9, 6, 1)
    tufo = fbm(u * 1.5 + torto, v * 1.5 - torto, 6, 3)
    some = suave(.02, .14, dy) * acima
    cirro = suave(.50, .78, fio) * some * .42
    nuvem = suave(.585, .70, tufo) * some * suave(.95, .35, dy) * .75
    sombra = suave(.60, .80, tufo)
    luz = np.clip(.5 + .5 * cos, 0, 1)[..., None]
    cor_cirro = linear((244, 226, 212)) * (1.02 + .22 * luz)
    cor_nuvem = (linear((243, 218, 203)) * (1.0 + .25 * luz)) * (1 - .6 * sombra[..., None]) + linear((214, 192, 194)) * .6 * sombra[..., None]
    c = c + (cor_cirro - c) * cirro[..., None]
    c = c + (cor_nuvem - c) * nuvem[..., None]
    saida[y0:y0 + 128] = c
branco = np.quantile(saida[:A // 2], .9995)
c = np.clip(saida / branco, 0, 1)
s = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055) * 255
s += sorte.normal(0, .7, s.shape)   # sem grão o degradê vira degrau no WebP
Image.fromarray(np.clip(s + .5, 0, 255).astype(np.uint8)).save(sys.argv[1], 'WEBP', quality=92, method=6)
print('branco', round(float(branco), 3))
