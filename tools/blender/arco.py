"""El arco de cuchillas de Ylva, su flecha y su carcaj: se modelan, se despliegan y se hornean aparte de la ropa.

    python3 tools/blender/arco.py --res 2048
Deja public/campeones/cazador_arco.bin y cazador_arco_{c,n,o}.webp. El juego dobla las palas al tensar: por eso el arco se guarda destensado.

Ejes del arco: Z a lo largo (pala alta en +Z), X hacia el blanco, Y a los lados. La flecha apunta a +Z desde el culatín; el carcaj abre hacia +Y.
"""

import os
import sys

import bpy
import cv2
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
if AQUI not in sys.path:
    sys.path.insert(0, AQUI)
import armar
import base
import hornear
import materiales
from heroes import ACERO, BRONCE, CUERO, HUESO, MADERA, ORO_VIEJO
from piezas import TAU, Pieza, disco, esfera, lamina, pluma, rejilla, torno, tubo, unir, vec

PUNTA, COMBA, PUNO = 0.735, 0.165, 0.1  # las mismas medidas que usa cazador.js para doblarlo
GRUPOS = ["arco", "flecha", "carcaj"]
LUGAR = {"arco": (0, 0, 0), "flecha": (0.7, 0, 0), "carcaj": (1.4, 0, 0)}
BRASA = (0.10, 0.42, 0.36)
ACERO_NEGRO = (0.20, 0.215, 0.235)


def eje(z):
    """por dónde pasa el centro de la pala: recurvada, con la punta vuelta al frente"""
    s = np.maximum(0, np.abs(z) - PUNO) / (PUNTA - PUNO)
    return -COMBA * 1.06 * s**1.45 + 0.03 * np.maximum(0, s - 0.8) / 0.2


def pala(z0, z1, ancho, fondo, n=26, m=12, k=0.72):
    """barrido por el eje de la pala: sección redondeada; ancho y fondo van de z0 a z1"""
    z = np.linspace(z0, z1, n)
    u = (z - z0) / (z1 - z0)
    a = np.linspace(0, TAU, m, endpoint=False)
    c, s = np.cos(a), np.sin(a)
    c, s = np.sign(c) * np.abs(c) ** k, np.sign(s) * np.abs(s) ** k
    w = np.interp(u, np.linspace(0, 1, len(ancho)), ancho)
    h = np.interp(u, np.linspace(0, 1, len(fondo)), fondo)
    P = np.stack([eje(z)[None] + c[:, None] * h[None], s[:, None] * w[None], np.broadcast_to(z, (m, n))], -1)
    uv = np.stack(np.meshgrid(a / TAU, u, indexing="ij"), -1)
    p = rejilla(P, uv, cierra_u=True, volteo=True)
    p.F += [tuple(i * n for i in range(m)), tuple(i * n + n - 1 for i in range(m))[::-1]]
    p.par += [False, False]
    p.fuente = [-1] * len(p.F)
    return p


def cuchilla(lomo, filo, grosor, n=34):
    """hoja entre dos curvas (n, 2) en XZ: lomo grueso, canal de sangre y bisel hasta el filo"""
    v = np.array([0, 0.12, 0.22, 0.30, 0.40, 0.48, 0.66, 0.9, 1.0])
    g = np.array([0.80, 1.0, 1.0, 0.58, 0.58, 1.0, 0.92, 0.22, 0.03])
    t = np.linspace(0, 1, n)
    L, F = lomo(t), filo(t)
    fino = np.minimum(1, np.linalg.norm(F - L, axis=1) / 0.03) ** 0.7
    XZ = L[:, None] + (F - L)[:, None] * v[None, :, None]
    y = grosor * g[None] * fino[:, None]
    uv = np.stack(np.meshgrid(t, 1 - v, indexing="ij"), -1)
    caras = []
    for s in (1, -1):
        P = np.stack([XZ[..., 0], s * y, XZ[..., 1]], -1)
        caras.append(rejilla(P, uv, volteo=s > 0))
    p = unir(caras)
    m, k = n * len(v), len(v)
    for i in range(n - 1):  # el lomo y el filo se cierran
        for j, d in ((0, 1), (k - 1, 0)):
            q = (i * k + j, (i + 1) * k + j, (i + 1) * k + j + m, i * k + j + m)
            p.F.append(q if d else q[::-1])
            p.par.append(True)
    for i, d in ((0, 0), (n - 1, 1)):
        q = tuple(i * k + j for j in range(k)) + tuple(i * k + j + m for j in range(k))[::-1]
        p.F.append(q if d else q[::-1])
        p.par.append(False)
    p.fuente = [-1] * len(p.F)
    return p


def _entre(t, xs, ys):
    """curva suave por puntos"""
    from scipy.interpolate import PchipInterpolator

    return PchipInterpolator(xs, ys)(t)


def hoja_de_pala():
    """media luna que nace en la abrazadera, engorda a media pala y se afila más allá de la punta"""
    z = lambda t: 0.150 + 0.735 * t

    def lomo(t):
        q = z(t)
        fuera = np.maximum(0, q - PUNTA)
        return np.c_[eje(np.minimum(q, PUNTA)) + 0.006 - 0.30 * fuera - 1.1 * fuera**2, q]

    def filo(t):
        w = _entre(t, [0, 0.05, 0.10, 0.17, 0.40, 0.62, 0.82, 0.94, 1.0], [0.016, 0.062, 0.036, 0.040, 0.068, 0.078, 0.060, 0.030, 0.001])
        q = z(t) + _entre(t, [0, 0.05, 0.12, 0.5, 1.0], [-0.004, -0.034, -0.004, 0.006, 0.0])
        return np.c_[lomo(t)[:, 0] + w, q]

    return cuchilla(lomo, filo, 0.0056), lomo, filo


def ogham(lomo, filo):
    """marcas de la lengua de los árboles, grabadas en el canal: son lo que brilla"""
    out = []
    t = 0.24
    for grupo in (3, 1, 4, 2, 3, 5):
        for _ in range(grupo):
            L, F = lomo(np.array([t]))[0], filo(np.array([t]))[0]
            for s in (1, -1):
                a = L + (F - L) * 0.24
                b = L + (F - L) * 0.47 + [0, 0.006]
                y = 0.0049 * s
                out.append(tubo([(a[0], y, a[1]), (b[0], y, b[1])], 0.0013, 4, 0.6))
            t += 0.0125
        t += 0.021
    return unir(out).de("brillo", BRASA, em=1.0)


def argolla(z, largo, ancho, fondo, labios=True):
    """abrazadera de bronce que muerde pala y hoja"""
    P = []
    cx = float(eje(np.array([z]))[0]) + fondo[0]
    for a, b, k in ((0, 1, 1.0), (0, 0.16, 1.14), (0.84, 1, 1.14)) if labios else ((0, 1, 1.0),):
        t = torno([(0.6, 0), (0.97, 0), (1, 0.12), (1, 0.88), (0.97, 1), (0.6, 1)], 16)
        V = t.V.copy()
        t.V = np.c_[cx + V[:, 2] * fondo[1] * k, V[:, 0] * ancho * k, z + largo * (a + (b - a) * V[:, 1])]
        P.append(t.de("bronce", BRONCE, dibujo="nudo" if k == 1.0 and largo > 0.03 else None))
    return P


def atadura(z0, z1, vueltas, ancho, fondo, r=0.0021):
    """cordón enrollado a la pala"""
    a = np.linspace(0, TAU * vueltas, int(vueltas * 9))
    z = np.linspace(z0, z1, len(a))
    return tubo(np.c_[eje(z) + np.cos(a) * fondo, np.sin(a) * ancho, z], r, 4)


def arco():
    P = []
    for s in (1, -1):
        Q = [
            pala(PUNO - 0.012, PUNTA - 0.02, [0.0185, 0.0195, 0.0165, 0.0105], [0.0165, 0.0125, 0.0100, 0.0070], 30).de("madera", (0.20, 0.095, 0.04), angulo=50),
            # nervio de asta por la cara de la cuerda
            pala(PUNO + 0.03, PUNTA - 0.05, [0.0095, 0.0085, 0.0045], [0.0195, 0.0140, 0.0088], 22, 8, 1.0).mover(-0.0022, 0, 0).de("asta", HUESO, angulo=60),
            # culatín de hueso con la ranura de la cuerda
            pala(PUNTA - 0.045, PUNTA + 0.028, [0.0115, 0.0125, 0.0070, 0.0100, 0.0055], [0.0085, 0.0095, 0.0060, 0.0085, 0.0045], 14).de("hueso", HUESO, angulo=60),
        ]
        h, lomo, filo = hoja_de_pala()
        Q.append(h.de("temple", ACERO_NEGRO, angulo=24))
        Q.append(ogham(lomo, filo))
        Q += argolla(0.182, 0.046, 0.0225, (0.012, 0.030))
        Q += argolla(0.420, 0.030, 0.0185, (0.010, 0.025))
        Q += argolla(0.628, 0.024, 0.0140, (0.008, 0.020))
        Q.append(atadura(0.262, 0.312, 9, 0.0205, 0.0145).de("cuero", CUERO))
        Q.append(atadura(0.520, 0.556, 7, 0.0165, 0.0120).de("cuero", CUERO))
        for z in (0.205, 0.435):  # remaches
            for y in (1, -1):
                Q.append(esfera((float(eje(np.array([z]))[0]) + 0.026, y * 0.0165, z), 0.0042, 10, 6).de("oro", ORO_VIEJO))
        # plumas de cuervo atadas bajo la primera abrazadera
        for i, (dx, dy) in enumerate(((-0.55, 0.10), (-0.28, -0.12))):
            b, r = pluma((float(eje(np.array([0.24]))[0]) - 0.012, 0.004 * (1 - 2 * i), 0.240), (dx, dy, 0.8), (0.4, 1 - 2 * i, 0), 0.135 - 0.025 * i, 0.030, 0.10)
            Q += [b.de("pluma", (0.022, 0.024, 0.036)), r.de("hueso", (0.12, 0.10, 0.09))]
        for q in Q:
            if s < 0:
                q.V = q.V * [1, 1, -1]
                q.F = [f[::-1] for f in q.F]
            P.append(q)
    # empuñadura: alma de madera, cuero trenzado y collares
    P.append(torno([(0.4, -0.105), (0.92, -0.105), (1.0, -0.085), (0.90, -0.045), (0.98, 0.0), (0.90, 0.045), (1.0, 0.085), (0.92, 0.105), (0.4, 0.105)], 18))
    V = P[-1].V.copy()
    P[-1].V = np.c_[V[:, 2] * 0.0195, V[:, 0] * 0.0168, V[:, 1]]
    P[-1].de("cuero", (0.11, 0.055, 0.03))
    for f in (0, np.pi):
        for d in (1, -1):
            a = np.linspace(0, d * TAU * 5.5, 46)
            z = np.linspace(-0.080, 0.080, 46)
            P.append(tubo(np.c_[np.cos(a + f) * 0.0196, np.sin(a + f) * 0.0170, z], 0.0021, 4).de("cuero", CUERO))
    for s in (1, -1):
        P += argolla(s * 0.100 - 0.011, 0.022, 0.0215, (0.0, 0.0235))
    # guarda: una cuchilla corta delante de los nudillos, sostenida por los collares
    zz = lambda t: -0.113 + 0.226 * t
    lom = lambda t: np.c_[0.010 + 0.048 * np.sin(np.pi * t) ** 0.6, zz(t)]
    fil = lambda t: np.c_[0.016 + 0.048 * np.sin(np.pi * t) ** 0.6 + 0.022 * np.sin(np.pi * t) ** 0.8, zz(t)]
    P.append(cuchilla(lom, fil, 0.0050, 28).de("temple", ACERO_NEGRO, angulo=24))
    return P


def flecha(largo=0.8):
    P = [tubo([(0, 0, z) for z in np.linspace(0.012, largo - 0.06, 5)], [0.0043, 0.0046, 0.0047, 0.0046, 0.0042], 8).de("madera", (0.34, 0.20, 0.10))]
    P.append(tubo([(0, 0, 0), (0, 0, 0.006), (0, 0, 0.020)], [0.0050, 0.0058, 0.0052], 8).de("hueso", HUESO))
    # punta de dos filos con barbas
    n = 14
    z0, z1 = largo - 0.075, largo + 0.04
    zz = lambda t: z0 + (z1 - z0) * t
    for s in (1, -1):
        w = lambda t: _entre(t, [0, 0.10, 0.22, 0.6, 1.0], [0.020, 0.0195, 0.0165, 0.0105, 0.0004])
        lom = lambda t: np.c_[np.zeros_like(t), zz(t)]
        fil = lambda t, s=s: np.c_[s * w(t), zz(t) - 0.018 * np.exp(-((t / 0.10) ** 2))]
        q = cuchilla(lom, fil, 0.0036, n)
        if s < 0:
            q.F = [f[::-1] for f in q.F]
        P.append(q.de("acero", ACERO, angulo=24))
    P.append(tubo([(0, 0, largo - 0.100), (0, 0, largo - 0.085), (0, 0, largo - 0.045)], [0.0052, 0.0068, 0.0050], 9).de("bronce", BRONCE))
    P.append(tubo([(0, 0, largo - 0.121), (0, 0, largo - 0.106)], 0.0054, 8).de("brillo", BRASA, em=1.0))
    for k in range(3):
        a = k * TAU / 3 + 0.5
        d = vec(np.cos(a), np.sin(a), 0)

        def f(u, v, d=d):
            alto = 0.0045 + 0.026 * u * np.sin(np.pi * np.clip(v * 0.86 + 0.14, 0, 1)) ** 0.6
            q = d * alto[..., None] + vec(0, 0, 1) * (0.030 + 0.125 * v - 0.020 * u * (1 - v))[..., None]
            return q[..., 0], q[..., 1], q[..., 2]

        P.append(lamina(f, 3, 9, 0.0014).de("pluma", (0.42, 0.40, 0.34) if k else (0.05, 0.30, 0.27)))
    for z in (0.028, 0.158):
        P.append(tubo([(0, 0, z), (0, 0, z + 0.012)], 0.0056, 8).de("soga", (0.30, 0.10, 0.06)))
    return P


def carcaj():
    """estuche ovalado de cuero repujado, boca y contera de bronce"""
    k = np.array([1.0, 1.0, 0.78])
    cuerpo = torno([(0.036, -0.440), (0.041, -0.40), (0.046, -0.25), (0.051, -0.08), (0.054, -0.012)], 28)
    dentro = torno([(0.054, -0.012), (0.048, -0.004), (0.045, -0.06), (0.030, -0.12), (1e-4, -0.121)], 28)
    P = [cuerpo.de("cuero", (0.17, 0.085, 0.04), dibujo="trenza"), dentro.de("cuero", (0.03, 0.018, 0.012))]
    P.append(torno([(0.0555, -0.052), (0.0585, -0.047), (0.0570, -0.040), (0.0575, -0.014), (0.0600, -0.007), (0.0575, 0.002), (0.0520, 0.001), (0.0500, -0.010)], 28).de("bronce", BRONCE, dibujo="nudo"))
    P.append(torno([(1e-4, -0.475), (0.012, -0.472), (0.030, -0.455), (0.0385, -0.436), (0.0405, -0.408), (0.0435, -0.402), (0.0420, -0.392)], 28).de("bronce", BRONCE))
    for y in (-0.150, -0.315):
        r = np.interp(y, [-0.44, -0.40, -0.25, -0.08], [0.036, 0.041, 0.046, 0.051])
        P.append(torno([(r - 0.002, y - 0.013), (r + 0.0045, y - 0.011), (r + 0.0050, y + 0.011), (r - 0.001, y + 0.013)], 28).de("cuero", (0.075, 0.035, 0.02)))
        P.append(torno([(1e-4, 0.004), (0.010, 0.0035), (0.013, 0.0), (0.0125, -0.003)], 16).girar((1, 0, 0), np.pi / 2).mover(0, y, (r + 0.005) / k[2] * k[2] + 0.001).de("oro", ORO_VIEJO))
    P.append(disco(0.026, 0.006, 26).girar((1, 0, 0), np.pi / 2).mover(0, -0.232, 0.046).de("bronce", BRONCE, dibujo="triskel"))
    for p in P:
        p.V = p.V * k
    return P


def montar():
    P = []
    for g, L in zip(GRUPOS, (arco(), flecha(), carcaj())):
        for p in L:
            p.hueco = g
            P.append(p)
    U = dict(par=[], fuente=[], luv=[], pieza=[], prio=[])
    V, F, G, MI, mats, lug, n = [], [], [], [], [], [], 0
    A = {q: [] for q in ("C", "puv", "em", "srf", "suave")}
    for ip, p in enumerate(P):
        m, f0 = len(p.V), len(F)
        U["par"] += list(p.par)
        U["fuente"] += [q + f0 if q >= 0 else -1 for q in p.fuente] + [-1] * (len(p.F) - len(p.fuente))
        U["pieza"] += [ip] * len(p.F)
        U["prio"] += [(1.25 if p.mat in ("temple", "bronce") else 1.0) * (0.7 if p.mat in ("brillo", "soga") else 1)] * len(p.F)
        e = hornear._escala_uv(p.V, p.F, p.uv, p.par)
        for q, pa in zip(p.F, p.par):
            w = p.uv[list(q)].astype(float).copy()
            if pa and np.ptp(w[:, 0]) > 0.5 and len(q) == 4:
                w[w[:, 0] < 0.5, 0] += 1
            U["luv"].append(w * e)
        t = (p.mat, p.dibujo)
        if t not in mats:
            mats.append(t)
        V.append(p.V)
        F += [tuple(int(i) + n for i in q) for q in p.F]
        G += [GRUPOS.index(p.hueco)] * len(p.F)
        MI += [mats.index(t)] * len(p.F)
        A["C"].append(np.broadcast_to(p.col, (m, 3)))
        A["puv"].append(p.uv)
        A["em"].append(np.full(m, p.em))
        A["srf"].append(np.full(m, materiales.SRF[p.mat]))
        A["suave"].append(np.full(m, p.angulo))
        lug.append(np.tile(LUGAR[p.hueco], (m, 1)))
        n += m
    V, lug = np.vstack(V), np.vstack(lug)
    D = {q: np.concatenate(v) for q, v in A.items()}
    D.update(V=V, uv=U, capa=np.zeros(n), tela=np.zeros(n), W=np.zeros((n, 4), "f"))
    D["W"][:, 0] = 1
    o = base.malla("cazador_arco", V + lug, F, base.limpiar("Hallgrim arco"))
    me = o.data
    assert len(me.polygons) == len(F)
    base.atributo(me, "reposo", "FLOAT_VECTOR", V)
    base.atributo(me, "C", "FLOAT_COLOR", np.c_[D["C"], np.ones(n)])
    base.atributo(me, "pli", "FLOAT", np.zeros(n, "f"))
    base.atributo(me, "puv", "FLOAT_VECTOR", np.c_[D["puv"], np.zeros(n)])
    for t, d in mats:
        me.materials.append(materiales.crear(f"HG arco {t}" + (f" {d}" if d else ""), t, d))
    me.polygons.foreach_set("material_index", np.array(MI, "i"))
    me.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
    hornear._cantos(me, D["suave"])
    return o, np.array(G), D


def hacer(res=2048, lado=1024, carpeta="public/campeones", tmp="/tmp/horno", cocer=True):
    os.makedirs(tmp, exist_ok=True)
    o, G, D = montar()
    uv = hornear.desplegar(o, res, D)
    mallas = armar.malla_ropa(o, G, D, uv, GRUPOS)
    blob, meshes = armar.empacar(mallas)
    armar.escribir(dict(v=1, id="cazador_arco", meshes=meshes), blob, os.path.join(carpeta, "cazador_arco.bin"))
    print("   mallas", {g: (m["n"], m["t"]) for g, m in meshes.items()})
    if cocer:
        hornear.hornear(o, res, tmp, "cazador_arco", (6, 12, 4))
        for k, l, q in (("color", lado, 88), ("normal", lado, 90), ("orm", lado // 2, 84)):
            armar.webp(cv2.imread(os.path.join(tmp, f"cazador_arco_{k}.png")), os.path.join(carpeta, f"cazador_arco_{k[0]}.webp"), l, q)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(tmp, "cazador_arco.blend")), compress=True, copy=True)
    return o


if __name__ == "__main__":
    import argparse

    ap = argparse.ArgumentParser()
    ap.add_argument("--res", type=int, default=2048)
    ap.add_argument("--sin-horno", action="store_true")
    ar = ap.parse_args()
    base.RAIZ = os.path.join(AQUI, "..", "..")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    hacer(ar.res, cocer=not ar.sin_horno)
