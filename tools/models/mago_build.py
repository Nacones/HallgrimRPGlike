"""Esculpe a ELDRID, maga. DETAIL=1.7 python3 tools/models/mago_build.py -> src/data/mago-data.js"""

import sys, os

sys.path.insert(0, os.path.dirname(__file__))
import fem_lib as F
from clases_b_lib import *

J = F.J
seg = F.seg
rng = np.random.default_rng(41)
skin = [0.56, 0.40, 0.33]
lips = [0.42, 0.17, 0.16]
coat = [0.030, 0.052, 0.105]
coatD = [0.016, 0.024, 0.050]
coatL = [0.075, 0.12, 0.20]
gold = [0.55, 0.36, 0.12]
lin = [0.42, 0.40, 0.36]
lea = [0.070, 0.042, 0.028]
ironD = [0.12, 0.12, 0.14]
hair = [0.50, 0.53, 0.58]
hairD = [0.20, 0.23, 0.29]
ice = [0.35, 0.75, 1.0]
b = F.body(coat, coat, coatL, skin, coatD, lea, 0.0115, 5200)
b.name = 'body'


def fold(p):
    a = np.arctan2(p[:, 0], p[:, 2])
    t = (np.abs(p[:, 0]) < 0.17) & (p[:, 1] > 0.95) & (p[:, 1] < 1.46)
    arm = (np.abs(p[:, 0]) > 0.24) & (p[:, 1] > 1.12)
    q = np.abs(p[:, 0]) * 0.707 - p[:, 1] * 0.707
    return 0.0028 * t * np.sin(a * 7 + p[:, 1] * 18 + fbm(p * 7, 2, 3) * 5) + arm * 0.0032 * np.sin(
        q * 95 + fbm(p * 9, 2, 4) * 7 + p[:, 2] * 20
    )


b.displace(fold)


def bp(p, n, C, X):
    wv = fbm(p * V([120, 40, 120]), 2, 9)[:, None]
    k = fbm(p * 10, 3, 3)[:, None]
    C = C * (1 + 0.35 * k + 0.3 * wv)
    x = np.abs(p[:, 0])
    tr = (
        ((x < 0.011) | (np.abs(x - 0.052 - 0.10 * np.clip(p[:, 1] - 1.12, 0, 1)) < 0.0055))
        & (p[:, 2] > 0.02)
        & (p[:, 1] > 0.98)
        & (p[:, 1] < 1.47)
    )
    C = np.where(tr[:, None], V(gold) * (1 + 0.4 * k), C)
    X[:, 0] = np.where(tr, 0.4, 0.9)
    X[:, 1] = np.where(tr, 0.6, 0)
    return C, X


b.paint(bp)
h = F.head(skin, lips, [0.20, 0.55, 0.80], hairD)
F.shift(h)


def hp(p, n, C, X):
    e = np.exp(-(((np.abs(p[:, 0]) - 0.031) / 0.014) ** 2) - ((p[:, 1] - 1.765) / 0.010) ** 2) * (
        p[:, 2] > 0.07
    )
    C = C * (1 - 0.55 * e[:, None]) + V([0.05, 0.12, 0.22]) * 0.55 * e[:, None]
    g = (np.abs(p[:, 0]) < 0.0035) & (p[:, 2] > 0.05) & (p[:, 1] > 1.795) & (p[:, 1] < 1.835)
    X[:, 2] = np.maximum(X[:, 2], g * 1.0)
    C = np.where(g[:, None], V(ice), C)
    return C * (1 + 0.15 * fbm(p * 14, 3, 3)[:, None]), X


h.paint(hp)
# ---- esclavina, cuello alto, cinturon, brazales
l = Part('leather', 0.0100, 2600)
for s, g in S:
    m = lambda x, y, z: [g * x, y, z]
    l.add(
        ell(m(0.200, 1.500, -0.012), [0.098, 0.070, 0.100], (0, 0, g * -0.42)),
        {'sh' + s: 0.35, 'ua' + s: 0.65},
        coatL,
        0.02,
    ).add(
        ell(m(0.232, 1.448, -0.012), [0.082, 0.066, 0.092], (0, 0, g * -0.75)),
        'ua' + s,
        coat,
        0.014,
    )
    l.add(
        curve(
            [
                m(0.105, 1.525, 0.085),
                m(0.20, 1.545, 0.055),
                m(0.285, 1.475, 0.02),
                m(0.27, 1.455, -0.06),
                m(0.15, 1.53, -0.095),
            ],
            [0.0085] * 5,
        ),
        {'sh' + s: 0.4, 'ua' + s: 0.6},
        gold,
        0.003,
        0.4,
        0.6,
    )
    l.add(
        curve(
            [
                m(0.040, 1.475, 0.090),
                m(0.062, 1.560, 0.066),
                m(0.066, 1.640, 0.018),
                m(0.052, 1.650, -0.050),
            ],
            [0.020, 0.022, 0.021, 0.018],
            (1, 1, 1),
        ),
        {'chest': 0.6, 'neck': 0.4},
        coatL,
        0.012,
    )
    l.add(
        cone(seg('la' + s, 'ha' + s, 0.42), seg('la' + s, 'ha' + s, 0.95), 0.052, 0.041),
        'la' + s,
        lea,
        0.008,
    )
    [
        l.add(
            torus(seg('la' + s, 'ha' + s, t), 0.054 - 0.012 * t, 0.0065, (0, 0, g * 0.785)),
            'la' + s,
            gold,
            0.002,
            0.4,
            0.6,
        )
        for t in (0.46, 0.92)
    ]
    l.add(
        cone(m(0.135, 0.36, -0.01), m(0.140, 0.13, -0.015), 0.064, 0.052), 'll' + s, lea, 0.01
    ).add(torus(m(0.133, 0.37, -0.008), 0.066, 0.010), 'll' + s, gold, 0.003, 0.4, 0.6)
l.add(
    curve(
        [[-0.052, 1.650, -0.05], [0, 1.655, -0.072], [0.052, 1.650, -0.05]], [0.018, 0.019, 0.018]
    ),
    {'chest': 0.5, 'neck': 0.5},
    coatL,
    0.012,
)
for y, r in ((1.060, 0.128), (1.030, 0.137)):
    l.add(
        torus([0, y, 0], r, 0.0135, (0, 0, 0), (1, 1, 0.76)),
        {'hips': 0.6, 'spine': 0.4},
        lea,
        0.008,
    )
l.add(ell([0, 1.045, 0.106], [0.036, 0.036, 0.016]), 'hips', gold, 0.003, 0.35, 0.7).add(
    ell([0, 1.045, 0.120], [0.018, 0.018, 0.012]), 'hips', ice, 0.001, 0.2, 0, 1
)
l.add(ell([0, 1.440, 0.112], [0.024, 0.030, 0.014]), 'chest', gold, 0.003, 0.35, 0.7).add(
    ell([0, 1.440, 0.123], [0.012, 0.017, 0.009]), 'chest', ice, 0.001, 0.2, 0, 1
)
l.add(
    box([-0.150, 0.955, 0.02], [0.022, 0.060, 0.045], (0, 0, -0.12), 0.008), 'hips', lea, 0.004
).add(box([-0.153, 0.955, 0.024], [0.016, 0.053, 0.047], (0, 0, -0.12), 0.004), 'hips', lin, 0.002)
[
    l.add(cone([x, 1.0, z], [x * 1.04, 0.925, z], 0.0125, 0.0125), 'hips', c_, 0.003, 0.3)
    for x, z, c_ in ((0.142, 0.045, [0.1, 0.3, 0.5]), (0.152, 0.012, [0.35, 0.1, 0.4]))
]
l.paint(lambda p, n, C, X: (C * (1 + 0.5 * fbm(p * V([60, 30, 60]), 3, 5)[:, None]), X))
# ---- pelo: melena recogida con tiara de runas
r_ = Part('hair', 0.0074, 2400)
H = 'head'
dy = F.HY
r_.add(ell([0, 1.838 + dy, -0.022], [0.082, 0.072, 0.098]), H, hair, 0.02, 0.7).add(
    ell([0, 1.79 + dy, -0.060], [0.074, 0.080, 0.062]), H, hairD, 0.03, 0.75
)
for i in range(17):
    a = (i - 8) / 8
    x = a * 0.070
    z0 = 0.066 * (1 - abs(a) ** 2 * 0.75)
    r_.add(
        curve(
            [
                [x * 0.35, 1.892 + dy - 0.012 * abs(a), z0 * 0.75 + 0.012],
                [x * 0.95, 1.888 + dy - 0.035 * a * a, z0 * 0.35 - 0.01],
                [x * 1.12, 1.842 + dy - 0.02 * abs(a), -0.045],
                [x * 0.62, 1.785 + dy, -0.115],
            ],
            [0.0085, 0.0125, 0.0125, 0.008],
        ),
        H,
        V(hair) * rng.uniform(0.72, 1.25),
        0.0035,
        0.62,
    )
for s, g in S:
    for k, (dx, L) in enumerate(((0, 0.17), (0.010, 0.23))):
        r_.add(
            curve(
                [
                    [g * 0.045, 1.872 + dy, 0.062],
                    [g * (0.076 + dx), 1.835 + dy, 0.052],
                    [g * (0.084 + dx), 1.77 + dy, 0.030],
                    [g * (0.070 + dx), 1.835 + dy - L, 0.034],
                ],
                [0.006, 0.0105, 0.0095, 0.0025],
            ),
            H,
            V(hair) * (1.1 - 0.2 * k),
            0.003,
            0.6,
        )
r_.add(
    torus([0, 1.842 + dy, -0.008], 0.083, 0.0055, (-0.16, 0, 0), (1, 1, 1.14)),
    H,
    gold,
    0.002,
    0.35,
    0.7,
).add(ell([0, 1.856 + dy, 0.090], [0.010, 0.016, 0.007]), H, ice, 0.001, 0.2, 0, 1)
[
    r_.add(
        cone(
            [g * 0.022 * k, 1.852 + dy - 0.002 * k, 0.088 - 0.006 * k * k],
            [g * 0.024 * k, 1.885 + dy - 0.006 * k, 0.082 - 0.006 * k * k],
            0.0045,
            0.0015,
        ),
        H,
        gold,
        0.002,
        0.35,
        0.7,
    )
    for g in (-1, 1)
    for k in (1, 2)
]
r_.add(ell([0, 1.765 + dy, -0.128], [0.034, 0.032, 0.030]), H, hair, 0.012, 0.65).add(
    torus([0, 1.748 + dy, -0.142], 0.026, 0.007, (0.9, 0, 0)), H, gold, 0.002, 0.4, 0.6
)
r_.paint(
    lambda p, n, C, X: (
        C * np.where(X[:, 2:3] > 0.5, 1, (1 + 0.8 * fbm(p * V([95, 14, 60]), 3, 14)[:, None])),
        X,
    )
)
b.paint(occ([l], 0.3))
# ---- abrigo: 10 cadenas, abierto delante; bajo con cenefa y runas
cl = Cloth()
NC = 10


def rb(a, t):
    f = 0.02 + 0.17 * t**0.95
    return V([np.sin(a) * (0.128 + f), 1.045 - 0.90 * t, np.cos(a) * (0.100 + f * 1.10)])


for i in range(NC):
    a = (i + 0.5) / NC * 2 * np.pi
    cl.chain(
        f'h{i}_',
        'hips',
        [rb(a, t) for t in (0, 0.26, 0.52, 0.77, 1)],
        'robe',
        link=f'h{(i + 1) % NC}_',
    )
hn = [f'h{i}_' for i in range(NC)]


def cc(base, trim, sd):
    def f(u, v, h):
        k = fbm(np.stack([u * 9, v * 11, u * 0 + sd], 1), 3, 5)[:, None]
        e = ((v > 0.90) & (v < 0.955))[:, None] | (
            ((u < 0.62) | (u > NC - 1.62)) & (v > 0.03) & ((u > 0.54) | (u < NC - 1.54))
        )[:, None] & trim
        m = np.clip((v - 0.7) * 1.6 + k[:, 0] * 0.6, 0, 1)[:, None]
        c = np.where(e, V(gold) * 0.8, V(base) * (1 + 0.5 * k))
        return c * (1 - 0.35 * m) + V([0.05, 0.045, 0.04]) * 0.35 * m

    return f


wv_ = lambda sd, am: (
    lambda u, v: (
        am
        * np.clip(v * 1.2 + 0.1, 0, 1)
        * (np.sin(u * 2 * np.pi * 1.5 + sd) + 0.45 * np.sin(u * 2 * np.pi * 3 + 2 * sd))
    )
)
cps = [
    Sheet(
        'forro',
        cl,
        hn,
        60,
        9,
        cc(coatD, False, 1),
        fold=wv_(1, 0.013),
        length=lambda u: 0.90 + 0 * u,
        closed=True,
        off=-0.008,
        th=0.008,
    )
]
ru = []
for i in (1.4, 2.6, 3.8, 5.0, 6.2, 7.4, 8.4):
    for ln in G[int(i * 2) % 6]:
        ru.append(([(i + x * 0.13, 0.80 - y * 0.045) for x, y in ln], 0.0052))
cps.append(
    Sheet(
        'abrigo',
        cl,
        hn,
        64,
        10,
        cc(coat, True, 2),
        fold=wv_(3, 0.015),
        length=lambda u: (
            1.0
            - 0.10 * np.exp(-(((u - 0.5) / 0.6) ** 2))
            - 0.10 * np.exp(-(((u - NC + 1.5) / 0.6) ** 2))
        ),
        u0=0.52,
        u1=NC - 1.52,
        off=0.014,
        th=0.010,
        runes=ru,
        rcol=(0.12, 0.45, 0.8),
    )
)
# capa corta partida en dos picos y coleta
for i, x in enumerate((0.135, 0.045, -0.045, -0.135)):
    L = (0.86, 0.70, 0.70, 0.86)[i]
    cl.chain(
        f'c{i}_',
        'chest',
        [
            [x * (1 + 0.55 * t), 1.505 - L * t, -0.118 - 0.13 * t**0.7]
            for t in (0, 0.25, 0.5, 0.75, 1)
        ],
        'cape',
        stiff=0.07,
        damp=0.87,
    )
cps.append(
    Sheet(
        'capa',
        cl,
        [f'c{i}_' for i in range(4)],
        33,
        10,
        lambda u, v, h: np.where(
            ((v > 0.90) & (v < 0.955) | (u < -0.26) | (u > 3.26))[:, None],
            V(gold) * 0.8,
            V(coatL) * (1 + 0.5 * fbm(np.stack([u * 9, v * 10, u * 0], 1), 3, 5)[:, None]),
        ),
        fold=lambda u, v: 0.017 * (v + 0.1) * np.sin(u * 6.6 + 1),
        length=lambda u: 1.0 - 0.26 * np.exp(-(((u - 1.5) / 0.55) ** 2)),
        u0=-0.42,
        u1=3.42,
        out=[0, 0, -1],
        th=0.009,
    )
)
bpz = [
    V([0, 1.735 + dy, -0.150]),
    V([0, 1.63 + dy, -0.185]),
    V([0, 1.50 + dy, -0.215]),
    V([0, 1.37 + dy, -0.235]),
    V([0, 1.24 + dy, -0.245]),
]
cl.chain('b', 'head', bpz, 'braid')
c = Part('coleta', 0.0085, 1300)
for j in range(22):
    t = j / 21 * 3.999
    i = int(t)
    q = bpz[i] + (bpz[i + 1] - bpz[i]) * (t - i)
    r = 0.026 * (1 - 0.55 * (j / 21) ** 1.6)
    c.add(
        ell(q + V([(-1) ** j * 0.008, 0, 0]), [r, 0.019, r * 0.8], (0, 0, (-1) ** j * 0.6)),
        f'b{i}',
        V(hair) * rng.uniform(0.8, 1.2),
        0.004,
        0.62,
    )
c.add(torus([0, 1.30 + dy, -0.241], 0.018, 0.006), 'b3', gold, 0.002, 0.4, 0.6)
cps.append(c)
# ---- baston: fresno retorcido, corona de oro abierta y cristal
w = Part('staff', 0.0076, 2300)
wood = [0.13, 0.085, 0.055]
w.add(
    curve(
        [
            [0, 0, -0.92],
            [0.010, 0.004, -0.55],
            [-0.006, 0.006, -0.2],
            [0, 0, 0.1],
            [0.008, -0.004, 0.42],
            [0, 0, 0.66],
        ],
        [0.0125, 0.0165, 0.0170, 0.0165, 0.0175, 0.022],
    ),
    'w',
    wood,
    0.004,
    0.75,
)
for ph in (0, 3.14):
    w.add(
        curve(
            [
                [0.0185 * np.cos(z * 13 + ph), 0.0185 * np.sin(z * 13 + ph), z]
                for z in np.linspace(-0.62, 0.60, 26)
            ],
            [0.0062] * 26,
        ),
        'w',
        V(wood) * 1.7,
        0.004,
        0.7,
    )
for z in (-0.90, -0.12, 0.13, 0.62):
    w.add(torus([0, 0, z], 0.022, 0.0075, (1.57, 0, 0)), 'w', gold, 0.002, 0.35, 0.7)
for i in range(9):
    w.add(torus([0, 0, -0.095 + 0.024 * i], 0.0185, 0.006, (1.57, 0, 0)), 'w', lea, 0.002, 0.9)
for i in range(3):
    a = i / 3 * 2 * np.pi + 0.5
    ca, sa = np.cos(a), np.sin(a)
    w.add(
        curve(
            [
                [0.014 * ca, 0.014 * sa, 0.62],
                [0.080 * ca, 0.080 * sa, 0.70],
                [0.105 * ca, 0.105 * sa, 0.82],
                [0.070 * ca, 0.070 * sa, 0.94],
                [0.022 * ca, 0.022 * sa, 1.02],
            ],
            [0.016, 0.0145, 0.0125, 0.0095, 0.003],
        ),
        'w',
        gold,
        0.006,
        0.35,
        0.7,
    ).add(
        cone([0.103 * ca, 0.103 * sa, 0.80], [0.150 * ca, 0.150 * sa, 0.86], 0.010, 0.002),
        'w',
        gold,
        0.005,
        0.35,
        0.7,
    )
w.add(cone([0, 0, 0.72], [0, 0, 0.82], 0.012, 0.046), 'w', ice, 0.004, 0.15, 0, 1).add(
    cone([0, 0, 0.82], [0, 0, 0.95], 0.046, 0.006), 'w', ice, 0.004, 0.15, 0, 1
)
w.paint(
    lambda p, n, C, X: (
        np.where(
            X[:, 2:3] > 0.5,
            C * (0.55 + 1.1 * np.abs(n[:, :1])),
            C * (1 + 0.5 * fbm(p * V([60, 60, 18]), 3, 11)[:, None]),
        ),
        X,
    )
)
import sculpt

sculpt.SKINS = [skin]
if __name__ == '__main__':
    export_class('mago', [b, h, l, r_], cl, cps, J, [w])
    import hands

    a = dict(skin=skin, k=0.95, thin=0.92, dirt=0.05, vein=0.5, fore=0.05)
    hands.write('src/data/mago-data.js', J, dict(a, rho=0.0170), dict(a, rho=0.0170, alpha=0.0))
