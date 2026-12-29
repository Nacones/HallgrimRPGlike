"""Los señores de Annwn que se pelean de pie: Dullahan, Cernunnos y la Morrígan.

    python3 tools/blender/celtas.py dullahan [cernunnos morrigan] [--rapido]
Deja public/anomalias/<id>.bin y sus texturas. Usa el horno de dioses.py; el esqueleto es el de biped.js.
"""

import os
import sys

import bpy
import numpy as np
from scipy.spatial import cKDTree

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import anomalias as an
import base
import dioses as ds
from atuendo import HUESOS, TAU, Cuerpo, ruido, sm
from dioses import ORO, Dios, E, T, alrededor, anillo_en, carne, cincel, cono, piedra
from piezas import Pieza, curva, disco, lamina, pluma, torno, tubo, unit

RAIZ = os.path.join(AQUI, "..", "..")
BRONCE = (0.42, 0.27, 0.10)
HIERRO = (0.060, 0.062, 0.070)
MANO = [f"{f}{k}" for f in "imrpt" for k in "123"]


def hombre(D, hid, ancho=1.14, cabeza=0.0, alto_extra=()):
    """esqueleto y malla humana con los hombros ensanchados. `cabeza`: 0 la encoge hasta desaparecer, 1 la deja"""
    C = Cuerpo(hid)
    cen = np.array([0, C.J["spine"][1] + 0.02, 0.0])
    al = np.array([0.0 if b[:2] in ("hi", "ul", "ll", "ft") else 0.45 if b == "spine" else 1.0 for b in HUESOS])
    ens = lambda P, w: cen + (P - cen) * (1 + (ancho - 1) * np.asarray(w)[..., None])
    X = ens(C.X, C.W @ al)
    J = {b: ens(q, al[HUESOS.index(b)]) for b, q in C.J.items()}
    if cabeza < 1:
        wh = C.W[:, HUESOS.index("head")][:, None]
        nu = J["head"] + [0, -0.03, 0.0]
        X = X * (1 - wh) + (nu + (X - nu) * cabeza) * wh
    H = D.hueso
    for b, r in (("hips", None), ("spine", "hips"), ("chest", "spine"), ("neck", "chest"), ("head", "neck")):
        H(b, J[b], r)
    H("jaw", J["head"] + [0, 0.045, 0.035], "head")
    for s in "RL":
        for b, r in (("sh", "chest"), ("ua", "sh"), ("la", "ua"), ("fw", "la"), ("ha", "la")):
            H(b + s, J[b + s], r if r == "chest" else r + s)
        for n in MANO:
            H(n + s, J[n + s], "ha" + s if n[1] == "1" else n[0] + str(int(n[1]) - 1) + s)
        for b, r in (("ul", "hips"), ("ll", "ul"), ("ft", "ll")):
            H(b + s, J[b + s], r if r == "hips" else r + s)
    return C, X, J


def pesos_de(D, C):
    """los pesos humanos con las columnas de este esqueleto (se llama cuando ya están todos los huesos)"""
    lista = list(D.huesos)
    W = np.zeros((len(C.X), len(lista)))
    for j, b in enumerate(HUESOS):
        W[:, lista.index(b)] += C.W[:, j]
    return W


def masa(C, *bs):
    return C.W[:, [HUESOS.index(b) for b in bs]].sum(1)


def placa(D, C, X, W, f, sale, col, mat, talla=None, meta=2400, liso=26, grosor=0.011):
    """pieza de ropa o armadura: copia la zona donde el campo `f` es positivo, la alisa, la separa y le da grueso.
    El borde se corta justo donde f vale cero, sin dientes. Sigue los mismos pesos que el cuerpo"""
    f = np.asarray(f, float)
    Xs = X.copy()
    for _ in range(liso):
        Xs = Xs + (C.A @ Xs - Xs) * 0.5
        f = f + (C.A @ f - f) * 0.5 if _ < 3 else f
    N = C.normales(Xs)
    falta = np.clip(((X - Xs) * N).sum(1), 0, 0.06)
    for _ in range(5):
        falta = np.maximum(falta, C.A @ falta)
    s = sale(X) if callable(sale) else sale
    V = Xs + N * np.asarray(s + falta).reshape(-1, 1)
    den = f > 0
    # los de fuera que tocan la zona se llevan al borde
    g = C.A0.tocoo()
    m = ~den[g.row] & den[g.col]
    i, j = g.row[m], g.col[m]
    k = (-f[i] / np.maximum(f[j] - f[i], 1e-9))[:, None]
    P, n = np.zeros_like(V), np.zeros(len(V))
    np.add.at(P, i, V[i] * (1 - k) + V[j] * k)
    np.add.at(n, i, 1)
    V[n > 0] = P[n > 0] / n[n > 0][:, None]
    ok = den | (n > 0)
    F = [tuple(dict.fromkeys(int(q) for q in c)) for c in C.F if ok[c].all() and den[c].any()]
    us = sorted({q for c in F for q in c})
    idx = {a: b for b, a in enumerate(us)}
    q = Pieza(V[us], [tuple(idx[c] for c in w) for w in F])
    v, c = ds.tri(q)
    Vb, Fb, _ = an.modif(v, c, "SOLIDIFY", bpy.context.scene.collection, thickness=grosor, offset=1.0, use_even_offset=False)
    D.pon([(Pieza(Vb, [tuple(int(i) for i in t) for t in Fb]), "hips")], col, mat, talla, None, meta)
    D.partes[-1]["mezcla"] = W[np.array(us)][cKDTree(v).query(Vb)[1]]


def entre(v, a, b, k=1.0):
    """campo positivo mientras a < v < b"""
    return np.minimum(v - a, b - v) * k


def manto(D, f, nombres, col, mat, nu=60, nv=40, meta=2600, grosor=0.008, talla=None):
    """paño que cuelga de varias cadenas de huesos: f(u,v) y nombres[cadena][tramo]"""
    lm = lamina(f, nu, nv, grosor)
    B = list(D.huesos)
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing="ij")
    W = np.zeros((nu * nv, len(B)))
    n, k = len(nombres), len(nombres[0])
    a, b = u.ravel() * (n - 1), np.clip(v.ravel() * k - 0.35, 0, k - 1.0)
    i, j = np.minimum(a.astype(int), n - 2) if n > 1 else np.zeros(len(a), int), np.minimum(b.astype(int), k - 2)
    fa, fb = a - i, b - j
    fa, fb = fa * fa * (3 - 2 * fa), fb * fb * (3 - 2 * fb)
    for di in (0, 1):
        for dj in (0, 1):
            w = (fa if di else 1 - fa) * (fb if dj else 1 - fb)
            for r in range(nu * nv):
                if w[r] > 0:
                    W[r, B.index(nombres[min(i[r] + di, n - 1)][j[r] + dj])] += w[r]
    D.pon([(lm, "hips")], col, mat, talla, None, meta)
    D.partes[-1]["mezcla"] = np.concatenate([W, W])


def espiral(P, c, r, e1, e2, vueltas=2.4, brazos=3, ancho=0.16):
    """triskel grabado: 1 en el surco. c centro, e1/e2 ejes del plano"""
    q = P - np.array(c)
    x, y = q @ np.array(e1), q @ np.array(e2)
    d, a = np.hypot(x, y) / r, np.arctan2(y, x)
    t = (a / TAU * brazos + d * vueltas) % 1
    return sm(ancho, ancho * 0.55, np.abs(t - 0.5)) * (d < 1) * (d > 0.10) + sm(0.06, 0.03, np.abs(d - 1.0))


def lazo(P, esc=1.0):
    """trenzado celta que se repite por la superficie"""
    a = np.arctan2(P[:, 0], P[:, 2]) * 5
    y = P[:, 1] * 62 * esc
    s1 = np.abs(np.sin(a * 1.0 + y * 0.5))
    s2 = np.abs(np.sin(a * 1.0 - y * 0.5))
    return np.maximum(sm(0.20, 0.08, s1), sm(0.20, 0.08, s2))


def banda(D, C, X, W, a, b, t0, t1, bs, sale, col, mat="hierro", talla=None, meta=900):
    """brazal o greba: sigue la forma del miembro y se abre un poco en los cantos"""
    a, b = np.asarray(a), np.asarray(b)
    e = b - a
    t = (X - a) @ e / (e @ e)
    f = np.minimum(entre(t, t0, t1), (masa(C, *bs) - 0.4) * 0.6)
    ab = lambda P: sale + 0.010 * sm(0.10, 0.0, np.minimum(np.abs(((P - a) @ e / (e @ e)) - t0), np.abs(((P - a) @ e / (e @ e)) - t1)) / (t1 - t0))
    placa(D, C, X, W, f, ab, col, mat, talla or cincel(0.0016), meta, 30, 0.012)


def hombrera(D, c0, s, g, r, n, col, mat, pico=0.0, talla=None):
    """láminas solapadas que se abren hacia fuera"""
    for i in range(n):
        ex = unit(np.array([g * 0.88, 0.52 - 0.50 * i, 0]))
        up = unit(np.cross([0, 0, 1], ex)) * g

        def con(u, v, ex=ex, up=up, i=i):
            a = (u - 0.5) * 2.6
            b = 0.66 - 1.05 * v + 0.16 * np.abs(u - 0.5) ** 2 * 4 * v
            rr = r * (1 + 0.12 * v + pico * v**3 * (1 - np.abs(u - 0.5) * 2))
            d = np.cos(b)[..., None] * (np.cos(a)[..., None] * ex + np.sin(a)[..., None] * np.array([0, 0, 1.0])) + np.sin(b)[..., None] * up
            q = c0 + d * rr[..., None]
            return q[..., 0], q[..., 1], q[..., 2]

        D.pon([(lamina(con, 30, 12, 0.012), "sh" + s if i == 0 else "ua" + s)], col, mat, talla or cincel(0.003), 0.0055, 760)


def empuna(D, J):
    """nace el hueso del arma en el puño derecho. A(z, f, w): a lo largo del asta, hacia el filo y de lado"""
    m1, h = J["m1R"], J["haR"]
    d = unit(m1 - h)
    pal = unit(np.cross(d, (0, 0, 1)))
    pal = pal if pal[0] > 0 else -pal
    o = h + d * 0.092 + pal * 0.034 + [0, 0, 0.012]
    D.hueso("arma", o, "haR")
    return lambda z, f=0.0, w=0.0: o + np.array([0, 0, 1.0]) * z + d * f + pal * w


def hoja(D, A, eje, an_, gr=0.010, col=(0.30, 0.31, 0.33), mat="acero", meta=700, filo=1):
    """hoja a partir de una línea (f, z) y su ancho; gr es el grueso del lomo"""
    ce = curva(eje, 40)
    tg = unit(np.gradient(ce, axis=0))
    nr = np.stack([tg[:, 1], -tg[:, 0]], -1) * filo
    a2 = np.interp(np.linspace(0, 1, 40), np.linspace(0, 1, len(an_)), an_)
    V, F = [], []
    for i in range(40):
        g2 = gr * np.interp(i / 39, [0, 0.7, 1], [1.0, 0.8, 0.2])
        for f_, w_ in ((-0.35, 0), (-0.22, g2), (0.30, g2 * 0.7), (0.65, 0.0), (0.30, -g2 * 0.7), (-0.22, -g2)):
            q = ce[i] + nr[i] * a2[i] * f_
            V.append(A(q[1], q[0], w_))
    for i in range(39):
        for k in range(6):
            F.append((i * 6 + k, i * 6 + (k + 1) % 6, (i + 1) * 6 + (k + 1) % 6, (i + 1) * 6 + k))
    F += [tuple(range(5, -1, -1)), tuple(39 * 6 + k for k in range(6))]
    D.pon([(Pieza(V, F), "arma")], col if callable(col) else lambda P, N: np.array(col) * (0.7 + 0.5 * ruido(P, 22, 3, 2)[:, None]), mat, None, "sub", meta)
    return ce


def mechon(p, d, l, r, rng, cae=0.6, n=12, lado=0.02, vuela=0.055):
    """mecha de pelo: sale hacia d y cae"""
    p, d = np.array(p, float), unit(np.array(d, float))
    q = [p, p + d * vuela * 0.7 + [0, -l * 0.10 * cae, 0], p + d * vuela + [0, -l * 0.45 * cae, 0], p + d * vuela * 0.9 + [0, -l * cae, 0]]
    q = np.array(q) + rng.normal(0, lado, (4, 3)) * [[0], [0.3], [0.8], [1.3]]
    return tubo(curva(q, n), r * np.array([0.8, 1, 1, 0.9, 0.85, 0.8, 0.7, 0.6, 0.5, 0.36, 0.2, 0.06]), 6, 0.55)


# ───────────────────────────────────────── Dullahan: el que dice tu nombre


def dullahan():
    D = Dios("dullahan", "Dullahan, el que Dice tu Nombre")
    C, X, J = hombre(D, "guerrero", 1.16, 0.10)
    H = D.hueso
    rng = np.random.default_rng(4)
    # capa en tres paños y faldones; la cabeza cuelga de la mano izquierda
    cx, cy, cz = (-0.17, 0.0, 0.17), J["neck"][1] - 0.02, -0.135
    for i, c in enumerate("RCL"):
        for k in range(4):
            H(f"cp{c}{k}", (cx[i] * (1 + 0.18 * k), cy - 0.36 * k, cz - 0.030 * k), f"cp{c}{k - 1}" if k else "chest")
    for s, g in (("R", -1), ("L", 1)):
        H("fa" + s, (g * 0.13, 1.03, 0.10), "hips")
    dL = unit(J["m1L"] - J["haL"])
    puno = J["haL"] + dL * 0.095 + [0, 0, 0.012]
    H("testa", puno, "haL")
    caida = np.array([0, -0.36, 0.0])
    cab = puno + caida
    D.huesos["jaw"] = dict(p=[round(float(v), 4) for v in cab + [0, -0.028, 0.012]], r="testa")
    W = pesos_de(D, C)

    muerto = lambda P, N: np.array([0.150, 0.170, 0.150]) * (0.55 + 0.75 * ruido(P, 8, 4, 3)[:, None]) * (1 - 0.55 * sm(0.55, 0.7, ruido(P, 4, 3, 9))[:, None])
    # muñón: carne rasgada y la columna rota asomando
    n = J["neck"]
    L = [(T([(0, n[1] - 0.05, -0.02), (0, n[1] + 0.02, -0.006), (0, n[1] + 0.075, 0.004)], [0.090, 0.078, 0.066], 20), "neck")]
    for i in range(9):
        a = i / 9 * TAU
        q = np.array([np.sin(a) * 0.058, n[1] + 0.066, 0.004 + np.cos(a) * 0.056])
        L.append((cono(q, q + [np.sin(a) * 0.016, 0.030 + 0.030 * rng.random(), np.cos(a) * 0.014], 0.018, 0.004, 7), "neck"))
    carne(D, Pieza(X, [tuple(f) for f in C.F]), muerto, None, W, L, paso=0.0075, meta=7000, sigma=0.026, suave=1)
    D.pon([(T([(0, n[1] + 0.02, -0.012), (0, n[1] + 0.125, -0.004)], [0.026, 0.022], 12), "neck"), (E((0, n[1] + 0.100, -0.004), (0.036, 0.013, 0.030)), "neck"), (E((0, n[1] + 0.128, -0.002), (0.030, 0.012, 0.026)), "neck")], (0.42, 0.36, 0.25), "hueso", None, None, 420)
    D.luz(E((0, n[1] + 0.088, 0.004), (0.048, 0.010, 0.046)), "neck")

    # gambesón negro, coraza grabada y quijotes
    hierro = lambda P, N: np.array(HIERRO) * (0.7 + 0.7 * ruido(P, 9, 3, 2)[:, None])
    y = X[:, 1]
    tr = masa(C, "hips", "spine", "chest", "neck", "shR", "shL")
    bz = masa(C, *[b + s for s in "RL" for b in ("ua", "la")])
    placa(D, C, X, W, np.minimum(tr + bz + masa(C, "ulR", "ulL") - 0.55, entre(y, 0.62, n[1] + 0.02)), 0.010, lambda P, N: np.array((0.035, 0.030, 0.034)) * (0.7 + 0.6 * ruido(P, 14, 3, 5)[:, None]), "lana", lambda P, N: (-0.004 * sm(0.18, 0.05, np.abs((P[:, 1] * 15) % 1 - 0.5)), np.zeros(len(P)), 1 - 0.3 * sm(0.18, 0.05, np.abs((P[:, 1] * 15) % 1 - 0.5))), 3600)
    cp = np.array([0, 1.40, 0.16])

    def grab(P):
        return np.clip(espiral(P, cp, 0.125, (1, 0, 0), (0, 1, 0)) * (P[:, 2] > 0) + sm(0.010, 0.005, np.abs(np.abs(P[:, 0]) - 0.150 - 0.25 * np.abs(P[:, 1] - 1.40))) * (P[:, 2] > 0.03), 0, 1)

    def tcor(P, N):
        g = grab(P)
        gol = (ruido(P, 26, 3, 6) - 0.5) * 0.005 - 0.006 * sm(0.70, 0.76, ruido(P, 7, 2, 11))
        return gol - 0.005 * g, 0.55 * g * (np.hypot(P[:, 0], P[:, 1] - 1.40) < 0.128), 1 - 0.5 * g

    placa(D, C, X, W, np.minimum((tr - 0.62) * 0.3, entre(y - 0.05 * np.abs(X[:, 0]), 1.125, n[1] - 0.050)), lambda P: 0.024 + 0.016 * sm(0.0, 0.12, P[:, 2]), hierro, "hierro", tcor, 3000, 110, 0.014)
    # gola alta y abierta alrededor del vacío
    gola = lambda u, v: (np.sin(u * TAU) * (0.118 + 0.075 * v**1.6), n[1] - 0.045 + (0.135 + 0.050 * np.cos(u * TAU + np.pi) ** 2) * v + 0.045 * v * (np.cos(u * TAU) < 0), -0.004 + np.cos(u * TAU) * (0.108 + 0.062 * v**1.6))
    D.pon([(lamina(gola, 70, 14, 0.011), "chest")], lambda P, N: hierro(P, N), "hierro", cincel(0.004, lambda P: lazo(P) * sm(0.02, 0.05, P[:, 1] - n[1])), None, 1500)
    a = np.linspace(0, TAU, 61)
    q = np.stack(gola(a / TAU, np.ones(61)), -1)
    D.pon([(tubo(q, 0.0085, 8), "chest")], BRONCE, "bronce", None, None, 500)
    for s, g in (("R", -1), ("L", 1)):
        hombrera(D, J["ua" + s] + [g * -0.010, 0.016, 0], s, g, 0.150, 4, hierro, "hierro", 0.22)
        for i in range(4):
            z = -0.09 + 0.06 * i
            q = J["ua" + s] + [g * 0.055, 0.148, z]
            D.pon([(cono(q, q + [g * 0.030, 0.085 - 0.01 * abs(i - 1.5), 0.004], 0.015, 0.002, 8), "sh" + s)], hierro, "hierro", None, None, 110)
        u, l, h, k, f, ul = J["ua" + s], J["la" + s], J["ha" + s], J["ll" + s], J["ft" + s], J["ul" + s]
        banda(D, C, X, W, l, h, 0.12, 0.92, ("la" + s, "fw" + s), 0.016, hierro)
        banda(D, C, X, W, k, f, 0.06, 0.90, ("ll" + s,), 0.018, hierro)
        D.pon([(E(k + [0, 0.012, 0.050], (0.062, 0.070, 0.040)), "ll" + s), (cono(k + [0, 0.02, 0.080], k + [0, 0.035, 0.150], 0.024, 0.002, 9), "ll" + s), (E(l + [g * 0.01, 0, -0.045], (0.050, 0.052, 0.034)), "la" + s)], hierro, "hierro", None, None, 700)
        placa(D, C, X, W, C.W[:, HUESOS.index("ft" + s)] - 0.45, 0.012, lambda P, N: np.array((0.03, 0.026, 0.024)) * (0.7 + 0.6 * ruido(P, 12, 3, 1)[:, None]), "cuero", None, 800, 12)
    # cinto con calaveras y faldones rasgados
    ba = X[(tr > 0.7)]
    ci = np.array([alrededor(ba, 1.075, t, 0.030, (0, 0), 0.03, 0.34) for t in np.linspace(0, TAU, 49)])
    D.pon([(tubo(ci, 0.021, 9, 0.6), "hips"), (disco(0.058, 0.026, 26).girar((1, 0, 0), np.pi / 2).mover(*ci[0]), "hips")], BRONCE, "bronce", cincel(0.003), None, 1100)

    def jir(u, sem):
        """borde de tela rota: largo en cada u"""
        P = np.stack([u.ravel() * 3.1, np.full(u.size, sem * 1.7), np.zeros(u.size)], -1)
        return (0.72 + 0.28 * ruido(P, 1.4, 2, 3) - 0.30 * sm(0.5, 0.75, ruido(P, 5.5, 2, 7))).reshape(u.shape)

    pano = lambda P, N: np.array((0.060, 0.012, 0.016)) * (0.45 + 0.9 * ruido(P, 7, 4, 2)[:, None]) * (1 - 0.6 * sm(0.75, 0.2, P[:, 1])[:, None]) + np.array((0.012, 0.010, 0.010))
    for s, g in (("R", -1), ("L", 1)):
        fal = lambda u, v, g=g: (g * (0.030 + 0.175 * u), 1.075 - 0.60 * v * jir(u, 1 + g), 0.150 - 0.085 * u * u + 0.050 * v + 0.012 * np.sin(u * 14) * v)
        D.pon([(lamina(fal, 30, 26, 0.007), "fa" + s)], pano, "lino", None, None, 900)
        D.partes[-1]["pesos"] = None

    def capa(u, v):
        t = (u - 0.5) * 2
        w = 0.225 + 0.21 * v
        o = np.sin(u * TAU * 4.5) * 0.030 * v
        return t * w, cy + 0.030 - 0.02 * t * t - 1.52 * v * (0.80 + 0.20 * jir(u, 5)), cz - 0.012 + 0.085 * t * t * (1 - 0.6 * v) - 0.17 * v + o

    manto(D, capa, [[f"cp{c}{k}" for k in range(4)] for c in "RCL"], pano, "lino", 90, 54, 4200, 0.014)
    piel_ = [(T([(g * 0.02, cy + 0.055, cz + 0.01), (g * 0.12, cy + 0.045, cz + 0.035), (g * 0.215, cy + 0.005, cz + 0.10)], [0.045, 0.055, 0.040], 12), "chest") for g in (-1, 1)]
    D.pon(piel_, lambda P, N: np.array((0.050, 0.045, 0.042)) * (0.5 + 1.0 * ruido(P, 20, 3, 4)[:, None]), "pelo", lambda P, N: (0.020 * ruido(P * [1, 0.4, 1], 70, 3, 2), np.zeros(len(P)), 0.6 + 0.6 * ruido(P * [1, 0.4, 1], 70, 3, 2)), 0.007, 1500)

    # ─── la cabeza: queso rancio, sonrisa de oreja a oreja y ojos que buscan
    c = cab + np.array([0, 0.052, 0])
    B = [
        (E(c + [0, 0.020, -0.018], (0.092, 0.105, 0.112)), "testa"),
        (E(c + [0, -0.035, 0.042], (0.066, 0.052, 0.060)), "testa"),
        (T([c + [0, 0.030, 0.090], c + [0, -0.002, 0.118], c + [0, -0.022, 0.112]], [0.014, 0.020, 0.012], 10), "testa"),
        (T([c + [-0.066, 0.046, 0.070], c + [0, 0.036, 0.098], c + [0.066, 0.046, 0.070]], [0.014, 0.021, 0.014], 10), "testa"),
    ]
    for g in (-1, 1):
        B += [(E(c + [g * 0.054, -0.006, 0.062], (0.030, 0.020, 0.030)), "testa"), (E(c + [g * 0.093, 0.010, -0.006], (0.012, 0.032, 0.020)), "testa")]
    cq = lambda P, N: np.array([0.300, 0.285, 0.120]) * (0.45 + 0.75 * ruido(P, 17, 4, 5)[:, None]) * (1 - 0.7 * sm(0.60, 0.72, ruido(P, 9, 3, 13))[:, None])

    def arr(P, N):
        q = P - c
        oj = sum(sm(0.030, 0.012, np.linalg.norm((q - [g * 0.036, 0.022, 0.092]) * [1, 1.35, 0.7], axis=1)) for g in (-1, 1))
        su = sm(0.35, 0.10, np.abs(np.sin(q[:, 1] * 160 + 9 * ruido(P, 12, 2, 3))))
        return -0.020 * np.clip(oj, 0, 1) - 0.0022 * su, np.zeros(len(P)), 1 - 0.75 * np.clip(oj, 0, 1) - 0.25 * su

    D.pon(B, cq, "piel", arr, 0.0042, 2600, 0.02, 1)
    for g in (-1, 1):
        D.luz(E(c + [g * 0.036, 0.022, 0.090], (0.0145, 0.0115, 0.0110)), "testa")
    D.pon([(T([c + [-0.078, -0.052, 0.014], c + [-0.050, -0.094, 0.062], c + [0, -0.112, 0.084], c + [0.050, -0.094, 0.062], c + [0.078, -0.052, 0.014]], [0.020, 0.026, 0.030, 0.026, 0.020], 14), "jaw")], cq, "piel", None, 0.0042, 900)
    D.pon([(E(c + [0, -0.070, 0.050], (0.055, 0.016, 0.050)), "jaw")], (0.10, 0.012, 0.012), "piel", None, None, 160)
    di = []
    for i in range(15):
        t = (i - 7) / 7
        x, z = 0.066 * np.sin(t * 1.35), 0.030 + 0.070 * np.cos(t * 1.35)
        l = 0.017 + 0.008 * rng.random()
        di.append((cono(c + [x, -0.052, z], c + [x, -0.052 - l, z + 0.002], 0.0066, 0.0022, 6), "testa"))
        di.append((cono(c + [x * 0.97, -0.084, z - 0.004], c + [x * 0.97, -0.084 + l * 0.85, z - 0.003], 0.0062, 0.0020, 6), "jaw"))
    D.pon(di, (0.42, 0.34, 0.14), "hueso", None, None, 900)
    D.luz(E(c + [0, -0.062, 0.020], (0.048, 0.012, 0.045)), "testa")
    pe = []
    for i in range(26):
        t = i / 26 * TAU
        q = c + [np.sin(t) * 0.070, 0.088, -0.018 + np.cos(t) * 0.080]
        m = puno + [np.sin(t) * 0.014, -0.030, np.cos(t) * 0.014]
        pe.append((tubo(curva([q + [0, -0.018, 0], (q * 0.7 + m * 0.3) + [np.sin(t) * 0.012, 0, np.cos(t) * 0.012], m, m + [np.sin(t) * 0.03, 0.045 + 0.03 * rng.random(), np.cos(t) * 0.03]], 12), 0.011 * np.array([1, 1, 1, 1, 0.9, 0.8, 0.7, 0.6, 0.6, 0.5, 0.4, 0.1]), 6), "testa"))
    for i in range(20):
        t = np.pi * 0.62 + i / 19 * np.pi * 0.76 * 1.0
        q = c + [np.sin(t) * 0.086, 0.035, -0.02 + np.cos(t) * 0.100]
        pe.append((mechon(q, [np.sin(t), 0.1, np.cos(t)], 0.20 + 0.10 * rng.random(), 0.013, rng, 1.0, 12, 0.008, 0.018), "testa"))
    D.pon(pe, lambda P, N: np.array((0.055, 0.032, 0.020)) * (0.5 + 1.0 * ruido(P, 30, 2, 2)[:, None]), "pelo", None, None, 2200)

    # ─── hacha: el asta es un espinazo
    A = empuna(D, J)
    D.pon([(T([A(-0.66), A(0.86)], [0.0125, 0.0125], 10, 40), "arma")], (0.10, 0.07, 0.05), "hierro", None, None, 200)
    ve = []
    for i in range(30):
        z = -0.63 + i * 0.047
        ve.append((E(A(z), (0.0225, 0.0225, 0.0180)), "arma"))
        for w in (-1, 1):
            ve.append((cono(A(z), A(z - 0.014, -0.004, w * 0.044), 0.0095, 0.0025, 6), "arma"))
        ve.append((cono(A(z), A(z - 0.020, -0.046, 0), 0.0100, 0.0025, 6), "arma"))
    D.pon([v for i, v in enumerate(ve) if not (13 <= i // 4 < 16 and i % 4)], (0.44, 0.38, 0.26), "hueso", None, None, 2200)
    acero = lambda P, N: np.array((0.135, 0.135, 0.150)) * (0.6 + 0.7 * ruido(P, 14, 3, 2)[:, None])
    hoja(D, A, [(0.060, 0.46), (0.185, 0.50), (0.265, 0.66), (0.255, 0.84), (0.140, 0.965)], [0.05, 0.15, 0.20, 0.16, 0.02], 0.013, acero, "hierro", 900)
    hoja(D, A, [(-0.02, 0.62), (-0.10, 0.655), (-0.185, 0.72), (-0.225, 0.82)], [0.09, 0.07, 0.045, 0.01], 0.011, acero, "hierro", 420, -1)
    D.pon([(T([A(0.52, 0.02), A(0.80, 0.02)], [0.036, 0.036], 14, 12), "arma"), (cono(A(0.84), A(1.06), 0.026, 0.002, 10), "arma")], hierro, "hierro", cincel(0.003), None, 700)
    ce = curva([(0.10, 0.52), (0.19, 0.60), (0.20, 0.74), (0.12, 0.86)], 26)
    for w in (-1, 1):
        D.luz(tubo([A(q[1], q[0], w * 0.0125) for q in ce], np.interp(np.linspace(0, 1, 26), [0, 0.5, 1], [0.002, 0.0062, 0.002]), 6), "arma")
    return D


# ───────────────────────────────────────── Cernunnos: el señor astado


def cuerno(p, g, rng, esc=1.0):
    """asta de ciervo: tronco curvo con candiles. Devuelve tubos y sus puntos"""
    p = np.array(p, float)
    tr = curva([p, p + np.array([g * 0.14, 0.13, -0.10]) * esc, p + np.array([g * 0.36, 0.30, -0.16]) * esc, p + np.array([g * 0.50, 0.56, -0.08]) * esc, p + np.array([g * 0.44, 0.82, 0.08]) * esc], 40)
    out = [tubo(tr, np.interp(np.linspace(0, 1, 40), [0, 0.06, 0.5, 1], [0.034, 0.030, 0.023, 0.004]) * esc, 12)]
    for t, d, l in ((0.10, (g * 0.10, 0.18, 0.95), 0.24), (0.30, (g * 0.35, 0.35, 0.85), 0.27), (0.52, (g * 0.95, 0.25, 0.25), 0.27), (0.68, (g * 0.85, 0.50, -0.25), 0.25), (0.82, (-g * 0.35, 0.75, -0.35), 0.20)):
        q = tr[int(t * 39)]
        d = unit(np.array(d))
        out.append(tubo(curva([q - d * 0.01, q + d * l * esc * 0.5, q + d * l * esc * 0.85 + [0, 0.05 * esc, 0], q + d * l * esc + [0, 0.12 * esc, 0]], 14), np.linspace(0.019, 0.003, 14) * esc, 9))
    return out, tr


def cernunnos():
    D = Dios("cernunnos", "Cernunnos, el Astado")
    C, X, J = hombre(D, "guerrero", 1.24, 0.60)
    H = D.hueso
    rng = np.random.default_rng(9)
    cy, cz = J["neck"][1] + 0.01, -0.15
    cx = (-0.21, 0.0, 0.21)
    for i, c in enumerate("RCL"):
        for k in range(4):
            H(f"cp{c}{k}", (cx[i] * (1 + 0.12 * k), cy - 0.33 * k, cz - 0.035 * k), f"cp{c}{k - 1}" if k else "chest")
    for s, g in (("R", -1), ("L", 1)):
        H("fa" + s, (g * 0.13, 1.03, 0.11), "hips")
    H("barba0", J["head"] + [0, 0.005, 0.10], "head")
    H("barba1", J["head"] + [0, -0.16, 0.13], "barba0")
    D.huesos["jaw"] = dict(p=[round(float(v), 4) for v in J["head"] + [0, 0.055, 0.03]], r="head")
    W = pesos_de(D, C)
    y = lambda P: P[:, 1]
    hd = J["head"] + np.array([0, 0.085, 0.045])

    def corteza(P):
        """de cadera para abajo y en los hombros el cuerpo se vuelve madera"""
        k = sm(0.95, 0.70, y(P) + 0.10 * (ruido(P, 5, 3, 2) - 0.5)) + sm(0.16, 0.30, np.abs(P[:, 0]) + 0.10 * (ruido(P, 6, 3, 8) - 0.5)) * sm(1.38, 1.46, y(P))
        return np.clip(k + sm(0.60, 0.68, ruido(P, 2.6, 3, 21)) * 0.9, 0, 1)

    def vetas(P):
        q = P * [1, 0.16, 1] + 0.03 * (np.stack([ruido(P, 5, 2, s) for s in (1, 2, 3)], 1) - 0.5)
        return an.celdas(q, 26, 4)

    def pint(P):
        """espirales de gualda en el pecho y los brazos"""
        p = espiral(P, (0, J["chest"][1] + 0.06, 0.17), 0.105, (1, 0, 0), (0, 1, 0)) * (P[:, 2] > 0.02)
        for g in (-1, 1):
            p = p + espiral(P, (g * 0.15, J["spine"][1] - 0.01, 0.13), 0.055, (g, 0, 0), (0, 1, 0), 2.2, 1) * (P[:, 2] > 0.02)
        return np.clip(p, 0, 1)

    def ptel(P, N):
        r = ruido(P, 7, 4, 3)[:, None]
        k = corteza(P)[:, None]
        c = np.array([0.175, 0.105, 0.060]) * (0.6 + 0.7 * r)
        c = c * (1 - k) + np.array([0.070, 0.052, 0.034]) * (0.5 + 0.9 * r) * k
        m = (sm(0.56, 0.66, ruido(P, 3.4, 4, 17)) * k[:, 0] * sm(-0.2, 0.4, N[:, 1] + 0.3))[:, None]
        c = c * (1 - m) + np.array([0.045, 0.085, 0.018]) * (0.6 + 0.9 * ruido(P, 22, 3, 5)[:, None]) * m
        g = (pint(P) * (1 - k[:, 0]))[:, None]
        return c * (1 - g) + np.array([0.020, 0.075, 0.060]) * g

    def ttel(P, N):
        k = corteza(P)
        b, a = vetas(P)
        jun = sm(0, 0.016, b)
        luz = sm(0.0032, 0.0010, b) * k * sm(0.60, 0.70, ruido(P, 2.4, 2, 6))
        return k * (jun * (0.010 + 0.012 * a)) + (ruido(P, 40, 2, 3) - 0.5) * 0.002, luz * 0.9 + 0.35 * pint(P) * (1 - k), 1 - k * (1 - jun) * 0.7

    # cráneo de ciervo que le cubre la cara
    L = [
        (T([(0, J["neck"][1] - 0.04, -0.02), (0, J["neck"][1] + 0.06, 0.0), (0, hd[1] - 0.03, 0.02)], [0.115, 0.100, 0.085], 18), "neck"),
        (E(hd + [0, 0.010, -0.035], (0.098, 0.105, 0.115)), "head"),
    ]
    # pezuñas: las piernas acaban en tronco hendido
    for s, g in (("R", -1), ("L", 1)):
        f = J["ft" + s]
        L += [(T([f + [0, 0.10, -0.01], f + [0, 0.02, 0.0], (f[0], 0.02, f[2] + 0.02)], [0.060, 0.072, 0.092], 14), "ft" + s)]
    carne(D, Pieza(X, [tuple(f) for f in C.F]), ptel, ttel, W, L, paso=0.0072, meta=11000, sigma=0.028, suave=1)
    for s, g in (("R", -1), ("L", 1)):
        f = J["ft" + s]
        D.pon([(T([(f[0] + h * 0.036, 0.075, f[2] + 0.055), (f[0] + h * 0.042, 0.035, f[2] + 0.115), (f[0] + h * 0.026, 0.012, f[2] + 0.170)], [0.048, 0.044, 0.018], 12), "ft" + s) for h in (-1, 1)], (0.030, 0.024, 0.018), "asta", None, None, 380)

    hueso = lambda P, N: np.array([0.50, 0.44, 0.31]) * (0.55 + 0.6 * ruido(P, 14, 4, 2)[:, None])
    cr = [
        (E(hd + [0, 0.030, 0.030], (0.088, 0.070, 0.092)), "head"),
        (T([hd + [0, 0.020, 0.090], hd + [0, -0.030, 0.170], hd + [0, -0.085, 0.235], hd + [0, -0.110, 0.262]], [0.068, 0.048, 0.036, 0.024], 18), "head"),
    ]
    for g in (-1, 1):
        cr += [
            (T([hd + [g * 0.030, 0.052, 0.110], hd + [g * 0.072, 0.040, 0.082], hd + [g * 0.092, 0.012, 0.050]], [0.015, 0.018, 0.012], 10), "head"),
            (T([hd + [g * 0.086, -0.010, 0.055], hd + [g * 0.066, -0.040, 0.120], hd + [g * 0.038, -0.066, 0.175]], [0.014, 0.017, 0.010], 10), "head"),
        ]

    def tcr(P, N):
        q = P - hd
        oj = sum(sm(0.036, 0.018, np.linalg.norm((q - [g * 0.058, 0.010, 0.104]) * [1, 1.1, 0.7], axis=1)) for g in (-1, 1))
        na = sum(sm(0.020, 0.008, np.linalg.norm((q - [g * 0.014, -0.082, 0.236]) * [1, 0.7, 0.6], axis=1)) for g in (-1, 1))
        b, a = an.celdas(P, 22, 3)
        gr = sm(0.0035, 0.001, b) * sm(0.52, 0.6, ruido(P, 6, 2, 4))
        h = np.clip(oj + na, 0, 1)
        return -0.024 * h - 0.003 * gr, np.zeros(len(P)), 1 - 0.88 * h - 0.6 * gr

    D.pon(cr, hueso, "hueso", tcr, 0.0046, 2400, 0.02, 1)
    D.pon([(cono(hd + [g * 0.030, -0.055 - 0.012 * i, 0.150 + 0.020 * i], hd + [g * 0.028, -0.080 - 0.012 * i, 0.150 + 0.022 * i], 0.008, 0.003, 6), "head") for g in (-1, 1) for i in range(4)], hueso, "hueso", None, None, 200)
    D.pon([(T([hd + [-0.05, -0.075, 0.02], hd + [0, -0.115, 0.095], hd + [0.05, -0.075, 0.02]], [0.026, 0.034, 0.026], 12), "jaw")], ptel, "piel", None, None, 300)
    for g in (-1, 1):
        D.luz(E(hd + [g * 0.056, 0.010, 0.098], (0.0165, 0.0140, 0.0140)), "head")
    ast, pts = [], []
    for g in (-1, 1):
        t, tr = cuerno(hd + [g * 0.048, 0.085, 0.005], g, rng, 1.0)
        ast += [(q, "head") for q in t]
        pts.append(tr)
    D.pon(ast, lambda P, N: np.array([0.24, 0.17, 0.10]) * (0.5 + 0.8 * ruido(P, 16, 3, 3)[:, None]) * (0.8 + 1.1 * sm(hd[1] + 0.35, hd[1] + 0.95, y(P))[:, None]), "asta", None, None, 3000)
    # torques que cuelgan de las astas, y ascuas verdes en las puntas
    for tr, g in zip(pts, (-1, 1)):
        q = tr[24] + [0, -0.075, 0]
        D.pon([(anillo_en(q, 0.066, 0.0110, (0.2 * g, 0, 1), 30), "head")], ORO, "oro", cincel(0.0012), None, 340)
        for i in (16, 26, 34):
            D.luz(E(tr[i] + [0, 0.024, 0.012], (0.012, 0.018, 0.012)), "head")
    # barba de musgo y raíces
    ba = []
    for i in range(34):
        t = (i / 33 - 0.5) * 2.5
        q = hd + [np.sin(t) * 0.066, -0.082, 0.025 + np.cos(t) * 0.066]
        ba.append((mechon(q, [np.sin(t) * 0.6, -0.5, np.cos(t)], 0.30 + 0.12 * np.cos(t) + 0.05 * rng.random(), 0.0155, rng, 1.05, 12, 0.012), "barba0"))
    Vb, _, _ = ds.junta(ba)
    B_ = list(D.huesos)
    Wb = np.zeros((len(Vb), len(B_)))
    k = sm(hd[1] - 0.17, hd[1] - 0.32, Vb[:, 1])
    Wb[:, B_.index("barba0")], Wb[:, B_.index("barba1")] = 1 - k, k
    D.pon(ba, lambda P, N: np.array([0.075, 0.070, 0.030]) * (0.5 + 1.1 * ruido(P, 26, 3, 2)[:, None]), "pelo", None, None, 2400)
    D.partes[-1]["pelo_w"] = (Vb, Wb)
    # manto de hojas: ocho hileras que se solapan
    n = J["neck"]
    ho = []
    for f in range(6):
        for i in range(30 - f):
            t = i / (30 - f) * TAU + f * 0.11
            r = 0.115 + 0.036 * f
            q = np.array([np.sin(t) * 1.42 * r, n[1] + 0.030 - 0.030 * f - 0.024 * abs(np.sin(t)) * f * 0.9, n[2] - 0.012 + np.cos(t) * 1.02 * r])
            d = np.array([np.sin(t), 0, np.cos(t)])
            p = lamina(lambda u, v, q=q, d=d, l=0.125 + 0.03 * rng.random(): tuple(np.moveaxis(q + (v * l)[..., None] * unit(d * 0.8 + [0, -1, 0]) + ((u - 0.5) * 0.074 * np.sin(np.pi * v**0.7 * 0.96 + 0.05))[..., None] * np.cross(d, [0, 1, 0]) + (0.02 * np.sin(v * 2.6))[..., None] * (d + [0, 0.7, 0]), -1, 0)), 3, 6, 0.004)
            ho.append((p, "chest"))
    D.pon(ho, lambda P, N: np.array([0.060, 0.080, 0.022]) * (0.35 + 1.4 * ruido(P, 5, 2, 6)[:, None]) + np.array([0.070, 0.028, 0.004]) * sm(0.5, 0.7, ruido(P, 3, 2, 9))[:, None], "hoja", None, None, 3600)

    def capa(u, v):
        t = (u - 0.5) * 2
        P = np.stack([u.ravel() * 4, np.zeros(u.size), np.zeros(u.size)], -1)
        l = 1.30 * (0.78 + 0.32 * ruido(P, 2.2, 3, 4).reshape(u.shape))
        return t * (0.27 + 0.16 * v), cy - 0.02 - 0.03 * t * t - l * v, cz - 0.01 + 0.10 * t * t * (1 - 0.5 * v) - 0.17 * v + np.sin(u * 40) * 0.016 * v

    pelaje = lambda P, N: (0.022 * ruido(P * [1, 0.22, 1], 60, 3, 2), np.zeros(len(P)), 0.45 + 0.8 * ruido(P * [1, 0.22, 1], 60, 3, 2))
    manto(D, capa, [[f"cp{c}{k}" for k in range(4)] for c in "RCL"], lambda P, N: np.array([0.085, 0.052, 0.030]) * (0.5 + 0.9 * ruido(P, 6, 3, 3)[:, None]), "pelo", 80, 50, 4000, 0.016, pelaje)
    # taparrabos de piel, cinto de raíz y torque
    tr_ = X[masa(C, "hips", "spine") > 0.6]
    ci = np.array([alrededor(tr_, 1.075, t, 0.022, (0, 0), 0.03, 0.36) for t in np.linspace(0, TAU, 49)])
    D.pon([(tubo(ci + [0, 0.012 * h, 0] + 0.010 * np.stack([np.sin(np.linspace(0, 40, 49) + h), np.cos(np.linspace(0, 40, 49) + h), 0 * ci[:, 0]], -1), 0.014, 8), "hips") for h in (-1, 1)], (0.085, 0.055, 0.032), "madera", None, None, 1100)
    for s, g in (("R", -1), ("L", 1)):
        fal = lambda u, v, g=g: (g * (0.005 + 0.215 * u), 1.07 - (0.50 - 0.16 * u) * v * (0.86 + 0.14 * np.sin(u * 17)), 0.165 - 0.10 * u * u + 0.045 * v)
        D.pon([(lamina(fal, 26, 22, 0.012), "fa" + s)], lambda P, N: np.array([0.100, 0.062, 0.036]) * (0.5 + 0.9 * ruido(P, 7, 3, 3)[:, None]), "pelo", pelaje, None, 760)
        l, h = J["la" + s], J["ha" + s]
        banda(D, C, X, W, l, h, 0.52, 0.90, ("la" + s, "fw" + s), 0.012, ORO, "oro", cincel(0.0016, lambda P: lazo(P, 1.6)))
        # raíces que nacen de los hombros
        D.pon([(tubo(curva([J["ua" + s] + [g * 0.02, 0.06, z], J["ua" + s] + [g * 0.10, 0.15 + 0.03 * i, z * 1.6], J["ua" + s] + [g * (0.17 + 0.02 * i), 0.20 + 0.07 * i, z * 2.4]], 14), np.linspace(0.030, 0.004, 14), 9), "sh" + s) for i, z in enumerate((-0.05, 0.01, 0.06))], lambda P, N: ptel(P, N) * 0.8, "madera", None, None, 460)
    t = np.linspace(0.35, TAU - 0.35, 40)
    D.pon([(tubo([(np.sin(a) * 0.125, n[1] - 0.030 - 0.030 * np.cos(a), n[2] + 0.004 + np.cos(a) * 0.118) for a in t], 0.0150, 9), "chest")] + [(E((g * 0.043, n[1] - 0.058, n[2] + 0.116), (0.024, 0.024, 0.024)), "chest") for g in (-1, 1)], ORO, "oro", cincel(0.0014), None, 800)

    # ─── báculo: tejo vivo que abraza una piedra encendida
    A = empuna(D, J)
    pal = lambda z, k, f: A(z, 0.013 * np.sin(z * 9 + k), 0.013 * np.cos(z * 9 + k)) if f else A(z)
    D.pon([(tubo([pal(z, k, 1) for z in np.linspace(-0.80, 0.70, 60)], 0.0150, 8), "arma") for k in (0, 2.1, 4.2)], (0.105, 0.068, 0.040), "madera", None, None, 1500)
    ga = []
    for i in range(7):
        a = i / 7 * TAU
        r = lambda z, q: A(z, np.sin(a) * q, np.cos(a) * q)
        ga.append((tubo(curva([r(0.62, 0.012), r(0.74, 0.080), r(0.88, 0.095), r(1.00, 0.050), r(1.10, 0.075 if i % 2 else 0.02)], 18), np.linspace(0.017, 0.003, 18), 8), "arma"))
    D.pon(ga, (0.105, 0.068, 0.040), "madera", None, None, 1100)
    D.luz(E(A(0.86), (0.052, 0.052, 0.070)), "arma")
    D.pon([(cono(A(-0.78), A(-0.98), 0.024, 0.003, 9), "arma")], (0.05, 0.035, 0.022), "madera", None, None, 120)
    return D


# ───────────────────────────────────────── la Morrígan: la que elige


def morrigan():
    D = Dios("morrigan", "La Morrígan")
    C, X, J = hombre(D, "cazador", 1.03, 1.0)
    H = D.hueso
    rng = np.random.default_rng(13)
    n, hd = J["neck"], C.ojos[:, :3].mean(0)
    # C.ojos son las medidas sin ensanchar; la cabeza crece lo mismo que el pecho
    hd = np.array([0, J["spine"][1] + 0.02 - 0.0, 0]) * 0 + (np.array([0, C.J["spine"][1] + 0.02, 0]) + (hd - [0, C.J["spine"][1] + 0.02, 0]) * 1.03)
    al = {}
    for s, g in (("R", -1), ("L", 1)):
        q = [np.array(v) for v in ((g * 0.075, 1.42, -0.105), (g * 0.50, 1.74, -0.24), (g * 1.02, 1.66, -0.28), (g * 1.46, 1.40, -0.30))]
        al[s] = q
        H("al0" + s, q[0], "chest")
        H("al1" + s, q[1], "al0" + s)
        H("al2" + s, q[2], "al1" + s)
        H("fa" + s, (g * 0.12, 0.99, 0.07), "hips")
    for i, c in enumerate("RCL"):
        for k in range(3):
            H(f"pe{c}{k}", ((i - 1) * 0.075, hd[1] + 0.02 - 0.22 * k, -0.085 - 0.03 * k), f"pe{c}{k - 1}" if k else "head")
    for k in range(3):
        H(f"cp{k}", (0, 1.00 - 0.27 * k, -0.115 - 0.035 * k), f"cp{k - 1}" if k else "hips")
    W = pesos_de(D, C)
    y = X[:, 1]

    def gualda(P):
        """pintura de guerra azul: espirales en los brazos, el vientre y media cara"""
        k = espiral(P, (0.055, hd[1] - 0.030, 0.10), 0.040, (1, 0, 0), (0, 1, 0), 1.6, 2) * (P[:, 2] > 0.03)
        k = k + espiral(P, (0, J["spine"][1] + 0.02, 0.13), 0.075, (1, 0, 0), (0, 1, 0)) * (P[:, 2] > 0.03)
        an_ = np.arctan2(P[:, 2], P[:, 1] - 1.2 + np.abs(P[:, 0]) * 0.9)
        br = (np.abs(P[:, 0]) > 0.21) * sm(0.16, 0.08, np.abs((np.abs(P[:, 0]) * 13 + an_ * 0.45) % 1 - 0.5))
        return np.clip(k + br, 0, 1)

    def ptel(P, N):
        r = ruido(P, 9, 4, 3)[:, None]
        c = np.array([0.420, 0.375, 0.350]) * (0.82 + 0.30 * r)
        # ojos hundidos en sombra y labios casi negros
        q = P - hd
        so = sm(0.045, 0.014, np.linalg.norm((np.abs(q[:, :1]) * [1, 0, 0] + q * [0, 1, 1] - [0.032, 0.000, 0.010]) * [1, 1.3, 0.6], axis=1))[:, None]
        la = sm(0.022, 0.012, np.linalg.norm((q - [0, -0.073, 0.020]) * [0.8, 1.9, 0.5], axis=1))[:, None]
        c = c * (1 - 0.86 * so) + np.array([0.030, 0.010, 0.016]) * 0.86 * so
        c = c * (1 - 0.85 * la) + np.array([0.060, 0.008, 0.014]) * 0.85 * la
        g = (gualda(P) * 0.9)[:, None]
        # las manos se le ennegrecen como garras
        k = (sm(0.50, 0.60, np.abs(P[:, 0])))[:, None]
        c = c * (1 - g) + np.array([0.012, 0.035, 0.110]) * g
        return c * (1 - k) + np.array([0.018, 0.014, 0.018]) * k

    carne(D, Pieza(X, [tuple(f) for f in C.F]), ptel, None, W, [(E(hd + [0, 0.03, -0.09], (0.060, 0.070, 0.070)), "head")], paso=0.0056, meta=12000, sigma=0.02, suave=0)
    D.partes[-1]["mat"] = "piel"
    for e in C.ojos:
        q = np.array([0, C.J["spine"][1] + 0.02, 0])
        q = q + (e[:3] - q) * 1.03
        D.luz(E(q + [0, 0, 0.0085], (0.0150, 0.0088, 0.0110)), "head")
    tr = masa(C, "hips", "spine", "chest", "shR", "shL")
    cu = lambda P, N: np.array((0.026, 0.022, 0.028)) * (0.7 + 0.7 * ruido(P, 12, 3, 3)[:, None])
    # corsé de escamas negras con filo de bronce
    def esc_(P, N):
        a = np.arctan2(P[:, 0], P[:, 2]) * 11
        r = P[:, 1] * 42
        f = np.floor(r)
        u = (a + 0.5 * (f % 2)) % 1 - 0.5
        v = r - f
        d = np.hypot(u * 1.1, np.clip(0.55 - v, 0, 1))
        k = sm(0.55, 0.42, d)
        return 0.0060 * k * (1 - v * 0.7), np.zeros(len(P)), 0.45 + 0.65 * k * (0.5 + 0.5 * v)

    placa(D, C, X, W, np.minimum((tr - 0.60) * 0.3, entre(y, J["hips"][1] - 0.03, n[1] - 0.125 + 0.22 * np.abs(X[:, 0]))), 0.011, cu, "laca", esc_, 3400, 34, 0.008)
    placa(D, C, X, W, np.minimum(masa(C, "ulR", "ulL", "hips") - 0.5, entre(y, 0.60, J["hips"][1] + 0.03)), 0.007, cu, "cuero", None, 1500, 18)
    for s, g in (("R", -1), ("L", 1)):
        l, h, k, f, u = J["la" + s], J["ha" + s], J["ll" + s], J["ft" + s], J["ua" + s]
        placa(D, C, X, W, np.minimum(masa(C, "ll" + s, "ft" + s) - 0.45, k[1] + 0.05 - y), 0.009, cu, "cuero", None, 1000, 14)
        banda(D, C, X, W, k, f, 0.04, 0.80, ("ll" + s,), 0.016, BRONCE, "bronce", cincel(0.002, lambda P: lazo(P, 1.3)))
        banda(D, C, X, W, l, h, 0.26, 0.92, ("la" + s, "fw" + s), 0.010, BRONCE, "bronce", cincel(0.002, lambda P: lazo(P, 1.6)))
        # garras
        ga = []
        for q in "imrpt":
            a, b = J[f"{q}2{s}"], J[f"{q}3{s}"]
            d = unit(b - a)
            ga.append((cono(b + d * 0.014, b + d * 0.062, 0.0075, 0.0010, 7), f"{q}3{s}"))
        D.pon(ga, (0.020, 0.016, 0.020), "asta", None, None, 420)
        # plumas de los hombros
        pl = []
        for i in range(3):
            for j in range(9):
                t = -1.5 + 3.0 * j / 8
                q = u + [g * (0.004 + 0.018 * i), 0.062 - 0.030 * i, 0.058 * np.sin(t)]
                d = unit(np.array([g * (0.75 + 0.2 * np.cos(t)), 0.10 - 0.34 * i, 0.55 * np.sin(t)]))
                a, b = pluma(q, d, (0, 1, 0.1), 0.17 - 0.012 * i + 0.02 * rng.random(), 0.048, 0.10)
                pl += [(a, "sh" + s if i < 2 else "ua" + s)]
        D.pon(pl, lambda P, N: PLUMA(P), "pluma", None, None, 1300)
    PL = PLUMA
    # falda de plumas y paños rasgados
    fa = []
    ba = X[masa(C, "hips", "spine", "ulR", "ulL") > 0.6]
    for f in range(3):
        m = 22 - 2 * f
        for i in range(m):
            t = i / m * TAU + f * 0.14
            if abs(np.sin(t / 2)) < 0.30 and f == 0:
                continue
            q = alrededor(ba, J["hips"][1] + 0.035 - 0.035 * f, t, 0.016, (0, 0), 0.03, 0.34)
            d = unit(np.array([np.sin(t) * 0.34, -1, np.cos(t) * 0.34]))
            a, b = pluma(q, d, (np.sin(t), 0.2, np.cos(t)), 0.34 - 0.05 * f + 0.05 * rng.random(), 0.075, 0.06)
            fa.append((a, "fa" + ("L" if np.sin(t) > 0 else "R") if np.cos(t) > -0.2 else "hips"))
    D.pon(fa, lambda P, N: PL(P), "pluma", None, None, 2200)
    ci = np.array([alrededor(ba, J["hips"][1] + 0.045, t, 0.018, (0, 0), 0.03, 0.34) for t in np.linspace(0, TAU, 49)])
    D.pon([(tubo(ci, 0.0125, 8), "hips"), (disco(0.040, 0.018, 24).girar((1, 0, 0), np.pi / 2).mover(*ci[0]), "hips")], BRONCE, "bronce", cincel(0.002), None, 900)

    def cola(u, v):
        t = (u - 0.5) * 2
        P = np.stack([u.ravel() * 5, np.zeros(u.size), np.zeros(u.size)], -1)
        l = 0.86 * (0.70 + 0.45 * ruido(P, 2.4, 3, 8).reshape(u.shape))
        return t * (0.14 + 0.16 * v), 1.00 - l * v, -0.112 + 0.05 * t * t - 0.10 * v + np.sin(u * 30) * 0.012 * v

    manto(D, cola, [[f"cp{k}" for k in range(3)]] * 2, lambda P, N: np.array((0.030, 0.014, 0.022)) * (0.5 + 0.9 * ruido(P, 8, 3, 2)[:, None]), "lino", 50, 34, 1500, 0.006)

    # torques y corona de cráneo de cuervo
    t = np.linspace(0.35, TAU - 0.35, 36)
    D.pon([(tubo([(np.sin(a) * 0.086, n[1] - 0.012 - 0.022 * np.cos(a), n[2] + 0.010 + np.cos(a) * 0.082) for a in t], 0.0092, 8), "neck")] + [(E((g * 0.030, n[1] - 0.034, n[2] + 0.088), (0.0145, 0.0145, 0.0145)), "neck") for g in (-1, 1)], ORO, "oro", cincel(0.001), None, 600)
    cr = hd + [0, 0.088, 0.018]
    D.pon(
        [
            (E(cr + [0, 0.004, -0.040], (0.066, 0.046, 0.078)), "head"),
            (T([cr + [0, 0.006, 0.020], cr + [0, -0.004, 0.090], cr + [0, -0.034, 0.150], cr + [0, -0.062, 0.176]], [0.036, 0.022, 0.012, 0.002], 14), "head"),
        ],
        lambda P, N: np.array([0.50, 0.45, 0.35]) * (0.55 + 0.6 * ruido(P, 20, 3, 2)[:, None]) * (1 - 0.75 * sm(0.075, 0.13, P[:, 2] - cr[2]))[:, None],
        "hueso",
        lambda P, N: (-0.016 * sum(sm(0.026, 0.012, np.linalg.norm(P - cr - [g * 0.050, 0.008, 0.012], axis=1)) for g in (-1, 1)), np.zeros(len(P)), 1 - 0.85 * np.clip(sum(sm(0.026, 0.012, np.linalg.norm(P - cr - [g * 0.050, 0.008, 0.012], axis=1)) for g in (-1, 1)), 0, 1)),
        0.0040,
        1100,
        0.02,
        1,
    )
    co = []
    for i in range(15):
        t = (i / 14 - 0.5) * 2
        q = cr + [t * 0.066, 0.022 - 0.022 * t * t, -0.058 - 0.030 * (1 - t * t)]
        a, b = pluma(q, (t * 0.75, 1.0 - 0.35 * abs(t), -0.55), (0, 0.4, 1), 0.27 - 0.07 * abs(t) + 0.03 * rng.random(), 0.050, -0.16)
        co.append((a, "head"))
    D.pon(co, lambda P, N: PL(P), "pluma", None, None, 1000)
    # melena larga: un casco de pelo y mechas que cuelgan
    D.pon([(E(hd + [0, 0.052, -0.080], (0.082, 0.082, 0.098)), "head"), (E(hd + [0, -0.010, -0.110], (0.070, 0.090, 0.062)), "head")], lambda P, N: np.array((0.012, 0.010, 0.016)) * (0.6 + 1.0 * ruido(P, 24, 2, 2)[:, None]), "pelo", lambda P, N: (0.006 * ruido(P * [1, 0.2, 1], 90, 2, 3), np.zeros(len(P)), 0.6 + 0.6 * ruido(P * [1, 0.2, 1], 90, 2, 3)), 0.006, 900)
    pe = []
    B_ = list(D.huesos)
    for i in range(64):
        t = 0.95 + (TAU - 1.9) * i / 63
        c = 0 if np.sin(t) < -0.4 else 2 if np.sin(t) > 0.4 else 1
        q = hd + [np.sin(t) * 0.074, 0.055 - 0.05 * rng.random(), -0.070 + np.cos(t) * 0.082]
        pe.append((mechon(q, [np.sin(t) * 0.8, 0.05, np.cos(t) - 0.35], 0.60 + 0.16 * rng.random(), 0.0190, rng, 1.0, 12, 0.014, 0.030), "pe" + "RCL"[c] + "0"))
    Vb, _, D_ = ds.junta(pe)
    Wb = np.zeros((len(Vb), len(B_)))
    b_ = np.concatenate([[x] * len(v) for v, x in D_])
    k = np.clip((hd[1] + 0.02 - Vb[:, 1]) / 0.22 - 0.4, 0, 1.999)
    for c in "RCL":
        m = b_ == f"pe{c}0"
        for j in range(3):
            Wb[m, B_.index(f"pe{c}{j}")] = np.clip(1 - np.abs(k[m] - j), 0, 1)
    D.pon(pe, lambda P, N: np.array((0.012, 0.010, 0.016)) * (0.6 + 1.0 * ruido(P, 24, 2, 2)[:, None]), "pelo", None, None, 3800)
    D.partes[-1]["pelo_w"] = (Vb, Wb)

    # ─── alas: brazo de tres tramos y cuatro capas de plumas
    for s, g in (("R", -1), ("L", 1)):
        q = al[s]
        hu = [(T([q[0], (q[0] + q[1]) / 2 + [0, 0.02, 0], q[1]], [0.036, 0.044, 0.034], 12), "al0" + s), (T([q[1], (q[1] + q[2]) / 2 + [0, 0.04, 0], q[2]], [0.034, 0.028, 0.022], 12), "al1" + s), (T([q[2], (q[2] + q[3]) / 2 + [0, 0.02, 0], q[3]], [0.022, 0.015, 0.004], 10), "al2" + s)]
        D.pon(hu, lambda P, N: np.array((0.030, 0.026, 0.034)) * (0.6 + 0.8 * ruido(P, 30, 3, 3)[:, None]), "pluma", lambda P, N: (0.010 * ruido(P, 60, 2, 3), np.zeros(len(P)), 0.6 + 0.6 * ruido(P, 60, 2, 3)), 0.0075, 1500)
        ej = curva(q, 60)
        pl = []
        for capa_, m, l0, w0, z in ((0, 25, 0.92, 0.098, -0.014), (1, 25, 0.60, 0.088, 0.004), (2, 26, 0.36, 0.074, 0.016), (3, 26, 0.20, 0.060, 0.026)):
            for i in range(m):
                t = (i + 0.5) / m
                p = ej[int(t * 59)]
                b = "al0" if t < 0.36 else "al1" if t < 0.71 else "al2"
                # las primarias se abren en abanico hacia la punta
                a = np.interp(t, [0, 0.36, 0.71, 1], [-1.72, -1.52, -1.12, -0.10])
                d = np.array([g * np.cos(a), np.sin(a), -0.06])
                l = l0 * np.interp(t, [0, 0.3, 0.7, 0.92, 1], [0.62, 0.86, 1.06, 1.12, 0.92]) * (0.94 + 0.12 * rng.random())
                x, r_ = pluma(p + [0, 0, z], d, (0, 0.1, 1), l, w0, 0.05)
                pl.append((x, b + s))
        D.pon(pl, lambda P, N: PL(P), "pluma", None, None, 5200)

    # ─── lanza de hoja larga con un nudo de plumas
    A = empuna(D, J)
    D.pon([(T([A(-0.95), A(0.80)], [0.0135, 0.0135], 12, 40), "arma")], (0.040, 0.026, 0.022), "madera", None, None, 220)
    me = [(T([A(z0), A(z1)], [r, r], 14, 8), "arma") for z0, z1, r in ((-1.0, -0.90, 0.018), (-0.20, -0.17, 0.0175), (0.17, 0.20, 0.0175), (0.72, 0.86, 0.022))] + [(cono(A(-0.99), A(-1.10), 0.018, 0.002, 9), "arma")]
    D.pon(me, BRONCE, "bronce", cincel(0.0014), None, 700)
    an2 = [0.05, 0.13, 0.10, 0.07, 0.005]
    for g in (1, -1):
        hoja(D, A, [(0.0, 0.84), (0.004 * g, 0.94), (0.0, 1.10), (0.0, 1.27), (0.0, 1.42)], an2, 0.0105, (0.32, 0.33, 0.37), "acero", 420, g)
    for w in (-1, 1):
        D.luz(tubo([A(z, 0.0, w * 0.0112) for z in np.linspace(0.90, 1.32, 20)], np.interp(np.linspace(0, 1, 20), [0, 0.3, 1], [0.002, 0.0065, 0.0015]), 6), "arma")
    pl = []
    for i in range(12):
        t = i / 12 * TAU
        pl.append((pluma(A(0.76, np.sin(t) * 0.018, np.cos(t) * 0.018), A(0.40, np.sin(t) * 0.15, np.cos(t) * 0.15) - A(0.76), (np.sin(t), np.cos(t), 0.1), 0.21, 0.040, 0.10)[0], "arma"))
    D.pon(pl, lambda P, N: PL(P), "pluma", None, None, 500)
    return D


# ───────────────────────────────────────── Each-Uisge: el caballo de agua


def uisge():
    D = Dios("uisge", "Each-Uisge, el Caballo del Lago")
    H = D.hueso
    rng = np.random.default_rng(21)
    H("cuerpo", (0, 1.30, 0))
    H("pecho", (0, 1.34, 0.42), "cuerpo")
    H("cuello0", (0, 1.52, 0.66), "pecho")
    H("cuello1", (0, 1.88, 0.92), "cuello0")
    H("head", (0, 2.16, 1.10), "cuello1")
    H("jaw", (0, 2.03, 1.16), "head")
    col = [np.array(q) for q in ((0, 1.44, -0.78), (0, 1.36, -1.00), (0, 1.12, -1.14), (0, 0.86, -1.22), (0, 0.60, -1.28))]
    for i in range(4):
        H(f"cola{i}", col[i], f"cola{i - 1}" if i else "cuerpo")
    # la crin cuelga en tres cadenas a un lado del cuello
    cn = [np.array(q) for q in ((0, 1.70, 0.70), (0, 1.96, 0.86), (0, 2.20, 1.02))]
    for i, q in enumerate(cn):
        b = "cuello0" if i < 1 else "cuello1" if i < 2 else "head"
        H(f"cr{i}0", q, b)
        H(f"cr{i}1", q + [0, -0.28, -0.06], f"cr{i}0")
    L = []
    for s, g in (("R", -1), ("L", 1)):
        H("or" + s, (g * 0.070, 2.300, 1.075), "head")
        a, b, c, d = (np.array(q) for q in ((g * 0.200, 1.26, 0.50), (g * 0.205, 0.82, 0.44), (g * 0.195, 0.34, 0.47), (g * 0.195, 0.115, 0.54)))
        for n_, q, r in (("fa", a, "pecho"), ("ft", b, "fa" + s), ("fp", c, "ft" + s), ("fc", d, "fp" + s)):
            H(n_ + s, q, r)
        L += [
            (E(a + [-g * 0.045, 0.10, -0.03], (0.150, 0.215, 0.190)), "fa" + s),
            (T([a + [-g * 0.03, 0.02, -0.01], (a + b) / 2 + [g * 0.01, 0.06, 0.010], b + [0, 0.02, 0]], [0.135, 0.098, 0.066], 16), "fa" + s),
            (E(b + [0, 0, 0.012], (0.062, 0.070, 0.066)), "ft" + s),
            (T([b, (b + c) / 2, c], [0.058, 0.040, 0.040], 14), "ft" + s),
            (E(c, (0.047, 0.050, 0.050)), "fp" + s),
            (T([c, (c + d) / 2, d], [0.042, 0.037, 0.046], 14), "fp" + s),
        ]
        a, b, c, d, e = (np.array(q) for q in ((g * 0.185, 1.28, -0.58), (g * 0.215, 0.88, -0.44), (g * 0.200, 0.54, -0.80), (g * 0.195, 0.28, -0.74), (g * 0.195, 0.115, -0.68)))
        for n_, q, r in (("ba", a, "cuerpo"), ("bt", b, "ba" + s), ("bp", c, "bt" + s), ("bc", e, "bp" + s)):
            H(n_ + s, q, r)
        L += [
            (E(a + [-g * 0.030, 0.07, -0.02], (0.175, 0.230, 0.235)), "ba" + s),
            (T([a + [-g * 0.01, -0.04, -0.01], (a + b) / 2 + [g * 0.015, 0.03, -0.05], b], [0.180, 0.150, 0.086], 16), "ba" + s),
            (T([b, (b + c) / 2 + [0, 0.02, -0.02], c], [0.084, 0.062, 0.046], 14), "bt" + s),
            (E(c + [0, 0.010, -0.020], (0.045, 0.060, 0.056)), "bp" + s),
            (T([c, d, e], [0.043, 0.036, 0.046], 14), "bp" + s),
        ]
    L += [
        (E((0, 1.36, 0.44), (0.235, 0.300, 0.330)), "pecho"),
        (E((0, 1.22, 0.62), (0.170, 0.210, 0.190)), "pecho"),
        (E((0, 1.36, 0.02), (0.245, 0.265, 0.420)), "cuerpo"),
        (E((0, 1.38, -0.50), (0.250, 0.265, 0.340)), "cuerpo"),
        (T([(0, 1.44, 0.50), (0, 1.64, 0.76), (0, 1.90, 0.95), (0, 2.12, 1.06)], [0.215, 0.165, 0.125, 0.108], 20), "cuello0"),
        (T([(0, 1.86, 0.90), (0, 2.04, 1.02), (0, 2.16, 1.10)], [0.125, 0.115, 0.108], 18), "cuello1"),
        (E((0, 2.185, 1.170), (0.094, 0.110, 0.140)), "head"),
        (T([(0, 2.180, 1.24), (0, 2.080, 1.42), (0, 1.990, 1.57), (0, 1.965, 1.63)], [0.092, 0.066, 0.060, 0.046], 18), "head"),
    ]
    for g in (-1, 1):
        L += [(E((g * 0.076, 2.215, 1.235), (0.026, 0.026, 0.040)), "head"), (E((g * 0.062, 2.110, 1.190), (0.042, 0.075, 0.075)), "head"), (E((g * 0.034, 2.010, 1.600), (0.024, 0.026, 0.026)), "head")]
    for i in range(4):
        L.append((T([col[i], col[i + 1]], [0.052 - 0.011 * i, 0.042 - 0.011 * i], 12), f"cola{i}"))

    def costillas(P):
        """el costado podrido: huecos entre costillas por donde se ve el agua"""
        w = (P[:, 2] * 6.6 + 0.55 * (P[:, 1] - 1.35)) % 1
        z = sm(0.34, 0.24, np.abs(P[:, 2] - 0.06)) * sm(0.23, 0.13, np.abs(P[:, 1] - 1.33)) * sm(0.10, 0.17, np.abs(P[:, 0]))
        r = sm(0.40, 0.55, ruido(P, 3.1, 3, 6) + 0.18)
        return z * r, sm(0.16, 0.28, np.abs(w - 0.5))

    def ptel(P, N):
        r = ruido(P, 5, 4, 4)[:, None]
        c = np.array([0.026, 0.044, 0.042]) * (0.55 + 0.95 * r)
        k = sm(0.80, 0.25, P[:, 1] + 0.25 * (ruido(P, 5, 3, 8) - 0.5))[:, None]
        c = c * (1 - k) + np.array([0.020, 0.034, 0.018]) * k
        # percebes y limo claro en el lomo
        v = sm(0.60, 0.70, ruido(P, 4.2, 4, 15))[:, None]
        c = c * (1 - 0.7 * v) + np.array([0.10, 0.135, 0.085]) * 0.7 * v * (0.6 + 0.8 * r)
        z, w = costillas(P)
        h = (z * w)[:, None]
        hu = (z * (1 - w))[:, None] * 0.75
        c = c * (1 - hu) + np.array([0.33, 0.31, 0.22]) * hu
        return c * (1 - h) + np.array([0.010, 0.030, 0.034]) * h

    def ttel(P, N):
        z, w = costillas(P)
        q = P * [1, 0.30, 1]
        me = ruido(q, 60, 3, 2)
        b, a = an.celdas(P, 30, 7)
        pc = sm(0.008, 0.002, b) * sm(0.62, 0.70, ruido(P, 4.2, 4, 15))
        return 0.0050 * me - 0.034 * z * w - 0.004 * pc, 0.85 * z * w * sm(0.5, 0.9, w), 0.55 + 0.6 * me - 0.3 * pc

    D.pon(L, ptel, "piel", talla=ttel, paso=0.0125, meta=11000, sigma=0.065, suave=1)
    # cascos hendidos
    ca = []
    for s, g in (("R", -1), ("L", 1)):
        for b, z in (("fc", 0.545), ("bc", -0.675)):
            x = g * 0.195
            ca.append((torno([(0.001, 0.0), (0.080, 0.0), (0.084, 0.012), (0.056, 0.115), (0.001, 0.120)], 26).escalar((1, 1, 1.12)).mover(x, 0.0, z + 0.012), b + s))
    D.pon(ca, (0.020, 0.022, 0.020), "asta", None, None, 900)
    for s, g in (("R", -1), ("L", 1)):
        ore = lambda u, v, g=g: (g * (0.066 + 0.030 * u) + 0.0 * v, 2.285 + 0.165 * u, 1.085 - 0.02 * u + (v - 0.5) * 0.075 * np.sin(np.pi * np.clip(u * 0.9 + 0.1, 0, 1)) ** 0.6)
        D.pon([(lamina(ore, 14, 8, 0.012), "or" + s)], (0.022, 0.034, 0.032), "cuero", None, None, 200)
        D.luz(E((g * 0.088, 2.205, 1.262), (0.0170, 0.0185, 0.0240)), "head")
    # quijada de fiera
    D.pon([(T([(0, 2.065, 1.18), (0, 1.990, 1.32), (0, 1.930, 1.47), (0, 1.915, 1.575)], [0.066, 0.048, 0.040, 0.030], 16), "jaw")], ptel, "cuero", None, 0.010, 900)
    D.pon([(E((0, 1.985, 1.42), (0.030, 0.012, 0.130)), "jaw")], (0.12, 0.020, 0.030), "piel", None, None, 160)
    di = []
    for g in (-1, 1):
        for i in range(9):
            t = i / 8
            z = 1.36 + 0.25 * t
            x = g * (0.050 - 0.020 * t)
            l = 0.030 + 0.030 * (i in (6, 7)) + 0.010 * rng.random()
            y0 = 2.045 - 0.085 * t
            di.append((cono((x, y0, z), (x, y0 - l, z + 0.006), 0.0100, 0.0014, 6), "head"))
            di.append((cono((x * 0.88, y0 - 0.075, z - 0.01), (x * 0.88, y0 - 0.075 + l * 0.9, z - 0.004), 0.0092, 0.0014, 6), "jaw"))
    D.pon(di, (0.46, 0.42, 0.28), "hueso", None, None, 900)
    # crin y cola: algas largas y mojadas
    alga = lambda P, N: np.array((0.022, 0.044, 0.020)) * (0.5 + 1.2 * ruido(P, 12, 3, 5)[:, None]) + np.array((0.030, 0.016, 0.004)) * ruido(P, 4, 2, 9)[:, None]
    cr, B_ = [], list(D.huesos)
    ej = curva([(0, 1.62, 0.52), (0, 1.80, 0.74), (0, 2.06, 0.94), (0, 2.30, 1.09)], 60)
    for i in range(70):
        t = i / 69
        q = ej[int(t * 59)] + [rng.normal(0, 0.012), 0, 0]
        g = 1 if rng.random() < 0.72 else -1
        c = min(2, int(t * 2.999))
        cr.append((tubo(curva([q, q + [g * 0.10, 0.03, -0.02], q + [g * (0.17 + 0.03 * rng.random()), -0.20, -0.05], q + [g * (0.18 + 0.04 * rng.random()), -0.42 - 0.18 * rng.random(), -0.09]], 12), np.interp(np.linspace(0, 1, 12), [0, 0.5, 1], [0.018, 0.022, 0.002]), 6, 0.30), f"cr{c}0"))
    for i in range(9):
        q = np.array([rng.normal(0, 0.022), 2.31, 1.10])
        cr.append((tubo(curva([q, q + [0, 0.02, 0.09], q + [rng.normal(0, 0.03), -0.10, 0.17], q + [rng.normal(0, 0.05), -0.24, 0.19]], 11), np.linspace(0.017, 0.002, 11), 6, 0.35), "head"))
    Vb, _, D_ = ds.junta(cr)
    b_ = np.concatenate([[x] * len(v) for v, x in D_])
    Wb = np.zeros((len(Vb), len(B_)))
    for c in range(3):
        m = b_ == f"cr{c}0"
        k = sm(cn[c][1] - 0.18, cn[c][1] - 0.38, Vb[m, 1])
        Wb[m, B_.index(f"cr{c}0")], Wb[m, B_.index(f"cr{c}1")] = 1 - k, k
    Wb[b_ == "head", B_.index("head")] = 1
    D.pon(cr, alga, "hoja", None, None, 3600)
    D.partes[-1]["pelo_w"] = (Vb, Wb)
    co = []
    for i in range(34):
        a = rng.random() * TAU
        o = np.array([np.cos(a) * 0.045, np.sin(a) * 0.03, 0])
        p = [col[0] + o * 0.6] + [col[k] + o * (1 + 0.8 * k) + [0, -0.02 * k, 0] for k in range(1, 5)] + [col[4] + o * 4.6 + [0, -0.22 - 0.12 * rng.random(), -0.02]]
        co.append((tubo(curva(p, 18), np.interp(np.linspace(0, 1, 18), [0, 0.5, 1], [0.020, 0.024, 0.003]), 6, 0.4), "cola0"))
    Vb, _, _ = ds.junta(co)
    Wb = np.zeros((len(Vb), len(B_)))
    k = np.clip((1.44 - Vb[:, 1]) / 0.26 - 0.3, 0, 3)
    for j in range(4):
        Wb[:, B_.index(f"cola{j}")] = np.clip(1 - np.abs(k - j), 0, 1)
    D.pon(co, alga, "hoja", None, None, 2400)
    D.partes[-1]["pelo_w"] = (Vb, Wb)
    # brida de bronce encantada: quien la quita, manda
    H("brida", (0, 2.08, 1.36), "head")
    aro = lambda c, rx, ry, inc: tubo([np.array(c) + [np.sin(t) * rx, np.cos(t) * ry * np.cos(inc), np.cos(t) * ry * np.sin(inc)] for t in np.linspace(0, TAU, 33)], 0.0135, 8)
    br = [(aro((0, 2.055, 1.405), 0.084, 0.092, 0.70), "brida"), (aro((0, 2.150, 1.215), 0.112, 0.150, 0.55), "brida")]
    for g in (-1, 1):
        br += [
            (T([(g * 0.086, 2.050, 1.41), (g * 0.108, 2.10, 1.32), (g * 0.112, 2.155, 1.22)], [0.0115] * 3, 8), "brida"),
            (disco(0.036, 0.014, 20).girar((0, 0, 1), -g * np.pi / 2).mover(g * 0.088, 2.050, 1.410), "brida"),
            (T([(g * 0.092, 2.040, 1.41), (g * 0.20, 1.82, 1.26), (g * 0.22, 1.62, 0.98), (g * 0.15, 1.72, 0.66)], [0.0095] * 4, 8), "cuello0"),
        ]
        D.luz(E((g * 0.102, 2.050, 1.410), (0.010, 0.020, 0.020)), "brida")
    D.pon(br, BRONCE, "bronce", cincel(0.0016), None, 1900)
    # algas y una red vieja sobre el lomo
    re_ = []
    for i in range(16):
        z = rng.uniform(-0.62, 0.40)
        g = -1 if i % 2 else 1
        q = np.array([g * 0.10, 1.615, z])
        re_.append((tubo(curva([q, q + [g * 0.14, -0.06, 0.02], q + [g * 0.185, -0.28, rng.normal(0, 0.05)], q + [g * 0.18, -0.56 - 0.2 * rng.random(), rng.normal(0, 0.08)]], 12), np.interp(np.linspace(0, 1, 12), [0, 0.5, 1], [0.016, 0.022, 0.002]), 6, 0.28), "cuerpo" if z < 0.2 else "pecho"))
    D.pon(re_, alga, "hoja", None, None, 900)
    return D


# ───────────────────────────────────────── Crom Cruach: el ídolo del llano


def _roca(P, oro=0.5, semilla=3):
    """piedra gris con pan de oro que se cae a trozos"""
    r = ruido(P, 4, 4, semilla)[:, None]
    c = np.array([0.135, 0.135, 0.120]) * (0.55 + 0.9 * r)
    m = sm(0.60, 0.70, ruido(P, 3.1, 4, 17))[:, None]
    c = c * (1 - m) + np.array([0.040, 0.070, 0.018]) * m
    k = sm(oro, oro + 0.035, ruido(P, 2.3, 4, semilla + 8))
    return ds.dorado(c, k)


def _grieta(P, N, esc=3.2, k=1.0):
    b, a = an.celdas(P + 0.10 * (np.stack([ruido(P, 2.2, 3, s) for s in (1, 2, 3)], 1) - 0.5), esc, 5)
    g = sm(0.030, 0.006, b)
    fr = sm(0.54, 0.64, ruido(P, 1.5, 2, 12))
    return -0.040 * g * k + (ruido(P, 9, 4, 4) - 0.5) * 0.030 + (ruido(P, 34, 3, 6) - 0.5) * 0.008, g * fr, 1 - 0.55 * g


def crom():
    """Busto de piedra con tres caras, manos sueltas y un aro de sol. 1 = 1,5 m"""
    D = Dios("crom", "Crom Cruach, el Encorvado")
    H = D.hueso
    H("cuerpo", (0, 0, 0))
    H("cabeza", (0, 1.52, 0.02), "cuerpo")
    H("jaw", (0, 1.72, 0.10), "cabeza")
    H("halo", (0, 1.98, -0.30), "cuerpo")
    MA = {}
    for s, g in (("R", -1), ("L", 1)):
        MA[s] = np.array([g * 1.55, 0.95, 0.70])
        H("mano" + s, MA[s], "cuerpo")
    # cuerpo: menhir encorvado, brazos en relieve y ropaje de surcos
    L = [
        (E((0, 0.36, 0), (0.86, 0.62, 0.74)), "cuerpo"),
        (E((0, 0.92, 0.00), (0.74, 0.58, 0.60)), "cuerpo"),
        (E((0, 1.30, 0.02), (0.66, 0.34, 0.46)), "cuerpo"),
    ]
    for g in (-1, 1):
        L += [(E((g * 0.56, 1.26, 0.02), (0.26, 0.25, 0.28)), "cuerpo"), (T([(g * 0.72, 1.18, 0.10), (g * 0.78, 0.84, 0.30), (g * 0.40, 0.62, 0.62), (g * -0.10, 0.66 + 0.09 * g, 0.66)], [0.17, 0.15, 0.125, 0.10], 14), "cuerpo")]

    def tcu(P, N):
        h, l, c = _grieta(P, N, 2.6)
        p = espiral(P, (0, 1.12, 0.58), 0.20, (1, 0, 0), (0, 1, 0)) * (P[:, 2] > 0.25)
        su = sm(0.20, 0.06, np.abs((np.arctan2(P[:, 0], P[:, 2] + 0.02) * 6.5 + 0.8 * np.sin(P[:, 1] * 6)) % 1 - 0.5)) * sm(0.60, 0.42, P[:, 1])
        og = sm(0.07, 0.03, np.abs(P[:, 1] - 0.10 - 0.02 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 24)))
        return h - 0.030 * p - 0.035 * su - 0.02 * og, np.clip(l + 0.9 * p, 0, 1), c * (1 - 0.35 * su)

    D.pon(L, lambda P, N: _roca(P, 0.53), "losa", tcu, 0.022, 7000, 0.05, 2)
    # cabeza de tres caras
    c = np.array([0, 1.98, 0.02])
    K = [(E(c, (0.44, 0.50, 0.44)), "cabeza"), (T([(0, 1.42, 0.02), (0, 1.62, 0.02)], [0.34, 0.33], 24), "cabeza")]
    R = lambda a, v: c + np.array([np.sin(a) * v[2] + np.cos(a) * v[0], v[1], np.cos(a) * v[2] - np.sin(a) * v[0]])
    for i in range(3):
        a = i * TAU / 3
        K += [
            (T([R(a, (-0.26, 0.13, 0.36)), R(a, (0, 0.10, 0.47)), R(a, (0.26, 0.13, 0.36))], [0.065, 0.085, 0.065], 14), "cabeza"),
            (T([R(a, (0, 0.10, 0.45)), R(a, (0, -0.06, 0.55)), R(a, (0, -0.11, 0.49))], [0.050, 0.075, 0.050], 14), "cabeza"),
            (E(R(a, (-0.19, -0.05, 0.38)), (0.10, 0.075, 0.10)), "cabeza"),
            (E(R(a, (0.19, -0.05, 0.38)), (0.10, 0.075, 0.10)), "cabeza"),
            (T([R(a, (-0.17, -0.20, 0.37)), R(a, (0, -0.17, 0.44)), R(a, (0.17, -0.20, 0.37))], [0.030, 0.042, 0.030], 12), "cabeza"),
            (T([R(a, (-0.15, -0.36, 0.32)), R(a, (0, -0.40, 0.40)), R(a, (0.15, -0.36, 0.32))], [0.060, 0.080, 0.060], 12), "cabeza"),
        ]

    def tca(P, N):
        h, l, k = _grieta(P, N, 3.4, 0.7)
        oj = np.zeros(len(P))
        bo = np.zeros(len(P))
        for i in range(3):
            a = i * TAU / 3
            for g in (-1, 1):
                oj = np.maximum(oj, sm(0.105, 0.060, np.linalg.norm((P - R(a, (g * 0.155, 0.015, 0.40))) * [1, 1.35, 1], axis=1)))
            bo = np.maximum(bo, sm(0.120, 0.075, np.linalg.norm((P - R(a, (0, -0.275, 0.385))) * [0.75, 1.5, 0.75], axis=1)))
        x = np.maximum(oj, bo)
        return h * (1 - x) - 0.085 * x, l * (1 - x), k * (1 - 0.8 * x)

    D.pon(K, lambda P, N: _roca(P, 0.46, 6), "losa", tca, 0.017, 8000, 0.05, 2)
    for i in range(3):
        a = i * TAU / 3
        for g in (-1, 1):
            D.luz(E(R(a, (g * 0.155, 0.012, 0.375)), (0.046, 0.034, 0.046)), "cabeza")
        D.luz(T([R(a, (-0.075, -0.275, 0.350)), R(a, (0, -0.270, 0.372)), R(a, (0.075, -0.275, 0.350))], [0.012, 0.022, 0.012], 8), "cabeza")
        # cuernos cortos de oro sobre cada ceño
        for g in (-1, 1):
            q = R(a, (g * 0.20, 0.33, 0.24))
            D.pon([(cono(q, R(a, (g * 0.34, 0.62, 0.30)), 0.060, 0.008, 12, comba=(0, -0.03, 0)), "cabeza")], ORO, "oro", cincel(0.006), None, 180)
    # aro de sol con doce rayos
    n = 73
    t = np.linspace(0, TAU, n)
    z0 = -0.34
    aro = [(tubo([(np.sin(q) * r, 1.98 + np.cos(q) * r, z0) for q in t], g_, 10), "halo") for r, g_ in ((0.78, 0.040), (0.94, 0.022))]
    for i in range(12):
        q = i / 12 * TAU
        d = np.array([np.sin(q), np.cos(q), 0])
        o = np.array([0, 1.98, z0])
        aro.append((cono(o + d * 0.93, o + d * (1.32 if i % 3 == 0 else 1.14), 0.050, 0.006, 10), "halo"))
        D.luz(E(o + d * 0.86 + [0, 0, 0.022], (0.026, 0.026, 0.018)), "halo")
    D.pon(aro, ORO, "oro", cincel(0.004), None, 3400)
    # manos de piedra
    for s, g in (("R", -1), ("L", 1)):
        o = MA[s]
        q = lambda x, y, z: o + np.array([g * x, y, z])
        M = [(E(q(0, 0, 0), (0.25, 0.115, 0.27)), "mano" + s), (T([q(0.02, 0.02, -0.20), q(0.03, 0.05, -0.42)], [0.155, 0.175], 16), "mano" + s)]
        for i, (x, l) in enumerate(((-0.170, 0.30), (-0.060, 0.36), (0.055, 0.34), (0.165, 0.26))):
            M.append((T([q(x, 0.01, 0.18), q(x * 1.08, 0.055, 0.18 + l * 0.5), q(x * 1.12, -0.015, 0.18 + l), q(x * 1.12, -0.090, 0.20 + l * 1.12)], [0.072, 0.070, 0.062, 0.044], 12), "mano" + s))
        M.append((T([q(-0.20, 0.0, -0.06), q(-0.34, 0.01, 0.08), q(-0.36, -0.05, 0.22)], [0.080, 0.070, 0.046], 12), "mano" + s))
        D.pon(M, lambda P, N: _roca(P, 0.52, 11), "losa", lambda P, N: _grieta(P, N, 4.2, 0.6), 0.014, 2600, 0.05, 1)
        D.pon([(anillo_en(q(0.03, 0.045, -0.36), 0.185, 0.034, (0, 0.12, 1), 34), "mano" + s), (anillo_en(q(-0.062, 0.045, 0.30), 0.074, 0.018, (0, 0.1, 1), 24), "mano" + s)], ORO, "oro", cincel(0.005), None, 800)
        D.luz(E(q(0, 0.105, 0.02), (0.060, 0.018, 0.060)), "mano" + s)
    return D


def idolo():
    """una de las doce piedras: menhir con una cara dormida"""
    D = Dios("idolo", "Piedra del llano")
    D.hueso("cuerpo", (0, 0, 0))
    for i in range(3):
        D.hueso(f"nada{i}", (0, -1, 0), "cuerpo")
    L = [(E((0, 0.35, 0), (0.42, 0.55, 0.32)), "cuerpo"), (E((0.02, 0.95, 0), (0.37, 0.62, 0.28)), "cuerpo"), (E((0.04, 1.42, -0.01), (0.28, 0.40, 0.23)), "cuerpo")]
    L += [(T([(-0.17, 1.33, 0.19), (0.03, 1.30, 0.27), (0.22, 1.33, 0.18)], [0.045, 0.055, 0.045], 12), "cuerpo"), (T([(0.03, 1.30, 0.26), (0.03, 1.13, 0.33), (0.03, 1.08, 0.29)], [0.034, 0.050, 0.032], 12), "cuerpo")]

    def tid(P, N):
        h, l, c = _grieta(P, N, 3.6, 0.7)
        oj = np.zeros(len(P))
        for g in (-1, 1):
            oj = np.maximum(oj, sm(0.070, 0.040, np.linalg.norm((P - [0.03 + g * 0.10, 1.235, 0.26]) * [1, 1.5, 0.8], axis=1)))
        bo = sm(0.080, 0.048, np.linalg.norm((P - [0.03, 0.99, 0.29]) * [0.7, 2.0, 0.8], axis=1))
        ogam = sm(0.30, 0.12, np.abs((P[:, 1] * 15) % 1 - 0.5)) * sm(0.075, 0.055, np.abs(P[:, 0] + 0.02)) * sm(0.85, 0.78, P[:, 1]) * (P[:, 2] > 0.1) * (ruido(np.c_[np.floor(P[:, 1] * 15), 0 * P[:, 0], 0 * P[:, 0]], 0.9, 1, 3) > 0.42)
        x = np.maximum(oj, bo)
        return h * (1 - x) - 0.045 * x - 0.020 * ogam, np.clip(l * 0.5 + x * 0.8 + ogam * 0.9, 0, 1), c * (1 - 0.6 * x)

    D.pon(L, lambda P, N: _roca(P, 0.62, 4), "losa", tid, 0.014, 2200, 0.05, 2)
    D.luz(E((0.03, 1.0, 0.0), (0.03, 0.03, 0.03)), "cuerpo")
    return D


def PLUMA(P):
    """negro de cuervo con reflejo azul y violeta"""
    r = ruido(P, 6, 3, 4)[:, None]
    k = sm(0.45, 0.70, ruido(P, 3.2, 2, 7))[:, None]
    return np.array([0.014, 0.014, 0.022]) * (0.6 + 0.9 * r) + np.array([0.006, 0.022, 0.050]) * k * r + np.array([0.022, 0.004, 0.030]) * (1 - k) * r


QUIEN = {"dullahan": dullahan, "cernunnos": cernunnos, "morrigan": morrigan, "uisge": uisge, "crom": crom, "idolo": idolo}

if __name__ == "__main__":
    base.RAIZ = RAIZ
    rapido = "--rapido" in sys.argv
    for h in sys.argv[1:]:
        if h in QUIEN:
            setattr(ds, h, QUIEN[h])
            bpy.ops.wm.read_factory_settings(use_empty=True)
            ds.hacer(h, 1024 if rapido or h == "idolo" else 2048, os.path.join(RAIZ, "public", "anomalias"), (1, 2, 1) if rapido else (4, 5, 4))
    _ = piedra
