"""Piedra tallada de la mazmorra de arena: colosos, chacales, cobras y capiteles. Solo geometría: el color y la textura los pone el juego.

    HUMANO=… python3 tools/blender/utileria.py   → src/data/egipto-piezas.js
"""

import base64
import json
import os
import sys

import bpy
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import atuendo
import base
import enemigos as en
from atuendo import HUESOS, TAU, sm
from esculturas import cone, corta, ell, espejo, malla, une
from piezas import Pieza, curva, disco, extruir, lamina, torno, tubo, unit, vec

RAIZ = os.path.join(AQUI, "..", "..")
PADRE = {"spine": "hips", "chest": "spine", "neck": "chest", "head": "neck"}
for _s in "RL":
    PADRE.update({"sh" + _s: "chest", "ua" + _s: "sh" + _s, "la" + _s: "ua" + _s, "ha" + _s: "la" + _s, "ul" + _s: "hips", "ll" + _s: "ul" + _s, "ft" + _s: "ll" + _s})


def rot(eje, a):
    e = unit(eje)
    K = np.array([[0, -e[2], e[1]], [e[2], 0, -e[0]], [-e[1], e[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def posar(C, P, giros):
    """dobla las articulaciones del cuerpo vestido: {hueso: [(eje, ángulo), …]}"""
    M = {}

    def m(b):
        if b in M:
            return M[b]
        if b not in PADRE and b != "hips":  # dedos y gemelos siguen a su mano o antebrazo
            q = ("la" if b[:2] == "fw" else "ha") + b[-1]
            return m(q)
        R0, t0 = m(PADRE[b]) if b in PADRE else (np.eye(3), np.zeros(3))
        R = np.eye(3)
        for e, a in giros.get(b, ()):
            R = rot(e, a) @ R
        J = C.J[b]
        M[b] = (R0 @ R, t0 + R0 @ (J - R @ J))
        return M[b]

    for p in P:
        W = p.W[:, : len(HUESOS)]
        V = np.zeros_like(p.V)
        for j, b in enumerate(HUESOS):
            w = W[:, j]
            if w.max() <= 0:
                continue
            R, t = m(b)
            V += w[:, None] * (p.V @ R.T + t)
        p.V = V / np.maximum(W.sum(1, keepdims=True), 1e-9)
    return P


def junta(P, meta, suaviza=0):
    """une las piezas en una sola malla ligera"""
    col = base.limpiar("utileria")
    area = lambda p: sum(np.linalg.norm(np.cross(p.V[f[1]] - p.V[f[0]], p.V[f[2]] - p.V[f[0]])) for f in p.F) ** 0.75
    w = np.array([area(p) for p in P])
    w /= w.sum()
    VV, FF, n = [], [], 0
    for p, k in zip(P, w):
        V, F = en.aligera(p, max(24, int(meta * k)), col)
        VV.append(V)
        FF.append(F + n)
        n += len(V)
    return np.concatenate(VV), np.concatenate(FF)


def sedente():
    """rey sentado con las manos en los muslos"""
    C, P = atuendo.vestir("sacerdote")
    P = [p for p in P if not hasattr(p, "cad") and p.hueco not in ("armaR", "armaL", "escudo", "manto")]
    P.append(en.piel_de(C, (1, 1, 1), P))
    ca = C.J["hips"][1]
    P.append(en.tonel(C, ca + 0.05, ca - 0.36, 0.165, 0.20, (1, 1, 1), ondas=16))
    X = (1, 0, 0)
    g = {}
    for s, k in (("L", 1), ("R", -1)):
        g["ul" + s] = [(X, -1.52), ((0, 1, 0), 0.03 * k)]
        g["ll" + s] = [(X, 1.52)]
        g["ua" + s] = [((0, 0, 1), -0.70 * k), (X, -0.10)]
        g["la" + s] = [((0, 0, 1), -0.10 * k), (X, -1.18), ((0, 1, 0), -0.10 * k)]
        g["ha" + s] = [(X, 0.25)]
    posar(C, P, g)
    y = min(p.V[:, 1].min() for p in P)
    for p in P:
        p.V = p.V - [0, y, 0]
    ya = y
    h = C.J["hips"][1] - ya
    z = C.J["hips"][2]
    caja = lambda x0, x1, y0, y1, z0, z1: extruir([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z1 - z0, 0.012).mover(0, 0, z0)
    P += [caja(-0.34, 0.34, 0.0, h - 0.10, z - 0.40, z + 0.24), caja(-0.34, 0.34, h - 0.12, h + 0.42, z - 0.44, z - 0.27), caja(-0.40, 0.40, -0.14, 0.02, z - 0.48, z + 0.78)]
    return junta(P, 9500)


def guardian():
    """chacal en pie, brazos caídos y lanza al frente"""
    C, P = atuendo.vestir("sacerdote_2")
    P = [p for p in P if not hasattr(p, "cad") and p.hueco not in ("armaR", "armaL", "escudo", "manto")]
    ca = C.J["hips"][1]
    P.append(en.tonel(C, ca + 0.045, ca - 0.40, 0.160, 0.215, (1, 1, 1), ondas=14))
    P.append(en.piel_de(C, (1, 1, 1), P))
    g = {"ulL": [((1, 0, 0), -0.26)], "llL": [((1, 0, 0), 0.10)], "ulR": [((1, 0, 0), 0.12)]}
    for s, k in (("L", 1), ("R", -1)):
        g["ua" + s] = [((0, 0, 1), -0.72 * k)]
        g["la" + s] = [((0, 0, 1), -0.06 * k), ((1, 0, 0), -0.12 if s == "L" else -1.35)]
    posar(C, P, g)
    y = min(p.V[:, 1].min() for p in P)
    for p in P:
        p.V = p.V - [0, y, 0]
    P.append(tubo([(-0.30, 0.0, 0.33), (-0.30, 2.15, 0.33)], 0.016, 8))
    P.append(extruir([(-0.05, 0), (0, -0.08), (0.05, 0), (0, 0.26)], 0.014, 0.005).mover(-0.30, 2.18, 0.323))
    P.append(extruir([(-0.36, -0.14), (0.36, -0.14), (0.36, 0.0), (-0.36, 0.0)], 0.95, 0.02).mover(0, 0, -0.42))
    return junta(P, 8000)


def cabeza_caida():
    """cabeza de coloso, partida por el cuello"""
    C, P = atuendo.vestir("sacerdote")
    P = [p for p in P if p.hueco == "cabeza"]
    q = en.piel_de(C, (1, 1, 1))
    y0 = C.J["neck"][1] - 0.02
    q.F = [f for f in q.F if q.V[list(f)][:, 1].min() > y0 and np.abs(q.V[list(f)][:, 0]).max() < 0.2]
    u = sorted({i for f in q.F for i in f})
    re = {a: i for i, a in enumerate(u)}
    q = Pieza(q.V[u], [tuple(re[i] for i in f) for f in q.F])
    P = [Pieza(p.V, p.F) for p in P] + [q]
    for e in C.ojos:
        P.append(disco(0.013, 0.006, 14).girar((1, 0, 0), np.pi / 2).mover(*(e[:3] + [0, 0, 0.006])))
    c = C.J["head"]
    for p in P:
        p.V = p.V - c
    return junta(P, 6000)


def chacal():
    """Anubis tendido sobre su arca, orejas en alto"""
    f = une(
        [
            ell((0, 0.34, -0.10), (0.20, 0.20, 0.52)), ell((0, 0.40, 0.34), (0.17, 0.24, 0.22)), espejo(ell((0.15, 0.26, -0.48), (0.11, 0.21, 0.25))),
            cone((0, 0.48, 0.40), (0, 0.92, 0.50), 0.13, 0.095), ell((0, 0.99, 0.55), (0.105, 0.10, 0.13)), cone((0, 0.96, 0.62), (0, 0.90, 0.90), 0.066, 0.034),
            espejo(cone((0.11, 0.28, 0.36), (0.12, 0.075, 0.46), 0.085, 0.062)), espejo(cone((0.12, 0.07, 0.46), (0.12, 0.055, 0.98), 0.062, 0.050)), espejo(ell((0.12, 0.055, 1.02), (0.060, 0.050, 0.090))),
            espejo(cone((0.20, 0.07, -0.55), (0.21, 0.055, -0.12), 0.060, 0.050)),
        ],
        0.055,
    )
    oreja = espejo(une([cone((0.052, 1.06, 0.50), (0.078, 1.24, 0.47), 0.040, 0.026), cone((0.078, 1.24, 0.47), (0.080, 1.37, 0.46), 0.026, 0.006)], 0.02))
    cola = une([cone((0, 0.30, -0.66), (0.02, 0.12, -0.84), 0.050, 0.045), cone((0.02, 0.12, -0.84), (0.04, -0.28, -0.86), 0.045, 0.062)], 0.03)
    V, F = malla(une([f, oreja, cola], 0.018), (-0.40, -0.40, -1.0), (0.40, 1.45, 1.20), 0.021, 5200)
    P = [Pieza(V, [tuple(q) for q in F])]
    P.append(torno([(0.118, -0.045), (0.140, -0.030), (0.140, 0.030), (0.112, 0.045)], 26).girar((1, 0, 0), 0.22).mover(0, 0.62, 0.43))
    return junta(P, 5200)


def cobra():
    """ureo erguido con la capucha abierta: escupe fuego en el corredor"""
    t = np.linspace(0, 1, 44)
    a = t * TAU * 1.6
    r = 0.34 * (1 - 0.35 * t)
    cuerpo = np.c_[np.sin(a) * r, 0.085 + 0.13 * t, np.cos(a) * r - 0.06]
    P = [tubo(cuerpo, np.r_[np.linspace(0.02, 0.085, 10), np.full(34, 0.088)], 12)]
    fin = cuerpo[-1]
    alto = curva([fin, fin * [0.4, 1, 0.4] + [0, 0.20, 0.02], (0, 0.62, -0.10), (0, 1.00, -0.02), (0, 1.26, 0.02), (0, 1.36, 0.14), (0, 1.31, 0.30)], 34)
    rr = np.r_[np.linspace(0.088, 0.080, 14), np.linspace(0.080, 0.072, 10), [0.074, 0.080, 0.086, 0.088, 0.086, 0.080, 0.068, 0.052, 0.034, 0.012]]
    P.append(tubo(alto, rr, 14))

    def cap(u, v):
        s = np.sin(np.clip(v, 0, 1) * np.pi) ** 0.8
        x = (u - 0.5) * 2
        return x * 0.29 * s, 0.56 + 0.72 * v, -0.055 + 0.10 * v + 0.085 * (1 - x * x) * s - 0.05 * x * x * s

    P.append(lamina(cap, 17, 22, 0.030))
    for k in range(7):
        y = 0.66 + k * 0.075
        P.append(tubo([(-0.085, y, 0.045 + 0.09 * (y - 0.56)), (0, y - 0.012, 0.072 + 0.09 * (y - 0.56)), (0.085, y, 0.045 + 0.09 * (y - 0.56))], 0.012, 6))
    P.append(disco(0.15, 0.045, 30).girar((1, 0, 0), np.pi / 2).mover(0, 1.60, 0.08))
    return junta(P, 4200)


def capitel():
    """papiro abierto: lóbulos en dos hileras; radio 1 en el fuste"""
    n, m = 64, 20

    def f(u, v):
        a = u * TAU
        g = 1.0 + 0.95 * v**2.2
        lob = 0.075 * v * np.abs(np.cos(a * 8)) + 0.05 * (1 - v) * np.abs(np.cos(a * 8 + 0.3))
        r = g + lob
        return np.sin(a) * r, v * 1.7 - 0.12 * v**6 * np.abs(np.cos(a * 8)), np.cos(a) * r

    P = [lamina(f, n + 1, m, 0.05)]
    for k in range(5):
        P.append(torno([(0.99, -0.13 * k - 0.10), (1.07, -0.13 * k - 0.085), (1.07, -0.13 * k - 0.025), (0.99, -0.13 * k - 0.01)], 40))
    for i in range(16):  # hojas al pie de la flor
        a = i * TAU / 16
        d = vec(np.sin(a), 0, np.cos(a))
        s = vec(np.cos(a), 0, -np.sin(a))
        L = [d * 1.05, d * 1.09 + [0, 0.40, 0], d * 1.22 + [0, 0.80, 0]]
        q = tubo(curva(L, 7), [0.10, 0.14, 0.15, 0.13, 0.10, 0.06, 0.01], 6, 0.28, arriba=tuple(s))
        P.append(q)
    return junta(P, 4200)


def escarabajo():
    """Jepri con el sol entre las patas; se talla en dinteles y sellos"""
    f = une([ell((0, 0.10, -0.12), (0.30, 0.17, 0.36)), ell((0, 0.11, 0.24), (0.25, 0.14, 0.13)), ell((0, 0.08, 0.40), (0.13, 0.08, 0.09))], 0.03)
    f = corta(f, une([ell((0, 0.27, -0.14), (0.010, 0.05, 0.38)), ell((0, 0.24, 0.13), (0.30, 0.045, 0.012))], 0.01))
    pat = espejo(une([cone((0.22, 0.06, 0.26), (0.40, 0.05, 0.42), 0.036, 0.024), cone((0.40, 0.05, 0.42), (0.30, 0.05, 0.62), 0.024, 0.016), cone((0.26, 0.05, 0.02), (0.46, 0.05, 0.04), 0.034, 0.020), cone((0.24, 0.05, -0.24), (0.42, 0.05, -0.42), 0.036, 0.022), cone((0.42, 0.05, -0.42), (0.36, 0.05, -0.62), 0.022, 0.014)], 0.02))
    V, F = malla(une([f, pat], 0.015), (-0.55, -0.12, -0.72), (0.55, 0.40, 0.72), 0.014, 3600)
    P = [Pieza(V, [tuple(q) for q in F]), disco(0.20, 0.07, 30).mover(0, 0.02, 0.76)]
    return junta(P, 3600)


def cod(a):
    return base64.b64encode(a.tobytes()).decode()


if __name__ == "__main__":
    base.RAIZ = RAIZ
    bpy.ops.wm.read_factory_settings(use_empty=True)
    D = {}
    for f in (sedente, guardian, cabeza_caida, chacal, cobra, capitel, escarabajo):
        V, F = f()
        N = en.normales(V, F, 40)
        k = np.c_[np.repeat(np.arange(len(V)), 1)] if False else None
        v = F.ravel()
        q = np.c_[np.round(V[v] * 2e4), np.round(N.reshape(-1, 3) * 20)].astype(int)
        _, ini, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
        P, M = V[v][ini], N.reshape(-1, 3)[ini]
        lo, hi = P.min(0), P.max(0)
        D[f.__name__] = dict(lo=lo.round(4).tolist(), hi=hi.round(4).tolist(), pos=cod(np.round((P - lo) / (hi - lo) * 65535).astype("<u2")), nor=cod(np.clip(np.round(M * 127), -127, 127).astype("i1")), idx=cod(inv.ravel().astype("<u2")))
        print("   ", f.__name__, len(P), "vértices", len(F), "triángulos", (hi - lo).round(2))
        _ = (k, sm)
    s = "export const PIEZAS=" + json.dumps(D, separators=(",", ":")) + ";\n"
    open(os.path.join(RAIZ, "src", "data", "egipto-piezas.js"), "w").write(s)
    print("OK", len(s) // 1024, "KB")
