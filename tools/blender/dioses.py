"""Los cuatro guardianes de la segunda mazmorra: Jepri, Sobek, Serket y Apofis.

    python3 tools/blender/dioses.py jepri [sobek serket apofis] [--res 2048] [--ver]
Cada cuerpo se funde a partir de volúmenes, se talla con escamas, estrías o lascas y se hornea sobre una malla ligera con
pesos suaves. Deja public/anomalias/<id>.bin y <id>_{c,n,o,e}.webp, el mismo formato que las Anomalías.
"""

import argparse
import gzip
import json
import os
import struct
import sys
import time

import bpy
import numpy as np
from scipy.spatial import cKDTree

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import anomalias as an
import base
import materiales
from atuendo import ruido, sm
from piezas import TAU, Pieza, curva, disco, esfera, lamina, torno, tubo, unit, vec

ORO = (0.72, 0.42, 0.11)
LAPIS = (0.012, 0.045, 0.24)
TURQ = (0.02, 0.30, 0.29)
HUESO = (0.62, 0.52, 0.36)
COL = None


class Dios:
    def __init__(s, hid, nombre):
        s.id, s.nombre, s.huesos, s.partes, s.luces, s.fuego = hid, nombre, {}, [], [], []

    def hueso(s, n, p, r=None):
        s.huesos[n] = dict(p=[round(float(x), 4) for x in p], r=r)

    def pon(s, prims, col, mat="esmalte", talla=None, paso=None, meta=1500, sigma=0.05, suave=0):
        """prims: [(Pieza, hueso)] que se funden (con paso) o se dejan tal cual. col: color o función(P,N)"""
        s.partes.append(dict(prims=prims, col=col, mat=mat, talla=talla, paso=paso, meta=meta, sigma=sigma, suave=suave))

    def luz(s, p, b):
        s.luces.append((p, b))


def tri(p):
    F = []
    for f in p.F:
        f = tuple(dict.fromkeys(int(i) for i in f))
        for k in range(1, len(f) - 1):
            F.append((f[0], f[k], f[k + 1]))
    return np.asarray(p.V, float), np.array(F, int)


def E(c, r, giro=None):
    p = esfera((0, 0, 0), r, 28, 18)
    if giro:
        for eje, a in giro:
            p.girar(eje, a)
    return p.mover(*c) if hasattr(c, "__len__") else p


def T(pts, r, n=16, k=None):
    P = curva(pts, k or max(6, len(pts) * 5))
    return tubo(P, np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(r)), r), n)


def cono(a, b, r0, r1=0.004, n=10, comba=(0, 0, 0)):
    a, b = np.array(a, float), np.array(b, float)
    return T([a, (a + b) / 2 + np.array(comba), b], [r0, r0 * 0.72 + r1 * 0.28, r1], n, 9)


def junta(prims):
    V, F, n, D = [], [], 0, []
    for p, b in prims:
        v, f = tri(p)
        V.append(v)
        F.append(f + n)
        D.append((v, b))
        n += len(v)
    return np.concatenate(V), np.concatenate(F), D


def fuera(V, prims, aire=0.012, cz=0.05, tol=0.12):
    """saca los puntos V por encima de la superficie de los volúmenes: nada de adornos hundidos en la carne"""
    B = np.concatenate([np.asarray(modela(p)) for p, _ in prims])
    V = np.array(V, float)
    d = V * [1, 0, 1] - [0, 0, cz]
    r = np.linalg.norm(d, axis=1, keepdims=True)
    d = d / np.maximum(r, 1e-6)
    for i in range(len(V)):
        q = B - [0, V[i, 1], cz]
        l = q @ d[i]
        lejos = np.linalg.norm(q - l[:, None] * d[i], axis=1)
        m = l[(lejos < tol) & (l > 0)]
        if len(m):
            k = max(0.0, m.max() + aire - r[i, 0])
            V[i] += d[i] * k
    return V


def modela(p):
    """puntos densos de una pieza: vértices y centros de cara"""
    v, f = tri(p)
    return np.concatenate([v, v[f].mean(1)])


# ───────────────────────────────────────── tallas: reciben punto y normal, devuelven relieve, luz y un factor de color


def escamas(esc=16, alto=0.014, lomo=None, brillo=0.0):
    """escamas de cocodrilo: placas abombadas, más grandes donde manda `lomo`"""

    def f(P, N):
        q = P + 0.012 * (np.stack([ruido(P, 14, 2, s) for s in (1, 2, 3)], 1) - 0.5)
        b, a = an.celdas(q, esc, 3)
        g, a2 = an.celdas(q, esc * 0.45, 8)
        k = lomo(P, N) if lomo else 0
        fina = sm(0, 0.32 / esc, b) * (0.75 + 0.5 * a)
        ancha = sm(0, 0.30 / (esc * 0.45), g) * (0.8 + 0.4 * a2)
        h = (1 - k) * fina * alto + k * ancha * alto * 2.6
        surco = (1 - k) * sm(0.10 / esc, 0, b) + k * sm(0.10 / esc, 0, g)
        z = sm(0.55, 0.7, ruido(P, 2.2, 2, 5)) * brillo
        return h, surco * z, 0.55 + 0.55 * np.clip((1 - k) * fina + k * ancha, 0, 1)

    return f


def quitina(estrias=None, alto=0.006, puntos=60):
    """caparazón pulido con puntos hundidos y, si se pide, surcos que siguen `estrias(P)`"""

    def f(P, N):
        b, a = an.celdas(P, puntos, 4)
        h = -0.0022 * sm(0.55 / puntos, 0.25 / puntos, b) * (a > 0.6)
        h = h + (ruido(P, 5, 3, 2) - 0.5) * 0.0025
        c = np.ones(len(P))
        if estrias:
            s = estrias(P)
            h = h - alto * s
            c = c * (1 - 0.7 * s)
        return h, np.zeros(len(P)), c

    return f


def dorado(c, k):
    """color base y dónde manda el oro: esas caras se hornean como metal"""
    k = np.clip(np.asarray(k, float).reshape(-1, 1), 0, 1)
    return np.asarray(c) * (1 - k) + np.array(ORO) * k, k[:, 0] > 0.5


def cincel(alto=0.004, bandas=None):
    """metal batido con cenefas grabadas"""

    def f(P, N):
        h = (ruido(P, 22, 3, 6) - 0.5) * alto
        c = np.ones(len(P))
        if bandas:
            s = bandas(P)
            h = h - 0.006 * s
            c = 1 - 0.75 * s
        return h, np.zeros(len(P)), c

    return f


def piedra(fuerza=1.0):
    def f(P, N):
        b, a = an.celdas(P + 0.04 * (np.stack([ruido(P, 6, 3, s) for s in (1, 2, 3)], 1) - 0.5), 6, 5)
        h = (a - 0.5) * 0.026 * sm(0, 0.02, b) + (ruido(P * [0.5, 1, 0.5], 30, 3, 4) - 0.5) * 0.012
        g = sm(0.012, 0.003, b) * sm(0.5, 0.6, ruido(P, 3.3, 2, 12))
        return (h - g * 0.014) * fuerza, g * 0.8, 0.7 + 0.5 * a

    return f


# ───────────────────────────────────────── Jepri: el escarabajo que empuja el sol


def jepri():
    D = Dios("jepri", "Jepri, el que Empuja el Sol")
    H = D.hueso
    H("cuerpo", (0, 1.0, 0))
    H("torax", (0, 1.05, 0.62), "cuerpo")
    H("head", (0, 1.0, 1.12), "torax")
    for s, g in (("R", -1), ("L", 1)):
        H("eli" + s, (g * 0.08, 1.42, 0.42), "cuerpo")
        H("ala" + s, (g * 0.12, 1.34, 0.36), "cuerpo")
        H("ant" + s, (g * 0.26, 1.02, 1.42), "head")
        for i, (x, z, ex, ez) in enumerate(((0.62, 0.72, 0.62, 0.72), (0.72, 0.12, 0.95, 0.05), (0.62, -0.42, 0.78, -0.72))):
            a = np.array([g * x, 0.88, z])
            b = a + [g * ex * 0.72, 0.42, ez * 0.62]
            c = b + [g * ex * 0.42, -0.86, ez * 0.42]
            H(f"f{s}{i}", a, "cuerpo" if i else "torax")
            H(f"t{s}{i}", b, f"f{s}{i}")
            H(f"p{s}{i}", c, f"t{s}{i}")
    negro = lambda P, N: np.array([0.012, 0.030, 0.034]) + 0.03 * ruido(P, 6, 2, 1)[:, None] * np.array([0.3, 1, 0.9])
    # vientre, con el fuego del sol guardado bajo los élitros
    anillos = lambda P: sm(0.25, 0.0, np.abs(((P[:, 2] + 0.02) * 4.2) % 1 - 0.5))
    D.pon([(E((0, 0.98, -0.28), (0.80, 0.42, 1.08)), "cuerpo"), (E((0, 0.86, 0.42), (0.62, 0.34, 0.5)), "cuerpo")], negro, talla=quitina(anillos, 0.022), paso=0.014, meta=2600)
    D.luz(E((0, 1.20, -0.26), (0.56, 0.24, 0.80)), "cuerpo")
    # élitros
    for s, g in (("R", -1), ("L", 1)):

        def eli(u, v, g=g):
            z = 0.46 - 1.92 * u
            w = np.sqrt(np.clip(1 - (np.abs(u * 1.04 - 0.36) / 0.68) ** 2.5, 0, 1))
            a = v * 1.72
            return g * (0.018 + 0.90 * np.sin(a) * w), 0.98 + (0.60 * np.cos(a) * w**0.8), z

        def surcos(P, g=g):
            a = np.arctan2(np.abs(P[:, 0]), np.maximum(P[:, 1] - 0.98, -0.2) * 1.45)
            return sm(0.16, 0.05, np.abs((a * 4.6) % 1 - 0.5)) * sm(0.03, 0.12, np.abs(P[:, 0]))

        def tinte(P, N, surcos=surcos):
            c = np.array(LAPIS) * (0.8 + 0.7 * ruido(P, 4, 3, 3)[:, None]) + np.array(TURQ) * 0.55 * sm(0.25, 0.95, np.abs(P[:, 0]))[:, None]
            return dorado(c, surcos(P))

        D.pon([(lamina(eli, 46, 30, 0.045), "eli" + s)], tinte, talla=quitina(surcos, 0.012), paso=0.012, meta=3600)
        # canto dorado
        borde = [np.array(eli(np.array(u), np.array(0.0))) + [0, 0.012, 0] for u in np.linspace(0.02, 0.985, 16)]
        D.pon([(tubo(borde, 0.028, 8), "eli" + s)], ORO, "oro", cincel(), None, 260)

        def ala(u, v, g=g):
            z = 0.36 - 1.75 * u
            w = np.sin(np.clip(u * 0.96 + 0.04, 0, 1) * np.pi) ** 0.6 * 0.86
            return g * (0.05 + w * v), 1.36 - 0.10 * v**2 - 0.06 * u + 0.03 * np.sin(v * 9), z

        def venas(P):
            return np.maximum(sm(0.10, 0.03, np.abs((np.abs(P[:, 0]) * 7 + P[:, 2] * 0.9) % 1 - 0.5)), sm(0.07, 0.02, np.abs((P[:, 2] * 3.4 + np.abs(P[:, 0]) * 1.2) % 1 - 0.5)))

        def tala(P, N, venas=venas):
            b = sm(0.2, 0.8, np.abs(P[:, 0]))[:, None]
            return dorado(np.array(TURQ) * (1 - b) + np.array((0.55, 0.10, 0.03)) * b, venas(P))

        D.pon([(lamina(ala, 30, 14, 0.014), "ala" + s)], tala, talla=quitina(venas, -0.008), paso=0.010, meta=1100)

    # escudo del tórax con el disco grabado
    def sol(P):
        r = np.hypot(P[:, 0], P[:, 2] - 0.70)
        a = np.arctan2(P[:, 0], P[:, 2] - 0.70)
        rayo = sm(0.30, 0.12, np.abs((a / TAU * 16) % 1 - 0.5)) * (r > 0.25) * (r < 0.42)
        return np.clip(sm(0.02, 0.006, np.abs(r - 0.22)) + rayo, 0, 1) * (P[:, 1] > 1.1)

    def ctorax(P, N):
        r = np.hypot(P[:, 0], P[:, 2] - 0.70)
        k = np.maximum(sol(P), sm(0.225, 0.215, r) * (P[:, 1] > 1.1))
        c = np.array(LAPIS) * (0.9 + 0.7 * ruido(P, 4, 3, 7)[:, None]) + np.array(TURQ) * 0.4 * sm(0.4, 0.85, np.abs(P[:, 0]))[:, None]
        return dorado(c, k)

    D.pon([(E((0, 1.02, 0.66), (0.86, 0.45, 0.50)), "torax"), (E((0, 1.0, 0.50), (0.90, 0.40, 0.36)), "torax"), (T([(-0.80, 0.98, 0.74), (0, 0.98, 1.10), (0.80, 0.98, 0.74)], [0.09, 0.14, 0.09]), "torax")], ctorax, talla=quitina(sol, 0.014), paso=0.012, meta=3000)
    # cabeza: pala con siete dientes
    pala = [(E((0, 0.98, 1.24), (0.40, 0.18, 0.32)), "head")]
    for i in range(7):
        a = (i - 3) * 0.36
        pala.append((cono((np.sin(a) * 0.24, 0.95, 1.24 + np.cos(a) * 0.14), (np.sin(a) * 0.62, 0.90 + 0.05 * np.cos(a * 2), 1.20 + np.cos(a) * 0.52), 0.115, 0.022), "head"))
    pala += [(T([(0, 1.08, 1.22), (0, 1.34, 1.30), (0, 1.62, 1.16), (0, 1.76, 0.92)], [0.12, 0.085, 0.055, 0.015]), "head")]
    D.pon(pala, lambda P, N: dorado(np.tile(np.array(LAPIS) * 0.8, (len(P), 1)), sm(1.52, 1.55, P[:, 2] + np.abs(P[:, 0]) * 0.55 + sm(1.3, 1.7, P[:, 1]) * 0.6)), talla=quitina(None), paso=0.010, meta=2400)
    for s, g in (("R", -1), ("L", 1)):
        D.luz(E((g * 0.36, 1.06, 1.20), (0.085, 0.075, 0.10)), "head")
        D.pon([(anillo_en((g * 0.36, 1.06, 1.20), 0.092, 0.018, (g, 0.35, 0.2)), "head")], ORO, "oro", cincel(), None, 180)
        D.pon([(T([(g * 0.26, 1.0, 1.42), (g * 0.46, 1.06, 1.62), (g * 0.60, 1.18, 1.70)], [0.022, 0.018, 0.016], 8), "ant" + s)] + [(E((g * (0.62 + 0.03 * k), 1.22 + 0.04 * k, 1.72 + 0.03 * k), (0.062, 0.018, 0.05)), "ant" + s) for k in range(3)], ORO, "oro", cincel(), 0.007, 420)
        for i in range(3):
            a, b, c = (np.array(D.huesos[f"{q}{s}{i}"]["p"]) for q in "ftp")
            F, Ti, Pi = f"f{s}{i}", f"t{s}{i}", f"p{s}{i}"
            d = unit(c - b)
            fuera = unit(np.array([g, 0.2, 0.0]))
            gr = 1.25 if i == 0 else 1.0
            L = [(T([a - (b - a) * 0.12, (a + b) / 2 + [0, 0.05, 0], b], [0.14, 0.155 * gr, 0.085]), F), (E(b, (0.10, 0.10, 0.10)), Ti), (T([b, (b + c) / 2 + fuera * 0.03, c], [0.085, 0.10 * gr, 0.055]), Ti)]
            for k in range(5 if i == 0 else 4):  # peine de espinas
                q = b + (c - b) * (0.28 + 0.15 * k)
                L.append((cono(q, q + fuera * (0.17 + 0.03 * gr * k) + d * 0.09, 0.045, 0.006), Ti))
            tip = np.array([c[0] + g * 0.20, 0.04, c[2] + (0.16 if i == 0 else -0.05)])
            L.append((T([c, (c + tip) / 2 + [0, 0.05, 0], tip], [0.052, 0.045, 0.030]), Pi))
            L += [(cono(tip, tip + [g * 0.10, -0.02, 0.07 * e], 0.026, 0.005), Pi) for e in (-1, 1)]
            D.pon(L, lambda P, N, b=b: dorado(np.tile([0.010, 0.032, 0.040], (len(P), 1)), sm(0.125, 0.12, np.linalg.norm(P - b, axis=1))), talla=quitina(None), paso=0.0105, meta=1100, sigma=0.045)
    return D


def anillo_en(c, R, r, eje, n=26):
    e = unit(eje)
    u = unit(np.cross(e, (0, 1, 0.01)))
    v = np.cross(e, u)
    a = np.linspace(0, TAU, n + 1)
    return tubo([np.array(c) + (u * np.cos(t) + v * np.sin(t)) * R for t in a], r, 8)


# ───────────────────────────────────────── Sobek: señor del agua que sube


def densa(p, n=6):
    """muestras repartidas por cada triángulo: hace falta donde las caras son grandes"""
    v, f = tri(p)
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    out = []
    for i in range(n + 1):
        for j in range(n + 1 - i):
            u, w = i / n, j / n
            out.append(a * (1 - u - w) + b * u + c * w)
    return np.concatenate(out)


def carne(D, P, col, talla, W, prims, **k):
    """piel de una pieza: el cuerpo humano lleva sus propios pesos y lo que se le añade, el de su hueso"""
    D.pon([(P, "hips")] + prims, col, "cuero", talla, **k)
    D.partes[-1]["mezcla"] = W


def alrededor(X, y, a, aire, c=(0.0, 0.0), alto=0.03, rmax=0.60):
    """punto a la altura y, en la dirección a, justo por fuera del cuerpo X"""
    d = np.array([np.sin(a), 0, np.cos(a)])
    q = X - [c[0], y, c[1]]
    l = q @ d
    lejos = np.hypot(q[:, 1], np.linalg.norm(np.c_[q[:, 0], q[:, 2]] - l[:, None] * d[[0, 2]], axis=1))
    m = (lejos < alto) & (l > 0) & (l < rmax)
    r = l[m].max() if m.any() else 0.12
    return np.array([c[0], y, c[1]]) + d * (r + aire)


def sobek():
    """Cuerpo de rey y cabeza de cocodrilo: malla humana ensanchada, cráneo, cola y galas"""
    from atuendo import HUESOS, Cuerpo

    D = Dios("sobek", "Sobek, Señor del Agua que Sube")
    H = D.hueso
    C = Cuerpo("guerrero")
    # hombros y brazos más anchos: la fuerza está arriba
    cen = np.array([0, 1.22, 0.0])
    alto = np.array([0.0 if b[:2] in ("hi", "ul", "ll", "ft") else 0.45 if b == "spine" else 1.0 for b in HUESOS])
    ens = lambda P, w: cen + (P - cen) * (1 + 0.17 * np.asarray(w)[..., None])
    X = ens(C.X, C.W @ alto)
    J = {b: ens(q, alto[HUESOS.index(b)]) for b, q in C.J.items()}
    # la cabeza humana se encoge hasta desaparecer dentro del cráneo
    wh = C.W[:, HUESOS.index("head")][:, None]
    nu = J["head"] + [0, 0.05, 0.02]
    X = X * (1 - wh) + (nu + (X - nu) * 0.62) * wh

    padre = {"hips": None, "spine": "hips", "chest": "spine", "neck": "chest", "head": "neck"}
    for b in ("hips", "spine", "chest", "neck", "head"):
        H(b, J[b], padre[b])
    H("jaw", (0, J["head"][1] + 0.052, 0.035), "head")
    ded = lambda s: [f"{f}{k}{s}" for f in "imrpt" for k in "123"]
    for s in "RL":
        H("sh" + s, J["sh" + s], "chest")
        H("ua" + s, J["ua" + s], "sh" + s)
        H("la" + s, J["la" + s], "ua" + s)
        H("fw" + s, J["fw" + s], "la" + s)
        H("ha" + s, J["ha" + s], "la" + s)
        for n in ded(s):
            H(n, J[n], "ha" + s if n[1] == "1" else n[0] + str(int(n[1]) - 1) + s)
        H("ul" + s, J["ul" + s], "hips")
        H("ll" + s, J["ll" + s], "ul" + s)
        H("ft" + s, J["ft" + s], "ll" + s)
    pr = np.array([0, 1.02, -0.10])
    colas = [pr + [0, -0.075 * i - 0.010 * i * i, -0.150 * i - 0.012 * i] for i in range(8)]
    for i in range(7):
        H(f"cola{i}", colas[i], f"cola{i - 1}" if i else "hips")
    H("del0", (0, 1.055, 0.150), "hips")
    H("del1", (0, 0.80, 0.175), "del0")
    for s, g in (("R", -1), ("L", 1)):
        H("fa" + s, (g * 0.165, 1.04, 0.06), "hips")
        H("nem" + s, (g * 0.135, J["neck"][1] + 0.02, 0.10), "chest")
    lista = list(D.huesos)
    W = np.zeros((len(X), len(lista)))
    for j, b in enumerate(HUESOS):
        W[:, lista.index(b)] += C.W[:, j]

    hy = J["head"][1]
    L = []
    # cuello de toro que nace de los trapecios
    L.append((T([(0, 1.545, -0.045), (0, 1.66, -0.030), (0, hy + 0.02, 0.015), (0, hy + 0.095, 0.075)], [0.135, 0.122, 0.112, 0.108], 20), "neck"))
    for g in (-1, 1):
        L.append((T([(g * 0.17, 1.565, -0.03), (g * 0.09, 1.66, -0.035), (g * 0.03, 1.76, -0.02)], [0.050, 0.062, 0.055], 14), "chest"))
    ky = hy + 0.118
    # cráneo: caja plana, hocico largo con la punta abombada
    L.append((E((0, ky, 0.075), (0.112, 0.070, 0.120)), "head"))
    morro = curva([(0, ky + 0.004, 0.10), (0, ky + 0.010, 0.20), (0, ky - 0.004, 0.33), (0, ky - 0.012, 0.46), (0, ky - 0.008, 0.555), (0, ky - 0.014, 0.60)], 40)
    an_ = np.interp(np.linspace(0, 1, 40), [0, 0.2, 0.45, 0.72, 0.88, 0.97, 1], [0.108, 0.094, 0.068, 0.056, 0.064, 0.050, 0.022])
    tb = tubo(morro, an_, 22)
    tb.V[:, 1] = (tb.V[:, 1] - ky) * 0.56 + ky
    L.append((tb, "head"))
    for g in (-1, 1):
        L += [
            (E((g * 0.066, ky + 0.054, 0.108), (0.030, 0.026, 0.044)), "head"),  # arco del ojo
            (T([(g * 0.050, ky + 0.046, 0.140), (g * 0.038, ky + 0.036, 0.23), (g * 0.026, ky + 0.022, 0.33)], [0.017, 0.013, 0.007], 10), "head"),
            (E((g * 0.098, ky - 0.028, 0.055), (0.038, 0.046, 0.072)), "head"),  # músculo de la quijada
            (E((g * 0.024, ky + 0.026, 0.560), (0.019, 0.016, 0.022)), "head"),
            (E((g * 0.050, ky + 0.012, 0.36), (0.018, 0.016, 0.040)), "head"),
        ]
    for i in range(7):
        r = 0.112 * (1 - i / 7.7) ** 0.85
        a, b = colas[i], colas[i + 1]
        q = T([a + (a - b) * 0.12, b], [r * 1.06, r * 0.90], 18)
        q.V[:, 0] *= 0.86
        L.append((q, f"cola{i}"))

    yv = lambda P: P[:, 1]
    lomo = lambda P, N: np.clip(sm(0.10, 0.65, -N[:, 2] + 0.55 * N[:, 1] * (P[:, 2] < 0.02)) * (np.abs(P[:, 0]) < 0.30) + sm(0.35, 0.75, N[:, 1]) * (P[:, 1] > ky - 0.03) + sm(0.2, 0.7, N[:, 1]) * (P[:, 2] < -0.16), 0, 1)
    vientre = lambda P, N: sm(0.30, 0.80, N[:, 2]) * sm(0.205, 0.10, np.abs(P[:, 0]) + 0.05 * (ruido(P, 16, 3, 7) - 0.5)) * sm(0.96, 1.0, yv(P)) * (P[:, 2] < 0.30)

    def ptel(P, N):
        r = ruido(P, 9, 3, 4)[:, None]
        k = lomo(P, N)[:, None]
        v = np.maximum(vientre(P, N), sm(0.15, 0.7, -N[:, 1]) * (P[:, 2] < -0.18) * 0.9)[:, None]
        c = np.array([0.030, 0.082, 0.062]) * (0.65 + 0.75 * r)
        c = c * (1 - k) + np.array([0.010, 0.026, 0.024]) * k * (0.8 + 0.6 * r)
        # franjas oscuras en los miembros y la cola
        f = sm(0.10, 0.28, np.sin(yv(P) * 46 + 5 * ruido(P, 7, 2, 9) - np.abs(P[:, 0]) * 9))[:, None] * (1 - v) * 0.55
        c = c * (1 - f) + np.array([0.008, 0.020, 0.018]) * f
        return c * (1 - v) + np.array([0.36, 0.285, 0.135]) * v * (0.65 + 0.55 * r)

    def ttel(P, N):
        k, v = lomo(P, N), vientre(P, N)
        q = P + 0.004 * (np.stack([ruido(P, 34, 2, s) for s in (1, 2, 3)], 1) - 0.5)
        b, a = an.celdas(q, 42, 3)
        g, a2 = an.celdas(q, 21, 8)
        fina = sm(0, 0.0075, b) * (0.7 + 0.6 * a)
        ancha = sm(0, 0.014, g) * (0.8 + 0.4 * a2)
        # placas del vientre: hileras anchas y lisas
        u = (yv(P) * 26) % 1
        w = (P[:, 0] * 17 + 0.5 * (np.floor(yv(P) * 26) % 2)) % 1
        placa = sm(0, 0.16, np.minimum(u, 1 - u)) * sm(0, 0.09, np.minimum(w, 1 - w))
        n = np.clip(1 - k - v, 0, 1)
        h = n * fina * 0.0030 + k * ancha * 0.0095 + v * placa * 0.0022
        return h, np.zeros(len(P)), 0.50 + 0.62 * np.clip(n * fina + k * ancha + v * (0.45 + 0.55 * placa), 0, 1)

    carne(D, Pieza(X, [tuple(f) for f in C.F]), ptel, ttel, W, L, paso=0.0066, meta=17000, sigma=0.026, suave=1)
    # quijada
    qj = curva([(0, ky - 0.060, 0.02), (0, ky - 0.066, 0.14), (0, ky - 0.056, 0.30), (0, ky - 0.050, 0.46), (0, ky - 0.044, 0.565)], 36)
    qa = np.interp(np.linspace(0, 1, 36), [0, 0.25, 0.55, 0.85, 1], [0.098, 0.082, 0.056, 0.047, 0.026])
    tq = tubo(qj, qa, 20)
    tq.V[:, 1] = (tq.V[:, 1] - (ky - 0.058)) * 0.46 + ky - 0.058
    Q = [(tq, "jaw")]
    for g in (-1, 1):
        Q.append((E((g * 0.086, ky - 0.050, 0.045), (0.030, 0.034, 0.060)), "jaw"))
    boca = np.array([0.20, 0.045, 0.040])
    pq = lambda P, N: np.where((N[:, 1] > 0.55)[:, None] & (P[:, 2] > 0.09)[:, None], boca, np.array([0.33, 0.265, 0.13])) * (0.6 + 0.6 * ruido(P, 14, 3, 2)[:, None])
    D.pon(Q, pq, "cuero", escamas(46, 0.0026), 0.0052, 2600, 0.02, 2)
    D.pon([(E((0, ky - 0.040, 0.27), (0.034, 0.012, 0.19)), "jaw")], (0.30, 0.060, 0.055), "piel", None, None, 300)
    D.pon([(E((0, ky - 0.026, 0.24), (0.060, 0.010, 0.22)), "head")], tuple(boca), "piel", None, None, 300)
    for b, y0, sg in (("head", ky - 0.030, -1), ("jaw", ky - 0.040, 1)):
        dien = []
        for g in (-1, 1):
            for i in range(12):
                t = i / 11
                z = 0.135 + 0.425 * t + (0.012 if b == "jaw" else 0)
                w = np.interp(z, [0.10, 0.2, 0.33, 0.46, 0.555, 0.60], [0.104, 0.090, 0.064, 0.053, 0.060, 0.030]) * (0.98 if b == "head" else 0.90)
                l = 0.014 + 0.022 * abs(np.sin(i * 1.75 + (0.8 if b == "jaw" else 0))) + (0.016 if i in (3, 12) else 0)
                p = np.array([g * w, y0, z])
                dien.append((cono(p - [0, sg * 0.012, 0], p + [g * 0.006, sg * l, 0.004], 0.0085, 0.0012, 7), b))
        D.pon(dien, HUESO, "hueso", None, None, 1300)
    # crestas: nuca, espalda y cola
    pl = []
    for i in range(11):
        t = i / 10
        y = np.interp(t, [0, 0.25, 0.6, 1], [1.735, 1.56, 1.32, 1.08])
        for g in (-1.6, -0.55, 0.55, 1.6):
            x = g * np.interp(t, [0, 0.3, 1], [0.030, 0.056, 0.036])
            s0 = alrededor(X, y, np.pi - np.arctan2(x, 0.13), -0.012, (0, 0), 0.03)
            s0[0] = x
            n = unit(np.array([x * 1.5, 0.25, -1]))
            al = (0.050 if abs(g) < 1 else 0.036) * np.interp(t, [0, 0.35, 1], [0.8, 1.15, 0.8])
            pl.append((cono(s0, s0 + n * al + [0, -0.016, 0], 0.030, 0.0035, 6), "chest" if y > 1.38 else "spine" if y > 1.2 else "hips"))
    for i in range(7):
        r = 0.112 * (1 - i / 7.7) ** 0.85
        for k in range(3):
            q = colas[i] + (colas[i + 1] - colas[i]) * (0.12 + 0.32 * k)
            for g in ((-1, 1) if i < 5 else (0,)):
                a = q + [g * r * 0.40, r * 0.80, 0]
                pl.append((cono(a, a + [g * 0.014, 0.058 - 0.004 * i, -0.040], 0.026, 0.003, 6), f"cola{i}"))
    for g in (-1, 1):
        for i in range(3):
            q = np.array([g * (0.045 + 0.022 * i), ky + 0.045 - 0.010 * i, -0.012 - 0.018 * i])
            pl.append((cono(q, q + [g * 0.010, 0.028, -0.024], 0.018, 0.003, 6), "head"))
    D.pon(pl, lambda P, N: np.array([0.020, 0.040, 0.032]) * (0.55 + 1.1 * ruido(P, 26, 3, 6)[:, None]), "asta", None, None, 3600)
    # garras de manos y pies
    ga = []
    for s, g in (("R", -1), ("L", 1)):
        for f in "imrpt":
            a, b = J[f"{f}2{s}"], J[f"{f}3{s}"]
            d = unit(b - a)
            q = b + d * 0.024
            ga.append((cono(q, q + d * 0.044 + [0, -0.004, 0.004], 0.0098, 0.0012, 7, comba=(0, 0.003, 0)), f"{f}3{s}"))
        pie = X[(C.W[:, HUESOS.index("ft" + s)] > 0.5)]
        zf = pie[:, 2].max()
        for i in range(5):
            x = J["ft" + s][0] + g * (-0.045 + 0.024 * i)
            c0 = pie[np.abs(pie[:, 0] - x) < 0.014]
            z = c0[:, 2].max() if len(c0) else zf
            ga.append((cono((x, 0.020, z - 0.016), (x + g * 0.004, 0.003, z + 0.036), 0.0115, 0.0014, 7, comba=(0, 0.006, 0)), "ft" + s))
    D.pon(ga, (0.030, 0.024, 0.018), "asta", None, None, 1100)

    # ─── galas
    cuerpo = X[(C.W[:, [HUESOS.index(b) for b in ("hips", "spine", "chest", "neck", "shR", "shL", "ulR", "ulL")]].sum(1) > 0.6)]
    denso = np.concatenate([cuerpo, C.X[:0]])
    # collar ancho: hileras de cuentas que se apoyan en el pecho
    # se avanza por la superficie ya fundida, desde el cuello hacia fuera y hacia abajo
    Vj, Fj, _ = junta([(Pieza(X, [tuple(f) for f in C.F]), "hips")] + L)
    Vs, _, Ns = an.modif(Vj, Fj, "REMESH", bpy.context.scene.collection, mode="VOXEL", voxel_size=0.008, use_smooth_shade=True)
    ks = cKDTree(Vs)

    def pega(P):
        w, i = ks.query(P, k=6)
        w = 1 / np.maximum(w, 1e-5)
        w = (w / w.sum(1, keepdims=True))[..., None]
        n = unit((Ns[i] * w).sum(1))
        q = (Vs[i] * w).sum(1)
        return P - ((P - q) * n).sum(1, keepdims=True) * n, n

    ang = np.linspace(0, TAU, 96, endpoint=False)
    rad = np.stack([np.sin(ang), 0 * ang, np.cos(ang)], -1)
    P0 = np.array([alrededor(Vs, 1.700 - 0.020 * np.cos(t), t, 0.0, (0, 0.0), 0.02, 0.19) for t in ang])
    cerca = lambda P, k: P if not k else cerca(P * 0.5 + (np.roll(P, 1, 0) + np.roll(P, -1, 0)) * 0.25, k - 1)
    P0 = cerca(P0, 5)
    filas = []
    for paso_ in range(8 * 3):
        P0, n = pega(P0)
        if paso_ % 3 == 0:
            filas.append(cerca(P0 + n * 0.0095, 3))
        v = rad + [0, -0.75, 0]
        v = unit(v - (v * n).sum(1, keepdims=True) * n)
        P0 = cerca(P0 + v * (0.0070 + 0.0012 * np.cos(ang))[:, None], 1)

    def hilera(j):
        q = filas[j]
        return np.concatenate([q, q[:1]])

    for j, (cc, r) in enumerate(((ORO, 0.0115), (LAPIS, 0.0115), (ORO, 0.0075), (TURQ, 0.0125), (ORO, 0.0075), ((0.40, 0.045, 0.022), 0.0115), (ORO, 0.0125))):
        q = hilera(j)
        D.pon([(tubo(q, r, 8), "chest")], cc, "oro" if cc == ORO else "esmalte", cincel(0.0012), None, 760)
        if j == 6:
            go = []
            for i in range(0, 96, 2):
                if q[i][2] > -0.02:
                    go.append((T([q[i] + [0, -0.004, 0.004], q[i] + [0, -0.022, 0.007], q[i] + [0, -0.036, 0.006]], [0.0035, 0.0085, 0.0015], 8, 8), "chest"))
            D.pon(go, ORO, "oro", None, None, 900)
    # pectoral: escarabajo de luz entre alas
    pe = alrededor(denso, filas[6][0][1] - 0.062, 0.0, 0.016, (0, 0), 0.03)
    alas = []
    for g in (-1, 1):
        for i in range(5):
            a0 = 0.15 + 0.23 * i
            p0 = pe + [g * 0.020, 0.004 * i, 0]
            fin = pe + [g * 0.128 * np.cos(a0 * 0.8), 0.090 * np.sin(a0) - 0.010, -0.018 - 0.004 * i]
            alas.append((T([p0, (p0 + fin) / 2 + [0, -0.010, 0.010], fin], [0.0085, 0.0100, 0.0040], 8, 10), "chest"))
    D.pon(alas, ORO, "oro", cincel(0.001), None, 800)
    D.luz(E(pe + [0, 0.004, 0.006], (0.021, 0.027, 0.012)), "chest")

    # hombreras: tres láminas como escamas, con filo de oro
    for s, g in (("R", -1), ("L", 1)):
        c0 = J["ua" + s] + [g * -0.012, 0.012, 0]
        for i in range(3):
            r = 0.128 - 0.004 * i
            ex = unit(np.array([g * 0.88, 0.48 - 0.52 * i, 0]))
            up = unit(np.cross([0, 0, 1], ex))

            def con(u, v, r=r, ex=ex, up=up, i=i):
                a = (u - 0.5) * 2.5
                b_ = 0.62 - 1.02 * v + 0.16 * np.abs(u - 0.5) ** 2 * 4 * v
                rr = r * (1 + 0.10 * v)
                d = np.cos(b_)[..., None] * (np.cos(a)[..., None] * ex + np.sin(a)[..., None] * np.array([0, 0, 1.0])) + np.sin(b_)[..., None] * up * g * (1 if g > 0 else 1)
                q = c0 + d * rr[..., None] if hasattr(rr, "shape") else c0 + d * rr
                return q[..., 0], q[..., 1], q[..., 2]

            lm = lamina(con, 30, 12, 0.010)
            filo = lambda P, c0=c0, up=up, g=g, r=r: sm(-0.030, -0.046, ((P - c0) @ (up * g)))
            D.pon([(lm, "sh" + s if i == 0 else "ua" + s)], lambda P, N, filo=filo: dorado(np.array([0.010, 0.060, 0.058]) * (0.7 + 0.7 * ruido(P, 20, 2, 3)[:, None]), filo(P)), "esmalte", quitina(filo, 0.0022, 140), 0.0050, 900)
    # brazales, muñequeras y tobilleras
    def funda(a, b, t0, t1, r0, r1, bo, col=TURQ):
        e = unit(b - a)
        u = unit(np.cross(e, (0, 0, 1)))
        w = np.cross(u, e)
        pf = [(r0, 0.0), (r0 + 0.006, 0.012), (r0 + 0.001, 0.028), ((r0 + r1) / 2, 0.5), (r1 + 0.001, 0.972), (r1 + 0.006, 0.988), (r1, 1.0)]
        l = np.linalg.norm(b - a) * (t1 - t0)
        p = torno([(r - 0.006, h * l) for r, h in pf[::-1]][::-1] + [(r, h * l) for r, h in pf][::-1] + [(pf[0][0] - 0.006, 0)], 34)
        p.marco(a + (b - a) * t0, u, e, w)
        D.pon([(p, bo)], lambda P, N, a=a, e=e, l=l, t0=t0, L_=np.linalg.norm(b - a): np.where((np.abs((((P - a) @ e - t0 * L_) / l) * 5 % 1 - 0.5) < 0.30)[:, None], np.array(ORO), np.array(col) * 1.3), "oro", cincel(0.0012), None, 900)

    def grueso(a, b, t, s):
        e = unit(b - a)
        q = X - (a + (b - a) * t)
        l = q @ e
        r = np.linalg.norm(q - l[:, None] * e, axis=1)
        m = (np.abs(l) < 0.012) & (r < 0.12) & (X[:, 0] * s > 0)
        return r[m].max() if m.any() else 0.05

    for s, g in (("R", -1), ("L", 1)):
        u, l, h, k, f = J["ua" + s], J["la" + s], J["ha" + s], J["ll" + s], J["ft" + s]
        funda(l, h, 0.36, 0.93, grueso(l, h, 0.40, g) + 0.007, grueso(l, h, 0.90, g) + 0.009, "fw" + s)
        funda(u, l, 0.56, 0.72, grueso(u, l, 0.6, g) + 0.007, grueso(u, l, 0.7, g) + 0.007, "ua" + s, LAPIS)
        funda(k, f, 0.62, 0.92, grueso(k, f, 0.64, g) + 0.010, grueso(k, f, 0.90, g) + 0.012, "ll" + s)

    # falda real: lino plisado hasta la rodilla, cinto y delantal que cuelgan sueltos
    base_ = X[C.W[:, [HUESOS.index(b) for b in ("hips", "spine", "ulR", "ulL")]].sum(1) > 0.7]
    def fald(u, v):
        a = u * TAU
        y = 1.085 - 0.022 * np.cos(a) - (0.455 - 0.085 * np.cos(a)) * v
        P = np.zeros(a.shape + (3,))
        for i in range(a.shape[0]):
            ult = 0
            for j in range(a.shape[1]):
                q = alrededor(base_, y[i, j], a[i, j], 0.016 + 0.030 * v[i, j], (0, 0.0), 0.028, 0.34)
                r = max(np.hypot(q[0], q[2]), ult * 0.995)
                ult = r
                P[i, j] = [np.sin(a[i, j]) * r, y[i, j], np.cos(a[i, j]) * r]
        P = np.concatenate([P[-7:-1], P, P[1:7]])
        for _ in range(8):
            P[1:-1] = P[1:-1] * 0.5 + (P[:-2] + P[2:]) * 0.25
        P = P[6:-6]
        r = np.hypot(P[..., 0], P[..., 2])
        k = 1 + (0.0085 * v * np.sin(a * 34)) / np.maximum(r, 0.05)
        return P[..., 0] * k, P[..., 1], P[..., 2] * k

    fp = lamina(fald, 141, 14, 0.007)
    lino = lambda P, N: np.array((0.60, 0.52, 0.37)) * (0.72 + 0.40 * ruido(P, 14, 3, 1)[:, None])
    borde = lambda P: sm(0.055, 0.045, P[:, 1] - (0.652 + 0.063 * np.cos(np.arctan2(P[:, 0], P[:, 2]))))
    D.pon([(fp, "hips")], lambda P, N: np.where((borde(P) > 0.5)[:, None], np.where(((P[:, 1] * 60) % 1 < 0.45)[:, None], np.array(LAPIS) * 2.2, np.array(ORO)), lino(P, N)), "lino", None, None, 5200)
    D.partes[-1]["pesos"] = "faldon"
    cinto = []
    for y, r in ((1.108, 0.0085), (1.088, 0.0165), (1.066, 0.0085)):
        q = np.array([alrededor(base_, y, a, 0.017, (0, 0), 0.03, 0.34) for a in np.linspace(0, TAU, 61)])
        for _ in range(3):
            q[1:-1] = q[1:-1] * 0.5 + (q[:-2] + q[2:]) * 0.25
            q[0] = q[-1] = (q[1] + q[-2]) / 2
        cinto.append((tubo(q, r, 8), "hips"))
    fr = alrededor(base_, 1.088, 0, 0.030, (0, 0), 0.03, 0.34)
    cinto.append((disco(0.052, 0.020, 34).girar((1, 0, 0), np.pi / 2).mover(*fr), "hips"))
    D.pon(cinto, ORO, "oro", cincel(0.0014), None, 2000)
    D.luz(E(fr + [0, 0, 0.018], (0.026, 0.026, 0.010)), "hips")
    # delantal: placas esmaltadas sobre oro
    zd = lambda v: 0.176 + 0.030 * v
    dl = lamina(lambda u, v: ((u - 0.5) * (0.105 + 0.050 * v), 1.065 - 0.545 * v - 0.035 * (1 - np.abs(u - 0.5) * 2) * v**6, zd(v) - 0.030 * np.abs(u - 0.5) ** 2 * 4), 15, 40, 0.010)

    def pdel(P, N):
        t = (1.065 - P[:, 1]) / 0.545
        w = np.abs(P[:, 0]) / (0.0525 + 0.025 * t)
        zig = (t * 11 + np.abs(P[:, 0]) * 16) % 1
        c = np.where((zig < 0.33)[:, None], np.array(LAPIS) * 1.5, np.where((zig < 0.66)[:, None], np.array(TURQ) * 1.2, np.array((0.36, 0.05, 0.025))))
        return dorado(c, np.maximum(sm(0.78, 0.84, w), np.maximum(sm(0.06, 0.03, np.minimum(zig, 1 - zig)), sm(0.95, 0.97, t))))

    D.pon([(dl, "del0")], pdel, "esmalte", cincel(0.0016), 0.0050, 900)
    D.partes[-1]["pesos"] = "delantal"
    for s, g in (("R", -1), ("L", 1)):
        bn = lamina(lambda u, v, g=g: (g * (0.150 + 0.045 * v) + (u - 0.5) * 0.030, 1.07 - 0.50 * v, 0.105 + 0.055 * v + (u - 0.5) * -g * 0.060 + 0.006 * np.sin(u * 9)), 9, 26, 0.0055)
        D.pon([(bn, "fa" + s)], lambda P, N: np.where((P[:, 1] < 0.615)[:, None], np.array(ORO), np.array((0.012, 0.085, 0.080)) * (0.7 + 0.6 * ruido(P, 16, 2, 3)[:, None])), "lino", None, None, 620)

    # nemes: cofia de oro y lapislázuli que cae sobre los hombros
    raya = lambda s_: np.where((s_ % 1 < 0.52)[:, None], np.array(ORO) * 0.95, np.array(LAPIS) * 1.35)

    def cofia(u, v):
        a = (u - 0.5) * 4.15 + np.pi  # de sien a sien por detrás
        ab = sm(0, 1, v)
        r = 0.118 + 0.022 * np.sin(np.pi * np.clip(v * 1.25, 0, 1)) + 0.080 * ab**1.6 * np.abs(np.sin(a)) ** 1.5 + 0.016 * ab
        y = ky + 0.074 * np.sqrt(np.clip(1 - (1 - np.clip(v * 3.2, 0, 1)) ** 2, 0, 1)) * 0 + (ky + 0.078 - 0.345 * v - ky)
        tapa = np.clip(v / 0.20, 0, 1)
        rr = r * np.sin(tapa * np.pi / 2) ** 0.8
        yy = np.where(v < 0.20, ky + 0.088 - 0.030 * (1 - np.cos(tapa * np.pi / 2)), ky + 0.058 - 0.385 * (v - 0.20) / 0.8)
        return np.sin(a) * rr, yy, 0.020 + np.cos(a) * rr * 0.92 - 0.012 * ab - 0.062 * sm(0.15, 0.7, v) * np.clip(-np.cos(a), 0, 1) ** 1.5

    cf = lamina(cofia, 90, 110, 0.009)
    D.pon([(cf, "head")], lambda P, N: raya((P[:, 1] * 27 + 0.35 * np.abs(np.arctan2(P[:, 0], -P[:, 2])) * 2.2)), "nemes", cincel(0.0016, lambda P: 0 * P[:, 0]) if False else None, None, 2600)
    D.partes[-1]["pesos"] = "cofia"
    for s, g in (("R", -1), ("L", 1)):
        def tira(u, v, g=g):
            y = ky - 0.02 - 0.365 * v
            x = g * (0.132 + 0.018 * np.sin(v * 2.6) - 0.030 * v) + (u - 0.5) * (0.052 + 0.018 * v)
            z = 0.052 + 0.115 * sm(0.18, 0.62, v) + 0.012 * v - np.abs(u - 0.5) * 0.020
            return x, y, z

        t_ = lamina(tira, 13, 120, 0.011)
        D.pon([(t_, "nem" + s)], lambda P, N: np.where((P[:, 1] < ky - 0.357)[:, None], np.array(ORO), raya(P[:, 1] * 34)), "nemes", None, None, 800)
        D.partes[-1]["pesos"] = "tira" + s
    fre = [(T([(np.sin(a) * 0.122, ky + 0.066 - 0.010 * np.cos(a), 0.052 + np.cos(a) * 0.112) for a in np.linspace(-1.75, 1.75, 20)], [0.0115] * 20, 10, 40), "head")]
    # corona: disco, plumas altas y cuernos de carnero
    cz = 0.035
    cb = ky + 0.082
    fre.append((torno([(0.001, 0), (0.070, 0), (0.078, 0.014), (0.060, 0.034), (0.052, 0.052), (0.001, 0.052)], 30).mover(0, cb - 0.006, cz), "head"))
    for g in (-1, 1):
        n_ = 34
        t = np.linspace(0, 1, n_)
        cu = np.stack([g * (0.03 + 0.255 * t), cb + 0.050 + 0.024 * np.sin(t * TAU * 1.05), cz + 0.020 * np.sin(t * TAU)], -1)
        fre.append((tubo(cu, np.interp(t, [0, 0.4, 1], [0.0165, 0.0145, 0.0025]) * (1 + 0.10 * np.sin(t * 90)), 10), "head"))
    fre.append((anillo_en((0, cb + 0.128, cz + 0.004), 0.074, 0.0085, (0, 0, 1), 40), "head"))
    # cobra de la frente
    co = np.array([0, ky + 0.064, 0.158])
    fre.append((T([co + [0, -0.006, -0.02], co + [0, 0.022, 0.012], co + [0, 0.050, 0.004], co + [0, 0.072, 0.012], co + [0, 0.076, 0.034]], [0.008, 0.0165, 0.0175, 0.0105, 0.0045], 10, 26), "head"))
    D.pon(fre, ORO, "oro", cincel(0.0012), None, 3000)
    for g in (-1, 1):
        def plu(u, v, g=g):
            w = 0.092 * np.sin(np.pi * np.clip(v * 0.86 + 0.14, 0, 1)) ** 0.62
            return g * (0.047 + 0.012 * v) + (u - 0.5) * w, cb + 0.040 + 0.360 * v, cz - 0.020 - 0.035 * v**2 - 0.012 * np.abs(u - 0.5)

        D.pon([(lamina(plu, 25, 90, 0.0075), "head")], lambda P, N, g=g: dorado(np.where(((P[:, 1] * 44 + np.abs(P[:, 0] - g * 0.053) * 30) % 1 < 0.5)[:, None], np.array(TURQ) * 1.5, np.array(LAPIS) * 2.2), sm(0.0055, 0.0035, np.abs(P[:, 0] - g * (0.047 + 0.012 * (P[:, 1] - cb) / 0.36)))), "esmalte", cincel(0.0012), 0.0046, 900)
    D.luz(E((0, cb + 0.128, cz + 0.004), (0.068, 0.068, 0.016)), "head")
    for g in (-1, 1):
        D.luz(E((g * 0.0885, ky + 0.0530, 0.122), (0.0135, 0.0150, 0.0225)), "head")

    # ─── jopesh de asta larga: se empuña con la derecha; el filo mira hacia los nudillos
    m1, h = J["m1R"], J["haR"]
    d = unit(m1 - h)
    pal = unit(np.cross(d, (0, 0, 1)))  # hacia la palma
    pal = pal if pal[0] > 0 else -pal
    o = h + d * 0.092 + pal * 0.034 + [0, 0, 0.012]
    H("arma", o, "haR")
    ej = np.array([0, 0, 1.0])
    A = lambda z, f=0.0, w=0.0: o + ej * z + d * f + pal * w
    D.pon([(T([A(-0.62), A(0.55)], [0.0165, 0.0165], 14, 30), "arma")], (0.050, 0.022, 0.012), "madera", None, None, 260)
    me = []
    for z0, z1, r in ((-0.665, -0.56, 0.0215), (-0.30, -0.27, 0.0205), (0.16, 0.19, 0.0205), (0.42, 0.60, 0.0225)):
        me.append((T([A(z0), A(z1)], [r, r], 16, 10), "arma"))
        for zz in (z0, z1):
            me.append((anillo_en(A(zz), r + 0.002, 0.0050, ej, 26), "arma"))
    me.append((T([A(-0.66), A(-0.70), A(-0.775)], [0.020, 0.024, 0.002], 14, 14), "arma"))
    D.pon(me, ORO, "oro", cincel(0.0012), None, 1500)
    # hoja: lomo recto que se abre en media luna
    ce = curva([(0.0, 0.58), (0.012, 0.73), (0.060, 0.87), (0.175, 0.965), (0.300, 0.935), (0.385, 0.815)], 44)
    tg = unit(np.gradient(ce, axis=0))
    nr = np.stack([tg[:, 1], -tg[:, 0]], -1)  # hacia fuera de la curva
    tt = np.linspace(0, 1, 44)
    an2 = np.interp(tt, [0, 0.18, 0.45, 0.8, 1], [0.034, 0.062, 0.122, 0.104, 0.005])
    Vh, Fh = [], []
    for i in range(44):
        g2 = 0.0095 * np.interp(tt[i], [0, 0.7, 1], [1.0, 0.8, 0.2])
        c2 = ce[i]
        for f_, w_ in ((-0.35, 0), (-0.22, g2), (0.30, g2 * 0.75), (0.65, 0.0), (0.30, -g2 * 0.75), (-0.22, -g2)):
            q = c2 - nr[i] * an2[i] * -f_ * -1
            Vh.append(A(q[1], q[0], w_))
    for i in range(43):
        for k in range(6):
            Fh.append((i * 6 + k, i * 6 + (k + 1) % 6, (i + 1) * 6 + (k + 1) % 6, (i + 1) * 6 + k))
    Fh += [tuple(range(5, -1, -1)), tuple(43 * 6 + k for k in range(6))]
    D.pon([(Pieza(Vh, Fh), "arma")], lambda P, N: np.array((0.60, 0.40, 0.17)) * (0.75 + 0.4 * ruido(P, 22, 3, 2)[:, None]), "bronce", None, "sub", 900)
    ner = [A(c[1], c[0], 0) for c in ce[4:38]]
    for w in (-1, 1):
        D.luz(tubo([q + pal * w * 0.0098 for q in ner], np.interp(np.linspace(0, 1, 34), [0, 0.5, 1], [0.0035, 0.0060, 0.0015]), 6), "arma")
    for part in D.partes[1:]:
        part["meta"] = max(60, round(part["meta"] * 0.56))
    # cabeza de más: a la distancia de la cámara tiene que mandar
    c0 = np.array([0, ky - 0.05, 0.0])
    for q in {id(q): q for part in D.partes for q, b in part["prims"] if b in ("head", "jaw")}.values():
        q.V = c0 + (q.V - c0) * 1.17
    for q, b in D.luces:
        if b == "head":
            q.V = c0 + (q.V - c0) * 1.17
    D.huesos["jaw"]["p"] = [round(float(v), 4) for v in c0 + (np.array(D.huesos["jaw"]["p"]) - c0) * 1.17]
    return D


# ───────────────────────────────────────── Serket: la que cierra las gargantas


def serket():
    from atuendo import HUESOS, Cuerpo

    D = Dios("serket", "Serket, la que Cierra las Gargantas")
    H = D.hueso
    H("cuerpo", (0, 0.95, 0))
    # cola: seis nudos y aguijón, arqueada sobre la espalda
    c = [(0, 1.02, -1.15), (0, 1.22, -1.62), (0, 1.66, -1.98), (0, 2.22, -2.06), (0, 2.74, -1.80), (0, 3.02, -1.30), (0, 2.98, -0.80), (0, 2.62, -0.38)]
    for i in range(7):
        H(f"cola{i}", c[i], f"cola{i - 1}" if i else "cuerpo")
    # busto humano
    C = Cuerpo("mago")
    k = 1.32
    y0 = C.J["spine"][1] - 0.02
    aj = lambda P: (np.asarray(P) - [0, y0, 0]) * k + [0, 1.30, 0.74]
    J = {b: aj(q) for b, q in C.J.items()}
    H("torso", J["spine"], "cuerpo")
    H("pecho", J["chest"], "torso")
    H("head", J["neck"], "pecho")
    for s in "RL":
        H("ua" + s, J["ua" + s], "pecho")
        H("la" + s, J["la" + s], "ua" + s)
        H("ha" + s, J["ha" + s], "la" + s)
    mapa = {"hips": "cuerpo", "spine": "torso", "chest": "pecho", "neck": "head", "head": "head"}
    for b in HUESOS:
        if b not in mapa:
            q = b[-1]
            mapa[b] = "pecho" if b[:2] == "sh" else "ua" + q if b[:2] == "ua" else "la" + q if b[:2] in ("la", "fw") else "cuerpo" if b[:2] in ("ul", "ll", "ft") else "ha" + q
    X = aj(C.X)
    dentro = C.X[:, 1] > y0 - 0.10
    F = np.array([f for f in C.F if dentro[f].all()])
    lista = list(D.huesos)
    WW = {}
    for j, b in enumerate(HUESOS):
        WW.setdefault(mapa[b], np.zeros(len(X)))
        WW[mapa[b]] = WW[mapa[b]] + C.W[:, j]
    piel = Pieza(X, [tuple(f) for f in F])
    ojo = aj(C.ojos[:, :3])
    # corselete y brazos de quitina que se funden con la piel
    def cpiel(P, N):
        r = ruido(P, 5, 3, 4)[:, None]
        c = np.array([0.30, 0.165, 0.085]) * (0.85 + 0.3 * r)
        t = np.zeros(len(P))
        cr = J["chest"][1] + 0.12 * k
        t = np.maximum(t, sm(cr + 0.03, cr - 0.03, P[:, 1] + 0.05 * np.cos(P[:, 0] * 14) + 0.03 * r[:, 0]) * (np.abs(P[:, 0]) < 0.30))
        for s in "RL":
            q = J["la" + s]
            e = J["ha" + s] - q
            u = (P - q) @ e / (e @ e)
            d = np.linalg.norm(P - (q + np.clip(u, 0, 3)[:, None] * e), axis=1)
            t = np.maximum(t, sm(-0.25, 0.05, u) * (d < 0.26))
        t = t[:, None]
        return c * (1 - t) + np.array([0.030, 0.012, 0.045]) * t * (0.7 + 0.8 * r)

    def tpiel(P, N):
        c = cpiel(P, N)
        t = sm(0.12, 0.05, c[:, 0])
        b, a = an.celdas(P, 13, 3)
        h = t * (0.010 * sm(0, 0.02, b) * (0.7 + 0.6 * a)) + (ruido(P, 60, 2, 3) - 0.5) * 0.0008
        return h, t * sm(0.006, 0.0, b) * sm(0.5, 0.62, ruido(P, 3, 2, 5)), 1 - 0.55 * t * sm(0.008, 0, b)

    D.pon([(piel, "pecho")], cpiel, "piel", tpiel, None, 8200)
    D.partes[-1]["W"] = WW
    # peluca trenzada con remates de oro
    cab = J["head"]
    ce = ojo.mean(0)
    pel = [(E(ce + [0, 0.085, -0.125], (0.142, 0.135, 0.165)), "head")]
    orop = []
    for i in range(26):
        a = np.interp(i, [0, 25], [0.95, TAU - 0.95])
        d = np.array([np.sin(a), 0, np.cos(a)])
        q = ce + [0, 0.10, -0.115] + d * [0.128, 0, 0.140]
        fin = q + d * [0.075, 0, 0.055] + [0, -0.42 - 0.05 * np.cos(a), -0.01]
        pel.append((T([q - d * 0.03 + [0, 0.05, 0], q + [0, -0.10, 0] + d * 0.018, fin], [0.030, 0.029, 0.022], 9, 12), "head"))
        orop.append((T([fin + [0, 0.025, 0], fin - [0, 0.022, 0]], [0.025, 0.025], 9, 4), "head"))
    trenza = lambda P, N: ((np.abs((P[:, 1] * 26 + np.arctan2(P[:, 0], P[:, 2] - ce[2] + 0.1) * 8) % 1 - 0.5) - 0.25) * 0.016, np.zeros(len(P)), 0.55 + 1.6 * np.abs((P[:, 1] * 26 + np.arctan2(P[:, 0], P[:, 2] - ce[2] + 0.1) * 8) % 1 - 0.5))
    D.pon(pel, (0.018, 0.013, 0.022), "pelo", trenza, 0.0085, 4200)
    D.pon(orop, ORO, "oro", None, None, 1000)
    D.pon([(tubo([ce + [np.sin(t) * 0.150, 0.075, -0.115 + np.cos(t) * 0.170] for t in np.linspace(0, TAU, 40)], 0.016, 8), "head")], ORO, "oro", cincel(), None, 420)
    # el escorpión de la frente
    m = ce + [0, 0.215, -0.02]
    esc = [(E(m, (0.040, 0.026, 0.066)), "head"), (T([m + [0, 0, -0.05], m + [0, 0.04, -0.12], m + [0, 0.13, -0.13], m + [0, 0.17, -0.06], m + [0, 0.13, -0.01]], [0.018, 0.016, 0.015, 0.014, 0.004], 9, 18), "head")]
    for g in (-1, 1):
        esc.append((T([m + [g * 0.03, 0, 0.04], m + [g * 0.09, 0.01, 0.09], m + [g * 0.05, 0.0, 0.15]], [0.011, 0.016, 0.004], 8, 12), "head"))
        esc += [(T([m + [g * 0.03, 0, z], m + [g * 0.09, 0.025, z], m + [g * 0.12, -0.03, z - 0.02]], [0.008, 0.007, 0.003], 7, 8), "head") for z in (0.03, 0, -0.03)]
    D.pon(esc, ORO, "oro", cincel(0.002), 0.0055, 1500)
    for q in ojo:
        D.luz(E(q + [0, 0, 0.0055], (0.0205, 0.012, 0.0175)), "head")
    # collar ancho y brazales
    cu = J["neck"]
    for j, cc in enumerate((ORO, TURQ, ORO, LAPIS, ORO)):
        r = 0.105 + 0.036 * j
        an_ = [(tubo([cu + [np.sin(t) * r * 1.18, -0.008 - 0.030 * j - 0.028 * j * (0.5 + 0.5 * np.cos(t)) * 0.9, np.cos(t) * r * (0.92 if np.cos(t) > 0 else 0.80) + 0.012 * j] for t in np.linspace(0, TAU, 44)], 0.021, 8), "pecho")]
        D.pon(an_, cc, "oro" if cc == ORO else "esmalte", cincel(0.002), None, 520)
    aros = []
    for s in "RL":
        u, l, h = J["ua" + s], J["la" + s], J["ha" + s]
        for q, e, r, b in ((u + (l - u) * 0.62, l - u, 0.071, "ua" + s), (l + (h - l) * 0.84, h - l, 0.054, "la" + s), (l + (h - l) * 0.70, h - l, 0.060, "la" + s)):
            aros.append((anillo_en(q, r, 0.015, e), b))
    D.pon(aros, ORO, "oro", cincel(0.002), None, 900)
    # caparazón: prosoma y siete placas
    vino = lambda P, N: (np.array([0.040, 0.010, 0.060]) * (0.6 + 1.1 * ruido(P, 4, 3, 2)[:, None]) + np.array([0.085, 0.006, 0.030]) * sm(0.45, 0.9, np.abs(P[:, 0]))[:, None])
    cr = [(E((0, 0.98, 0.46), (0.52, 0.34, 0.52)), "cuerpo"), (T([(0, 1.02, 0.52), (0, 1.22, 0.70), (0, 1.36, 0.74)], [0.34, 0.24, 0.185]), "torso")]
    D.pon(cr + [(E((0, 0.86, -0.35), (0.48, 0.26, 0.95)), "cuerpo")], vino, "esmalte", quitina(None), 0.012, 2800, 0.09, 2)
    for i in range(7):
        z = 0.24 - 0.215 * i
        w = 0.60 - 0.030 * abs(i - 2) - 0.02 * i
        pl = lamina(lambda u, v, z=z, w=w: (np.sin((u - 0.5) * 3.0) * w * (1 + 0.05 * v), 0.90 + np.cos((u - 0.5) * 3.0) * (0.36 - 0.012 * i) + 0.045 * v, z + 0.05 - 0.30 * v), 40, 10, 0.045)
        filo = lambda P, z=z: sm(0.035, 0.0, np.abs(P[:, 2] - (z - 0.215)))
        D.pon([(pl, "cuerpo")] + [(cono((g * w * 0.92, 0.98, z - 0.14), (g * (w + 0.15), 1.00, z - 0.30), 0.055, 0.008), "cuerpo") for g in (-1, 1)], lambda P, N, filo=filo: dorado(vino(P, N), filo(P)), "esmalte", quitina(filo, -0.006), 0.012, 950)
    D.luz(E((0, 0.98, -0.45), (0.34, 0.26, 0.80)), "cuerpo")
    # cola
    for i in range(6):
        a, b = np.array(c[i]), np.array(c[i + 1])
        r = 0.205 - 0.012 * i + (0.03 if i == 5 else 0)
        up = unit(np.cross(unit(b - a), (1, 0, 0)))
        L = [(T([a, (a + b) / 2, b], [r * 0.72, r * 1.08, r * 0.70]), f"cola{i}")]
        for g in (-1, 1):
            for e in (0.35, 0.72):
                q = a + (b - a) * e
                L.append((cono(q + [g * r * 0.6, 0, 0] + up * r * 0.6 * -1, q + [g * r * 1.05, 0, 0] - up * r * 1.35, 0.045, 0.006), f"cola{i}"))
        D.pon(L, vino, "esmalte", quitina(lambda P, a=a, b=b: sm(0.08, 0.02, np.abs(((P - a) @ (b - a) / ((b - a) @ (b - a)) * 3) % 1 - 0.5)), 0.006), 0.0115, 1000)
        D.pon([(anillo_en(b, r * 0.80, 0.030, b - a), f"cola{min(i + 1, 6)}")], ORO, "oro", cincel(), None, 260)
    a, b = np.array(c[6]), np.array(c[7])
    D.pon([(E(a + (b - a) * 0.38, (0.20, 0.235, 0.22)), "cola6")], vino, "esmalte", quitina(None), 0.0115, 900)
    D.pon([(T([a + (b - a) * 0.62, b + [0, 0.02, 0.05], b + [0, -0.26, 0.02], b + [0, -0.50, -0.12]], [0.115, 0.080, 0.045, 0.004], 12, 26), "cola6")], lambda P, N: np.array(ORO) * (0.5 + 0.9 * sm(2.2, 2.6, P[:, 1])[:, None]), "bronce", cincel(), 0.009, 700)
    D.luz(E(a + (b - a) * 0.38 + [0, -0.12, 0.13], (0.10, 0.11, 0.10)), "cola6")
    # pinzas y patas
    for s, g in (("R", -1), ("L", 1)):
        p = [np.array(q) for q in ((g * 0.40, 0.98, 0.78), (g * 0.98, 1.10, 0.96), (g * 1.10, 1.02, 1.52), (g * 0.92, 0.98, 1.98))]
        H(f"q{s}0", p[0], "cuerpo")
        H(f"q{s}1", p[1], f"q{s}0")
        H(f"q{s}2", p[2], f"q{s}1")
        H(f"q{s}3", p[3] + [-g * 0.10, 0, -0.10], f"q{s}2")
        fin = p[3] + [g * -0.06, -0.02, 0.70]
        L = [(T([p[0], (p[0] + p[1]) / 2 + [0, 0.05, 0], p[1]], [0.13, 0.15, 0.11]), f"q{s}0"), (T([p[1], (p[1] + p[2]) / 2 + [g * 0.04, 0, 0], p[2]], [0.12, 0.17, 0.11]), f"q{s}1"), (E((p[2] + p[3]) / 2 + [0, 0, 0.04], (0.22, 0.16, 0.34)), f"q{s}2")]
        L.append((T([p[3] + [g * 0.09, 0, -0.06], p[3] + [g * 0.20, 0, 0.26], p[3] + [g * 0.10, 0, 0.56], fin], [0.13, 0.10, 0.065, 0.010], 12, 24), f"q{s}2"))
        for e in range(5):
            q = p[3] + [g * (0.10 - 0.012 * e), 0, 0.10 + 0.10 * e]
            L.append((cono(q, q + [-g * 0.075, 0, 0.02], 0.032, 0.005, 8), f"q{s}2"))
        fg = lambda P, N: dorado(vino(P, N), sm(2.36, 2.38, P[:, 2]))
        D.pon(L, fg, "esmalte", quitina(None), 0.0115, 3000, 0.05)
        M = [(T([p[3] + [-g * 0.10, 0, -0.12], p[3] + [-g * 0.22, 0, 0.20], p[3] + [-g * 0.18, 0, 0.46], fin + [-g * 0.03, 0, -0.03]], [0.10, 0.075, 0.05, 0.008], 12, 24), f"q{s}3")]
        for e in range(4):
            q = p[3] + [-g * (0.17 - 0.004 * e), 0, 0.08 + 0.10 * e]
            M.append((cono(q, q + [g * 0.075, 0, 0.02], 0.028, 0.005, 8), f"q{s}3"))
        D.pon(M, fg, "esmalte", quitina(None), 0.0105, 1000)
        for i in range(4):
            z = 0.42 - 0.30 * i
            ab = 0.55 - 0.42 * i
            a_ = np.array([g * 0.46, 0.92, z])
            b_ = a_ + [g * 0.52, 0.46, ab * 0.55]
            c_ = b_ + [g * 0.40, -0.52, ab * 0.45]
            d_ = c_ + [g * 0.20, -0.84, ab * 0.25]
            H(f"f{s}{i}", a_, "cuerpo")
            H(f"t{s}{i}", b_, f"f{s}{i}")
            H(f"p{s}{i}", c_, f"t{s}{i}")
            L = [(T([a_, (a_ + b_) / 2 + [0, 0.03, 0], b_], [0.085, 0.095, 0.062]), f"f{s}{i}"), (T([b_, (b_ + c_) / 2 + [g * 0.02, 0.02, 0], c_], [0.066, 0.070, 0.046]), f"t{s}{i}"), (T([c_, (c_ + d_) / 2 + [g * 0.05, 0, 0], d_], [0.050, 0.036, 0.007]), f"p{s}{i}")]
            for e in (0.35, 0.65):
                q = b_ + (c_ - b_) * e
                L.append((cono(q, q + [g * 0.05, 0.11, 0], 0.026, 0.004, 8), f"t{s}{i}"))
            D.pon(L, lambda P, N, c_=c_, b_=b_: dorado(vino(P, N), np.maximum(sm(0.068, 0.064, np.linalg.norm(P - c_, axis=1)), sm(0.080, 0.076, np.linalg.norm(P - b_, axis=1)))), "esmalte", quitina(None), 0.009, 720, 0.035)
    _ = lista
    return D


# ───────────────────────────────────────── Apofis: la serpiente que se come la hora


NS = 40
LS = 0.40


def apofis():
    """Cobra gigante: capucha, cabeza de víbora, escamas montadas una a una y las armas que otros le dejaron clavadas"""
    D = Dios("apofis", "Apofis, la Hora sin Sol")
    H = D.hueso
    H("head", (0, 0, 0))
    H("jaw", (0, -0.10, 0.02), "head")
    H("lengua", (0, -0.10, 0.30), "jaw")
    for i in range(NS):
        H(f"s{i:02d}", (0, 0, -0.30 - i * LS), "head")
    largo = 0.30 + NS * LS
    cum = lambda s, xs, ys: np.interp(s, xs, ys)
    suave = lambda s, xs, ys: np.interp(s, FINO, np.convolve(np.pad(np.interp(FINO, xs, ys), 30, "edge"), np.hanning(61) / np.hanning(61).sum(), "valid"))
    FINO = np.linspace(0, largo, 900)
    X = [0.0, 0.35, 0.8, 1.35, 1.9, 2.5, 3.1, 5.5, 8.5, 11.5, 14.0, 15.6, largo]
    ANCHO = [0.27, 0.27, 0.50, 0.80, 0.70, 0.42, 0.36, 0.49, 0.51, 0.40, 0.21, 0.085, 0.010]
    ALTO = [0.25, 0.25, 0.23, 0.20, 0.22, 0.29, 0.32, 0.44, 0.46, 0.36, 0.19, 0.075, 0.010]
    wx = lambda s: suave(s, X, ANCHO)
    hy = lambda s: suave(s, X, ALTO)
    capu = lambda s: np.clip((wx(s) / np.maximum(hy(s), 1e-3) - 1.35) / 2.4, 0, 1)

    def rejilla(n, m):
        s = np.linspace(0.02, largo, n)
        a = np.linspace(0, TAU, m, endpoint=False)
        S, C = np.sin(a)[None], np.cos(a)[None]
        k = capu(s)[:, None]
        # en la capucha el canto se afila y el dorso queda algo hundido entre las costillas
        filo = 1 - k * 0.62 * np.abs(S) ** 1.6
        y = C * hy(s)[:, None] * np.where(C < 0, 0.86, 1.0) * filo + k * 0.10 * np.abs(S) ** 2 * hy(s)[:, None]
        V = np.stack([S * wx(s)[:, None], y, np.broadcast_to(-s[:, None], y.shape)], -1).reshape(-1, 3)
        F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m)]
        return V, F + [tuple(range(m))[::-1], tuple((n - 1) * m + j for j in range(m))]

    cu = Pieza(*rejilla(520, 72))
    arco = lambda P: -P[:, 2]
    # ángulo medido sobre la sección, no sobre el mundo: así las columnas de escamas siguen la capucha
    ang = lambda P: np.arctan2(P[:, 0] / wx(arco(P)), P[:, 1] / hy(arco(P)))
    M = 30
    paso = 0.150 * np.maximum(wx(FINO), 0.05) / 0.5 * 0.5 + 0.150 * np.maximum(hy(FINO), 0.05) / 0.5 * 0.5
    FILA = np.r_[0, np.cumsum(np.diff(FINO) / paso[1:])]

    def tejas(P):
        """escamas que se montan como tejas: altura, distancia al canto, azar de cada una y centro (ángulo, arco)"""
        u, v = ang(P) / TAU * M, np.interp(arco(P), FINO, FILA)
        h, d, al, uc_, vc_, q = (np.zeros(len(P)) for _ in range(6))
        for r in (0, -1):
            f = np.floor(v) + r
            o = 0.5 * (f % 2)
            uc = np.round(u - o) + o
            du, dv = np.abs(u - uc), v - f
            w = 0.60 * np.sqrt(np.clip(1 - ((dv - 0.45) / 1.12) ** 2, 0, 1))
            dentro = (w - du) > 0
            z = 0.22 + 0.78 * dv / 1.57
            m = dentro & (z > h)
            h = np.where(m, z, h)
            d = np.where(m, np.minimum(w - du, (1.57 - dv) * 0.8), d)
            q = np.where(m, np.exp(-((du / 0.10) ** 2)), q)
            al = np.where(m, np.modf(np.abs(np.sin(uc * 12.9898 + f * 78.233)) * 43758.5453)[0], al)
            uc_, vc_ = np.where(m, uc, uc_), np.where(m, f + 0.7, vc_)
        return h, d, al, q, uc_ / M * TAU, np.interp(vc_, FILA, FINO)

    vientre = lambda P: sm(2.20, 2.30, np.abs(ang(P)))
    placa = lambda P: (arco(P) / 0.185) % 1

    def dibujo(a, s):
        """rombos encadenados por el lomo: 1 dentro, y el filo dorado aparte"""
        t = np.abs(((s - 2.9) / 1.35) % 1 - 0.5) * 2 + np.abs(a) * 0.72
        cuerpo = sm(2.6, 3.0, s)
        den, fil = sm(1.02, 0.94, t) * cuerpo, sm(0.16, 0.10, np.abs(t - 1.08)) * cuerpo
        # el ojo doble de la capucha
        r = np.hypot(np.abs(np.sin(a)) * wx(s) - 0.30, (s - 1.30) * 0.9)
        dorso = (np.abs(a) < 1.6)
        den = np.maximum(den, sm(0.10, 0.08, r) * dorso)
        fil = np.maximum(fil, sm(0.045, 0.03, np.abs(r - 0.165)) * dorso)
        return den, fil

    def talla(P, N):
        h, d, al, q, a, s = tejas(P)
        k, z = vientre(P), placa(P)
        t = np.clip(hy(arco(P)) / 0.45, 0.12, 1)
        lom = (1 - k) * t * (0.034 * h * sm(0.0, 0.10, d) + 0.007 * q * h + 0.004 * al)
        pan = k * t * (0.030 * (1 - z) * sm(0.0, 0.07, z) + 0.004)
        cost = 0.014 * capu(arco(P)) * np.sin(arco(P) * 26) * sm(0.35, 0.8, np.abs(np.sin(ang(P))))
        den, _ = dibujo(a, s)
        g = (1 - k) * den * sm(0.07, 0.0, d) * sm(0.42, 0.60, ruido(P, 1.4, 2, 3))
        # cicatrices largas que cruzan las filas
        c = sm(0.035, 0.012, np.abs(ruido(P * [1, 1, 0.45], 1.7, 2, 21) - 0.5)) * sm(0.62, 0.70, ruido(P, 0.8, 2, 8)) * (1 - k)
        tono = (1 - k) * (0.28 + 0.72 * sm(0.0, 0.16, d)) * (0.72 + 0.5 * h) + k * (0.35 + 0.65 * sm(0, 0.12, z))
        return lom + pan + cost - 0.020 * c * t + (ruido(P, 46, 2, 3) - 0.5) * 0.003, g, tono

    def tinte(P, N):
        h, d, al, q, a, s = tejas(P)
        den, fil = (x[:, None] for x in dibujo(a, s))
        k, al = vientre(P)[:, None], al[:, None]
        lado = sm(1.1, 2.1, np.abs(a))[:, None]
        c = np.array([0.018, 0.014, 0.022]) * (0.55 + 1.1 * al) * (1 - lado) + np.array([0.075, 0.045, 0.030]) * (0.5 + 0.9 * al) * lado
        c = c * (1 - den) + np.array([0.170, 0.014, 0.010]) * (0.45 + 0.85 * al) * den
        banda = sm(0.30, 0.45, 0.5 + 0.5 * np.sin(np.floor(arco(P) / 0.185) * 0.9))[:, None]
        v = np.array([0.44, 0.31, 0.15]) * (0.25 + 0.75 * banda) * (0.75 + 0.5 * ruido(P, 5, 3, 2)[:, None])
        # quilla y puntas algo gastadas
        c = c + np.array([0.05, 0.035, 0.02]) * (q * h * 0.6)[:, None]
        c = c * (1 - k) + v * k
        return dorado(c, (fil * (al > 0.16) * (1 - k))[:, 0])

    D.pon([(cu, "head")], tinte, "esmalte", talla, "sub", 12000)
    D.partes[-1]["cadena"] = np.array([D.huesos[f"s{i:02d}"]["p"][2] for i in range(NS)])
    V, F = rejilla(236, 28)
    a = ang(V)
    t = np.clip(hy(arco(V)) / 0.45, 0.12, 1)
    V = V + unit(V * [1, 1, 0] + [0, 1e-6, 0]) * (0.017 * t)[:, None]
    D.partes[-1]["ligera"] = tri(Pieza(V, F))

    # ── cabeza
    R = lambda pts, r, b="head", n=18: (T(pts, r, n), b)
    C = [
        (E((0, 0.05, 0.02), (0.40, 0.235, 0.42)), "head"),
        (E((0, 0.02, -0.26), (0.30, 0.24, 0.36)), "head"),
        R([(0, 0.075, 0.16), (0, 0.065, 0.50), (0, 0.030, 0.80), (0, 0.000, 1.02)], [0.33, 0.255, 0.185, 0.125], n=26),
        (E((0, 0.005, 0.98), (0.165, 0.115, 0.13)), "head"),
    ]
    C[2][0].V[:, 1] = (C[2][0].V[:, 1] - 0.05) * 0.78 + 0.05
    for g in (-1, 1):
        C += [
            (E((g * 0.30, -0.015, -0.04), (0.205, 0.175, 0.34)), "head"),  # glándulas del veneno: el ancho de víbora
            R([(g * 0.115, 0.185, 0.76), (g * 0.215, 0.255, 0.54), (g * 0.315, 0.262, 0.30), (g * 0.355, 0.185, 0.06)], [0.035, 0.062, 0.070, 0.035]),  # ceja que tapa el ojo
            R([(g * 0.300, 0.055, 0.60), (g * 0.345, 0.045, 0.40), (g * 0.375, 0.040, 0.16)], [0.035, 0.050, 0.045]),  # pómulo
            R([(g * 0.145, -0.055, 0.98), (g * 0.245, -0.070, 0.62), (g * 0.330, -0.075, 0.26), (g * 0.375, -0.060, -0.06)], [0.034, 0.045, 0.052, 0.045]),  # labio
            (E((g * 0.085, 0.080, 1.015), (0.036, 0.030, 0.045)), "head"),  # nariz
        ]
    franja = lambda P: sm(0.045, 0.030, np.abs(P[:, 1] - 0.115 - 0.05 * (P[:, 2] - 0.3))) * sm(0.24, 0.27, np.abs(P[:, 0])) * (P[:, 2] < 0.36)
    corona = lambda P, N: sm(0.45, 0.8, N[:, 1]) * sm(-0.35, -0.1, P[:, 2])

    def tcab(P, N):
        b, al = an.celdas(P + 0.008 * (np.stack([ruido(P, 12, 2, s) for s in (1, 2, 3)], 1) - 0.5), 17, 3)
        c = np.array([0.018, 0.013, 0.022]) * (0.6 + 1.0 * al[:, None])
        labio = (sm(-0.02, -0.05, P[:, 1]) * (N[:, 1] < 0.4))[:, None]
        c = c * (1 - labio) + np.array([0.30, 0.20, 0.095]) * (0.6 + 0.6 * al[:, None]) * labio
        # flecha carmesí sobre el cráneo
        fl = (sm(0.040, 0.025, np.abs(np.abs(P[:, 0]) - 0.06 - 0.17 * np.clip(0.75 - P[:, 2], 0, 1))) * (N[:, 1] > 0.3))[:, None]
        c = c * (1 - fl) + np.array([0.170, 0.014, 0.010]) * fl
        return dorado(c, franja(P))

    def thc(P, N):
        k = corona(P, N)
        e, r, c = escamas(17, 0.010, None, 0.0)(P, N)
        b, a2 = an.celdas(P + 0.02 * (np.stack([ruido(P, 5, 2, s) for s in (4, 5, 6)], 1) - 0.5), 5.2, 11)
        g = sm(0.0, 0.020, b)
        poro = sm(0.030, 0.018, np.linalg.norm((np.abs(P) - [0.095, 0.085, 1.075]) * [1, 1, 0.8], axis=1)) + sm(0.040, 0.025, np.linalg.norm((np.abs(P) - [0.265, 0.075, 0.70]) * [1, 1, 0.8], axis=1))
        h = (1 - k) * e + k * (0.016 * g + 0.006 * a2) - 0.035 * np.clip(poro, 0, 1)
        return h + (ruido(P, 40, 2, 3) - 0.5) * 0.003, np.zeros(len(P)), ((1 - k) * c + k * (0.45 + 0.6 * g)) * (1 - 0.8 * np.clip(poro, 0, 1))

    D.pon(C, tcab, "esmalte", thc, 0.0095, 6200, 0.06, 3)
    # cuernos barridos hacia atrás, del cráneo y de la quijada
    cu_ = []
    for g in (-1, 1):
        for x, y, z, l, r, ab, su in ((0.17, 0.22, 0.02, 0.86, 0.075, 0.30, 0.34), (0.31, 0.13, -0.12, 0.64, 0.062, 0.62, 0.12), (0.39, -0.01, -0.22, 0.46, 0.050, 0.85, -0.05), (0.38, -0.12, -0.20, 0.30, 0.036, 0.95, -0.30)):
            p = np.array([g * x, y, z])
            d = unit(np.array([g * ab * 0.8, su, -1.0]))
            cu_.append((T([p - d * 0.08, p + d * l * 0.35 + [0, 0.02, 0], p + d * l * 0.7 + [0, 0.055 * l, 0], p + d * l + [0, 0.17 * l, 0]], [r, r * 0.82, r * 0.46, 0.004], 14, 26), "head"))
    anillos = lambda P: 0.5 + 0.5 * np.sin(np.linalg.norm(P * [0.6, 0.6, 1], axis=1) * 95)
    D.pon(cu_, lambda P, N: np.array([0.030, 0.022, 0.026]) + np.array([0.30, 0.22, 0.13]) * (sm(-0.42, -0.80, P[:, 2])[:, None] * 0.8), "hueso", lambda P, N: (0.004 * anillos(P), np.zeros(len(P)), 0.6 + 0.5 * anillos(P)), None, 1500)
    # quijada, encías y paladar
    Q = [(T([(0, -0.13, -0.16), (0, -0.165, 0.20), (0, -0.150, 0.60), (0, -0.105, 0.97)], [0.25, 0.235, 0.175, 0.095], 22), "jaw")]
    Q[0][0].V[:, 1] = (Q[0][0].V[:, 1] + 0.14) * 0.52 - 0.15
    for g in (-1, 1):
        Q.append((T([(g * 0.31, -0.125, -0.12), (g * 0.275, -0.130, 0.25), (g * 0.195, -0.125, 0.62), (g * 0.085, -0.105, 0.95)], [0.062, 0.052, 0.042, 0.034], 12), "jaw"))
    dentro = lambda P, N: (sm(0.25, 0.7, N[:, 1]) * sm(0.30, 0.24, np.abs(P[:, 0]) + 0.12 * P[:, 2]))[:, None]
    D.pon(Q, lambda P, N: np.array([0.33, 0.225, 0.11]) * (0.55 + 0.7 * ruido(P, 6, 3, 2)[:, None]) * (1 - dentro(P, N)) + np.array([0.26, 0.020, 0.028]) * dentro(P, N), "cuero", escamas(18, 0.007), 0.0095, 2400, 0.05, 3)

    def paladar(u, v):
        x = (v - 0.5) * 2
        z = -0.05 + 0.98 * u
        return x * np.interp(u, [0, 0.4, 0.8, 1], [0.27, 0.23, 0.15, 0.07]), -0.085 + 0.045 * (1 - x**2), z

    D.pon([(lamina(paladar, 26, 12, 0.02), "head")], (0.24, 0.018, 0.026), "cuero", lambda P, N: (0.006 * np.sin(P[:, 2] * 60), np.zeros(len(P)), np.ones(len(P))), None, 420)
    # colmillos curvos y dos filas menores
    for b_, L in (
        ("head", [(g * 0.150, -0.055, 0.80, -0.44, 0.046, -0.15) for g in (-1, 1)] + [(g * (0.215 + 0.028 * i), -0.075, 0.60 - 0.12 * i, -0.10, 0.018, -0.04) for g in (-1, 1) for i in range(5)]),
        ("jaw", [(g * 0.085, -0.095, 0.90, 0.17, 0.024, -0.05) for g in (-1, 1)] + [(g * (0.130 + 0.026 * i), -0.105, 0.77 - 0.12 * i, 0.085, 0.016, -0.03) for g in (-1, 1) for i in range(5)]),
    ):
        D.pon([(T([(x, y - l * 0.10, z), (x * 1.03, y + l * 0.40, z + 0.045 * abs(l) / 0.4), (x * 1.0, y + l * 0.8, z + q * 0.35), (x * 0.97, y + l, z + q)], [r, r * 0.80, r * 0.38, 0.002], 12, 20), b_) for x, y, z, l, r, q in L], lambda P, N: np.array(HUESO) * (0.75 + 0.35 * ruido(P, 9, 2, 4)[:, None]), "hueso", None, None, 900)
    # lengua partida
    le = [(T([(0, -0.115, 0.20), (0, -0.105, 0.70), (0, -0.110, 1.05)], [0.030, 0.026, 0.018], 10, 16), "lengua")]
    le += [(T([(0, -0.110, 1.03), (g * 0.030, -0.105, 1.17), (g * 0.085, -0.085, 1.32)], [0.016, 0.011, 0.002], 8, 12), "lengua") for g in (-1, 1)]
    D.pon(le, (0.20, 0.008, 0.020), "cuero", None, None, 420)
    # ── lo que otros le dejaron: cuchillos de oro y lanzas rotas, siempre entrando hacia la cola
    CLAVOS = [(4.4, 0.55, 0), (6.6, -0.80, 1), (7.3, 0.30, 0), (9.2, 0.95, 1), (10.6, -0.40, 0), (12.3, 0.55, 1)]
    for s, a, tipo in CLAVOS:
        b_ = f"s{int(round((s - 0.30) / LS)):02d}"
        n = unit(np.array([np.sin(a), np.cos(a), 0]))
        p = np.array([np.sin(a) * float(wx(s)), np.cos(a) * float(hy(s)), -s])
        d = unit(n * 1.0 + np.array([0.12 * np.sin(s * 5), 0, 0.42]))
        if tipo:
            D.pon([(T([p - d * 0.14, p + d * 0.34, p + d * 0.78], [0.026, 0.026, 0.024], 10, 14), b_)] + [(cono(p + d * 0.76 + e * 0.012, p + d * (0.86 + 0.03 * i) + e * 0.02, 0.014, 0.003, 6), b_) for i, e in enumerate(np.array([[1, 0, 0], [-1, 0, 0.6], [0, 0, 1.0]]))], (0.10, 0.055, 0.028), "cuero", lambda P, N: (0.005 * (ruido(P * [6, 1, 6], 12, 2, 3) - 0.5), np.zeros(len(P)), np.ones(len(P))), None, 300)
            D.pon([(T([p + d * 0.02, p + d * 0.13], [0.036, 0.036], 12, 6), b_)], ORO, "oro", cincel(), None, 120)
        else:
            lat = unit(np.cross(d, [0, 0, 1]))
            D.pon([(T([p - d * 0.12, p + d * 0.16], [0.040, 0.050], 4, 6), b_), (T([p + d * 0.17 - lat * 0.12, p + d * 0.20, p + d * 0.17 + lat * 0.12], [0.020, 0.032, 0.020], 10, 10), b_), (T([p + d * 0.20, p + d * 0.46], [0.026, 0.024], 12, 8), b_), (E(p + d * 0.49, (0.040, 0.040, 0.040)), b_)], ORO, "oro", cincel(0.004, lambda P, d=d: sm(0.3, 0.1, np.abs((P @ d * 22) % 1 - 0.5))), None, 420)
    for g in (-1, 1):
        D.luz(E((g * 0.318, 0.135, 0.445), (0.050, 0.062, 0.088)), "head")
    D.luz(E((0, -0.075, -0.02), (0.13, 0.05, 0.16)), "head")
    _ = cum
    return D


# ───────────────────────────────────────── ensamblado


def pesos(V, part, D, prims):
    B = list(D.huesos)
    modo = part.get("pesos")
    if "mezcla" in part:
        # cuerpo con pesos propios fundido con volúmenes de un solo hueso
        c, i = cKDTree(prims[0][0]).query(V)
        W = part["mezcla"][i]
        if len(prims) == 1:
            prims = prims + [(prims[0][0] + 99.0, B[0])]
        d = np.stack([cKDTree(v).query(V)[0] for v, _ in prims[1:]], 1)
        m = np.minimum(c, d.min(1))[:, None]
        w = np.exp(-(((np.c_[c, d] - m) / part["sigma"]) ** 2))
        W = W * w[:, :1]
        for k, (_, b) in enumerate(prims[1:]):
            W[:, B.index(b)] += w[:, k + 1]
    elif modo in ("faldon", "delantal", "cofia", "tiraR", "tiraL"):
        W = np.zeros((len(V), len(B)))
        y = V[:, 1]
        if modo == "faldon":
            k = sm(1.02, 0.78, y) * 0.86
            iz = sm(-0.11, 0.11, V[:, 0])
            W[:, B.index("hips")] = 1 - k
            W[:, B.index("ulL")], W[:, B.index("ulR")] = k * iz, k * (1 - iz)
        elif modo == "delantal":
            k = sm(0.88, 0.72, y)
            W[:, B.index("del0")], W[:, B.index("del1")] = 1 - k, k
        elif modo == "cofia":
            t = D.huesos["neck"]["p"][1]
            k = sm(t + 0.10, t - 0.03, y)
            W[:, B.index("head")], W[:, B.index("chest")] = 1 - k, k
        else:
            t = D.huesos["neck"]["p"][1]
            k = sm(t + 0.12, t + 0.0, y)
            W[:, B.index("head")], W[:, B.index("nem" + modo[-1])] = 1 - k, k
    elif "pelo_w" in part:
        # mechas que cuelgan de una cadena: cada vértice trae ya su reparto
        v, w = part["pelo_w"]
        W = w[cKDTree(v).query(V)[1]]
    elif "W" in part:
        i = cKDTree(prims[0][0]).query(V)[1]
        W = np.zeros((len(V), len(B)))
        for b, w in part["W"].items():
            W[:, B.index(b)] += w[i]
    elif "cadena" in part:
        z = part["cadena"]
        W = np.zeros((len(V), len(B)))
        u = np.clip((z[0] + LS * 0.0 - V[:, 2]) / LS, -1, len(z) - 1)
        i = np.floor(u).astype(int)
        f = u - i
        f = f * f * (3 - 2 * f)
        idx = lambda k: np.where(k < 0, B.index("head"), np.clip(k, 0, len(z) - 1) + B.index("s00"))
        # el hueso i nace en z[i]: la transición ocurre alrededor de ese punto
        u2 = np.clip((z[0] - V[:, 2]) / LS + 0.5, 0, len(z))
        i = np.floor(u2).astype(int)
        f = u2 - i
        f = np.clip((f - 0.5) * 1.0 + 0.5, 0, 1)
        W[np.arange(len(V)), idx(i - 1)] += 1 - f
        W[np.arange(len(V)), idx(np.minimum(i, len(z) - 1))] += f
    elif part.get("pesos") == "falda":
        W = np.zeros((len(V), len(B)))
        k = sm(0.05, 0.55, 1.52 - V[:, 1]) * 0.75
        iz = sm(-0.18, 0.18, V[:, 0])
        W[:, B.index("hips")] = 1 - k
        W[:, B.index("thL")] = k * iz
        W[:, B.index("thR")] = k * (1 - iz)
    else:
        bs = sorted({b for _, b in prims}, key=B.index)
        W = np.zeros((len(V), len(B)))
        if len(bs) == 1:
            W[:, B.index(bs[0])] = 1
        else:
            d = np.full((len(V), len(bs)), 9.0)
            for v, b in prims:
                j = bs.index(b)
                d[:, j] = np.minimum(d[:, j], cKDTree(v).query(V)[0])
            m = d.min(1, keepdims=True)
            w = np.exp(-(((d - m) / part["sigma"]) ** 2))
            for j, b in enumerate(bs):
                W[:, B.index(b)] += w[:, j]
    o = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, o, 1)
    w = np.round(w / w.sum(1, keepdims=True) * 255).astype(int)
    w[:, 0] += 255 - w.sum(1)
    return np.where(w > 0, o, 0).astype("u1"), w.astype("u1")


def malla(V, N, T_, I, W):
    k = np.c_[np.round(V * 1e5), np.round(N * 60), np.round(T_ * 65535)].astype(np.int64)
    _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    _, prim = np.unique(inv, return_index=True)
    orden = np.empty(len(i), int)
    orden[np.argsort(prim)] = np.arange(len(i))
    sel = np.empty(len(i), int)
    sel[orden] = i
    inv = orden[inv]
    V, N, T_, I, W = V[sel], N[sel], T_[sel], I[sel], W[sel]
    lo, hi = V.min(0), V.max(0)
    p = np.zeros((len(V), 4), "<u2")
    p[:, :3] = np.round((V - lo) / (hi - lo) * 65535)
    nn = np.zeros((len(V), 4), "i1")
    nn[:, :3] = np.clip(np.round(N * 127), -127, 127)
    ancho = len(V) > 65535
    return dict(n=len(V), t=len(inv) // 3, lo=lo.tolist(), hi=hi.tolist(), w=int(ancho), p=p, nor=nn, uv=np.clip(np.round(T_ * 65535), 0, 65535).astype("<u2"), b=I, pe=W, i=inv.astype("<u4" if ancho else "<u2"))


def hacer(hid, res, salida, muestras):
    t0 = time.time()
    materiales.PASADAS.clear()
    D = globals()[hid]()
    col = base.limpiar("Dios " + hid)
    guarda, VV, FF, OO, WI, WW, n = [], [], [], [], [], [], 0
    x = y = alto = 0.0
    for part in D.partes:
        V0, F0, prims = junta(part["prims"])
        if part["paso"] == "sub":
            V, F, N = an.modif(V0, F0, "SUBSURF", col, subdivision_type="SIMPLE", levels=2, render_levels=2)
        elif part["paso"]:
            V, F, N = an.modif(V0, F0, "REMESH", col, mode="VOXEL", voxel_size=part["paso"], use_smooth_shade=True)
            if part["suave"]:
                V, F, N = an.modif(V, F, "SMOOTH", col, factor=0.6, iterations=part["suave"] * 3)
        else:
            nv = 2 if len(F0) < 7000 else 1 if len(F0) < 30000 else 0
            nv = 2 if D.id != "sobek" and len(F0) < 30000 else nv
            V, F, N = an.modif(V0, F0, "SUBSURF", col, subdivision_type="CATMULL_CLARK" if "W" in part else "SIMPLE", levels=nv, render_levels=nv)
        # la luz de las grietas y el relieve se tallan en la malla alta
        if part["talla"]:
            h, luz, tono = part["talla"](V, N)
            if part["paso"] and part["paso"] != "sub" and len(F) < 90000:  # un nivel más de detalle para la talla fina
                V2, F2, N2 = an.modif(V, F, "SUBSURF", col, subdivision_type="SIMPLE", levels=1, render_levels=1)
                V, F, N = V2, F2, N2
                h, luz, tono = part["talla"](V, N)
            Va = V + N * np.asarray(h)[:, None]
        else:
            Va, luz, tono = V, np.zeros(len(V)), np.ones(len(V))
        c = part["col"](V, N) if callable(part["col"]) else np.tile(np.array(part["col"], float), (len(V), 1))
        c, met = c if isinstance(c, tuple) else (c, None)
        c = np.clip(c * np.asarray(tono)[:, None], 0.002, 1)
        r = min(1.0, part["meta"] / len(F))
        Vb, Fb, _ = (*part["ligera"], None) if "ligera" in part else an.modif(Va, F, "DECIMATE", col, ratio=r, use_collapse_triangulate=True) if r < 0.999 else (Va, F, None)
        Fb = an.sin_astillas(Vb, Fb)
        lo, hi = Va.min(0), Va.max(0)
        if x + hi[0] - lo[0] > 9:
            x, y, alto = 0.0, y + alto + 0.4, 0.0
        off = np.array([x - lo[0], y - lo[1], 0])
        x += hi[0] - lo[0] + 0.4
        alto = max(alto, hi[1] - lo[1])
        I, W = pesos(Vb, part, D, prims)
        capas = [(F, part["mat"])]
        if met is not None:
            m = met[F].sum(1) >= 2
            capas = [(F[~m], part["mat"]), (F[m], "oro")]
        for f, mat in capas:
            if len(f):
                guarda.append((Va + off, f, V, c, np.asarray(luz, float), mat, V - V.mean(0)))
        VV.append(Vb)
        FF.append(Fb + n)
        OO.append(np.tile(off, (len(Vb), 1)))
        WI.append(I)
        WW.append(W)
        n += len(Vb)
    V, F, off, WI, WW = (np.concatenate(q) for q in (VV, FF, OO, WI, WW))
    print("   tallado", f"{time.time() - t0:.0f}s", "alta", sum(len(g[1]) for g in guarda), "ligera", len(F), flush=True)
    mats = {}
    altas = [an.alta_de(guarda, col, mats)]
    b = an.hornear(hid, V + off, F, altas, mats, col, res, salida, muestras, t0)
    me = b.data
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    tl = np.zeros(nt * 3, "i")
    me.loop_triangles.foreach_get("loops", tl)
    lv = np.zeros(len(me.loops), "i")
    me.loops.foreach_get("vertex_index", lv)
    ln = np.zeros(len(me.loops) * 3, "f")
    me.corner_normals.foreach_get("vector", ln)
    ln = base.a_juego(ln.reshape(-1, 3))
    uv = np.zeros(len(me.loops) * 2, "f")
    me.uv_layers.active.uv.foreach_get("vector", uv)
    uv = uv.reshape(-1, 2)
    v = lv[tl]
    cuerpo = malla(V[v], ln[tl], np.c_[uv[tl][:, 0], 1 - uv[tl][:, 1]], WI[v], WW[v])
    B = list(D.huesos)
    q, nn, bb = [], [], []
    for p, h in D.luces:
        Vl, Fl = tri(p)
        fn = np.cross(Vl[Fl[:, 1]] - Vl[Fl[:, 0]], Vl[Fl[:, 2]] - Vl[Fl[:, 0]])
        N = np.zeros_like(Vl)
        for k in range(3):
            np.add.at(N, Fl[:, k], fn)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        q.append(Vl[Fl.ravel()])
        nn.append(N[Fl.ravel()])
        bb.append(np.full(Fl.size, B.index(h)))
    m = sum(map(len, q))
    I = np.zeros((m, 4), "u1")
    I[:, 0] = np.concatenate(bb)
    W = np.zeros((m, 4), "u1")
    W[:, 0] = 255
    luz = malla(np.concatenate(q), np.concatenate(nn), np.zeros((m, 2)), I, W)
    blob, ms = b"", {}
    for nom, g in (("cuerpo", cuerpo), ("luz", luz)):
        d = {}
        for k, z in g.items():
            if isinstance(z, np.ndarray):
                blob += b"\0" * (-len(blob) % 4)
                d[k] = len(blob)
                blob += z.tobytes()
            else:
                d[k] = z
        ms[nom] = d
    cab = json.dumps(dict(id=hid, nombre=D.nombre, suave=1, bones=D.huesos, vr=0, fuego=D.fuego, meshes=ms), separators=(",", ":")).encode()
    cab += b" " * (-(len(cab) + 8) % 4)
    with open(os.path.join(salida, hid + ".bin"), "wb") as f:
        f.write(gzip.compress(b"HGA1" + struct.pack("<I", len(cab)) + cab + blob, 9, mtime=0))
    print("OK", hid, cuerpo["n"], "vértices", cuerpo["t"], "triángulos", f"{time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("quien", nargs="+")
    ap.add_argument("--res", type=int, default=2048)
    ap.add_argument("--salida", default="public/anomalias")
    ap.add_argument("--rapido", action="store_true")
    ar = ap.parse_args()
    for h in ar.quien:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        hacer(h, ar.res, ar.salida, (1, 2, 1) if ar.rapido else (4, 5, 4))
    _ = (torno, vec)
