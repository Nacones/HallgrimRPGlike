"""Esculpe a YLVA, la cazadora: capucha de piel con plumas de cuervo, capa raida, trenza larga, carcaj a la cadera, cuero y pintura facial.
Uso: python3 tools/models/cazador_build.py -> src/data/cazador-data.js (BODY, CLOTH, REST, CHAINS)"""

from fem_lib import *

F = Fur(11)
rng = np.random.default_rng(5)
skin = [0.50, 0.335, 0.255]
tun = [0.040, 0.062, 0.060]
pants = [0.036, 0.032, 0.030]
lea = [0.105, 0.058, 0.030]
leaD = [0.042, 0.026, 0.018]
leaL = [0.21, 0.12, 0.062]
iron = [0.36, 0.37, 0.39]
ironD = [0.12, 0.12, 0.13]
bone = [0.56, 0.50, 0.39]
fc = [0.44, 0.42, 0.40]
fd = [0.13, 0.115, 0.105]
rav = [0.030, 0.034, 0.045]
ravB = [0.055, 0.075, 0.11]
blond = [0.50, 0.36, 0.19]
paintc = [0.10, 0.42, 0.40]
b = body(tun, skin, skin, skin, pants, pants, 0.0115, 4000)


def bp(p, n, C, X):
    sk = (C[:, 0] > 0.2)[:, None]
    k = fbm(p * 10, 3, 3)[:, None]
    C = C * (1 + 0.3 * k)
    wv = (np.sin(p[:, 1] * 620) * np.sin(p[:, 0] * 620 + p[:, 2] * 620) * 0.22)[:, None]
    C = np.where(sk, C, C * (1 + wv))
    low = np.clip((fbm(p * 22, 2, 9) - 0.12) * 3, 0, 1)[:, None]
    C = np.where(sk, C * (1 - 0.28 * low) + V([0.20, 0.12, 0.09]) * 0.28 * low, C)
    for s, g in S:  # bandas pintadas en los brazos
        a, c = V(J['ua' + s]), V(J['la' + s])
        t = ((p - a) @ (c - a)) / ((c - a) @ (c - a))
        side = p[:, 0] * g > 0.2
        ang = np.arctan2(p[:, 2] + 0.01, p[:, 0] * g + p[:, 1] - (J['ua' + s][0] * g + 1.495))
        z = 0.055 * np.abs(((ang * 1.6) % 1) - 0.5)
        m = (
            side
            & sk[:, 0]
            & (
                (np.abs(t - 0.60 - z) < 0.030)
                | (np.abs(t - 0.80) < 0.026)
                | (np.abs(t - 0.45) < 0.018)
            )
        )
        C[m] = C[m] * 0.15 + V(paintc) * 0.62
    X[:, 0] = np.where(sk[:, 0], 0.6, 0.92)
    return C, X


b.paint(bp)
h = head(skin, [0.40, 0.17, 0.15], [0.30, 0.62, 0.62], [0.26, 0.17, 0.09], tris=2300)


def face(p, n, C, X):
    f = p[:, 2] > 0.035
    eye = X[:, 0] < 0.3
    band = f & (np.abs(p[:, 1] - 1.795 + np.abs(p[:, 0]) * 0.10) < 0.0145) & ~eye
    C[band] = C[band] * 0.16 + V([0.020, 0.024, 0.028])  # franja oscura de ojos
    for x0 in (-0.047, -0.033, 0.033, 0.047):  # garras bajo los ojos
        m = (
            f
            & (np.abs(p[:, 0] - x0 * (1 - (1.775 - p[:, 1]) * 2.2)) < 0.0032)
            & (p[:, 1] < 1.782)
            & (p[:, 1] > 1.735 + 0.008 * (abs(x0) < 0.04))
        )
        C[m] = V(paintc) * 0.95
    m = f & (np.abs(p[:, 0]) < 0.0048) & (p[:, 1] < 1.722) & (p[:, 1] > 1.690)
    C[m] = V(paintc) * 0.95
    m = f & (np.abs(p[:, 0]) < 0.006) & (p[:, 1] > 1.822)
    C[m] = V(paintc) * 0.95
    X[:, 0] = np.where(eye, X[:, 0], 0.55)
    return C, X


h.paint(face)
shift(h)
# ---------------- CUERO
l = Part('leather', 0.0105, 2700)
# peto asimetrico (protege el pecho de la cuerda) y faja
l.add(ell([0, 1.375, 0.002], [0.164, 0.150, 0.119]), 'chest', lea, 0.02, 0.7).add(
    ell([0.066, 1.405, 0.066], [0.080, 0.070, 0.054], (0.15, 0.25, 0)), 'chest', lea, 0.03, 0.7
).add(ell([-0.066, 1.400, 0.064], [0.076, 0.068, 0.052], (0.15, -0.25, 0)), 'chest', lea, 0.03, 0.7)
l.cut(box([-0.16, 1.53, 0.0], [0.12, 0.10, 0.3], (0, 0, 0.55)), 0.02).cut(
    box([0.18, 1.56, 0.0], [0.10, 0.09, 0.3], (0, 0, -0.5)), 0.02
)
l.add(ell([0, 1.18, 0], [0.124, 0.110, 0.094]), {'spine': 1}, leaD, 0.02, 0.75)
for y in (1.215, 1.170, 1.125):
    l.add(
        torus([0, y, 0.0], 0.121 + 0.03 * max(0, 1.17 - y), 0.0085, (0, 0, 0), (1, 1, 0.78)),
        'spine',
        leaL,
        0.003,
        0.7,
    )
for y, r in ((1.075, 0.150), (1.045, 0.158)):
    l.add(
        torus([0, y, -0.002], r, 0.017, (0, 0, 0.05), (1, 1, 0.75)),
        {'hips': 0.75, 'spine': 0.25},
        lea,
        0.01,
        0.65,
    )
l.add(
    torus([0, 1.012, -0.002], 0.166, 0.012, (0, 0, -0.16), (1, 1, 0.76)), 'hips', leaL, 0.003, 0.65
)  # cinto del carcaj
pts = [
    [0.155, 1.535, 0.03],
    [0.12, 1.46, 0.125],
    [0.03, 1.36, 0.150],
    [-0.06, 1.25, 0.118],
    [-0.115, 1.13, 0.085],
]
for i in range(4):
    l.add(
        cone(pts[i], pts[i + 1], 0.022, 0.022, (1, 1, 0.55)),
        'chest' if i < 3 else 'spine',
        leaD,
        0.008,
        0.7,
    )
pts = [[0.155, 1.535, -0.04], [0.09, 1.44, -0.135], [-0.02, 1.32, -0.125], [-0.115, 1.13, -0.085]]
for i in range(3):
    l.add(
        cone(pts[i], pts[i + 1], 0.022, 0.022, (1, 1, 0.55)),
        'chest' if i < 2 else 'spine',
        leaD,
        0.008,
        0.7,
    )
for s, g in S:
    m = lambda x, y, z: [g * x, y, z]
    # brazal largo del arco (izq.) y guante de tiro (der.)
    if s == 'L':
        l.add(
            cone(seg('laL', 'haL', 0.10), seg('laL', 'haL', 0.94), 0.058, 0.044),
            'laL',
            lea,
            0.01,
            0.65,
        )
        d = nz(V(J['haL']) - V(J['laL']))
        u = V([-d[1], d[0], 0])
        for t in (0.2, 0.4, 0.6, 0.8):
            l.add(
                torus(seg('laL', 'haL', t), 0.057 - 0.013 * t, 0.0062, (0, 0, ARM)),
                'laL',
                leaL,
                0.002,
                0.6,
            )
    else:
        l.add(
            cone(seg('laR', 'haR', 0.45), seg('laR', 'haR', 0.95), 0.050, 0.041),
            'laR',
            leaD,
            0.008,
            0.7,
        )
        for t in (0.5, 0.68, 0.86):
            l.add(
                torus(seg('laR', 'haR', t), 0.049 - 0.008 * t, 0.0055, (0, 0, -ARM)),
                'laR',
                leaL,
                0.002,
                0.6,
            )
    # botas altas y correas
    l.add(
        cone(m(0.133, 0.440, -0.002), m(0.142, 0.12, -0.018), 0.068, 0.052),
        'll' + s,
        lea,
        0.02,
        0.75,
    ).add(ell(m(0.138, 0.375, -0.030), [0.060, 0.115, 0.060]), 'll' + s, lea, 0.02, 0.75)
    l.add(
        cone(m(0.142, 0.090, -0.050), m(0.149, 0.066, 0.060), 0.055, 0.053),
        'ft' + s,
        lea,
        0.03,
        0.75,
    ).add(ell(m(0.155, 0.046, 0.108), [0.055, 0.042, 0.083]), 'ft' + s, lea, 0.03, 0.75).add(
        box(m(0.150, 0.013, 0.035), [0.050, 0.013, 0.128], (0, g * 0.06, 0), 0.010),
        'ft' + s,
        leaD,
        0.004,
    )
    for y0, y1 in ((0.30, 0.24), (0.23, 0.29), (0.18, 0.14)):
        l.add(
            torus(
                m(0.139, (y0 + y1) / 2, -0.014),
                0.066 - (y0 < 0.22) * 0.006,
                0.0085,
                ((y0 - y1) * 2.6, 0, 0),
            ),
            'll' + s,
            leaL,
            0.003,
            0.65,
        )
    l.add(torus(m(0.146, 0.090, 0.030), 0.056, 0.009, (0.9, 0, 0)), 'ft' + s, leaL, 0.004, 0.65)
l.add(ell([-0.133, 0.80, 0.012], [0.075, 0.105, 0.080], (0, 0, 0.06)), 'ulR', leaD, 0.02, 0.75)
for y in (0.86, 0.76):
    l.add(
        torus([-0.124, y, 0.004], 0.092 - 0.03 * (0.86 - y), 0.0085, (0, 0, -0.05)),
        'ulR',
        leaL,
        0.003,
        0.65,
    )
# bolsas
l.add(
    ell([0.150, 1.015, 0.070], [0.040, 0.046, 0.030], (0, 0.7, 0)), 'hips', leaL, 0.006, 0.75
).add(
    ell([0.165, 1.010, -0.045], [0.032, 0.040, 0.038], (0, 0.4, 0)), 'hips', lea, 0.006, 0.75
).add(cone([0.150, 1.040, 0.090], [0.168, 1.040, 0.060], 0.010, 0.010), 'hips', leaD, 0.003)
# carcaj a la cadera derecha: boca arriba-adelante
qa, qb = V([-0.215, 0.80, -0.215]), V([-0.232, 1.10, 0.005])
qd = nz(qb - qa)
l.add(cone(qa, qb, 0.040, 0.054), 'hips', leaD, 0.012, 0.7)
for t, r in ((0.04, 0.046), (0.42, 0.051), (0.78, 0.055), (0.98, 0.058)):
    c = qa + (qb - qa) * t
    ax = np.arctan2(qd[2], qd[1])
    l.add(torus(c, r, 0.0085, (ax, 0, 0)), 'hips', leaL, 0.003, 0.65)
l.cut(cone(qb - qd * 0.05, qb + qd * 0.09, 0.042, 0.046), 0.004, [0.01, 0.008, 0.006])
l.paint(leapaint())
# ---------------- METAL Y HUESO
mt = Part('metal', 0.0085, 1100)
mt.add(
    ell([0, 1.060, 0.121], [0.040, 0.040, 0.016]), {'hips': 0.7, 'spine': 0.3}, bone, 0.003, 0.55
).cut(ell([0, 1.060, 0.140], [0.020, 0.020, 0.012]), 0.003, [0.10, 0.07, 0.05])
for a in (0.5, 0.85, 1.25, 2.0, 2.5, -0.5, -0.85, -2.5):
    mt.add(
        ell([np.sin(a) * 0.172, 1.047, np.cos(a) * 0.128], [0.011, 0.013, 0.011]),
        'hips',
        iron,
        0.001,
        0.4,
        0.6,
    )
mt.add(torus([0.028, 1.362, 0.158], 0.024, 0.0065, (1.45, 0, 0)), 'chest', iron, 0.002, 0.4, 0.6)
# hombrera de hueso y cuero izq. (lado que mira al blanco)
mt.add(
    ell([0.250, 1.518, -0.008], [0.078, 0.036, 0.082], (0, 0, -0.72)),
    'uaL',
    [0.060, 0.036, 0.026],
    0.004,
    0.6,
).add(torus([0.256, 1.508, -0.008], 0.070, 0.0075, (0, 0, -0.72)), 'uaL', iron, 0.003, 0.4, 0.6)
for i in range(4):
    a = -0.9 + 0.6 * i
    p = V([0.282, 1.515, -0.008]) + V([np.cos(a) * 0.01, 0, np.sin(a) * 0.062])
    mt.add(
        cone(p, p + V([0.030, -0.030, np.sin(a) * 0.012]), 0.0095, 0.003), 'uaL', bone, 0.002, 0.5
    )
for x, y, z, L in (
    (-0.030, 1.505, 0.105, 0.055),
    (0.0, 1.492, 0.112, 0.070),
    (0.030, 1.505, 0.106, 0.052),
):
    mt.add(
        curve(
            [[x, y, z], [x * 1.05, y - L * 0.6, z + 0.018], [x * 0.9, y - L, z + 0.012]],
            [0.0085, 0.0075, 0.002],
        ),
        'chest',
        bone,
        0.001,
        0.45,
    )  # collar de colmillos
for s, g in S:
    mt.add(
        ell([g * 0.129, 0.530, 0.076], [0.038, 0.052, 0.018], (-0.1, 0, 0)),
        {'ll' + s: 0.7, 'ul' + s: 0.3},
        [0.10, 0.06, 0.04],
        0.005,
        0.7,
    ).add(
        ell([g * 0.129, 0.530, 0.094], [0.016, 0.022, 0.008]),
        {'ll' + s: 0.7, 'ul' + s: 0.3},
        iron,
        0.002,
        0.4,
        0.6,
    )
mt.paint(metpaint)
# ---------------- PIELES: capucha, cuello, botas
f = Part('fur', 0.0098, 2800)
HD = 'head'


def hoodshell(p):
    o = ell([0, 1.800, -0.030], [0.112, 0.130, 0.128])
    t = cone([0, 1.840, -0.075], [0, 1.905, -0.165], 0.095, 0.022)
    d = smin(o(p), t(p), 0.06)
    i = ell([0, 1.785, 0.010], [0.090, 0.118, 0.118])(p)
    cutf = ell([0, 1.765, 0.120], [0.080, 0.118, 0.100])(p)
    return np.maximum(np.maximum(d, -i), -cutf)


hoodshell.bb = (V([-0.14, 1.65, -0.22]), V([0.14, 1.96, 0.12]))
hoodc = [0.085, 0.068, 0.056]
f.add(hoodshell, HD, hoodc, 0.01, 0.9)
f.add(
    cone([0, 1.700, -0.045], [0, 1.590, -0.040], 0.092, 0.128, (1, 1, 0.80)),
    {'head': 0.35, 'neck': 0.65},
    hoodc,
    0.03,
    0.9,
)
f.cut(ell([0, 1.68, 0.085], [0.062, 0.075, 0.075]), 0.02)
for i in range(30):  # ribete de piel alrededor de la cara
    a = -2.45 + 4.9 * i / 29
    p = V(
        [
            np.sin(a) * 0.090,
            1.782 + np.cos(a) * 0.122,
            0.072 - 0.030 * np.cos(a) - 0.012 * abs(np.sin(a)),
        ]
    )
    n = nz([np.sin(a), np.cos(a), 0.25])
    for q in (0, 1):
        F.lock(
            f,
            p,
            n * (0.7 + 0.4 * q) + V([0, -0.25, 0.35 - 1.1 * q]),
            0.052 * rng.uniform(0.8, 1.2),
            0.0165,
            HD if a * a < 4 else {'head': 0.6, 'neck': 0.4},
            V(fc) * rng.uniform(0.6, 1.15),
            0.5,
        )
shift(f)
ring = [
    [0, 1.560, 0.098],
    [0.095, 1.548, 0.088],
    [0.178, 1.540, 0.030],
    [0.188, 1.545, -0.050],
    [0.105, 1.560, -0.120],
    [0, 1.570, -0.138],
    [-0.105, 1.560, -0.120],
    [-0.180, 1.545, -0.050],
    [-0.165, 1.540, 0.030],
    [-0.090, 1.548, 0.088],
    [0, 1.560, 0.098],
]
f.add(
    curve(ring, [0.030, 0.038, 0.044, 0.050, 0.050, 0.050, 0.050, 0.046, 0.040, 0.034, 0.030]),
    {'chest': 0.8, 'neck': 0.2},
    fd,
    0.03,
    0.95,
)
for i in range(44):
    t = i / 44 * 10
    k = int(t)
    w = V(ring[k]) * (1 - t + k) + V(ring[k + 1]) * (t - k)
    out = nz(V([w[0], 0.05, w[2] + 0.01]))
    fr = 1 - 0.45 * (w[2] > 0.05)
    for q in (0, 1):
        F.lock(
            f,
            w + out * (0.022 + 0.012 * q) + V([0, 0.030 - 0.034 * q, 0]),
            out * (0.6 + 0.3 * q) + V([0, 0.25 - 0.65 * q, 0]),
            0.085 * fr * rng.uniform(0.8, 1.3),
            0.0195,
            {'chest': 0.85, 'neck': 0.15},
            V(fc) * rng.uniform(0.5, 1.15),
            1.0,
        )
for s, g in S:  # vueltas de piel en botas
    f.add(torus([g * 0.133, 0.440, -0.004], 0.064, 0.022), 'll' + s, fd, 0.01, 0.95)
    for i in range(15):
        a = i / 15 * 6.283
        n = V([np.sin(a), 0, np.cos(a)])
        F.lock(
            f,
            V([g * 0.133, 0.455, -0.004]) + n * 0.066,
            n * 0.7 + V([0, -0.45, 0]),
            0.075 * rng.uniform(0.8, 1.2),
            0.017,
            'll' + s,
            V(fc) * rng.uniform(0.5, 1.0),
            0.8,
        )
f.paint(furpaint)
# ---------------- PELO suelto dentro de la capucha
hr = Part('hair', 0.0075, 600)
hr.add(ell([0, 1.812, -0.010], [0.079, 0.087, 0.092]), HD, V(blond) * 0.6, 0.01, 0.75).cut(
    ell([0, 1.760, 0.080], [0.062, 0.066, 0.062]), 0.012
)
for s, g in S:
    for i in range(4):
        x = 0.012 + 0.018 * i
        hr.add(
            curve(
                [
                    [g * x * 0.4, 1.888 - 0.004 * i, 0.045],
                    [g * (x + 0.016), 1.872 - 0.010 * i, 0.080 - 0.010 * i],
                    [g * (0.056 + 0.005 * i), 1.822 - 0.012 * i, 0.074 - 0.014 * i],
                    [g * (0.066 + 0.004 * i), 1.750 - 0.01 * i, 0.050 - 0.012 * i],
                ],
                [0.008, 0.0105, 0.0100, 0.005],
            ),
            HD,
            V(blond) * rng.uniform(0.7, 1.2),
            0.004,
            0.7,
        )
for x, L in ((-0.068, 0.16), (-0.060, 0.12)):
    hr.add(
        curve(
            [[x, 1.755, 0.052], [x - 0.006, 1.755 - L * 0.5, 0.074], [x + 0.008, 1.755 - L, 0.088]],
            [0.0105, 0.0095, 0.004],
        ),
        {'head': 0.75, 'neck': 0.25},
        V(blond) * rng.uniform(0.8, 1.2),
        0.004,
        0.7,
    )
shift(hr)
hr.paint(hairpaint)
# ---------------- PLUMAS (laminas): cresta de la capucha, hombro, flechas del carcaj
pl = Leaves('plumas')
for s, g in S:
    for i in range(6):
        a = 0.35 + 0.27 * i
        p = V([g * (0.066 + 0.032 * np.sin(a)), 1.873 - 0.028 * i, -0.050 - 0.012 * i])
        pl.add(
            p,
            [g * (0.40 + 0.06 * i), 0.42 - 0.17 * i, -1],
            [g * 0.8, 0.55, 0.35],
            0.205 - 0.017 * i,
            0.0195,
            HD,
            V(rav if i % 2 else ravB) * rng.uniform(0.8, 1.3),
            0.25,
        )
for i in range(11):
    a = -1.15 + 2.3 * i / 10
    pl.add(
        V([0.215, 1.515, -0.012]) + V([0.045, 0.0, np.sin(a) * 0.070]),
        [0.85, -0.62, np.sin(a) * 0.55],
        [0.6, 0.8, 0],
        0.150 * rng.uniform(0.9, 1.15),
        0.0185,
        'uaL',
        V(rav if i % 3 else ravB) * rng.uniform(0.8, 1.4),
        0.35,
    )


def arrow(p, d, bn, L=0.26):
    d = nz(d)
    ax = nz(np.cross(d, [0.3, 0.2, 1]))
    ay = np.cross(d, ax)
    w = 0.0042
    for n_ in (ax, ay):
        pl.add(p - d * 0.10, d, n_, L + 0.10, w, bn, [0.30, 0.20, 0.11], 0, 1, 0.8, 0, 'tira')
    for k in range(3):
        a = k * 2.094 + 0.4
        n_ = ax * np.cos(a) + ay * np.sin(a)
        pl.add(
            p + d * (L - 0.085) + n_ * 0.010,
            d,
            np.cross(d, n_),
            0.080,
            0.0125,
            bn,
            V([0.55, 0.52, 0.46] if k else [0.10, 0.42, 0.40]),
            0,
            0.25,
            0.8,
            0,
            'tira',
        )


for i in range(8):
    a = i * 2.4
    r = 0.012 + 0.022 * (i / 8) ** 0.5
    arrow(
        qb - qd * 0.02 + V([np.cos(a) * r, 0, np.sin(a) * r]),
        qd + V([np.cos(a) * 0.09 - 0.05, 0, np.sin(a) * 0.09]),
        'hips',
        0.155 + 0.03 * rng.uniform(-1, 1),
    )
b.paint(occ([l, f]))
h.paint(occ([f, hr], 0.22))
l.paint(occ([f], 0.28))
mt.paint(occ([f], 0.25))
f.paint(occ([h], 0.15))
# ---------------- TELA: capa rasgada, faldones, trenza
ch = Chains()
TW = [-0.205, -0.105, 0, 0.105, 0.205]
cols = []
for i, x in enumerate(TW):
    L = [0.60, 0.74, 0.80, 0.76, 0.64][i]
    z0 = -0.168 + 0.35 * x * x * 2.2
    zz = [z0, z0 - 0.055, z0 - 0.080, z0 - 0.092, z0 - 0.098]
    pts = [
        V([x * (1 + 0.16 * t), 1.545 - L * t - 0.012 * (abs(x) > 0.15), zz[k]])
        for k, t in enumerate((0, 0.25, 0.5, 0.75, 1))
    ]
    cols.append((f'c{i}_', ch.add(f'c{i}_', 'chest', pts, 'cape')))
tr = np.random.default_rng(3)
rag = tr.uniform(0, 1, 40)


def capepaint(u, v, p):
    k = fbm(p * V([18, 5, 18]), 3, 31)[:, None]
    wv = np.sin(p[:, 0] * 520) * np.sin(p[:, 1] * 520)
    C = V([0.060, 0.088, 0.080]) * (1 + 0.8 * k) * (1 + 0.18 * wv[:, None])
    d = np.clip((v - 0.55) * 2.0, 0, 1)[:, None] + 0.35 * k
    C = C * (1 - 0.55 * np.clip(d, 0, 1)) + V([0.050, 0.036, 0.026]) * 0.55 * np.clip(d, 0, 1)
    m = (np.abs(v - 0.66 - 0.030 * np.abs(((u * 9) % 1) - 0.5) * 2) < 0.013) | (
        np.abs(v - 0.735) < 0.010
    )
    C[m] = C[m] * 0.2 + V(paintc) * 0.55
    return C


cape = Sheet(
    'capa',
    cols,
    capepaint,
    4,
    3,
    0.009,
    lambda u: 0.04 + 0.17 * rag[int(round(u * 16))] * (1 - 0.4 * np.sin(u * 3.1)),
    flip=1,
    wavy=5,
)
sk = Part('faldon', 0.0115, 1500)
KS = [
    (0, 0.062, 0.30, 0),
    (0.62, 0.052, 0.36, 1),
    (-0.62, 0.052, 0.34, 1),
    (1.3, 0.058, 0.38, 0),
    (-1.3, 0.056, 0.34, 1),
    (2.2, 0.062, 0.40, 1),
    (-2.2, 0.062, 0.36, 0),
    (3.1416, 0.062, 0.42, 0),
]
for i, (a, w, L, fu) in enumerate(KS):
    n = V([np.sin(a), 0, np.cos(a)])
    tn = V([np.cos(a), 0, -np.sin(a)])
    top = V([np.sin(a) * 0.168, 1.015, np.cos(a) * 0.125])
    pts = [top + n * (0.008 + 0.050 * t**0.8) + V([0, -L * t, 0]) for t in (0, 0.5, 1)]
    ch.add(f'k{i}_', 'hips', pts, 'skirt')
    for j in range(2):
        m = (pts[j] + pts[j + 1]) / 2
        ln = np.linalg.norm(pts[j + 1] - pts[j])
        up = nz(pts[j] - pts[j + 1])
        sk.add(
            obox(
                m,
                np.stack([tn, up, nz(np.cross(tn, up))], 1),
                [w * (1 - 0.10 * j), ln * 0.55, 0.0105],
            ),
            f'k{i}_{j}',
            V(lea if fu else tun) * rng.uniform(0.9, 1.4),
            0.02,
            0.8,
        )
        if fu:
            sk.add(
                cone(
                    m + tn * -w * 0.8 - V([0, ln * 0.3, 0]) + n * 0.010,
                    m + tn * w * 0.8 - V([0, ln * 0.3, 0]) + n * 0.010,
                    0.0065,
                    0.0065,
                ),
                f'k{i}_{j}',
                leaL,
                0.003,
                0.7,
            )
    for q in range(6):
        F.lock(
            sk,
            pts[2] + tn * w * ((q % 6) / 2.5 - 1) * 0.85 + V([0, 0.035, 0]) + n * 0.004,
            n * 0.22 + V([0, -1, 0]),
            0.085 * rng.uniform(0.7, 1.2),
            0.0165,
            f'k{i}_1',
            V(fc) * rng.uniform(0.4, 0.9),
            0.3,
        )
sk.paint(leapaint())
bp_ = ch.add(
    'b',
    'head',
    [
        V([0.066, 1.710, 0.062]),
        V([0.108, 1.632, 0.108]),
        V([0.112, 1.545, 0.142]),
        V([0.104, 1.43, 0.152]),
        V([0.098, 1.315, 0.146]),
        V([0.094, 1.20, 0.136]),
    ],
    'braid',
)
br = Part('trenza', 0.0068, 900)
for j in range(30):
    t = j / 29 * 4.999
    i = min(int(t), 4)
    q = bp_[i] + (bp_[i + 1] - bp_[i]) * (t - i)
    r = 0.0235 - 0.0085 * j / 29
    br.add(
        ell(q + V([(-1) ** j * 0.0085, 0, 0]), [r, 0.0170, r * 0.85], (0, 0, (-1) ** j * 0.7)),
        f'b{i}',
        V(blond) * rng.uniform(0.8, 1.25),
        0.004,
        0.7,
    )
e = bp_[5]
br.add(
    curve([e, e + V([0, -0.035, 0]), e + V([0.004, -0.085, 0])], [0.013, 0.016, 0.003]),
    'b4',
    blond,
    0.004,
    0.7,
)
for i, t in ((1, 0.3), (3, 0.4), (4, 0.85)):
    br.add(
        torus(bp_[i] + (bp_[i + 1] - bp_[i]) * t, 0.0215 - 0.0025 * i * 0.8, 0.0062, (0.1, 0, 0)),
        f'b{i}',
        [0.42, 0.25, 0.10],
        0.002,
        0.35,
        0.7,
    )
br.paint(hairpaint)
pc = Leaves('plumas_capa')
for r in range(2):  # dos hileras de plumas sobre la capa
    for i in range(13 - r):
        x = (i - (12 - r) / 2) * 0.0345
        c = min(4, max(0, int(round((x + 0.205) / 0.1025))))
        t = 0.02 + 0.16 * r
        j = 0 if t < 0.25 else 1
        a_, b_ = cols[c][1][j], cols[c][1][j + 1]
        p = a_ + (b_ - a_) * ((t - 0.25 * j) * 4)
        p = V([x * 1.03, p[1], p[2] - 0.012 - 0.004 * (i % 2)])
        pc.add(
            p,
            [x * 0.9 + rng.normal(0, 0.05), -1, -0.22],
            [0, 0.2, -1],
            0.165 * rng.uniform(0.85, 1.2),
            0.0225,
            {f'c{c}_{j}': 1},
            V(rav if (i + r) % 3 else ravB) * rng.uniform(0.8, 1.5),
            -0.12,
        )
for i, (x, L) in enumerate(((-0.012, 0.14), (0.010, 0.12))):
    pc.add(
        bp_[5] + V([x, -0.02, 0.004]),
        [x * 8, -1, 0.1],
        [0, 0, 1],
        L,
        0.014,
        'b4',
        V(ravB if i else [0.55, 0.52, 0.46]),
        0,
    )
import sculpt

sculpt.SKINS = [skin]
if __name__ == '__main__':
    write(
        'src/data/cazador-data.js',
        [Merge('body', b, h), l, mt, f, hr, pl],
        Merge('cloth', cape, sk, br, pc),
        ch,
    )
    import hands

    hands.write(
        'src/data/cazador-data.js',
        J,
        dict(
            skin=skin,
            k=0.97,
            thin=0.94,
            rho=0.012,
            alpha=0.0,
            fore=0.07,
            dirt=0.2,
            vein=0.5,
            glove=dict(i=2, m=2, r=2, p=1, t=1),
            gcol=leaD,
        ),
        dict(skin=skin, k=0.97, thin=0.94, rho=0.0165, alpha=0.16, fore=0.07, dirt=0.2, vein=0.5),
    )
