"""Moradores de Annwn, el pantano: dos de oficio humano (ahogado y druida) y dos esculpidos (sabueso y Balor).

    python3 tools/blender/annwn.py ahogado druida        → src/data/annwn-data.js
    python3 tools/blender/annwn.py sabueso [balor] [--rapido]  → public/anomalias/<id>.bin y sus texturas
Usa las mismas herramientas que enemigos.py y dioses.py sin cambiarlas.
"""

import json
import os
import sys

import bpy
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import anomalias as an
import atuendo
import base
import dioses as ds
import enemigos as en_
from atuendo import HUESOS, TAU, Cuerpo, poner, ruido, sm
from dioses import Dios, E, T, cono
from enemigos import el, en, funde, piel_de, pieza, tb, testa, tonel
from heroes import eje_z
from piezas import Pieza, barril, curva, disco, esfera, extruir, lamina, tubo, unit

RAIZ = os.path.join(AQUI, "..", "..")
SALIDA = os.path.join(RAIZ, "src", "data", "annwn-data.js")
BRONCE = (0.42, 0.30, 0.13)
VERDIN = (0.10, 0.26, 0.20)
LODO = np.array([0.050, 0.034, 0.020])


def embarra(P, C, y=0.62):
    """barro que sube por las piernas y se corta en un borde sucio"""
    for p in P:
        if getattr(p, "hueco", "").startswith("arma"):
            continue
        n = ruido(p.V, 11, 3, 5)
        k = sm(y + 0.10, y - 0.12, p.V[:, 1] + 0.22 * (n - 0.5))
        t = getattr(p, "tinte", None)
        p.tinte = (np.ones(len(p.V)) if t is None else t) * (1 - 0.72 * k)
    return P


def triskel(r, col, z=0.0):
    """tres espirales en relieve"""
    out = []
    for i in range(3):
        a0 = i / 3 * TAU
        q = [((r * 0.42 * (1 - t) + 0.004) * np.cos(a0 * 1 + t * 8.2) + np.cos(a0) * r * 0.48, (r * 0.42 * (1 - t) + 0.004) * np.sin(a0 + t * 8.2) + np.sin(a0) * r * 0.48, z) for t in np.linspace(0, 1, 26)]
        out.append(tubo(q, np.linspace(0.010, 0.005, 26), 6).de("bronce", col, "escudo"))
    return out


def escudo_celta():
    """largo, con espina y umbo de bronce comido por el verdín"""
    a = np.linspace(0, TAU, 33)[:-1]
    s = lambda t: np.sign(t) * np.abs(t) ** 0.72
    C = [(0.27 * s(np.cos(t)), 0.52 * s(np.sin(t))) for t in a]
    cu = extruir(C, 0.030, 0.008)
    cu.V[:, 2] += 0.055 * (1 - (cu.V[:, 0] / 0.27) ** 2) - 0.02
    cu.de("madera_pintada", (0.075, 0.115, 0.080), "escudo")
    cu.mancha = (tuple(LODO * 1.4), 6.0)
    P = [cu]
    L = np.array(C + C[:1])
    P.append(tubo(np.c_[L, 0.055 * (1 - (L[:, 0] / 0.27) ** 2) - 0.010], 0.016, 6).de("bronce", BRONCE, "escudo"))
    P.append(tubo([(0, -0.46, 0.052), (0, -0.2, 0.066), (0, 0.2, 0.066), (0, 0.46, 0.052)], [0.008, 0.024, 0.024, 0.008], 8).de("bronce", BRONCE, "escudo"))
    P.append(esfera((0, 0, 0.062), (0.095, 0.120, 0.052), 20, 12).de("bronce", VERDIN, "escudo"))
    for y in (-0.29, 0.29):
        P += [q.mover(0, y, 0) for q in triskel(0.105, BRONCE, 0.062)]
    for p in P:
        p.V = p.V + [0, -0.02, 0.085]
    return en("shd", P)


def espada_celta():
    b = [(-0.021, 0.10), (-0.030, 0.30), (-0.036, 0.48), (-0.026, 0.62), (0, 0.76), (0.026, 0.62), (0.036, 0.48), (0.030, 0.30), (0.021, 0.10)]
    h = extruir(b, 0.012, 0.004)
    h.V = np.c_[h.V[:, 0], h.V[:, 2], h.V[:, 1]]
    h.F = [tuple(reversed(f)) for f in h.F]
    h.de("hierro", (0.26, 0.20, 0.15), "arma")
    h.mancha = ((0.20, 0.07, 0.03), 14.0)
    P = [h, eje_z([(-0.09, 0.001), (-0.088, 0.015), (0.07, 0.014), (0.075, 0.001)], 9).de("cuero", (0.06, 0.04, 0.03), "arma")]
    P.append(tubo(curva([(-0.065, 0, 0.115), (-0.03, 0, 0.085), (0.03, 0, 0.085), (0.065, 0, 0.115)], 12), 0.012, 7).de("bronce", BRONCE, "arma"))
    P.append(tubo(curva([(-0.045, 0, -0.125), (-0.02, 0, -0.092), (0.02, 0, -0.092), (0.045, 0, -0.125)], 12), 0.011, 7).de("bronce", BRONCE, "arma"))
    return en("wpR", P)


def algas(C, sitios, rng, col=(0.030, 0.075, 0.026)):
    """hierbas del fondo que cuelgan"""
    out = []
    for b, o, d, l in sitios:
        A = C.J[b] + np.array(o)
        for k in range(3):
            v = unit(np.array(d) + rng.normal(0, 0.25, 3) * [1, 0.3, 1])
            q = curva([A, A + v * l * 0.4 + rng.normal(0, 0.012, 3), A + v * l * 0.75 + rng.normal(0, 0.02, 3), A + v * l * rng.uniform(0.85, 1.15) + [0, -0.03, 0]], 10)
            t = tubo(q, np.linspace(0.013, 0.004, 10), 5, 0.22, arriba=(1, 0, 0.3)).de("hoja", col, b)
            out.append(pieza(t, "manto", C))
            A = A + rng.normal(0, 0.030, 3) * [1, 0.2, 0.6]
    return out


def ahogado():
    """Guerrero hundido con su escudo: carne lavada, túnica podrida y hierbas del fondo"""
    C = Cuerpo("guerrero")
    c = C.ojos[:, :3].mean(0)
    ca = C.J["hips"][1]
    rng = np.random.default_rng(7)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.04, 0.16, 0.0, 0.05, 0.09), 0.012, 2, tenso=60).de("lana", (0.080, 0.085, 0.060)))
    P[0].roto = 0.06
    P.append(tonel(C, ca + 0.05, ca - 0.34, 0.172, 0.225, (0.070, 0.076, 0.052), "lana", 8))
    P[-1].roto = 0.16
    P.append(pieza(barril((0, 0, C.J["hips"][2] + 0.004), ca + 0.015, ca + 0.065, 0.206, 0.180, None, 40, 3, 0.012).de("cuero", (0.070, 0.045, 0.028), "cuerpo"), "cintura", C))
    P.append(pieza(disco(0.042, 0.016, 20).girar((1, 0, 0), np.pi / 2).mover(0, ca + 0.04, C.J["hips"][2] + 0.190).de("bronce", VERDIN, "hips"), "cintura", C))
    # torques abierto por delante
    n = C.J["neck"]
    a = np.linspace(0.32, TAU - 0.32, 34)
    P.append(pieza(tubo([(np.sin(t) * 0.112, n[1] - 0.020 - 0.026 * np.cos(t), n[2] + 0.012 + np.cos(t) * 0.112) for t in a], 0.0125, 8).de("bronce", BRONCE, "chest"), "torso", C))
    for g in (-1, 1):
        P.append(pieza(el((g * 0.036, n[1] - 0.046, n[2] + 0.118), (0.020, 0.020, 0.020)).de("bronce", BRONCE, "chest"), "torso", C))
    # casco hendido, con la cresta rota
    k = funde([el(c + [0, 0.050, -0.072], (0.108, 0.098, 0.122))], 0.008, 2)
    ok = [f for f in k.F if k.V[list(f)].mean(0)[1] > c[1] + 0.028]
    P.append(testa(C, Pieza(k.V, ok).de("bronce", (0.20, 0.22, 0.13), "head")))
    P[-1].mancha = (VERDIN, 9.0)
    P.append(testa(C, barril((0, 0, c[2] - 0.075), c[1] + 0.022, c[1] + 0.046, 0.112, 0.126, None, 36, 3, 0.010).de("bronce", BRONCE, "head")))
    P.append(testa(C, tubo([c + [0, 0.142, -0.075], c + [0, 0.185, -0.080], c + [0.012, 0.205, -0.085]], [0.022, 0.012, 0.004], 8).de("bronce", BRONCE, "head")))
    # pelo mojado
    for i in range(16):
        t = np.interp(i, [0, 15], [1.0, TAU - 1.0])
        d = np.array([np.sin(t), 0, np.cos(t)])
        q = c + [0, 0.03, -0.078] + d * 0.098
        P.append(testa(C, tb([q, q + d * 0.014 + [0, -0.09, 0], q + d * 0.004 + [0, -0.17 - 0.05 * rng.random(), 0]], [0.016, 0.013, 0.003], 6).de("pelo", (0.030, 0.034, 0.022), "head")))
    P += [testa(C, el(e[:3] + [0, 0, 0.003], (0.0155, 0.0100, 0.0125)).de("brillo", (0.40, 1.0, 0.72), "head", em=1.0)) for e in C.ojos]
    P += algas(C, [("uaL", (0.02, 0.07, 0), (0.25, -1, -0.1), 0.40), ("uaR", (-0.02, 0.07, 0), (-0.25, -1, -0.1), 0.34), ("chest", (0.06, 0.08, 0.10), (0.1, -1, 0.35), 0.32), ("hips", (-0.14, 0.03, 0.12), (-0.1, -1, 0.3), 0.42), ("hips", (0.10, 0.03, -0.16), (0.1, -1, -0.4), 0.46), ("laR", (0, 0, 0), (-0.1, -1, 0), 0.26)], rng)
    P.append(piel_de(C, (0.185, 0.235, 0.180), P))
    P[-1].mancha = ((0.095, 0.130, 0.105), 7.0)
    return C, embarra(P, C, 0.66), espada_celta() + escudo_celta(), 9200, {}


def druida():
    """Druida de tejo: sayo largo, máscara de corteza con cuernos de rama y bastón con raíces vivas"""
    C = Cuerpo("sacerdote")
    c = C.ojos[:, :3].mean(0)
    ca = C.J["hips"][1]
    rng = np.random.default_rng(11)
    lana, hoja = (0.170, 0.165, 0.125), (0.035, 0.085, 0.030)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.04, 0.55, 0.0, 0.05, 0.09), 0.018, 2, tenso=50).de("lana", lana))
    P += poner("manos", C.cascara(C.c_brazo(0.30, 1.55), 0.020, 2, tapa=0.02).de("lana", lana))
    P.append(tonel(C, ca + 0.05, ca - 0.86, 0.172, 0.262, lana, "lana", 11))
    P[-1].roto = 0.10
    P.append(tonel(C, ca + 0.055, ca - 0.42, 0.182, 0.238, (0.060, 0.080, 0.045), "lana", 9))
    P[-1].roto = 0.12
    P.append(pieza(tubo([(np.sin(t) * 0.196, ca + 0.045, C.J["hips"][2] + 0.004 + np.cos(t) * 0.172) for t in np.linspace(0, TAU, 33)], 0.016, 8).de("soga", (0.24, 0.19, 0.11), "hips"), "cintura", C))
    # manto de hojas de tejo sobre los hombros
    from piezas import hoja as brote

    ho = []
    for f in range(5):
        for i in range(26 - f):
            t = i / (26 - f) * TAU + f * 0.12
            r = 0.105 + 0.040 * f
            y = C.J["neck"][1] + 0.028 - 0.036 * f - 0.028 * abs(np.sin(t)) * f * 0.6
            d = np.array([np.sin(t) * 1.30, 0, np.cos(t) * 0.92])
            q = np.array([0, y, C.J["neck"][2] - 0.004]) + d * r
            p = brote(q, unit(d * 0.75 + [0, -1, 0]), unit(d + [0, 0.7, 0]), 0.115, 0.030)
            ho.append(pieza(p.de("hoja", tuple(np.array(hoja) * rng.uniform(0.6, 1.5)), "chest"), "torso", C))
    P += ho
    # máscara de corteza
    m = funde([el(c + [0, -0.004, -0.030], (0.080, 0.128, 0.076)), el(c + [0, -0.062, 0.030], (0.034, 0.050, 0.036)), tb([c + [0, 0.052, 0.030], c + [0, -0.010, 0.062], c + [0, -0.046, 0.058]], [0.020, 0.017, 0.012])], 0.0068, 2)
    y, x = m.V[:, 1] - c[1], np.abs(m.V[:, 0])
    P.append(testa(C, m.de("madera", (0.155, 0.095, 0.050), "head")))
    P[-1].tinte = (0.55 + 0.8 * (np.sin(m.V[:, 0] * 190 + 7 * ruido(m.V, 12, 2, 3)) > -0.2)) * np.where((np.abs(y - 0.002) < 0.017) & (x > 0.016) & (x < 0.058) & (m.V[:, 2] > c[2]), 0.12, 1)
    P += [testa(C, el((g * 0.034, c[1] + 0.001, c[2] + 0.046), (0.0125, 0.0080, 0.0085)).de("brillo", (0.55, 1.0, 0.30), "head", em=1.0)) for g in (-1, 1)]
    cap = funde([el(c + [0, 0.030, -0.088], (0.106, 0.122, 0.110)), tb([c + [0, -0.05, -0.105], c + [0, -0.17, -0.095]], [0.098, 0.108])], 0.0085, 3)
    P.append(testa(C, cap.de("lana", (0.055, 0.072, 0.040), "head")))
    # cuernos de rama con brotes
    for g in (-1, 1):
        tr = [c + [g * 0.060, 0.108, -0.070], c + [g * 0.130, 0.200, -0.095], c + [g * 0.150, 0.320, -0.080], c + [g * 0.215, 0.430, -0.110]]
        P.append(testa(C, tb(tr, [0.022, 0.018, 0.013, 0.003], 8).de("madera", (0.120, 0.080, 0.045), "head")))
        for a, d, l in ((tr[1], (g * 1, 0.35, 0.2), 0.13), (tr[2], (-g * 0.6, 1, 0.1), 0.12), (tr[2], (g * 0.7, 0.4, 0.5), 0.09)):
            f = a + unit(np.array(d, float)) * l
            P.append(testa(C, tb([a, (a + f) / 2 + [0, 0.014, 0], f], [0.011, 0.008, 0.002], 6).de("madera", (0.120, 0.080, 0.045), "head")))
            for _ in range(3):
                P.append(testa(C, brote(f, unit(rng.normal(0, 1, 3) + np.array(d)), unit(rng.normal(0, 1, 3)), 0.055, 0.018).de("hoja", hoja, "head")))
    P.append(piel_de(C, (0.27, 0.205, 0.150), P))
    # bastón: tronco torcido, corona de raíces y una luz verde dentro
    q = curva([(0, 0, -0.90), (0.014, 0.008, -0.5), (-0.012, 0.010, 0.0), (0.010, -0.010, 0.45), (0, 0, 0.74)], 26)
    A = [tubo(q, np.linspace(0.012, 0.024, 26) + 0.003 * np.sin(np.arange(26) * 1.7), 8).de("madera", (0.110, 0.070, 0.040), "arma")]
    for i in range(6):
        t = i / 6 * TAU
        d = np.array([np.cos(t), np.sin(t), 0])
        A.append(tubo(curva([(0, 0, 0.70), d * 0.075 + [0, 0, 0.79], d * 0.095 + [0, 0, 0.91], d * 0.030 + [0, 0, 1.03], -d * 0.020 + [0, 0, 1.10]], 18), np.linspace(0.015, 0.003, 18), 6).de("madera", (0.130, 0.080, 0.045), "arma"))
    A.append(el((0, 0, 0.89), (0.046, 0.046, 0.058)).de("brillo", (0.45, 1.0, 0.25), "arma", em=1.0))
    for i in range(5):
        A.append(tubo(curva([(0, 0, 0.55 - i * 0.05), (0.03 * np.cos(i * 2), 0.03 * np.sin(i * 2), 0.45 - i * 0.05), (0.035 * np.cos(i * 2 + 1), 0.035 * np.sin(i * 2 + 1), 0.30 - i * 0.05)], 9), np.linspace(0.007, 0.002, 9), 5).de("hoja", hoja, "arma"))
    return C, embarra(P, C, 0.22), en("wpR", A), 10400, {}


def gorro():
    """Gorro Rojo: viejo bajo y ancho, dientes salidos, botas de hierro y un gorro que tiñe con lo que mata"""
    C = Cuerpo("guerrero")
    c = C.ojos[:, :3].mean(0)
    ca = C.J["hips"][1]
    rng = np.random.default_rng(23)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.04, 0.42, 0.0, 0.05, 0.09), 0.016, 2, tenso=60).de("cuero", (0.085, 0.052, 0.030)))
    P.append(tonel(C, ca + 0.05, ca - 0.30, 0.178, 0.240, (0.070, 0.050, 0.034), "cuero", 7))
    P[-1].roto = 0.10
    P.append(pieza(barril((0, 0, C.J["hips"][2] + 0.004), ca + 0.010, ca + 0.085, 0.212, 0.186, None, 40, 3, 0.016).de("hierro", (0.10, 0.075, 0.055), "cuerpo"), "cintura", C))
    # chaleco de pieles y dientes colgados
    P += [pieza(tb([(g * 0.19, C.J["neck"][1] - 0.10, 0.06), (g * 0.15, C.J["neck"][1] - 0.005, -0.03), (g * 0.05, C.J["neck"][1] + 0.01, -0.09)], [0.050, 0.066, 0.046], 12).de("pelo", (0.10, 0.060, 0.034), "chest"), "torso", C) for g in (-1, 1)]
    for i in range(11):
        a = -1.15 + 2.3 * i / 10
        q = np.array([np.sin(a) * 0.205, ca + 0.012 - 0.010 * np.cos(a), C.J["hips"][2] + 0.006 + np.cos(a) * 0.196])
        P.append(pieza(tb([q, q + [0, -0.026, 0.008], q + [0, -0.050 - 0.014 * rng.random(), 0.004]], [0.010, 0.009, 0.002], 6).de("hueso", (0.50, 0.42, 0.26), "hips"), "cintura", C))
    # botas de hierro
    P += poner("pies", *[b for b in [atuendo.bota(C, 0.34, "hierro", (0.13, 0.115, 0.105), 0.018)] for b in (b if isinstance(b, list) else [b])])
    # el gorro: cono blando empapado, con borde grueso que gotea
    r = np.array((0.330, 0.012, 0.010))
    q = [c + [0, 0.045, -0.072], c + [0, 0.150, -0.085], c + [0.010, 0.235, -0.130], c + [0.045, 0.275, -0.205], c + [0.085, 0.235, -0.265]]
    P.append(testa(C, tubo(curva(q, 22), np.interp(np.linspace(0, 1, 22), [0, 0.22, 0.55, 0.85, 1], [0.128, 0.122, 0.080, 0.040, 0.012]), 26).de("lana", tuple(r), "head")))
    P.append(testa(C, tubo([c + [np.sin(t) * 0.126, 0.040 + 0.010 * np.cos(t), -0.074 + np.cos(t) * 0.134] for t in np.linspace(0, TAU, 37)], 0.024, 10).de("lana", tuple(r * 0.7), "head")))
    for i in range(7):
        t = -1.3 + 2.6 * i / 6
        q = c + [np.sin(t) * 0.134, 0.030, -0.074 + np.cos(t) * 0.146]
        P.append(testa(C, tb([q, q + [0, -0.020 - 0.022 * rng.random(), 0.003], q + [0, -0.046 - 0.03 * rng.random(), 0.004]], [0.006, 0.007, 0.002], 6).de("brillo", (0.22, 0.004, 0.004), "head")))
    # barba de estropajo, nariz de gancho y colmillos
    for i in range(24):
        t = -1.5 + 3.0 * i / 23
        q = c + [np.sin(t) * 0.074, -0.080 - 0.012 * np.cos(t), -0.060 + np.cos(t) * 0.086]
        d = np.array([np.sin(t) * 0.8, -1.0, np.cos(t)])
        P.append(testa(C, tb([q, q + d * 0.055, q + d * (0.125 + 0.03 * rng.random()) + [0, -0.03, 0]], [0.018, 0.015, 0.003], 6).de("pelo", (0.30, 0.27, 0.22), "head")))
    P.append(testa(C, tb([c + [0, -0.006, 0.016], c + [0, -0.030, 0.062], c + [0, -0.062, 0.060]], [0.014, 0.020, 0.008], 10).de("piel", (0.30, 0.155, 0.115), "head")))
    for g in (-1, 1):
        P.append(testa(C, tb([c + [g * 0.030, -0.084, 0.014], c + [g * 0.040, -0.062, 0.034], c + [g * 0.043, -0.034, 0.036]], [0.008, 0.007, 0.0015], 7).de("hueso", (0.56, 0.48, 0.30), "head")))
        P.append(testa(C, tb([c + [g * 0.074, -0.02, -0.075], c + [g * 0.130, 0.010, -0.090], c + [g * 0.175, 0.045, -0.115]], [0.024, 0.018, 0.003], 8).de("piel", (0.285, 0.150, 0.110), "head")))
    P += [testa(C, el(e[:3] + [0, 0, 0.004], (0.0150, 0.0105, 0.0125)).de("brillo", (1.0, 0.30, 0.12), "head", em=1.0)) for e in C.ojos]
    P.append(piel_de(C, (0.285, 0.165, 0.120), P))
    P[-1].mancha = ((0.17, 0.060, 0.045), 9.0)

    def hoz(k, col):
        """podadera: hoja que se dobla hacia dentro"""
        b = curva([(0.0, 0.16), (-0.020, 0.34), (-0.010, 0.47), (0.055, 0.555), (0.135, 0.545)], 20)
        t_ = unit(np.gradient(b, axis=0))
        n = np.stack([t_[:, 1], -t_[:, 0]], -1)
        w = np.interp(np.linspace(0, 1, 20), [0, 0.4, 0.8, 1], [0.030, 0.052, 0.040, 0.002])[:, None]
        h = extruir(np.concatenate([b - n * w * 0.35, (b + n * w * 0.65)[::-1]])[::-1] * k, 0.013, 0.004)
        h.V = np.c_[h.V[:, 2] - 0.0065, h.V[:, 0], h.V[:, 1]]
        h.de("hierro", col, "arma")
        h.mancha = ((0.26, 0.015, 0.010), 10.0)
        return [h, eje_z([(-0.12, 0.001), (-0.118, 0.018), (0.10, 0.016), (0.17, 0.018), (0.175, 0.001)], 9).de("madera", (0.10, 0.060, 0.034), "arma")]

    return C, embarra(P, C, 0.30), en("wpR", hoz(1.12, (0.30, 0.27, 0.24))) + en("wpL", hoz(0.86, (0.26, 0.23, 0.21))), 9600, {}


def banshee():
    """Mujer del túmulo: sudario que nunca toca el suelo, pelo de ceniza y una boca demasiado abierta"""
    C = Cuerpo("mago")
    c = C.ojos[:, :3].mean(0)
    ca = C.J["hips"][1]
    rng = np.random.default_rng(31)
    lino = (0.30, 0.33, 0.34)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.04, 0.55, 0.0, 0.05, 0.09), 0.012, 2, tenso=50).de("lino", lino))
    P += poner("manos", C.cascara(C.c_brazo(0.30, 1.70), 0.016, 2, tapa=0.02).de("lino", lino))
    P.append(tonel(C, ca + 0.06, ca - 0.98, 0.150, 0.300, lino, "lino", 11))
    P[-1].roto = 0.22
    P.append(tonel(C, ca + 0.065, ca - 0.55, 0.160, 0.262, (0.20, 0.235, 0.25), "lino", 8))
    P[-1].roto = 0.26
    P.append(pieza(tubo([(np.sin(t) * 0.172, ca + 0.055, C.J["hips"][2] + 0.004 + np.cos(t) * 0.152) for t in np.linspace(0, TAU, 33)], 0.013, 8).de("plata", (0.42, 0.45, 0.46), "hips"), "cintura", C))
    # mangas que cuelgan
    for s, g in (("R", -1), ("L", 1)):
        L, H = C.J["la" + s], C.J["ha" + s]
        for i in range(7):
            q = L + (H - L) * (0.35 + 0.10 * i) + [0, -0.028, 0]
            P.append(pieza(tubo(curva([q, q + [g * 0.01, -0.14, -0.01], q + [g * 0.02, -0.30 - 0.12 * rng.random(), rng.normal(0, 0.02)]], 9), np.linspace(0.024, 0.004, 9), 6, 0.25, arriba=(1, 0, 0.3)).de("lino", lino, "la" + s), "manos", C))
    # velo sobre el pelo suelto
    for i in range(38):
        t = np.interp(i, [0, 37], [0.75, TAU - 0.75])
        d = np.array([np.sin(t), 0, np.cos(t)])
        q = c + [0, 0.060, -0.074] + d * 0.090
        l = 0.42 + 0.22 * rng.random()
        P.append(testa(C, tb([q + [0, 0.035, 0] - d * 0.03, q + d * 0.012, q + d * 0.024 + [0, -l * 0.5, -0.01], q + d * 0.030 + [0, -l, -0.03]], [0.014, 0.019, 0.015, 0.002], 6).de("pelo", (0.42, 0.43, 0.42), "head")))
    k = funde([el(c + [0, 0.050, -0.074], (0.100, 0.096, 0.112))], 0.008, 2)
    P.append(testa(C, Pieza(k.V, [f for f in k.F if k.V[list(f)].mean(0)[2] < c[2] - 0.035 or k.V[list(f)].mean(0)[1] > c[1] + 0.060]).de("pelo", (0.36, 0.37, 0.36), "head")))
    a = np.linspace(-1.35, 1.35, 19)
    P.append(testa(C, tubo([c + [np.sin(t) * 0.100, 0.062, -0.074 + np.cos(t) * 0.112] for t in a], 0.0075, 7).de("plata", (0.55, 0.60, 0.62), "head")))
    # ojos sin fondo y la boca del lamento
    P += [testa(C, el(e[:3] + [0, -0.002, 0.004], (0.0170, 0.0150, 0.0125)).de("brillo", (0.62, 0.95, 1.0), "head", em=1.0)) for e in C.ojos]
    P.append(testa(C, el(c + [0, -0.080, 0.006], (0.019, 0.034, 0.018)).de("piel", (0.010, 0.012, 0.016), "head")))
    P.append(piel_de(C, (0.46, 0.50, 0.50), P))
    P[-1].mancha = ((0.24, 0.29, 0.31), 6.0)
    # peine de plata: quien lo recoge, la llama
    A = [tubo(curva([(0, 0, -0.10), (0.02, 0, 0.0), (0, 0, 0.10)], 14), 0.012, 8).de("plata", (0.55, 0.58, 0.60), "arma")]
    for i in range(9):
        z = -0.085 + i * 0.021
        A.append(tubo([(0.014, 0, z), (0.075, 0, z * 1.05)], [0.0045, 0.0012], 5).de("plata", (0.55, 0.58, 0.60), "arma"))
    return C, P, en("wpR", A), 10400, {}


# ───────────────────────────────────────── esculpidos


def mechas(esc=70, alto=0.004, hacia=(0, -0.35, -1)):
    """pelo corto que sigue una dirección"""
    h = unit(np.array(hacia, float))

    def f(P, N):
        l = P @ h
        q = P - l[:, None] * h * 0.86
        a = ruido(q, esc, 3, 3) - 0.5
        b = ruido(q, esc * 0.42, 3, 9) - 0.5
        return a * alto + b * alto * 1.4, np.zeros(len(P)), 0.72 + 0.9 * np.clip(a + 0.35, 0, 1)

    return f


def sabueso():
    """Sabueso de Arawn: galgo blanco de orejas rojas, pecho hondo y barro hasta las rodillas"""
    D = Dios("sabueso", "Sabueso de Arawn")
    H = D.hueso
    H("cuerpo", (0, 0.86, 0))
    H("pecho", (0, 0.88, 0.22), "cuerpo")
    H("cuello", (0, 1.00, 0.46), "pecho")
    H("head", (0, 1.20, 0.66), "cuello")
    H("jaw", (0, 1.155, 0.72), "head")
    col = [np.array(q) for q in ((0, 0.90, -0.50), (0, 0.78, -0.66), (0, 0.64, -0.80), (0, 0.56, -0.98), (0, 0.60, -1.14))]
    for i in range(4):
        H(f"cola{i}", col[i], f"cola{i - 1}" if i else "cuerpo")
    L = []
    for s, g in (("R", -1), ("L", 1)):
        H("or" + s, (g * 0.055, 1.285, 0.655), "head")
        a, b, c_, d = (np.array(q) for q in ((g * 0.115, 0.86, 0.34), (g * 0.125, 0.56, 0.25), (g * 0.120, 0.16, 0.30), (g * 0.120, 0.03, 0.37)))
        H("fa" + s, a, "pecho")
        H("ft" + s, b, "fa" + s)
        H("fp" + s, c_, "ft" + s)
        L += [
            (T([a + [-g * 0.02, 0.09, 0], (a + b) / 2 + [g * 0.012, 0, 0.012], b], [0.090, 0.070, 0.045], 14), "fa" + s),
            (T([b, (b + c_) / 2 + [0, 0.02, 0.006], c_], [0.044, 0.033, 0.026], 12), "ft" + s),
            (T([c_, c_ + [0, -0.075, 0.018], d], [0.027, 0.028, 0.034], 12), "fp" + s),
            (E(d + [0, 0.006, 0.030], (0.042, 0.030, 0.058)), "fp" + s),
        ]
        a, b, c_, d, e = (np.array(q) for q in ((g * 0.105, 0.86, -0.38), (g * 0.130, 0.54, -0.24), (g * 0.120, 0.31, -0.50), (g * 0.120, 0.07, -0.46), (g * 0.120, 0.03, -0.40)))
        H("ba" + s, a, "cuerpo")
        H("bt" + s, b, "ba" + s)
        H("bp" + s, c_, "bt" + s)
        L += [
            (T([a + [-g * 0.01, 0.06, -0.01], (a + b) / 2 + [g * 0.012, 0.02, -0.03], b], [0.105, 0.098, 0.052], 14), "ba" + s),
            (T([b, (b + c_) / 2 + [0, 0.01, -0.012], c_], [0.052, 0.040, 0.026], 12), "bt" + s),
            (T([c_, (c_ + d) / 2, d], [0.027, 0.024, 0.028], 12), "bp" + s),
            (E(e + [0, 0.004, 0.024], (0.040, 0.028, 0.055)), "bp" + s),
        ]
    # tronco: pecho hondo, vientre recogido y grupa alta
    L += [
        (E((0, 0.84, 0.24), (0.148, 0.200, 0.245)), "pecho"),
        (E((0, 0.76, 0.27), (0.095, 0.150, 0.170)), "pecho"),
        (E((0, 0.93, 0.02), (0.118, 0.125, 0.260)), "cuerpo"),
        (E((0, 0.92, -0.32), (0.125, 0.130, 0.215)), "cuerpo"),
        (T([(0, 0.93, 0.34), (0, 1.04, 0.47), (0, 1.17, 0.58), (0, 1.22, 0.65)], [0.130, 0.098, 0.078, 0.070], 18), "cuello"),
        (E((0, 1.232, 0.690), (0.074, 0.070, 0.098)), "head"),
        (T([(0, 1.226, 0.74), (0, 1.206, 0.86), (0, 1.190, 0.965)], [0.058, 0.041, 0.030], 16), "head"),
        (E((0, 1.200, 0.985), (0.021, 0.018, 0.018)), "head"),
    ]
    for i in range(4):
        L.append((T([col[i], col[i + 1]], [0.034 - 0.006 * i, 0.028 - 0.006 * i], 10), f"cola{i}"))

    def blanco(P, N):
        r = ruido(P, 5, 3, 4)[:, None]
        c = np.array([0.56, 0.545, 0.50]) * (0.72 + 0.45 * r)
        # costillas en sombra, hocico oscuro y barro que sube por las patas
        k = sm(0.36, 0.12, P[:, 1] + 0.16 * (ruido(P, 9, 3, 8) - 0.5))[:, None]
        c = c * (1 - k) + LODO * 1.3 * k
        n = sm(0.955, 0.985, P[:, 2])[:, None] * (P[:, 1] > 1.1)[:, None]
        return c * (1 - n) + np.array([0.03, 0.02, 0.02]) * n

    D.pon(L, blanco, "pelo", talla=mechas(), paso=0.0085, meta=7600, sigma=0.045, suave=1)
    # orejas rojas, caídas hacia atrás
    for s, g in (("R", -1), ("L", 1)):

        def oreja(u, v, g=g):
            w = np.sin(np.pi * np.clip(u * 0.93 + 0.07, 0, 1)) ** 0.7 * 0.048
            return g * (0.050 + 0.055 * u + 0.012 * np.cos(v * 3)), 1.288 + 0.050 * u - 0.115 * u * u, 0.665 - 0.135 * u + (v - 0.5) * 2 * w

        D.pon([(lamina(oreja, 18, 10, 0.012), "or" + s)], (0.36, 0.022, 0.012), "pelo", mechas(90, 0.002), None, 420)
        D.luz(E((g * 0.047, 1.250, 0.752), (0.0145, 0.0110, 0.0150)), "head")
    # quijada, lengua y colmillos
    D.pon([(T([(0, 1.158, 0.70), (0, 1.150, 0.82), (0, 1.156, 0.935)], [0.044, 0.030, 0.020], 14), "jaw")], (0.42, 0.40, 0.37), "pelo", mechas(80, 0.002), None, 520)
    D.pon([(E((0, 1.176, 0.86), (0.022, 0.007, 0.082)), "jaw")], (0.42, 0.045, 0.040), "piel", None, None, 160)
    di = []
    for g in (-1, 1):
        for i, (z, l) in enumerate(((0.955, 0.030), (0.925, 0.014), (0.90, 0.014), (0.87, 0.017), (0.84, 0.015))):
            x = np.interp(z, [0.84, 0.96], [0.034, 0.018])
            di.append((cono((g * x, 1.186, z), (g * x, 1.180 - l, z + 0.004), 0.0062, 0.0010, 6), "head"))
            di.append((cono((g * x * 0.88, 1.166, z - 0.012), (g * x * 0.88, 1.170 + l * 0.8, z - 0.010), 0.0058, 0.0010, 6), "jaw"))
    D.pon(di, (0.62, 0.55, 0.42), "hueso", None, None, 520)
    # collar de bronce con cadena rota
    a = np.linspace(0, TAU, 25)
    n0, dn = np.array([0, 1.085, 0.505]), unit(np.array([0, 0.75, 0.66]))
    ey = unit(np.cross(dn, [1, 0, 0]))
    D.pon([(tubo([n0 + np.array([np.cos(t), 0, 0]) * 0.104 + ey * np.sin(t) * 0.104 for t in a], 0.016, 8), "cuello")], BRONCE, "bronce", None, None, 420)
    return D


def balor():
    """Cabeza de gigante medio hundida: un ojo que ocupa la cara y un párpado de cuero que cuelga de cuatro ganchos"""
    D = Dios("balor", "Balor, el Ojo")
    H = D.hueso
    H("cuerpo", (0, 0, 0))
    H("head", (0, 0.9, -0.2), "cuerpo")
    H("jaw", (0, 0.72, 0.20), "head")
    O = np.array([0, 1.92, 0.62])
    R0 = 0.80
    H("ojo", O, "head")
    H("parpado", O, "head")
    H("bajo", O, "head")
    AZ = (-0.92, -0.34, 0.34, 0.92)
    borde = lambda az, el_: O + (R0 + 0.075) * np.array([np.sin(az) * np.cos(el_), np.sin(el_), np.cos(az) * np.cos(el_)])
    for i, az in enumerate(AZ):
        H(f"gancho{i}", borde(az, 0.52), "parpado")
    piel_ = lambda P, N: _balor_piel(P, N)
    L = [
        (E((0, 1.95, -0.42), (1.18, 1.22, 1.08)), "head"),
        (E((0, 1.10, -0.10), (0.96, 0.82, 0.92)), "head"),
        (E((0, 0.98, 0.72), (0.23, 0.26, 0.24)), "head"),
    ]
    a = np.linspace(0, TAU, 33)
    # cuenca: un reborde de carne inflamada
    L.append((tubo([O + [np.sin(t) * 0.90, np.cos(t) * 0.86, 0.02 + 0.10 * np.cos(t * 2)] for t in a], 0.19 + 0.03 * np.cos(a * 3), 16), "head"))
    for g in (-1, 1):
        L += [
            (E((g * 0.70, 1.00, 0.42), (0.38, 0.34, 0.36)), "head"),
            (T([(g * 0.16, 1.02, 0.74), (g * 0.36, 0.80, 0.78), (g * 0.52, 0.52, 0.66)], [0.13, 0.11, 0.07], 14), "head"),
            (E((g * 1.14, 1.55, -0.40), (0.15, 0.36, 0.24)), "head"),
            (T([(g * 0.98, 2.35, 0.10), (g * 0.72, 2.80, 0.28), (g * 0.24, 2.92, 0.40), (0, 2.90, 0.42)], [0.17, 0.20, 0.19, 0.17], 14), "head"),
        ]
    D.pon(L, piel_, "piel", talla=_arrugas(O), paso=0.026, meta=9000, sigma=0.10, suave=2)
    # quijada
    Q = [(T([(-0.80, 0.70, 0.10), (-0.56, 0.36, 0.60), (0, 0.24, 0.80), (0.56, 0.36, 0.60), (0.80, 0.70, 0.10)], [0.20, 0.25, 0.27, 0.25, 0.20], 18), "jaw")]
    D.pon(Q, piel_, "piel", talla=_arrugas(O), paso=0.024, meta=2600, suave=2)
    di = []
    for i in range(9):
        t = (i - 4) / 4
        x, z = 0.46 * np.sin(t * 1.25), 0.40 + 0.42 * np.cos(t * 1.25)
        h = (0.17 if i % 3 else 0.27) * (0.8 + 0.2 * np.cos(i * 2.1))
        di.append((cono((x, 0.46, z), (x * 1.04, 0.46 + h, z + 0.03), 0.060, 0.010, 8), "jaw"))
        if i % 2:
            di.append((cono((x * 0.92, 0.78, z - 0.06), (x * 0.92, 0.78 - h * 0.8, z - 0.04), 0.055, 0.010, 8), "head"))
    D.pon(di, (0.34, 0.27, 0.15), "hueso", None, None, 1100)

    # globo: blanco sucio lleno de venas, iris de brasa
    def globo(P, N):
        d = unit(P - O)
        an_ = np.arccos(np.clip(d[:, 2], -1, 1))
        az = np.arctan2(d[:, 1], d[:, 0])
        v = sm(0.10, 0.02, np.abs(ruido(np.c_[np.cos(az) * 2.2, np.sin(az) * 2.2, an_ * 1.1], 2.6, 4, 3) - 0.5)) * sm(0.42, 0.95, an_)
        c = np.array([0.50, 0.42, 0.27])[None] * (0.8 + 0.4 * ruido(P, 5, 3, 2)[:, None])
        c = c * (1 - v[:, None]) + np.array([0.30, 0.018, 0.012]) * v[:, None]
        ir = sm(0.50, 0.46, an_)[:, None]
        fib = 0.5 + 0.7 * ruido(np.c_[np.cos(az) * 9, np.sin(az) * 9, an_ * 1.2], 2.2, 2, 5)[:, None]
        c = c * (1 - ir) + np.array([0.62, 0.20, 0.020]) * fib * ir
        lim = sm(0.05, 0.0, np.abs(an_ - 0.49))[:, None]
        c = c * (1 - 0.8 * lim)
        return c

    def vivo(P, N):
        d = unit(P - O)
        an_ = np.arccos(np.clip(d[:, 2], -1, 1))
        az = np.arctan2(d[:, 1], d[:, 0])
        fib = sm(0.52, 0.72, ruido(np.c_[np.cos(az) * 9, np.sin(az) * 9, an_ * 1.2], 2.2, 2, 5))
        return np.zeros(len(P)), fib * sm(0.48, 0.42, an_) * 0.9, np.ones(len(P))

    D.pon([(esfera(tuple(O), (R0, R0, R0), 56, 36), "ojo")], globo, "esmalte", talla=vivo, meta=2400)
    pu = E((0, 0, 0), (0.150, 0.215, 0.05))
    pu.V = pu.V + O + [0, 0, R0 - 0.012]
    D.luz(pu, "ojo")

    # párpados: cáscaras alrededor del globo. Abiertos en reposo; girar el hueso los cierra
    def par(e0, e1, alto_):
        def f(u, v):
            az = (u - 0.5) * 2.75
            k = np.cos((u - 0.5) * np.pi) ** 0.55
            e = e0 + (e1 - e0) * v if alto_ else e1 + (e0 - e1) * v
            e = 1.05 * (1 if alto_ else -1) + (e - 1.05 * (1 if alto_ else -1)) * (0.25 + 0.75 * k)
            r = R0 + 0.055 + 0.035 * np.sin(v * np.pi)
            return O[0] + r * np.sin(az) * np.cos(e), O[1] + r * np.sin(e), O[2] + r * np.cos(az) * np.cos(e)

        return f

    D.pon([(lamina(par(0.50, 1.32, True), 46, 20, 0.075), "parpado")], piel_, "piel", talla=_arrugas(O, 1.6), paso=0.018, meta=2400, suave=1)
    D.pon([(lamina(par(-0.56, -1.25, False), 40, 14, 0.070), "bajo")], piel_, "piel", talla=_arrugas(O, 1.4), paso=0.018, meta=1300, suave=1)
    # ganchos de hierro con su argolla
    for i, az in enumerate(AZ):
        b = borde(az, 0.52)
        out = unit(np.array([np.sin(az), 0.1, np.cos(az)]))
        q = curva([b - [0, 0.02, 0] - out * 0.05, b + [0, -0.085, 0] + out * 0.02, b + [0, -0.03, 0] + out * 0.125, b + [0, 0.18, 0] + out * 0.120, b + [0, 0.36, 0] + out * 0.065], 24)
        g = [(tubo(q, np.interp(np.linspace(0, 1, 24), [0, 0.15, 1], [0.006, 0.030, 0.036]), 9), f"gancho{i}")]
        r = b + [0, 0.43, 0] + out * 0.065
        g.append((tubo([r + [np.cos(t) * 0.075, np.sin(t) * 0.075, 0] for t in a[::2]], 0.026, 8), f"gancho{i}"))
        D.pon(g, (0.17, 0.115, 0.085), "hierro", None, None, 420)
    # aro de bronce y raíces que le hacen de barba y de pelo
    D.pon([(tubo([(np.sin(t) * 1.13, 2.62 + 0.16 * np.cos(t), -0.42 + np.cos(t) * 1.02) for t in np.linspace(1.15, TAU - 1.15, 34)], 0.075, 10), "head")], BRONCE, "bronce", None, None, 700)
    rng = np.random.default_rng(5)
    ra = []
    for i in range(15):
        t = (i - 7) / 7
        p = np.array([0.66 * np.sin(t * 1.35), 0.30, 0.22 + 0.60 * np.cos(t * 1.35)])
        d = unit(np.array([p[0] * 0.5, -1.0, 0.45]))
        ra.append((T([p, p + d * 0.22 + rng.normal(0, 0.04, 3), p + [p[0] * 0.35, -0.29, 0.26 + 0.1 * rng.random()]], [0.055, 0.040, 0.012], 8), "jaw"))
    for i in range(22):
        t = rng.uniform(1.2, TAU - 1.2)
        p = np.array([np.sin(t) * 1.02, 2.62 + 0.25 * rng.random(), -0.42 + np.cos(t) * 0.92])
        l = rng.uniform(0.9, 1.9)
        o = np.array([np.sin(t), 0, np.cos(t)])
        ra.append((T([p, p + o * 0.26 + [0, -0.18 * l, 0], p + o * 0.30 + [0, -0.62 * l, 0], p + o * 0.24 + [0, -1.05 * l, 0]], [0.058, 0.050, 0.034, 0.008], 7), "head"))
    D.pon(ra, lambda P, N: np.array([0.040, 0.046, 0.022]) * (0.5 + 1.1 * ruido(P, 12, 3, 6)[:, None]), "madera", None, None, 3000)
    return D


def _balor_piel(P, N):
    r = ruido(P, 1.8, 4, 4)[:, None]
    c = np.array([0.175, 0.190, 0.140]) * (0.55 + 0.9 * r)
    v = sm(0.035, 0.0, np.abs(ruido(P, 2.4, 3, 12) - 0.5))[:, None] * 0.5
    c = c * (1 - v) + np.array([0.09, 0.035, 0.060]) * v
    # musgo donde da la lluvia y lodo en la línea del agua
    m = (sm(0.45, 0.85, N[:, 1]) * sm(0.42, 0.60, ruido(P, 3.1, 3, 8)))[:, None]
    c = c * (1 - m) + np.array([0.045, 0.085, 0.022]) * m
    k = sm(0.62, 0.25, P[:, 1] + 0.3 * (ruido(P, 3, 3, 9) - 0.5))[:, None]
    c = c * (1 - k) + LODO * 1.2 * k
    e = sm(1.12, 0.86, np.linalg.norm(P - [0, 1.92, 0.62], axis=1))[:, None]
    return c * (1 - 0.6 * e) + np.array([0.26, 0.040, 0.030]) * 0.6 * e


def _arrugas(O, k=1.0):
    def f(P, N):
        d = np.linalg.norm(P - O, axis=1)
        w = np.sin(d * 34 + 6 * ruido(P, 1.7, 3, 2)) * sm(1.75, 0.9, d)
        b, a = an.celdas(P, 7, 3)
        h = 0.011 * w * k + (ruido(P, 9, 4, 5) - 0.5) * 0.030 - 0.010 * sm(0.02, 0.0, b)
        return h, np.zeros(len(P)), 0.72 + 0.5 * np.clip(0.5 + 0.5 * w, 0, 1) * (0.7 + 0.5 * a)

    return f


def lomo():
    """La espalda de Mórghat a tamaño real: losas de roca con musgo, vértebras talladas, costillas y grietas de luz. 1 = 4 m"""
    D = Dios("lomo", "El lomo de Mórghat")
    D.hueso("base", (0, 0, 0))
    D.hueso("rueda", (0, 0, 0), "base")
    # el formato reparte cada vértice entre cuatro huesos
    D.hueso("nada0", (0, -9, 0), "base")
    D.hueso("nada1", (0, -9, 0), "base")
    L_ = 6.6
    n = 215
    u = np.linspace(-L_, L_, n)
    X, Z = np.meshgrid(u, u, indexing="ij")

    def alto(x, z):
        """llano donde se pisa; al salir cae por los flancos y sube hacia la nuca (z negativo)"""
        P = np.stack([x, np.zeros_like(x), z], -1).reshape(-1, 3)
        r = np.hypot(x * 1.0, z * 1.0)
        borde = 3.72 + 0.35 * (ruido(P, 0.8, 2, 4).reshape(x.shape) - 0.5)
        f = np.clip(r - borde, 0, None)
        nuca = sm(-2.6, -4.6, z) * sm(2.3, 1.1, np.abs(x))
        y = -(f**1.55) * 1.05 * (1 - nuca) + nuca * (0.55 * sm(-3.3, -5.2, z) * 1.6)
        ondas = (ruido(P, 1.1, 3, 2).reshape(x.shape) - 0.5) * 0.9 * sm(0.0, 1.2, f)
        return y + ondas

    Y = alto(X, Z)
    V = np.stack([X, Y, Z], -1).reshape(-1, 3)
    i = np.arange(n * n).reshape(n, n)
    F = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    piso = Pieza(V, [tuple(f) for f in F])
    llano = lambda P: sm(3.95, 3.45, np.hypot(P[:, 0], P[:, 2]))

    def losas(P):
        q = P * [1, 0.35, 1] + 0.10 * (np.stack([ruido(P, 1.6, 3, s) for s in (1, 2, 3)], 1) - 0.5)
        return an.celdas(q, 1.25, 5)

    def vertebra(P):
        """una hilera de discos por el eje del cuerpo"""
        z = (P[:, 2] + 0.55) / 1.1
        c = np.floor(z + 0.5)
        dz = (z - c) * 1.1
        r = np.hypot(P[:, 0] / 1.25, dz)
        k = np.abs(c) < 4.5
        return r, k * (np.abs(P[:, 0]) < 1.2)

    def costilla(P):
        """surcos curvos que salen de cada vértebra"""
        w = (P[:, 2] + 0.55 - 0.20 * np.abs(P[:, 0]) ** 1.25) / 1.1
        return sm(0.13, 0.04, np.abs(w - np.floor(w) - 0.5)) * sm(0.62, 0.85, np.abs(P[:, 0]))

    def talla(P, N):
        b, a = losas(P)
        k = llano(P)
        r, en_eje = vertebra(P)
        jun = sm(0.0, 0.045, b)
        # en el llano las losas apenas sobresalen: se camina por encima
        h = (jun * (0.030 + 0.028 * a)) * (0.55 + 0.45 * (1 - k)) + (1 - k) * (a - 0.5) * 0.30 * sm(0, 0.10, b)
        disco_ = en_eje * sm(0.46, 0.43, r)
        aro = en_eje * (sm(0.035, 0.018, np.abs(r - 0.37)) + sm(0.03, 0.015, np.abs(r - 0.20)))
        esp = np.arctan2(P[:, 0], ((P[:, 2] + 0.55) / 1.1 - np.floor((P[:, 2] + 0.55) / 1.1 + 0.5)) * 1.1)
        aro = aro + en_eje * sm(0.028, 0.012, np.abs(((r * 14 - esp * 0.9 / np.pi * 3) % 1) - 0.5) * 0.12) * (r < 0.19) * 0.6
        h = h * (1 - disco_) + disco_ * 0.052 - np.clip(aro, 0, 1) * 0.022
        co = costilla(P) * k * (1 - disco_)
        h = h - 0.030 * co
        m = musgo(P, N)
        h = h + m * 0.020 * ruido(P, 24, 3, 6) + (ruido(P, 30, 3, 4) - 0.5) * 0.007 + (ruido(P, 6, 3, 8) - 0.5) * 0.018
        fr = ruido(P, 1.3, 2, 12)
        g = sm(0.030, 0.006, b) * sm(0.56, 0.66, fr) * (1 - disco_) + aro * 0.55 * disco_
        tono = (0.45 + 0.65 * jun) * (0.7 + 0.5 * a) * (1 - 0.45 * np.clip(aro, 0, 1)) * (1 - 0.4 * co)
        return h, np.clip(g, 0, 1), tono

    def musgo(P, N):
        b, a = losas(P)
        q = ruido(P, 1.9, 4, 17) + 0.22 * sm(0.09, 0.0, b)
        return sm(0.53, 0.64, q) * sm(0.35, 0.75, N[:, 1]) * (0.35 + 0.65 * (a > 0.35))

    def tinte(P, N):
        r = ruido(P, 5, 4, 1)[:, None]
        b, a = losas(P)
        c = np.array([0.150, 0.150, 0.120]) * (0.55 + 0.75 * r) * (0.75 + 0.45 * a[:, None])
        ox = sm(0.56, 0.72, ruido(P, 1.1, 3, 23))[:, None]
        c = c * (1 - 0.55 * ox) + np.array([0.150, 0.090, 0.045]) * 0.55 * ox
        m = musgo(P, N)[:, None]
        c = c * (1 - m) + (np.array([0.040, 0.085, 0.016]) * (0.6 + 0.9 * ruido(P, 14, 3, 3)[:, None])) * m
        lod = (sm(0.05, 0.0, b) * 0.6 * llano(P))[:, None]
        return c * (1 - lod) + LODO * lod

    D.pon([(piso, "base")], tinte, "losa", talla, "sub", 26000)
    # la rueda de molino: clavada en mitad del lomo
    s = 40
    pr = [(0.13, 0.0), (0.80, 0.0), (0.84, 0.03), (0.84, 0.11), (0.80, 0.14), (0.30, 0.155), (0.24, 0.17), (0.16, 0.17), (0.13, 0.15)]
    from piezas import torno

    def estr(P, N):
        a = np.arctan2(P[:, 0], P[:, 2])
        r = np.hypot(P[:, 0], P[:, 2])
        z = (a / TAU * 9 + r * 0.5) % 1
        k = sm(0.10, 0.04, np.abs(z - 0.5)) * (r > 0.28) * (r < 0.78) * (N[:, 1] > 0.5)
        return -0.022 * k + (ruido(P, 16, 4, 3) - 0.5) * 0.018, 0.35 * k * sm(0.5, 0.62, ruido(P, 3, 2, 5)), 0.65 + 0.4 * (1 - k)

    D.pon([(torno(pr + [pr[0]], s * 2), "rueda")], lambda P, N: np.array([0.24, 0.225, 0.175]) * (0.6 + 0.7 * ruido(P, 6, 3, 2)[:, None]), "losa", estr, None, 1500)
    cad = []
    for j in range(3):
        a = j / 3 * TAU + 0.5
        for q in range(5):
            r = 0.86 + q * 0.085
            c = np.array([np.sin(a) * r, 0.07 - 0.012 * q, np.cos(a) * r])
            e = np.array([np.sin(a), 0, np.cos(a)])
            l = np.array([np.cos(a), 0, -np.sin(a)]) if q % 2 else np.array([0, 1.0, 0])
            cad.append((tubo([c + e * np.cos(t) * 0.062 + l * np.sin(t) * 0.034 for t in np.linspace(0, TAU, 15)], 0.013, 7), "rueda"))
    D.pon(cad, (0.17, 0.115, 0.085), "hierro", None, None, 900)
    D.luz(E((0, -0.30, 0), (0.05, 0.02, 0.05)), "base")
    return D


if __name__ == "__main__":
    base.RAIZ = RAIZ
    rapido = "--rapido" in sys.argv
    quien = [q for q in sys.argv[1:] if not q.startswith("--")]
    ds.sabueso, ds.balor, ds.lomo = sabueso, balor, lomo
    gente = [q for q in quien if q in ("ahogado", "druida", "gorro", "banshee")]
    if gente:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        D = base.modulo("src/data/annwn-data.js").get("ANNWN", {}) if os.path.exists(SALIDA) else {}
        for n in gente:
            D[n] = en_.guardar(n, *globals()[n]())
        with open(SALIDA, "w") as f:
            f.write("export const ANNWN=" + json.dumps(D, separators=(",", ":")) + ";\n")
        print("OK", os.path.getsize(SALIDA) // 1024, "KB")
    for h in quien:
        if h in ("sabueso", "balor", "lomo"):
            bpy.ops.wm.read_factory_settings(use_empty=True)
            ds.hacer(h, 1024 if h == "sabueso" else 2048, os.path.join(RAIZ, "public", "anomalias"), (1, 2, 1) if rapido else (4, 5, 4))
    _ = HUESOS
