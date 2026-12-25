"""Pinta la piel de cada campeón: color, relieve, rugosidad, ojos, cejas, tatuajes y ropa interior.

    python3 tools/blender/piel.py guerrero --res 2048 --salida art/heroes
"""

import json
import os
import sys

import cv2
import numpy as np
from scipy.spatial import cKDTree

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import patrones
from nucleo import celdas, raster, ruido

OJO = (0.008, 0.52, 0.10)  # recuadro del ojo en la textura: x, y (desde arriba), lado
MECHA = (0.60, 0.004, 0.385, 0.098)  # recuadro del pelo: x, y, ancho, alto


def lin(h):
    c = np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# Tatuajes: (lugar, dibujo, desde, hasta, color, fuerza)
FICHA = {
    "guerrero": dict(base="#c08a68", rubor=1.0, barba=("#3a2418", 0.75), ceja=("#4a2f1c", 1.25), ojo="#6f93a8", arrugas=0.55, venas=0.8, pecas=0.15, pelo="#6b4526", interior="#4a3524", vello=0.35,
                     tatuajes=[("uaL", "nudo_ancho", 0.30, 0.62, "#1c2a33", 0.8), ("laR", "nudo", 0.30, 0.62, "#1c2a33", 0.75), ("cuello", "nudo", 0, 1, "#1c2a33", 0.6)],
                     cicatrices=[((0.047, 0.055), (0.028, -0.03), "cara"), ((-0.13, 1.47), (0.05, 1.36), "pecho"), ((0.07, 1.22), (0.12, 1.14), "pecho")]),
    "cazador": dict(base="#d3a083", rubor=1.25, ceja=("#6a3216", 0.85), ojo="#5f8a4c", arrugas=0.08, venas=0.25, pecas=1.0, pelo="#8a3c17", interior="#39402a",
                    pintura=("ylva", "#1f4a63"), tatuajes=[("uaR", "triskel", 0.35, 0.65, "#24505f", 0.8), ("uaL", "nudo", 0.4, 0.56, "#24505f", 0.8), ("laL", "nudo_ancho", 0.25, 0.6, "#24505f", 0.7)], cicatrices=[]),
    "sacerdote": dict(base="#6d4228", rubor=0.5, ceja=("#120c0a", 1.1), ojo="#4a2c14", arrugas=0.75, venas=0.45, pecas=0.1, pelo="#1a1210", interior="#c9bb98",
                      pintura=("osvald", "#0a0a10"), tatuajes=[("laL", "jeroglificos", 0.2, 0.75, "#1a1f33", 0.55), ("laR", "jeroglificos", 0.2, 0.75, "#1a1f33", 0.55)], cicatrices=[]),
    "brujo": dict(base="#8d6148", rubor=0.45, ceja=("#1c1614", 0.9), ojo="#7a4a9a", arrugas=0.85, venas=1.0, pecas=0.2, pelo="#17130f", interior="#5a1f1a",
                  pintura=("morvane", "#0c0d10"), tatuajes=[("uaL", "greca", 0.35, 0.5, "#131416", 0.9), ("uaR", "greca", 0.35, 0.5, "#131416", 0.9), ("laL", "greca", 0.35, 0.55, "#7a1c14", 0.8), ("laR", "greca", 0.35, 0.55, "#7a1c14", 0.8)], cicatrices=[]),
    "picaro": dict(base="#d6aa86", rubor=0.9, ceja=("#15100e", 0.85), ojo="#3a2416", arrugas=0.04, venas=0.2, pecas=0.1, pelo="#0e0c0e", interior="#e4dccb",
                   pintura=("sigrun", "#8f1712"), tatuajes=[("uaL", "ondas", 0.05, 0.9, "#17324a", 0.85), ("uaR", "olas", 0.05, 0.55, "#7a1d18", 0.8)], cicatrices=[]),
    "mago": dict(base="#cc9c80", rubor=0.8, ceja=("#5a524c", 0.8), ojo="#6a86b8", arrugas=0.5, venas=0.45, pecas=0.25, pelo="#a59f98", interior="#28304f",
                 pintura=("eldrid", "#c9a24a"), tatuajes=[("uaR", "greca_griega", 0.4, 0.55, "#b08a3a", 0.8), ("uaL", "greca_griega", 0.4, 0.55, "#b08a3a", 0.8)], cicatrices=[]),
}
MUJER = {"cazador", "picaro", "mago"}


class Lienzo:
    def __init__(s, hid, res):
        z = np.load(os.path.join(AQUI, "cuerpos.npz"))
        s.hid, s.res = hid, res
        s.J = {k: np.array(v) for k, v in json.load(open(os.path.join(AQUI, "huesos.json")))[hid].items()}
        V, F, uv = z[hid + "_v"], z["caras"].astype(int), z["uv"]
        T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
        U = np.concatenate([uv[:, [0, 1, 2]], uv[:, [0, 2, 3]]])
        N = np.zeros_like(V)
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        for k in range(3):
            np.add.at(N, T[:, k], fn)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
        s.id, s.b = raster(U, res, res)
        s.m = s.id >= 0
        t, b = T[s.id[s.m]], s.b[s.m][:, :, None]
        s.P = (V[t] * b).sum(1).astype("f")
        s.N = (N[t] * b).sum(1).astype("f")
        s.N /= np.maximum(np.linalg.norm(s.N, axis=1, keepdims=True), 1e-9)
        s.reg = {k[4:]: ((z[k].astype("f") / 255)[t] * b[:, :, 0]).sum(1) for k in z.files if k.startswith("reg_")}
        s.reg["interior"] = ((z[hid + "_interior"].astype("f"))[t] * b[:, :, 0]).sum(1)
        s.reg["ao"] = ((z[hid + "_ao"].astype("f") / 255)[t] * b[:, :, 0]).sum(1) if hid + "_ao" in z.files else np.ones(len(t), "f")
        s.ojos = z[hid + "_ojos"]
        W = np.zeros((len(V), 64), "f")
        for k in range(4):
            np.add.at(W, (np.arange(len(V)), z[hid + "_i"][:, k]), z[hid + "_w"][:, k] / 255)
        s.hueso = lambda n: (W[:, n].sum(1)[t] * b[:, :, 0]).sum(1)
        s.n = len(t)
        # metros por píxel en u y v
        IP = np.zeros((res, res, 3), "f")
        IP[s.m] = s.P
        du = np.linalg.norm(np.roll(IP, -1, 1) - IP, axis=2)[s.m]
        dv = np.linalg.norm(np.roll(IP, -1, 0) - IP, axis=2)[s.m]
        s.mu = np.clip(du, 1e-4, np.percentile(du, 98))
        s.mv = np.clip(dv, 1e-4, np.percentile(dv, 98))

    def tramo(s, a, b):
        """posición a lo largo de un hueso (0..1) y ángulo alrededor (0..1)"""
        A, B = s.J[a], s.J[b]
        d = (B - A) / np.linalg.norm(B - A)
        r = s.P - A
        t = r @ d / np.linalg.norm(B - A)
        x = np.cross(d, [0, 0, 1.0])
        x /= np.linalg.norm(x)
        y = np.cross(d, x)
        return t, np.arctan2(r @ x, r @ y) / (2 * np.pi) + 0.5

    def imagen(s, v, relleno=0):
        o = np.full((s.res, s.res) + v.shape[1:], relleno, "f")
        o[s.m] = v
        return o


def _dibujo(n):
    """dónde hay tinta en un patrón"""
    if n not in _dibujo.c:
        p = getattr(patrones, n)()
        a = np.asarray(p[0] if isinstance(p, tuple) else p, "f")
        a = a if a.ndim == 2 else a[..., 3]
        _dibujo.c[n] = a
    return _dibujo.c[n]


_dibujo.c = {}


def muestra(img, u, v):
    """lectura bilineal, repetida en u"""
    h, w = img.shape[:2]
    x, y = (u % 1) * w - 0.5, np.clip(v, 0, 1) * (h - 1)
    i, j = np.floor(x).astype(int), np.minimum(y.astype(int), h - 2)
    p, q = x - i, y - j
    a, b = i % w, (i + 1) % w
    return (img[j, a] * (1 - p) + img[j, b] * p) * (1 - q) + (img[j + 1, a] * (1 - p) + img[j + 1, b] * p) * q


def segmento(P, a, b):
    d = b - a
    t = np.clip((P - a) @ d / (d @ d), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * d, axis=1), t


def borde_interior(P, J, mujer):
    """metros hasta el borde de la ropa interior, calculado en cada píxel (misma forma que humano.interior)"""
    y, x = P[:, 1], np.abs(P[:, 0])
    ca, ch = J["hips"], J["chest"]
    ingle = J["ulL"][1] - 0.085 + (0.40 + 0.22 * sm(-0.06, 0.03, P[:, 2])) * np.maximum(0, x - 0.018)
    f = np.minimum(ca[1] + 0.045 - y, y - np.minimum(ingle, ca[1] + 0.012))
    f = np.where(x > 0.26, -0.05, f)
    if mujer:
        g = np.minimum(J["shL"][1] - 0.088 + 0.012 * np.cos(x * 22) - y, y - (ch[1] - 0.095))
        f = np.maximum(f, np.where(x < J["uaL"][0] * 0.98, g, -0.05))
    return f


def pintar(hid, res=2048):
    L, f = Lienzo(hid, res), FICHA[hid]
    P, N, J, R = L.P, L.N, L.J, L.reg
    mujer = hid in MUJER
    R["interior"] = np.where((R["interior"] > -0.03) | (mujer & (P[:, 1] > J["spine"][1] + 0.05) & (np.abs(P[:, 0]) < J["uaL"][0] * 0.95)), borde_interior(P, J, mujer), -0.05)
    base = lin(f["base"])
    x, y, z = P.T
    cab = L.hueso([4])
    oj = L.ojos
    cara = R["face"]
    cen = oj[:, :3].mean(0)
    ro = oj[0, 3]
    H = np.zeros(L.n, "f")  # relieve en metros
    # ── color de fondo: tres escalas de manchas, como la piel de verdad
    n1, n2, n3 = ruido(P, 9, 4, 3), ruido(P, 38, 4, 5), ruido(P, 160, 3, 7)
    C = np.repeat(base[None], L.n, 0).astype("f")
    C *= (0.86 + 0.20 * n1 + 0.08 * n2)[:, None]
    C *= np.exp((n2 - 0.5)[:, None] * np.array([0.10, -0.12, -0.16]))
    C *= (0.95 + 0.10 * n3)[:, None]
    # ── rubor: donde hay sangre cerca
    nar = np.exp(-(((P - [0, cen[1] - 0.035, cen[2] + 0.035]) / [0.017, 0.02, 0.03]) ** 2).sum(1))
    mej = sum(np.exp(-(((P - [s * 0.045, cen[1] - 0.038, cen[2] + 0.005]) / [0.022, 0.018, 0.03]) ** 2).sum(1)) for s in (1, -1))
    rojo = 0.9 * nar + 0.75 * mej + 0.8 * R["ears"]
    for b, k, r in (("laL", 0.5, 0.05), ("laR", 0.5, 0.05), ("llL", 0.45, 0.06), ("llR", 0.45, 0.06), ("m1L", 0.6, 0.035), ("m1R", 0.6, 0.035), ("ftL", 0.4, 0.05), ("ftR", 0.4, 0.05)):
        rojo = rojo + k * np.exp(-((P - J[b]) ** 2).sum(1) / r**2)
    ded = L.hueso([i for i in range(19, 51)])
    rojo = rojo + 0.35 * ded
    rojo = np.clip(rojo, 0, 1.2) * f["rubor"] * (0.6 + 0.8 * n2)
    C *= np.exp(-rojo[:, None] * np.array([0.02, 0.36, 0.34]))
    # hundidos más oscuros y cálidos
    ao = R["ao"]
    C *= np.exp(-(1 - ao)[:, None] * np.array([0.45, 0.85, 1.0]))
    # palmas y plantas claras
    planta = sm(0.02, 0.0, y) * L.hueso([15, 18])
    C += (C * [1.25, 1.12, 1.1] - C) * (planta * 0.7)[:, None]
    # ── pecas y lunares
    for fr, u, k, zona in ((330, 0.24, f["pecas"], np.clip(mej * 1.3 + nar + 0.35 * sm(1.3, 1.5, y) * (1 - cab), 0, 1)), (45, 0.075, 0.55, np.ones(L.n))):
        d, _, az = celdas(P, fr, 11)
        p = sm(u, u * 0.45, d) * (az > (0.45 if fr > 100 else 0.75)) * k * zona
        C *= np.exp(-p[:, None] * np.array([0.45, 0.8, 1.0]))
    # ── poros y líneas finas
    d, e, _ = celdas(P, 620, 21)
    grano = 1.0 + 0.6 * cara
    H -= sm(0.42, 0.05, d) * 0.00016 * grano
    H += (ruido(P, 420, 3, 23) - 0.5) * 0.00022
    d, e, _ = celdas(P, 260, 25, (1, 0.6, 1))
    H -= sm(0.10, 0.0, e) * 0.00010
    # ── venas en antebrazos, manos, brazos y sienes
    vz = L.hueso([7, 11]) * 1.0 + L.hueso([8, 12]) * 0.7 + L.hueso([6, 10]) * 0.45 + 0.35 * L.hueso([14, 17])
    v = ruido(P + (ruido(P, 14, 2, 31)[:, None] - 0.5) * 0.05, 15, 2, 33, True, (1, 0.45, 1))
    v = sm(0.80, 0.93, v) * sm(0.45, 0.62, ruido(P, 7, 2, 35)) * np.clip(vz, 0, 1) * f["venas"] * (1 - ded)
    H += v * 0.0011
    C *= np.exp(-v[:, None] * np.array([0.30, 0.12, 0.04]))
    # tendones del dorso de la mano
    for s in "LR":
        for q in "imrp":
            dd, t = segmento(P, J["ha" + s] * 0.6 + J[q + "1" + s] * 0.4, J[q + "1" + s])
            H += np.exp(-((dd - 0.012) / 0.0045) ** 2) * 0.0007 * sm(0, 0.4, t)
    # nudillos: pliegues
    for s in "LR":
        for q in "imrpt":
            for k in "23":
                a = J[q + k + s]
                e_ = J[q + "3" + s] - J[q + "2" + s]
                e_ = e_ / np.linalg.norm(e_)
                w = np.exp(-((P - a) ** 2).sum(1) / 0.010**2)
                H -= w * 0.00035 * sm(0.2, 0.9, np.cos((P - a) @ e_ * 2 * np.pi / 0.0032))
    # ── arrugas de la edad
    k = f["arrugas"]
    fr = np.exp(-(((P - [0, cen[1] + 0.052, cen[2] + 0.02]) / [0.05, 0.022, 0.05]) ** 2).sum(1))
    on = (y - cen[1]) + 0.006 * np.cos(x * 60) + 0.006 * ruido(P, 40, 2, 41)
    H -= fr * k * 0.0009 * sm(0.55, 1.0, np.cos(on * 2 * np.pi / 0.0125))
    for s, o in ((1, oj[0]), (-1, oj[1])):
        q = P - (o[:3] + [np.sign(o[0]) * 0.030, 0.0, -0.004])
        an = np.arctan2(q[:, 1], q[:, 0] * np.sign(o[0]) + 0.012)
        w = np.exp(-(q**2).sum(1) / 0.014**2)
        H -= w * k * 0.0008 * sm(0.5, 1, np.cos(an * 9))
        # ojeras
        q = P - (o[:3] + [0, -ro * 1.35, ro * 0.6])
        w = np.exp(-((q / [0.016, 0.006, 0.02]) ** 2).sum(1))
        C *= np.exp(-(w * (0.25 + 0.6 * k))[:, None] * np.array([0.30, 0.55, 0.42]))
        a = np.array([np.sign(o[0]) * 0.021, cen[1] - 0.042, cen[2] + 0.02])
        b = np.array([np.sign(o[0]) * 0.036, cen[1] - 0.078, cen[2] + 0.005])
        dd, t = segmento(P * [1, 1, 0.3], a * [1, 1, 0.3], b * [1, 1, 0.3])
        H -= np.exp(-((dd / 0.0024) ** 2)) * 0.0009 * k * cara
    # ── labios
    la = sm(0.25, 0.75, R["lips"])
    tono = base * ([0.92, 0.50, 0.48] if mujer else [0.86, 0.56, 0.52])
    C += (tono * (0.85 + 0.3 * n3[:, None]) - C) * (la * (0.80 if mujer else 0.6))[:, None]
    H -= la * 0.00035 * sm(0.3, 1, np.cos(x * 2 * np.pi / 0.0021 + 3 * n3))
    C *= 1 - 0.75 * R["inside-mouth"][:, None]
    # ── uñas
    un = sm(0.4, 0.7, np.maximum(R["fingernails"], R["toenails"]))
    C += (np.array([0.62, 0.40, 0.33]) * (0.55 + 0.9 * base.mean()) - C) * (un * 0.55)[:, None]
    H += un * 0.0004
    # ── sombra de barba
    qu = np.clip(sm(cen[1] - 0.045, cen[1] - 0.062, y) * sm(cen[2] - 0.085, cen[2] - 0.055, z) * sm(cen[1] - 0.155, cen[1] - 0.13, y) * cab + 0, 0, 1) * (1 - la) * (1 - R["ears"])
    if "barba" in f:
        c, kk = f["barba"]
        d, _, _ = celdas(P, 900, 51)
        C += (lin(c) - C) * (qu * kk * (0.45 + 0.55 * sm(0.5, 0.2, d)))[:, None]
        H += qu * sm(0.4, 0.1, d) * 0.0002
    if f.get("vello"):  # pecho y antebrazos
        q = np.exp(-(((P - [0, J["chest"][1] + 0.05, 0.12]) / [0.10, 0.09, 0.08]) ** 2).sum(1)) + 0.7 * L.hueso([7, 11])
        g = ruido(P, 260, 2, 53, True, (1, 0.25, 1))
        C += (lin(f["pelo"]) * 0.5 - C) * (np.clip(q, 0, 1) * f["vello"] * sm(0.72, 0.95, g))[:, None]
    # ── cuero cabelludo del color del pelo
    import pelo

    cu = pelo.campo(P, cen)
    pel = sm(-0.004, 0.006, cu + 0.006 * (n3 - 0.5)) * pelo.ESTILO[hid].get("raiz", 0.85)
    if hid == "guerrero":  # costados rapados
        pel *= np.where(pelo.cresta(P, cen) > 0, 1, 0.5)
    d, _, _ = celdas(P, 1000, 57)
    C += (lin(f["pelo"]) * 0.40 - C) * (np.minimum(1, pel * 1.06) * (0.86 + 0.14 * sm(0.55, 0.25, d)) * (1 - R["ears"]))[:, None]
    # ── cicatrices
    for a, b, donde in f["cicatrices"]:
        if donde == "cara":
            a, b = np.array([a[0], cen[1] + a[1], 0]), np.array([b[0], cen[1] + b[1], 0])
        else:
            a, b = np.array([*a, 0]), np.array([*b, 0])
        fz = sm(0.0, 0.3, N[:, 2])
        w0 = 0.0022 if donde == "cara" else 0.0040
        onda = (ruido(P, 90, 2, 61) - 0.5) * w0 * 2
        dd, t = segmento(P * [1, 1, 0], a, b)
        w = np.exp(-(((dd + onda) / (w0 * (0.5 + np.sin(np.clip(t, 0.02, 0.98) * np.pi)))) ** 2)) * fz * sm(0, 0.05, t) * sm(1, 0.95, t)
        C += (base * [1.18, 0.90, 0.88] - C) * (w * 0.8)[:, None]
        H -= w * 0.0009
        H += np.exp(-(((dd - w0 * 1.8) / (w0 * 0.8)) ** 2)) * fz * 0.0005
    rug = 0.50 + 0.10 * (n2 - 0.5) - 0.12 * nar - 0.06 * fr + 0.05 * mej
    rug = rug - 0.10 * sm(0.75, 0.4, ao)
    rug += (0.34 - rug) * la * 0.8 + 0
    rug += (0.28 - rug) * un * 0.8
    met = np.zeros(L.n, "f")
    # ── tatuajes
    for lug, dib, a, b, c, kk in f["tatuajes"]:
        if lug == "cuello":
            t = (y - J["neck"][1]) / 0.05 - 0.05
            an = np.arctan2(x, z - J["neck"][2]) / (2 * np.pi) + 0.5
            zona, rep = L.hueso([3, 4, 2]) * (np.hypot(x, z - J["neck"][2]) < 0.10), 5
        else:
            t, an = L.tramo(lug, {"ua": "la", "la": "ha", "ul": "ll", "ll": "ft"}[lug[:2]] + lug[2])
            zona, rep = L.hueso([{"uaR": 6, "laR": 7, "uaL": 10, "laL": 11}[lug]]), 3 if dib != "triskel" else 3
            t = (t - a) / (b - a)
        img = _dibujo(dib)
        tin = muestra(img, an * rep, t)
        if tin.mean() > 0.5:
            tin = 1 - tin
        tin = tin * (t > 0) * (t < 1) * sm(0.4, 0.7, zona) * kk * (0.85 + 0.15 * n2)
        oro = c in ("#b08a3a", "#c9a24a")
        C += (lin(c) - C) * tin[:, None]
        if oro:
            met = np.maximum(met, tin)
            rug += (0.32 - rug) * tin
    if "pintura" in f:
        C, rug, met = pintura(f["pintura"], L, C, rug, met, cen, ro, n2, n3)
    # ── cejas pelo a pelo
    C, H = cejas(L, C, H, f, cen, ro, mujer)
    # borde de los párpados
    for o in oj:
        d = np.linalg.norm(P - o[:3], axis=1) - o[3]
        w = sm(0.0016, 0.0002, d) * cab
        C += (np.array([0.045, 0.022, 0.018]) - C) * (w * (0.9 if mujer else 0.65) * np.where(y > o[1], 1, 0.55))[:, None]
        q = sm(0.010, 0.002, d) * (y < o[1] + 0.002)
        C *= np.exp(-(q * 0.35)[:, None] * np.array([0.1, 0.5, 0.45]))
    # ── ropa interior: vendas de lino pintadas sobre la superficie ya abultada
    it = sm(-0.0012, 0.0012, R["interior"] + 0.004 * (n3 - 0.5))
    dob = sm(0.007, 0.004, R["interior"]) * it  # dobladillo
    ci = lin(f["interior"])
    tr = 0.5 + 0.25 * np.cos((x + z) * 2 * np.pi / 0.0032) + 0.25 * np.cos(y * 2 * np.pi / 0.0032)
    pl = ruido(P, 22, 3, 71, True, (0.5, 2.2, 0.5))
    ven = (y * 1.0 + 0.10 * np.abs(x) + 0.012 * n1) / 0.034
    bv = np.abs((ven % 1) - 0.5) * 2
    tela = ci * (0.62 + 0.35 * tr * 0.6 + 0.35 * pl)[:, None] * (1 - 0.45 * sm(0.86, 1.0, bv))[:, None] * (0.75 + 0.5 * n2)[:, None]
    C += (tela - C) * it[:, None]
    H = H * (1 - it) + it * (0.0009 * tr + 0.004 * pl - 0.0016 * sm(0.82, 1.0, bv) + 0.0012 * dob)
    C *= 1 - 0.35 * (np.exp(-((R["interior"] / 0.006) ** 2)) * (1 - it))[:, None]
    rug += (0.92 - rug) * it
    met *= 1 - it
    # ── a imagen
    HI = L.imagen(H.astype("f"))
    HI, m = _dilatar(HI[..., None], L.m, 6)
    HI = HI[..., 0]
    gx = (np.roll(HI, -1, 1) - np.roll(HI, 1, 1))[L.m] / (2 * L.mu)
    gy = -(np.roll(HI, -1, 0) - np.roll(HI, 1, 0))[L.m] / (2 * L.mv)
    lim = np.maximum(1, np.hypot(gx, gy) / 1.2)
    nm = np.stack([-gx / lim, -gy / lim, np.ones(L.n)], -1)
    nm /= np.linalg.norm(nm, axis=1, keepdims=True)
    col, _ = _dilatar(L.imagen(C), L.m, 14)
    nor, _ = _dilatar(L.imagen(nm.astype("f")), L.m, 14)
    orm, _ = _dilatar(L.imagen(np.stack([0.25 + 0.75 * ao, np.clip(rug, 0.05, 1), met], -1).astype("f")), L.m, 14)
    fondo = nor[..., 2] == 0
    nor[fondo] = [0, 0, 1]
    ojo(col, nor, orm, f, res)
    mechas(col, nor, orm, f, res)
    return srgb(col), orm, nor * 0.5 + 0.5


def _dilatar(I, m, n):
    m = m.copy()
    k = np.ones((3, 3), "f")
    for _ in range(n):
        w = cv2.filter2D(m.astype("f"), -1, k)
        S = np.stack([cv2.filter2D(np.where(m, I[..., c], 0).astype("f"), -1, k) for c in range(I.shape[2])], -1)
        nu = (w > 0) & ~m
        I[nu] = S[nu] / w[nu][:, None]
        m |= nu
    return I, m


def cejas(L, C, H, f, cen, ro, mujer):
    """trazos curvos siguiendo el arco: finos, muchos y con caída"""
    c, k = f["ceja"]
    P = L.P
    fr = np.nonzero((L.N[:, 2] > 0.0) & (np.abs(P[:, 1] - cen[1] - 0.02) < 0.03) & (np.abs(P[:, 0]) < 0.075))[0]
    T = cKDTree(P[fr][:, :2])
    rng = np.random.default_rng(5)
    px = np.argwhere(L.m)
    S = 4
    capa = np.zeros((L.res, L.res), "f")
    for o in L.ojos:
        s = np.sign(o[0])
        for _ in range(int(300 * k)):
            t = rng.uniform(0, 1)
            an = (0.0062 if mujer else 0.0085) * k * np.sin(np.clip(t * 1.05 + 0.16, 0, 1) * np.pi) ** 0.6
            q = rng.uniform(-0.5, 0.5)
            X = 0.014 + 0.044 * t
            Y = cen[1] + ro * (1.22 if mujer else 1.02) + 0.0085 * np.sin(t * 2.3) - 0.0045 * t + q * an
            ang = (1.15 - 1.25 * t) - q * 0.7 + rng.normal(0, 0.12)
            l = rng.uniform(0.0045, 0.0085) * (1 - 0.3 * t)
            p = np.array([[s * (X + l * u * np.cos(ang + 0.3 - 0.6 * u)), Y + l * u * np.sin(ang + 0.3 - 0.6 * u)] for u in np.linspace(0, 1, 5)])
            i = px[fr[T.query(p)[1]]]
            if np.ptp(i, axis=0).max() > L.res * 0.05:
                continue
            pts = (i[:, ::-1] * S * 1.0).astype("i4")
            capa_ = np.zeros_like(capa[:1, :1])
            _ = capa_
            cv2.polylines(capa, [(pts * 2).astype("i4")], False, float(rng.uniform(0.6, 1)), max(1, L.res // 1024), cv2.LINE_AA, 3)
    w = np.clip(cv2.GaussianBlur(capa, (0, 0), 0.6) * 1.2, 0, 1)[L.m]
    som = np.clip(cv2.GaussianBlur(capa, (0, 0), L.res / 500) * 0.9, 0, 0.55)[L.m]
    C = C + (lin(c) * 1.2 - C) * (som * 0.6)[:, None]
    C = C + (lin(c) * 0.9 - C) * (w * 0.8)[:, None]
    return C, H + w * 0.0003


def pintura(p, L, C, rug, met, cen, ro, n2, n3):
    """marcas rituales de cada mitología"""
    quien, c = p
    c = lin(c)
    P, N = L.P, L.N
    x, y, z = P.T
    fz = sm(0.05, 0.3, N[:, 2]) * L.hueso([4])
    X, Y = np.abs(x), y - cen[1]
    w = np.zeros(L.n)
    gasto = sm(0.25, 0.5, n2) * (0.7 + 0.3 * n3)
    if quien == "ylva":  # glasto celta: barras bajo los ojos y puntos en la frente
        for k in range(3):
            w = np.maximum(w, sm(0.0022, 0.0012, np.abs(Y + 0.030 + 0.0085 * k + 0.12 * (X - 0.03))) * (X > 0.024 + 0.003 * k) * (X < 0.056 - 0.004 * k))
        for k in range(5):
            w = np.maximum(w, sm(0.0030, 0.0020, np.hypot(x, Y - 0.030 - 0.0095 * k)) * (1 - 0.1 * k))
        for q in range(3):
            a = q * 2.094 + 1.57
            cx, cy = 0.030 * np.cos(a), 0.030 * np.sin(a)
            r = np.hypot(x - cx, y - L.J["chest"][1] - 0.13 - cy)
            th = np.arctan2(y - L.J["chest"][1] - 0.13 - cy, x - cx)
            w = np.maximum(w, sm(0.35, 0.65, np.cos(th - a * 1 + r * 330)) * (r < 0.028) * sm(0.05, 0.3, N[:, 2]) * (1 - L.hueso([4])) * 0.85)
        w = np.where(L.hueso([4]) > 0.5, w * fz, w)
    elif quien == "osvald":  # ojo de Horus con kohl
        for o in L.ojos:
            s = np.sign(o[0])
            q = (P - o[:3]) * [s, 1, 1]
            e = np.hypot(q[:, 0] / 1.55, q[:, 1] / 0.80)
            w = np.maximum(w, sm(0.0135, 0.0118, e) * sm(0.0075, 0.0090, e))
            w = np.maximum(w, sm(0.0021, 0.0011, np.abs(q[:, 1] + 0.10 * (q[:, 0] - 0.018) - 0.0)) * (q[:, 0] > 0.016) * (q[:, 0] < 0.044))
            w = np.maximum(w, sm(0.0024, 0.0013, np.abs(q[:, 0] + 0.004 - 0.12 * q[:, 1])) * (q[:, 1] < -0.009) * (q[:, 1] > -0.034))
            t = q[:, 0] / 0.030
            w = np.maximum(w, sm(0.0021, 0.0011, np.abs(q[:, 1] + 0.012 + 0.019 * np.clip(t, 0, 2) ** 1.2)) * (q[:, 0] > 0.0) * (q[:, 0] < 0.030))
        w *= fz
        gasto = 0.85 + 0.15 * gasto
        d = np.hypot(x, Y - 0.048)
        so = (sm(0.0095, 0.0088, d) + sm(0.0025, 0.0015, np.abs(d - 0.0135))) * fz
        C = C + (np.array([0.70, 0.42, 0.12]) - C) * (np.clip(so, 0, 1) * 0.9)[:, None]
        met = np.maximum(met, np.clip(so, 0, 1) * 0.9)
        rug = rug + (0.3 - rug) * np.clip(so, 0, 1)
    elif quien == "morvane":  # franjas de Tezcatlipoca: negro y ocre
        w = sm(0.0008, -0.0008, np.abs(Y - 0.002) - 0.0145) * fz
        oc = np.maximum(sm(0.0008, -0.0008, np.abs(Y + 0.030) - 0.0065), sm(0.0008, -0.0008, np.abs(Y - 0.040) - 0.0050)) * fz
        C = C + (lin("#a8842c") - C) * (oc * gasto * 0.75)[:, None]
        ch = L.J["chest"][1]
        r = np.hypot(x, y - ch - 0.02)
        w = np.maximum(w, np.maximum(sm(0.006, 0.004, np.abs(r - 0.075)), sm(0.004, 0.0025, np.abs(r - 0.060)) * (np.cos(np.arctan2(x, y - ch - 0.02) * 16) > 0)) * sm(0.1, 0.4, N[:, 2]) * (1 - L.hueso([4])))
        for a, b, i in (("llL", "ftL", 17), ("llR", "ftR", 14)):
            t, _ = L.tramo(a, b)
            w = np.maximum(w, sm(0.5, 0.7, np.cos(t * 2 * np.pi * 6)) * (t > 0.1) * (t < 0.75) * L.hueso([i]) * 0.85)
        gasto = 0.55 + 0.45 * gasto
    elif quien == "sigrun":  # trazo rojo del zorro
        for o in L.ojos:
            q = (P - o[:3]) * [np.sign(o[0]), 1, 1]
            t = np.clip((q[:, 0] - 0.010) / 0.026, 0, 1)
            w = np.maximum(w, sm(0.0030 * (1 - t) + 0.0005, 0.0016 * (1 - t), np.abs(q[:, 1] - 0.002 - 0.010 * t**1.5)) * (q[:, 0] > 0.009) * (q[:, 0] < 0.037))
        for k in (-1, 1):
            w = np.maximum(w, sm(0.0024, 0.0012, np.hypot((x - k * 0.0052) / 1.0, (Y - 0.036) / 2.2)))
        w *= fz
        gasto = 0.85 + 0.15 * gasto
    elif quien == "eldrid":  # tres lunas doradas
        def luna(cx, dx):
            return np.clip(sm(0.0085, 0.0078, np.hypot(x - cx, Y - 0.047)) - sm(0.0078, 0.0071, np.hypot(x - cx - dx, Y - 0.047)), 0, 1)

        w = np.maximum(sm(0.0062, 0.0055, np.hypot(x, Y - 0.047)), np.maximum(luna(0.0185, -0.0048), luna(-0.0185, 0.0048)))
        for k in range(3):
            w = np.maximum(w, sm(0.0018, 0.0010, np.hypot(x, Y - 0.032 + 0.006 * k)))
        w *= fz
        gasto = 0.9
        met = np.maximum(met, w)
        rug = rug + (0.28 - rug) * w
    w = np.clip(w * gasto, 0, 1) * 0.92
    C = C + (c - C) * w[:, None]
    return C, rug, met


def ojo(col, nor, orm, f, res):
    a, b, l = (int(q * res) for q in OJO)
    v, u = np.mgrid[0:l, 0:l].astype("f")
    u, v = (u + 0.5) / l * 2 - 1, (v + 0.5) / l * 2 - 1
    r, an = np.hypot(u, v), np.arctan2(v, u)
    Q = np.stack([u, v, u * 0], -1).reshape(-1, 3)
    n = ruido(Q, 4, 4, 81).reshape(l, l)
    ve = ruido(np.stack([np.cos(an) * 3, np.sin(an) * 3, r * 1.2], -1).reshape(-1, 3), 3.5, 3, 83, True).reshape(l, l)
    E = np.array([0.70, 0.64, 0.58]) * (0.92 + 0.12 * n)[..., None]
    E *= np.exp(-(sm(0.86, 0.97, ve) * sm(0.45, 0.9, r) * 0.7)[..., None] * np.array([0.1, 0.9, 0.9]))
    E *= np.exp(-(sm(0.6, 1.0, r) * 0.5)[..., None] * np.array([0.5, 0.9, 0.9]))
    ir, pu = 0.40, 0.155
    fib = ruido(np.stack([np.cos(an) * 2, np.sin(an) * 2, r * 0.6], -1).reshape(-1, 3), 9, 3, 85).reshape(l, l)
    c = lin(f["ojo"])
    I = c * 0.72 * (0.55 + 1.5 * fib * sm(ir, pu, r) + 0.35)[..., None]
    I += np.array([0.35, 0.20, 0.06])[None, None] * (np.exp(-(((r - pu - 0.03) / 0.045) ** 2)) * 0.35)[..., None]
    I *= (1 - 0.85 * sm(ir * 0.80, ir, r))[..., None]
    I *= sm(pu - 0.012, pu + 0.012, r)[..., None]
    E += (I - E) * sm(ir + 0.012, ir - 0.012, r)[..., None]
    col[b : b + l, a : a + l] = E
    nor[b : b + l, a : a + l] = [0, 0, 1]
    orm[b : b + l, a : a + l] = [1, 0.06, 0]


def mechas(col, nor, orm, f, res):
    """hebras de pelo: v a lo largo, u a lo ancho"""
    X, Y, W, A = (int(q * res) for q in MECHA)
    v, u = np.mgrid[0:A, 0:W].astype("f")
    u, v = (u + 0.5) / W, (v + 0.5) / A
    q = lambda k, a, s: ruido(np.stack([u * k + 0.02 * np.sin(v * 5 + u * 9) * k * 0.1, v * a, u * 0], -1).reshape(-1, 3), 1, 3, s).reshape(A, W)
    h1, h2, h3 = q(150, 2.2, 91), q(420, 5, 92), q(38, 1.4, 93)
    alt = 0.45 * h1 + 0.30 * h2 + 0.45 * h3
    c = lin(f["pelo"])
    K = c * (0.25 + 1.15 * alt * (0.7 + 0.6 * h3))[..., None]
    K = K * (0.55 + 0.45 * sm(0.0, 0.22, v))[..., None]
    K += (c.mean() * np.array([0.35, 0.28, 0.2]))[None, None] * (sm(0.62, 0.85, h1))[..., None] * 0.35
    g = np.gradient(cv2.GaussianBlur(alt.astype("f"), (0, 0), 0.7), axis=1) * 5.0
    n = np.stack([-g, g * 0, np.ones_like(g)], -1)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    col[Y : Y + A, X : X + W] = K
    nor[Y : Y + A, X : X + W] = n
    orm[Y : Y + A, X : X + W] = np.stack([0.5 + 0.5 * sm(0.3, 0.6, alt), 0.62 - 0.22 * h1, alt * 0], -1)


def guardar(hid, res, carpeta):
    os.makedirs(carpeta, exist_ok=True)
    c, o, n = pintar(hid, res)
    for k, q in (("color", c), ("orm", o), ("normal", n)):
        cv2.imwrite(os.path.join(carpeta, f"{hid}_piel_{k}.png"), (np.clip(q, 0, 1)[..., ::-1] * 255 + 0.5).astype("u1"))
    print("piel", hid, res)


if __name__ == "__main__":
    import argparse

    ap = argparse.ArgumentParser()
    ap.add_argument("heroes", nargs="+")
    ap.add_argument("--res", type=int, default=2048)
    ap.add_argument("--salida", default="art/heroes")
    a = ap.parse_args()
    for h in FICHA if a.heroes == ["todos"] else a.heroes:
        guardar(h, a.res, a.salida)
