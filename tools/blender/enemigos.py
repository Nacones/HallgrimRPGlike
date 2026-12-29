"""Moradores de la mazmorra de arena: se visten con las mismas prendas de los campeones, se aligeran y se guardan
como malla con color por vértice, que es lo que dibuja el juego para los enemigos comunes.

    HUMANO=… python3 tools/blender/enemigos.py [ra osiris thot bastet anubis neit hijo faraon]
Deja src/data/egipto-data.js.
"""

import base64
import json
import os
import re
import sys

import bpy
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import atuendo
import base
import heroes
import materiales
from atuendo import HB, HUESOS, TAU, Cuerpo, poner, ruido, sm
from heroes import HUESO, LAPIS, ORO, ORO_VIEJO, TURQUESA, eje_z
from piezas import Pieza, barril, curva, disco, esfera, extruir, lamina, tubo, unit, vec

RAIZ = os.path.join(AQUI, "..", "..")
SALIDA = os.path.join(RAIZ, "src", "data", "egipto-data.js")
VENDA = (0.44, 0.36, 0.24)
NEGRO = (0.030, 0.027, 0.032)


# ───────────────────────────────────────── postura de la mano: cierra los dedos sobre el arma


def cerrar(C, V, W):
    """gira cada falange como lo hace el juego con el puño cerrado"""
    d = re.search(r'"ax":(\{.*?\}\}),"base":(\{.*?\}),"puno":(\{.*?\})', open(os.path.join(RAIZ, "src", "data", C.hid + "-data.js")).read())
    ax, ba, pu = (json.loads(q) for q in d.groups())
    V = V.copy()
    for s, ch in (("R", -1), ("L", 1)):
        A = {k: np.array(v) for k, v in ax[s].items()}

        def rot(eje, a):
            e = unit(eje)
            K = np.array([[0, -e[2], e[1]], [e[2], 0, -e[0]], [-e[1], e[0], 0]])
            return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K

        for fi, f in enumerate("imrp"):
            M = [(np.eye(3), np.zeros(3))]
            for j in range(3):
                J = C.J[f"{f}{j + 1}{s}"]
                R = rot(A[f"z{fi}"], -ch * (pu[s][fi * 3 + j] - ba[s][fi * 3 + j]) * 0.96)
                R0, t0 = M[-1]
                M.append((R0 @ R, t0 + R0 @ (J - R @ J)))
            D = np.zeros_like(V)
            tot = np.zeros(len(V))
            for j in range(3):
                w = W[:, HUESOS.index(f"{f}{j + 1}{s}")]
                D += w[:, None] * (V @ M[j + 1][0].T + M[j + 1][1] - V)
                tot += w
            V += D
        J = C.J["t1" + s]
        R = rot(A["d"], ch * 0.45) @ rot(A["f"], 0.35)
        w = sum(W[:, HUESOS.index(f"t{k}{s}")] for k in "123")[:, None]
        V += w * ((V - J) @ R.T + J - V)
    return V


def piel_de(C, col, cubierto=()):
    """el cuerpo, sin lo que tapa la ropa"""
    tapa = np.zeros(len(C.X), bool)
    for p in cubierto:
        if hasattr(p, "cubre"):
            tapa |= p.cubre
        if hasattr(p, "tapa"):  # el faldellín esconde el muslo entero: si no, la carne asoma al dar un paso
            tapa |= (C.X[:, 1] < p.tapa[0]) & (C.X[:, 1] > p.tapa[1]) & (C.brazo < 0.12)
    F = [tuple(dict.fromkeys(int(i) for i in f)) for f in C.F if not tapa[f].all()]
    p = Pieza(cerrar(C, C.X, C.W), F).de("piel", col, "cuerpo")
    p.W = C.W.copy()
    p.hueco = "cuerpo"
    p.rest = C.X
    return p


def tonel(C, y0, y1, r0, r1, col, mat="lino", ondas=9, abre=0.0):
    """faldellín corto que reparte su peso entre la cadera y los muslos"""
    h = C.J["hips"]

    def f(u, v):
        a = u * TAU
        y = y0 + (y1 - y0) * v
        r = r0 + (r1 - r0) * v**0.8 + 0.010 * v * np.sin(a * ondas) + abre * v * np.exp(-((((a + np.pi) % TAU - np.pi) / 0.35) ** 2))
        return np.sin(a) * r * 1.16, y + 0.012 * np.cos(a * ondas) * v, h[2] + 0.004 + np.cos(a) * r

    p = lamina(f, 72, 12, 0.006).de(mat, col, "cuerpo")
    p.hueco = "cintura"
    p.W = piernas(C, p.V, y0)
    p.tapa = (y0 - 0.02, y1 + 0.07)
    return p


def piernas(C, V, y0):
    W = np.zeros((len(V), len(HUESOS)))
    k = sm(0.0, 0.42, y0 - V[:, 1]) * 0.86
    iz = sm(-0.10, 0.10, V[:, 0])
    baja = sm(C.J["llL"][1] + 0.06, C.J["llL"][1] - 0.30, V[:, 1])
    H = HUESOS.index
    W[:, H("hips")] = 1 - k
    for s, q in (("L", iz), ("R", 1 - iz)):
        W[:, H("ul" + s)] = k * q * (1 - 0.6 * baja)
        W[:, H("ll" + s)] = k * q * 0.6 * baja
    return W


def sin_cadenas(C, ps):
    """las telas con física pasan a colgar de los huesos"""
    for p in ps:
        if not hasattr(p, "cad"):
            continue
        if p.hueco == "cintura":
            p.W = piernas(C, p.V, p.V[:, 1].max())
        else:
            t = sm(p.V[:, 1].max() - 0.05, p.V[:, 1].min(), p.V[:, 1])
            p.W = np.zeros((len(p.V), len(HUESOS)))
            p.W[:, HUESOS.index("chest")] = 1 - 0.75 * t
            p.W[:, HUESOS.index("hips")] = 0.75 * t
    return ps


def pieza(p, hueco, C=None):
    p.hueco = hueco
    if C is not None:
        p.W = atuendo.pesos(C, p)
    return p


# ───────────────────────────────────────── armas: la hoja sale por +Z


def en(b, ps):
    for p in ps:
        p.hueso_arma = b
    return ps


def khopesh(k=1.0, col=(0.55, 0.36, 0.15)):
    """espada en hoz: recta, y luego una media luna con el filo por fuera"""
    out = [eje_z([(-0.13, 0.001), (-0.128, 0.020), (-0.10, 0.017), (0.0, 0.0145), (0.10, 0.016), (0.115, 0.024), (0.125, 0.012)], 12, 0.8).de("cuero", (0.13, 0.05, 0.035), "arma")]
    n = 34
    t = np.linspace(0, 1, n)
    z = np.where(t < 0.38, 0.11 + t / 0.38 * 0.26, 0.37 + np.sin(np.clip((t - 0.38) / 0.62, 0, 1) * 2.35) * 0.27)
    x = np.where(t < 0.38, 0.0, (1 - np.cos(np.clip((t - 0.38) / 0.62, 0, 1) * 2.35)) * 0.075 - 0.05 * np.sin(np.clip((t - 0.38) / 0.62, 0, 1) * np.pi))
    w = np.where(t < 0.38, 0.020, 0.020 + 0.040 * np.sin(np.clip((t - 0.38) / 0.62, 0, 1) * np.pi * 0.85)) * np.where(t > 0.95, 0.5, 1)
    T = np.gradient(np.c_[x, z], axis=0)
    N = np.c_[T[:, 1], -T[:, 0]] / np.linalg.norm(T, axis=1, keepdims=True)
    sec = []
    for i in range(n):
        c = np.array([x[i], z[i]])
        f, l = c - N[i] * w[i], c + N[i] * w[i] * 0.55
        g = 0.0055
        sec.append([(f[0], 0, f[1]), (c[0], g, c[1]), (l[0], g * 0.8, l[1]), (l[0], -g * 0.8, l[1]), (c[0], -g, c[1])])
    V = np.array(sec)
    m = V.shape[1]
    F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m)]
    F += [tuple(range(m))[::-1], tuple((n - 1) * m + j for j in range(m))]
    out.append(Pieza(V.reshape(-1, 3) * k, F).de("bronce", col, "arma", angulo=24))
    out[0].V *= [1, 1, 1]
    return en("wpR", out)


def lanza():
    P = [eje_z([(-0.62, 0.001), (-0.60, 0.016), (-0.55, 0.0125), (1.02, 0.0120), (1.05, 0.020), (1.10, 0.015)], 9).de("madera", (0.16, 0.08, 0.04), "arma")]
    P.append(heroes.hoja_recta(1.08, 1.46, 0.040, 0.0085, 0.20, 0.3, 12).de("bronce", (0.62, 0.42, 0.18), "arma", angulo=24))
    for z in (0.98, 0.16, -0.16):
        P.append(eje_z([(z - 0.03, 0.013), (z - 0.026, 0.019), (z + 0.026, 0.019), (z + 0.03, 0.013)], 9).de("oro", ORO, "arma"))
    return en("wpR", P)


def escudo_medjay():
    """alto y de punta redonda, de piel de vaca con remate de bronce"""
    a = np.linspace(0, np.pi, 15)
    C = [(-0.25, -0.44), (0.25, -0.44), (0.27, 0.0)] + [(np.cos(t) * 0.28, 0.24 + np.sin(t) * 0.27) for t in a] + [(-0.27, 0.0)]
    cu = extruir(C, 0.026, 0.008)
    cu.V[:, 2] += 0.05 * (1 - (cu.V[:, 0] / 0.28) ** 2) - 0.02
    cu.de("cuero", (0.52, 0.42, 0.30), "escudo")
    cu.mancha = ((0.10, 0.045, 0.025), 7.0)
    P = [cu]
    L = np.array(C + C[:1])
    pts = np.c_[L, 0.05 * (1 - (L[:, 0] / 0.28) ** 2) - 0.008]
    P.append(tubo(pts, 0.015, 6).de("bronce", (0.55, 0.36, 0.15), "escudo"))
    P.append(disco(0.085, 0.030, 22).girar((1, 0, 0), np.pi / 2).mover(0, 0.10, 0.052).de("oro", ORO, "escudo"))
    P.append(esfera((0, 0.10, 0.086), (0.034, 0.034, 0.016), 14, 8).de("brillo", (0.95, 0.5, 0.1), "escudo", em=0.8))
    for p in P:
        p.V = p.V + [0, -0.04, 0.085]
    return en("shd", P)


def cetro_was():
    P = [eje_z([(-0.95, 0.001), (-0.94, 0.012), (0.70, 0.0125), (0.74, 0.016)], 9).de("madera", (0.05, 0.035, 0.03), "arma")]
    P.append(tubo(curva([(0, 0, 0.70), (0.0, 0, 0.80), (0.05, 0, 0.87), (0.13, 0, 0.86), (0.19, 0, 0.80)], 14), np.linspace(0.020, 0.007, 14), 8).de("oro", ORO, "arma"))
    for y in (1, -1):
        P.append(tubo([(0.03, y * 0.012, 0.86), (0.005, y * 0.030, 0.98)], [0.013, 0.005], 6).de("oro", ORO, "arma"))
    P.append(esfera((0.055, 0, 0.90), (0.034, 0.030, 0.034), 14, 9).de("brillo", (0.75, 0.12, 0.05), "arma", em=1.0))
    for d in (-1, 1):
        P.append(tubo(curva([(0, 0, -0.93), (d * 0.03, 0, -0.98), (d * 0.035, 0, -1.03)], 6), np.linspace(0.010, 0.004, 6), 6).de("oro", ORO, "arma"))
    return en("wpR", P)


# ───────────────────────────────────────── moradores


def usej(C, cols, dz=0.0):
    """collar ancho de cuentas en anillos"""
    out = []
    ny = C.J["neck"][1]
    for k, c in enumerate(cols):
        y1, y0 = ny + 0.012 - 0.026 * k, ny - 0.018 - 0.026 * k
        r = np.hypot(C.X[:, 0], (C.X[:, 2] - C.J["neck"][2]) * 1.1)
        f = np.minimum(0.016 - np.abs(r - (0.092 + 0.030 * k)), 0.12 - np.abs(C.X[:, 1] - ny + 0.03))
        f = np.where((C.brazo < 0.12) & (C.X[:, 1] < ny + 0.03) & (C.X[:, 1] > ny - 0.20), f, -1)
        out.append(C.cascara(f, 0.016 + dz, 2, tapa=9).de("oro" if c == ORO else "esmalte", c))
        _ = (y0, y1)
    return poner("torso", out)


def momia():
    C = Cuerpo("sacerdote")
    X = C.X
    th = np.arctan2(X[:, 0], X[:, 2] - 0.0)
    # coordenada a lo largo de cada miembro para enrollar la venda en espiral
    s = np.where(C.brazo > 0.12, C.brazo * 0.27, X[:, 1])
    s = s + 0.018 * np.sin(th * 2 + X[:, 1] * 9) + 0.010 * ruido(X, 9, 2, 3)
    b = (s * 11.5 + 0.35 * np.sin(th)) % 1
    alto = 0.003 + 0.012 * b - 0.004 * (b > 0.94)
    p = piel_de(C, VENDA)
    N = C.normales(p.V)
    p.V = p.V + N * (alto * (1 - 0.65 * C.mano))[:, None]
    p.mat = "lino"
    i = np.floor(s * 11.5 + 0.35 * np.sin(th))
    tono = 0.55 + 0.75 * np.modf(np.abs(np.sin(i * 12.9898) * 43758.5453))[0]
    hueco = sm(0.84, 0.95, b) + sm(0.08, 0.0, b)
    p.tinte = np.clip(tono * (1 - 0.88 * np.clip(hueco, 0, 1)), 0.1, 1.3)
    cen = C.ojos[:, :3].mean(0)
    # por la rendija de los ojos asoma la carne seca
    ra = np.exp(-(((X[:, 1] - cen[1]) / 0.013) ** 4)) * (X[:, 2] > cen[2] - 0.02) * (np.abs(X[:, 0]) < 0.055)
    p.tinte *= 1 - 0.9 * ra
    P = [p]
    for e in C.ojos:
        P.append(pieza(esfera(e[:3] + [0, 0, 0.004], (0.015, 0.0095, 0.013), 12, 8).de("brillo", (0.95, 0.55, 0.12), "head", em=1.0), "cabeza", C))
    P += usej(C, (ORO, LAPIS, ORO_VIEJO), 0.006)
    P.append(tonel(C, C.J["hips"][1] + 0.06, C.J["hips"][1] - 0.30, 0.165, 0.215, (0.34, 0.26, 0.16), ondas=7))
    P[-1].roto = 0.10
    P.append(pieza(barril((0, 0, C.J["hips"][2] + 0.004), C.J["hips"][1] + 0.03, C.J["hips"][1] + 0.075, 0.200, 0.172, None, 40, 3, 0.012).de("oro", ORO_VIEJO, "cuerpo"), "cintura", C))
    rng = np.random.default_rng(3)
    # vendas sueltas
    for b_, o, d, l in (("laR", "laR", (-0.25, -1, -0.15), 0.42), ("laL", "laL", (0.3, -1, -0.2), 0.50), ("haL", "haL", (0.1, -1, 0.05), 0.34), ("chest", "chest", (-0.25, -1, -0.55), 0.55), ("head", "head", (0.15, -1, -0.9), 0.40), ("hips", "hips", (0.3, -1, -0.3), 0.60), ("llR", "llR", (-0.2, -1, -0.5), 0.34), ("uaL", "uaL", (0.2, -1, -0.5), 0.36)):
        A = C.J[o] + np.array([0, 0.02, -0.05 if b_ in ("chest", "head", "hips") else 0.0]) + (np.array([0, 0.10, -0.06]) if b_ == "head" else 0)
        q = curva([A, A + unit(vec(*d)) * l * 0.4 + rng.normal(0, 0.02, 3), A + unit(vec(*d)) * l * 0.75 + rng.normal(0, 0.03, 3), A + unit(vec(*d)) * l + [0, -0.03, 0]], 12)
        t = tubo(q, np.linspace(0.021, 0.013, 12), 6, 0.14, arriba=(1, 0, 0.3)).de("lino", tuple(c * 0.85 for c in VENDA), b_)
        P.append(pieza(t, "manto", C))
    return C, P, khopesh(1.12), 7600, {"wpR": None}


def medjay():
    C, P = atuendo.vestir("sacerdote_2")
    P = [p for p in P if not hasattr(p, "cad") and p.hueco not in ("armaR", "armaL", "escudo")]
    ca = C.J["hips"][1]
    P.append(tonel(C, ca + 0.045, ca - 0.38, 0.160, 0.225, (0.60, 0.53, 0.40), ondas=12))
    P.append(tonel(C, ca + 0.05, ca - 0.20, 0.168, 0.205, (0.055, 0.045, 0.055), "cuero", 12))
    P += usej(C, (ORO, LAPIS, ORO, TURQUESA), 0.010)
    P.append(piel_de(C, (0.085, 0.045, 0.030), P))
    return C, P, lanza() + escudo_medjay(), 8600, {}


def ureo():
    """guardiana de la cobra: vestido ceñido de escamas y capucha de serpiente"""
    C = Cuerpo("mago")
    J = C.J
    ca = J["hips"][1]
    verde = (0.035, 0.16, 0.12)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.04, 0.10, 0.0, 0.07, 0.09), 0.010, 2, tenso=80).de("esmalte", verde))
    P[0].escama = True
    P.append(tonel(C, ca + 0.05, 0.16, 0.150, 0.225, (0.62, 0.55, 0.42), ondas=14))
    P.append(tonel(C, ca + 0.055, ca - 0.24, 0.160, 0.195, verde, "esmalte", 10))
    P[-1].escama = True
    P += usej(C, (ORO, TURQUESA, ORO), 0.008)
    P += poner("manos", C.cascara(C.c_brazo(1.15, 1.98), 0.008, 3, tapa=0.02).de("oro", ORO))
    P += poner("manos", C.cascara(C.c_brazo(0.42, 0.62), 0.007, 3, tapa=9).de("oro", ORO))
    P += poner("pies", atuendo.sandalia(C, "oro", ORO, (0.30, 0.18, 0.09)))
    cen = C.ojos[:, :3].mean(0)

    def capuz(u, v):  # capucha de cobra: ancha a los lados y abierta por delante
        a = 0.62 + u * (TAU - 1.24)
        abre = np.sin(np.clip(v, 0, 1) * np.pi) ** 1.1
        r = 0.104 + 0.115 * abre * np.abs(np.sin(a)) ** 1.6
        y = cen[1] + 0.125 - 0.40 * v
        cie = np.sin(np.clip(v * 5, 0, 1) * np.pi / 2)
        return np.sin(a) * r * cie, y, cen[2] - 0.085 + np.cos(a) * (0.108 + 0.02 * abre) * cie

    k = lamina(capuz, 46, 20, 0.009).de("esmalte", verde, [("head", 0.75), ("neck", 0.25)])
    k.escama = True
    P.append(pieza(k, "cabeza", C))
    P.append(pieza(barril((0, 0, cen[2] - 0.085), cen[1] + 0.040, cen[1] + 0.068, 0.108, 0.114, None, 40, 3, 0.008).de("oro", ORO, "head"), "cabeza", C))
    z = cen[2] + 0.030
    P.append(pieza(tubo(curva([(0, cen[1] + 0.045, z), (0, cen[1] + 0.085, z + 0.030), (0, cen[1] + 0.135, z + 0.012), (0, cen[1] + 0.165, z + 0.032), (0, cen[1] + 0.160, z + 0.062)], 14), np.r_[np.linspace(0.009, 0.012, 10), 0.015, 0.016, 0.013, 0.005], 9).de("oro", ORO, "head"), "cabeza", C))
    for s in (1, -1):
        P.append(pieza(esfera((s * 0.010, cen[1] + 0.170, z + 0.046), 0.0045, 8, 6).de("brillo", (0.9, 0.15, 0.05), "head", em=1.0), "cabeza", C))
    for e in C.ojos:
        P.append(pieza(esfera(e[:3] + [0, 0, 0.002], (0.0145, 0.0095, 0.0125), 12, 8).de("brillo", (0.55, 0.95, 0.25), "head", em=0.9), "cabeza", C))
    P.append(piel_de(C, (0.20, 0.105, 0.055), P))
    return C, P, [], 8600, {"arco": True}


def setita():
    """sacerdote de Set: negro y rojo del desierto, orejas cortadas en cuadro y hocico curvo"""
    C, P = atuendo.vestir("sacerdote_2")
    P = [p for p in P if p.hueco not in ("armaR", "armaL", "escudo")]
    P = sin_cadenas(C, P)
    for p in P:
        if p.mat == "lino" and sum(p.col) < 0.3:
            p.col = (0.20, 0.022, 0.016)
        elif p.mat == "nemes":
            p.col = (0.24, 0.03, 0.02)
        elif p.mat == "laca" and p.hueco == "cabeza":
            y = p.V[:, 1]
            if np.ptp(y) > 0.16 and np.ptp(p.V[:, 0]) < 0.12:  # orejas: más anchas y de punta recta
                m = y.min()
                t = (y - m) / np.ptp(y)
                c = p.V[:, 0].mean()
                p.V[:, 0] = c + (p.V[:, 0] - c) * (1.0 + 2.6 * sm(0.45, 0.9, t))
                p.V[:, 1] = m + np.minimum(t, 0.86) * np.ptp(y) * 1.15
        elif p.mat == "brillo":
            p.col = (0.95, 0.16, 0.05)
    P.append(piel_de(C, (0.10, 0.05, 0.035), P))
    return C, P, cetro_was(), 8600, {}


def faraon():
    """el rey olvidado: máscara de oro, corona del sol y khopesh de dos manos"""
    C, P = atuendo.vestir("sacerdote")
    P = [p for p in P if p.hueco not in ("armaR", "armaL", "escudo")]
    P = sin_cadenas(C, P)
    for p in P:
        if p.mat == "lino" and p.hueco in ("torso", "cintura") and min(p.col) > 0.3:
            p.col = (0.30, 0.22, 0.13)
            p.roto = 0.16
    cen = C.ojos[:, :3].mean(0)
    x, y, z = C.X.T
    f = np.minimum(np.minimum(cen[1] + 0.055 - y, y - (cen[1] - 0.115)), (z - (cen[2] - 0.055)) * 1.0)
    f = np.where(C.brazo < 0, f, -1)
    P += poner("cabeza", C.cascara(f, 0.007, 2, tapa=0.004).de("oro", ORO))
    for e in C.ojos:
        P.append(pieza(esfera(e[:3] + [0, 0, 0.011], (0.017, 0.0085, 0.011), 14, 8).de("brillo", (0.25, 0.75, 0.95), "head", em=1.0), "cabeza", C))
    P += poner("torso", C.cascara(C.c_torso(C.J["hips"][1] + 0.03, 0.04, -0.03, 0.05), 0.022, 2, tenso=120).de("oro", (0.55, 0.36, 0.13)))
    P[-1].escama = True
    P += usej(C, (ORO, LAPIS, ORO, TURQUESA, ORO), 0.026)
    P.append(piel_de(C, (0.075, 0.050, 0.038), P))
    P[-1].seco = True
    return C, P, khopesh(2.55, (0.72, 0.47, 0.17)), 13500, {}


# ───────────────────────────────────────── seguidores de los dioses: cada uno con su máscara y su oficio


def funde(ps, paso=0.0075, suave=4):
    """une volúmenes en una sola piel"""
    import anomalias as an

    V, F, n = [], [], 0
    for p in ps:
        f = []
        for c in p.F:
            c = tuple(dict.fromkeys(int(i) for i in c))
            f += [(c[0], c[k], c[k + 1]) for k in range(1, len(c) - 1)]
        V.append(np.asarray(p.V, float))
        F.append(np.array(f, int) + n)
        n += len(p.V)
    col = base.limpiar("fundir")
    a, b, _ = an.modif(np.concatenate(V), np.concatenate(F), "REMESH", col, mode="VOXEL", voxel_size=paso, use_smooth_shade=True)
    a, b, _ = an.modif(a, b, "SMOOTH", col, factor=0.55, iterations=suave)
    return Pieza(a, [tuple(f) for f in b])


def el(c, r):
    return esfera((0, 0, 0), r, 22, 14).mover(*c)


def tb(pts, rs, n=12):
    P = curva(pts, max(8, len(pts) * 5))
    return tubo(P, np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(rs)), rs), n)


def testa(C, p, tinte=None):
    if tinte is not None:
        p.tinte = tinte(p.V)
    return pieza(p, "cabeza", C)


def ojos(C, c, col, r=0.013, dz=0.0):
    return [pieza(el(c + [g * 1.0, 0, 0] if False else (c[0] * g, c[1], c[2] + dz), (r, r * 0.85, r)).de("brillo", col, "head", em=1.0), "cabeza", C) for g in (-1, 1)]


def nemes(C, c1, c2=None):
    """paño rayado que cae sobre los hombros"""
    cen = C.ojos[:, :3].mean(0)

    def f(u, v):
        a = 0.95 + u * (TAU - 1.9)
        ab = np.clip(v * 1.5, 0, 1)
        r = 0.112 + 0.055 * ab * np.abs(np.sin(a)) ** 1.5
        cie = np.sin(np.clip(v * 4.5 + 0.12, 0, 1) * np.pi / 2)
        return np.sin(a) * r * cie, cen[1] + 0.135 - 0.36 * v, cen[2] - 0.085 + np.cos(a) * (0.125 + 0.01 * ab) * cie

    k = lamina(f, 50, 22, 0.010).de("nemes", c1, [("head", 0.8), ("neck", 0.2)])
    return pieza(k, "cabeza", C)


def base_devoto(C, falda, largo, collar, pechera=None, brazos=ORO, ancho=0.0, corto=None):
    ca = C.J["hips"][1]
    P = []
    if pechera:
        mat, col, bajo = pechera
        P += poner("torso", C.cascara(C.c_torso(ca - 0.03, bajo, 0.0, 0.06, 0.08), 0.012, 2, tenso=90).de(mat, col))
    P.append(tonel(C, ca + 0.045, ca - largo, 0.158 + ancho, 0.215 + ancho, falda, ondas=13))
    if corto:
        P.append(tonel(C, ca + 0.05, ca - 0.21, 0.166 + ancho, 0.200 + ancho, corto, "esmalte", 11))
        P[-1].escama = True
    P.append(pieza(barril((0, 0, C.J["hips"][2] + 0.004), ca + 0.02, ca + 0.065, 0.192 + ancho, 0.168 + ancho, None, 40, 3, 0.014).de("oro", ORO, "cuerpo"), "cintura", C))
    P += usej(C, collar, 0.012)
    P += poner("manos", C.cascara(C.c_brazo(1.30, 1.92), 0.009, 3, tapa=0.02).de("oro", brazos))
    P += poner("manos", C.cascara(C.c_brazo(0.44, 0.60), 0.008, 3, tapa=9).de("oro", brazos))
    P += poner("pies", atuendo.sandalia(C, "oro", ORO, (0.30, 0.18, 0.09)))
    return P


def disco_solar(z, r=0.13, col=(0.95, 0.42, 0.08)):
    a = np.linspace(0, TAU, 33)
    P = [tubo([(np.sin(t) * r, 0, z + np.cos(t) * r) for t in a], 0.016, 8).de("oro", ORO, "arma"), el((0, 0, z), (r * 0.82, 0.022, r * 0.82)).de("brillo", col, "arma", em=1.0)]
    for i in range(12):
        t = i / 12 * TAU
        P.append(tubo([(np.sin(t) * r * 1.06, 0, z + np.cos(t) * r * 1.06), (np.sin(t) * r * 1.42, 0, z + np.cos(t) * r * 1.42)], [0.013, 0.002], 6).de("oro", ORO, "arma"))
    return P


def ra():
    """Seguidor de Ra: máscara de halcón, lino blanco y báculo con el disco"""
    C = Cuerpo("sacerdote")
    c = C.ojos[:, :3].mean(0)
    P = base_devoto(C, (0.66, 0.58, 0.44), 0.62, (ORO, (0.50, 0.08, 0.02), ORO, LAPIS), corto=(0.62, 0.36, 0.10))
    m = funde([el(c + [0, 0.012, -0.075], (0.088, 0.112, 0.112)), el(c + [0, -0.02, -0.01], (0.066, 0.075, 0.07)), tb([c + [0, 0.005, 0.03], c + [0, 0.0, 0.085], c + [0, -0.035, 0.115], c + [0, -0.070, 0.105]], [0.040, 0.032, 0.018, 0.004]), el(c + [0, -0.12, -0.07], (0.07, 0.07, 0.075))])
    y, z = m.V[:, 1] - c[1], m.V[:, 2] - c[2]
    P.append(testa(C, m.de("pluma", (0.36, 0.21, 0.09), "head")))
    P[-1].tinte = np.where(z > 0.045, 0.22, 1.0) * np.where((y < -0.02) & (y > -0.085) & (np.abs(m.V[:, 0]) > 0.035) & (z < 0.04) & (z > -0.05), 0.15, 1.0) * (0.8 + 0.5 * (ruido(m.V, 60, 2, 3) > 0.5)) * np.where(y < -0.075, 1.8, 1)
    P.append(nemes(C, (0.62, 0.40, 0.12)))
    P += [testa(C, el((g * 0.050, c[1] + 0.012, c[2] + 0.030), (0.014, 0.014, 0.014)).de("brillo", (0.98, 0.55, 0.10), "head", em=1.0)) for g in (-1, 1)]
    P.append(testa(C, el((0, c[1] + 0.215, c[2] - 0.07), (0.095, 0.095, 0.022)).de("brillo", (0.95, 0.40, 0.08), "head", em=0.8)))
    a = np.linspace(0, TAU, 33)
    P.append(testa(C, tubo([(np.sin(t) * 0.100, c[1] + 0.215 + np.cos(t) * 0.100, c[2] - 0.07) for t in a], 0.011, 8).de("oro", ORO, "head")))
    P.append(piel_de(C, (0.22, 0.115, 0.060), P))
    A = [eje_z([(-0.85, 0.001), (-0.84, 0.014), (0.72, 0.0125), (0.76, 0.022), (0.80, 0.012)], 9).de("madera", (0.20, 0.10, 0.04), "arma")] + disco_solar(0.95)
    return C, P, en("wpR", A), 9000, {}


def osiris():
    """Guardián de Osiris: piel verde, corona atef, cayado y escudo alto"""
    C = Cuerpo("sacerdote")
    c = C.ojos[:, :3].mean(0)
    v = (0.045, 0.20, 0.085)
    P = base_devoto(C, (0.60, 0.55, 0.44), 0.50, (ORO, TURQUESA, ORO, (0.05, 0.22, 0.10), ORO), ("oro", (0.42, 0.29, 0.11), 0.05), ancho=0.012, corto=(0.03, 0.16, 0.08))
    P[0].escama = True
    # corona blanca con dos plumas y barba trenzada
    k = funde([tb([c + [0, 0.07, -0.07], c + [0, 0.20, -0.085], c + [0, 0.34, -0.095], c + [0, 0.42, -0.10]], [0.100, 0.092, 0.050, 0.020], 16), el(c + [0, 0.435, -0.10], (0.032, 0.036, 0.032))], 0.008)
    P.append(testa(C, k.de("lino", (0.72, 0.68, 0.58), "head")))
    for g in (-1, 1):
        f = lamina(lambda u, w, g=g: (g * (0.085 + 0.05 * np.sin(w * 2.6)) + (u - 0.5) * 0.075 * np.sin(np.pi * (w * 0.9 + 0.1)) ** 0.5, c[1] + 0.09 + 0.36 * w, c[2] - 0.085 - 0.03 * w), 8, 16, 0.010).de("pluma", (0.05, 0.24, 0.12), "head")
        P.append(testa(C, f))
        P[-1].tinte = np.where(np.sin(f.V[:, 1] * 90) > 0, 1.0, 2.6)
    P.append(testa(C, barril((0, 0, c[2] - 0.078), c[1] + 0.045, c[1] + 0.080, 0.100, 0.108, None, 36, 3, 0.012).de("oro", ORO, "head")))
    P.append(testa(C, tb([c + [0, -0.115, 0.012], c + [0, -0.17, 0.03], c + [0, -0.235, 0.055]], [0.016, 0.015, 0.017], 9).de("laca", (0.02, 0.03, 0.05), "head")))
    P += [testa(C, el(e[:3] + [0, 0, 0.003], (0.0145, 0.0095, 0.0125)).de("brillo", (0.35, 0.95, 0.45), "head", em=1.0)) for e in C.ojos]
    P.append(piel_de(C, v, P))
    A = [eje_z([(-0.75, 0.001), (-0.74, 0.016), (0.62, 0.0145), (0.66, 0.018)], 10).de("esmalte", LAPIS, "arma")]
    A.append(tubo(curva([(0, 0, 0.64), (0, 0, 0.80), (0.05, 0, 0.93), (0.16, 0, 0.95), (0.21, 0, 0.84), (0.17, 0, 0.75)], 22), np.linspace(0.021, 0.011, 22), 9).de("oro", ORO, "arma"))
    A += [eje_z([(z - 0.035, 0.015), (z - 0.03, 0.021), (z + 0.03, 0.021), (z + 0.035, 0.015)], 10).de("oro", ORO, "arma") for z in (0.5, 0.25, 0.0, -0.3)]
    E = escudo_medjay()
    E[0].col = (0.035, 0.16, 0.085)
    E[0].mat = "esmalte"
    E[0].mancha = ((0.55, 0.36, 0.12), 9.0)
    return C, P, en("wpR", A) + E, 9800, {}


def thot():
    """Estudiante de Thot: cabeza de ibis, túnica de escriba y pluma-lanza con la luna"""
    C = Cuerpo("sacerdote")
    c = C.ojos[:, :3].mean(0)
    P = base_devoto(C, (0.50, 0.50, 0.52), 0.70, (LAPIS, ORO, LAPIS, (0.6, 0.6, 0.62)), ("lino", (0.52, 0.52, 0.55), 0.10), corto=LAPIS)
    m = funde([el(c + [0, 0.016, -0.075], (0.080, 0.100, 0.108)), el(c + [0, -0.005, 0.0], (0.052, 0.056, 0.060)), tb([c + [0, 0.004, 0.03], c + [0, -0.004, 0.12], c + [0, -0.050, 0.215], c + [0, -0.130, 0.275], c + [0, -0.205, 0.285]], [0.030, 0.021, 0.0165, 0.012, 0.004], 14), tb([c + [0, -0.05, -0.07], c + [0, -0.17, -0.06]], [0.066, 0.075])], 0.0068, 3)
    y, z = m.V[:, 1] - c[1], m.V[:, 2] - c[2]
    P.append(testa(C, m.de("pluma", (0.055, 0.060, 0.080), "head")))
    P[-1].tinte = np.where(z > 0.045, 0.45, np.where(y < -0.055, 8.5, 1.0)) * (0.8 + 0.5 * (ruido(m.V, 60, 2, 3) > 0.5))
    P += [testa(C, el((g * 0.046, c[1] + 0.018, c[2] + 0.022), (0.012, 0.012, 0.012)).de("brillo", (0.45, 0.75, 1.0), "head", em=1.0)) for g in (-1, 1)]
    a = np.linspace(-2.2, 2.2, 26)
    P.append(testa(C, tubo([(np.sin(t) * 0.115, c[1] + 0.245 - np.cos(t) * 0.115, c[2] - 0.075) for t in a], 0.004 + 0.020 * np.cos(a / 2.2 * np.pi / 2), 9).de("plata", (0.75, 0.78, 0.85), "head")))
    P.append(testa(C, el((0, c[1] + 0.262, c[2] - 0.075), (0.070, 0.070, 0.022)).de("brillo", (0.55, 0.75, 1.0), "head", em=0.7)))
    P.append(testa(C, barril((0, 0, c[2] - 0.076), c[1] + 0.055, c[1] + 0.085, 0.082, 0.098, None, 36, 3, 0.012).de("plata", (0.7, 0.72, 0.8), "head")))
    P.append(piel_de(C, (0.16, 0.085, 0.050), P))
    A = [eje_z([(-0.80, 0.001), (-0.79, 0.012), (0.78, 0.0115), (0.80, 0.016)], 9).de("madera_pintada", (0.04, 0.05, 0.14), "arma")]
    pl = lamina(lambda u, w: ((u - 0.5) * 0.11 * np.sin(np.pi * np.clip(w * 0.92 + 0.08, 0, 1)) ** 0.6, 0.012 * np.cos(u * 6), 0.78 + 0.46 * w), 9, 20, 0.012).de("pluma", (0.60, 0.62, 0.68), "arma")
    pl.tinte = np.where(np.abs(pl.V[:, 0]) < 0.007, 0.25, 1.0) * np.where(np.sin(pl.V[:, 2] * 120) > 0.6, 0.55, 1)
    A.append(pl)
    A.append(el((0, 0, 0.78), (0.030, 0.030, 0.030)).de("brillo", (0.45, 0.70, 1.0), "arma", em=1.0))
    # rollo de papiro en la otra mano
    R = [tubo([(-0.17, 0, 0.0), (0.17, 0, 0.0)], 0.030, 12).de("papel", (0.62, 0.50, 0.30), "arma")] + [tubo([(g * 0.17, 0, 0), (g * 0.205, 0, 0)], [0.036, 0.030], 10).de("oro", ORO, "arma") for g in (-1, 1)]
    return C, P, en("wpR", A) + en("wpL", R), 9400, {}


def bastet():
    """Hija de Bastet: máscara de gata negra, malla ceñida y dos hojas en garra"""
    C = Cuerpo("picaro")
    c = C.ojos[:, :3].mean(0)
    ca = C.J["hips"][1]
    P = poner("torso", C.cascara(C.c_torso(ca - 0.05, 0.09, 0.0, 0.07, 0.09), 0.010, 2, tenso=80).de("cuero", (0.045, 0.030, 0.050)))
    P.append(tonel(C, ca + 0.045, ca - 0.24, 0.150, 0.196, (0.030, 0.026, 0.040), "cuero", 9))
    P.append(pieza(barril((0, 0, C.J["hips"][2] + 0.004), ca + 0.01, ca + 0.06, 0.176, 0.154, None, 40, 3, 0.012).de("oro", ORO, "cuerpo"), "cintura", C))
    P += usej(C, (ORO, TURQUESA, ORO), 0.008)
    P += poner("manos", C.cascara(C.c_brazo(1.10, 1.95), 0.008, 3, tapa=0.02).de("cuero", (0.05, 0.035, 0.05)))
    P += poner("manos", C.cascara(C.c_brazo(0.42, 0.56), 0.007, 3, tapa=9).de("oro", ORO))
    P += poner("pies", atuendo.sandalia(C, "oro", ORO, (0.10, 0.06, 0.06)))
    L = [el(c + [0, 0.012, -0.070], (0.088, 0.104, 0.108)), el(c + [0, -0.045, 0.018], (0.044, 0.034, 0.046)), el(c + [0, -0.115, -0.07], (0.062, 0.06, 0.066))]
    for g in (-1, 1):
        L.append(tb([c + [g * 0.052, 0.070, -0.075], c + [g * 0.068, 0.135, -0.080], c + [g * 0.074, 0.192, -0.085]], [0.040, 0.026, 0.005], 12))
        L.append(el(c + [g * 0.022, -0.055, 0.042], (0.022, 0.018, 0.020)))
    m = funde(L, 0.0065, 3)
    P.append(testa(C, m.de("laca", (0.020, 0.018, 0.026), "head")))
    P += [testa(C, el((g * 0.040, c[1] + 0.006, c[2] + 0.026), (0.020, 0.012, 0.012)).de("brillo", (0.45, 0.95, 0.25), "head", em=1.0)) for g in (-1, 1)]
    P.append(testa(C, el((0, c[1] - 0.036, c[2] + 0.064), (0.009, 0.007, 0.007)).de("oro", ORO, "head")))
    a = np.linspace(0, TAU, 17)
    P.append(testa(C, tubo([(0.075 + 0.006 + np.sin(t) * 0.004, c[1] + 0.115 + np.cos(t) * 0.022, c[2] - 0.075 + np.sin(t) * 0.020) for t in a], 0.005, 6).de("oro", ORO, "head")))
    P.append(testa(C, el((0, c[1] + 0.088, c[2] + 0.018), (0.022, 0.011, 0.012)).de("oro", ORO, "head")))
    # cola
    q = curva([(0, ca - 0.02, C.J["hips"][2] - 0.13), (0.03, ca - 0.20, C.J["hips"][2] - 0.30), (0.10, ca - 0.42, C.J["hips"][2] - 0.36), (0.16, ca - 0.50, C.J["hips"][2] - 0.52)], 18)
    P.append(pieza(tubo(q, np.linspace(0.024, 0.012, 18), 9).de("laca", (0.020, 0.018, 0.026), "hips"), "manto", C))
    P[-1].W = piernas(C, P[-1].V, ca) * 0
    P[-1].W[:, HUESOS.index("hips")] = 1
    P.append(piel_de(C, (0.13, 0.070, 0.042), P))

    def garras():
        A = [eje_z([(-0.06, 0.001), (-0.058, 0.016), (0.05, 0.0145), (0.056, 0.001)], 10, 0.8).de("cuero", (0.10, 0.04, 0.05), "arma")]
        for i in (-1, 0, 1):
            A.append(tubo(curva([(i * 0.030, 0.0, 0.045), (i * 0.040, 0.012, 0.18), (i * 0.046, -0.012, 0.32), (i * 0.044, -0.075, 0.42)], 16), np.linspace(0.013, 0.002, 16), 7, 0.45).de("acero", (0.70, 0.72, 0.76), "arma", angulo=30))
        A.append(tubo([(-0.05, 0, 0.05), (0.05, 0, 0.05)], 0.014, 8).de("oro", ORO, "arma"))
        return A

    return C, P, en("wpR", garras()) + en("wpL", garras()), 9000, {}


def anubis():
    """Pesador de Anubis: chacal negro y dorado que carga la balanza"""
    C, P = atuendo.vestir("sacerdote_2")
    P = [p for p in P if not hasattr(p, "cad") and p.hueco not in ("armaR", "armaL", "escudo")]
    ca = C.J["hips"][1]
    P.append(tonel(C, ca + 0.045, ca - 0.46, 0.160, 0.225, (0.045, 0.036, 0.045), ondas=12))
    P.append(tonel(C, ca + 0.05, ca - 0.22, 0.168, 0.205, (0.50, 0.33, 0.12), "oro", 12))
    P[-1].escama = True
    P += usej(C, (ORO, (0.03, 0.03, 0.04), ORO, LAPIS), 0.010)
    P.append(piel_de(C, (0.040, 0.030, 0.034), P))
    A = [eje_z([(-0.80, 0.001), (-0.79, 0.018), (0.90, 0.0155), (0.94, 0.026), (0.98, 0.012)], 10).de("hierro", (0.20, 0.18, 0.18), "arma")]
    A.append(tubo([(-0.34, 0, 0.88), (0, 0, 0.92), (0.34, 0, 0.88)], [0.012, 0.020, 0.012], 8).de("oro", ORO, "arma"))
    for g in (-1, 1):
        for k in range(3):
            t = k / 3 * TAU
            A.append(tubo([(g * 0.33, 0, 0.88), (g * 0.33 + np.sin(t) * 0.085, np.cos(t) * 0.085, 0.66)], 0.0045, 5).de("oro", ORO, "arma"))
        A.append(el((g * 0.33, 0, 0.645), (0.105, 0.105, 0.026)).de("oro", ORO, "arma"))
    A.append(el((-0.33, 0, 0.695), (0.045, 0.045, 0.052)).de("brillo", (0.90, 0.10, 0.06), "arma", em=1.0))
    A.append(el((0, 0, 1.0), (0.036, 0.036, 0.05)).de("oro", ORO, "arma"))
    return C, P, en("wpR", A), 9600, {}


def neit():
    """Arquera de Neit: corona roja, tejidos cruzados y arco"""
    C = Cuerpo("cazador")
    c = C.ojos[:, :3].mean(0)
    rojo = (0.36, 0.035, 0.028)
    P = base_devoto(C, (0.58, 0.48, 0.34), 0.44, (ORO, (0.36, 0.035, 0.028), ORO), ("lino", rojo, 0.085), corto=(0.30, 0.05, 0.03))
    k = funde([tb([c + [0, 0.045, -0.072], c + [0, 0.115, -0.080]], [0.100, 0.112], 18), tb([c + [0, 0.10, -0.135], c + [0, 0.24, -0.165], c + [0, 0.34, -0.18]], [0.060, 0.036, 0.022], 12)], 0.0075, 3)
    P.append(testa(C, k.de("laca", rojo, "head")))
    P.append(testa(C, tubo(curva([c + [0, 0.12, -0.02], c + [0, 0.20, 0.03], c + [0, 0.27, 0.08], c + [0, 0.30, 0.14], c + [0, 0.25, 0.16], c + [0, 0.225, 0.12]], 22), np.linspace(0.011, 0.007, 22), 8).de("oro", ORO, "head")))
    P.append(testa(C, barril((0, 0, c[2] - 0.076), c[1] + 0.036, c[1] + 0.062, 0.100, 0.108, None, 36, 3, 0.012).de("oro", ORO, "head")))
    pe = [el(c + [0, 0.045, -0.105], (0.098, 0.10, 0.100))]
    for i in range(13):
        t = np.interp(i, [0, 12], [1.25, TAU - 1.25])
        d = np.array([np.sin(t), 0, np.cos(t)])
        q = c + [0, 0.05, -0.09] + d * 0.085
        pe.append(tb([q, q + d * 0.028 + [0, -0.10, 0], q + d * 0.030 + [0, -0.235, 0]], [0.026, 0.026, 0.018], 8))
    P.append(testa(C, funde(pe, 0.008, 2).de("pelo", (0.018, 0.014, 0.016), "head")))
    P.append(piel_de(C, (0.27, 0.145, 0.078), P))
    return C, P, [], 8800, {"arco": True}


def hijo():
    """Hijo de Sobek: hombre cocodrilo con maza dentada"""
    C = Cuerpo("guerrero")
    c = C.ojos[:, :3].mean(0)
    v = (0.060, 0.115, 0.055)
    P = base_devoto(C, (0.48, 0.38, 0.22), 0.40, (ORO, TURQUESA, ORO), ancho=0.014, corto=(0.04, 0.20, 0.17))
    L = [el(c + [0, 0.012, -0.075], (0.105, 0.105, 0.120)), tb([c + [0, 0.006, -0.01], c + [0, -0.004, 0.13], c + [0, -0.022, 0.27]], [0.082, 0.060, 0.040], 14), el(c + [0, -0.012, 0.275], (0.046, 0.030, 0.038)), tb([c + [0, -0.075, -0.03], c + [0, -0.062, 0.11], c + [0, -0.058, 0.255]], [0.058, 0.042, 0.026], 12), el(c + [0, -0.10, -0.08], (0.115, 0.085, 0.11))]
    for g in (-1, 1):
        L += [el(c + [g * 0.055, 0.062, 0.018], (0.034, 0.030, 0.044)), el(c + [g * 0.020, 0.018, 0.290], (0.015, 0.013, 0.018))]
    m = funde(L, 0.0075, 2)
    y, z = m.V[:, 1] - c[1], m.V[:, 2] - c[2]
    P.append(testa(C, m.de("cuero", v, "head")))
    P[-1].escama = True
    P[-1].tinte = np.where(y < -0.058, 2.8, 1.0)
    for g in (-1, 1):
        P.append(testa(C, el((g * 0.066, c[1] + 0.074, c[2] + 0.034), (0.017, 0.015, 0.020)).de("brillo", (0.95, 0.75, 0.15), "head", em=1.0)))
        for i in range(8):
            t = i / 7
            w = np.interp(t, [0, 1], [0.064, 0.036])
            q = np.array([g * w, c[1] - 0.030 - 0.012 * t, c[2] + 0.06 + 0.21 * t])
            P.append(testa(C, tubo([q, q + [g * 0.004, -0.030, 0.003]], [0.0085, 0.001], 5).de("hueso", (0.62, 0.54, 0.40), "head")))
    for i in range(7):
        q = np.array([0, c[1] + 0.10 - 0.055 * i, c[2] - 0.17 - 0.012 * np.sin(i * 0.6)])
        b = "head" if i < 2 else "chest"
        for g in (-1, 1):
            p = tubo([q + [g * 0.03, 0, 0.02], q + [g * 0.045, 0.025, -0.045]], [0.026, 0.003], 6).de("asta", (0.045, 0.07, 0.035), b)
            P.append(pieza(p, "manto", C))
    q = curva([(0, C.J["hips"][1] - 0.02, C.J["hips"][2] - 0.12), (0, C.J["hips"][1] - 0.22, C.J["hips"][2] - 0.36), (0, C.J["hips"][1] - 0.48, C.J["hips"][2] - 0.60), (0.04, C.J["hips"][1] - 0.62, C.J["hips"][2] - 0.86)], 22)
    P.append(pieza(tubo(q, np.linspace(0.085, 0.012, 22), 12, 1.15).de("cuero", v, "hips"), "manto", C))
    P[-1].escama = True
    P[-1].W = np.zeros((len(P[-1].V), len(HUESOS)))
    P[-1].W[:, HUESOS.index("hips")] = 1
    s = piel_de(C, v, P)
    s.escama = True
    s.tinte = 1 + 2.0 * sm(0.4, 0.9, C.normales(C.X)[:, 2]) * (C.brazo < 0.1) * (C.X[:, 1] < c[1] - 0.12)
    P.append(s)
    A = [eje_z([(-0.40, 0.001), (-0.39, 0.024), (-0.34, 0.017), (0.30, 0.019), (0.34, 0.030)], 10).de("madera", (0.16, 0.09, 0.05), "arma")]
    A.append(funde([tb([(0, 0, 0.30), (0, 0, 0.62), (0, 0, 0.92)], [0.034, 0.066, 0.078], 14), el((0, 0, 0.93), (0.080, 0.080, 0.06))], 0.010, 2).de("madera", (0.10, 0.055, 0.035), "arma"))
    for i in range(5):
        for k in range(6):
            t = k / 6 * TAU + i * 0.5
            z = 0.50 + 0.105 * i
            r = np.interp(z, [0.30, 0.62, 0.92], [0.034, 0.066, 0.078])
            d = np.array([np.sin(t), np.cos(t), 0.0])
            A.append(tubo([d * r * 0.8 + [0, 0, z], d * (r + 0.055) + [0, 0, z + 0.012]], [0.017, 0.002], 6).de("hueso", (0.60, 0.52, 0.38), "arma"))
    A += [eje_z([(z - 0.02, 0.028), (z - 0.015, 0.038), (z + 0.015, 0.038), (z + 0.02, 0.028)], 12).de("oro", ORO, "arma") for z in (0.34, 0.40)]
    return C, P, en("wpR", A), 10200, {}


# ───────────────────────────────────────── aligerar, pintar y guardar

RUG = {k: v["rug"] for k, v in materiales.M.items()}
MET = {k: v.get("metal", 0.0) for k, v in materiales.M.items()}


def color(p, V):
    """color del material con sus variaciones, por vértice"""
    c = np.tile(np.array(p.col, float), (len(V), 1))
    n = ruido(V, 26, 3, 2)
    v = materiales.M[p.mat]["var"]
    c *= (1 + v * 2.2 * (n - n.mean()))[:, None]
    if getattr(p, "tinte", None) is not None:
        c *= p.tinte[:, None]
    if getattr(p, "mancha", None):
        q, e = p.mancha
        m = sm(0.50, 0.56, ruido(V, e, 2, 8))[:, None]
        c = c * (1 - m) + np.array(q) * m
    if p.mat == "nemes":  # rayado
        k = np.sin((V[:, 1] * 1.0 - 0.6 * np.abs(V[:, 0])) * 190) > 0.1
        c = np.where(k[:, None], c, np.array([0.03, 0.06, 0.20]) if p.col[2] < 0.2 and p.col[0] > 0.4 else c * 0.35)
    if getattr(p, "escama", False):
        a = np.arctan2(V[:, 0], V[:, 2])
        k = np.abs(np.sin(V[:, 1] * 95) * np.sin(a * 13 + np.floor(V[:, 1] * 95 / np.pi) * np.pi / 2))
        c *= (0.55 + 0.75 * k)[:, None]
    if getattr(p, "seco", False):
        c *= (0.6 + 0.8 * sm(0.4, 0.6, ruido(V, 40, 3, 4)))[:, None]
    return np.clip(c, 0, 1)


def aligera(p, meta, limpio):
    """colapsa aristas conservando la silueta"""
    o = base.malla("q", p.V, p.F, limpio)
    me = o.data
    nt = sum(len(f) - 2 for f in p.F)
    if nt > meta:
        m = o.modifiers.new("d", "DECIMATE")
        m.ratio = meta / nt
        m.use_collapse_triangulate = True
        q = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    else:
        q = me
    q.calc_loop_triangles()
    V = np.zeros(len(q.vertices) * 3, "f")
    q.vertices.foreach_get("co", V)
    F = np.zeros(len(q.loop_triangles) * 3, "i")
    q.loop_triangles.foreach_get("vertices", F)
    V, F = base.a_juego(V.reshape(-1, 3)), F.reshape(-1, 3)
    bpy.data.objects.remove(o, do_unlink=True)
    return V, F


def normales(V, F, corte=42):
    """suaves, salvo en los cantos vivos: ahí el vértice se parte"""
    a = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    fn = a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-12)
    N = np.zeros((len(F), 3, 3))
    por = [[] for _ in V]
    for i, f in enumerate(F):
        for k in range(3):
            por[f[k]].append((i, k))
    c = np.cos(np.radians(corte))
    for q in por:
        if not q:
            continue
        i = np.array([z[0] for z in q])
        g = fn[i] @ fn[i].T > c
        s = g @ a[i]
        s /= np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-12)
        for (ii, k), n in zip(q, s):
            N[ii, k] = n
    return N


def sombra(V, N, arbol, n=40, largo=0.22):
    from mathutils import Vector

    rng = np.random.default_rng(1)
    D = unit(rng.normal(size=(n, 3)))
    out = np.zeros(len(V))
    for i, (v, m) in enumerate(zip(V, N)):
        d = np.where((D @ m)[:, None] < 0, -D, D)
        o = v + m * 0.004
        h = 0.0
        for q in d:
            r = arbol.ray_cast(Vector(o), Vector(q), largo)
            if r[3] is not None:
                h += 1 - r[3] / largo * 0.6
        out[i] = 1 - h / n
    return out


def b64(a):
    return base64.b64encode(a.tobytes()).decode()


def guardar(nom, C, P, armas, meta, op):
    from mathutils.bvhtree import BVHTree

    col = base.limpiar("moradores")
    B = base.BONES
    J2 = getattr(C, "J2", C.J)  # reposo final, si el cuerpo se llevó a otras medidas
    rest = {b: J2[b].round(4).tolist() for b in B}
    bones = list(B)
    ext = {}
    for q in armas:
        b = q.hueso_arma
        if b not in ext:
            s = b[-1]
            ext[b] = J2["laL"] * 0.25 + J2["haL"] * 0.75 if b == "shd" else J2["ha" + s] + unit(J2["ha" + s] - J2["la" + s]) * 0.07
            bones.append(b)
    area = lambda p: sum(np.linalg.norm(np.cross(p.V[f[1]] - p.V[f[0]], p.V[f[2]] - p.V[f[0]])) for f in p.F)
    todas = P + armas
    peso = np.array([area(p) ** 0.72 * (1.7 if p.hueco == "cabeza" else 1) if p not in armas else 0.5 * area(p) ** 0.72 for p in P] + [area(p) ** 0.72 * 0.8 for p in armas])
    peso /= peso.sum()
    grupos = {}
    for p, w in zip(todas, peso):
        arma = p in armas
        V0 = p.V + (ext[p.hueso_arma] if arma else 0)
        q = Pieza(V0, p.F)
        nt = sum(len(f) - 2 for f in p.F)
        # `entero`: lo de caras planas no se recorta, que perdería el canto
        V, F = aligera(q, 10**9 if op.get("entero") and (nt < 1500 or getattr(p, "entera", False)) else max(40, int(meta * 1.75 * w)), col)
        ok = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) > 1e-9
        F = F[ok]
        if getattr(p, "roto", 0):  # bajos comidos por el tiempo
            y = V[F].mean(1)
            k = ruido(y, 13, 2, 11) - 0.5 + (y[:, 1] - V[:, 1].min()) / max(np.ptp(V[:, 1]), 1e-6) * 0.9
            F = F[k > p.roto]
        from scipy.spatial import cKDTree

        ref = getattr(p, "rest", None)
        i = cKDTree(V0).query(V)[1]
        if arma:
            W = np.zeros((len(V), len(bones)))
            W[:, bones.index(p.hueso_arma)] = 1
        else:
            g = atuendo.gemelo(ref if ref is not None else V0, p.W, C.J)[i]
            W = np.zeros((len(V), len(bones)))
            for j, b in enumerate(HUESOS):
                d = b if b in B else ("la" if b[:2] == "fw" else "ha") + b[-1]
                W[:, bones.index(d)] += g[:, j]
        c = color(Pieza(V, []).de(p.mat, p.col, "x") if False else _con(p, i), V)
        N = normales(V, F, 30 if arma else 46)
        em = p.em if getattr(p, "emv", None) is None else p.emv[i]
        grupos.setdefault(getattr(p, "grupo", None) or ("weapon" if arma and p.hueso_arma != "shd" else "shield" if arma else {"cuerpo": "body", "cabeza": "head"}.get(p.hueco, "gear")), []).append((V, F, N, W, c, RUG[p.mat], MET[p.mat], em))
    # sombra propia: todas las piezas a la vez
    VV, FF, n = [], [], 0
    for g in grupos.values():
        for V, F, *_ in g:
            VV.append(V)
            FF.append(F + n)
            n += len(V)
    arbol = BVHTree.FromPolygons(np.concatenate(VV).tolist(), np.concatenate(FF).tolist())
    parts, tot = [], 0
    for g, L in grupos.items():
        Q = []
        for V, F, N, W, c, ru, me, em in L:
            v = F.ravel()
            Q.append(np.c_[V[v], N.reshape(-1, 3), W[v], c[v], np.full(len(v), ru), np.full(len(v), me), np.full(len(v), em) if np.isscalar(em) else np.asarray(em)[v]])
        Q = np.concatenate(Q)
        k = np.c_[np.round(Q[:, :3] * 2e4), np.round(Q[:, 3:6] * 24)].astype(int)
        _, ini, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
        Q, idx = Q[ini], inv.ravel()
        nb = len(bones)
        V, N, W, c, r = Q[:, :3], Q[:, 3:6], Q[:, 6 : 6 + nb], Q[:, 6 + nb : 9 + nb], Q[:, 9 + nb :]
        ao = sombra(V, N, arbol)
        c = c * (0.22 + 0.78 * np.clip(ao, 0, 1) ** 1.35)[:, None]
        r[:, 0] = np.clip(r[:, 0] + 0.10 * (ruido(V, 30, 2, 9) - 0.5), 0.08, 1)
        r[:, 1] *= 0.4 + 0.6 * np.clip(ao, 0, 1)
        o = np.argsort(-W, 1)[:, :4]
        w = np.take_along_axis(W, o, 1)
        w = np.round(w / np.maximum(w.sum(1, keepdims=True), 1e-9) * 255).astype(int)
        w[:, 0] += 255 - w.sum(1)
        lo, hi = V.min(0), V.max(0)
        parts.append(
            dict(
                name=g, n=len(V), lo=lo.round(5).tolist(), hi=hi.round(5).tolist(),
                pos=b64(np.round((V - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype("<u2")),
                nor=b64(np.clip(np.round(N * 127), -127, 127).astype("i1")),
                si=b64(np.where(w > 0, o, 0).astype("u1")), sw=b64(np.clip(w, 0, 255).astype("u1")),
                col=b64(np.round(np.sqrt(np.clip(c, 0, 1)) * 255).astype("u1")), rme=b64(np.round(np.clip(r, 0, 1) * 255).astype("u1")),
                idx=b64(idx.astype("<u2")),
            )
        )
        tot += len(V)
    print("   ", nom, tot, "vértices", sum(len(base64.b64decode(p["idx"])) // 6 for p in parts), "triángulos", [(p["name"], p["n"]) for p in parts])
    if op.get("arco"):
        arco(C, rest, bones, parts)
    return dict(rest=rest, bones=bones, parts=parts)


def _con(p, i):
    q = Pieza(np.zeros((0, 3)), []).de(p.mat, p.col, "x")
    for k in ("tinte",):
        if getattr(p, k, None) is not None:
            setattr(q, k, getattr(p, k)[i])
    for k in ("mancha", "escama", "seco"):
        if hasattr(p, k):
            setattr(q, k, getattr(p, k))
    return q


def arco(C, rest, bones, parts):
    """arco, cuerda y flecha son los del arquero de la cripta, movidos a la mano nueva"""
    D = base.modulo("src/data/enemies-data.js")["ENEMIES"]["archer"]
    r0 = {**base.REST, **D["rest"]}
    L0, H0 = np.array(r0["laL"]), np.array(r0["haL"])
    wp0 = H0 + unit(H0 - L0) * 0.07
    wp1 = C.J["haL"] + unit(C.J["haL"] - C.J["laL"]) * 0.07
    d = wp1 - wp0
    ex = [b for b in D["bones"] if b not in base.BONES]
    for b in ex:
        bones.append(b)
        if b in D["rest"]:
            rest[b] = (np.array(D["rest"][b]) + d).round(5).tolist()
    for p in D["parts"]:
        si, sw = base.b64(p["si"], "u1").reshape(-1, 4), base.b64(p["sw"], "u1").reshape(-1, 4)
        dom = {D["bones"][i] for i in si[np.arange(len(si)), sw.argmax(1)]}
        if not dom <= set(ex):
            continue
        q = dict(p)
        mapa = np.array([bones.index(b) for b in D["bones"]])
        q["si"] = b64(mapa[si].astype("u1"))
        q["lo"], q["hi"] = (np.array(p["lo"]) + d).tolist(), (np.array(p["hi"]) + d).tolist()
        print("    pieza del arquero:", p["name"], dom)
        parts.append(q)


if __name__ == "__main__":
    base.RAIZ = RAIZ
    bpy.ops.wm.read_factory_settings(use_empty=True)
    quien = sys.argv[1:] or ["ra", "osiris", "thot", "bastet", "anubis", "neit", "hijo", "faraon"]
    D = {}
    if os.path.exists(SALIDA):
        D = base.modulo("src/data/egipto-data.js").get("EGIPTO", {})
    for n in quien:
        D[n] = guardar(n, *globals()[n]())
    D = {n: D[n] for n in D if n in ("ra", "osiris", "thot", "bastet", "anubis", "neit", "hijo", "faraon")}
    with open(SALIDA, "w") as f:
        f.write("export const EGIPTO=" + json.dumps(D, separators=(",", ":")) + ";\n")
    print("OK", os.path.getsize(SALIDA) // 1024, "KB")
    _ = (HB, HUESO, extruir)
