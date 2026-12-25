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


def sobek():
    D = Dios("sobek", "Sobek, Señor del Agua que Sube")
    B = an.leer("gallery/data/vharos.js")["bones"]
    for n, q in B.items():
        if n.startswith(("esq", "mang", "trampa", "bola", "vortice")):
            continue
        p = list(q["p"])
        D.hueso(n, p, q["r"])
    J = {k: np.array(v["p"]) for k, v in D.huesos.items()}
    pr = J["hips"] + [0, 0.02, -0.18]
    colas = [pr + [0, -0.10 * i - 0.012 * i * i, -0.34 * i] for i in range(8)]
    for i in range(7):
        D.hueso(f"cola{i}", colas[i], f"cola{i - 1}" if i else "hips")
    # la quijada gira desde atrás
    D.huesos["jaw"]["p"] = [0.0, 2.36, 0.40]
    J["jaw"] = np.array([0.0, 2.36, 0.40])
    L = [
        (E(J["hips"] + [0, 0.02, 0], (0.40, 0.30, 0.32)), "hips"),
        (E((0, 1.66, 0.06), (0.44, 0.34, 0.36)), "torso"),
        (E((0, 1.98, 0.10), (0.60, 0.40, 0.42)), "torso"),
        (E((0, 2.20, -0.06), (0.62, 0.26, 0.32)), "torso"),
        (E((-0.24, 2.06, 0.34), (0.30, 0.22, 0.20)), "torso"),
        (E((0.24, 2.06, 0.34), (0.30, 0.22, 0.20)), "torso"),
        (T([(0, 2.10, 0.02), (0, 2.30, 0.16), (0, 2.42, 0.34)], [0.36, 0.31, 0.24]), "head"),
    ]
    for i in range(7):
        r = 0.27 * (1 - i / 7.6) ** 0.9
        a, b = colas[i], colas[i + 1]
        L.append((T([a + (a - b) * 0.15, b], [r * 1.06, r * 0.88]), f"cola{i}"))
    for s, g in (("R", -1), ("L", 1)):
        u, l, h = J["ua" + s], J["la" + s], J["ha" + s]
        f0 = np.mean([J[f"f{s}{i}0"] for i in range(4)], 0)
        L += [
            (E(u + [g * 0.02, 0.03, 0], (0.27, 0.27, 0.27)), "ua" + s),
            (T([u, (u + l) / 2 + [g * 0.03, 0, 0.02], l], [0.23, 0.205, 0.15]), "ua" + s),
            (T([l, l + (h - l) * 0.35 + [g * 0.02, 0, 0], h], [0.155, 0.20, 0.13]), "la" + s),
            (E(h * 0.45 + f0 * 0.55, (0.10, 0.19, 0.20), None), "ha" + s),
        ]
        for i in range(5):
            js = [J[f"f{s}{i}{j}"] for j in range(3) if f"f{s}{i}{j}" in J]
            fin = js[-1] + (js[-1] - js[-2]) * 0.9
            c = js + [fin]
            for j in range(len(js)):
                L.append((T([c[j], c[j + 1]], [0.062 - 0.006 * j, 0.054 - 0.006 * j], 10, 5), f"f{s}{i}{j}"))
                L.append((E(c[j], (0.064 - 0.005 * j,) * 3), f"f{s}{i}{j}"))
            D.pon([(cono(c[-1] - (c[-1] - c[-2]) * 0.2, c[-1] + (c[-1] - c[-2]) * 1.15, 0.046, 0.005), f"f{s}{i}{len(js) - 1}")], (0.05, 0.04, 0.03), "asta", None, None, 90)
        t, k, a = J["th" + s], J["kn" + s], J["an" + s]
        L += [
            (T([t + [0, 0.06, 0], (t + k) / 2 + [g * 0.03, 0, 0.03], k], [0.27, 0.235, 0.15]), "th" + s),
            (T([k, k + (a - k) * 0.35 + [0, 0, -0.05], a], [0.155, 0.165, 0.10]), "kn" + s),
            (E(a + [g * 0.02, -0.03, 0.12], (0.15, 0.10, 0.24)), "an" + s),
        ]
        for i in range(4):
            q = a + [g * (-0.09 + 0.07 * i), -0.07, 0.28 - 0.02 * abs(i - 1.5)]
            L.append((T([q - [0, -0.03, 0.10], q + [g * 0.01 * (i - 1.5), 0, 0.10]], [0.062, 0.048], 10, 5), "an" + s))
            D.pon([(cono(q + [0, 0, 0.09], q + [g * 0.02 * (i - 1.5), -0.04, 0.24], 0.036, 0.004), "an" + s)], (0.05, 0.04, 0.03), "asta", None, None, 70)
    # cráneo y hocico
    hc = [(0, 2.52, 0.36), (0, 2.55, 0.62), (0, 2.50, 0.92), (0, 2.47, 1.20), (0, 2.47, 1.38)]
    L += [(E((0, 2.50, 0.42), (0.30, 0.21, 0.30)), "head"), (T(hc, [0.24, 0.205, 0.145, 0.125, 0.105]), "head"), (E((0, 2.54, 1.34), (0.115, 0.075, 0.10)), "head")]
    for g in (-1, 1):
        L += [(E((g * 0.17, 2.67, 0.52), (0.095, 0.085, 0.13)), "head"), (E((g * 0.055, 2.60, 1.36), (0.04, 0.035, 0.05)), "head"), (E((g * 0.22, 2.46, 0.52), (0.14, 0.13, 0.22)), "head")]

    dorso = lambda P, N: sm(0.15, 0.7, N[:, 1] - N[:, 2] * 0.8) * sm(2.75, 2.5, P[:, 1] + (P[:, 2] > 0.55) * 1.0)

    def ptel(P, N):
        k = dorso(P, N)[:, None]
        v = sm(0.25, 0.85, N[:, 2] - 0.2 * N[:, 1])[:, None] * (P[:, 1] < 2.45)[:, None] * (np.abs(P[:, 0]) < 0.5)[:, None]
        r = ruido(P, 5, 3, 4)[:, None]
        c = np.array([0.055, 0.115, 0.060]) * (0.6 + 0.9 * r)
        c = c * (1 - k) + np.array([0.030, 0.062, 0.040]) * k * (0.7 + 0.7 * r)
        return c * (1 - v) + np.array([0.34, 0.29, 0.15]) * v * (0.7 + 0.5 * r)

    D.pon(L, ptel, "cuero", escamas(11, 0.0085, dorso, 0.45), 0.0125, 21000, 0.075, 6)
    # quijada
    Q = [(T([(0, 2.34, 0.40), (0, 2.31, 0.66), (0, 2.31, 0.96), (0, 2.34, 1.30)], [0.19, 0.16, 0.115, 0.075]), "jaw")]
    for g in (-1, 1):
        Q.append((E((g * 0.17, 2.36, 0.46), (0.10, 0.10, 0.16)), "jaw"))
    D.pon(Q, lambda P, N: np.array([0.30, 0.26, 0.14]) * (0.55 + 0.7 * ruido(P, 6, 3, 2)[:, None]) * (1 - 0.6 * sm(0.3, 0.9, N[:, 1])[:, None]), "cuero", escamas(17, 0.007), 0.0105, 2200, 0.05, 3)
    dien = []
    for g in (-1, 1):
        for i in range(12):
            t = i / 11
            z = 0.66 + 0.70 * t
            w = np.interp(t, [0, 0.5, 1], [0.185, 0.118, 0.075])
            l = 0.075 + 0.055 * abs(np.sin(i * 1.9))
            dien.append((cono((g * w, 2.44 - 0.012 * np.sin(i), z), (g * (w + 0.018), 2.44 - l, z + 0.01), 0.022, 0.003, 7), "head"))
            dien.append((cono((g * w * 0.86, 2.36, z - 0.03), (g * (w * 0.92 + 0.01), 2.36 + l * 0.95, z - 0.02), 0.020, 0.003, 7), "jaw"))
    for b in ("head", "jaw"):
        D.pon([d for d in dien if d[1] == b], HUESO, "hueso", None, None, 1500)
    # placas del lomo
    pl = []
    for i in range(9):
        t = i / 8
        y, z = np.interp(t, [0, 0.35, 0.7, 1], [2.50, 2.40, 1.95, 1.50]), np.interp(t, [0, 0.35, 0.7, 1], [0.06, -0.24, -0.34, -0.32])
        n = unit(np.array([0, 0.75 - 0.75 * t, -0.65 - 0.3 * t]))
        for g in (-1, 0, 1):
            q = np.array([g * (0.13 + 0.05 * np.sin(t * 3)), y, z]) + n * -0.02
            pl.append((cono(q, q + n * (0.13 if g else 0.10) + [g * 0.03, 0, -0.03], 0.085, 0.012, 7), "torso" if i > 0 else "head"))
    for i in range(7):
        for k in range(2):
            q = colas[i] + (colas[i + 1] - colas[i]) * (0.25 + 0.5 * k)
            r = 0.27 * (1 - i / 7.6) ** 0.9
            for g in (-1, 1) if i < 4 else (0,):
                a = q + [g * r * 0.42, r * 0.80, 0]
                pl.append((cono(a, a + [g * 0.04, 0.13 + 0.03 * (3 - abs(i - 3)), -0.10], 0.062, 0.008, 7), f"cola{i}"))
    D.pon(pl, lambda P, N: np.array([0.040, 0.066, 0.038]) * (0.6 + 1.0 * ruido(P, 9, 3, 6)[:, None]), "asta", None, None, 3400)
    tronco = [q for q in L if q[1] in ("torso", "hips")]
    # oro: collar, brazales, tobilleras, cinto y corona
    col = []
    for k, (r0, y0) in enumerate(((0.40, 2.30), (0.49, 2.23), (0.58, 2.155))):
        a = np.linspace(0, TAU, 60)
        q = fuera([(np.sin(t) * r0 * 0.9, y0 + 0.09 - 0.19 * np.cos(t) * (0.7 + 0.3 * k), 0.06 + np.cos(t) * r0 * 0.7) for t in a], tronco, 0.02)
        q[-1] = q[0]
        for _ in range(3):
            q[1:-1] = q[1:-1] * 0.5 + (q[:-2] + q[2:]) * 0.25
        col.append((tubo(q, 0.050 - 0.004 * k, 8), "torso"))
    D.pon(col[::2], ORO, "oro", cincel(), None, 1100)
    D.pon(col[1:2], TURQ, "esmalte", cincel(), None, 560)
    aros = []
    for s, g in (("R", -1), ("L", 1)):
        u, l, h = J["ua" + s], J["la" + s], J["ha" + s]
        for c, e, r, b in ((l + (h - l) * 0.55, h - l, 0.178, "la" + s), (l + (h - l) * 0.82, h - l, 0.152, "la" + s), (u + (l - u) * 0.55, l - u, 0.222, "ua" + s), (J["kn" + s] + (J["an" + s] - J["kn" + s]) * 0.80, J["an" + s] - J["kn" + s], 0.142, "kn" + s)):
            aros.append((anillo_en(c, r, 0.036, e), b))
            aros.append((anillo_en(c + unit(e) * 0.075, r * 0.98, 0.022, e), b))
    D.pon(aros, ORO, "oro", cincel(), None, 2400)
    fald = lambda u, v: (np.sin(u * TAU) * (0.43 + 0.13 * v), 1.52 - 0.60 * v * (0.82 + 0.18 * np.abs(np.cos(u * TAU / 2)) ** 3) + 0.0 * u, np.cos(u * TAU) * (0.40 + 0.13 * v) + 0.01 + 0.012 * v * np.sin(u * TAU * 24))
    fp = lamina(fald, 120, 16, 0.014)
    fp.V = np.where(((fp.V[:, 2] > -0.05) | (np.abs(fp.V[:, 0]) > 0.3))[:, None], fuera(fp.V, [q for q in L if q[1] in ("hips", "thR", "thL")], 0.02, 0.01, 0.10), fp.V)
    D.pon([(fp, "hips")], lambda P, N: np.array((0.62, 0.52, 0.34)) * (0.75 + 0.4 * ruido(P, 5, 3, 1)[:, None]) * np.where((np.abs(((1.5 - P[:, 1]) * 9) % 1 - 0.5) < 0.09)[:, None], np.array(LAPIS) * 3.5, 1), "lino", None, None, 3400)
    D.partes[-1]["pesos"] = "falda"
    cin = [(tubo([(np.sin(t) * 0.455, 1.50 + 0.02 * np.cos(t), np.cos(t) * 0.425 + 0.01) for t in np.linspace(0, TAU, 50)], 0.045, 8), "hips"), (disco(0.13, 0.05, 28).girar((1, 0, 0), np.pi / 2).mover(0, 1.47, 0.42), "hips")]
    D.pon(cin, ORO, "oro", cincel(), None, 900)
    D.luz(E((0, 1.47, 0.475), (0.062, 0.062, 0.03)), "hips")
    cor = [(disco(0.27, 0.05, 40).girar((1, 0, 0), np.pi / 2).mover(0, 3.10, 0.40), "head")]
    for g in (-1, 1):
        cor.append((T([(g * 0.05, 2.80, 0.42), (g * 0.34, 2.84, 0.42), (g * 0.62, 2.76, 0.42), (g * 0.86, 2.86, 0.42)], [0.050, 0.055, 0.040, 0.010], 10, 24), "head"))
        cor.append((T([(g * 0.10, 2.78, 0.42), (g * 0.10, 2.92, 0.42)], [0.05, 0.05], 10, 5), "head"))
        fl = lamina(lambda u, v, g=g: (g * (0.11 + 0.07 * v) + (u - 0.5) * 0.24 * np.sin(np.pi * np.clip(v * 0.9 + 0.1, 0, 1)) ** 0.5, 2.92 + 0.98 * v, 0.36 - 0.12 * v**2 + 0.02 * np.abs(u - 0.5)), 12, 26, 0.022)
        D.pon([(fl, "head")], lambda P, N: np.where((np.abs((P[:, 1] * 11) % 1 - 0.5) < 0.25)[:, None], np.array(ORO), np.array(TURQ) * 1.2), "esmalte", cincel(0.003), 0.010, 700)
    D.pon(cor, ORO, "oro", cincel(), None, 1500)
    D.luz(E((0, 3.10, 0.455), (0.15, 0.15, 0.035)), "head")
    for g in (-1, 1):
        D.luz(E((g * 0.205, 2.685, 0.56), (0.050, 0.046, 0.066)), "head")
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


NS = 26
LS = 0.62


def apofis():
    D = Dios("apofis", "Apofis, la Hora sin Sol")
    H = D.hueso
    H("head", (0, 0, 0))
    H("jaw", (0, -0.10, 0.10), "head")
    for i in range(NS):
        H(f"s{i:02d}", (0, 0, -0.35 - i * LS), "head")
    largo = 0.35 + NS * LS

    def radio(z):
        t = np.clip(-z / largo, 0, 1)
        return 0.60 * np.interp(t, [0, 0.03, 0.10, 0.35, 0.62, 0.85, 1.0], [0.52, 0.56, 0.86, 1.0, 0.86, 0.48, 0.03])

    # cuerpo de un solo tramo, cada hueso manda sobre su anillo
    n = 420
    zs = np.linspace(-0.05, -largo, n)
    a = np.linspace(0, TAU, 72, endpoint=False)
    R = radio(zs)
    P = np.stack([np.sin(a)[None] * R[:, None] * 1.04, np.cos(a)[None] * R[:, None] * np.where(np.cos(a) < 0, 0.80, 0.96)[None], np.broadcast_to(zs[:, None], (n, 72))], -1).reshape(-1, 3)
    F = [(i * 72 + j, i * 72 + (j + 1) % 72, (i + 1) * 72 + (j + 1) % 72, (i + 1) * 72 + j) for i in range(n - 1) for j in range(72)]
    F += [tuple(range(72))[::-1], tuple((n - 1) * 72 + j for j in range(72))]
    cu = Pieza(P, F)
    ang = lambda P: np.arctan2(P[:, 0], P[:, 1])

    def rombo(P):
        """escamas en rombo que se montan hacia la cola"""
        t = ang(P)
        m = 26
        u = t / TAU * m
        v = -P[:, 2] * 4.6 * 0.5
        i = np.floor(v + 0.5 * 0)
        A, B = u + v * 2, u - v * 2
        fa, fb = A - np.floor(A), B - np.floor(B)
        d = np.minimum(np.minimum(fa, 1 - fa), np.minimum(fb, 1 - fb))
        h = 1 - np.clip(fa * 0.5 + (1 - fb) * 0.5, 0, 1)
        al = np.modf(np.abs(np.sin(np.floor(A) * 12.9898 + np.floor(B) * 78.233)) * 43758.5453)[0]
        _ = i
        return d, h, al

    vientre = lambda P: sm(2.35, 2.55, np.abs(ang(P)))
    dibujo = lambda P: sm(0.10, 0.20, 0.5 + 0.5 * np.cos(P[:, 2] * 3.1) - 0.34 * np.abs(ang(P)) / 1.2) * sm(2.1, 1.7, np.abs(ang(P)))

    def talla(P, N):
        d, h, al = rombo(P)
        k = vientre(P)
        z = (-P[:, 2] * 5.0) % 1
        lom = (1 - k) * (0.030 * sm(0, 0.16, d) * (0.45 + 0.75 * h) + 0.006 * al)
        pan = k * 0.034 * sm(0, 0.12, z) * (1 - 0.6 * z)
        cresta = 0.05 * sm(0.20, 0.0, np.abs(ang(P))) * sm(0, 0.16, d) * h
        g = (1 - k) * sm(0.05, 0.0, d) * dibujo(P) * sm(0.45, 0.62, ruido(P, 1.6, 2, 3))
        return lom + pan + cresta + (ruido(P, 40, 2, 3) - 0.5) * 0.004, g, 0.35 + 0.8 * np.clip((1 - k) * sm(0, 0.14, d) + k * sm(0, 0.10, z), 0, 1)

    def tinte(P, N):
        k, m = vientre(P)[:, None], dibujo(P)[:, None]
        al = rombo(P)[2][:, None]
        c = np.array([0.020, 0.012, 0.030]) * (0.6 + 1.0 * al)
        c = c * (1 - m) + np.array([0.150, 0.014, 0.010]) * m * (0.5 + 0.8 * al)
        return c * (1 - k) + np.array([0.30, 0.21, 0.10]) * k

    D.pon([(cu, "head")], tinte, "esmalte", talla, "sub", 26000)
    b = np.array([q["p"][2] for q in D.huesos.values()][2:])
    D.partes[-1]["cadena"] = b
    # cabeza de pedernal
    C = [(E((0, 0.08, 0.10), (0.44, 0.27, 0.42)), "head"), (T([(0, 0.08, 0.20), (0, 0.06, 0.62), (0, 0.0, 1.02)], [0.36, 0.28, 0.17]), "head"), (E((0, 0.02, 1.00), (0.19, 0.12, 0.14)), "head"), (E((0, 0, -0.12), (0.33, 0.30, 0.40)), "head")]
    for g in (-1, 1):
        C += [(E((g * 0.27, 0.16, 0.34), (0.15, 0.13, 0.24)), "head"), (E((g * 0.32, -0.02, -0.02), (0.22, 0.20, 0.30)), "head"), (T([(g * 0.12, 0.27, 0.62), (g * 0.27, 0.31, 0.34), (g * 0.34, 0.24, 0.02)], [0.045, 0.075, 0.04]), "head")]
    D.pon(C, lambda P, N: np.array([0.022, 0.014, 0.032]) * (0.6 + 1.2 * ruido(P, 5, 3, 1)[:, None]) + np.array([0.14, 0.014, 0.01]) * (sm(0.05, 0.02, np.abs(np.abs(P[:, 0]) - 0.13 - 0.05 * np.sin(P[:, 2] * 7))) * (N[:, 1] > 0.3))[:, None], "esmalte", escamas(13, 0.012, lambda P, N: sm(0.3, 0.8, N[:, 1]) * 0.6, 0.6), 0.0115, 5200, 0.06, 3)
    ped = []
    for i, (x, y, z, l, r) in enumerate(((0, 0.30, 0.52, 0.42, 0.085), (0, 0.33, 0.26, 0.62, 0.105), (0, 0.32, -0.02, 0.70, 0.105), (0, 0.28, -0.32, 0.56, 0.09), (-0.24, 0.30, 0.10, 0.56, 0.085), (0.24, 0.30, 0.10, 0.56, 0.085), (-0.38, 0.12, -0.14, 0.60, 0.085), (0.38, 0.12, -0.14, 0.60, 0.085), (-0.42, -0.08, -0.12, 0.42, 0.07), (0.42, -0.08, -0.12, 0.42, 0.07))):
        d = unit(np.array([x * 1.5, 0.55 - 0.9 * abs(x), -0.85]))
        ped.append((cono((x, y - 0.06, z), np.array([x, y, z]) + d * l, r, 0.006, 6, (0, 0.05, 0)), "head"))
    D.pon(ped, lambda P, N: np.array([0.17, 0.13, 0.11]) * (0.5 + 1.0 * ruido(P, 7, 3, 9)[:, None]), "obsidiana", piedra(0.55), 0.0095, 2600)
    Q = [(T([(0, -0.10, 0.06), (0, -0.14, 0.50), (0, -0.10, 0.98)], [0.27, 0.205, 0.11]), "jaw")]
    for g in (-1, 1):
        Q.append((E((g * 0.24, -0.09, 0.14), (0.14, 0.12, 0.24)), "jaw"))
    D.pon(Q, lambda P, N: np.array([0.28, 0.19, 0.10]) * (0.5 + 0.8 * ruido(P, 6, 3, 2)[:, None]) * (1 - 0.75 * sm(0.3, 0.8, N[:, 1])[:, None]) + np.array([0.20, 0.01, 0.02]) * sm(0.4, 0.8, N[:, 1])[:, None], "cuero", escamas(15, 0.008), 0.0105, 2000, 0.05, 3)
    for b_, L in (("head", [(g * 0.13, 0.0, 0.92, -0.36, 0.034) for g in (-1, 1)] + [(g * (0.17 + 0.03 * i), -0.02, 0.76 - 0.13 * i, -0.13, 0.020) for g in (-1, 1) for i in range(4)]), ("jaw", [(g * 0.10, -0.06, 0.88, 0.22, 0.026) for g in (-1, 1)] + [(g * (0.13 + 0.025 * i), -0.05, 0.72 - 0.13 * i, 0.11, 0.018) for g in (-1, 1) for i in range(4)])):
        D.pon([(T([(x, y, z), (x * 1.06, y + l * 0.55, z + 0.03), (x * 1.0, y + l, z - 0.06)], [r, r * 0.7, 0.003], 9, 12), b_) for x, y, z, l, r in L], HUESO, "hueso", None, None, 700)
    for g in (-1, 1):
        D.luz(E((g * 0.355, 0.185, 0.42), (0.060, 0.070, 0.105)), "head")
    D.luz(E((0, -0.04, 0.10), (0.15, 0.07, 0.22)), "head")
    return D


# ───────────────────────────────────────── ensamblado


def pesos(V, part, D, prims):
    B = list(D.huesos)
    if "W" in part:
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
            nv = 2 if len(F0) < 30000 else 1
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
        Vb, Fb, _ = an.modif(Va, F, "DECIMATE", col, ratio=r, use_collapse_triangulate=True) if r < 0.999 else (Va, F, None)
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
