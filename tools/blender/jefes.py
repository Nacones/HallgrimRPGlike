"""Los tres jefes de la mazmorra, esculpidos: Vörnir (columnas de basalto y lava), Ysolde (hielo y seda) y Ósk (el astrónomo).

    python3 tools/blender/jefes.py [coloso reina heraldo]
Deja src/data/jefes-data.js. Conservan el esqueleto que ya usaban, así que sus movimientos no cambian.
"""

import json
import os
import sys

import bpy
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import atuendo
import base
import enemigos as E
from armadura import malla
from atuendo import HUESOS, TAU, Cuerpo, poner, ruido, sm
from piezas import Pieza, anillo, curva, esfera, lamina, tubo, unit

RAIZ = os.path.join(AQUI, "..", "..")
SALIDA = os.path.join(RAIZ, "src", "data", "jefes-data.js")
VIEJOS = base.modulo("src/data/bosses-data.js")["BOSSES"]


class Molde:
    """lo que `enemigos.guardar` necesita de un cuerpo, con el reposo del jefe"""

    def __init__(s, J, J2=None):
        s.J, s.J2 = J, J2 or J


def reposo(n):
    return {b: np.array(v, float) for b, v in VIEJOS[n]["rest"].items()}


HIJO = {"hips": "spine", "spine": "chest", "chest": "neck", "neck": "head", "ua": "la", "la": "ha", "ul": "ll", "ll": "ft"}


def conforma(C, P, J2, grueso):
    """lleva cuerpo y ropa de las medidas humanas a las del jefe, hueso por hueso"""
    B = base.BONES
    T = {}
    for b in B:
        lado = b[-1] if b[-1] in "LR" and b[:-1] in ("sh", "ua", "la", "ha", "ul", "ll", "ft") else ""
        r = b[:-1] if lado else b
        h = HIJO.get(r)
        a0, a1 = C.J[b], J2[b]
        k = grueso.get(r, 1.0)
        kx, kz = k if isinstance(k, tuple) else (k, k)
        if h and r in ("ua", "la", "ul", "ll"):
            d0, d1 = C.J[h + lado] - a0, J2[h + lado] - a1
            l0, l1 = np.linalg.norm(d0), np.linalg.norm(d1)
            u, w = d0 / l0, d1 / l1
            R = girar(u, w)
            S = kx * np.eye(3) + (l1 / l0 - kx) * np.outer(u, u)
            T[b] = (R @ S, a0, a1)
        elif h:
            T[b] = (np.diag([kx, (J2[h][1] - a1[1]) / (C.J[h][1] - a0[1]), kz]), a0, a1)
        elif r == "ha":
            q = "la" + lado
            T[b] = (girar(unit(a0 - C.J[q]), unit(a1 - J2[q])) * kx, a0, a1)
        elif r == "sh":
            T[b] = (np.diag([kx, 1, kz]), a0, a1)
        else:
            T[b] = (np.eye(3) * kx, a0, a1)
    for p in P:
        V = p.V
        W = atuendo.gemelo(getattr(p, "rest", None) if getattr(p, "rest", None) is not None else V, p.W, C.J)
        out = np.zeros_like(V)
        for j, h in enumerate(HUESOS):
            b = h if h in B else ("la" if h[:2] == "fw" else "ha") + h[-1]
            M, a0, a1 = T[b]
            out += W[:, j : j + 1] * ((V - a0) @ M.T + a1)
        if getattr(p, "rest", None) is None:
            p.rest = V
        p.V = out
    C.J2 = J2
    return P


def girar(u, w):
    v, c = np.cross(u, w), float(u @ w)
    if c < -0.9999:
        return -np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


# ───────────────────────────────────────── cristales y columnas


def prisma(o, d, r, h, lados=6, punta=0.0, giro=0.0, canto=0.12, base_=0.0):
    """columna de lados planos: con `punta` acaba afilada como un cristal"""
    d = unit(np.asarray(d, float))
    x = unit(np.cross(d, [0.31, 0.9, 0.27]))
    y = np.cross(d, x)
    a = np.arange(lados) / lados * TAU + giro
    aro = lambda k, z: np.asarray(o) + (np.cos(a)[:, None] * x + np.sin(a)[:, None] * y) * r * k + d * z
    if punta:
        L = [aro(0.72, -base_), aro(1.0, h * 0.18), aro(0.86, h * (1 - punta)), aro(0.02, h)]
    else:
        L = [aro(1.0, -base_), aro(1.0, h - r * canto), aro(1 - canto, h)]
    V = np.concatenate(L)
    F = []
    for i in range(len(L) - 1):
        for j in range(lados):
            q = (j + 1) % lados
            F.append((i * lados + j, i * lados + q, (i + 1) * lados + q, (i + 1) * lados + j))
    n = (len(L) - 1) * lados
    F.append(tuple(range(n, n + lados)))
    F.append(tuple(range(lados))[::-1])
    p = Pieza(V, F)
    p.angulo = 20
    return p


def a_hueso(p, J, reparto, grupo):
    """pesos fijos a unos huesos, sin pasar por la piel"""
    p.W = np.zeros((len(p.V), len(HUESOS)))
    for b, k in reparto:
        p.W[:, HUESOS.index(b)] = k
    p.hueco = "torso"
    p.grupo = grupo
    p.rest = p.V.copy()
    return p


def juntar(ps):
    """funde piezas sueltas iguales en una sola malla, para que el recorte de caras reparta bien"""
    from piezas import unir

    q = unir(ps)
    a = ps[0]
    q.mat, q.col, q.em, q.angulo = a.mat, a.col, a.em, a.angulo
    q.hueco, q.grupo = a.hueco, a.grupo
    q.W = np.concatenate([p.W for p in ps])
    q.rest = q.V.copy()
    q.entera = True
    return q


# ───────────────────────────────────────── VÖRNIR


def capsula(P, a, b, r0, r1):
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    t = np.clip(((P - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * d, axis=1) - (r0 + (r1 - r0) * t)


def elip(P, c, r):
    q = (P - np.asarray(c)) / np.asarray(r)
    k = np.linalg.norm(q, axis=1)
    return (k - 1) * np.min(r) * np.clip(k, 0.6, 1.6)


def une(L, k=0.05):
    d = L[0]
    for e in L[1:]:
        h = np.clip(0.5 + 0.5 * (e - d) / k, 0, 1)
        d = e * (1 - h) + d * h - k * h * (1 - h)
    return d


def celdas(P, paso, semilla=1):
    """(distancia al canto de la celda, número de celda): la roca se parte en bloques"""
    G = np.floor(P / paso).astype(int)
    d1, d2, quien = np.full(len(P), 9.0), np.full(len(P), 9.0), np.zeros(len(P))
    for i in range(-1, 2):
        for j in range(-1, 2):
            for k in range(-1, 2):
                c = G + [i, j, k]
                h = np.sin(c @ np.array([[127.1, 269.5, 113.5], [311.7, 183.3, 271.9], [74.7, 246.1, 124.6]]) + semilla) * 43758.5453
                f = h - np.floor(h)
                d = np.linalg.norm((c + 0.15 + 0.7 * f) * paso - P, axis=1)
                m = d < d1
                d2 = np.where(m, d1, np.minimum(d2, d))
                quien = np.where(m, f[:, 0], quien)
                d1 = np.where(m, d, d1)
    return d2 - d1, quien


def cuerpo_coloso(J):
    def f(P):
        P = P.astype(float)
        Q = P * [1, 1, 1]
        s = np.abs(P[:, 0])
        M = np.c_[s, P[:, 1], P[:, 2]]
        t = [
            elip(M, (0, 1.40, -0.01), (0.37, 0.28, 0.23)),
            elip(M, (0, 1.14, 0.02), (0.255, 0.25, 0.19)),
            elip(M, (0, 0.96, 0.0), (0.25, 0.16, 0.19)),
            elip(M, (0.155, 1.475, 0.165), (0.17, 0.115, 0.095)),
            elip(M, (0.07, 1.24, 0.185), (0.066, 0.052, 0.042)),
            elip(M, (0.07, 1.13, 0.195), (0.066, 0.052, 0.042)),
            elip(M, (0.065, 1.02, 0.180), (0.060, 0.052, 0.040)),
            elip(M, (0.27, 1.27, -0.03), (0.10, 0.20, 0.14)),
            capsula(M, (0.04, 1.66, -0.02), (0.31, 1.58, -0.02), 0.13, 0.12),
            capsula(M, (0, 1.60, 0.0), (0, 1.76, 0.07), 0.13, 0.105),
        ]
        U, L, H = J["uaL"], J["laL"], J["haL"]
        t += [
            elip(M, U + [0.0, 0.0, 0], (0.175, 0.175, 0.17)),
            capsula(M, U, L, 0.125, 0.10),
            elip(M, U * 0.5 + L * 0.5 + [0.01, 0.0, 0.045], (0.105, 0.14, 0.10)),
            capsula(M, L, H, 0.115, 0.085),
            elip(M, L * 0.68 + H * 0.32 + [0.015, 0, 0.0], (0.125, 0.145, 0.120)),
        ]
        A, B, F = J["ulL"], J["llL"], J["ftL"]
        t += [
            capsula(M, A, B, 0.165, 0.115),
            elip(M, A * 0.62 + B * 0.38 + [0.01, 0, 0.055], (0.135, 0.20, 0.115)),
            capsula(M, B, F, 0.105, 0.080),
            elip(M, B * 0.68 + F * 0.32 + [0.0, 0, -0.045], (0.095, 0.145, 0.095)),
            elip(M, B + [0, 0.0, 0.055], (0.085, 0.085, 0.065)),
            elip(M, F + [0.01, -0.045, 0.075], (0.105, 0.065, 0.185)),
            elip(M, F + [0.0, -0.03, -0.05], (0.085, 0.075, 0.09)),
        ]
        # cabeza: cráneo chato, ceño saliente y quijada de yunque
        t2 = [
            elip(M, (0, 1.845, 0.095), (0.115, 0.125, 0.125)),
            elip(M, (0, 1.735, 0.150), (0.100, 0.060, 0.085)),
            capsula(M, (0, 1.862, 0.200), (0.085, 1.872, 0.150), 0.034, 0.030),
            elip(M, (0, 1.800, 0.215), (0.028, 0.040, 0.035)),
        ]
        d = np.minimum(une(t, 0.045), une(t2, 0.022))
        d = np.maximum(d, -elip(M, (0.047, 1.828, 0.212), (0.032, 0.018, 0.034)))
        d = np.maximum(d, -elip(M, (0, 1.728, 0.245), (0.062, 0.011, 0.035)))
        e, q = celdas(Q, 0.135)
        d = d - 0.016 * q + 0.026 * (1 - sm(0.0, 0.026, e))
        e2, q2 = celdas(Q, 0.052, 5)
        d = d - 0.0035 * q2 + 0.004 * (1 - sm(0.0, 0.008, e2))
        return np.maximum(d, -P[:, 1]).astype("f")

    return f


def pesos_hueso(V, J, dureza=5):
    segs = []
    for b in base.BONES:
        r, l = (b[:-1], b[-1]) if b[-1] in "LR" and len(b) == 3 else (b, "")
        h = HIJO.get(r)
        a = J[b]
        if h:
            c = J[h + l] if h + l in J else J[h]
        elif r == "sh":
            c = J["ua" + l]
        elif r == "ha":
            c = a + unit(a - J["la" + l]) * 0.12
        elif r == "ft":
            c = a + np.array([0, -0.04, 0.16])
        else:
            c = a + np.array([0, 0.2, 0.05])
        segs.append((b, a, c))
    W = np.zeros((len(V), len(HUESOS)))
    for b, a, c in segs:
        d = np.maximum(capsula(V, a, c, 0, 0), 0.004)
        l = b[-1] if len(b) == 3 and b[-1] in "LR" else ""
        if l:  # una pierna no tira de la otra
            otro = V[:, 0] * (1 if l == "L" else -1)
            d = d + np.maximum(0, 0.02 - otro) * 3
        k = {"sh": 1.5, "ha": 1.1}.get(b[:-1] if l else b, 1.0)
        W[:, HUESOS.index(b)] = 1 / (d * k) ** dureza
    return W / W.sum(1, keepdims=True)


ASCUA = (1.0, 0.30, 0.04)


def coloso():
    import fast_simplification

    J = reposo("coloso")
    C = Molde(J)
    f = cuerpo_coloso(J)
    v, t = malla(f, (-0.98, -0.02, -0.36), (0.98, 2.02, 0.40), 0.0088)
    v, t = fast_simplification.simplify(v.astype("f"), t.astype("i4"), target_count=30000)
    v = v.astype(float)
    P = []
    p = Pieza(v, t.tolist()).de("losa", (0.055, 0.050, 0.052), "cuerpo")
    e, q = celdas(v, 0.135)
    vivo = sm(0.52, 0.66, ruido(v, 3.6, 2, 7))
    raja = (1 - sm(0.004, 0.020, e)) * vivo
    p.emv = raja
    ceniza = sm(0.50, 0.70, ruido(v, 8, 3, 3))
    p.tinte = (0.65 + 0.9 * q) * (1 + 1.6 * ceniza) * (1 - 0.6 * raja)
    p.W = pesos_hueso(v, J)
    p.hueco, p.grupo, p.rest = "cuerpo", "body", v.copy()
    P.append(p)

    rng = np.random.default_rng(4)
    PIEDRA = (0.085, 0.080, 0.086)

    def superficie(o, d, lejos=0.7):
        """desde fuera hacia dentro hasta tocar la roca"""
        o, d = np.asarray(o, float), unit(np.asarray(d, float))
        s = np.linspace(lejos, 0, 240)
        k = f(o + s[:, None] * d)
        i = np.nonzero(k < 0)[0]
        return o + d * (s[i[0]] if len(i) else 0)

    # ── hombros: racimos de columnas de basalto, más altas hacia la espalda
    for l, sg in (("L", 1), ("R", -1)):
        L, G = [], []
        c = J["ua" + l]
        eje = unit([sg * 0.62, 0.95, -0.12])
        x = unit(np.cross(eje, [0, 0, 1]))
        z = np.cross(x, eje)
        for i in range(-3, 4):
            for j in range(-3, 4):
                a, b = (i + 0.5 * (j % 2)) * 0.082, j * 0.071
                r = np.hypot(a, b)
                if r > 0.235:
                    continue
                n = unit(eje + (x * a + z * b) * 3.1)
                o = superficie(c, n, 0.4) - n * 0.05
                # bajas junto al cuello: la cara siempre queda a la vista
                fuera = sm(0.17, 0.42, abs(o[0]))
                h = 0.05 + (0.15 * (1 - r / 0.25) + 0.11 * sm(0.05, -0.16, b)) * fuera + rng.uniform(-0.015, 0.03)
                L.append(a_hueso(prisma(o, unit(n + eje * 0.7), 0.0405, h, giro=0.3).de("losa", PIEDRA), J, [("ua" + l, 0.75), ("sh" + l, 0.25)], "hombros"))
                if rng.random() < 0.4:
                    G.append(a_hueso(prisma(o, unit(n + eje * 0.7), 0.028, h + 0.006, giro=0.3).de("brillo", ASCUA, em=0.55), J, [("ua" + l, 0.75), ("sh" + l, 0.25)], "hombros"))
        P.append(juntar(L))
        if G:
            P.append(juntar(G))

    # ── peto: panal de columnas cortas alrededor del corazón
    L = []
    nucleo = np.array([0, 1.40, 0.24])
    for i, y in enumerate(np.arange(1.03, 1.66, 0.070)):
        for a in np.arange(-3.05, 3.1, 0.245) + (i % 2) * 0.1225:
            d = np.array([np.sin(a) * 1.35, 0.10 * (y - 1.35), np.cos(a)])
            o = superficie((0, y, 0), d, 0.62)
            if abs(o[0]) > 0.31 or np.linalg.norm(o - nucleo) < 0.105 or (abs(a) > 1.0 and abs(a) < 2.0 and y > 1.42):
                continue
            h = 0.030 + 0.045 * rng.random() + 0.03 * sm(0.30, 0.10, np.linalg.norm(o - nucleo))
            b = "chest" if y > 1.27 else "spine" if y > 1.08 else "hips"
            L.append(a_hueso(prisma(o - unit(d) * 0.045, d, 0.0415, h + 0.045, giro=np.pi / 6, canto=0.2).de("losa", tuple(np.array(PIEDRA) * rng.uniform(0.8, 1.35))), J, [(b, 1.0)], "peto"))
    P += [juntar(L)]
    o = superficie((0, 1.40, 0), (0, 0, 1), 0.6)
    P.append(a_hueso(esfera(o + [0, 0, 0.0], (0.075, 0.085, 0.045), 22, 14).de("brillo", ASCUA, em=1.0), J, [("chest", 1)], "gear"))
    for k in range(8):
        a = k / 8 * TAU + 0.2
        q = o + np.array([np.cos(a) * 0.098, np.sin(a) * 0.108, 0.0])
        P.append(a_hueso(prisma(q - [0, 0, 0.05], unit([np.cos(a) * 0.35, np.sin(a) * 0.35, 1]), 0.030, 0.105 + 0.03 * (k % 2), canto=0.25).de("bronce", (0.30, 0.17, 0.08)), J, [("chest", 1)], "peto"))

    # ── faldón de losas colgadas y cinturón de hierro
    L = []
    for k in range(13):
        a = (k + 0.5) / 13 * TAU
        d = np.array([np.sin(a) * 1.3, 0, np.cos(a)])
        o = superficie((0, 0.985, 0), d, 0.6) + unit(d) * 0.020
        w, h = 0.066, 0.23 + 0.06 * np.cos(a * 2)
        x = unit(np.cross([0, 1, 0], d))
        u = unit(d)

        def losa(uu, vv, o=o, x=x, u=u, w=w, h=h):
            k_ = (uu - 0.5) * 2 * w * (1 - 0.35 * vv**3)
            q = o + k_[..., None] * x + (-vv * h)[..., None] * np.array([0, 1, 0]) + (0.035 * vv - 0.012 * (2 * uu - 1) ** 2)[..., None] * u
            return q[..., 0], q[..., 1], q[..., 2]

        s = "L" if o[0] > 0 else "R"
        lat = min(1, abs(o[0]) / 0.12)
        L.append(a_hueso(lamina(losa, 6, 7, 0.030).de("losa", tuple(np.array(PIEDRA) * rng.uniform(0.8, 1.4))), J, [("hips", 1 - 0.45 * lat), ("ul" + s, 0.45 * lat)], "gear"))
    P.append(juntar(L))
    aro = [superficie((0, 0.995, 0), (np.sin(a) * 1.3, 0, np.cos(a)), 0.6) + unit([np.sin(a) * 1.3, 0, np.cos(a)]) * 0.012 for a in np.linspace(0, TAU, 49)]
    P.append(a_hueso(tubo(aro, 0.034, 10, aplana=0.6).de("hierro", (0.20, 0.17, 0.15)), J, [("hips", 1)], "gear"))
    P.append(a_hueso(esfera(aro[0] + np.array([0, 0, 0.02]), (0.085, 0.075, 0.035), 18, 10).de("bronce", (0.42, 0.24, 0.10)), J, [("hips", 1)], "gear"))

    # ── brazales y grebas de columnas
    for l, sg in (("L", 1), ("R", -1)):
        for a0, b0, b, fr, n, r, alto in (("la", "ha", "la", (0.28, 0.80), 11, 0.036, 0.075), ("ll", "ft", "ll", (0.20, 0.86), 9, 0.036, 0.055)):
            A, B = J[a0 + l], J[b0 + l]
            u = unit(B - A)
            x = unit(np.cross(u, [0, 0, 1]))
            z = np.cross(x, u)
            L = []
            for m, q in enumerate(np.linspace(fr[0], fr[1], 5)):
                for k in range(n):
                    a = (k + 0.5 * (m % 2)) / n * TAU
                    d = x * np.cos(a) + z * np.sin(a)
                    if b == "ll" and d[2] < -0.1:
                        continue
                    o = superficie(A + (B - A) * q, d, 0.3)
                    L.append(a_hueso(prisma(o - d * 0.035, unit(d - u * 0.55), r, 0.035 + alto * (1.1 - 0.5 * q) * rng.uniform(0.7, 1.2), canto=0.2).de("losa", PIEDRA), J, [(b + l, 1)], "gear"))
            P.append(juntar(L))

    # ── yelmo: corona de columnas y cuernos de carnero de hierro
    c = np.array([0, 1.85, 0.075])
    L = []
    for k in range(15):
        a = (k + 0.5) / 15 * TAU
        d = np.array([np.sin(a), 0.42, np.cos(a) * 1.02])
        o = c + unit(d) * 0.100
        at = 0.5 - 0.5 * np.cos(a)
        L.append(a_hueso(prisma(o, unit([np.sin(a) * 0.45, 1, np.cos(a) * 0.45 - 0.12]), 0.029, 0.10 + 0.13 * at + rng.uniform(0, 0.05), canto=0.25).de("losa", PIEDRA), J, [("head", 1)], "yelmo"))
    P.append(juntar(L))
    P.append(a_hueso(tubo([c + [np.sin(a) * 0.128, 0.045, np.cos(a) * 0.135] for a in np.linspace(0, TAU, 37)], 0.020, 8).de("bronce", (0.36, 0.20, 0.09)), J, [("head", 1)], "yelmo"))
    for sg in (1, -1):
        g = curva([c + [sg * 0.10, 0.03, 0.0], c + [sg * 0.24, 0.13, -0.03], c + [sg * 0.33, 0.05, 0.02], c + [sg * 0.31, -0.10, 0.12], c + [sg * 0.22, -0.13, 0.22], c + [sg * 0.17, -0.04, 0.27]], 40)
        r = np.linspace(0.056, 0.006, 40) * (1 + 0.09 * np.sin(np.arange(40) * 1.9))
        P.append(a_hueso(tubo(g, r, 12).de("asta", (0.16, 0.115, 0.085)), J, [("head", 1)], "yelmo"))
    for sg in (1, -1):
        P.append(a_hueso(esfera((sg * 0.047, 1.829, 0.196), (0.022, 0.011, 0.014), 12, 8).de("brillo", (1.0, 0.55, 0.12), em=1.0), J, [("head", 1)], "eyes"))

    # ── puños de piedra
    for l, sg in (("L", 1), ("R", -1)):
        A, H = J["la" + l], J["ha" + l]
        u = unit(H - A)
        fw = unit(np.array([0, 0, 1.0]) - u * u[2])
        s = np.cross(u, fw)
        o = H + u * 0.07

        def puno(Q, o=o, u=u, fw=fw, s=s, sg=sg):
            Q = Q.astype(float) - o
            q = np.c_[Q @ s, Q @ u, Q @ fw]
            L = [elip(q, (0, -0.02, 0), (0.060, 0.082, 0.080))]
            for k in range(4):
                z = -0.060 + 0.040 * k
                L.append(capsula(q, (0.050, 0.020, z), (0.052, 0.072, z), 0.027, 0.026))
                L.append(capsula(q, (0.052, 0.072, z), (-0.035, 0.080, z), 0.026, 0.024))
                L.append(capsula(q, (-0.035, 0.080, z), (-0.050, 0.030, z), 0.024, 0.021))
            L.append(capsula(q, (-0.02, -0.02, 0.080), (-0.058, 0.040, 0.055), 0.028, 0.022))
            d = une(L, 0.010)
            e, k = celdas(Q, 0.06, 3)
            return (d + 0.005 * (1 - sm(0, 0.010, e)) - 0.004 * k).astype("f")

        v, t = malla(puno, o - 0.17, o + 0.17, 0.0062)
        v, t = fast_simplification.simplify(v.astype("f"), t.astype("i4"), target_count=2600)
        q = a_hueso(Pieza(v, t.tolist()).de("losa", (0.070, 0.064, 0.066)), J, [("ha" + l, 1)], "hands")
        q.tinte = 0.7 + 0.8 * celdas(v.astype(float), 0.06, 3)[1]
        P.append(q)

    # ── el martillo: un haz de basalto fundido por dentro
    A = [E.eje_z([(-0.66, 0.002), (-0.64, 0.040), (-0.58, 0.044), (-0.55, 0.026), (0.72, 0.026), (0.76, 0.05), (0.80, 0.055)], 12).de("hierro", (0.17, 0.145, 0.13), "arma")]
    A += [E.eje_z([(z - 0.022, 0.027), (z - 0.016, 0.040), (z + 0.016, 0.040), (z + 0.022, 0.027)], 12).de("bronce", (0.40, 0.22, 0.09), "arma") for z in (-0.40, -0.14, 0.14, 0.42, 0.62)]
    haz = []
    for i in range(-2, 3):
        for j in range(-2, 3):
            a, b = (i + 0.5 * (j % 2)) * 0.105, j * 0.091
            if np.hypot(a, b) > 0.20:
                continue
            h1, h2 = 0.30 + rng.uniform(-0.04, 0.06) - 0.25 * np.hypot(a, b), 0.30 + rng.uniform(-0.04, 0.06) - 0.25 * np.hypot(a, b)
            for g, h in ((1, h1), (-1, h2)):
                haz.append(prisma((a, g * 0.045, 0.98 + b), (0, g, 0), 0.0515, h - 0.045, giro=0.0, canto=0.22).de("losa", tuple(np.array(PIEDRA) * rng.uniform(0.75, 1.3)), "arma"))
    A += haz
    A.append(tubo([(0, -0.10, 0.98), (0, 0.10, 0.98)], 0.185, 18).de("brillo", ASCUA, "arma", em=0.9))
    for y in (-0.155, 0.155):
        A.append(tubo([(np.cos(a) * 0.235, y, 0.98 + np.sin(a) * 0.225) for a in np.linspace(0, TAU, 33)], 0.020, 8, aplana=1.6).de("hierro", (0.22, 0.19, 0.17), "arma"))
    return C, P, E.en("wpR", A), 34000, dict(entero=True)


# ───────────────────────────────────────── YSOLDE

HIELO = (0.22, 0.42, 0.62)
ESCARCHA = (0.80, 0.88, 0.95)


def pano(C, y0, y1, r0, r1, col, mat, ondas, hondo, semilla=0, abre=None, nu=132, nv=26, cola=0.0, aplasta=1.14):
    """falda larga de pliegues hondos; `abre`: ancho del corte delantero; `cola`: cuánto arrastra detrás"""
    h = C.J["hips"]
    rng = np.random.default_rng(semilla)
    fase, amp = rng.uniform(0, TAU, 4), rng.uniform(0.6, 1.2, 4)

    def f(u, v):
        a = (abre + u * (TAU - 2 * abre)) if abre else u * TAU
        pl = sum(amp[k] * np.sin(a * (ondas + k * 2 - 3) + fase[k]) for k in range(4)) / 3
        r = r0 + (r1 - r0) * v**1.25 + hondo * v**0.8 * pl
        atras = np.clip(-np.cos(a), 0, 1) ** 2
        y = y0 + (y1 - y0) * v + 0.02 * v * np.sin(a * 5 + fase[0])
        return np.sin(a) * r * aplasta, np.maximum(y, 0.012), h[2] + 0.004 + np.cos(a) * r - cola * atras * v**2.5

    p = lamina(f, nu, nv, 0.006).de(mat, col, "cuerpo")
    p.hueco = "cintura"
    p.W = E.piernas(C, p.V, y0)
    p.tapa = (y0 - 0.02, y1 + 0.02)
    return p


def manga(C, l, col, mat, boca=0.17, cae=0.20, desde=0.35, semilla=1):
    """manga acampanada que cuelga del antebrazo"""
    A, B = C.J["la" + l], C.J["ha" + l]
    u = unit(B - A)
    ab = unit(np.array([0, -1.0, 0]) - u * -u[1])
    s = np.cross(u, ab)
    rng = np.random.default_rng(semilla)
    fa = rng.uniform(0, TAU, 3)

    def f(uu, vv):
        a = uu * TAU
        r = 0.058 + (boca - 0.058) * vv**1.6 + 0.012 * vv * np.sin(a * 7 + fa[0])
        q = A + (B - A) * (desde + (1.02 - desde) * vv)[..., None]
        baja = (cae * vv**2 * np.clip(np.cos(a), 0, 1) ** 1.5)[..., None]
        q = q + ab * (np.cos(a) * r)[..., None] + s * (np.sin(a) * r * 0.75)[..., None] + np.array([0, -1.0, 0]) * baja
        return q[..., 0], q[..., 1], q[..., 2]

    p = lamina(f, 44, 14, 0.005).de(mat, col, [("la" + l, 1.0)])
    p.hueco = "manos"
    p.W = np.zeros((len(p.V), len(HUESOS)))
    p.W[:, HUESOS.index("la" + l)] = 1
    return p


def fijo(p, reparto, hueco="torso", grupo=None):
    p.W = np.zeros((len(p.V), len(HUESOS)))
    for b, k in reparto:
        p.W[:, HUESOS.index(b)] = k
    p.hueco = hueco
    if grupo:
        p.grupo = grupo
    return p


def reina():
    C = Cuerpo("picaro")
    J = C.J
    rng = np.random.default_rng(8)
    c = C.ojos[:, :3].mean(0)
    ca = J["hips"][1]
    P = []
    # corpiño de escamas de hielo sobre seda
    P += poner("torso", C.cascara(C.c_torso(ca - 0.02, 0.10, -0.02, 0.10, 0.08), 0.007, 2, tenso=60).de("laca", (0.10, 0.20, 0.34)))
    P[-1].escama = True
    P += poner("torso", C.cascara(np.minimum(C.c_torso(ca + 0.03, 0.02, -0.06, 0.12), J["chest"][1] + 0.05 - C.X[:, 1]), 0.013, 2, tenso=60).de("plata", (0.62, 0.70, 0.80)))
    y0 = ca + 0.05
    fondo = pano(C, y0, 0.0, 0.140, 0.40, (0.27, 0.38, 0.52), "lino", 13, 0.034, 3, cola=0.20)
    fondo.tinte = 0.45 + 0.75 * sm(0.0, 0.75, fondo.V[:, 1])
    P.append(fondo)
    sobre = pano(C, y0 + 0.012, 0.05, 0.150, 0.45, (0.13, 0.27, 0.44), "tela", 11, 0.030, 5, abre=0.55, cola=0.34)
    y = sobre.V[:, 1]
    sobre.tinte = 0.8 + 1.7 * sm(0.34, 0.02, y) * (0.5 + ruido(sobre.V, 20, 3, 2))
    sobre.roto = 0.05
    P.append(sobre)
    P.append(fijo(E.barril((0, 0, J["hips"][2] + 0.004), ca + 0.025, ca + 0.075, 0.170, 0.150, None, 40, 3, 0.012).de("plata", (0.70, 0.78, 0.88)), [("hips", 1)], "cintura"))
    P += E.usej(C, ((0.70, 0.78, 0.88), HIELO, (0.12, 0.25, 0.42), ESCARCHA), 0.008)
    for l in "LR":
        P.append(manga(C, l, (0.22, 0.34, 0.50), "lino", 0.15, 0.30, 0.30, 4))
        P[-1].tinte = 0.6 + 0.9 * ruido(P[-1].V, 14, 2, 3)
    P += poner("manos", C.cascara(C.c_brazo(1.30, 1.95), 0.007, 3, tapa=0.02).de("plata", (0.60, 0.70, 0.82)))
    P += poner("pies", atuendo.sandalia(C, "plata", (0.6, 0.7, 0.8), (0.16, 0.26, 0.40)))
    # antifaz de escarcha y ojos encendidos
    x, yy, z = C.X.T
    f = np.minimum(np.minimum(c[1] + 0.052 - yy, yy - (c[1] - 0.012 - 0.25 * np.abs(x))), z - (c[2] - 0.045))
    P += poner("cabeza", C.cascara(np.where(C.brazo < 0, f, -1), 0.0045, 2, tapa=0.004).de("plata", (0.72, 0.82, 0.92)))
    for e in C.ojos:
        P.append(E.pieza(esfera(e[:3] + [0, 0, 0.006], (0.0155, 0.0080, 0.010), 14, 8).de("brillo", (0.45, 0.85, 1.0), "head", em=1.0), "cabeza", C))
    # melena: mechones largos que caen por la espalda
    cr = c + [0, 0.045, -0.085]
    M = []
    for k in range(64):
        a = rng.uniform(1.15, TAU - 1.15)
        h0 = rng.uniform(0.02, 0.105)
        r = 0.096 * np.sqrt(max(0.05, 1 - (h0 / 0.115) ** 2))
        o = cr + [np.sin(a) * r, h0 - 0.02, np.cos(a) * r * 1.05]
        s_ = np.sin(a)
        largo = rng.uniform(0.34, 0.60)
        pts = [o, o + [s_ * 0.030, -0.045, np.cos(a) * 0.035], [s_ * 0.120, J["neck"][1] + 0.01, -0.105 - 0.02 * rng.random()], [s_ * 0.155 + rng.uniform(-0.02, 0.02), J["neck"][1] - largo * 0.5, -0.155], [s_ * 0.125 + rng.uniform(-0.03, 0.03), J["neck"][1] - largo, -0.150]]
        g = curva(pts, 14)
        q = tubo(g, np.r_[np.linspace(0.013, 0.017, 7), np.linspace(0.016, 0.002, 7)], 5, aplana=0.6).de("pelo", (0.34, 0.42, 0.52))
        w = sm(J["neck"][1] + 0.10, J["neck"][1] - 0.02, q.V[:, 1])
        q.W = np.zeros((len(q.V), len(HUESOS)))
        q.W[:, HUESOS.index("head")] = 1 - w
        q.W[:, HUESOS.index("chest")] = w
        q.hueco, q.grupo = "cabeza", "hair"
        q.rest = q.V.copy()
        M.append(q)
    m = juntar(M)
    m.hueco = "cabeza"
    m.tinte = 0.75 + 0.5 * ruido(m.V, 60, 2, 4)
    P.append(m)
    casco = fijo(esfera(cr, (0.094, 0.112, 0.104), 26, 16).de("pelo", (0.30, 0.37, 0.47)), [("head", 1)], "cabeza", "hair")
    casco.F = [q for q in casco.F if not (casco.V[list(q)].mean(0)[2] > c[2] - 0.052 and casco.V[list(q)].mean(0)[1] < c[1] + 0.085)]
    P.append(casco)
    P.append(E.piel_de(C, (0.46, 0.54, 0.64), P))
    P = conforma(C, P, reposo("reina"), {"hips": (1.0, 1.0), "spine": (0.96, 0.98), "chest": (0.98, 1.0), "neck": 0.95, "head": 1.04, "ua": 0.92, "la": 0.92, "ha": 1.08, "ul": 1.0, "ll": 1.0, "ft": 1.0})
    J2 = C.J2
    I = []

    def cristal(o, d, r, h, b, col=HIELO, em=0.10):
        q = prisma(o, d, r, h, 6, punta=0.42, giro=rng.uniform(0, 1), base_=r * 0.6).de("obsidiana", tuple(np.array(col) * rng.uniform(0.75, 1.2)), em=em)
        return a_hueso(q, J2, [(b, 1)], "hielo")

    cab = J2["head"] + (cr - J["head"]) * 1.04
    # corona: dos coronas de agujas, altas al frente y abiertas detrás como un abanico
    for k in range(17):
        a = (k + 0.5) / 17 * TAU
        fr = 0.5 + 0.5 * np.cos(a)
        d = [np.sin(a) * 0.42, 1, np.cos(a) * 0.32 - 0.10]
        I.append(cristal(cab + [np.sin(a) * 0.092, 0.050, np.cos(a) * 0.100], d, 0.0135 + 0.006 * (k % 2), 0.10 + 0.13 * fr + 0.05 * (k % 2), "head"))
    for k in range(13):
        a = (k / 12 - 0.5) * 2.5
        d = [np.sin(a), np.cos(a) * 1.0, -0.42]
        I.append(cristal(cab + [np.sin(a) * 0.075, 0.03 + 0.05 * np.cos(a), -0.095], d, 0.018, 0.26 + 0.16 * np.cos(a) + 0.05 * (k % 2), "head", (0.34, 0.56, 0.80), 0.06))
    # hombreras de témpanos
    for l, sg in (("L", 1), ("R", -1)):
        u = J2["ua" + l]
        for k in range(15):
            a, b = rng.uniform(-1.3, 1.3), rng.uniform(-0.2, 1.2)
            d = unit([sg * (0.35 + 0.75 * np.cos(b)), 0.25 + np.sin(b), np.sin(a) * 0.8 - 0.15])
            I.append(cristal(u + d * [0.045, 0.035, 0.05], d, rng.uniform(0.014, 0.026), rng.uniform(0.12, 0.30) * (0.7 + 0.5 * np.sin(b)), "ua" + l))
        for k in range(6):
            q = J2["la" + l] * (1 - k / 7) + J2["ha" + l] * (k / 7)
            I.append(cristal(q + [sg * 0.03, 0.02, -0.03], [sg * 0.5, 0.55, -0.9], 0.012, 0.11 - 0.008 * k, "la" + l))
    for k in range(18):
        a = (k + 0.5) / 18 * TAU
        r = 0.150
        I.append(cristal([np.sin(a) * r * 1.12, J2["hips"][1] + 0.05, np.cos(a) * r], [np.sin(a) * 0.55, -1, np.cos(a) * 0.55], 0.014, 0.12 + 0.05 * (k % 3), "hips"))
    P.append(juntar(I))
    P[-1].em = 0.09
    # guja: un témpano largo con filo
    A = [E.eje_z([(-1.02, 0.001), (-0.98, 0.016), (-0.90, 0.013), (0.72, 0.0125), (0.76, 0.024), (0.82, 0.026)], 10).de("plata", (0.42, 0.52, 0.64), "arma")]
    A += [E.eje_z([(z - 0.02, 0.013), (z - 0.013, 0.022), (z + 0.013, 0.022), (z + 0.02, 0.013)], 10).de("plata", (0.7, 0.78, 0.88), "arma") for z in (-0.6, -0.2, 0.22, 0.60)]

    def filo(u, w):
        zz = 0.78 + 0.56 * w
        curva_ = -0.10 * w**2 + 0.03
        ancho = 0.105 * np.sin(np.pi * np.clip(0.18 + 0.82 * (1 - w), 0, 1)) ** 0.7 + 0.002
        yy = curva_ + (u - 0.28) * ancho * 1.4
        return 0.020 * (1 - np.abs(2 * u - 0.7)) * (1 - w * 0.8) * 0, yy, zz

    h = lamina(filo, 9, 22, 0.012).de("obsidiana", (0.55, 0.78, 0.95), "arma", em=0.25)
    A.append(h)
    for k in range(9):
        a = rng.uniform(0, TAU)
        A.append(prisma((np.cos(a) * 0.012, np.sin(a) * 0.012, 0.74 + 0.012 * k), unit([np.cos(a), np.sin(a), 1.1]), 0.013, rng.uniform(0.08, 0.19), punta=0.5).de("obsidiana", HIELO, "arma", em=0.12))
    A.append(esfera((0, 0, 0.80), (0.030, 0.030, 0.034), 14, 10).de("brillo", (0.45, 0.85, 1.0), "arma", em=1.0))
    return C, P, E.en("wpR", A), 30000, dict(entero=True)


# ───────────────────────────────────────── ÓSK


def heraldo():
    C = Cuerpo("sacerdote")
    J = C.J
    rng = np.random.default_rng(3)
    c = C.ojos[:, :3].mean(0)
    ca = J["hips"][1]
    NOCHE, VINO, OROV = (0.050, 0.036, 0.120), (0.150, 0.050, 0.190), (0.62, 0.42, 0.15)
    P = []

    def estrellas(p, n=0.80):
        """constelaciones bordadas en hilo de oro"""
        k = ruido(p.V, 46, 1, 6)
        p.tinte = 0.75 + 0.6 * ruido(p.V, 9, 3, 2) + 9.0 * (k > n)
        return p

    P += poner("torso", C.cascara(C.c_torso(ca - 0.02, 0.92, 0.03, 0.03, 0.08), 0.012, 3, 0.010, tenso=40).de("lana", NOCHE))
    estrellas(P[-1])
    bajo = pano(C, ca + 0.05, 0.02, 0.160, 0.30, (0.085, 0.060, 0.150), "lino", 15, 0.026, 1, cola=0.05)
    bajo.roto = 0.03
    P.append(bajo)
    tunica = estrellas(pano(C, ca + 0.075, 0.10, 0.175, 0.37, NOCHE, "lana", 11, 0.034, 9, abre=0.42, cola=0.18))
    tunica.roto = 0.05
    P.append(tunica)
    corta = pano(C, ca + 0.085, ca - 0.34, 0.185, 0.275, VINO, "tela", 13, 0.018, 4, abre=0.85, nv=14)
    P.append(corta)
    # estola con signos y borlas
    for sg in (1, -1):

        def tira(u, v, sg=sg):
            y = J["neck"][1] - 0.02 - (J["neck"][1] - 0.02 - 0.34) * v
            zf = np.interp(y, [0.3, ca - 0.1, ca + 0.05, J["chest"][1], J["neck"][1]], [0.315, 0.245, 0.190, 0.178, 0.085])
            return sg * (0.075 - 0.012 * np.sin(v * np.pi)) + (u - 0.5) * 0.078, y, zf + 0.008 * np.sin(v * 9) * v

        q = lamina(tira, 8, 46, 0.006).de("lino", OROV, "cuerpo")
        fran = np.abs(((q.V[:, 1] * 11) % 1) - 0.5)
        q.tinte = np.where(fran < 0.10, 0.18, np.where((fran > 0.24) & (fran < 0.30) & (np.abs(np.abs(q.V[:, 0]) - 0.075) < 0.022), 0.25, 1.0))
        q.hueco = "cintura"
        q.W = E.piernas(C, q.V, ca + 0.02)
        alto = sm(ca, J["chest"][1], q.V[:, 1])[:, None]
        q.W *= 1 - alto
        q.W[:, HUESOS.index("chest")] += alto[:, 0]
        P.append(q)
        for k in range(5):
            o = np.array([sg * 0.075 + (k - 2) * 0.017, 0.335, 0.318])
            t = tubo([o, o - [0, 0.075, 0]], [0.006, 0.009], 6).de("oro", OROV)
            P.append(fijo(t, [("ulL" if sg > 0 else "ulR", 0.45), ("llL" if sg > 0 else "llR", 0.55)], "cintura"))
    # esclavina rígida, de placas grabadas
    for i, (r, y, h) in enumerate(((0.205, J["neck"][1] - 0.075, 0.10), (0.150, J["neck"][1] - 0.02, 0.085))):

        def capelina(u, v, r=r, y=y, h=h):
            a = 0.30 + u * (TAU - 0.60)
            k = 0.62 + 0.38 * v
            pico = 0.020 * np.abs(np.sin(a * 6.5)) * v
            return np.sin(a) * r * k * 1.18, y - h * v**1.4 - pico + 0.018, J["neck"][2] - 0.012 + np.cos(a) * r * k * 0.86

        q = lamina(capelina, 90, 9, 0.010).de("bronce" if i == 0 else "oro", (0.30, 0.20, 0.10) if i == 0 else OROV, [("chest", 0.8), ("neck", 0.2)])
        P.append(fijo(q, [("chest", 0.86), ("neck", 0.14)]))
    for l in "LR":
        P.append(estrellas(manga(C, l, NOCHE, "lana", 0.165, 0.34, 0.12, 7)))
        P.append(manga(C, l, VINO, "lino", 0.105, 0.14, 0.35, 8))
    P.append(fijo(E.barril((0, 0, J["hips"][2] + 0.004), ca + 0.05, ca + 0.115, 0.205, 0.178, None, 44, 3, 0.014).de("cuero", (0.12, 0.06, 0.035)), [("hips", 0.7), ("spine", 0.3)], "cintura"))
    P.append(fijo(esfera((0, ca + 0.083, 0.196), (0.050, 0.050, 0.016), 20, 8).de("oro", OROV), [("hips", 0.7), ("spine", 0.3)], "cintura"))
    P.append(fijo(esfera((0, ca + 0.083, 0.208), (0.022, 0.022, 0.012), 14, 8).de("brillo", (0.75, 0.55, 1.0), em=0.9), [("hips", 0.7), ("spine", 0.3)], "cintura"))
    # libros y rollos al cinto
    for k, a in enumerate((-1.15, 1.25, 2.3)):
        o = np.array([np.sin(a) * 0.235, ca - 0.02, np.cos(a) * 0.205])
        q = tubo([o + [0, 0.07, 0], o - [0, 0.10, 0]], 0.026, 12).de("papel", (0.55, 0.44, 0.28))
        P.append(fijo(q, [("hips", 0.75), ("ulL" if a > 0 else "ulR", 0.25)], "cintura"))
        for h_ in (0.072, -0.102):
            P.append(fijo(tubo([o + [0, h_ - 0.008, 0], o + [0, h_ + 0.008, 0]], 0.031, 12).de("oro", OROV), [("hips", 0.75), ("ulL" if a > 0 else "ulR", 0.25)], "cintura"))
    # venda de oro con la estrella sobre los ojos ciegos
    x, yy, z = C.X.T
    f = np.minimum(c[1] + 0.030 - yy, yy - (c[1] - 0.026))
    P += poner("cabeza", C.cascara(np.where((C.brazo < 0) & (np.abs(x) < 0.12), f, -1), 0.007, 3, tapa=0.004).de("oro", OROV))
    fr = np.array([0, c[1] + 0.002, C.X[(np.abs(x) < 0.02) & (np.abs(yy - c[1]) < 0.02)][:, 2].max() + 0.010])
    for k in range(8):
        a = k / 8 * TAU + np.pi / 2
        q = prisma(fr, [np.cos(a), np.sin(a), 0.10], 0.0085, 0.062 if k % 2 == 0 else 0.036, 4, punta=0.7).de("oro", (0.85, 0.62, 0.25))
        P.append(fijo(q, [("head", 1)], "cabeza"))
    P.append(fijo(esfera(fr + [0, 0, 0.006], (0.013, 0.013, 0.010), 14, 8).de("brillo", (0.75, 0.55, 1.0), em=1.0), [("head", 1)], "cabeza"))

    # capucha honda
    def capucha(u, v):
        a = 0.72 + u * (TAU - 1.44)
        t = v * 1.28
        cie = np.sin(np.clip(t * 2.4 + 0.10, 0, 1) * np.pi / 2)
        cae = np.clip(t - 0.42, 0, 1)
        r = 0.128 + 0.115 * cae
        yy_ = c[1] + 0.165 - 0.36 * v - 0.02 * np.cos(a)
        return np.sin(a) * r * cie * 0.95, yy_, c[2] - 0.075 + np.cos(a) * (r * 1.12) * cie - 0.02 * cae

    q = lamina(capucha, 60, 24, 0.012).de("lana", NOCHE)
    w = sm(c[1] - 0.06, c[1] - 0.16, q.V[:, 1])
    q.W = np.zeros((len(q.V), len(HUESOS)))
    q.W[:, HUESOS.index("head")] = 1 - w
    q.W[:, HUESOS.index("chest")] = w
    q.hueco = "cabeza"
    P.append(estrellas(q))
    # barba en tres trenzas
    for sg in (-1, 0, 1):
        g = curva([c + [sg * 0.022, -0.098, 0.018], c + [sg * 0.032, -0.18, 0.045], c + [sg * 0.040, -0.30, 0.060], c + [sg * 0.030, -0.40 + 0.04 * abs(sg), 0.062]], 22)
        r = np.linspace(0.020, 0.005, 22) * (1 + 0.22 * np.abs(np.sin(np.arange(22) * 0.9)))
        P.append(fijo(tubo(g, r, 9).de("pelo", (0.52, 0.50, 0.52)), [("head", 0.75), ("chest", 0.25)], "cabeza"))
    P.append(E.piel_de(C, (0.27, 0.22, 0.24), P))
    P[-1].seco = True
    P = conforma(C, P, reposo("heraldo"), {"hips": (1.0, 1.0), "spine": 0.96, "chest": 0.96, "neck": 0.90, "head": 1.04, "ua": 0.86, "la": 0.86, "ha": 1.10, "ul": 0.92, "ll": 0.92, "ft": 1.0})
    J2 = C.J2
    # el planetario: tres aros con sus astros girando tras la cabeza
    cab = J2["head"] + np.array([0, 0.10, -0.10])
    O = []

    def aro(R, ancho, incl, gir, col, marcas):
        M = giro_y(gir) @ giro_x(incl)
        n = 72
        a = np.linspace(0, TAU, n, endpoint=False)
        perf = np.array([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) * [ancho, 0.012]
        V = np.array([[np.cos(t) * (R + q[1]), np.sin(t) * (R + q[1]), q[0]] for t in a for q in perf]) @ M.T + cab
        F = [(i * 4 + j, i * 4 + (j + 1) % 4, ((i + 1) % n) * 4 + (j + 1) % 4, ((i + 1) % n) * 4 + j) for i in range(n) for j in range(4)]
        q = Pieza(V, F).de("oro", col)
        q.tinte = np.repeat(np.where(np.arange(n) % 6 == 0, 0.35, 1.0), 4)
        O.append(a_hueso(q, J2, [("head", 0.35), ("chest", 0.65)], "orrery"))
        for k in range(marcas):
            t = k / marcas * TAU
            d = M @ np.array([np.cos(t), np.sin(t), 0])
            O.append(a_hueso(prisma(cab + d * (R + 0.004), d, 0.006, 0.050 if k % 3 == 0 else 0.026, 4, punta=0.6).de("oro", col), J2, [("head", 0.35), ("chest", 0.65)], "orrery"))
        return M

    M1 = aro(0.395, 0.034, 0.10, 0.0, OROV, 36)
    M2 = aro(0.315, 0.024, 0.62, 0.35, (0.48, 0.33, 0.16), 0)
    M3 = aro(0.245, 0.020, -0.55, -0.45, (0.70, 0.52, 0.24), 0)
    for M, R, t, r, col, em in ((M1, 0.395, 0.9, 0.042, (0.62, 0.45, 1.0), 1.0), (M1, 0.395, 3.6, 0.030, (0.42, 0.24, 0.12), 0), (M2, 0.315, 2.2, 0.034, (0.95, 0.72, 0.35), 0.9), (M2, 0.315, 5.2, 0.022, (0.18, 0.26, 0.40), 0), (M3, 0.245, 0.2, 0.024, (0.55, 0.75, 1.0), 0.9), (M3, 0.245, 4.0, 0.018, (0.5, 0.16, 0.10), 0)):
        o = cab + M @ np.array([np.cos(t) * R, np.sin(t) * R, 0])
        O.append(a_hueso(esfera(o, (r, r, r), 18, 12).de("brillo" if em else "esmalte", col, em=em), J2, [("head", 0.35), ("chest", 0.65)], "orrery"))
        O.append(a_hueso(tubo([o + [np.cos(a) * r * 1.35, 0.1 * r * np.sin(a), np.sin(a) * r * 1.35] for a in np.linspace(0, TAU, 21)], 0.004, 6).de("oro", OROV), J2, [("head", 0.35), ("chest", 0.65)], "orrery"))
    for sg in (1, -1):
        O.append(a_hueso(tubo(curva([J2["chest"] + [sg * 0.10, 0.12, -0.13], J2["chest"] + [sg * 0.22, 0.26, -0.24], cab + [sg * 0.27, -0.26, -0.02]], 14), 0.012, 8).de("bronce", (0.32, 0.2, 0.1)), J2, [("chest", 1)], "orrery"))
    P += O
    # farol: un mundo encerrado en una jaula de meridianos
    A = [E.eje_z([(-0.05, 0.012), (0.02, 0.010), (0.05, 0.022), (0.06, 0.012)], 10).de("oro", OROV, "arma")]
    o = np.array([0, 0, 0.17])
    A.append(esfera(o, (0.066, 0.066, 0.066), 26, 16).de("brillo", (0.66, 0.50, 1.0), "arma", em=1.0))
    for k in range(5):
        a = k / 5 * np.pi
        A.append(tubo([o + np.array([np.cos(a) * np.sin(t), np.sin(a) * np.sin(t), np.cos(t)]) * 0.098 for t in np.linspace(0, TAU, 29)], 0.0052, 6).de("oro", OROV, "arma"))
    for z_ in (-0.5, 0.0, 0.5):
        r = 0.098 * np.sqrt(1 - z_**2)
        A.append(tubo([o + [np.cos(t) * r, np.sin(t) * r, z_ * 0.098] for t in np.linspace(0, TAU, 29)], 0.0052 if z_ else 0.009, 6).de("oro", OROV, "arma"))
    for k in range(6):
        a = k / 6 * TAU
        A.append(prisma(o + np.array([np.cos(a), np.sin(a), 0]) * 0.100, [np.cos(a), np.sin(a), 0], 0.009, 0.042, 4, punta=0.7).de("oro", (0.85, 0.62, 0.25), "arma"))
    return C, P, E.en("wpR", A), 30000, dict(entero=True)


def giro_x(a):
    s, c = np.sin(a), np.cos(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def giro_y(a):
    s, c = np.sin(a), np.cos(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


if __name__ == "__main__":
    base.RAIZ = RAIZ
    bpy.ops.wm.read_factory_settings(use_empty=True)
    D = {}
    if os.path.exists(SALIDA):
        D = base.modulo("src/data/jefes-data.js").get("JEFES", {})
    for n in sys.argv[1:] or ["coloso", "reina", "heraldo"]:
        D[n] = E.guardar(n, *globals()[n]())
        v = VIEJOS[n]
        assert D[n]["bones"] == v["bones"], (D[n]["bones"], v["bones"])
        D[n]["rest"] = v["rest"]
        D[n]["parts"] += [p for p in v["parts"] if p["name"].startswith("stump")]
    with open(SALIDA, "w") as f:
        f.write("export const JEFES=" + json.dumps(D, separators=(",", ":")) + ";\n")
    print("OK", os.path.getsize(SALIDA) // 1024, "KB")
