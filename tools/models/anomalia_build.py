"""ANOMALIA: coloso de estatua rota. Cada pieza es rigida y se esculpe en el marco local de su hueso (origen = articulacion). -> src/data/anomalia-data.js   python3 tools/models/anomalia_build.py [piezas]"""

import sys, os, json

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from foes_build import *
from bosses_build import hexa, veins

ROOTD = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
rng = np.random.default_rng(11)
bas = [0.105, 0.108, 0.125]
dark = [0.030, 0.031, 0.040]
bone = [0.46, 0.42, 0.35]
boneD = [0.27, 0.245, 0.205]
gold = [0.30, 0.195, 0.085]
iron = [0.10, 0.10, 0.115]
lit = [1.0, 0.92, 1.0]


def chis(a=0.018, f=5.0, s=3, q=4):
    return lambda p: (
        np.round(fbm(p * f, 2, s) * q) / q * a + fbm(p * 19, 2, s + 5) * a * 0.32
    )  # tallado a golpes de cincel


def seams(seed, w, f=3.2, mask=None, em=1.0):
    return veins(seed, w, lit, f, mask, em)


def edgewear(s, col, am=0.8, h=0.016):
    return worn(s, col, am, h)


def ringsig(c, ax, r, w, col=lit, em=0.9, front=None):
    """circulo grabado que brilla sobre la superficie"""
    c, ax = V(c), nz(ax)

    def fn(p, n, C, X):
        q = p - c
        h = q @ ax
        d = np.linalg.norm(q - h[:, None] * ax, axis=1)
        m = np.clip(1 - np.abs(d - r) / w, 0, 1) * (np.abs(h) < 0.16) * ((n @ ax) > 0.15)
        X = X.copy()
        X[:, 2] = np.maximum(X[:, 2], m * em)
        return C * (1 - m[:, None]) + V(col) * m[:, None], X

    return fn


def rays(c, ax, r0, r1, n, w, em=0.9, ph=0.0):
    c, ax = V(c), nz(ax)
    u = nz(np.cross(ax, V([0.02, 1, 0.03])))
    v = np.cross(ax, u)

    def fn(p, nn, C, X):
        q = p - c
        x, y = q @ u, q @ v
        R = np.hypot(x, y)
        a = np.arctan2(y, x) + ph
        k = np.round(a / (2 * np.pi / n)) * (2 * np.pi / n)
        d = np.abs(np.sin(a - k)) * R
        m = (
            np.clip(1 - d / w, 0, 1)
            * (R > r0)
            * (R < r1)
            * (np.abs(q @ ax) < 0.2)
            * ((nn @ ax) > 0.1)
        )
        X = X.copy()
        X[:, 2] = np.maximum(X[:, 2], m * em)
        return C * (1 - m[:, None]) + V(lit) * m[:, None], X

    return fn


def chain(P, pts, n, r=0.03, t=0.010, col=iron):
    pts = [V(p) for p in pts]
    L = [0]
    [L.append(L[-1] + np.linalg.norm(pts[i + 1] - pts[i])) for i in range(len(pts) - 1)]

    def at(s):
        i = min(len(pts) - 2, max(0, int(np.searchsorted(L, s) - 1)))
        u = (s - L[i]) / (L[i + 1] - L[i])
        return pts[i] + (pts[i + 1] - pts[i]) * u, nz(pts[i + 1] - pts[i])

    for i in range(n):
        c, d = at(L[-1] * (i + 0.5) / n)
        h = L[-1] / n * 0.78
        s = (
            nz(np.cross(d, V([0.2, 0.3, 1])))
            if i % 2
            else nz(np.cross(d, np.cross(d, V([0.2, 0.3, 1]))))
        )
        a, b = c - d * h * 0.5, c + d * h * 0.5
        P.add(
            curve([a + s * r * 0.55, a + s * r, b + s * r, b + s * r * 0.55], [t] * 4),
            'b',
            col,
            0.003,
            0.45,
            0.7,
        ).add(
            curve([a - s * r * 0.55, a - s * r, b - s * r, b - s * r * 0.55], [t] * 4),
            'b',
            col,
            0.003,
            0.45,
            0.7,
        ).add(cone(a + s * r * 0.6, a - s * r * 0.6, t, t), 'b', col, 0.003, 0.45, 0.7).add(
            cone(b + s * r * 0.6, b - s * r * 0.6, t, t), 'b', col, 0.003, 0.45, 0.7
        )


# ------------------------------------------------------------------ TORSO  (hombros en x=±.60)
def torso():
    b = FP('torso', 0.0105, 26000)
    b.add(ell([0, 0.03, -0.06], [0.40, 0.34, 0.22]), 'b', dark, 0.05).add(
        ell([0, 0.27, -0.08], [0.50, 0.15, 0.18]), 'b', dark, 0.06
    ).add(cone([0, -0.20, -0.09], [0, -0.62, -0.05], 0.20, 0.12), 'b', dark, 0.05)
    for x in (-1, 1):
        # trapecios y claviculas en losas
        for i, (cx, cy, cz, hx, hy, hz, rz) in enumerate(
            [
                (0.17, 0.40, -0.04, 0.15, 0.050, 0.13, -0.30),
                (0.33, 0.345, -0.03, 0.15, 0.055, 0.15, -0.20),
                (0.49, 0.30, -0.03, 0.12, 0.07, 0.16, -0.12),
            ]
        ):
            b.add(
                box([x * cx, cy, cz], [hx, hy, hz], (0, 0, x * rz), 0.018),
                'b',
                V(bas) * rng.uniform(0.85, 1.2),
                0.008,
                0.85,
            )
        # pectorales: dos placas grandes cortadas a bisel
        b.add(
            poly(
                [x * 0.215, 0.165, 0.150],
                [1, 0, -0.30 * x],
                [0, 1, 0.10],
                [
                    [-0.155, 0.12],
                    [0.17, 0.13],
                    [0.20, 0.0],
                    [0.12, -0.115],
                    [-0.10, -0.10],
                    [-0.165, 0.0],
                ],
                0.060,
                0.04,
            ),
            'b',
            V(bas) * 1.12,
            0.008,
            0.82,
        )
        b.add(
            poly(
                [x * 0.42, 0.10, 0.075],
                [0.7, 0, -0.75 * x],
                [0.05, 1, 0.05],
                [[-0.11, 0.14], [0.11, 0.12], [0.12, -0.10], [0, -0.17], [-0.11, -0.11]],
                0.050,
                0.04,
            ),
            'b',
            bas,
            0.008,
            0.85,
        )
        # costillas de piedra que abrazan el hueco
        for i in range(5):
            y = 0.03 - i * 0.088
            k = 1 - 0.10 * i
            b.add(
                curve(
                    [
                        [x * 0.105 * k, y - 0.030, 0.215 * k + 0.01],
                        [x * 0.235 * k, y + 0.012, 0.200 * k],
                        [x * 0.355 * k, y + 0.055, 0.075],
                        [x * 0.345 * k, y + 0.075, -0.10],
                        [x * 0.17 * k, y + 0.05, -0.235],
                    ],
                    [0.022, 0.034, 0.036, 0.031, 0.026],
                    (1, 1.25, 1),
                ),
                'b',
                V(bone) * (0.80 - 0.06 * i),
                0.010,
                0.62,
            )
        # contrafuertes de la espalda
        for i in range(4):
            b.add(
                hexa(
                    [x * (0.14 + 0.12 * i), 0.30 - 0.05 * i, -0.20],
                    [x * 0.25, 0.80, -0.62],
                    0.070,
                    0.30 - 0.05 * i,
                    rng.uniform(0, 1),
                    0.3,
                ),
                'b',
                V(bas) * rng.uniform(0.8, 1.15),
                0.006,
                0.9,
            )
    # hueco del nucleo y anillo
    b.cut(ell([0, -0.045, 0.16], [0.150, 0.165, 0.20]), 0.02, (0.004, 0.003, 0.008)).add(
        torus([0, -0.045, 0.205], 0.165, 0.026, (1.57, 0, 0), (1, 1, 1.08)),
        'b',
        gold,
        0.006,
        0.38,
        0.75,
    )
    for k in range(12):
        a = k * np.pi / 6
        b.add(
            box(
                [np.cos(a) * 0.165, -0.045 + np.sin(a) * 0.178, 0.222],
                [0.020, 0.012, 0.022],
                (0, 0, a),
                0.005,
            ),
            'b',
            gold,
            0.004,
            0.35,
            0.8,
        )
    # columna y vientre: vertebras que se deshacen
    for i in range(6):
        r = 0.150 - 0.014 * i
        b.add(
            box(
                [0.012 * np.sin(i * 2.1), -0.40 - 0.105 * i, -0.03 + 0.008 * i],
                [r, 0.040, r * 0.8],
                (0.05 * np.cos(i * 1.7), 0.35 * np.sin(i * 1.9), 0.10 * np.sin(i * 2.7)),
                0.014,
            ),
            'b',
            V(bas) * (1.05 - 0.07 * i),
            0.006,
            0.88,
        )
    # cuello: haz de pilares
    for k in range(7):
        a = k * np.pi * 2 / 7
        b.add(
            hexa(
                [np.cos(a) * 0.085, 0.36, -0.03 + np.sin(a) * 0.075],
                [np.cos(a) * -0.10, 1, 0.10],
                0.040,
                0.24,
                k * 0.4,
            ),
            'b',
            V(bas) * rng.uniform(0.8, 1.1),
            0.006,
            0.88,
        )
    chain(
        b,
        [[0.50, 0.36, 0.16], [0.30, 0.22, 0.265], [0.06, -0.24, 0.30], [-0.20, -0.44, 0.22]],
        15,
        0.036,
        0.0115,
    )
    chain(
        b,
        [[-0.52, 0.35, 0.15], [-0.36, 0.10, 0.24], [-0.30, -0.20, 0.22], [-0.10, -0.52, 0.12]],
        13,
        0.034,
        0.011,
    )
    b.displace(chis(0.016, 5.2, 3)).paint(mottled(3, 0.38, 12)).paint(
        edgewear(b, (0.40, 0.41, 0.46), 0.75, 0.016)
    )
    return b


# ------------------------------------------------------------------ MASCARA (rey de piedra, medio rostro arrancado)
def rostro(b):
    # frente alta, ojos hundidos, nariz recta, pomulos planos
    b.add(ell([0, 0.02, -0.03], [0.150, 0.205, 0.165]), 'b', bone, 0.03, 0.6).add(
        box([0, 0.105, 0.085], [0.105, 0.060, 0.050], (-0.22, 0, 0), 0.03), 'b', bone, 0.03, 0.6
    )
    b.add(
        poly(
            [0, -0.005, 0.150],
            [1, 0, 0],
            [0, 1, 0.10],
            [
                [-0.022, 0.085],
                [0.022, 0.085],
                [0.034, -0.055],
                [0.022, -0.072],
                [-0.022, -0.072],
                [-0.034, -0.055],
            ],
            0.038,
            0.02,
        ),
        'b',
        bone,
        0.014,
        0.55,
    )
    for x in (-1, 1):
        b.add(
            box(
                [x * 0.072, 0.066, 0.140], [0.062, 0.017, 0.032], (0.18, x * 0.32, x * -0.16), 0.012
            ),
            'b',
            V(bone) * 1.05,
            0.010,
            0.55,
        )  # ceja
        b.add(
            ell([x * 0.088, -0.040, 0.098], [0.046, 0.040, 0.046], (0, x * 0.3, x * 0.4)),
            'b',
            bone,
            0.022,
            0.58,
        ).add(
            poly(
                [x * 0.112, -0.07, 0.075],
                [0.55 * x, 0, -0.83],
                [0, 1, 0],
                [[-0.07, 0.05], [0.06, 0.09], [0.05, -0.08], [-0.045, -0.10]],
                0.030,
                0.02,
            ),
            'b',
            V(bone) * 0.92,
            0.018,
            0.6,
        )
        b.cut(
            ell([x * 0.066, 0.022, 0.158], [0.036, 0.020, 0.050], (0, x * 0.2, x * -0.10)),
            0.007,
            (0.01, 0.008, 0.012),
        )
        b.add(
            box([x * 0.145, 0.045, -0.02], [0.020, 0.075, 0.050], (0, 0, x * 0.06), 0.012),
            'b',
            boneD,
            0.010,
            0.6,
        )  # orejera
        b.add(
            curve(
                [
                    [x * 0.035, -0.085, 0.150],
                    [x * 0.085, -0.100, 0.128],
                    [x * 0.122, -0.150, 0.090],
                ],
                [0.017, 0.016, 0.007],
                (1, 1, 1.2),
            ),
            'b',
            V(bone) * 0.95,
            0.008,
            0.6,
        )  # bigote
    b.cut(
        box([0, -0.150, 0.12], [0.050, 0.022, 0.09], (0, 0, 0), 0.01), 0.006, (0.01, 0.008, 0.012)
    )


def mask():
    b = FP('mask', 0.0050, 26000)
    rostro(b)
    # corona: pilares que nacen de la frente
    for k in range(11):
        a = (k - 5) / 5 * 1.75
        h = 0.17 + 0.13 * np.cos(a) + 0.05 * ((k * 7) % 3)
        c = [np.sin(a) * 0.140, 0.135, np.cos(a) * 0.118 - 0.03]
        b.add(
            hexa(c, [np.sin(a) * 0.30, 1, np.cos(a) * 0.20 - 0.06], 0.029, h, k * 0.7, 0.35),
            'b',
            V(bas) * rng.uniform(0.85, 1.2),
            0.004,
            0.88,
        )
    b.add(
        torus([0, 0.140, -0.025], 0.150, 0.018, (0.10, 0, 0), (1.03, 1.3, 0.92)),
        'b',
        gold,
        0.005,
        0.36,
        0.78,
    )
    for k in range(7):
        a = (k - 3) * 0.42
        b.add(
            ell([np.sin(a) * 0.168, 0.140, np.cos(a) * 0.150 - 0.025], [0.012, 0.017, 0.012]),
            'b',
            lit,
            0.002,
            0.2,
            0,
            0.0 if k == 5 else 0.9,
        )
    # media cara arrancada (izquierda): plano irregular y craneo de basalto detras
    b.cut(
        box([0.150, 0.055, 0.115], [0.098, 0.150, 0.120], (0.10, -0.30, 0.42), 0.012),
        0.006,
        (0.05, 0.045, 0.05),
    )
    b.add(ell([0.060, 0.020, -0.005], [0.088, 0.150, 0.120]), 'b', dark, 0.006, 0.9)
    for k in range(5):
        b.add(
            hexa(
                [0.095 + 0.012 * k, 0.10 - 0.055 * k, 0.045],
                [0.55, 0.10, 0.80],
                0.021,
                0.050 + 0.02 * (k % 2),
                k * 0.5,
            ),
            'b',
            V(bas) * 1.1,
            0.004,
            0.85,
        )
    b.add(ell([-0.066, 0.019, 0.118], [0.017, 0.010, 0.014]), 'b', lit, 0.002, 0.2, 0, 1.0).add(
        ell([0.085, 0.030, 0.075], [0.036, 0.030, 0.034]), 'b', lit, 0.003, 0.2, 0, 1.0
    )
    for k in range(6):
        a = k * np.pi / 3
        b.add(
            hexa(
                [0.085 + np.cos(a) * 0.050, 0.030 + np.sin(a) * 0.046, 0.085],
                [np.cos(a) * 0.35, np.sin(a) * 0.35, 1],
                0.013,
                0.045 + 0.012 * (k % 2),
                k * 0.4,
            ),
            'b',
            V(bas) * 1.15,
            0.003,
            0.85,
        )
    b.displace(lambda p: chis(0.0055, 9, 7)(p)).paint(mottled(5, 0.22, 16)).paint(
        edgewear(b, (0.74, 0.70, 0.62), 0.5, 0.008)
    )
    b.paint(
        ink(
            [
                [-0.060, 0.004, 0.16],
                [-0.063, -0.04, 0.15],
                [-0.058, -0.09, 0.14],
                [-0.066, -0.13, 0.12],
            ],
            0.0055,
            lit,
            0.95,
        )
    ).paint(ink([[-0.082, 0.0, 0.15], [-0.090, -0.05, 0.13]], 0.004, lit, 0.8))
    return b


def jaw():
    b = FP('jaw', 0.0055, 9000)
    b.add(ell([0, -0.165, 0.050], [0.092, 0.050, 0.080]), 'b', bone, 0.02, 0.6).add(
        box([0, -0.172, 0.120], [0.040, 0.018, 0.022], (0.1, 0, 0), 0.008), 'b', bone, 0.01, 0.55
    )
    for k in range(9):  # barba en laminas verticales, escalonada
        a = (k - 4) / 4
        L_ = 0.30 * (1 - 0.42 * abs(a)) + 0.03 * (k % 2)
        x = a * 0.098
        b.add(
            poly(
                [x, -0.185 - L_ * 0.5, 0.105 - 0.055 * a * a],
                [1, 0, -0.55 * a],
                [0, 1, -0.10],
                [
                    [-0.014, L_ * 0.5],
                    [0.014, L_ * 0.5],
                    [0.013, -L_ * 0.42],
                    [0, -L_ * 0.5],
                    [-0.013, -L_ * 0.42],
                ],
                0.032,
                0.02,
            ),
            'b',
            V(bone) * (0.95 - 0.12 * (k % 2)),
            0.004,
            0.6,
        )
    b.add(
        torus([0, -0.300, 0.092], 0.034, 0.011, (0, 0, 0), (1.5, 1.5, 1)),
        'b',
        gold,
        0.004,
        0.36,
        0.78,
    )
    b.displace(lambda p: chis(0.005, 9, 9)(p)).paint(mottled(8, 0.22, 16)).paint(
        edgewear(b, (0.74, 0.70, 0.62), 0.5, 0.008)
    )
    return b


# ------------------------------------------------------------------ BRAZO: eje +Z desde la articulacion, dorso +Y
def hombro(v):
    b = FP('hombro%d' % v, 0.0095, 8500)
    b.add(ell([0, 0, 0], [0.150, 0.140, 0.150]), 'b', dark, 0.03)
    if v == 0:  # derecho: torre de losas con almenas
        for i in range(5):
            t = i / 4
            b.add(
                box(
                    [-0.03 - 0.055 * i, 0.095 + 0.062 * i - 0.035 * i * i * 0.35, 0.0],
                    [0.150 - 0.013 * i, 0.030, 0.185 - 0.020 * i],
                    (0.03 * (i % 2), 0.06 * ((i * 3) % 4 - 1.5), 0.34 + 0.05 * i),
                    0.013,
                ),
                'b',
                V(bas) * rng.uniform(0.85, 1.2),
                0.006,
                0.86,
            )
        for k in range(7):
            a = (k - 3) * 0.36
            b.add(
                hexa(
                    [-0.14 + 0.02 * abs(k - 3), 0.10, np.sin(a) * 0.165],
                    [-0.60, 0.78, np.sin(a) * 0.45],
                    0.036,
                    0.20 - 0.022 * abs(k - 3),
                    k * 0.6,
                    0.35,
                ),
                'b',
                V(bas) * rng.uniform(0.8, 1.2),
                0.005,
                0.9,
            )
        b.add(
            band([-0.02, -0.02, 0], 0.158, 0.035, 0.022, (0, 0, 0.45)), 'b', gold, 0.005, 0.38, 0.75
        )
    else:  # izquierdo: monolito partido con cuernos
        b.add(
            poly(
                [0.03, 0.10, 0],
                [0, 0, 1],
                [0.35, 1, 0],
                [
                    [-0.20, -0.02],
                    [-0.16, 0.13],
                    [-0.05, 0.20],
                    [0.02, 0.10],
                    [0.10, 0.24],
                    [0.19, 0.08],
                    [0.17, -0.06],
                    [0, -0.10],
                ],
                0.17,
                0.05,
            ),
            'b',
            V(bas) * 1.05,
            0.01,
            0.86,
        )
        for z, h in ((-0.13, 0.30), (0.02, 0.40), (0.14, 0.26)):
            b.add(
                curve(
                    [
                        [0.07, 0.16, z],
                        [0.17, 0.26, z * 1.2],
                        [0.22, 0.26 + h * 0.5, z * 1.4],
                        [0.16, 0.24 + h, z * 1.35],
                    ],
                    [0.048, 0.040, 0.026, 0.004],
                ),
                'b',
                V(bone) * 0.9,
                0.012,
                0.6,
            )
        b.add(
            band([0.02, -0.02, 0], 0.156, 0.030, 0.020, (0, 0, -0.45)), 'b', gold, 0.005, 0.38, 0.75
        )
    b.displace(chis(0.012, 6.5, 4)).paint(mottled(4, 0.36, 14)).paint(
        edgewear(b, (0.42, 0.43, 0.48), 0.75, 0.012)
    )
    return b


def brazo(v):
    # tramo superior: 0..1 en z (se estira la separacion, no la piedra)
    b = FP('brazo%d' % v, 0.0092, 6500)
    b.add(cone([0, 0, 0.06], [0, 0, 0.46], 0.092, 0.080), 'b', dark, 0.02)
    for k in range(6):
        a = k * np.pi / 3 + 0.3
        b.add(
            poly(
                [np.cos(a) * 0.092, np.sin(a) * 0.092, 0.26],
                [-np.sin(a), np.cos(a), 0],
                [0, 0, 1],
                [[-0.050, -0.17], [0.050, -0.19], [0.052, 0.13], [0.030, 0.20], [-0.040, 0.18]],
                0.040,
                0.03,
            ),
            'b',
            V(bas) * rng.uniform(0.82, 1.2),
            0.005,
            0.86,
        )
    b.add(band([0, 0, 0.13], 0.112, 0.028, 0.018, (1.57, 0, 0)), 'b', gold, 0.004, 0.38, 0.75)
    b.add(ell([0, 0, 0.035], [0.070, 0.070, 0.045]), 'b', lit, 0.004, 0.4, 0, 0.9).add(
        ell([0, 0, 0.487], [0.064, 0.064, 0.045]), 'b', lit, 0.004, 0.4, 0, 0.9
    )
    b.displace(chis(0.011, 6.5, 5)).paint(mottled(9, 0.36, 14)).paint(
        edgewear(b, (0.42, 0.43, 0.48), 0.75, 0.012)
    )
    return b


def ante(v):
    b = FP('ante%d' % v, 0.0092, 11000)
    b.add(cone([0, 0, 0.05], [0, 0, 0.58], 0.085, 0.105), 'b', dark, 0.02)
    if v == 0:  # guantelete de placas superpuestas
        for i in range(4):
            z = 0.12 + 0.125 * i
            r = 0.118 + 0.013 * i
            for k in range(5):
                a = np.pi / 2 + (k - 2) * 0.62
                b.add(
                    poly(
                        [np.cos(a) * r, np.sin(a) * r, z],
                        [-np.sin(a), np.cos(a), 0],
                        [0, 0.20 * np.sin(a), 1],
                        [
                            [-0.047, -0.085],
                            [0.047, -0.085],
                            [0.052, 0.05],
                            [0, 0.088],
                            [-0.052, 0.05],
                        ],
                        0.034,
                        0.03,
                    ),
                    'b',
                    V(bas) * rng.uniform(0.85, 1.22),
                    0.005,
                    0.84,
                )
        for k in range(4):
            b.add(
                hexa(
                    [0, 0.13 + 0.012 * k, 0.16 + 0.115 * k],
                    [0, 0.72, -0.70],
                    0.034,
                    0.15 + 0.02 * k,
                    k * 0.4,
                    0.3,
                ),
                'b',
                V(bone) * 0.85,
                0.005,
                0.62,
            )
        for k in range(3):
            a = -np.pi / 2 + (k - 1) * 0.75
            b.add(
                cone(
                    [np.cos(a) * 0.10, np.sin(a) * 0.10, 0.10],
                    [np.cos(a) * 0.12, np.sin(a) * 0.12, 0.54],
                    0.030,
                    0.038,
                ),
                'b',
                V(bas) * 0.9,
                0.01,
                0.88,
            )
    else:  # brazo encadenado con lapidas
        for k in range(7):
            a = k * np.pi * 2 / 7
            b.add(
                poly(
                    [np.cos(a) * 0.115, np.sin(a) * 0.115, 0.30 + 0.03 * ((k * 3) % 4)],
                    [-np.sin(a), np.cos(a), 0],
                    [0, 0, 1],
                    [[-0.045, -0.20], [0.045, -0.22], [0.047, 0.18], [0.02, 0.24], [-0.043, 0.20]],
                    0.036,
                    0.03,
                ),
                'b',
                V(bas) * rng.uniform(0.82, 1.2),
                0.005,
                0.86,
            )
        for i in range(3):  # vueltas de cadena
            pts = [
                [np.cos(t) * 0.158, np.sin(t) * 0.158, 0.14 + 0.15 * i + 0.012 * t]
                for t in np.linspace(0, 2 * np.pi, 13)
            ]
            chain(b, pts, 15, 0.028, 0.0095)
    b.add(band([0, 0, 0.575], 0.128, 0.045, 0.024, (1.57, 0, 0)), 'b', gold, 0.004, 0.38, 0.75).add(
        ell([0, 0, 0.03], [0.066, 0.066, 0.045]), 'b', lit, 0.004, 0.4, 0, 0.9
    ).add(ell([0, 0, 0.615], [0.070, 0.070, 0.040]), 'b', lit, 0.004, 0.4, 0, 0.9)
    b.displace(chis(0.011, 6.5, 6)).paint(mottled(10, 0.36, 14)).paint(
        edgewear(b, (0.42, 0.43, 0.48), 0.75, 0.012)
    )
    return b


# ------------------------------------------------------------------ MANO derecha: muñeca en el origen, dedos a +Z, palma a -Y, pulgar hacia +X
FX = [-0.135, -0.047, 0.042, 0.128]
FZ = [0.355, 0.385, 0.380, 0.345]


def palma():
    b = FP('palma', 0.0072, 9000)
    b.add(box([0, -0.008, 0.19], [0.150, 0.058, 0.165], (0, 0, 0), 0.05), 'b', dark, 0.02).add(
        cone([0, 0, -0.01], [0, 0, 0.10], 0.082, 0.105, (1.15, 0.8, 1)), 'b', dark, 0.03
    ).add(ell([0.125, -0.025, 0.12], [0.060, 0.058, 0.105], (0, 0.35, 0)), 'b', dark, 0.03).add(
        ell([-0.115, -0.03, 0.13], [0.050, 0.050, 0.11]), 'b', dark, 0.03
    )
    for i, x in enumerate(FX):
        b.add(
            poly(
                [x * 0.94, 0.060, 0.205],
                [1, 0, 0],
                [0, -0.05, 1],
                [[-0.036, -0.145], [0.036, -0.145], [0.041, 0.10], [0, 0.150], [-0.041, 0.10]],
                0.046,
                0.035,
            ),
            'b',
            V(bas) * rng.uniform(0.9, 1.22),
            0.005,
            0.84,
        ).add(
            hexa([x, 0.060, FZ[i] - 0.045], [0, 0.80, 0.45], 0.036, 0.052, i * 0.5, 0.2),
            'b',
            V(bone) * 0.9,
            0.005,
            0.6,
        ).add(ell([x, -0.004, FZ[i] - 0.004], [0.034, 0.034, 0.028]), 'b', lit, 0.003, 0.4, 0, 0.85)
    b.add(
        poly(
            [0, 0.066, 0.055],
            [1, 0, 0],
            [0, -0.1, 1],
            [[-0.10, -0.06], [0.10, -0.06], [0.115, 0.03], [0, 0.075], [-0.115, 0.03]],
            0.045,
            0.04,
        ),
        'b',
        gold,
        0.006,
        0.38,
        0.72,
    ).add(ell([0, 0, -0.035], [0.066, 0.055, 0.040]), 'b', lit, 0.004, 0.4, 0, 0.9)
    for x, z, r in (
        (-0.075, 0.25, 0.052),
        (0.03, 0.26, 0.052),
        (0.09, 0.10, 0.055),
        (-0.07, 0.10, 0.055),
    ):
        b.add(
            box([x, -0.060, z], [r, 0.020, r * 1.05], (0, 0.3 * x * 8, 0), 0.016),
            'b',
            V(bas) * 0.85,
            0.006,
            0.9,
        )
    b.displace(chis(0.008, 8, 8)).paint(mottled(12, 0.34, 16)).paint(
        edgewear(b, (0.44, 0.45, 0.50), 0.75, 0.010)
    )
    return b


def falange(i):
    L_ = [0.170, 0.135, 0.150][i]
    r = [0.043, 0.039, 0.034][i]
    b = FP('fal%d' % i, 0.0062, [1300, 1100, 1240][i])
    b.add(
        cone(
            [0, 0, 0.028],
            [0, 0, L_ - 0.03 if i < 2 else L_ * 0.62],
            r * 0.85,
            r * 0.80,
            (1, 0.92, 1),
        ),
        'b',
        dark,
        0.01,
    )
    b.add(
        poly(
            [0, r * 0.72, L_ * 0.47],
            [1, 0, 0],
            [0, -0.03, 1],
            [
                [-r * 0.92, -L_ * 0.36],
                [r * 0.92, -L_ * 0.36],
                [r * 0.98, L_ * 0.22],
                [0, L_ * 0.42],
                [-r * 0.98, L_ * 0.22],
            ],
            r * 0.85,
            0.03,
        ),
        'b',
        V(bas) * 1.12,
        0.004,
        0.82,
    ).add(
        box([0, -r * 0.62, L_ * 0.46], [r * 0.80, r * 0.32, L_ * 0.30], (0, 0, 0), 0.010),
        'b',
        V(bas) * 0.85,
        0.005,
        0.9,
    ).add(ell([0, 0, 0.008], [r * 0.72, r * 0.70, 0.026]), 'b', lit, 0.003, 0.4, 0, 0.85)
    if i < 2:
        b.add(ell([0, 0, L_ - 0.008], [r * 0.70, r * 0.68, 0.024]), 'b', lit, 0.003, 0.4, 0, 0.85)
    else:
        b.add(
            curve(
                [[0, r * 0.35, L_ * 0.50], [0, r * 0.45, L_ * 0.85], [0, -0.004, L_ * 1.22]],
                [r * 0.72, r * 0.55, 0.004],
            ),
            'b',
            V(bone) * 0.92,
            0.006,
            0.5,
        )
    b.displace(chis(0.0055, 11, 9 + i)).paint(mottled(13, 0.32, 18)).paint(
        edgewear(b, (0.44, 0.45, 0.50), 0.75, 0.009)
    )
    return b


# ------------------------------------------------------------------ esquirlas: corona flotante y restos
def esquirla(v):
    b = FP('esq%d' % v, 0.0085, [1900, 1500, 900][v])
    if v == 0:
        b.add(
            poly(
                [0, 0, 0],
                [1, 0, 0],
                [0, 1, 0],
                [
                    [-0.055, -0.26],
                    [0.045, -0.24],
                    [0.070, 0.02],
                    [0.030, 0.30],
                    [-0.030, 0.24],
                    [-0.065, 0.0],
                ],
                0.085,
                0.05,
            ),
            'b',
            V(bas) * 1.05,
            0.006,
            0.86,
        ).add(
            poly(
                [0, 0.02, 0.035],
                [1, 0, 0],
                [0, 1, 0],
                [[-0.022, -0.15], [0.022, -0.15], [0.030, 0.02], [0, 0.17], [-0.030, 0.02]],
                0.030,
                0.02,
            ),
            'b',
            V(bone) * 0.85,
            0.004,
            0.6,
        )
    elif v == 1:
        b.add(
            poly(
                [0, 0, 0],
                [1, 0, 0.1],
                [0, 1, 0.1],
                [[-0.12, -0.09], [0.05, -0.12], [0.14, 0.0], [0.06, 0.11], [-0.09, 0.10]],
                0.11,
                0.06,
            ),
            'b',
            bas,
            0.006,
            0.88,
        )
    else:
        b.add(
            poly(
                [0, 0, 0],
                [1, 0.1, 0],
                [0, 1, 0.2],
                [[-0.08, -0.06], [0.06, -0.08], [0.09, 0.05], [-0.03, 0.08]],
                0.08,
                0.05,
            ),
            'b',
            V(bas) * 0.9,
            0.006,
            0.88,
        )
    b.displace(chis(0.010, 8, 14 + v)).paint(mottled(15, 0.36, 16)).paint(
        edgewear(b, (0.42, 0.43, 0.48), 0.75, 0.011)
    )
    return b


P = [
    torso(),
    mask(),
    jaw(),
    hombro(0),
    hombro(1),
    brazo(0),
    ante(0),
    ante(1),
    palma(),
    falange(0),
    falange(1),
    falange(2),
    esquirla(0),
    esquirla(1),
    esquirla(2),
]
if __name__ == '__main__':
    out = os.path.join(ROOTD, 'src/data/anomalia-data.js')
    cur = {}
    if os.path.exists(out):
        cur = {
            p['name']: p
            for p in json.loads(open(out).read().split('=', 1)[1].rstrip().rstrip(';'))['parts']
        }
    want = sys.argv[1:]
    J = None
    from concurrent.futures import ProcessPoolExecutor

    def job(i):
        tmp = '/tmp/an_%d.js' % i
        export([P[i]], ['b'], tmp, 'X')
        return json.loads(open(tmp).read().split('=', 1)[1].rstrip().rstrip(';'))['parts'][0]

    import builtins

    globals()['job'] = job
    ids = [i for i, p in enumerate(P) if not want or p.name in want]
    import multiprocessing as mp

    with mp.get_context('fork').Pool(2) as pool:
        for d in pool.imap_unordered(job, ids, 1):
            for k in ('si', 'sw'):
                d.pop(k, None)
            cur[d['name']] = d
    open(out, 'w').write(
        '// generado por tools/models/anomalia_build.py\nexport const ANOMALIA='
        + json.dumps(dict(parts=[cur[p.name] for p in P if p.name in cur]), separators=(',', ':'))
        + ';\n'
    )
    print(os.path.getsize(out) // 1024, 'KB')
