"""Decorado de las tres tierras: estatuas, raíces, relieves, hierba, armeros, dunas… Una malla ligera por pieza, con la
oclusión horneada en el color y el peso del viento en cada vértice. La textura fina la pone el material de la sala.

    python3 tools/blender/decorado.py [norte arena annwn] [--solo pieza,pieza]   → public/decorado/<tierra>.bin

La pieza mira a +Z. Las de muro tienen el muro en z=0 y salen hacia +Z; las de suelo se apoyan en y=0.
"""

import gzip
import json
import os
import struct
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import atuendo
import base
import enemigos as en
import utileria as ut
from enemigos import el, funde, tb
from piezas import TAU, Pieza, curva, esfera, extruir, torno, tubo, unir, unit, vec

RAIZ = os.path.join(AQUI, "..", "..")
rng = np.random.default_rng(7)
R = lambda a, b: a + (b - a) * rng.random()

PIEDRA, MADERA, HIERRO = (1.0, 1.0, 1.0), (1.25, 1.05, 0.85), (1.5, 1.45, 1.4)
HUESO, ORO, CERA = (2.1, 1.85, 1.4), (3.2, 2.1, 0.62), (2.3, 2.0, 1.5)
MUSGO, TIERRA, ARENA = (0.62, 0.86, 0.34), (0.62, 0.47, 0.33), (2.1, 1.55, 0.95)
HOJA, HOJA2, SECA = (0.055, 0.105, 0.026), (0.085, 0.130, 0.030), (0.150, 0.110, 0.045)


# ───────────────────────────────────────── taller
def ruido(V):
    """ruido de valores, suave, entre -1 y 1"""
    V = np.asarray(V, float)
    i = np.floor(V).astype(np.int64)
    f = V - i
    f = f * f * (3 - 2 * f)
    s = 0
    for k in range(8):
        d = np.array([k & 1, k >> 1 & 1, k >> 2 & 1])
        q = i + d
        n = (q[:, 0] * 374761393 + q[:, 1] * 668265263 + q[:, 2] * 1274126177) & 0xFFFFFFFF
        n = ((n ^ (n >> 13)) * 1103515245) & 0xFFFFFFFF
        s = s + (n ^ (n >> 16)) / 4294967295 * np.prod(np.where(d, f, 1 - f), axis=1)
    return s * 2 - 1


def bola(c, r):
    return esfera((0, 0, 0), r, 9, 6).mover(*c)


def tri(p):
    F = []
    for c in p.F:
        c = tuple(dict.fromkeys(int(i) for i in c))
        F += [(c[0], c[k], c[k + 1]) for k in range(1, len(c) - 1)]
    return np.array(F, int).reshape(-1, 3)


def de(p, mat="wall", tinte=PIEDRA, viento=None, ang=42, luz=True):
    """viento: 0..1 por vértice, o función de los vértices"""
    p.mt, p.tn, p.vi, p.an, p.lz = mat, tinte, viento, ang, luz
    return p


def talla(ps, paso=0.03, meta=1500, amp=0.012, esc=2.5, suave=3, semilla=1):
    """funde volúmenes, los gasta con ruido y los deja ligeros"""
    q = funde(ps, paso, suave)
    V, F = q.V, tri(q)
    n = en.normales(V, F, 180)
    N = np.zeros_like(V)
    np.add.at(N, F.ravel(), n.reshape(-1, 3))
    N = unit(N)
    a = ruido(V * esc + semilla * 3.1) * 0.6 + ruido(V * esc * 2.7 + semilla) * 0.4
    V = V + N * (a * amp)[:, None]
    col = base.limpiar("talla")
    V, F = en.aligera(Pieza(V, [tuple(f) for f in F]), meta, col)
    return Pieza(V, [tuple(f) for f in F])


def caja(w, h, d, x=0, y=0, z=0, b=0.012):
    return extruir([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], d, min(b, d * 0.3)).mover(x, y, z - d / 2)


def cil(r, h, n=12, r2=None):
    r2 = r if r2 is None else r2
    return torno([(1e-3, 0), (r, 0), (r2, h), (1e-3, h)], n)


def tiras(cs, w, mira=(0, 0, 1)):
    """hojas largas sin grosor: una cinta por curva (la cara doble la pone el material)"""
    V, F = [], []
    for c, a in zip(cs, w):
        c = np.asarray(c, float)
        t = unit(np.gradient(c, axis=0))
        s = np.cross(t, mira if len(np.shape(mira)) == 1 else mira[0])
        s = unit(np.where(np.linalg.norm(s, axis=1, keepdims=True) < 1e-3, [1, 0, 0], s))
        k = np.linspace(0, 1, len(c))[:, None]
        g = a * np.sin(np.pi * (0.12 + 0.88 * k) ** 0.7) + 0.001
        n = sum(len(v) for v in V)
        V.append(np.stack([c - s * g, c + s * g], 1).reshape(-1, 3))
        F += [(n + 2 * i, n + 2 * i + 1, n + 2 * i + 3, n + 2 * i + 2) for i in range(len(c) - 1)]
    return Pieza(np.concatenate(V), F)


def hojas(P, D, l, w):
    """hojitas de rombo: base, dirección, largo y ancho"""
    V, F = [], []
    for p, d in zip(np.asarray(P, float), np.asarray(D, float)):
        d = unit(d)
        s = unit(np.cross(d, unit([R(-1, 1), R(-0.4, 1), R(-1, 1)])))
        k = R(0.7, 1.25)
        n = len(V) * 4
        u = np.cross(s, d) * l * 0.12
        V.append([p, p + d * l * k * 0.45 + s * w * k + u, p + d * l * k, p + d * l * k * 0.45 - s * w * k + u])
        F += [(n, n + 1, n + 2, n + 3)]
    return Pieza(np.array(V).reshape(-1, 3), F)


def tono(c, a=0.25, esc=3.0):
    """color con manchas"""
    return lambda V: np.array(c) * (1 + a * ruido(V * esc + 5))[:, None]


def mezcla(c0, c1, f):
    def g(V):
        k = np.clip(f(V), 0, 1)[:, None]
        return np.array(c0) * (1 - k) + np.array(c1) * k

    return g


def musgoso(c=PIEDRA, y0=0.3, y1=1.4, k=0.8):
    """musgo que sube desde el suelo y se posa en lo que mira arriba"""
    return mezcla(c, MUSGO, lambda V: k * (0.35 + 0.9 * ruido(V * 2.3 + 2)) * (1.2 - np.clip((V[:, 1] - y0) / (y1 - y0), 0, 1)) + 0.12)


def espiral(r, vueltas=2.6, n=60):
    t = np.linspace(0, 1, n)
    a = t * TAU * vueltas
    return np.c_[np.cos(a) * r * t, np.sin(a) * r * t]


def craneo(x, y, z, s=1.0, ry=0.0):
    q = funde([el((0, 0.115, -0.01), (0.078, 0.082, 0.095)), el((0, 0.055, 0.050), (0.052, 0.050, 0.045)), el((0, 0.012, 0.052), (0.042, 0.022, 0.040))], 0.013, 3)
    c = base.limpiar("cr")
    V, F = en.aligera(q, 260, c)
    V = V.copy()
    for g in (-1, 1):  # cuencas
        d = np.linalg.norm((V - [g * 0.030, 0.098, 0.075]) / [0.024, 0.026, 0.05], axis=1)
        V[:, 2] -= np.where(d < 1, 0.05 * (1 - d), 0)
    return de(Pieza(V, [tuple(f) for f in F]).escalar(s).girar((0, 1, 0), ry).mover(x, y, z), "wall", HUESO)


def fuste(x, z, h, r=0.02, mat="wood", t=MADERA):
    return de(tubo([(x, 0, z), (x, h, z)], r, 7), mat, t)


# ───────────────────────────────────────── el norte
def rey():
    """rey de piedra con las manos sobre el pomo de su espada"""
    C, P = atuendo.vestir("guerrero_3")
    P = [p for p in P if not hasattr(p, "cad") and p.hueco not in ("armaR", "armaL", "escudo", "manto")]
    P.append(en.piel_de(C, (1, 1, 1), P))
    ca = C.J["hips"][1]
    P.append(en.tonel(C, ca + 0.05, ca - 0.52, 0.17, 0.25, (1, 1, 1), ondas=13))
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    g = {"ulL": [(Z, 0.07)], "ulR": [(Z, -0.07)], "head": [(X, 0.16)]}
    for s, k in (("L", 1), ("R", -1)):
        g["ua" + s] = [(Z, -0.62 * k), (X, -0.42)]
        g["la" + s] = [(X, -0.75), (Y, -0.95 * k), (Z, -0.05 * k)]
    ut.posar(C, P, g)
    y = min(p.V[:, 1].min() for p in P)
    for p in P:
        p.V = p.V - [0, y, 0]
    c = C.ojos[:, :3].mean(0) - [0, y, 0]
    # manto, barba y corona
    ys = c[1] - 0.22
    f = lambda u, v: ((u - 0.5) * (0.52 + 0.34 * v) * 1.0, ys - v * (ys - 0.02), -0.13 - 0.09 * np.cos((u - 0.5) * np.pi) - 0.10 * v + 0.030 * np.sin(u * 34) * v)
    from piezas import lamina

    P.append(lamina(f, 41, 14, 0.05))
    P.append(torno([(0.098, 0.0), (0.112, 0.01), (0.116, 0.06), (0.100, 0.07)], 24).mover(c[0], c[1] + 0.045, c[2] - 0.085))
    for i in range(9):
        a = i * TAU / 9
        P.append(tb([(np.sin(a) * 0.108, 0, np.cos(a) * 0.108), (np.sin(a) * 0.122, 0.09, np.cos(a) * 0.122)], [0.020, 0.004], 5).mover(c[0], c[1] + 0.10, c[2] - 0.085))
    for i in range(13):
        t = -1.2 + 2.4 * i / 12
        q = c + [np.sin(t) * 0.062, -0.075, -0.055 + np.cos(t) * 0.075]
        P.append(tb([q, q + [np.sin(t) * 0.02, -0.12, 0.035], q + [-np.sin(t) * 0.02, -0.27 + 0.05 * abs(t), 0.03]], [0.020, 0.026, 0.006], 6))
    m = (C.J["haL"] + C.J["haR"]) / 2
    zs, hs = 0.40, 1.08
    P += [caja(0.105, hs - 0.12, 0.030, 0, 0.0, zs, 0.012), caja(0.36, 0.05, 0.07, 0, hs - 0.14, zs), tubo([(0, hs - 0.10, zs), (0, hs + 0.12, zs)], 0.024, 8), el((0, hs + 0.15, zs), (0.045, 0.045, 0.045))]
    V, F = ut.junta(P, 9000)
    q = de(Pieza(V, [tuple(f) for f in F]), "wall", tono((1.12, 1.12, 1.16), 0.14), ang=48)
    pie = talla([caja(1.0, 0.34, 0.9, 0, -0.64, 0.05), caja(0.82, 0.32, 0.74, 0, -0.32, 0.05)], 0.035, 700, 0.02)
    P = [q, de(pie, "wall", (0.9, 0.9, 0.92))]
    for p in P:
        p.V = (p.V + [0, 0.64, 0]) * 1.45
    return P


def dragon():
    """poste de proa con cabeza de dragón"""
    c = curva([(0, 0, 0), (0, 1.1, 0.02), (0, 1.9, 0.10), (0, 2.45, 0.02), (0, 2.75, 0.22), (0, 2.62, 0.62)], 40)
    r = np.interp(np.linspace(0, 1, 40), [0, 0.5, 0.75, 0.9, 1], [0.17, 0.135, 0.125, 0.16, 0.07])
    ps = [tubo(c, r, 14), el((0, 2.74, 0.24), (0.17, 0.17, 0.22)), el((0, 2.50, 0.42), (0.075, 0.045, 0.24))]
    for g in (-1, 1):
        ps += [tb([(g * 0.10, 2.86, 0.16), (g * 0.24, 3.02, -0.02), (g * 0.20, 3.22, -0.16)], [0.05, 0.035, 0.008], 7), el((g * 0.115, 2.80, 0.36), (0.045, 0.045, 0.05))]
    P = [de(talla(ps, 0.024, 1900, 0.008, 5), "wood", (1.5, 1.1, 0.78))]
    for k in range(6):  # lacería que sube por el fuste
        t = np.linspace(0, 1, 26)
        a = t * TAU * 1.5 + k * np.pi / 3
        P.append(de(tubo(np.c_[np.sin(a) * 0.165, 0.25 + t * 1.5, np.cos(a) * 0.165 + 0.02 * t], 0.020, 5), "wood", (2.2, 1.55, 0.95)))
    for i in range(8):
        P.append(de(tb([(0, 2.55 + 0.02 * i, 0.44 + 0.0 * i), (0, 2.5, 0.5)], [0.001, 0.001], 3).mover(0, 0, 0), "wood", MADERA) if False else de(tb([((i % 2 - 0.5) * 0.11, 2.565, 0.32 + 0.04 * i), ((i % 2 - 0.5) * 0.10, 2.50, 0.33 + 0.04 * i)], [0.014, 0.002], 5), "wall", HUESO))
    for g in (-1, 1):
        P.append(de(bola((g * 0.135, 2.80, 0.385), (0.026, 0.026, 0.024)), "iron", ORO))
    P.append(de(talla([el((0, 0.05, 0), (0.42, 0.16, 0.40))], 0.05, 300, 0.05), "wall", (0.85, 0.85, 0.85)))
    return P


def candelabro():
    P = [de(tubo([(0, 0.1, 0), (0, 1.62, 0)], [0.030, 0.022], 8), "iron", HIERRO)]
    for k in range(3):
        a = k * TAU / 3
        d = vec(np.sin(a), 0, np.cos(a))
        P.append(de(tb([(0, 0.34, 0), d * 0.16 + [0, 0.18, 0], d * 0.34 + [0, 0.02, 0]], [0.022, 0.022, 0.030], 6), "iron", HIERRO))
    P.append(de(torno([(0.03, 0.80), (0.055, 0.83), (0.055, 0.87), (0.03, 0.90)], 10), "iron", HIERRO))
    pts = [(0, 1.62, 0)] + [(np.sin(k * TAU / 5) * 0.36, 1.46, np.cos(k * TAU / 5) * 0.36) for k in range(5)]
    for x, y, z in pts:
        if x or z:
            P.append(de(tb([(0, 1.24, 0), (x * 0.6, 1.17, z * 0.6), (x, 1.30, z), (x, y, z)], [0.016, 0.018, 0.016, 0.012], 5), "iron", HIERRO))
        P.append(de(torno([(1e-3, 0), (0.06, 0.012), (0.075, 0.03), (1e-3, 0.02)], 10).mover(x, y, z), "iron", HIERRO))
        h = R(0.12, 0.26)
        P.append(de(cil(0.034, h, 8, 0.028).mover(x, y + 0.02, z), "wall", CERA))
        P.append(de(cil(0.022, 0.03, 6).mover(x, y + 0.02 + h, z), "glow", (1.0, 0.42, 0.12), luz=False))
        P[-1].llama = (x, y + 0.04 + h, z)
    return P


def lampara():
    """corona de velas colgada de una ménsula del muro; el origen está en el muro, a la altura del brazo"""
    z0, y0 = 1.05, -1.15
    P = [de(tb([(0, 0, 0), (0, 0.10, 0.5), (0, 0.0, z0)], [0.05, 0.04, 0.03], 7), "iron", HIERRO), de(tb([(0, -0.55, 0), (0, -0.20, 0.35), (0, 0.04, 0.62)], [0.035, 0.03, 0.022], 6), "iron", HIERRO), de(caja(0.22, 0.8, 0.05, 0, -0.6, 0.03), "iron", HIERRO)]
    n = 8
    from piezas import anillo

    P.append(de(anillo(0.52, 0.032, 26, 6, aplana=1.8).mover(0, y0, z0), "iron", HIERRO, 0.5))
    for k in range(4):
        a = k * TAU / 4
        P.append(de(tubo([(0, -0.02, z0), (np.sin(a) * 0.51, y0, z0 + np.cos(a) * 0.51)], 0.012, 4), "iron", HIERRO, lambda V: np.clip(-V[:, 1] / 1.15, 0, 1) * 0.5))
    for k in range(n):
        a = (k + 0.5) * TAU / n
        x, z = np.sin(a) * 0.52, z0 + np.cos(a) * 0.52
        h = R(0.10, 0.20)
        P.append(de(cil(0.036, h, 8, 0.030).mover(x, y0 + 0.03, z), "wall", CERA, 0.5))
        P.append(de(cil(0.022, 0.03, 6).mover(x, y0 + 0.03 + h, z), "glow", (1.0, 0.42, 0.12), luz=False))
        if k % 2:
            P[-1].llama = (x, y0 + 0.05 + h, z)
    return P


def armero():
    P = [de(caja(0.10, 1.75, 0.10, x, 0, 0.22), "wood", MADERA) for x in (-0.95, 0.95)]
    P += [de(caja(2.05, 0.10, 0.08, 0, y, 0.24), "wood", (1.45, 1.2, 0.95)) for y in (0.42, 1.35)]
    P += [de(caja(0.12, 0.10, 0.62, x, 0, 0.30), "wood", MADERA) for x in (-0.95, 0.95)]
    for i, x in enumerate((-0.74, -0.44, 0.40, 0.70)):
        t = R(-0.05, 0.05)
        L = [de(tubo([(x, 0.02, 0.36), (x + t, 1.95 if i % 2 else 1.55, 0.29)], 0.018, 6), "wood", (1.7, 1.35, 1.0))]
        if i % 2:  # lanza
            L.append(de(extruir([(-0.05, 0), (0, -0.09), (0.05, 0), (0, 0.27)], 0.02, 0.008).mover(x + t, 1.98, 0.28), "iron", (2.2, 2.2, 2.2)))
        else:  # hacha
            L.append(de(extruir([(0, -0.05), (0.13, -0.15), (0.17, 0.0), (0.13, 0.14), (0, 0.06)], 0.03, 0.012).mover(x + t, 1.42, 0.28), "iron", (2.1, 2.1, 2.1)))
        P += L
    P += escudo_redondo((0.0, 0.92, 0.34), 0.40, (1.9, 0.62, 0.40), 0.10)
    P += [de(tubo([(0.18, 0.02, 0.50), (0.10, 0.92, 0.30)], 0.02, 6), "wood", MADERA)] if False else []
    return P


def escudo_redondo(c, r, col, incl=0.0):
    t = np.linspace(0, 1, 6)
    p = torno([(1e-3, 0.10)] + [(r * q, 0.10 * (1 - q * q)) for q in t[1:]] + [(r, -0.02), (1e-3, 0.06)], 22)
    a = lambda V: np.where((np.floor(np.arctan2(V[:, 0], V[:, 1] + 1e-6) / TAU * 8) % 2 == 0)[:, None], np.array(col), np.array((1.5, 1.35, 1.05)))
    q = [de(p, "wood", None), de(torno([(r * 0.98, -0.03), (r * 1.04, -0.02), (r * 1.04, 0.02), (r * 0.98, 0.03)], 22), "iron", HIERRO), de(torno([(1e-3, 0.17), (0.07, 0.15), (0.11, 0.08), (0.13, 0.07)], 14), "iron", (2.0, 2.0, 2.0))]
    for x in q:
        x.girar((1, 0, 0), np.pi / 2)
    q[0].tn = a
    for x in q:
        x.girar((1, 0, 0), -incl).mover(*c)
    q[0].tn = lambda V: a(V - np.array(c))
    return q


def panoplia():
    """escudo y dos hachas cruzadas en el muro"""
    P = []
    for g in (-1, 1):
        P.append(de(tubo([(-g * 0.62, -0.72, 0.06), (g * 0.62, 0.72, 0.06)], 0.022, 6), "wood", (1.7, 1.3, 0.9)))
        h = extruir([(0, -0.08), (0.18, -0.22), (0.25, 0.0), (0.18, 0.20), (0, 0.09)], 0.035, 0.014)
        P.append(de(h.escalar([g, 1, 1]).girar((0, 0, 1), -g * 0.70).mover(g * 0.55, 0.64, 0.05) if g > 0 else Pieza(h.V * [-1, 1, 1], [f[::-1] for f in h.F]).girar((0, 0, 1), 0.70).mover(-0.55, 0.64, 0.05), "iron", (2.2, 2.2, 2.2)))
    return P + escudo_redondo((0, 0, 0.12), 0.46, (0.55, 0.75, 1.35))


def estante():
    P = [de(caja(0.08, 2.2, 0.46, x, 0, 0.24), "wood", MADERA) for x in (-0.86, 0.86)]
    P += [de(caja(1.70, 0.06, 0.44, 0, y, 0.24), "wood", (1.45, 1.2, 0.95)) for y in (0.12, 0.72, 1.30, 1.86)]
    P.append(de(caja(1.86, 0.10, 0.52, 0, 2.18, 0.25), "wood", MADERA))
    for y in (0.18, 0.78, 1.36, 1.92):
        x = -0.76
        while x < 0.72:
            k = rng.random()
            if k < 0.60 and y < 1.9:  # libros
                n = int(R(2, 6))
                for _ in range(n):
                    w, h = R(0.035, 0.075), R(0.26, 0.40)
                    c = [(1.5, 0.45, 0.32), (0.5, 0.62, 0.9), (1.1, 0.8, 0.4), (0.5, 0.75, 0.45), (0.9, 0.75, 0.6)][int(R(0, 4.99))]
                    P.append(de(caja(w, h, 0.26, x + w / 2, y, 0.26, 0.006).girar((0, 0, 1), R(-0.04, 0.04), (x, y, 0)), "wood", c))
                    x += w + 0.004
            elif k < 0.78:  # tarro
                r = R(0.07, 0.11)
                P.append(de(torno([(1e-3, 0), (r * 0.7, 0), (r, r * 0.9), (r * 0.9, r * 1.9), (r * 0.5, r * 2.3), (r * 0.6, r * 2.5), (1e-3, r * 2.3)], 12).mover(x + r, y, 0.26), "wall", [(1.5, 0.95, 0.65), (0.8, 1.0, 1.1)][int(R(0, 1.99))]))
                x += r * 2 + 0.03
            elif k < 0.90:
                P.append(craneo(x + 0.10, y, 0.26, 1.0, R(-0.5, 0.5)))
                x += 0.24
            else:
                x += R(0.1, 0.3)
    return P


def nicho():
    """losa de tumba en pie con un caballero yacente en relieve"""
    P = [de(talla([caja(1.25, 2.75, 0.22, 0, 0, 0.11)], 0.04, 420, 0.014), "wall", (0.92, 0.92, 0.95))]
    arco = [(-0.60, 0.15), (-0.60, 2.2)] + [(-0.60 * np.cos(a), 2.2 + 0.42 * np.sin(a)) for a in np.linspace(0.2, np.pi - 0.2, 9)] + [(0.60, 2.2), (0.60, 0.15)]
    P.append(de(tubo([(x, y, 0.25) for x, y in arco], 0.055, 7), "wall", (1.15, 1.15, 1.18)))
    ps = [el((0, 2.12, 0.28), (0.13, 0.17, 0.14)), el((0, 1.62, 0.25), (0.30, 0.34, 0.14)), el((0, 1.15, 0.24), (0.22, 0.34, 0.12))]
    for g in (-1, 1):
        ps += [tb([(g * 0.28, 1.80, 0.25), (g * 0.36, 1.45, 0.30), (g * 0.08, 1.42, 0.40)], [0.085, 0.075, 0.055], 9), tb([(g * 0.11, 1.05, 0.25), (g * 0.12, 0.62, 0.27), (g * 0.13, 0.28, 0.28)], [0.12, 0.10, 0.075], 9), el((g * 0.14, 0.24, 0.36), (0.07, 0.05, 0.11))]
    P.append(de(talla(ps, 0.026, 2200, 0.010, 4), "wall", (1.18, 1.18, 1.2)))
    P += [de(caja(0.085, 1.25, 0.04, 0, 0.28, 0.42), "wall", (1.3, 1.3, 1.3)), de(caja(0.34, 0.06, 0.06, 0, 1.38, 0.43), "wall", (1.3, 1.3, 1.3))]
    return P


def jaula():
    """jaula colgada con quien no volvió"""
    y0 = -1.0
    z = 0.85
    P = [de(tb([(0, 0, 0), (0, 0.12, 0.45), (0, 0.02, z)], [0.05, 0.04, 0.03], 7), "iron", HIERRO), de(tubo([(0, 0.02, z), (0, y0 + 0.05, z)], 0.016, 5), "iron", HIERRO)]
    from piezas import anillo

    vi = lambda V: 0.45 * np.clip(-V[:, 1] / 2.6, 0, 1)
    for y, r in ((y0 - 0.32, 0.34), (y0 - 0.95, 0.38), (y0 - 1.55, 0.36)):
        P.append(de(anillo(r, 0.020, 20, 5).mover(0, y, z), "iron", HIERRO, vi))
    for k in range(9):
        a = k * TAU / 9
        s, c = np.sin(a), np.cos(a)
        P.append(de(tb([(0, y0 + 0.05, z), (s * 0.30, y0 - 0.22, z + c * 0.30), (s * 0.38, y0 - 0.95, z + c * 0.38), (s * 0.35, y0 - 1.60, z + c * 0.35)], [0.014] * 4, 4), "iron", HIERRO, vi))
    P.append(de(cil(0.35, 0.05, 16).mover(0, y0 - 1.62, z), "iron", HIERRO, vi))
    P.append(craneo(0.05, y0 - 0.80, z + 0.10, 1.15, 0.4))
    esp = [de(tb([(0.0, y0 - 1.5, z - 0.05), (0.06, y0 - 1.2, z - 0.08), (0.03, y0 - 0.80, z)], [0.03, 0.03, 0.025], 6), "wall", HUESO)]
    for i in range(5):
        for g in (-1, 1):
            y = y0 - 0.92 - i * 0.075
            esp.append(de(tb([(0.03, y, z - 0.05), (0.03 + g * 0.15, y - 0.02, z), (0.03 + g * 0.05, y - 0.05, z + 0.13)], [0.012, 0.012, 0.007], 5), "wall", HUESO))
    for g in (-1, 1):
        esp.append(de(tb([(g * 0.08, y0 - 1.5, z), (g * 0.20, y0 - 1.42, z + 0.24), (g * 0.22, y0 - 1.95, z + 0.36)], [0.03, 0.028, 0.02], 6), "wall", HUESO))
    return P + esp


def runa():
    P = [de(talla([extruir([(-0.42, -0.1), (0.42, -0.1), (0.40, 1.2), (0.22, 1.85), (-0.12, 1.98), (-0.38, 1.4)], 0.30, 0.05).mover(0, 0, -0.15)], 0.04, 700, 0.03, 2.2), "wall", musgoso((0.95, 0.95, 1.0), 0, 1.0))]
    e = espiral(0.24, 2.4, 40)
    P.append(de(tubo(np.c_[e[:, 0], e[:, 1] + 1.25, np.full(len(e), 0.165)], 0.012, 4), "glow", (0.10, 0.30, 0.42), luz=False))
    for i in range(5):
        x = -0.24 + i * 0.12
        P.append(de(caja(0.018, R(0.16, 0.24), 0.02, x, 0.62, 0.16, 0.003), "glow", (0.07, 0.22, 0.32), luz=False))
        P.append(de(caja(0.016, 0.12, 0.02, x + 0.02, 0.70, 0.16, 0.003).girar((0, 0, 1), R(-0.8, 0.8), (x, 0.74, 0)), "glow", (0.07, 0.22, 0.32), luz=False))
    return P


def raices(verde=0.25, w=3.2, h=3.6, n=9):
    """raíces que bajan por el muro y se clavan en el suelo"""
    ps = []
    for i in range(n):
        x = -w / 2 + w * (i + R(0.1, 0.9)) / n
        c = [(x + R(-0.5, 0.5), h * R(0.8, 1.05), 0.0), (x + R(-0.25, 0.25), h * 0.62, R(0.06, 0.16)), (x, h * 0.32, R(0.08, 0.2)), (x + R(-0.25, 0.25), 0.12, R(0.2, 0.38)), (x + R(-0.5, 0.5), -0.05, R(0.5, 1.0))]
        r = R(0.05, 0.15)
        ps.append(tb(c, [r * 0.35, r * 0.7, r, r * 1.15, r * 0.4], 8))
        for _ in range(2):
            k = R(0.2, 0.7)
            a = curva(c, 20)[int(k * 19)]
            ps.append(tb([a, a + [R(-0.4, 0.4), R(-0.7, -0.2), 0.04], a + [R(-0.7, 0.7), R(-1.4, -0.7), 0.03]], [r * 0.4, r * 0.28, 0.008], 6))
    return [de(talla(ps, 0.030, 3400, 0.014, 5, 2), "wood", mezcla((0.95, 0.80, 0.62), MUSGO, lambda V: verde * 2 * (0.3 + ruido(V * 2.1))))]


def escombro():
    ps = [torno([(1e-3, -0.35), (0.42, -0.35), (0.45, 0.35), (1e-3, 0.35)], 9).girar((0, 0, 1), 1.42).girar((0, 1, 0), 0.5).mover(-0.35, 0.36, 0.1)]
    P = [de(talla(ps, 0.045, 380, 0.03), "wall", PIEDRA)]
    for i in range(15):
        s = R(0.10, 0.36)
        a, r = R(0, TAU), R(0.2, 1.05)
        q = caja(s * 1.3, s, s * R(0.8, 1.2), 0, 0, 0, s * 0.16).girar(unit([R(-1, 1), R(-1, 1), R(-1, 1)]), R(-0.6, 0.6)).mover(np.sin(a) * r, 0.0, np.cos(a) * r * 0.6)
        P.append(de(q, "wall", tuple([R(0.75, 1.1)] * 3)))
    return P


def osamenta():
    P = [craneo(R(-0.5, 0.5), R(0, 0.12) if i > 3 else 0, R(-0.3, 0.35), R(0.9, 1.15), R(-1.5, 1.5)) for i in range(7)]
    for i in range(16):
        a, l = R(0, TAU), R(0.18, 0.30)
        c = vec(R(-0.7, 0.7), R(0.03, 0.14), R(-0.4, 0.4))
        d = vec(np.cos(a) * l, R(-0.04, 0.04), np.sin(a) * l)
        P.append(de(tubo([c - d, c - d * 0.8, c, c + d * 0.8, c + d], [0.030, 0.018, 0.015, 0.018, 0.030], 5), "wall", HUESO))
    return P


def bultos():
    """barriles, sacos y cajas arrimados"""
    P = []
    for x, z, s in ((-0.62, 0.40, 1.0), (0.10, 0.34, 0.86)):
        P.append(de(torno([(1e-3, 0), (0.29, 0), (0.37, 0.3), (0.38, 0.5), (0.36, 0.7), (0.29, 1.0), (0.26, 0.96), (1e-3, 0.95)], 14).escalar(s).mover(x, 0, z), "wood", (1.5, 1.2, 0.9)))
        P += [de(torno([(0.35, y - 0.03), (0.385, y - 0.03), (0.385, y + 0.03), (0.35, y + 0.03)], 14).escalar(s).mover(x, 0, z), "iron", HIERRO) for y in (0.22, 0.78)]
    P.append(de(caja(0.62, 0.55, 0.55, 0.82, 0, 0.36), "wood", (1.6, 1.25, 0.9)))
    P += [de(caja(0.66, 0.07, 0.59, 0.82, y, 0.36), "wood", (2.0, 1.5, 1.05)) for y in (0.0, 0.48)]
    for x, y, z, s in ((-0.22, 0, 0.82, 1), (0.36, 0, 0.86, 0.9), (0.80, 0.55, 0.34, 0.85)):
        P.append(de(talla([el((x, y + 0.20 * s, z), (0.24 * s, 0.22 * s, 0.19 * s)), el((x, y + 0.42 * s, z), (0.07, 0.07, 0.07))], 0.035, 240, 0.03, 6), "wall", (1.9, 1.55, 1.05)))
    return P


def altar():
    P = [de(talla([caja(1.7, 0.16, 0.85, 0, 0.86, 0.45), caja(1.35, 0.86, 0.6, 0, 0, 0.45)], 0.035, 620, 0.016), "wall", (1.0, 1.0, 1.04))]
    P.append(craneo(0, 1.02, 0.45, 1.25, 0))
    for x in (-0.62, -0.50, 0.46, 0.60, 0.70):
        h = R(0.10, 0.28)
        P += [de(cil(0.042, h, 8, 0.034).mover(x, 1.02, 0.45 + R(-0.15, 0.15)), "wall", CERA)]
        q = P[-1].V[:, [0, 2]].mean(0)
        P.append(de(cil(0.024, 0.03, 6).mover(q[0], 1.02 + h, q[1]), "glow", (1.0, 0.42, 0.12), luz=False))
        P[-1].llama = (q[0], 1.04 + h, q[1])
    P.append(de(torno([(1e-3, 0), (0.05, 0), (0.02, 0.05), (0.02, 0.12), (0.08, 0.17), (0.09, 0.27), (0.075, 0.27), (1e-3, 0.18)], 12).mover(0.26, 1.02, 0.60), "iron", ORO))
    tela = np.array([[(-0.32 + 0.64 * u, 1.035 - max(0, v - 0.35) * 1.0, 0.45 + min(v, 0.35) * 1.24 + 0.012 * np.sin(u * 20) * (v > 0.35)) for v in np.linspace(0, 1, 10)] for u in np.linspace(0, 1, 15)])
    from piezas import rejilla

    P.append(de(rejilla(tela, np.zeros((15, 10, 2))), "hoja", (0.20, 0.022, 0.018), lambda V: np.clip(1.03 - V[:, 1], 0, 1) * 0.25))
    return P


# ───────────────────────────────────────── la arena
PIEL, LINO, AZUL, ROJO, NEGRO = (1.9, 0.85, 0.42), (2.7, 2.4, 1.9), (0.35, 0.9, 1.5), (2.0, 0.42, 0.20), (0.25, 0.22, 0.24)


def figura(x, cabeza, s=1.0, ofrenda=0):
    """caminante de perfil en bajorrelieve"""
    P = []

    def r(c, col, g=0.045, z=0.0):
        P.append(de(extruir([(a * s + x, b * s) for a, b in c], g, g * 0.3).mover(0, 0, z), "wall", col, luz=True))

    r([(-0.13, 0), (0.02, 0), (0.03, 0.04), (-0.05, 0.07), (-0.02, 0.50), (-0.12, 0.50)], PIEL)
    r([(0.13, 0), (0.30, 0), (0.30, 0.04), (0.22, 0.07), (0.08, 0.50), (-0.03, 0.50), (0.12, 0.10)], PIEL, 0.05)
    r([(-0.14, 0.46), (0.15, 0.42), (0.07, 0.82), (-0.09, 0.82)], LINO, 0.06)
    r([(-0.10, 0.80), (0.08, 0.80), (0.20, 1.12), (0.16, 1.18), (-0.16, 1.18), (-0.20, 1.12)], PIEL, 0.055)
    r([(-0.10, 1.08), (0.10, 1.08), (0.13, 1.19), (-0.13, 1.19)], AZUL, 0.072)
    if ofrenda:
        r([(0.13, 1.10), (0.36, 0.98), (0.44, 1.10), (0.40, 1.14), (0.34, 1.05), (0.17, 1.17)], PIEL, 0.06)
        r([(0.36, 1.13), (0.52, 1.13), (0.50, 1.24), (0.44, 1.30), (0.38, 1.24)], ORO if ofrenda > 1 else ROJO, 0.06)
    else:
        r([(0.15, 1.12), (0.30, 0.86), (0.34, 0.90), (0.20, 1.17)], PIEL, 0.06)
        r([(0.31, 0.30), (0.335, 0.30), (0.335, 1.42), (0.31, 1.42)], ORO, 0.05)
    r([(-0.15, 1.12), (-0.22, 0.80), (-0.17, 0.80), (-0.10, 1.10)], PIEL, 0.04)
    if cabeza == "hombre":
        r([(-0.09, 1.16), (0.05, 1.16), (0.09, 1.24), (0.08, 1.33), (0.02, 1.40), (-0.08, 1.38)], PIEL, 0.055)
        r([(-0.13, 1.14), (-0.03, 1.14), (0.0, 1.30), (0.06, 1.36), (0.02, 1.43), (-0.09, 1.42), (-0.14, 1.32)], NEGRO, 0.068)
    elif cabeza == "chacal":
        r([(-0.09, 1.16), (0.04, 1.16), (0.07, 1.24), (0.24, 1.26), (0.24, 1.30), (0.06, 1.38), (0.04, 1.56), (0.0, 1.40), (-0.05, 1.55), (-0.08, 1.36)], NEGRO, 0.06)
    elif cabeza == "halcon":
        r([(-0.10, 1.15), (0.05, 1.15), (0.08, 1.24), (0.14, 1.24), (0.10, 1.30), (0.05, 1.38), (-0.05, 1.39), (-0.11, 1.30)], AZUL, 0.06)
        a = np.linspace(0, TAU, 15)[:-1]
        r([(-0.01 + np.cos(t) * 0.10, 1.50 + np.sin(t) * 0.10) for t in a], ROJO, 0.06)
    elif cabeza == "ibis":
        r([(-0.09, 1.15), (0.02, 1.15), (0.06, 1.28), (0.20, 1.22), (0.26, 1.12), (0.28, 1.14), (0.22, 1.27), (0.05, 1.37), (-0.05, 1.37), (-0.10, 1.28)], NEGRO, 0.06)
    return P


def friso(cs, sem=1):
    P = [de(talla([caja(3.1, 2.3, 0.16, 0, 0, 0.05)], 0.05, 260, 0.010), "wall", (1.05, 1.02, 0.98))]
    for y, h, c in ((0.0, 0.10, AZUL), (0.10, 0.05, ORO), (2.10, 0.05, ORO), (2.15, 0.13, ROJO)):
        P.append(de(caja(3.1, h, 0.19, 0, y, 0.06), "wall", c))
    for i, c in enumerate(cs):
        for p in figura(-1.18 + i * 0.78, c, 1.16, (i + sem) % 3):
            P.append(p.mover(0, 0.17, 0.125))
    for i in range(24):  # columna de signos
        x = -1.45 + (i % 8) * 0.415
        y = 1.93 + (i // 8) * 0.0
        if i < 8:
            P.append(de(caja(R(0.05, 0.12), R(0.04, 0.11), 0.03, x, y, 0.14, 0.006), "wall", [AZUL, ROJO, NEGRO, ORO][i % 4]))
    return P


friso_a = lambda: friso(("hombre", "chacal", "hombre", "halcon"), 1)
friso_b = lambda: friso(("ibis", "hombre", "hombre", "chacal"), 2)


def halcon():
    """Horus en su pedestal"""
    ps = [el((0, 1.10, 0), (0.27, 0.48, 0.30)), el((0, 1.66, 0.10), (0.18, 0.18, 0.20)), tb([(0, 1.68, 0.24), (0, 1.66, 0.34), (0, 1.57, 0.37)], [0.075, 0.05, 0.010], 9), tb([(0, 0.95, -0.18), (0, 0.6, -0.34), (0, 0.42, -0.40)], [0.14, 0.12, 0.07], 9)]
    for g in (-1, 1):
        ps += [el((g * 0.20, 1.06, -0.06), (0.11, 0.46, 0.27)), tb([(g * 0.11, 0.78, 0.06), (g * 0.11, 0.56, 0.12)], [0.10, 0.065], 8), el((g * 0.11, 0.53, 0.20), (0.07, 0.035, 0.13))]
    P = [de(talla(ps, 0.026, 2300, 0.006, 5), "wall", (0.62, 0.60, 0.66))]
    P.append(de(talla([caja(0.92, 0.50, 0.95, 0, 0, 0)], 0.04, 240, 0.012), "wall", PIEDRA))
    for k in range(5):
        for g in (-1, 1):
            P.append(de(tb([(g * 0.29, 1.34 - 0.13 * k, 0.06), (g * 0.315, 1.24 - 0.13 * k, -0.08), (g * 0.27, 1.12 - 0.13 * k, -0.24)], [0.010, 0.022, 0.006], 4), "iron", ORO))
    for g in (-1, 1):
        P.append(de(bola((g * 0.135, 1.70, 0.20), (0.030, 0.036, 0.036)), "iron", ORO))
    P.append(de(torno([(0.15, 0), (0.17, 0.02), (0.14, 0.26), (0.10, 0.44), (0.05, 0.50), (1e-3, 0.5)], 14).mover(0, 1.78, 0.05), "wall", ROJO))
    P.append(de(torno([(0.20, 0.0), (0.215, 0.02), (0.20, 0.06), (0.18, 0.06)], 18).mover(0, 1.44, 0.04), "iron", ORO))
    return P


def canopos():
    P = [de(talla([caja(1.7, 0.36, 0.55, 0, 0, 0.34)], 0.04, 200, 0.012), "wall", PIEDRA)]
    for i, x in enumerate((-0.60, -0.20, 0.20, 0.60)):
        P.append(de(torno([(1e-3, 0), (0.11, 0), (0.165, 0.30), (0.17, 0.42), (0.12, 0.52), (1e-3, 0.52)], 14).mover(x, 0.36, 0.34), "wall", (2.3, 2.0, 1.55)))
        P += [de(torno([(0.150, y), (0.172 if y > 0.6 else 0.158, y), (0.172 if y > 0.6 else 0.158, y + 0.025), (0.15, y + 0.025)], 14).mover(x, 0, 0.34), "wall", AZUL if k else ORO) for k, y in enumerate((0.58, 0.72))]
        h = [el((x, 1.00, 0.34), (0.105, 0.13, 0.11))]
        if i == 0:
            h += [tb([(x, 1.0, 0.42), (x, 0.97, 0.56)], [0.06, 0.03], 7)] + [tb([(x + g * 0.05, 1.08, 0.33), (x + g * 0.07, 1.27, 0.32)], [0.035, 0.006], 5) for g in (-1, 1)]
        if i == 1:
            h += [tb([(x, 1.02, 0.42), (x, 0.98, 0.50), (x, 0.94, 0.49)], [0.045, 0.03, 0.006], 6)]
        if i == 2:
            h += [el((x, 0.98, 0.44), (0.06, 0.055, 0.07))]
        P.append(de(talla(h, 0.020, 420, 0.003), "wall", [NEGRO, AZUL, (1.6, 1.2, 0.8), PIEL][i]))
    return P


def sarcofago():
    """ataúd dorado, de pie contra el muro"""
    ps = [el((0, 2.12, 0.30), (0.25, 0.30, 0.22)), el((0, 1.62, 0.28), (0.44, 0.34, 0.24)), el((0, 1.05, 0.26), (0.38, 0.55, 0.22)), el((0, 0.50, 0.24), (0.29, 0.50, 0.19)), el((0, 0.12, 0.34), (0.26, 0.14, 0.26))]
    ps += [tb([(g * 0.22, 2.20, 0.30), (g * 0.31, 1.92, 0.32), (g * 0.22, 1.60, 0.44)], [0.12, 0.12, 0.08], 8) for g in (-1, 1)]
    bandas = lambda V: np.where((np.floor(V[:, 1] / 0.115) % 3 == 0)[:, None], np.array(AZUL), np.array(ORO)) * np.where((V[:, 1] > 1.35)[:, None], [1.0, 1.0, 1.0], [0.9, 0.9, 0.9])
    P = [de(talla(ps, 0.026, 2600, 0.003), "iron", bandas)]
    P.append(de(talla([el((0, 2.10, 0.44), (0.135, 0.18, 0.13)), el((0, 2.07, 0.575), (0.022, 0.035, 0.025))], 0.016, 600, 0.0), "iron", (3.6, 2.4, 0.75)))
    for g in (-1, 1):
        P.append(de(bola((g * 0.055, 2.135, 0.555), (0.032, 0.015, 0.014)), "wall", NEGRO))
        P.append(de(tb([(g * 0.40, 1.62, 0.36), (g * 0.24, 1.40, 0.50), (-g * 0.14, 1.50, 0.54)], [0.075, 0.065, 0.045], 8), "iron", (3.4, 2.2, 0.68)))
    P.append(de(tb([(0.12, 1.40, 0.56), (0.02, 1.62, 0.58), (0.06, 1.84, 0.56), (0.16, 1.82, 0.56)], [0.018] * 4, 6), "wall", AZUL))
    P.append(de(tb([(0, 1.92, 0.56), (0, 1.74, 0.60)], [0.030, 0.016], 7), "wall", AZUL))
    P.append(de(talla([caja(1.2, 0.14, 0.80, 0, -0.02, 0.36)], 0.04, 120, 0.012), "wall", PIEDRA))
    return P


def esfinge():
    ps = [el((0, 0.62, -0.10), (0.36, 0.30, 0.86)), el((0, 0.82, 0.62), (0.32, 0.38, 0.32)), el((0, 1.38, 0.76), (0.22, 0.27, 0.23)), el((0, 1.16, 0.70), (0.20, 0.24, 0.20))]
    for g in (-1, 1):
        ps += [tb([(g * 0.23, 0.60, 0.62), (g * 0.24, 0.42, 0.95), (g * 0.24, 0.39, 1.45)], [0.13, 0.11, 0.095], 9), el((g * 0.24, 0.38, 1.50), (0.115, 0.075, 0.13)), el((g * 0.30, 0.50, -0.66), (0.17, 0.26, 0.36)), tb([(g * 0.16, 1.58, 0.70), (g * 0.31, 1.30, 0.72), (g * 0.28, 0.98, 0.84)], [0.10, 0.12, 0.09], 9)]
    ps += [el((0, 1.33, 0.965), (0.030, 0.05, 0.035)), el((0, 1.22, 0.93), (0.07, 0.03, 0.04)), tb([(0, 0.60, -0.90), (0.26, 0.42, -1.02), (0.42, 0.38, -0.60)], [0.05, 0.045, 0.05], 7)]
    P = [de(talla(ps, 0.030, 3000, 0.008, 4), "wall", tono((1.12, 1.08, 1.0), 0.12))]
    P.append(de(talla([caja(1.05, 0.34, 2.9, 0, 0, 0.22)], 0.05, 260, 0.014), "wall", PIEDRA))
    return P


def palmera(h=3.4):
    c = curva([(0, 0, 0), (0.05, h * 0.35, 0.10), (0.16, h * 0.7, 0.18), (0.30, h, 0.22)], 26)
    r = 0.155 * (1 - 0.35 * np.linspace(0, 1, 26)) * (1 + 0.16 * (np.arange(26) % 2))
    vt = lambda V: 0.35 * np.clip(V[:, 1] / h, 0, 1) ** 2
    P = [de(tubo(c, r, 9), "wood", (1.7, 1.25, 0.8), vt)]
    t = c[-1]
    for k in range(13):
        a = k * TAU / 13 + R(-0.15, 0.15)
        L, e = R(1.25, 1.75), R(0.15, 0.75)
        d = vec(np.cos(a), 0, np.sin(a))
        n = curva([t, t + d * L * 0.45 + [0, e, 0], t + d * L + [0, e * 0.3 - 0.25, 0], t + d * L * 1.18 + [0, -0.85, 0]], 13)
        cs, ws = [], []
        s = vec(-d[2], 0, d[0])
        for i in range(2, 13):
            for g in (-1, 1):
                l = 0.46 * np.sin(np.pi * (i / 13) ** 0.7) + 0.08
                cs.append([n[i], n[i] + s * g * l * 0.6 + d * l * 0.35 + [0, -0.05, 0], n[i] + s * g * l + d * l * 0.7 + [0, -0.26 * l - 0.08, 0]])
                ws.append(0.026)
        vi = lambda V, t=t: 0.8 * np.clip(np.linalg.norm(V - t, axis=1) / 1.9, 0, 1)
        P.append(de(tiras(cs, ws, (0, 1, 0)), "hoja", tono(HOJA2 if k % 3 else SECA, 0.3), vi))
        P.append(de(tubo(n, np.linspace(0.022, 0.004, 13), 4), "hoja", (0.12, 0.12, 0.04), vi))
    for k in range(9):
        a = R(0, TAU)
        P.append(de(bola(t + [np.cos(a) * 0.17, R(-0.32, -0.12), np.sin(a) * 0.17], (0.045, 0.06, 0.045)), "wall", (1.6, 0.55, 0.22), 0.36))
    return P


def papiros(n=15, alto=1.7, r=0.5):
    P, cs = [], []
    for i in range(n):
        a, q = R(0, TAU), r * np.sqrt(R(0, 1))
        b = vec(np.cos(a) * q, 0, np.sin(a) * q)
        h = alto * R(0.55, 1.0)
        t = b + [np.cos(a) * 0.22 * h * R(0.3, 1), h, np.sin(a) * 0.22 * h * R(0.3, 1)]
        vi = lambda V, h=h: np.clip(V[:, 1] / alto, 0, 1.2) ** 1.5
        P.append(de(tubo(curva([b, (b + t) / 2 + [0, 0.1, 0], t], 6), [0.016, 0.015, 0.013, 0.012, 0.010, 0.008], 4), "hoja", (0.075, 0.12, 0.035), vi))
        k = 13
        cc = [[t, t + [np.cos(u) * 0.12, 0.16, np.sin(u) * 0.12], t + [np.cos(u) * 0.27, 0.07 + R(-0.06, 0.06), np.sin(u) * 0.27]] for u in np.linspace(0, TAU, k, endpoint=False)]
        P.append(de(tiras(cc, [0.012] * k, (0, 1, 0)), "hoja", tono((0.12, 0.17, 0.045), 0.3), vi))
    return P


def duna(w=3.6, d=1.9, h=0.75, esquina=False):
    n, m = 30, 16
    P = np.zeros((n, m, 3))
    for i, u in enumerate(np.linspace(-1, 1, n)):
        for j, v in enumerate(np.linspace(0, 1, m)):
            x, z = u * w / 2, v * d * (1 + 0.12 * np.sin(u * 5 + 1))
            k = (1 - abs(u) ** 2.4) * (1 - v) ** 1.35
            if esquina:
                k = max(0, 1 - np.hypot((u + 1) / 2, v)) ** 1.4 * 1.5
            P[i, j] = (x, h * k - 0.03 + 0.018 * np.sin((x * 0.7 + z) * 13 + np.sin(x * 2) * 1.5) * min(1, k * 4), z)
    from piezas import rejilla

    return [de(rejilla(P, np.zeros((n, m, 2)), volteo=True), "wall", tono(ARENA, 0.10, 1.2), ang=180)]


duna_rincon = lambda: duna(3.6, 3.4, 0.62, True)


def ofrendas():
    P = [de(talla([caja(1.5, 0.10, 0.62, 0, 0.72, 0.42)], 0.03, 140, 0.006), "wall", (1.2, 1.1, 0.95)), de(torno([(1e-3, 0), (0.30, 0), (0.15, 0.14), (0.12, 0.5), (0.24, 0.72), (1e-3, 0.72)], 14).mover(0, 0, 0.42), "wall", PIEDRA)]
    for x, z, s in ((-0.55, 0.40, 1.0), (-0.32, 0.55, 0.8)):
        P.append(de(torno([(1e-3, 0), (0.05, 0), (0.11, 0.16), (0.10, 0.26), (0.05, 0.33), (0.06, 0.38), (1e-3, 0.36)], 12).escalar(s).mover(x, 0.82, z), "wall", (1.7, 0.75, 0.42)))
    for i in range(5):
        P.append(de(bola((-0.05 + 0.13 * (i % 3), 0.87 + 0.08 * (i // 3), 0.40 + 0.09 * (i % 2)), (0.10, 0.055, 0.065)), "wall", (1.9, 1.2, 0.6)))
    for i in range(9):
        P.append(de(bola((0.52 + R(-0.10, 0.10), 0.85 + R(0, 0.07), 0.42 + R(-0.10, 0.10)), (0.04, 0.04, 0.04)), "wall", [(0.8, 0.25, 0.6), (1.7, 0.4, 0.2)][i % 2]))
    P.append(de(torno([(1e-3, 0.02), (0.14, 0.0), (0.18, 0.05), (0.16, 0.05), (1e-3, 0.03)], 14).mover(0.52, 0.82, 0.42), "iron", ORO))
    return P


def tinajas():
    P = []
    for x, z, s, c in ((-0.55, 0.42, 1.25, (1.55, 0.85, 0.5)), (0.05, 0.34, 1.0, (1.8, 1.2, 0.75)), (0.50, 0.48, 1.15, (1.4, 0.75, 0.45)), (-0.12, 0.86, 0.7, (1.7, 1.0, 0.6)), (0.88, 0.86, 0.62, (1.9, 1.35, 0.9))):
        p = torno([(1e-3, 0), (0.10, 0), (0.24, 0.30), (0.27, 0.52), (0.20, 0.76), (0.10, 0.88), (0.11, 0.98), (0.14, 1.0), (0.09, 0.97), (1e-3, 0.85)], 14).escalar(s).mover(x, 0, z)
        b = lambda V, c=c, s=s: np.where((np.abs(V[:, 1] / s - 0.60) < 0.055)[:, None], np.array(AZUL), np.array(c))
        P.append(de(p, "wall", b))
        P += [de(tb([(x + g * 0.10 * s, 0.93 * s, z), (x + g * 0.25 * s, 0.86 * s, z), (x + g * 0.21 * s, 0.66 * s, z)], [0.018, 0.02, 0.018], 5), "wall", c) for g in (-1, 1)]
    return P


def sol_alado():
    """disco del sol con alas, sobre los dinteles"""
    P = [de(torno([(1e-3, 0.09), (0.20, 0.07), (0.27, 0.0), (1e-3, 0.0)], 22).girar((1, 0, 0), np.pi / 2).mover(0, 0, 0.05), "iron", (3.4, 1.2, 0.35))]
    for g in (-1, 1):
        for f, (n, l0, l1, y, c) in enumerate(((13, 0.30, 0.70, -0.02, ORO), (11, 0.22, 0.42, 0.06, AZUL), (8, 0.16, 0.24, 0.12, ROJO))):
            for i in range(n):
                t = (i + 0.5) / n
                x = 0.24 + t * 1.25
                a = -np.pi / 2 + t * 1.05
                l = l0 + (l1 - l0) * t
                b = vec(x, y + 0.10 * np.sin(t * 2.4), 0.03 + 0.022 * f)
                q = b + [np.cos(a) * l, np.sin(a) * l, 0]
                P.append(de(tubo([g * b[0:1].repeat(1)[0] * vec(1, 0, 0) + vec(0, b[1], b[2]), vec(g * (b[0] + q[0]) / 2, (b[1] + q[1]) / 2, b[2]), vec(g * q[0], q[1], b[2])], [0.040, 0.052, 0.020], 5, 0.35, arriba=(0, 0, 1)), "iron", c))
        P.append(de(tb([(g * 0.20, 0.10, 0.08), (g * 0.85, 0.28, 0.09), (g * 1.55, 0.20, 0.08)], [0.05, 0.045, 0.02], 6), "iron", ORO))
        P.append(de(tb([(g * 0.18, -0.16, 0.08), (g * 0.34, -0.40, 0.09), (g * 0.24, -0.50, 0.12), (g * 0.20, -0.36, 0.16)], [0.035, 0.035, 0.04, 0.02], 6), "iron", ORO))
    return P


def lampara_pie():
    P = [de(torno([(1e-3, 0), (0.24, 0), (0.20, 0.06), (0.05, 0.12), (0.04, 1.15), (0.09, 1.24), (0.16, 1.40), (0.24, 1.48), (0.22, 1.49), (1e-3, 1.42)], 14), "iron", ORO)]
    for k in range(8):
        a = k * TAU / 8
        d = vec(np.sin(a), 0, np.cos(a))
        P.append(de(tb([d * 0.05 + [0, 1.18, 0], d * 0.17 + [0, 1.36, 0], d * 0.29 + [0, 1.52, 0]], [0.02, 0.045, 0.006], 5), "iron", AZUL))
    P.append(de(cil(0.17, 0.02, 12).mover(0, 1.45, 0), "glow", (1.3, 0.42, 0.06), luz=False))
    P[-1].llama = (0, 1.46, 0)
    P[-1].fuego = (0.42, 0.75)
    return P


def toldo():
    """tela rayada que cuelga del muro"""
    from piezas import rejilla

    n, m = 34, 15
    G = np.array([[((u - 0.5) * 2.4, -v * 1.9 - 0.28 * np.sin(u * np.pi) * (1 - v), 0.10 + 0.07 * np.sin(u * 25) * (0.3 + v) + 0.05) for v in np.linspace(0, 1, m)] for u in np.linspace(0, 1, n)])
    c = lambda V: np.where((np.floor((V[:, 0] + 1.2) / 0.24) % 2 == 0)[:, None], np.array((0.30, 0.05, 0.025)), np.array((0.42, 0.30, 0.14)))
    return [de(rejilla(G, np.zeros((n, m, 2))), "hoja", c, lambda V: np.clip(-V[:, 1] / 1.9, 0, 1) ** 1.3 * 0.7), de(tubo([(-1.35, 0.02, 0.12), (1.35, 0.02, 0.12)], 0.03, 6), "wood", MADERA)]


# ───────────────────────────────────────── Annwn
def talud(w=4.3, d=1.25, h=0.62):
    """tierra y musgo que se comieron el pie del muro, con piedras"""
    from piezas import rejilla

    n, m = 30, 13
    P = np.zeros((n, m, 3))
    for i, u in enumerate(np.linspace(-1, 1, n)):
        for j, v in enumerate(np.linspace(0, 1, m)):
            x, z = u * w / 2, v * d * (0.85 + 0.18 * np.sin(u * 4 + 2))
            k = (1 - abs(u) ** 2.2) * np.cos(v * np.pi / 2) ** 1.1
            P[i, j] = (x, h * k * (0.85 + 0.2 * np.sin(u * 3.1 + 1)) - 0.04, z)
    V = P.reshape(-1, 3)
    V[:, 1] += 0.13 * ruido(V * 1.9) * np.clip(V[:, 1] * 3, 0, 1)
    q = rejilla(V.reshape(n, m, 3), np.zeros((n, m, 2)), volteo=True)
    P = [de(q, "wall", mezcla(TIERRA, MUSGO, lambda V: 0.25 + 1.1 * ruido(V * 1.7 + 3) + 0.3 * V[:, 1]), ang=180)]
    for i in range(6):
        s = R(0.10, 0.28)
        x, z = R(-1.6, 1.6), R(0.35, 1.05)
        P.append(de(talla([el((x, h * 0.45 * (1 - z / d) + 0.02, z), (s, s * 0.7, s * 0.85))], 0.05, 110, 0.06, 4, 1, i), "wall", musgoso(PIEDRA, 0, 0.6, 0.6)))
    P += hierba(26, 1.7, 0.30, lambda x: (x, h * 0.55), 0.75)
    return P


def hierba(n, w, alto, f=None, z0=0.5):
    cs, ws = [], []
    for i in range(n):
        x, z = R(-w, w), R(0.1, 1.1)
        y = max(0, (f(x)[1] if f else 0) * (1 - z / 1.3))
        for _ in range(5):
            a, h = R(0, TAU), alto * R(0.5, 1.3)
            b = vec(x + R(-0.06, 0.06), y - 0.02, z + R(-0.06, 0.06))
            d = vec(np.cos(a), 0, np.sin(a)) * h * 0.45
            cs.append([b, b + d * 0.35 + [0, h * 0.65, 0], b + d + [0, h, 0]])
            ws.append(0.013)
    p = tiras(cs, ws, (0.3, 0.2, 1))
    k = np.tile([0, 0, 0.45, 0.45, 1, 1], len(cs))
    return [de(p, "hoja", mezcla(HOJA, HOJA2, lambda V: ruido(V * 1.5) + 0.5), k * 0.6)]


def mata():
    return hierba(22, 0.55, 0.42)


def helecho(n=11, L=0.95):
    P = []
    for k in range(n):
        a = k * TAU / n + R(-0.2, 0.2)
        l = L * R(0.7, 1.1)
        d = vec(np.cos(a), 0, np.sin(a))
        c = curva([(0, 0, 0), d * l * 0.35 + [0, l * 0.55, 0], d * l * 0.8 + [0, l * 0.55, 0], d * l * 1.08 + [0, l * 0.22, 0]], 15)
        s = vec(-d[2], 0, d[0])
        t = np.gradient(c, axis=0)
        cs = []
        for i in range(2, 15):
            q = 0.30 * l * np.sin(np.pi * (0.14 + 0.86 * i / 14)) + 0.015
            for g in (-1, 1):
                cs.append([c[i], c[i] + s * g * q * 0.55 + unit(t[i]) * q * 0.22 + [0, 0.012, 0], c[i] + s * g * q + unit(t[i]) * q * 0.55 - [0, q * 0.18, 0]])
        vi = lambda V, l=l: np.clip(np.linalg.norm(V, axis=1) / l, 0, 1) ** 1.6 * 0.8
        P.append(de(tiras(cs, [0.030 * l] * len(cs), (0, 1, 0)), "hoja", mezcla(HOJA, HOJA2, lambda V: np.linalg.norm(V, axis=1) / L), vi))
        P.append(de(tubo(c, np.linspace(0.011, 0.003, 15), 3), "hoja", (0.07, 0.06, 0.02), vi))
    return P


def hiedra(w=2.6, h=3.5, n=1050):
    P, B, D = [], [], []
    for i in range(9):
        x = -w / 2 + w * (i + 0.5) / 9
        l = h * R(0.45, 1.0)
        c = curva([(x, 0, 0.05), (x + R(-0.25, 0.25), -l * 0.35, 0.10), (x + R(-0.3, 0.3), -l * 0.7, 0.10), (x + R(-0.35, 0.35), -l, 0.14)], 14)
        P.append(de(tubo(c, np.linspace(0.022, 0.005, 14), 4), "wood", (0.8, 0.7, 0.5), lambda V: np.clip(-V[:, 1] / h, 0, 1) * 0.25))
        for _ in range(n // 9):
            t = R(0, 0.999) ** 0.8
            q = c[int(t * 14)] + [R(-0.13, 0.13), R(-0.10, 0.10), R(0.0, 0.10)]
            B.append(q)
            D.append([R(-0.8, 0.8), R(-1.3, -0.1), R(0.2, 1.0)])
    P.append(de(hojas(B, D, 0.145, 0.068), "hoja", mezcla((0.030, 0.070, 0.018), (0.10, 0.135, 0.030), lambda V: ruido(V * 3) + 0.45), lambda V: 0.12 + np.clip(-V[:, 1] / h, 0, 1) * 0.35))
    return P


def barbas(w=2.0, n=120):
    """musgo que cuelga en hebras"""
    cs, ws = [], []
    for i in range(n):
        x, z = R(-w / 2, w / 2), R(0.02, 0.35)
        l = R(0.25, 1.9) * R(0.4, 1.0) * (1 - 0.5 * abs(x) / w)
        cs.append(curva([(x, 0, z), (x + R(-0.05, 0.05), -l * 0.4, z + 0.03), (x + R(-0.1, 0.1), -l, z + R(0, 0.08))], 6))
        ws.append(R(0.008, 0.024))
    return [de(tiras(cs, ws), "hoja", mezcla((0.040, 0.062, 0.022), (0.10, 0.125, 0.055), lambda V: -V[:, 1] / 1.6), lambda V: np.clip(-V[:, 1] / 1.7, 0, 1) ** 1.2)]


def menhir(s=1.0, sem=1):
    c = [(-0.40, -0.15), (0.42, -0.15), (0.36, 1.1), (0.16, 2.05), (-0.18, 2.20), (-0.40, 1.3)]
    P = [de(talla([extruir([(x * s, y * s) for x, y in c], 0.46 * s, 0.09).mover(0, 0, -0.23 * s)], 0.05, 640, 0.05, 1.9, 2, sem), "wall", musgoso((0.95, 1.0, 0.95), 0, 1.6 * s, 0.9))]
    for x, y, r in ((0.0, 1.28, 0.20), (-0.14, 0.82, 0.12), (0.15, 0.84, 0.12)):
        e = espiral(r * s, 2.2, 34)
        P.append(de(tubo(np.c_[e[:, 0] + x * s, e[:, 1] + y * s, np.full(len(e), 0.245 * s)], 0.011, 4), "glow", (0.05, 0.22, 0.10), luz=False))
    return P


def dolmen():
    P = [de(talla([extruir([(-0.2, 0), (0.2, 0), (0.16, 1.45), (-0.16, 1.5)], 0.6, 0.08).girar((0, 0, 1), g * 0.06).mover(g * 0.72, 0, 0.10)], 0.05, 340, 0.05, 2, 2, 3 + g), "wall", musgoso((0.95, 1, 0.95), 0, 1.4)) for g in (-1, 1)]
    P.append(de(talla([extruir([(-1.2, 0), (1.25, 0.05), (1.1, 0.34), (-1.05, 0.36)], 1.0, 0.10).mover(0, 1.44, -0.10)], 0.05, 420, 0.06, 2, 2, 8), "wall", mezcla((0.95, 1, 0.95), MUSGO, lambda V: (V[:, 1] - 1.55) * 2.4 + 0.5 * ruido(V * 2))))
    P += [craneo(x, 0, 0.55, 1.0, x) for x in (-0.22, 0.10)]
    return P


def cruz():
    ps = [caja(0.24, 2.3, 0.20, 0, 0, 0), caja(1.02, 0.24, 0.20, 0, 1.62, 0)]
    from piezas import anillo

    ps.append(anillo(0.37, 0.062, 30, 7, aplana=1.3).girar((1, 0, 0), np.pi / 2).mover(0, 1.74, 0))
    P = [de(talla(ps, 0.028, 900, 0.014, 4), "wall", musgoso((1.0, 1.04, 1.0), 0, 2.0, 0.8))]
    for k in range(3):
        t = np.linspace(0, 1, 40)
        P.append(de(tubo(np.c_[np.sin(t * TAU * 3 + k * TAU / 3) * 0.075, 0.25 + t * 1.15, np.full(40, 0.112)], 0.013, 4), "wall", (1.3, 1.35, 1.25)))
    P.append(de(talla([caja(0.75, 0.30, 0.6, 0, -0.04, 0)], 0.05, 160, 0.04), "wall", musgoso(PIEDRA, 0, 0.5)))
    for p in P:
        p.girar((0, 0, 1), 0.07)
    return P


def tronco():
    """árbol caído con hongos de repisa"""
    c = curva([(-1.5, 0.30, 0.1), (-0.5, 0.34, 0.0), (0.6, 0.30, 0.10), (1.6, 0.24, 0.0)], 30)
    ps = [tubo(c, np.linspace(0.36, 0.25, 30), 14)]
    ps += [tb([(x, 0.4, 0.05), (x + 0.15, 0.85, 0.1 * g), (x + 0.4, 1.15, 0.25 * g)], [0.11, 0.07, 0.03], 7) for x, g in ((-0.3, 1), (0.8, -1))]
    ps += [tb([(-1.4, 0.3, 0.1), (-1.75, 0.3 + R(-0.3, 0.6), R(-0.5, 0.6)), (-2.0, 0.3 + R(-0.35, 0.8), R(-0.8, 0.8))], [0.15, 0.08, 0.02], 6) for _ in range(6)]
    P = [de(talla(ps, 0.034, 2400, 0.026, 5), "wood", mezcla((0.95, 0.78, 0.58), MUSGO, lambda V: (V[:, 1] - 0.35) * 2.2 + 0.9 * ruido(V * 2.2)))]
    for i in range(10):
        x, a = R(-1.1, 1.2), R(0.1, 1.2)
        r = R(0.07, 0.15)
        P.append(de(torno([(1e-3, 0), (r, 0.01), (r * 0.8, r * 0.25), (1e-3, r * 0.35)], 11).mover(x, 0.30 + 0.27 * np.sin(a), 0.05 + 0.30 * np.cos(a) + 0.02), "wall", (2.2, 1.45, 0.7)))
    return P


def ciervo():
    """cráneo de ciervo en una estaca, con cintas"""
    P = [de(tb([(0, -0.1, 0), (0.03, 0.9, 0.02), (0, 1.75, 0)], [0.055, 0.045, 0.035], 7), "wood", (1.1, 0.9, 0.68))]
    q = funde([el((0, 1.86, -0.02), (0.10, 0.10, 0.13)), tb([(0, 1.84, 0.05), (0, 1.74, 0.24), (0, 1.66, 0.38)], [0.085, 0.062, 0.036], 9)], 0.016, 3)
    V, F = en.aligera(q, 420, base.limpiar("cv"))
    V = V.copy()
    for g in (-1, 1):
        d = np.linalg.norm((V - [g * 0.085, 1.86, 0.06]) / [0.035, 0.032, 0.040], axis=1)
        V[:, 0] -= g * np.where(d < 1, 0.05 * (1 - d), 0)
    P.append(de(Pieza(V, [tuple(f) for f in F]), "wall", HUESO))
    for g in (-1, 1):
        e = [(g * 0.06, 1.94, -0.05), (g * 0.30, 2.20, -0.12), (g * 0.46, 2.56, -0.04), (g * 0.40, 2.95, 0.08)]
        P.append(de(tb(e, [0.030, 0.027, 0.020, 0.005], 7), "wall", (1.9, 1.6, 1.15)))
        c = curva(e, 20)
        for t, l in ((5, 0.24), (9, 0.32), (14, 0.28)):
            P.append(de(tb([c[t], c[t] + [g * 0.05, l * 0.5, 0.12], c[t] + [g * 0.02, l, 0.17]], [0.020, 0.015, 0.003], 5), "wall", (1.9, 1.6, 1.15)))
    cs = [curva([(R(-0.05, 0.05), 1.62, 0.04), (R(-0.2, 0.2), 1.3, 0.08), (R(-0.25, 0.25), R(0.75, 1.0), 0.10)], 8) for _ in range(6)]
    P.append(de(tiras(cs, [0.026] * 6), "hoja", (0.22, 0.03, 0.02), lambda V: np.clip((1.62 - V[:, 1]) / 0.9, 0, 1)))
    return P


def barca():
    """barca de cuero medio hundida"""
    from piezas import rejilla

    n, m = 25, 13
    G = np.zeros((n, m, 3))
    for i, u in enumerate(np.linspace(-1, 1, n)):
        w = 0.62 * (1 - abs(u) ** 2.6) + 0.02
        for j, a in enumerate(np.linspace(-np.pi / 2, np.pi / 2, m)):
            G[i, j] = (u * 1.7, 0.62 * (1 - np.cos(a) ** 0.8) + 0.30 * abs(u) ** 3, np.sin(a) * w)
    P = [de(rejilla(G, np.zeros((n, m, 2))), "wood", mezcla((0.95, 0.78, 0.58), MUSGO, lambda V: 0.8 * ruido(V * 2.5))), de(rejilla(G * [0.98, 1, 0.93] + [0, 0.04, 0], np.zeros((n, m, 2)), volteo=True), "wood", (0.7, 0.58, 0.44))]
    for j in (0, m - 1):
        P.append(de(tubo(G[:, j], 0.035, 5), "wood", (1.3, 1.05, 0.75)))
    P += [de(caja(0.16, 0.04, 1.0, x, 0.50, 0), "wood", (1.3, 1.05, 0.75)) for x in (-0.6, 0.35)]
    P.append(de(tubo([(-0.4, 0.55, 0.2), (1.5, 0.95, 0.9)], 0.024, 6), "wood", MADERA))
    for p in P:
        p.girar((1, 0, 0), 0.22).girar((0, 0, 1), 0.10).mover(0, -0.12, 0)
    return P


def lirios():
    """flores blancas del otro lado, con su luz"""
    P, cs = [], []
    for i in range(13):
        a, q = R(0, TAU), 0.5 * np.sqrt(R(0, 1))
        b = vec(np.cos(a) * q, 0, np.sin(a) * q)
        h = R(0.28, 0.62)
        t = b + [R(-0.08, 0.08), h, R(-0.08, 0.08)]
        vi = lambda V: np.clip(V[:, 1] / 0.6, 0, 1) ** 1.5 * 0.6
        P.append(de(tubo([b, (b + t) / 2, t], [0.009, 0.008, 0.006], 3), "hoja", HOJA2, vi))
        k = 6
        cc = [[t, t + [np.cos(u) * 0.05, 0.05, np.sin(u) * 0.05], t + [np.cos(u) * 0.11, 0.03, np.sin(u) * 0.11]] for u in np.linspace(0, TAU, k, endpoint=False)]
        P.append(de(tiras(cc, [0.022] * k, (0, 1, 0)), "hoja", (0.55, 0.62, 0.66), vi))
        P.append(de(bola(t + [0, 0.02, 0], (0.014, 0.018, 0.014)), "glow", (0.45, 0.75, 0.40), luz=False))
        cs += [[b, b + [np.cos(a + s) * 0.10, 0.16, np.sin(a + s) * 0.10], b + [np.cos(a + s) * 0.22, 0.12, np.sin(a + s) * 0.22]] for s in (0, 2, 4)]
    P.append(de(tiras(cs, [0.030] * len(cs), (0, 1, 0)), "hoja", HOJA, 0.15))
    return P


def arbol(h=7.5):
    """silueta que asoma por encima del muro"""
    ps = [tb([(0, 0, 0), (0.2, h * 0.3, 0.1), (-0.1, h * 0.6, 0), (0.35, h, 0.1)], [0.42, 0.30, 0.20, 0.03], 10)]
    pun = []
    for i in range(11):
        a, y = R(0, TAU), h * R(0.38, 0.9)
        l = R(1.1, 2.5) * (1.25 - y / h)
        d = vec(np.cos(a), 0, np.sin(a) * 0.6)
        q = [vec(0.05, y, 0), vec(0.05, y + 0.25, 0) + d * l * 0.5, vec(0, y + R(0.2, 0.9), 0) + d * l]
        ps.append(tb(q, [0.12, 0.07, 0.015], 6))
        pun.append(q[-1])
        for _ in range(2):
            e = q[1] + (q[2] - q[1]) * R(0.1, 0.8)
            f = e + [R(-0.6, 0.6), R(0.2, 0.8), R(-0.4, 0.4)]
            ps.append(tb([e, (e + f) / 2 + [0, 0.1, 0], f], [0.05, 0.03, 0.008], 5))
            pun.append(f)
    P = [de(talla(ps, 0.055, 2300, 0.03, 3), "wood", (0.75, 0.66, 0.52))]
    cs, ws = [], []
    for t in pun:
        for _ in range(13):
            l = R(0.3, 1.7)
            b = t + [R(-0.3, 0.3), 0, R(-0.2, 0.2)]
            cs.append(curva([b, b + [0, -l * 0.5, 0.04], b + [R(-0.08, 0.08), -l, 0.05]], 5))
            ws.append(R(0.010, 0.028))
    P.append(de(tiras(cs, ws), "hoja", (0.045, 0.065, 0.025), lambda V: 0.5 + 0.0 * V[:, 0]))
    return P


def mimbre():
    """figura de mimbre de las fiestas viejas"""
    from piezas import anillo

    P = []
    col = (1.75, 1.3, 0.8)
    for g in (-1, 1):
        P += [de(tb([(g * 0.34 + dx, 0, dz), (g * 0.30 + dx, 0.9, dz), (g * 0.18 + dx, 1.5, dz)], [0.026] * 3, 5), "wood", col) for dx in (-0.12, 0, 0.12) for dz in (-0.10, 0.10)]
        P += [de(anillo(0.17, 0.018, 12, 4).mover(g * (0.34 - 0.03 * k), 0.18 + 0.22 * k, 0), "wood", col) for k in range(6)]
        P += [de(tb([(g * 0.34, 2.25, dz), (g * 0.85, 2.35, dz), (g * 1.30, 2.75, dz)], [0.024] * 3, 5), "wood", col) for dz in (-0.08, 0.08)]
        P += [de(anillo(0.11, 0.016, 10, 4).girar((0, 0, 1), 1.3 * g).mover(g * (0.50 + 0.17 * k), 2.28 + 0.05 * k * k * 0.6, 0), "wood", col) for k in range(5)]
    for k in range(9):
        y = 1.45 + k * 0.115
        P.append(de(anillo(0.30 + 0.09 * np.sin(k / 8 * np.pi), 0.020, 18, 4).escalar([1, 1, 0.72]).mover(0, y, 0), "wood", col))
    for k in range(14):
        a = k * TAU / 14
        s, c = np.sin(a), np.cos(a) * 0.72
        P.append(de(tb([(s * 0.30, 1.42, c * 0.30), (s * 0.40, 1.9, c * 0.40), (s * 0.28, 2.42, c * 0.28), (s * 0.12, 2.55, c * 0.12)], [0.018] * 4, 4), "wood", col))
        P.append(de(tb([(s * 0.10, 2.52, c * 0.10), (s * 0.24, 2.80, c * 0.24), (s * 0.20, 3.05, c * 0.20), (0, 3.18, 0)], [0.015] * 4, 4), "wood", col))
    P += [de(tb([(g * 0.10, 3.08, 0), (g * 0.30, 3.35, 0), (g * 0.26, 3.65, 0.05)], [0.035, 0.025, 0.006], 5), "wood", col) for g in (-1, 1)]
    cs = [curva([(R(-0.4, 0.4), R(1.5, 2.4), R(-0.25, 0.3))] * 1 + [(R(-0.45, 0.45), R(1.0, 1.4), 0.3), (R(-0.45, 0.45), R(0.5, 0.9), 0.32)], 6) for _ in range(12)]
    P.append(de(tiras(cs, [0.03] * 12), "hoja", SECA, lambda V: np.clip((2.4 - V[:, 1]) / 2, 0, 1) * 0.6))
    return P


def nenufares():
    P = []
    for i in range(9):
        r = R(0.14, 0.30)
        x, z = R(-0.9, 0.9), R(-0.7, 0.7)
        a0 = R(0, TAU)
        a = np.linspace(a0, a0 + TAU * 0.93, 14)
        V = np.array([(x, 0.035, z)] + [(x + np.cos(t) * r, 0.030 + 0.010 * np.sin(t * 5), z + np.sin(t) * r) for t in a])
        P.append(de(Pieza(V, [(0, k + 1, k) for k in range(1, 14)]), "hoja", tono(HOJA2 if i % 2 else HOJA, 0.3), 0.0))
        if i % 4 == 0:
            for q in range(2):
                k = 8
                cc = [[(x, 0.05, z), (x + np.cos(u) * 0.05, 0.10 + 0.03 * q, z + np.sin(u) * 0.05), (x + np.cos(u) * (0.12 - 0.04 * q), 0.13 + 0.05 * q, z + np.sin(u) * (0.12 - 0.04 * q))] for u in np.linspace(q, TAU + q, k, endpoint=False)]
                P.append(de(tiras(cc, [0.028] * k, (0, 1, 0)), "hoja", (0.62, 0.50, 0.58), 0.0))
    return P


def raices_verdes():
    return raices(0.6, 3.4, 4.0, 10)


TIERRAS = {
    "norte": "rey dragon candelabro lampara armero panoplia estante nicho jaula runa raices escombro osamenta bultos altar".split(),
    "arena": "friso_a friso_b halcon canopos sarcofago esfinge palmera papiros duna duna_rincon ofrendas tinajas sol_alado lampara_pie toldo".split(),
    "annwn": "raices_verdes talud mata helecho hiedra barbas menhir dolmen cruz tronco ciervo barca lirios arbol mimbre nenufares osamenta".split(),
}


# ───────────────────────────────────────── oclusión y guardado
H = np.array([(np.sin(t) * np.cos(p), np.cos(t), np.sin(t) * np.sin(p)) for t, p in [(np.arccos(np.sqrt(1 - (i + 0.5) / 28)), i * 2.39996) for i in range(28)]])


def sombra(V, N, arbol_, dist):
    k = np.zeros(len(V))
    for i, (v, n) in enumerate(zip(V, N)):
        t = np.cross(n, (0, 1, 0) if abs(n[1]) < 0.9 else (1, 0, 0))
        t /= np.linalg.norm(t)
        b = np.cross(n, t)
        o = Vector(v + n * 0.006)
        s = 0
        for h in H:
            d = arbol_.ray_cast(o, Vector(t * h[0] + n * h[1] + b * h[2]), dist)[3]
            if d is not None:
                s += 1 - (d / dist) ** 1.5
        k[i] = 1 - s / len(H)
    return k


def guarda(nombre, piezas_):
    cab, cuerpo = {}, b""
    for f in piezas_:
        rng.bit_generator.state = np.random.default_rng(abs(hash_(f))).bit_generator.state
        ps = globals()[f]()
        alto = max(p.V[:, 1].max() for p in ps) - min(p.V[:, 1].min() for p in ps)
        VV, FF, n = [np.array([(-9, -0.02, -9), (9, -0.02, -9), (9, -0.02, 9), (-9, -0.02, 9)], float)], [np.array([(0, 2, 1), (0, 3, 2)])], 4
        for p in ps:
            if p.lz:
                t = tri(p)
                VV.append(p.V)
                FF.append(t + n)
                n += len(p.V)
        colgada = min(p.V[:, 1].min() for p in ps) < -0.5
        if colgada:
            FF[0] = FF[0][:0]
        arb = BVHTree.FromPolygons([Vector(v) for v in np.concatenate(VV)], [tuple(int(i) for i in t) for t in np.concatenate(FF)])
        grupos, llamas, nt = {}, [], 0
        for p in ps:
            F = tri(p)
            area = np.linalg.norm(np.cross(p.V[F[:, 1]] - p.V[F[:, 0]], p.V[F[:, 2]] - p.V[F[:, 0]]), axis=1)
            F = F[area > 1e-9]
            N = en.normales(p.V, F, p.an)
            v = F.ravel()
            q = np.c_[v, np.round(N.reshape(-1, 3) * 24)].astype(int)
            _, ini, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
            V, M = p.V[v][ini], unit(N.reshape(-1, 3)[ini])
            C = p.tn(V) if callable(p.tn) else np.tile(np.array(p.tn, float), (len(V), 1))
            if p.lz:
                C = np.array(C, float) * (0.22 + 0.78 * sombra(V, M, arb, min(0.7, alto * 0.35)) ** 1.2)[:, None]
            w = p.vi(V) if callable(p.vi) else np.broadcast_to(0.0 if p.vi is None else np.asarray(p.vi, float), (len(p.V),))[v][ini] if not callable(p.vi) else None
            g = grupos.setdefault(p.mt, [[], [], [], [], [], 0])
            for a, b in zip(g, (V, M, C, np.clip(w, 0, 1), inv.ravel() + g[5])):
                a.append(b)
            g[5] += len(V)
            nt += len(F)
            if hasattr(p, "llama"):
                llamas.append([round(float(x), 3) for x in p.llama] + list(getattr(p, "fuego", (0.11, 0.24))))
        T = np.concatenate([np.concatenate(g[0]) for g in grupos.values()])
        lo, hi = T.min(0), T.max(0)
        partes = []
        for m, g in grupos.items():
            V, M, C, w, I = (np.concatenate(x) for x in g[:5])
            cm = max(1.0, float(C.max()))
            assert len(V) < 65536, (f, m, len(V))
            dat = [np.round((V - lo) / np.maximum(hi - lo, 1e-6) * 65535).astype("<u2").tobytes(), np.clip(np.round(M * 127), -127, 127).astype("i1").tobytes(), np.round(np.sqrt(np.clip(C / cm, 0, 1)) * 255).astype("u1").tobytes(), np.round(w * 255).astype("u1").tobytes(), I.astype("<u2").tobytes()]
            partes.append(dict(m=m, n=len(V), i=len(I), k=round(cm, 4), o=len(cuerpo)))
            for d in dat:
                cuerpo += d + b"\0" * (-len(d) % 4)
        cab[f] = dict(lo=lo.round(4).tolist(), hi=hi.round(4).tolist(), p=partes, f=llamas)
        print(f"   {f:14s} {nt:6d} triángulos", (hi - lo).round(2), "+".join(grupos), flush=True)
    j = json.dumps(cab, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    ruta = os.path.join(RAIZ, "public", "decorado", nombre + ".bin")
    open(ruta, "wb").write(gzip.compress(struct.pack("<I", len(j)) + j + cuerpo, 9, mtime=0))
    print("OK", nombre, os.path.getsize(ruta) // 1024, "KB", flush=True)


def hash_(s):
    h = 7
    for c in s:
        h = (h * 131 + ord(c)) % 2**31
    return h


if __name__ == "__main__":
    base.RAIZ = RAIZ
    bpy.ops.wm.read_factory_settings(use_empty=True)
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    solo = next((x.split("=")[1].split(",") for x in sys.argv if x.startswith("--solo=")), None)
    for t in a or TIERRAS:
        guarda(t, [p for p in TIERRAS[t] if not solo or p in solo])
