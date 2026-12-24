"""Jefes de la mazmorra: coloso, reina, heraldo -> src/data/bosses-data.js (BOSSES={id:{rest,bones,parts}}).  python3 tools/models/bosses_build.py [ids]"""

import sys, os, json

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from foes_build import *

rng = np.random.default_rng(5)


def hexa(c, axis, r, h, rot=0.0, top=0.0):
    """prisma hexagonal (columna de basalto) de c hacia axis"""
    c, w = V(c), nz(axis)
    u = nz(np.cross(w, V([0.31, 0.2, 0.93])))
    v = np.cross(w, u)
    ca, sa = np.cos(rot), np.sin(rot)
    u, v = u * ca + v * sa, v * ca - u * sa
    N = [u * np.cos(k * np.pi / 3) + v * np.sin(k * np.pi / 3) for k in range(3)]

    def f(p):
        q = p - c
        t = q @ w
        d = np.max([np.abs(q @ n) for n in N], 0) - r
        return np.maximum(d, np.maximum(-t - 0.02, t - h + top * (q @ u))) * 0.9

    e = c + w * h
    f.bb = (np.minimum(c, e) - r * 1.25 - 0.03, np.maximum(c, e) + r * 1.25 + 0.03)
    return f


def cluster(P, c, axis, n, spread, r, h, bone, col, k=0.004, tilt=0.25, **kw):
    c, w = V(c), nz(axis)
    u = nz(np.cross(w, V([0.31, 0.2, 0.93])))
    v = np.cross(w, u)
    for i in range(n):
        a = i * 2.4
        q = np.sqrt((i + 0.3) / n) * spread
        o = u * np.cos(a) * q + v * np.sin(a) * q
        P.add(
            hexa(
                c + o,
                w + o / max(spread, 0.01) * tilt,
                r * rng.uniform(0.75, 1.2),
                h * rng.uniform(0.6, 1.15) * (1.1 - 0.5 * q / spread),
                rng.uniform(0, 1),
                rng.uniform(-0.3, 0.3),
            ),
            bone,
            V(col) * rng.uniform(0.7, 1.3),
            k,
            0.9,
        )


def veins(seed, w, col, f=5.0, mask=None, em=1.0):
    """grietas incandescentes"""

    def fn(p, n, C, X):
        q = p * f + fbm(p * 9, 2, seed)[:, None] * 0.55
        d = np.abs(fbm(q, 2, seed + 1))
        m = np.clip(1 - d / w, 0, 1)
        if mask is not None:
            m = m * mask(p)
        X = X.copy()
        X[:, 2] = np.maximum(X[:, 2], m * em)
        return C * (1 - m[:, None]) + V(col) * m[:, None], X

    return fn


# ============ VORNIR, coloso de basalto: cuerpo de magma, armadura de columnas en tres piezas, maza de yunque
def coloso():
    J = joints(
        dict(
            hips=[0, 0.98, 0],
            spine=[0, 1.13, 0],
            chest=[0, 1.38, 0],
            neck=[0, 1.66, 0.05],
            head=[0, 1.72, 0.10],
            sh=[0.09, 1.58, 0],
            ua=[0.36, 1.545, 0],
            la=[0.60, 1.24, 0],
            ha=[0.80, 0.95, 0.02],
            ul=[0.17, 0.92, 0],
            ll=[0.20, 0.50, 0.015],
            ft=[0.21, 0.10, -0.01],
        )
    )
    rock = [0.085, 0.082, 0.085]
    rockD = [0.035, 0.033, 0.036]
    bas = [0.15, 0.148, 0.158]
    gold = [0.42, 0.25, 0.08]
    mag = [1.0, 0.36, 0.06]
    b = FP('body', 0.0165, 3800)
    b.add(ell([0, 0.98, 0], [0.235, 0.16, 0.175]), 'hips', rockD, 0.05).add(
        ell([0, 1.18, 0], [0.205, 0.20, 0.165]), 'spine', rockD, 0.05
    ).add(ell([0, 1.44, -0.01], [0.31, 0.25, 0.205]), 'chest', rockD, 0.06).add(
        cone([0, 1.60, 0.0], [0, 1.72, 0.07], 0.13, 0.10), 'neck', rockD, 0.04
    )
    for s, x in S2:
        u, l, h = J['ua' + s], J['la' + s], J['ha' + s]
        b.add(ell([x * 0.13, 1.50, 0.12], [0.15, 0.10, 0.09]), 'chest', rockD, 0.03).add(
            cone(J['sh' + s], u, 0.13, 0.145), 'sh' + s, rockD, 0.05
        ).add(ell(u, [0.165, 0.175, 0.16]), 'ua' + s, rockD, 0.04).add(
            cone(u, l, 0.115, 0.095), 'ua' + s, rockD, 0.03
        ).add(cone(l, L(l, h, 0.75), 0.105, 0.150), 'la' + s, rockD, 0.03).add(
            cone(L(l, h, 0.75), h, 0.150, 0.10), 'la' + s, rockD, 0.03
        )
        b.add(cone(J['ul' + s], J['ll' + s], 0.155, 0.105), 'ul' + s, rockD, 0.04).add(
            cone(J['ll' + s], J['ft' + s], 0.115, 0.10), 'll' + s, rockD, 0.03
        ).add(ell([x * 0.21, 0.07, 0.05], [0.115, 0.075, 0.17]), 'ft' + s, rockD, 0.03)
        [
            b.add(
                cone(
                    [x * (0.21 + o), 0.05, 0.17],
                    [x * (0.215 + o * 1.2), 0.028, 0.255],
                    0.034,
                    0.018,
                ),
                'ft' + s,
                rock,
                0.01,
            )
            for o in (-0.06, 0, 0.06)
        ]
    b.add(ell([0, 1.70, 0.115], [0.105, 0.115, 0.115]), 'head', rockD, 0.03).add(
        box([0, 1.625, 0.17], [0.082, 0.045, 0.055], (0.15, 0, 0), 0.02), 'head', rock, 0.02
    ).add(box([0, 1.755, 0.185], [0.10, 0.020, 0.045], (0.25, 0, 0), 0.01), 'head', rock, 0.012)
    b.cut(ell([0.045, 1.715, 0.215], [0.028, 0.013, 0.03]), 0.004, (0.01, 0.01, 0.01)).cut(
        ell([-0.045, 1.715, 0.215], [0.028, 0.013, 0.03]), 0.004, (0.01, 0.01, 0.01)
    )
    b.cut(box([0, 1.652, 0.225], [0.055, 0.007, 0.03], (0.1, 0, 0), 0.004), 0.004, (0.5, 0.1, 0.02))
    b.displace(
        lambda p: np.round(fbm(p * 7, 2, 3) * 5) / 5 * 0.022 + fbm(p * 22, 2, 4) * 0.006
    ).paint(mottled(3, 0.5, 10)).paint(
        veins(11, 0.040, mag, 4.2, lambda p: np.clip(1.25 - np.abs(p[:, 1] - 1.35) * 0.9, 0, 1))
    )
    b.add(ell([0, 1.43, 0.175], [0.062, 0.075, 0.05]), 'chest', mag, 0.004, 0.3, 0, 1)
    # armadura: hombros, peto y casco de columnas
    H = FP('hombros', 0.0135, 2400)
    W_ = FP('peto', 0.0135, 2300)
    K = FP('yelmo', 0.0115, 1500)
    for s, x in S2:
        u = V(J['ua' + s])
        cluster(
            H,
            u + V([x * 0.02, 0.04, 0]),
            [x * 0.75, 0.85, -0.05],
            15,
            0.165,
            0.052,
            0.27,
            {'ua' + s: 0.7, 'sh' + s: 0.3},
            bas,
        )
        cluster(
            H,
            L(J['la' + s], J['ha' + s], 0.40) + V([x * 0.045, 0.03, 0]),
            [x * 0.9, 0.45, 0.0],
            8,
            0.10,
            0.040,
            0.13,
            'la' + s,
            bas,
        )
        H.add(
            band(L(J['ua' + s], J['la' + s], 0.62), 0.125, 0.030, 0.015, (0, 0, x * 0.67)),
            'ua' + s,
            gold,
            0.004,
            0.4,
            0.55,
        )
        cluster(
            W_,
            [x * 0.12, 1.47, 0.17],
            [x * 0.35, 0.15, 1],
            7,
            0.105,
            0.044,
            0.075,
            'chest',
            bas,
            tilt=0.12,
        )
        cluster(
            W_, [x * 0.16, 1.52, -0.13], [x * 0.45, 0.55, -1], 9, 0.13, 0.05, 0.24, 'chest', bas
        )
        W_.add(
            poly(
                [x * 0.17, 0.93, 0.115],
                [1, 0, 0.15 * x],
                [0, 1, -0.15],
                [[-0.09, 0.10], [0.09, 0.10], [0.075, -0.10], [0, -0.19], [-0.075, -0.10]],
                0.022,
            ),
            {'hips': 0.55, 'ul' + s: 0.45},
            bas,
            0.006,
            0.8,
        )
        for y, z in ((0.63, 0.115), (0.36, 0.105)):
            cluster(
                W_,
                [x * 0.195, y, z],
                [x * 0.12, 0.15, 1],
                5,
                0.062,
                0.034,
                0.06,
                ('ul' if y > 0.5 else 'll') + s,
                bas,
                tilt=0.1,
            )
        K.add(
            curve(
                [
                    [x * 0.085, 1.80, 0.08],
                    [x * 0.20, 1.88, 0.05],
                    [x * 0.27, 2.02, 0.09],
                    [x * 0.22, 2.13, 0.17],
                ],
                [0.045, 0.040, 0.028, 0.004],
            ),
            'head',
            V(bas) * 1.5,
            0.008,
            0.6,
        )
    W_.add(
        band([0, 1.03, 0], 0.232, 0.045, 0.018, (0, 0, 0), (1, 1, 0.78)),
        {'hips': 0.7, 'spine': 0.3},
        gold,
        0.005,
        0.4,
        0.55,
    ).add(ell([0, 1.03, 0.185], [0.062, 0.062, 0.022]), 'hips', gold, 0.004, 0.35, 0.65)
    K.add(
        shell([0, 1.735, 0.09], [0.135, 0.135, 0.145], 0.022, (-0.12, 0, 0), 0.12),
        'head',
        bas,
        0.006,
        0.8,
    )
    cluster(K, [0, 1.84, 0.05], [0, 1, -0.25], 9, 0.085, 0.032, 0.11, 'head', bas)
    K.add(
        poly(
            [0, 1.70, 0.228],
            [1, 0, 0],
            [0, 1, 0.1],
            [[-0.012, 0.09], [0.012, 0.09], [0.018, -0.05], [0, -0.085], [-0.018, -0.05]],
            0.014,
        ),
        'head',
        gold,
        0.003,
        0.4,
        0.6,
    )
    for q in (H, W_, K):
        q.displace(lambda p: fbm(p * 24, 2, 6) * 0.004).paint(mottled(6, 0.4, 14)).paint(
            worn(q, (0.42, 0.42, 0.46), 0.7, 0.014)
        ).paint(veins(21, 0.009, mag, 3.6))
    h_ = FP('hands', 0.0115, 1500)
    for s in 'RL':
        fist(h_, J, s, rock, 2.25, 0.040, m=(0.85, 0))
    h_.paint(mottled(3, 0.5, 14)).paint(veins(11, 0.05, mag, 6.0))
    w = FP('weapon', 0.0135, 1900)
    o, d, u, P = wframe(J, 'R')
    w.add(cone(P(-0.62), P(0.92), 0.036, 0.040), 'wpR', [0.10, 0.065, 0.045], 0.006, 0.8)
    [
        w.add(torus(P(z), 0.047, 0.013, (1.57, 0, 0)), 'wpR', gold, 0.003, 0.4, 0.6)
        for z in (-0.60, -0.2, 0.18, 0.66)
    ]
    w.add(box(P(1.02), [0.17, 0.155, 0.17], (0, 0, -0.785), 0.02), 'wpR', bas, 0.01, 0.7)
    for sg in (-1, 1):
        w.add(
            cone(P(1.02, 0.14 * sg), P(1.02, 0.34 * sg), 0.155, 0.115 if sg > 0 else 0.05),
            'wpR',
            bas,
            0.012,
            0.7,
        ).add(
            torus(P(1.02, 0.20 * sg), 0.150, 0.017, (0, 0, 0.785 + (1.57 if 1 else 0))),
            'wpR',
            gold,
            0.004,
            0.4,
            0.6,
        )
    w.displace(lambda p: np.round(fbm(p * 8, 2, 3) * 4) / 4 * 0.010).paint(
        mottled(8, 0.35, 16)
    ).paint(worn(w, (0.45, 0.45, 0.48), 0.7, 0.014)).paint(veins(31, 0.035, mag, 5.0))
    e = FP('eyes', 0.0055, 70)
    [
        e.add(ell([x * 0.045, 1.715, 0.195], [0.021, 0.010, 0.014]), 'head', mag, 0.001, 0.3, 0, 1)
        for x in (-1, 1)
    ]
    st = stumps(
        J,
        dict(
            head=(0.09, 'neck', [0, 1, 0]),
            uaR=(0.12, 'shR', [-1, -0.6, 0]),
            uaL=(0.12, 'shL', [1, -0.6, 0]),
        ),
        (0.5, 0.12, 0.02),
    )
    return J, [b, H, W_, K, h_, w, e] + st, [], None


# ============ YSOLDE, reina del invierno: corse de hielo, falda larga, gorguera de carambanos, corona y guja
def reina():
    J = joints(
        dict(
            hips=[0, 1.12, 0],
            spine=[0, 1.25, 0],
            chest=[0, 1.45, 0],
            neck=[0, 1.69, 0],
            head=[0, 1.77, 0.015],
            sh=[0.055, 1.64, 0],
            ua=[0.185, 1.625, 0],
            la=[0.385, 1.40, 0],
            ha=[0.575, 1.19, 0],
            ul=[0.095, 1.06, 0],
            ll=[0.11, 0.58, 0.01],
            ft=[0.11, 0.09, -0.01],
        )
    )
    pale = [0.52, 0.58, 0.66]
    silk = [0.13, 0.19, 0.30]
    silkL = [0.34, 0.42, 0.54]
    ice = [0.42, 0.68, 0.88]
    silver = [0.52, 0.56, 0.62]
    hair = [0.70, 0.76, 0.84]
    glow = [0.45, 0.85, 1.0]
    b = FP('body', 0.0112, 3700)
    b.add(ell([0, 1.13, 0], [0.150, 0.13, 0.11]), 'hips', silk, 0.05).add(
        ell([0, 1.29, 0], [0.105, 0.14, 0.08]), 'spine', silk, 0.06
    ).add(ell([0, 1.50, -0.005], [0.155, 0.165, 0.105]), 'chest', silk, 0.05).add(
        cone([0, 1.62, -0.012], [0, 1.78, 0.005], 0.052, 0.045), 'neck', pale, 0.04
    )
    b.add(
        skirt(0.125, 0.47, 1.20, 0.03, 0.013, 1.3, 0.92, 0.10, 11, 0.034, 0, -0.03, 1.3),
        'hips',
        silk,
        0.02,
        0.75,
    ).add(
        skirt(0.145, 0.40, 1.18, 0.30, 0.012, 0.6, 0.90, 0.15, 9, 0.026, 0.75, -0.02, 1.15, 1.1),
        'hips',
        silkL,
        0.01,
        0.7,
    )
    for s, x in S2:
        u, l, h = J['ua' + s], J['la' + s], J['ha' + s]
        b.add(ell([x * 0.066, 1.525, 0.066], [0.068, 0.064, 0.052]), 'chest', silk, 0.03).add(
            cone([x * 0.02, 1.655, -0.012], u, 0.045, 0.052),
            {'chest': 0.4, 'sh' + s: 0.6},
            pale,
            0.035,
        ).add(ell(u, [0.060, 0.068, 0.060]), 'ua' + s, pale, 0.03).add(
            cone(u, l, 0.047, 0.038), 'ua' + s, pale, 0.03
        ).add(cone(l, h, 0.040, 0.027), 'la' + s, pale, 0.02).add(
            ell(L(l, h, 0.25), [0.040, 0.09, 0.040], (0, 0, x * 0.75)), 'la' + s, pale, 0.02
        )
        b.add(cone(L(u, l, 0.45), L(u, l, 1.02), 0.050, 0.052), 'ua' + s, silkL, 0.006, 0.7)
        [
            b.add(
                curve(
                    [
                        L(l, h, t) + V([0, -0.02, -0.02]),
                        L(l, h, t) + V([0, -dy * 0.55, -0.05]),
                        L(l, h, t) + V([x * 0.02, -dy, -0.075]),
                    ],
                    [r, r * 0.85, 0.006],
                    (0.45, 1, 1),
                ),
                'la' + s,
                silkL,
                0.015,
                0.7,
            )
            for t, dy, r in ((0.02, 0.34, 0.05), (0.18, 0.46, 0.052), (0.34, 0.36, 0.045))
        ]
    b.displace(
        lambda p: (
            0.004
            * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 13 + p[:, 1] * 7 + fbm(p * 6, 2, 3) * 3)
            * (p[:, 1] < 1.15)
        )
    ).paint(mottled(5, 0.25, 9)).paint(
        lambda p, n, C, X: (
            C * (0.55 + 0.45 * np.clip((p[:, 1]) / 0.8, 0, 1))[:, None]
            + V([0.25, 0.4, 0.55]) * (np.clip((0.22 - p[:, 1]) * 4, 0, 1) * 0.6)[:, None],
            X,
        )
    )
    f = FP('head', 0.0062, 2100)
    y = 1.86
    face(f, y, 0.02, pale, 0.93)
    f.add(
        ell([0, y - 0.066, 0.112], [0.021, 0.0065, 0.009]), 'head', [0.20, 0.20, 0.34], 0.004, 0.4
    ).add(ell([0, y - 0.075, 0.110], [0.018, 0.007, 0.009]), 'head', [0.20, 0.20, 0.34], 0.004, 0.4)
    for x in (-1, 1):
        f.add(
            ell([x * 0.029, y - 0.001, 0.099], [0.0135, 0.0095, 0.010]),
            'head',
            glow,
            0.001,
            0.2,
            0,
            1,
        ).add(
            curve(
                [
                    [x * 0.012, y + 0.024, 0.115],
                    [x * 0.034, y + 0.034, 0.105],
                    [x * 0.060, y + 0.022, 0.075],
                ],
                [0.0035, 0.0045, 0.002],
            ),
            'head',
            silver,
            0.002,
            0.7,
        ).paint(
            ink(
                [
                    [x * 0.03, y - 0.018, 0.115],
                    [x * 0.034, y - 0.05, 0.108],
                    [x * 0.030, y - 0.085, 0.09],
                ],
                0.0045,
                glow,
                0.8,
            )
        )
    H = FP('hair', 0.0088, 2300)
    H.add(ell([0, y + 0.055, -0.01], [0.080, 0.075, 0.096]), 'head', hair, 0.02, 0.5).add(
        ell([0, y, -0.055], [0.078, 0.10, 0.062]), 'head', V(hair) * 0.7, 0.03, 0.6
    )
    for i in range(19):
        a = (i - 9) / 9 * 2.0
        q = V([np.sin(a) * 0.078, 0, -np.cos(a) * 0.075 - 0.005])
        L_ = 0.52 * (1 - 0.32 * abs(a) / 2) + rng.uniform(-0.05, 0.05)
        H.add(
            curve(
                [
                    [q[0] * 0.8, y + 0.07, q[2] * 0.75],
                    [q[0] * 1.12, y + 0.0, q[2] * 1.12 - 0.01],
                    [q[0] * 1.5, y - 0.20, q[2] * 1.3 - 0.045],
                    [q[0] * 1.75, y - L_ * 0.62, q[2] * 1.35 - 0.07],
                    [q[0] * 1.65, y - L_, q[2] * 1.3 - 0.06],
                ],
                [0.013, 0.020, 0.022, 0.017, 0.003],
            ),
            {'head': 0.55, 'chest': 0.45},
            V(hair) * rng.uniform(0.7, 1.2),
            0.006,
            0.5,
        )
    H.paint(lambda p, n, C, X: (C * (1 + 0.7 * fbm(p * V([80, 12, 70]), 3, 4)[:, None]), X))
    I = FP('hielo', 0.0088, 3300)  # la egida: gorguera, corona, corse y hombreras de hielo
    for i in range(15):
        a = (i - 7) / 7 * 2.35
        q = V([np.sin(a), 0, -np.cos(a)])
        l = 0.30 + 0.16 * np.cos(a) * (1 if i % 2 else 0.72)
        c = V([0, 1.66, -0.02]) + q * V([0.13, 0, 0.11])
        I.add(
            cone(c, c + nz(q * V([1, 0, 1]) + V([0, 0.95, 0])) * l, 0.024, 0.002, (1, 1, 1)),
            {'chest': 0.7, 'neck': 0.3},
            ice,
            0.006,
            0.25,
        )
    for i in range(11):
        a = (i - 5) / 5 * 1.55
        q = V([np.sin(a) * 0.082, 0, np.cos(a) * 0.092])
        l = 0.16 + 0.13 * np.cos(a) * (1 if i % 2 else 0.55)
        c = V([q[0], y + 0.068 - 0.012 * abs(i - 5) / 5, q[2] - 0.005])
        I.add(
            cone(c, c + nz(q * 1.6 + V([0, 0.13, 0])) * l, 0.012, 0.0015), 'head', ice, 0.003, 0.2
        )
    I.add(
        torus([0, y + 0.060, -0.002], 0.086, 0.0085, (-0.10, 0, 0), (1, 1, 1.14)),
        'head',
        silver,
        0.003,
        0.3,
        0.8,
    ).add(ell([0, y + 0.075, 0.096], [0.013, 0.022, 0.009]), 'head', glow, 0.001, 0.2, 0, 1)
    for s, x in S2:
        for i, (ax, l, r) in enumerate(
            (
                ([0.9, 0.75, -0.1], 0.24, 0.034),
                ([1, 0.25, 0.05], 0.19, 0.030),
                ([0.6, 1, 0.2], 0.17, 0.026),
                ([0.7, 0.6, -0.6], 0.19, 0.028),
                ([1, -0.1, -0.2], 0.14, 0.024),
            )
        ):
            c = V(J['ua' + s]) + V([x * 0.02, 0.02, 0])
            I.add(
                cone(c, c + nz(V(ax) * V([x, 1, 1])) * l, r, 0.002),
                {'ua' + s: 0.7, 'sh' + s: 0.3},
                ice,
                0.008,
                0.25,
            )
        I.add(
            poly(
                [x * 0.055, 1.44, 0.092],
                [1, 0, -0.35 * x],
                [0, 1, 0.12],
                [[-0.05, 0.09], [0.055, 0.10], [0.07, 0.0], [0.03, -0.13], [-0.045, -0.17]],
                0.013,
            ),
            {'chest': 0.6, 'spine': 0.4},
            silver,
            0.004,
            0.3,
            0.7,
        )
        [
            I.add(
                cone(
                    [x * (0.09 + 0.02 * k), 1.17, 0.09 - 0.05 * k],
                    [x * (0.13 + 0.03 * k), 0.90 - 0.03 * k, 0.14 - 0.05 * k],
                    0.022,
                    0.002,
                ),
                'hips',
                ice,
                0.004,
                0.25,
            )
            for k in range(3)
        ]
        I.add(
            band(L(J['la' + s], J['ha' + s], 0.80), 0.032, 0.030, 0.008, (0, 0, x * 0.735)),
            'la' + s,
            silver,
            0.003,
            0.3,
            0.75,
        )
    I.add(ell([0, 1.47, 0.115], [0.022, 0.034, 0.014]), 'chest', glow, 0.002, 0.2, 0, 1).paint(
        lambda p, n, C, X: (
            C * (0.6 + 0.9 * np.abs(n[:, 1:2]) + 0.4 * fbm(p * 30, 2, 5)[:, None]),
            X,
        )
    ).paint(veins(41, 0.03, glow, 7.0, None, 0.55))
    h_ = FP('hands', 0.0050, 1100)
    fist(h_, J, 'R', pale, 0.88, 0.016, m=(0.45, 0))
    claw(h_, J, 'L', pale, 0.10, 0.0080, 0.30, 0.55, [0.40, 0.62, 0.8], m=(0.45, 0))
    h_.paint(
        lambda p, n, C, X: (
            C * (1 - 0.4 * np.clip((0.0 + 1.17 - p[:, 1]) * 9, 0, 1))[:, None]
            + V([0.20, 0.42, 0.62]) * (0.4 * np.clip((1.17 - p[:, 1]) * 9, 0, 1))[:, None],
            X,
        )
    )
    w = FP('weapon', 0.0075, 1500)
    o, d, u, P = wframe(J, 'R')
    w.add(cone(P(-0.95), P(0.78), 0.0135, 0.0155), 'wpR', silver, 0.004, 0.35, 0.75)
    [
        w.add(torus(P(z), 0.021, 0.007, (1.57, 0, 0)), 'wpR', ice, 0.002, 0.3)
        for z in (-0.93, -0.1, 0.12, 0.74)
    ]
    w.add(
        poly(
            P(0.78),
            d,
            Z,
            [
                [-0.02, -0.02],
                [0.03, -0.06],
                [0.10, 0.05],
                [0.135, 0.20],
                [0.11, 0.38],
                [0.03, 0.56],
                [0.045, 0.36],
                [0.025, 0.18],
                [-0.03, 0.10],
            ],
            0.017,
            0.05,
            0.05,
        ),
        'wpR',
        ice,
        0.004,
        0.2,
    ).add(
        poly(
            P(0.78),
            -d,
            Z,
            [[0.0, -0.04], [0.06, -0.02], [0.15, 0.06], [0.10, 0.08], [0.02, 0.12]],
            0.014,
            0.03,
            0.05,
        ),
        'wpR',
        ice,
        0.004,
        0.2,
    ).add(ell(P(0.80), [0.028] * 3), 'wpR', glow, 0.002, 0.2, 0, 1).add(
        cone(P(-0.95), P(-1.08), 0.017, 0.002), 'wpR', ice, 0.004, 0.2
    )
    w.paint(veins(51, 0.03, glow, 8.0, None, 0.5))
    st = stumps(
        J,
        dict(
            head=(0.045, 'neck', [0, 1, 0]),
            uaR=(0.05, 'shR', [-1, -0.6, 0]),
            uaL=(0.05, 'shL', [1, -0.6, 0]),
        ),
        (0.10, 0.25, 0.45),
    )

    def wt(name, v, W, B):
        i = B.index
        if name == 'body':
            low = np.clip((1.1 - v[:, 1]) / 0.55, 0, 1)
            t = (low > 0) & (W[:, i('hips')] > 0.4)
            sd = np.clip(v[:, 0] / 0.22 * 0.5 + 0.5, 0, 1)
            kn = np.clip((0.62 - v[:, 1]) / 0.45, 0, 1) * 0.5
            k_ = low * 0.55
            Hh = np.where(t, W[:, i('hips')], 0)
            W[:, i('hips')] -= Hh * k_
            for s, sw in (('R', 1 - sd), ('L', sd)):
                W[:, i('ul' + s)] += Hh * k_ * sw * (1 - kn)
                W[:, i('ll' + s)] += Hh * k_ * sw * kn
        if name == 'hair':
            t = np.clip((1.84 - v[:, 1]) / 0.22, 0, 1)
            W[:] = 0
            W[:, i('head')] = 1 - t
            W[:, i('chest')] = t
        return W

    return J, [b, f, H, I, h_, w] + st, [], wt


# ============ OSK, el astronomo ciego: tunica celeste, venda, esfera armilar tras la cabeza, orbe en la mano
def heraldo():
    J = joints(
        dict(
            hips=[0, 1.14, 0],
            spine=[0, 1.28, 0],
            chest=[0, 1.50, 0],
            neck=[0, 1.76, 0.01],
            head=[0, 1.84, 0.03],
            sh=[0.055, 1.70, 0],
            ua=[0.20, 1.685, 0],
            la=[0.43, 1.45, 0],
            ha=[0.64, 1.24, 0],
            ul=[0.09, 1.08, 0],
            ll=[0.1, 0.60, 0.01],
            ft=[0.1, 0.09, -0.01],
        )
    )
    robe = [0.050, 0.036, 0.095]
    robe2 = [0.12, 0.07, 0.20]
    gold = [0.58, 0.38, 0.12]
    sk = [0.27, 0.25, 0.30]
    star = [0.75, 0.45, 1.0]
    lin = [0.40, 0.37, 0.42]
    b = FP('robe', 0.0118, 3600)
    b.add(ell([0, 1.18, 0], [0.13, 0.15, 0.10]), 'hips', robe, 0.05, 0.9).add(
        ell([0, 1.38, 0], [0.12, 0.14, 0.095]), 'spine', robe, 0.05, 0.9
    ).add(ell([0, 1.57, -0.008], [0.18, 0.16, 0.12]), 'chest', robe, 0.05, 0.9)
    b.add(
        skirt(0.12, 0.43, 1.24, 0.10, 0.013, 2.3, 0.92, 0.20, 9, 0.036, 0, -0.05, 1.2),
        'hips',
        robe,
        0.02,
        0.9,
    ).add(
        skirt(0.14, 0.36, 1.22, 0.40, 0.013, 0.9, 0.9, 0.16, 7, 0.026, 0.55, -0.03, 1.1, 0.5),
        'hips',
        robe2,
        0.01,
        0.9,
    ).add(
        skirt(0.115, 0.34, 1.80, 1.40, 0.013, 1.9, 0.80, 0.10, 8, 0.018, 0.42, -0.01, 0.55, 0.2),
        'chest',
        robe2,
        0.012,
        0.9,
    )
    for s, x in S2:
        u, l, h = J['ua' + s], J['la' + s], J['ha' + s]
        b.add(cone(J['sh' + s], u, 0.066, 0.070), 'sh' + s, robe, 0.05, 0.9).add(
            cone(u, l, 0.066, 0.060), 'ua' + s, robe, 0.03, 0.9
        ).add(cone(l, L(l, h, 0.85), 0.060, 0.125), 'la' + s, robe, 0.03, 0.9).cut(
            cone(L(l, h, 0.45), L(l, h, 1.05), 0.03, 0.13), 0.006, (0.016, 0.010, 0.03)
        )
        for t, dy, r in ((0.45, 0.22, 0.055), (0.66, 0.38, 0.06), (0.82, 0.50, 0.052)):
            q = L(l, h, t)
            b.add(
                curve(
                    [
                        q + V([0, -0.04, -0.02]),
                        q + V([0, -dy * 0.55, -0.04]),
                        q + V([x * 0.012, -dy, -0.05]),
                    ],
                    [r, r * 0.8, 0.006],
                    (0.45, 1, 1),
                ),
                'la' + s,
                robe2 if t > 0.6 else robe,
                0.02,
                0.9,
            )

    def stars(p, n, C, X):
        q = p * 26
        c = np.floor(q)
        r = np.mod(np.sin(c @ V([12.9, 78.2, 37.7])) * 43758.5, 1)
        d = np.linalg.norm(q - c - 0.5, axis=1)
        m = np.clip((0.30 * r - d) * 8, 0, 1) * (r > 0.86) * (C.max(1) < 0.25)
        X = X.copy()
        X[:, 2] = np.maximum(X[:, 2], m)
        return C * (1 - m[:, None]) + V(star) * m[:, None], X

    b.displace(lambda p: fbm(p * V([17, 5, 17]), 2, 4) * 0.010).paint(mottled(5, 0.4, 8)).paint(
        stars
    )
    k = FP('skull', 0.0068, 1700)
    y = 1.925
    face(k, y, 0.035, sk, 1.0)
    k.add(cone([0, 1.70, -0.01], [0, 1.86, 0.02], 0.042, 0.038), 'neck', sk, 0.02).add(
        torus([0, y + 0.002, 0.030], 0.080, 0.0135, (0.05, 0, 0), (1, 1, 1.14)),
        'head',
        lin,
        0.008,
        0.9,
    ).add(ell([0, y - 0.115, 0.105], [0.032, 0.085, 0.028]), 'head', lin, 0.02, 0.9).add(
        curve(
            [[0, y - 0.16, 0.115], [0.012, y - 0.26, 0.135], [-0.004, y - 0.36, 0.13]],
            [0.026, 0.018, 0.003],
        ),
        'head',
        lin,
        0.01,
        0.9,
    )
    for i in range(3):
        k.add(
            curve(
                [
                    [(-1) ** i * 0.05, y + 0.0, -0.075],
                    [(-1) ** i * 0.07, y - 0.10 - 0.05 * i, -0.13],
                    [(-1) ** i * 0.05, y - 0.24 - 0.06 * i, -0.15],
                ],
                [0.014, 0.012, 0.004],
                (1, 1, 0.5),
            ),
            'head',
            lin,
            0.004,
            0.9,
        )
    k.paint(
        ink(
            [
                [-0.020, y + 0.060, 0.115],
                [0, y + 0.090, 0.10],
                [0.020, y + 0.060, 0.115],
                [0, y + 0.045, 0.125],
                [-0.020, y + 0.060, 0.115],
            ],
            0.0045,
            star,
            1.0,
        )
    ).paint(ink([[0, y + 0.052, 0.122], [0, y + 0.082, 0.108]], 0.004, star, 1.0)).paint(
        cracksoot(0.4)
    )
    m = FP('orrery', 0.0090, 3200)
    c = V([0, 1.97, -0.10])
    bn = {'chest': 0.35, 'neck': 0.65}  # esfera armilar
    for R_, rot, r in (
        (0.345, (1.45, 0, 0), 0.0125),
        (0.300, (1.15, 0.55, 0), 0.0100),
        (0.255, (1.75, -0.6, 0.2), 0.0095),
        (0.200, (1.30, 0.2, 0.9), 0.008),
    ):
        m.add(torus(c.tolist(), R_, r, rot), bn, gold, 0.002, 0.32, 0.8)
    for i in range(24):
        a = i / 24 * 2 * np.pi
        q = V([np.cos(a), np.sin(a) * 0.99, -0.12 * np.sin(a)])
        m.add(
            cone(c + q * 0.34, c + q * (0.40 if i % 3 else 0.47), 0.0085, 0.002),
            bn,
            gold,
            0.003,
            0.32,
            0.8,
        )
    for a, R_, r in (
        (0.6, 0.345, 0.030),
        (2.3, 0.345, 0.022),
        (4.0, 0.345, 0.034),
        (5.3, 0.300, 0.020),
        (1.4, 0.300, 0.026),
        (3.3, 0.255, 0.022),
    ):
        q = V([np.cos(a), np.sin(a), -0.12 * np.sin(a)])
        m.add(
            ell(c + q * R_, [r] * 3),
            bn,
            star if r > 0.024 else gold,
            0.002,
            0.25,
            0 if r > 0.024 else 0.8,
            1 if r > 0.024 else 0,
        )
    m.add(cone([0, 1.72, -0.12], c, 0.016, 0.012), bn, gold, 0.004, 0.4, 0.7).add(
        band([0, 1.24, 0], 0.145, 0.030, 0.009, (0, 0, 0), (1, 1, 0.8)),
        {'hips': 0.5, 'spine': 0.5},
        gold,
        0.003,
        0.35,
        0.75,
    )
    for s, x in S2:
        m.add(
            shell([x * 0.205, 1.70, 0], [0.115, 0.085, 0.115], 0.014, (0, 0, -x * 0.5), 0.0),
            {'sh' + s: 0.4, 'ua' + s: 0.6},
            gold,
            0.004,
            0.35,
            0.75,
        )
        [
            m.add(
                cone(
                    [x * 0.21 + x * 0.10 * np.cos(a), 1.74, 0.10 * np.sin(a)],
                    [x * 0.25 + x * 0.20 * np.cos(a), 1.83, 0.17 * np.sin(a)],
                    0.013,
                    0.002,
                ),
                {'sh' + s: 0.4, 'ua' + s: 0.6},
                gold,
                0.004,
                0.35,
                0.75,
            )
            for a in (-1.0, -0.35, 0.35, 1.0)
        ]
        m.add(
            cone([x * 0.05, 1.20, 0.115], [x * 0.075, 0.62, 0.27], 0.024, 0.022, (1, 1, 0.2)),
            {'hips': 0.55, 'ul' + s: 0.45},
            gold,
            0.003,
            0.4,
            0.6,
        )
    m.add(ell([0, 1.56, 0.135], [0.040, 0.040, 0.016]), 'chest', gold, 0.003, 0.35, 0.75).add(
        ell([0, 1.56, 0.148], [0.022] * 3), 'chest', star, 0.001, 0.2, 0, 1
    ).paint(mottled(6, 0.25, 18))
    h_ = FP('hands', 0.0052, 1300)
    claw(h_, J, 'R', sk, 0.115, 0.0090, 0.34, 0.6, [0.10, 0.06, 0.16])
    claw(h_, J, 'L', sk, 0.115, 0.0090, 0.34, 0.6, [0.10, 0.06, 0.16])
    h_.paint(cracksoot(0.5))
    w = FP('orbe', 0.0085, 900)
    o, d, u, P = wframe(J, 'R')
    q = P(0.0, 0.075, -0.10)
    w.add(ell(q, [0.062] * 3), 'wpR', star, 0.001, 0.2, 0, 1)
    [
        w.add(torus(q, 0.092, 0.0055, r_), 'wpR', gold, 0.002, 0.3, 0.8)
        for r_ in ((0.4, 0, 0.3), (1.5, 0.5, 0), (0.9, -0.8, 0.6))
    ]
    st = stumps(
        J,
        dict(
            head=(0.036, 'neck', [0, 1, 0]),
            uaR=(0.045, 'shR', [-1, -0.6, 0]),
            uaL=(0.045, 'shL', [1, -0.6, 0]),
        ),
        (0.18, 0.06, 0.30),
    )

    def wt(name, v, W, B):
        i = B.index
        if name == 'robe':
            low = np.clip((1.1 - v[:, 1]) / 0.55, 0, 1)
            t = (low > 0) & (W[:, i('hips')] > 0.4)
            sd = np.clip(v[:, 0] / 0.2 * 0.5 + 0.5, 0, 1)
            kn = np.clip((0.62 - v[:, 1]) / 0.45, 0, 1) * 0.5
            k_ = low * 0.55
            Hh = np.where(t, W[:, i('hips')], 0)
            W[:, i('hips')] -= Hh * k_
            for s, sw in (('R', 1 - sd), ('L', sd)):
                W[:, i('ul' + s)] += Hh * k_ * sw * (1 - kn)
                W[:, i('ll' + s)] += Hh * k_ * sw * kn
        return W

    return J, [b, k, m, h_, w] + st, ['wpR'], wt


if __name__ == '__main__':
    out = os.path.join(ROOT, 'src/data/bosses-data.js')
    cur = {}
    FN = dict(coloso=coloso, reina=reina, heraldo=heraldo)
    if os.path.exists(out):
        cur = json.loads(open(out).read().split('=', 1)[1].rstrip().rstrip(';'))
    for t in sys.argv[1:] or list(FN):
        J, parts, extra, wt = FN[t]()
        B = BN + ['wpR']
        if wt:
            for p in parts:

                def wrap(bs, JJ=None, p=p, mesh=p.mesh):
                    v, n, f, W, C, X = mesh(bs)
                    return v, n, f, wt(p.name, v, W, bs), C, X

                p.mesh = wrap
        tmp = '/tmp/boss_%s.js' % t
        print('==', t, flush=True)
        export(parts, B, tmp, 'X')
        d = json.loads(open(tmp).read().split('=', 1)[1].rstrip().rstrip(';'))
        os.remove(tmp)
        cur[t] = dict(rest={k: list(map(float, v)) for k, v in J.items() if k in B}, **d)
    open(out, 'w').write(
        'export const BOSSES='
        + json.dumps({k: cur[k] for k in FN if k in cur}, separators=(',', ':'))
        + ';\n'
    )
    print(os.path.getsize(out) // 1024, 'KB')
