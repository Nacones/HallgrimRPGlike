"""Máscaras y yelmos de fiera de los campeones, esculpidos a la medida de su cara.

Origen entre los ojos de quien la lleva, mirando a +Z, en metros. Cada parte tiene su material y puede pintar cada vértice.
    python3 tools/blender/mascaras.py            → mascaras.npz (lo lee conjuntos.py)
    python3 tools/blender/mascaras.py oni.png oni → además, una vista previa
"""

import os
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
sys.path.insert(0, os.path.join(AQUI, "..", "models"))
ARCHIVO = os.path.join(AQUI, "mascaras.npz")

NEGRO = (0.022, 0.020, 0.025)
ORO = (0.80, 0.52, 0.18)
MARFIL = (0.80, 0.73, 0.58)


def _taller():
    from esculturas import corta, espejo, malla, une
    from sculpt import box, cone, curve, ell, fbm, smin

    return corta, espejo, malla, une, box, cone, curve, ell, fbm, smin


def _sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def _mezcla(a, b, k):
    return np.asarray(a) * (1 - k[:, None]) + np.asarray(b) * k[:, None]


def _concha(f, atras=-0.05, hueco=0.007):
    """vacía la máscara por dentro y la corta por detrás"""
    corta, *_, box, _, _, _, _, _ = _taller()
    c = corta(f, lambda p: f(p) + hueco, 0.002)
    return corta(c, box((0, 0, atras - 0.2), (0.4, 0.5, 0.2), (0, 0, 0), 0.002), 0.002)


def _dientes(n, ancho, y0, y1, z, comba, r=0.0052, k=0.0010, picudos=False):
    """fila de dientes en arco"""
    *_, cone, _, _, _, _ = _taller()
    _, _, _, une, *_ = _taller()
    ds = []
    for i in range(n):
        x = (i / (n - 1) - 0.5) * 2 * ancho
        zz = z - comba * x * x
        ds.append(cone((x, y0, zz), (x * 0.97, y1, zz + 0.001), r, r * (0.35 if picudos else 0.8), (1, 1, 0.8)))
    return une(ds, k)


def _linea(f, lineas, alto=0.0020, delante=-0.02):
    """tira fina pegada a la superficie f; cada línea es [(x, y, medio ancho)…] vista de frente, y se repite en el otro lado"""

    def g(p):
        x = np.abs(p[:, 0])
        d = np.full(len(p), 9.0)
        for pts in lineas:
            for (x0, y0, r0), (x1, y1, r1) in zip(pts, pts[1:]):
                dx, dy = x1 - x0, y1 - y0
                t = np.clip(((x - x0) * dx + (p[:, 1] - y0) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1)
                d = np.minimum(d, np.hypot(x - x0 - dx * t, p[:, 1] - y0 - dy * t) - (r0 + (r1 - r0) * t))
        return np.maximum(np.maximum(d, np.abs(f(p)) - alto), delante - p[:, 2])

    return g


def oni():
    corta, espejo, malla, une, box, cone, curve, ell, fbm, smin = _taller()
    ceja = espejo(curve([(0.006, 0.017, 0.056), (0.022, 0.030, 0.056), (0.046, 0.050, 0.040), (0.072, 0.072, 0.006)], [0.0105, 0.0135, 0.0120, 0.0050]))
    cara = une(
        [
            ell((0, -0.012, -0.055), (0.090, 0.122, 0.100)),
            ell((0, -0.022, 0.056), (0.017, 0.019, 0.021)),  # nariz ancha
            espejo(ell((0.0185, -0.028, 0.049), (0.0135, 0.0115, 0.0145))),
            cone((0, 0.012, 0.047), (0, -0.018, 0.060), 0.0085, 0.011),
            espejo(ell((0.054, -0.026, 0.020), (0.026, 0.021, 0.024))),  # pómulos
            ell((0, -0.070, 0.022), (0.056, 0.036, 0.037)),  # hocico
            ell((0, -0.118, 0.022), (0.027, 0.020, 0.027)),  # barbilla
            espejo(cone((0.060, -0.050, 0.0), (0.030, -0.112, 0.012), 0.014, 0.013)),
        ],
        0.016,
    )
    f = une([cara, ceja], 0.009)
    surcos = espejo(curve([(0.030, -0.018, 0.056), (0.050, -0.040, 0.044), (0.058, -0.068, 0.024), (0.052, -0.098, 0.010)], [0.0065, 0.0075, 0.007, 0.004]))
    f = une([f, surcos], 0.007)
    # arrugas de la frente y del entrecejo
    f = corta(f, espejo(une([curve([(0.004, 0.040 + 0.013 * i, 0.052 - 0.006 * i), (0.022, 0.050 + 0.013 * i, 0.046 - 0.006 * i), (0.044, 0.070 + 0.010 * i, 0.028 - 0.006 * i)], [0.0020, 0.0024, 0.0010]) for i in range(3)], 0.001)), 0.004)
    f = corta(f, espejo(cone((0.0055, 0.034, 0.062), (0.0040, 0.012, 0.064), 0.0018, 0.0014)), 0.003)
    f = corta(f, espejo(cone((0.012, -0.032, 0.068), (0.013, -0.036, 0.050), 0.0050, 0.0060)), 0.002)  # aletas
    f = corta(f, espejo(ell((0.0345, 0.004, 0.044), (0.0200, 0.0118, 0.024), (0, 0, 0.42))), 0.003)  # cuencas inclinadas
    boca = une([ell((0, -0.071, 0.056), (0.041, 0.0165, 0.030)), espejo(cone((0.034, -0.068, 0.045), (0.047, -0.056, 0.034), 0.0085, 0.0045))], 0.006)
    labio = lambda p: np.abs(boca(p)) - 0.0042
    f = une([f, lambda p: np.maximum(labio(p), np.abs(cara(p)) - 0.004)], 0.004)
    f = corta(f, boca, 0.003)
    f = _concha(f, -0.040)
    oreja = espejo(cone((0.082, -0.004, -0.030), (0.112, 0.052, -0.052), 0.0165, 0.0025, (1, 1, 0.45)))
    oreja = corta(oreja, espejo(cone((0.086, 0.002, -0.016), (0.108, 0.042, -0.040), 0.0095, 0.0015, (1, 1, 0.6))), 0.002)
    f = une([f, oreja], 0.006)
    rojo, hondo, claro = (0.46, 0.022, 0.012), (0.14, 0.006, 0.006), (0.62, 0.060, 0.022)

    def pinta(p):
        c = _mezcla(rojo, claro, _sm(0.004, -0.003, une([espejo(ell((0.054, -0.026, 0.026), (0.018, 0.012, 0.020))), ell((0, -0.022, 0.070), (0.014, 0.014, 0.014))], 0.01)(p)) * 0.8)
        c = _mezcla(c, hondo, _sm(0.0095, 0.002, boca(p)) * 0.85)
        c = _mezcla(c, hondo, _sm(0.010, 0.0, espejo(ell((0.0345, 0.004, 0.044), (0.0200, 0.0118, 0.024), (0, 0, 0.42)))(p)) * 0.8)
        return _mezcla(c, NEGRO, _sm(0.0015, -0.001, ceja(p) + 0.002))

    fondo = corta(ell((0, -0.071, 0.012), (0.050, 0.030, 0.030)), box((0, 0, -0.2), (0.4, 0.4, 0.19), (0, 0, 0), 0.001), 0.001)
    arr, aba = _dientes(10, 0.0335, -0.0565, -0.0670, 0.0545, 8.5), _dientes(10, 0.0310, -0.0870, -0.0775, 0.0510, 8.5)
    colm = espejo(une([curve([(0.0265, -0.058, 0.054), (0.0285, -0.074, 0.058), (0.0275, -0.093, 0.056)], [0.0058, 0.0046, 0.0008]), curve([(0.0385, -0.086, 0.040), (0.0415, -0.070, 0.046), (0.0400, -0.047, 0.045)], [0.0056, 0.0044, 0.0008])], 0.0005))
    ojo = espejo(ell((0.0345, 0.0035, 0.030), (0.0170, 0.0125, 0.0110)))
    pup = espejo(ell((0.0325, 0.0030, 0.0405), (0.0036, 0.0052, 0.0030)))
    cj = lambda p: smin(ceja(p) - 0.0012 + 0.0016 * fbm(p * np.array([150, 60, 90], p.dtype), 2, 4), f(p) + 0.004, 0.0)
    cuerno = espejo(curve([(0.044, 0.066, 0.022), (0.062, 0.100, 0.034), (0.074, 0.140, 0.030), (0.074, 0.182, 0.010), (0.062, 0.214, -0.016)], [0.0175, 0.0150, 0.0115, 0.0070, 0.0012]))
    anillos = lambda p: cuerno(p) - 0.0011 * np.sin(p[:, 1] * 620) * _sm(0.17, 0.09, p[:, 1])
    aro = espejo(cone((0.0445, 0.067, 0.0225), (0.0490, 0.0755, 0.0255), 0.0200, 0.0190))
    asta = lambda p: _mezcla((0.70, 0.60, 0.42), (0.10, 0.07, 0.05), _sm(0.10, 0.21, p[:, 1]))
    c = lambda lo, hi, res: (lo, hi, res)
    return [
        (f, "laca", pinta, 9000, (-0.125, -0.150, -0.075), (0.125, 0.115, 0.095), 0.0017),
        (cj, "pelo_lobo", NEGRO, 1500, (-0.09, 0.0, -0.01), (0.09, 0.09, 0.08), 0.0018),
        (fondo, "laca", (0.05, 0.004, 0.004), 300, (-0.06, -0.11, -0.03), (0.06, -0.03, 0.05), 0.0035),
        (lambda p: np.minimum(np.minimum(arr(p), aba(p)), colm(p)), "oro", ORO, 3600, (-0.055, -0.105, 0.02), (0.055, -0.040, 0.075), 0.0012),
        (ojo, "oro", (0.95, 0.66, 0.16), 500, (-0.06, -0.02, 0.0), (0.06, 0.03, 0.05), 0.0018),
        (pup, "brillo", (0.95, 0.45, 0.05), 220, (-0.045, -0.01, 0.03), (0.045, 0.015, 0.05), 0.0010),
        (anillos, "hueso", asta, 2600, (-0.10, 0.045, -0.04), (0.10, 0.225, 0.06), 0.0018),
        (aro, "oro", ORO, 700, (-0.075, 0.04, -0.005), (0.075, 0.10, 0.055), 0.0018),
    ]


def tengu():
    corta, espejo, malla, une, box, cone, curve, ell, fbm, smin = _taller()
    ceja = espejo(curve([(0.009, 0.012, 0.055), (0.028, 0.025, 0.053), (0.052, 0.046, 0.036), (0.072, 0.066, 0.006)], [0.0120, 0.0125, 0.0105, 0.0050]))
    cara = une(
        [
            ell((0, -0.010, -0.055), (0.089, 0.120, 0.099)),
            espejo(ell((0.050, -0.030, 0.022), (0.027, 0.024, 0.025))),
            ell((0, -0.076, 0.020), (0.044, 0.028, 0.030)),
            ell((0, -0.114, 0.022), (0.026, 0.021, 0.027)),
        ],
        0.018,
    )
    nariz = curve([(0, 0.006, 0.046), (0, -0.010, 0.085), (0, -0.008, 0.140), (0, 0.002, 0.196), (0, 0.010, 0.226)], [0.0150, 0.0185, 0.0165, 0.0150, 0.0125])
    alas = espejo(ell((0.0175, -0.026, 0.054), (0.0130, 0.0115, 0.0160)))
    f = une([une([cara, ceja], 0.009), nariz, alas], 0.011)
    f = une([f, espejo(curve([(0.028, -0.022, 0.056), (0.046, -0.046, 0.046), (0.050, -0.078, 0.028)], [0.0060, 0.0070, 0.004]))], 0.007)
    f = corta(f, espejo(une([curve([(0.002, 0.040 + 0.013 * i, 0.053 - 0.006 * i), (0.024, 0.046 + 0.013 * i, 0.047 - 0.006 * i), (0.050, 0.052 + 0.014 * i, 0.026 - 0.006 * i)], [0.0022, 0.0024, 0.0010]) for i in range(3)], 0.001)), 0.004)
    cuenca = espejo(ell((0.0345, 0.000, 0.046), (0.0190, 0.0100, 0.026), (0, 0, 0.30)))
    f = corta(f, cuenca, 0.003)
    boca = une([espejo(curve([(0, -0.070, 0.062), (0.020, -0.073, 0.056), (0.038, -0.086, 0.036)], [0.0050, 0.0052, 0.0030]))], 0.002)
    lab = espejo(curve([(0, -0.0625, 0.050), (0.021, -0.0650, 0.045), (0.042, -0.0800, 0.026)], [0.0062, 0.0060, 0.0040]))
    lab2 = espejo(curve([(0, -0.0820, 0.048), (0.018, -0.0835, 0.044), (0.034, -0.0920, 0.028)], [0.0066, 0.0060, 0.0035]))
    f = une([f, lab, lab2], 0.005)
    f = corta(f, boca, 0.002)
    f = _concha(f, -0.040)
    rojo, claro, hondo = (0.44, 0.024, 0.014), (0.66, 0.075, 0.030), (0.13, 0.006, 0.006)

    def pinta(p):
        c = _mezcla(rojo, claro, _sm(0.08, 0.21, p[:, 2]) * 0.8)
        c = _mezcla(c, hondo, _sm(0.007, 0.0, boca(p)) * 0.9)
        return _mezcla(c, hondo, _sm(0.010, 0.0, cuenca(p)) * 0.8)

    mata = lambda p, g, n, a: g(p) - a + 2 * a * fbm(p * np.array([170, 55, 80], p.dtype), 2, n)
    barba = une([curve([(0, -0.118, 0.036), (0.0, -0.160, 0.044), (0, -0.205, 0.034)], [0.022, 0.017, 0.002]), espejo(curve([(0.024, -0.112, 0.026), (0.026, -0.150, 0.030), (0.016, -0.188, 0.026)], [0.014, 0.012, 0.002]))], 0.008)
    bigote = espejo(curve([(0.006, -0.050, 0.060), (0.028, -0.060, 0.052), (0.046, -0.088, 0.030), (0.046, -0.112, 0.020)], [0.0075, 0.0080, 0.0060, 0.0010]))
    cejas = une([ceja, espejo(curve([(0.052, 0.046, 0.036), (0.080, 0.078, 0.014), (0.102, 0.092, -0.012)], [0.0105, 0.0085, 0.0010]))], 0.006)
    ojo = espejo(ell((0.0345, 0.000, 0.030), (0.0165, 0.0110, 0.0110)))
    pup = espejo(ell((0.0325, -0.0005, 0.0402), (0.0040, 0.0046, 0.0030)))
    blanco = (0.72, 0.70, 0.64)
    return [
        (f, "laca", pinta, 9000, (-0.10, -0.150, -0.06), (0.10, 0.115, 0.245), 0.0018),
        (lambda p: mata(p, cejas, 4, 0.0030), "pelo_lobo", blanco, 2200, (-0.115, -0.01, -0.03), (0.115, 0.11, 0.08), 0.0017),
        (lambda p: np.minimum(mata(p, barba, 5, 0.0045), mata(p, bigote, 6, 0.0025)), "pelo_lobo", blanco, 3000, (-0.06, -0.215, 0.0), (0.06, -0.035, 0.08), 0.0018),
        (ojo, "oro", (0.95, 0.70, 0.20), 500, (-0.06, -0.02, 0.0), (0.06, 0.03, 0.05), 0.0018),
        (pup, "brillo", (0.45, 0.90, 0.10), 220, (-0.045, -0.01, 0.03), (0.045, 0.015, 0.05), 0.0010),
    ]


def _craneo(ancho=1.0):
    corta, espejo, malla, une, box, cone, curve, ell, fbm, smin = _taller()
    c = une(
        [
            ell((0, 0.040, -0.052), (0.086, 0.092, 0.104)),
            espejo(curve([(0.010, 0.020, 0.052), (0.034, 0.031, 0.048), (0.064, 0.020, 0.022)], [0.0105, 0.0110, 0.0080])),
            cone((0, 0.022, 0.050), (0, -0.010, 0.058), 0.0100, 0.0075),
            ell((0, -0.056, 0.020), (0.047, 0.040, 0.038)),
            espejo(curve([(0.030, -0.032, 0.046), (0.054, -0.028, 0.032), (0.080, -0.016, -0.020)], [0.0125, 0.0135, 0.0075])),
        ],
        0.015,
    )
    c = corta(c, espejo(ell((0.100, 0.008, -0.020), (0.022, 0.040, 0.052))), 0.012)  # sienes hundidas
    c = corta(c, espejo(ell((0.056, -0.060, 0.030), (0.011, 0.018, 0.022))), 0.010)  # mejillas hundidas
    mand = une([espejo(curve([(0.076, -0.026, -0.030), (0.066, -0.088, -0.014), (0.044, -0.116, 0.026), (0, -0.121, 0.044)], [0.0125, 0.0185, 0.0170, 0.0175])), espejo(ell((0.014, -0.128, 0.050), (0.014, 0.011, 0.012))), espejo(ell((0.052, -0.062, 0.004), (0.016, 0.040, 0.018)))], 0.010)
    cuenca = espejo(ell((0.0345, 0.001, 0.048), (0.0215, 0.0200, 0.042), (0, 0.20, -0.16)))
    nar = espejo(cone((0.0045, -0.018, 0.066), (0.0090, -0.034, 0.060), 0.0045, 0.0075))
    c = une([c, mand], 0.004)
    borde = lambda p: np.maximum(np.abs(cuenca(p)) - 0.0040, np.abs(c(p)) - 0.0035)
    c2 = une([c, borde], 0.005)
    c2 = corta(corta(c2, cuenca, 0.003), nar, 0.002)
    c2 = corta(c2, une([box((0, -0.0790, 0.05), (0.046, 0.0055, 0.050), (0, 0, 0), 0.003)], 0.002), 0.003)
    arr = _dientes(10, 0.0385, -0.0650, -0.0800, 0.0600, 13.0, 0.0053)
    aba = _dientes(10, 0.0360, -0.1040, -0.0880, 0.0585, 13.0, 0.0049)
    return c2, cuenca, nar, (lambda p: np.minimum(arr(p), aba(p)))


def mictlan():
    """calavera del señor de los muertos: ojos de disco, dientes al aire, grietas y pintura roja"""
    corta, espejo, malla, une, box, cone, curve, ell, fbm, smin = _taller()
    c, cuenca, nar, die = _craneo()
    gr = une([curve([(0.018, 0.128, 0.0), (0.010, 0.100, 0.036), (0.022, 0.078, 0.046), (0.014, 0.054, 0.056)], [0.0014] * 4), curve([(0.022, 0.078, 0.046), (0.046, 0.070, 0.034)], [0.0012, 0.0008]), curve([(-0.052, 0.090, 0.012), (-0.044, 0.062, 0.036), (-0.056, 0.046, 0.030)], [0.0012] * 3)], 0.0005)
    f = corta(lambda p: c(p) + 0.0010 * fbm(p * 90, 3, 2), gr, 0.002)
    f = _concha(f, -0.055, 0.008)
    hueso, viejo, rojo = (0.80, 0.73, 0.57), (0.40, 0.28, 0.16), (0.42, 0.022, 0.016)

    def pinta(p):
        n = fbm(p * 34, 3, 5)
        k = _mezcla(hueso, viejo, np.clip(_sm(0.0, 0.5, n) * 0.55 + _sm(0.012, 0.0, cuenca(p)) * 0.7 + _sm(0.007, 0.0, nar(p)) * 0.8, 0, 1))
        return k

    franjas = _linea(f, [[(0.012, 0.046, 0.0028), (0.012, 0.104, 0.0022)], [(0.024, -0.026, 0.0030), (0.074, -0.034, 0.0022)], [(0.026, -0.036, 0.0022), (0.066, -0.045, 0.0016)]], 0.0014)
    aro = espejo(lambda p: np.maximum(np.abs(ell((0.0345, 0.001, 0.030), (0.0165, 0.0165, 0.016))(p)) - 0.0022, 0.0135 - np.hypot(np.abs(p[:, 0]) - 0.0345, p[:, 1] - 0.001)))
    ojo = espejo(ell((0.0345, 0.001, 0.028), (0.0135, 0.0135, 0.0125)))
    pup = espejo(ell((0.0340, 0.001, 0.0395), (0.0055, 0.0055, 0.0030)))
    return [
        (f, "hueso", pinta, 9500, (-0.11, -0.160, -0.075), (0.11, 0.145, 0.085), 0.0018),
        (franjas, "laca", (0.50, 0.020, 0.014), 2200, (-0.09, -0.055, -0.02), (0.09, 0.115, 0.085), 0.0014),
        (die, "hueso", (0.86, 0.79, 0.62), 2800, (-0.055, -0.115, 0.015), (0.055, -0.055, 0.075), 0.0013),
        (aro, "oro", ORO, 900, (-0.06, -0.025, 0.02), (0.06, 0.028, 0.055), 0.0014),
        (ojo, "obsidiana", (0.02, 0.015, 0.03), 500, (-0.06, -0.02, 0.0), (0.06, 0.03, 0.05), 0.0018),
        (pup, "brillo", (0.62, 0.16, 1.0), 220, (-0.045, -0.01, 0.03), (0.045, 0.015, 0.05), 0.0011),
    ]


def mosaico():
    """cráneo cubierto de teselas de turquesa y lignito, ojos de pirita con aro de concha"""
    corta, espejo, malla, une, box, cone, curve, ell, fbm, smin = _taller()
    c, cuenca, nar, die = _craneo()
    f = _concha(c, -0.055, 0.008)
    bandas = [(0.090, 0.150), (0.034, 0.062), (-0.052, -0.022), (-0.150, -0.104)]
    en = lambda p: np.max([_sm(a - 0.0012, a, p[:, 1] + 0.12 * p[:, 0] ** 2 / 0.08) * _sm(b + 0.0012, b, p[:, 1] + 0.12 * p[:, 0] ** 2 / 0.08) for a, b in bandas], 0)
    pinta = lambda p: _mezcla((0.0, 0.0, 0.0), (0.1, 1.0, 0.9), en(p))
    aro = espejo(lambda p: np.maximum(np.abs(ell((0.0345, 0.001, 0.033), (0.0175, 0.0175, 0.016))(p)) - 0.0026, 0.0135 - np.hypot(np.abs(p[:, 0]) - 0.0345, p[:, 1] - 0.001)))
    ojo = espejo(ell((0.0345, 0.001, 0.030), (0.0150, 0.0150, 0.0130)))
    pup = espejo(ell((0.0340, 0.001, 0.0420), (0.0060, 0.0060, 0.0028)))
    return [
        (f, "teselas", pinta, 10000, (-0.11, -0.160, -0.075), (0.11, 0.145, 0.085), 0.0018),
        (die, "hueso", (0.88, 0.83, 0.70), 2800, (-0.055, -0.115, 0.015), (0.055, -0.055, 0.075), 0.0013),
        (aro, "hueso", (0.90, 0.86, 0.76), 900, (-0.06, -0.025, 0.02), (0.06, 0.028, 0.060), 0.0014),
        (ojo, "acero", (0.36, 0.34, 0.30), 500, (-0.06, -0.02, 0.0), (0.06, 0.03, 0.05), 0.0018),
        (pup, "brillo", (0.55, 0.12, 0.95), 220, (-0.045, -0.01, 0.03), (0.045, 0.015, 0.05), 0.0011),
    ]


def chacal():
    """Anubis: hocico largo y fino, orejas altas, perfiles de oro. Cubre la cara entera bajo el nemes"""
    corta, espejo, malla, une, box, cone, curve, ell, fbm, smin = _taller()
    f = une(
        [
            ell((0, 0.022, -0.050), (0.084, 0.100, 0.100)),
            cone((0, -0.006, 0.030), (0, -0.036, 0.158), 0.0400, 0.0175),
            cone((0, -0.034, 0.030), (0, -0.054, 0.142), 0.0300, 0.0115),
            ell((0, -0.027, 0.166), (0.0125, 0.0105, 0.0105)),
            espejo(ell((0.048, -0.020, 0.012), (0.026, 0.032, 0.032))),
            espejo(cone((0.014, 0.026, 0.048), (0.052, 0.034, 0.020), 0.0095, 0.0075)),
            ell((0, -0.070, -0.010), (0.056, 0.050, 0.050)),
        ],
        0.018,
    )
    cuenca = espejo(ell((0.0330, 0.012, 0.046), (0.0170, 0.0085, 0.020), (0, 0.45, 0.24)))
    f = corta(f, cuenca, 0.003)
    f = corta(f, espejo(curve([(0.004, -0.048, 0.166), (0.017, -0.046, 0.130), (0.029, -0.040, 0.085), (0.038, -0.030, 0.050)], [0.0020, 0.0022, 0.0022, 0.0010])), 0.0025)
    f = corta(f, espejo(cone((0.0055, -0.026, 0.178), (0.0100, -0.029, 0.168), 0.0022, 0.0026)), 0.0015)
    f = _concha(f, -0.040, 0.008)
    oreja = espejo(une([curve([(0.044, 0.088, -0.020), (0.055, 0.150, -0.024), (0.063, 0.215, -0.034), (0.066, 0.272, -0.046)], [0.0250, 0.0270, 0.0185, 0.0020], (1, 1, 0.42))], 0.01))
    dentro = espejo(curve([(0.045, 0.108, -0.006), (0.0555, 0.155, -0.009), (0.063, 0.212, -0.020), (0.0655, 0.248, -0.032)], [0.0135, 0.0165, 0.0110, 0.0010], (1, 1, 0.45)))
    o2 = corta(oreja, dentro, 0.003)
    filo = lambda p: np.maximum(np.abs(dentro(p)) - 0.0022, oreja(p) - 0.0012)
    oro = _linea(
        f,
        [
            [(0.0150, 0.004, 0.0016), (0.0300, 0.0235, 0.0024), (0.0490, 0.0195, 0.0024), (0.0620, 0.0060, 0.0026), (0.0860, 0.000, 0.0010)],
            [(0.0150, 0.004, 0.0016), (0.0310, 0.0005, 0.0020), (0.0480, 0.0030, 0.0020), (0.0620, 0.0060, 0.0026)],
            [(0.0400, -0.004, 0.0018), (0.0430, -0.034, 0.0022), (0.0560, -0.050, 0.0010)],
            [(0.0, 0.118, 0.0050), (0.0, 0.040, 0.0036), (0.0, 0.010, 0.0010)],
        ],
    )
    ojo = espejo(ell((0.0320, 0.0115, 0.036), (0.0150, 0.0100, 0.0110)))
    pint = lambda p: _mezcla((0.022, 0.020, 0.026), (0.070, 0.062, 0.070), _sm(0.02, 0.16, p[:, 2]) * 0.35)
    return [
        (f, "laca", pint, 7500, (-0.10, -0.135, -0.06), (0.10, 0.130, 0.185), 0.0019),
        (o2, "laca", (0.024, 0.021, 0.027), 2600, (-0.10, 0.055, -0.065), (0.10, 0.285, 0.015), 0.0020),
        (filo, "oro", ORO, 1800, (-0.09, 0.080, -0.055), (0.09, 0.262, 0.010), 0.0017),
        (oro, "oro", ORO, 3400, (-0.10, -0.055, -0.03), (0.10, 0.125, 0.140), 0.0014),
        (ojo, "brillo", (1.0, 0.56, 0.10), 400, (-0.055, -0.005, 0.015), (0.055, 0.03, 0.055), 0.0016),
    ]


def _fiera(jaguar):
    """cabeza de fiera a modo de yelmo: la mandíbula de arriba hace de visera y la cara asoma en las fauces"""
    corta, espejo, malla, une, box, cone, curve, ell, fbm, smin = _taller()
    L = 0.0 if jaguar else 0.045  # el lobo es más largo de hocico
    A = 0.012 if jaguar else 0.0
    f = une(
        [
            ell((0, 0.088, -0.040), (0.103, 0.092, 0.128)),
            ell((0, 0.040, -0.085), (0.100, 0.115, 0.080)),
            ell((0, 0.108, 0.056), (0.070 + A, 0.046, 0.060)),
            cone((0, 0.103, 0.070), (0, 0.090, 0.118 + L), 0.046 + A, 0.031 + A),
            espejo(ell((0.024 + A * 0.5, 0.082, 0.128 + L), (0.024 + A * 0.4, 0.019, 0.025))),
            ell((0, 0.112, 0.150 + L), (0.017 + A * 0.5, 0.0125, 0.0115)),
            espejo(ell((0.066, 0.086, 0.036), (0.034, 0.032, 0.046))),
            espejo(cone((0.020, 0.134, 0.082), (0.064, 0.146, 0.046), 0.0125, 0.0125)),
            espejo(cone((0.094, 0.070, -0.012), (0.090, -0.085, -0.036), 0.030, 0.022, (0.6, 1, 1.25))),
        ],
        0.024,
    )
    if jaguar:
        oreja = espejo(ell((0.074, 0.186, -0.028), (0.032, 0.033, 0.0130), (0.25, 0.35, -0.35)))
        oreja = corta(oreja, espejo(ell((0.076, 0.187, -0.013), (0.021, 0.022, 0.0110), (0.25, 0.35, -0.35))), 0.004)
    else:
        oreja = espejo(cone((0.060, 0.158, -0.020), (0.092, 0.262, -0.044), 0.034, 0.0045, (1, 1, 0.48)))
        oreja = corta(oreja, espejo(cone((0.064, 0.168, 0.002), (0.090, 0.244, -0.030), 0.021, 0.0025, (1, 1, 0.55))), 0.004)
    f = une([f, oreja], 0.012)
    cuenca = espejo(ell((0.045, 0.121, 0.086), (0.0165, 0.0095, 0.018), (0, 0.5, 0.30)))
    f = corta(f, cuenca, 0.004)
    f = corta(f, espejo(cone((0.0080, 0.110, 0.166 + L), (0.0150, 0.106, 0.152 + L), 0.0030, 0.0040)), 0.002)
    f = corta(f, cone((0, 0.106, 0.165 + L), (0, 0.070, 0.158 + L), 0.0016, 0.0020), 0.003)
    # hueco para la cabeza y las fauces
    f = corta(f, une([ell((0, 0.006, -0.050), (0.089, 0.122, 0.112)), box((0, -0.085, 0.09), (0.0865, 0.142, 0.115), (0, 0, 0), 0.03)], 0.012), 0.006)
    f = corta(f, box((0, -0.27, -0.05), (0.3, 0.17, 0.3), (0, 0, 0), 0.01), 0.006)
    pelo = lambda p: 0.0050 * fbm(p * np.array([85, 85, 30], p.dtype), 3, 3) * _sm(0.115 + L, 0.05, p[:, 2])
    if jaguar:
        pelo = lambda p: 0.0014 * fbm(p * np.array([170, 170, 60], p.dtype), 2, 3) * _sm(0.140, 0.09, p[:, 2])
    piel = lambda p: f(p) + pelo(p)
    z = 0.128 + L
    die = [espejo(curve([(0.030 + A, 0.074, z + 0.004), (0.032 + A, 0.046, z + 0.012), (0.029 + A, 0.014, z + 0.004)], [0.0090, 0.0072, 0.0010]))]
    die += [cone((x, 0.072, z + 0.018), (x, 0.058, z + 0.019), 0.0046, 0.0024) for x in (-0.018, -0.009, 0.0, 0.009, 0.018)]
    for k in range(4 if jaguar else 5):
        zz = z - 0.022 - 0.021 * k
        xx = 0.042 + A + 0.0065 * k
        die.append(espejo(cone((xx, 0.074, zz), (xx + 0.001, 0.055 + 0.003 * k, zz + 0.002), 0.0068, 0.0012)))
    dientes = lambda p: np.min([g(p) for g in die], 0)
    # mandíbula de abajo, bajo la barbilla
    mand = une([espejo(curve([(0.092, -0.070, -0.040), (0.083, -0.128, 0.000), (0.052, -0.154, 0.052), (0.018, -0.158, 0.080 + L * 0.4), (0, -0.158, 0.086 + L * 0.4)], [0.0170, 0.0175, 0.0160, 0.0150, 0.0150]))], 0.014)
    dm = [espejo(curve([(0.032, -0.150, 0.080 + L * 0.4), (0.037, -0.128, 0.090 + L * 0.4), (0.036, -0.102, 0.086 + L * 0.4)], [0.0076, 0.0060, 0.0009]))]
    dm += [cone((x, -0.150, 0.092 + L * 0.4), (x, -0.137, 0.094 + L * 0.4), 0.0042, 0.0022) for x in (-0.016, -0.005, 0.005, 0.016)]
    dm += [espejo(cone((0.056 + 0.010 * k, -0.146 + 0.008 * k, 0.050 - 0.022 * k), (0.056 + 0.010 * k, -0.128 + 0.008 * k, 0.052 - 0.022 * k), 0.0058, 0.0012)) for k in range(3)]
    dien2 = lambda p: np.min([g(p) for g in dm], 0)
    ojo = espejo(ell((0.0430, 0.1200, 0.0760), (0.0150, 0.0110, 0.0120)))
    nariz = lambda p: np.maximum(piel(p) - 0.0010, ell((0, 0.112, 0.156 + L), (0.021 + A * 0.5, 0.0145, 0.018))(p))
    encia = lambda p: _sm(0.080, 0.066, p[:, 1]) * _sm(0.02, 0.06, p[:, 2])
    if jaguar:

        def pinta(p):
            c = _mezcla((0.56, 0.29, 0.08), (0.80, 0.66, 0.44), np.clip(_sm(0.10, 0.075, p[:, 1]) * _sm(0.02, 0.08, p[:, 2]) + _sm(0.11, 0.15, p[:, 2]) * 0.6, 0, 1))
            c = _mezcla(c, (0.03, 0.02, 0.018), _sm(0.007, 0.001, cuenca(p)))
            return _mezcla(c, (0.30, 0.045, 0.045), encia(p))

        noz, ojoc, luz = (0.42, 0.13, 0.11), (0.20, 0.62, 0.30), "jade"
    else:

        def pinta(p):
            n = fbm(p * np.array([60, 60, 24], p.dtype), 3, 9)
            c = _mezcla((0.30, 0.265, 0.225), (0.11, 0.095, 0.085), np.clip(_sm(0.10, 0.175, p[:, 1]) * _sm(0.055, 0.0, np.abs(p[:, 0])) * 0.9 + n * 0.8, 0, 1))
            c = _mezcla(c, (0.55, 0.51, 0.44), _sm(0.112, 0.086, p[:, 1]) * _sm(-0.01, 0.05, p[:, 2]) * 0.8)
            c = _mezcla(c, (0.03, 0.025, 0.022), _sm(0.008, 0.001, cuenca(p)))
            return _mezcla(c, (0.26, 0.05, 0.05), encia(p))

        noz, ojoc, luz = (0.030, 0.026, 0.026), (0.95, 0.52, 0.08), "brillo"
    pup = espejo(ell((0.0470, 0.1200, 0.0872), (0.0022, 0.0060, 0.0024), (0, 0.5, 0)))
    m = [
        (piel, "jaguar" if jaguar else "pelo_lobo", pinta, 12000, (-0.135, -0.115, -0.185), (0.135, 0.275, 0.215), 0.0024),
        (nariz, "cuero", noz, 500, (-0.04, 0.09, 0.11), (0.04, 0.13, 0.215), 0.0018),
        (lambda p: np.minimum(dientes(p), dien2(p)), "hueso", (0.84, 0.77, 0.60), 3200, (-0.10, -0.165, -0.02), (0.10, 0.085, 0.205), 0.0017),
        (lambda p: mand(p) + pelo(p) * 0.6, "jaguar" if jaguar else "pelo_lobo", lambda p: _mezcla(pinta(p), (0.26, 0.05, 0.05), _sm(-0.140, -0.126, p[:, 1]) * _sm(-0.01, 0.02, p[:, 2])), 2200, (-0.12, -0.185, -0.065), (0.12, -0.045, 0.125), 0.0026),
        (ojo, luz, ojoc, 500, (-0.065, 0.10, 0.055), (0.065, 0.14, 0.095), 0.0017),
    ]
    if jaguar:
        m.append((pup, "laca", (0.01, 0.01, 0.01), 160, (-0.055, 0.11, 0.08), (0.055, 0.13, 0.095), 0.0009))
    return m


def jaguar():
    return _fiera(True)


def lobo():
    return _fiera(False)


TODAS = (oni, tengu, mictlan, mosaico, chacal, jaguar, lobo)
_CACHE = {}


def partes(nombre):
    """[(v, f, color, material)] tal como se esculpieron"""
    if not _CACHE:
        z = np.load(ARCHIVO)
        _CACHE.update({k: z[k] for k in z.files})
    out = []
    for k in sorted(k for k in _CACHE if k.startswith(nombre + "_") and k.endswith("@v")):
        b = k[:-2]
        out.append((_CACHE[k].astype(float), _CACHE[b + "@f"], _CACHE[b + "@c"].astype(float), b.split("_", 2)[2]))
    return out


if __name__ == "__main__":
    from esculturas import malla

    quiero = [a for a in sys.argv[1:] if not a.endswith(".png")]
    out = dict(np.load(ARCHIVO)) if os.path.exists(ARCHIVO) else {}
    for f in TODAS:
        if quiero and f.__name__ not in quiero:
            continue
        for k in [k for k in out if k.startswith(f.__name__ + "_")]:
            del out[k]
        n = 0
        for i, (g, mat, col, tris, lo, hi, res) in enumerate(f()):
            v, t = malla(g, lo, hi, res, tris)
            c = col(v.astype(np.float32)) if callable(col) else np.tile(col, (len(v), 1))
            k = f"{f.__name__}_{i}_{mat}"
            out[k + "@v"], out[k + "@f"], out[k + "@c"] = v.astype("f"), t.astype("i4"), np.clip(c, 0, 1).astype("f")
            n += len(t)
        print(f.__name__, n)
    np.savez_compressed(ARCHIVO, **out)
