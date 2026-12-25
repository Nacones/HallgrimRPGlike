"""Moradores de la mazmorra de arena: se visten con las mismas prendas de los campeones, se aligeran y se guardan
como malla con color por vértice, que es lo que dibuja el juego para los enemigos comunes.

    HUMANO=… python3 tools/blender/enemigos.py [momia medjay ureo setita faraon]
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
    rest = {b: C.J[b].round(4).tolist() for b in B}
    bones = list(B)
    ext = {}
    for q in armas:
        b = q.hueso_arma
        if b not in ext:
            s = b[-1]
            ext[b] = C.J["laL"] * 0.25 + C.J["haL"] * 0.75 if b == "shd" else C.J["ha" + s] + unit(C.J["ha" + s] - C.J["la" + s]) * 0.07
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
        V, F = aligera(q, max(40, int(meta * 1.75 * w)), col)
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
        grupos.setdefault("weapon" if arma and p.hueso_arma != "shd" else "shield" if arma else {"cuerpo": "body", "cabeza": "head"}.get(p.hueco, "gear"), []).append((V, F, N, W, c, RUG[p.mat], MET[p.mat], p.em))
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
            Q.append(np.c_[V[v], N.reshape(-1, 3), W[v], c[v], np.tile([ru, me, em], (len(v), 1))])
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
    quien = sys.argv[1:] or ["momia", "medjay", "ureo", "setita", "faraon"]
    D = {}
    if os.path.exists(SALIDA):
        D = base.modulo("src/data/egipto-data.js").get("EGIPTO", {})
    for n in quien:
        D[n] = guardar(n, *globals()[n]())
    with open(SALIDA, "w") as f:
        f.write("export const EGIPTO=" + json.dumps(D, separators=(",", ":")) + ";\n")
    print("OK", os.path.getsize(SALIDA) // 1024, "KB")
    _ = (HB, HUESO, extruir)
