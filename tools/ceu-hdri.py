#!/usr/bin/env python3
"""Assa um céu HDRI (Radiance .hdr) no panorama que o mapa carrega.

O sol sai do panorama, porque quem o desenha é a luz direcional do mapa, e o azimute gira até bater com ela.
O branco da imagem vale a nuvem mais clara fora do halo do sol: abaixo disso a luz fica linear, que é o que ilumina.

Uso: python3 tools/ceu-hdri.py <entrada.hdr> <saida.webp> --sol x,y,z [--chao rrggbb] [--branco 0.9] [--largura 4096]
"""
import argparse
import json

import numpy as np
from PIL import Image


def le_hdr(caminho):
    b = open(caminho, 'rb').read()
    i = b.index(b'\n\n') + 2
    j = b.index(b'\n', i)
    _, h, _, w = b[i:j].split()
    h, w, p = int(h), int(w), j + 1
    d = np.frombuffer(b, np.uint8)
    out = np.empty((h, w, 4), np.uint8)
    for y in range(h):
        if not (d[p] == 2 and d[p + 1] == 2):
            raise SystemExit('só leio .hdr com compressão por linha')
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(d[p])
                if n > 128:
                    out[y, x:x + n - 128, c] = d[p + 1]
                    x += n - 128
                    p += 2
                else:
                    out[y, x:x + n, c] = d[p + 1:p + 1 + n]
                    x += n
                    p += 1 + n
    return out[..., :3].astype(np.float32) * np.ldexp(1.0, out[..., 3].astype(int) - 136)[..., None].astype(np.float32)


def srgb(c):
    return np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-9, None) ** (1 / 2.4) - .055)


def linear(h):
    c = np.array([int(h[k:k + 2], 16) for k in (0, 2, 4)]) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('entrada')
    a.add_argument('saida')
    a.add_argument('--sol', required=True)
    a.add_argument('--chao', default='')
    a.add_argument('--branco', type=float, default=.9)
    a.add_argument('--largura', type=int, default=4096)
    a.add_argument('--qualidade', type=int, default=82)
    o = a.parse_args()
    im = le_hdr(o.entrada)
    h, w = im.shape[:2]
    lum = im @ np.array([.2126, .7152, .0722], np.float32)
    ang = (np.arange(w) + .5) / w * 2 * np.pi - np.pi
    el = np.pi / 2 - (np.arange(h) + .5) / h * np.pi
    ys, xs = np.unravel_index(np.argmax(lum[:h // 2]), (h // 2, w))
    sx, sy, sz = [float(v) for v in o.sol.split(',')]
    quer = np.arctan2(sz, sx)
    im = np.roll(im, int(round((quer - ang[xs]) / (2 * np.pi) * w)), 1)
    lum = np.roll(lum, int(round((quer - ang[xs]) / (2 * np.pi) * w)), 1)
    cosd = np.sin(el)[:, None] * np.sin(el[ys]) + np.cos(el)[:, None] * np.cos(el[ys]) * np.cos(ang - quer)[None]
    longe = cosd < np.cos(np.radians(14))
    da = np.cos(el)[:, None] * (np.pi / h) * (2 * np.pi / w)
    ceu, disco = np.zeros((h, w), bool), cosd > np.cos(np.radians(3))
    ceu[:h // 2] = True
    seno = np.sin(el)[:, None]
    e_ceu = float((lum * da * seno)[ceu & ~disco].sum())
    e_sol = float((np.where(disco & ceu, lum, 0) * da).sum())
    branco = float(np.quantile(lum[ceu & longe], .995))
    x = im * (o.branco / branco)
    m = x.max(2, keepdims=True)
    x = x * np.where(m > .8, (.8 + .2 * (1 - np.exp(-(np.maximum(m, .8) - .8) / .2))) / np.maximum(m, 1e-6), 1)
    # abaixo do horizonte o HDRI só espelha o céu: ali entra a cor do chão, que é a luz que sobe
    borda = np.median(x[h // 2 - 6:h // 2 - 1], axis=(0, 1))
    chao = linear(o.chao) if o.chao else borda * np.array([.42, .38, .33])
    t = np.clip(-el / np.radians(9), 0, 1)[:, None, None]
    fundo = borda + (chao - borda) * t ** .6
    x = np.where((el < 0)[:, None, None], fundo, x)
    tela = Image.fromarray((srgb(x) * 255 + .5).clip(0, 255).astype(np.uint8))
    if o.largura != w:
        tela = tela.resize((o.largura, o.largura // 2), Image.LANCZOS)
    tela.save(o.saida, quality=o.qualidade, method=6)
    zen = np.median(x[int(h * .02):int(h * .05)], axis=(0, 1))
    hx = lambda c: '%02x%02x%02x' % tuple(int(round(float(v) * 255)) for v in srgb(np.asarray(c)))
    print(json.dumps({'elevacao_do_sol': round(float(np.degrees(el[ys])), 1), 'sol_sobre_ceu': round(e_sol / e_ceu, 2), 'horizonte': hx(borda), 'zenite': hx(zen),
                      'claridade': round(float((x[:h // 2] @ np.array([.2126, .7152, .0722]) * da[:h // 2]).sum() / (2 * np.pi)), 3)}))


if __name__ == '__main__':
    main()
