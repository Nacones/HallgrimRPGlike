"""Esculpe a HALLGRIM (cuerpo, runas, cuero, metal, pieles, pelo) y la tela simulada (faldon, piel trasera, trenza).
Uso: python3 tools/models/hero_build.py   ->  src/data/guerrero-data.js (HERO, CLOTH, REST_HERO, CHAINS)"""

import sys, os

sys.path.insert(0, os.path.dirname(__file__))
from sculpt import *

rng = np.random.default_rng(7)
J = dict(
    hips=[0, 1.0, 0],
    spine=[0, 1.13, 0],
    chest=[0, 1.34, 0],
    neck=[0, 1.63, 0.01],
    head=[0, 1.71, 0.035],
)
for s, g in (('R', -1), ('L', 1)):
    J['sh' + s] = [g * 0.07, 1.56, 0]
    J['ua' + s] = [g * 0.258, 1.545, -0.01]
    J['la' + s] = [g * 0.492, 1.312, -0.02]
    J['ha' + s] = [g * 0.69, 1.114, 0]
    J['ul' + s] = [g * 0.125, 0.95, 0]
    J['ll' + s] = [g * 0.185, 0.52, 0.015]
    J['ft' + s] = [g * 0.215, 0.1, -0.015]
B = [
    'hips',
    'spine',
    'chest',
    'neck',
    'head',
    'shR',
    'uaR',
    'laR',
    'haR',
    'shL',
    'uaL',
    'laL',
    'haL',
    'ulR',
    'llR',
    'ftR',
    'ulL',
    'llL',
    'ftL',
]
S = (('R', -1), ('L', 1))
nz = lambda v: V(v) / max(np.linalg.norm(v), 1e-9)


def seg(a, b, t, o=(0, 0, 0)):
    return V(J[a]) * (1 - t) + V(J[b]) * t + V(o)


skin = [0.52, 0.325, 0.23]
skinD = [0.30, 0.15, 0.10]
pants = [0.035, 0.034, 0.038]
scar = [0.5, 0.27, 0.22]
lea = [0.075, 0.04, 0.022]
leaD = [0.035, 0.02, 0.013]
leaL = [0.17, 0.09, 0.042]
iron = [0.34, 0.35, 0.37]
ironD = [0.12, 0.12, 0.13]
bronze = [0.42, 0.25, 0.10]
furc = [0.27, 0.265, 0.265]
furD = [0.085, 0.08, 0.08]
hairc = [0.34, 0.175, 0.065]
hairD = [0.15, 0.07, 0.028]

# ---------------- CUERPO
b = Part('body', 0.0125, 5900)
b.add(ell([0, 1.0, 0], [0.165, 0.13, 0.125]), 'hips', pants, 0.05).add(
    ell([0, 1.16, 0], [0.158, 0.17, 0.112]), 'spine', skin, 0.06
)
b.add(ell([0, 1.405, -0.012], [0.235, 0.205, 0.15]), 'chest', skin, 0.06)
b.add(cone([0, 1.55, -0.02], J['head'], 0.095, 0.08), 'neck', skin, 0.05)
for s, g in S:
    m = lambda x, y, z: [g * x, y, z]
    b.add(
        ell(m(0.108, 1.452, 0.108), [0.130, 0.090, 0.060], (0.12, g * 0.35, g * 0.12)),
        'chest',
        skin,
        0.034,
    )  # pectoral
    b.add(
        ell(m(0.19, 1.36, -0.055), [0.075, 0.2, 0.095], (0, 0, g * -0.22)), 'chest', skin, 0.03
    )  # dorsal
    b.add(
        ell(m(0.09, 1.45, -0.12), [0.085, 0.13, 0.045], (0, g * 0.2, g * 0.2)), 'chest', skin, 0.022
    )  # escapula
    b.add(ell(m(0.045, 1.17, -0.095), [0.035, 0.17, 0.035]), 'spine', skin, 0.022)  # lumbares
    b.add(
        cone(m(0.205, 1.575, -0.025), m(0.045, 1.69, -0.025), 0.062, 0.052),
        {'chest': 0.7, 'sh' + s: 0.3},
        skin,
        0.045,
    )  # trapecio
    b.add(
        curve(
            [
                m(0.018, 1.562, 0.092),
                m(0.09, 1.578, 0.088),
                m(0.165, 1.592, 0.045),
                m(0.235, 1.600, -0.005),
            ],
            [0.015, 0.0125, 0.0125, 0.015],
        ),
        {'chest': 0.5, 'sh' + s: 0.5},
        skin,
        0.010,
    )  # clavicula
    b.add(
        curve(
            [m(0.068, 1.775, -0.012), m(0.052, 1.68, 0.035), m(0.018, 1.575, 0.078)],
            [0.019, 0.021, 0.013],
        ),
        {'neck': 0.7, 'chest': 0.3},
        skin,
        0.014,
    )  # esternocleidomastoideo
    b.add(
        cone(
            m(0.165, 1.475, 0.095),
            seg('ua' + s, 'la' + s, 0.2, m(-0.015, -0.01, 0.045)),
            0.05,
            0.03,
        ),
        {'chest': 0.55, 'ua' + s: 0.45},
        skin,
        0.03,
    )  # insercion del pectoral en el humero
    b.add(
        ell(m(0.255, 1.45, -0.075), [0.05, 0.085, 0.045], (0, 0, g * 0.35)),
        {'chest': 0.6, 'ua' + s: 0.4},
        skin,
        0.03,
    )  # redondo mayor / dorsal hacia el brazo
    for i in range(3):
        b.add(
            ell(m(0.046, 1.115 + 0.078 * i, 0.104 + 0.006 * i), [0.046, 0.036, 0.0225]),
            'spine' if i < 2 else 'chest',
            skin,
            0.020,
        )  # abdomen
    b.add(
        ell(m(0.128, 1.17, 0.06), [0.045, 0.12, 0.06], (0, 0, g * -0.15)), 'spine', skin, 0.034
    )  # oblicuo
    for i in range(3):
        b.add(
            ell(
                m(0.195 - 0.012 * i, 1.355 - 0.052 * i, 0.075),
                [0.034, 0.019, 0.045],
                (0, g * 0.5, g * 0.5),
            ),
            'chest',
            skin,
            0.022,
        )  # serrato
    b.add(
        ell(m(0.285, 1.535, -0.012), [0.098, 0.132, 0.102], (0, 0, g * 0.75)), 'ua' + s, skin, 0.040
    )  # deltoides
    b.add(cone(J['ua' + s], J['la' + s], 0.078, 0.062), 'ua' + s, skin, 0.05)
    b.add(
        ell(
            seg('ua' + s, 'la' + s, 0.58, m(-0.01, 0.012, 0.035)),
            [0.062, 0.115, 0.06],
            (0, 0, g * 0.785),
        ),
        'ua' + s,
        skin,
        0.018,
    )  # biceps
    b.add(
        ell(
            seg('ua' + s, 'la' + s, 0.52, m(0.012, 0.012, -0.04)),
            [0.062, 0.125, 0.056],
            (0, 0, g * 0.785),
        ),
        'ua' + s,
        skin,
        0.018,
    )  # triceps
    b.add(cone(J['la' + s], J['ha' + s], 0.064, 0.045), 'la' + s, skin, 0.03)
    b.add(
        ell(
            seg('la' + s, 'ha' + s, 0.24, m(0.012, 0.018, 0.014)),
            [0.064, 0.115, 0.062],
            (0, 0, g * 0.785),
        ),
        'la' + s,
        skin,
        0.02,
    )
    b.add(
        ell(
            seg('la' + s, 'ha' + s, 0.10, m(0.014, 0.03, 0.022)),
            [0.036, 0.10, 0.036],
            (0, 0, g * 0.785),
        ),
        {'la' + s: 0.7, 'ua' + s: 0.3},
        skin,
        0.02,
    )  # supinador largo
    b.add(
        ell(V(J['la' + s]) + V(m(-0.012, -0.004, -0.05)), [0.024, 0.028, 0.02]),
        {'la' + s: 0.6, 'ua' + s: 0.4},
        skin,
        0.018,
    )  # olecranon
    # piernas (pantalon oscuro)
    b.add(cone(J['ul' + s], J['ll' + s], 0.122, 0.078), 'ul' + s, pants, 0.05)
    b.add(
        ell(seg('ul' + s, 'll' + s, 0.45, m(0.02, 0, 0.045)), [0.078, 0.18, 0.075]),
        'ul' + s,
        pants,
        0.03,
    ).add(
        ell(seg('ul' + s, 'll' + s, 0.5, m(0, 0, -0.045)), [0.07, 0.17, 0.065]),
        'ul' + s,
        pants,
        0.03,
    )
    b.add(
        ell(m(0.185, 0.525, 0.05), [0.055, 0.06, 0.05]), {'ll' + s: 0.6, 'ul' + s: 0.4}, pants, 0.02
    )
    b.add(
        ell(m(0.09, 0.985, -0.085), [0.095, 0.105, 0.075]),
        {'hips': 0.75, 'ul' + s: 0.25},
        pants,
        0.03,
    )  # gluteo
    b.add(
        ell(m(0.140, 0.615, 0.052), [0.042, 0.07, 0.04], (0, 0, g * 0.15)), 'ul' + s, pants, 0.02
    ).add(ell(m(0.222, 0.66, 0.04), [0.042, 0.10, 0.045]), 'ul' + s, pants, 0.02)  # vastos
    b.add(
        ell(m(0.165, 0.385, -0.042), [0.042, 0.11, 0.05]), 'll' + s, pants, 0.02
    )  # gemelo interno
    b.add(cone(J['ll' + s], J['ft' + s], 0.076, 0.055), 'll' + s, pants, 0.03).add(
        ell(m(0.195, 0.38, -0.035), [0.066, 0.13, 0.066]), 'll' + s, pants, 0.02
    )
    # cara
    b.add(ell(m(0.048, 1.79, 0.098), [0.03, 0.02, 0.026]), 'head', skin, 0.014)  # pomulo
    b.add(
        cone(m(0.012, 1.843, 0.128), m(0.066, 1.85, 0.095), 0.0155, 0.014), 'head', skin, 0.008
    )  # ceja/arco
    b.add(
        ell(m(0.092, 1.80, 0.012), [0.014, 0.034, 0.022], (0, g * 0.3, 0)), 'head', skin, 0.006
    )  # oreja
b.add(ell([0, 1.825, 0.022], [0.086, 0.108, 0.108]), 'head', skin, 0.03).add(
    box([0, 1.745, 0.062], [0.056, 0.05, 0.052], (0.1, 0, 0), 0.03), 'head', skin, 0.03
)
b.add(
    curve([[0, 1.843, 0.128], [0, 1.81, 0.15], [0, 1.79, 0.158]], [0.012, 0.014, 0.0185]),
    'head',
    skin,
    0.012,
).add(cone([-0.016, 1.787, 0.142], [0.016, 1.787, 0.142], 0.013, 0.013), 'head', skin, 0.006)
for s, g in S:
    b.cut(ell([g * 0.036, 1.821, 0.126], [0.021, 0.014, 0.02]), 0.012, [0.10, 0.045, 0.035])
for s, g in S:
    b.add(
        ell([g * 0.036, 1.820, 0.108], [0.012, 0.0075, 0.012]),
        'head',
        [0.30, 0.42, 0.5],
        0.002,
        0.3,
    )


def bodypaint(p, n, C, X):
    k = fbm(p * 9, 3, 3)[:, None]
    C = C * (1 + 0.35 * k)
    sk = (C[:, 0] > 0.2)[:, None]
    low = np.clip((fbm(p * 22, 2, 9) - 0.12) * 3, 0, 1)[:, None]
    C = np.where(sk, C * (1 - 0.35 * low) + V([0.20, 0.12, 0.09]) * 0.35 * low, C)  # mugre
    for a, c, w in (
        ([0.05, 1.52, 0.2], [0.17, 1.40, 0.2], 0.008),
        ([0.06, 1.30, 0.2], [-0.06, 1.17, 0.2], 0.007),
        ([-0.02, 1.87, 0.15], [0.05, 1.80, 0.15], 0.005),
    ):
        a, c = V(a), V(c)
        h = np.clip(((p - a) @ (c - a)) / ((c - a) @ (c - a)), 0, 1)
        d = np.linalg.norm((p - a - h[:, None] * (c - a))[:, :2], axis=1)
        m = (np.exp(-((d / w) ** 2)) * (p[:, 2] > 0.05))[:, None]
        C = C * (1 - m) + V(scar) * m  # cicatrices
    X[:, 0] = np.where(sk[:, 0], 0.62, 0.9)
    return C, X


b.paint(bodypaint)

# ---------------- CUERO
l = Part('leather', 0.0115, 2700)
sq = (1, 1, 0.76)
for y, r, c in ((1.075, 0.182, lea), (1.045, 0.187, lea), (1.015, 0.190, lea)):
    l.add(torus([0, y, 0], r, 0.021, (0, 0, 0), sq), {'hips': 0.7, 'spine': 0.3}, c, 0.012)
l.add(
    torus([0, 1.085, 0], 0.186, 0.011, (0, 0, 0), sq), {'hips': 0.6, 'spine': 0.4}, leaL, 0.003
).add(torus([0, 1.0, 0], 0.198, 0.011, (0, 0, 0), sq), 'hips', leaL, 0.003)
l.add(cone([0, 1.0, 0], [0, 0.9, 0], 0.176, 0.19, (1, 1, 0.78)), 'hips', leaD, 0.02)


# tahali cruzado: hombro izq -> cadera der (frente y espalda)
def strap(pts, r, c, bone, k=0.004):
    for i in range(len(pts) - 1):
        l.add(cone(pts[i], pts[i + 1], r, r, (1, 1, 0.5)), bone[min(i, len(bone) - 1)], c, 0.012)


strap(
    [
        [0.19, 1.60, 0.055],
        [0.13, 1.52, 0.158],
        [0.03, 1.41, 0.186],
        [-0.06, 1.29, 0.165],
        [-0.13, 1.16, 0.128],
        [-0.165, 1.08, 0.09],
    ],
    0.032,
    lea,
    ['chest', 'chest', 'chest', 'spine', 'spine'],
)
strap(
    [
        [0.19, 1.60, -0.06],
        [0.12, 1.50, -0.155],
        [0.0, 1.38, -0.168],
        [-0.10, 1.24, -0.14],
        [-0.165, 1.09, -0.09],
    ],
    0.032,
    lea,
    ['chest', 'chest', 'chest', 'spine'],
)
for s, g in S:
    m = lambda x, y, z: [g * x, y, z]
    # brazales de cuero
    a, c = seg('la' + s, 'ha' + s, 0.30), seg('la' + s, 'ha' + s, 0.93)
    l.add(cone(a, c, 0.079, 0.061), 'la' + s, lea, 0.01)
    for t in (0.34, 0.88):
        l.add(
            ell(
                seg('la' + s, 'ha' + s, t),
                [0.088 - 0.022 * (t > 0.5), 0.015, 0.088 - 0.022 * (t > 0.5)],
                (0, 0, g * 0.785),
            ),
            'la' + s,
            leaL,
            0.004,
        )
    # botas
    l.add(cone(m(0.193, 0.40, -0.005), m(0.215, 0.12, -0.015), 0.09, 0.068), 'll' + s, lea, 0.02)
    l.add(
        cone(m(0.215, 0.10, -0.03), m(0.217, 0.085, 0.05), 0.066, 0.062), 'ft' + s, lea, 0.03
    ).add(ell(m(0.223, 0.055, 0.12), [0.066, 0.053, 0.10]), 'ft' + s, lea, 0.03)
    l.add(
        box(m(0.220, 0.018, 0.055), [0.066, 0.018, 0.155], (0, 0, 0), 0.012), 'ft' + s, leaD, 0.004
    )
    for y0, y1 in ((0.33, 0.27), (0.25, 0.31), (0.20, 0.15)):
        l.add(
            torus(
                m(0.232 - 0.095 * (y0 + y1) / 2, (y0 + y1) / 2, -0.012),
                0.082 - (y0 < 0.24) * 0.008,
                0.0115,
                ((y0 - y1) * 2.4, 0, 0),
            ),
            'll' + s,
            leaL,
            0.003,
        )
    l.add(torus(m(0.217, 0.105, 0.03), 0.068, 0.012, (0.9, 0, 0)), 'ft' + s, leaL, 0.004)
    # musleras
    l.add(ell(m(0.185, 0.80, 0.03), [0.075, 0.13, 0.10], (0, 0, g * -0.05)), 'ul' + s, leaD, 0.02)
    l.add(torus(m(0.160, 0.70, 0.004), 0.105, 0.011, (0, 0, g * 0.05)), 'ul' + s, leaL, 0.004)
l.add(ell([0.205, 0.985, 0.09], [0.05, 0.055, 0.035], (0, 0.5, 0)), 'hips', leaL, 0.006).add(
    ell([-0.20, 0.985, -0.07], [0.045, 0.06, 0.04], (0, 0.5, 0)), 'hips', leaL, 0.006
)


def leapaint(p, n, C, X):
    k = fbm(p * V([26, 12, 26]), 3, 5)[:, None]
    C = C * (1 + 0.6 * k)
    edge = np.clip((fbm(p * 40, 2, 8) - 0.18) * 4, 0, 1)[:, None]
    C = C * (1 - 0.5 * edge) + V([0.24, 0.14, 0.075]) * 0.5 * edge
    X[:, 0] = np.clip(0.62 + 0.4 * k[:, 0], 0.35, 0.95)
    return C, X


l.paint(leapaint)

# ---------------- METAL
mt = Part('metal', 0.009, 1700)
mt.add(ell([0, 1.045, 0.158], [0.074, 0.074, 0.024]), 'hips', iron, 0.004, 0.42, 0.55).cut(
    torus([0, 1.045, 0.178], 0.045, 0.011, (1.57, 0, 0)), 0.004, ironD
)
mt.add(ell([0, 1.045, 0.176], [0.026, 0.026, 0.02]), 'hips', bronze, 0.004, 0.4, 0.6)
for a in (0.62, 0.95, 1.3, 1.75, 2.2, 2.65, -0.62, -0.95, -1.3, -1.75, -2.2, -2.65, 3.14159):
    mt.add(
        ell([np.sin(a) * 0.21, 1.045, np.cos(a) * 0.16], [0.021, 0.024, 0.021]),
        'hips',
        iron,
        0.002,
        0.42,
        0.55,
    )
mt.add(torus([0.028, 1.41, 0.198], 0.037, 0.0105, (1.5, 0, 0.0)), 'chest', iron, 0.003, 0.4, 0.6)
for s, g in S:
    m = lambda x, y, z: [g * x, y, z]
    d = nz(V(J['ha' + s]) - V(J['la' + s]))
    o = V([-d[1], d[0], 0]) * g  # o = dorso del antebrazo
    for z, r in ((0, 0), (0.045, 0.7), (-0.045, -0.7)):
        a = seg('la' + s, 'ha' + s, 0.36) + o * (0.072 - abs(z) * 0.5) + V([0, 0, z])
        c = seg('la' + s, 'ha' + s, 0.86) + o * (0.058 - abs(z) * 0.5) + V([0, 0, z * 0.8])
        mt.add(cone(a, c, 0.024, 0.019), 'la' + s, iron, 0.004, 0.42, 0.55)
    for t, r in ((0.42, 0.082), (0.62, 0.075), (0.82, 0.067)):
        mt.add(
            torus(seg('la' + s, 'ha' + s, t), r, 0.0095, (0, 0, g * 0.785)),
            'la' + s,
            ironD,
            0.004,
            0.5,
            0.5,
        )
    mt.add(ell(m(0.225, 0.052, 0.175), [0.062, 0.046, 0.052]), 'ft' + s, ironD, 0.006, 0.5, 0.5)
    mt.add(
        ell(m(0.187, 0.545, 0.088), [0.058, 0.075, 0.028], (-0.1, 0, 0)),
        {'ll' + s: 0.7, 'ul' + s: 0.3},
        iron,
        0.006,
        0.45,
        0.5,
    ).add(
        cone(m(0.182, 0.59, 0.112), m(0.192, 0.50, 0.112), 0.011, 0.011),
        {'ll' + s: 0.7, 'ul' + s: 0.3},
        ironD,
        0.004,
        0.5,
        0.5,
    )
# placa de hierro del hombro izq. (bajo la piel) y media hombrera derecha pequena
mt.add(
    ell([0.318, 1.535, 0.0], [0.115, 0.075, 0.125], (0, 0, -0.75)), 'uaL', ironD, 0.006, 0.5, 0.5
).add(torus([0.358, 1.50, 0.0], 0.105, 0.011, (0, 0, -0.75)), 'uaL', iron, 0.004, 0.42, 0.55)
# anillas de la barba
BRA = [
    [(-0.045, 1.665, 0.150), (-0.056, 1.60, 0.176), (-0.052, 1.53, 0.196), (-0.05, 1.475, 0.202)],
    [(0.045, 1.665, 0.150), (0.056, 1.60, 0.176), (0.052, 1.53, 0.196), (0.05, 1.475, 0.202)],
]
for br in BRA:
    mt.add(torus(br[2], 0.0215, 0.0085, (0.2, 0, 0)), 'head', bronze, 0.002, 0.35, 0.7).add(
        torus([br[1][0], 1.615, 0.17], 0.024, 0.0085, (0.3, 0, 0)), 'head', iron, 0.002, 0.4, 0.6
    )


def metpaint(p, n, C, X):
    k = fbm(p * 30, 3, 11)
    r = np.clip((fbm(p * 13, 3, 21) - 0.05) * 3.2, 0, 1)[:, None] * (X[:, 1:2] > 0.3)
    C = C * (1 + 0.5 * k[:, None])
    C = C * (1 - 0.6 * r) + V([0.16, 0.055, 0.022]) * 0.6 * r
    X[:, 1] *= 1 - 0.6 * r[:, 0]
    X[:, 0] = np.clip(X[:, 0] + 0.3 * r[:, 0], 0, 1)
    return C, X


mt.paint(metpaint)

# ---------------- PIELES: mechones
f = Part('fur', 0.0105, 2900)


def lock(P, base, dirv, L, r, bone, col, droop=0.5, k=0.006, rnd=0.25):
    d = nz(dirv)
    q = V(base)
    pts = [q - d * 0.02]
    n = 3
    for i in range(n):
        d = nz(d + V([0, -droop * 0.45, 0]) + rng.normal(0, rnd * 0.25, 3))
        q = q + d * L / n
        pts.append(q)
    P.add(curve(pts, [r, r * 0.95, r * 0.62, 0.0045]), bone, col, k, 0.95)


def pelt(P, c, rad, N, L, r, bone, flow, sel, rot=(0, 0, 0), droop=0.6, col=furc):
    """mechones sobre un elipsoide, peinados segun flow"""
    c, rad, R = V(c), V(rad), rotm(rot)
    ph = np.pi * (3 - 5**0.5)
    for i in range(N):
        y = 1 - 2 * (i + 0.5) / N
        q = np.sqrt(1 - y * y)
        a = ph * i
        n = V([np.cos(a) * q, y, np.sin(a) * q])
        w = R @ (n * rad) + c
        nn = nz(R @ (n / rad))
        if not sel(w, nn):
            continue
        t = V(flow)
        t = t - nn * (t @ nn)
        cc = V(col) * rng.uniform(0.65, 1.25)
        lock(
            P,
            w,
            nz(t + nn * 0.55 + rng.normal(0, 0.18, 3)),
            L * rng.uniform(0.8, 1.25),
            r * rng.uniform(0.8, 1.2),
            bone,
            cc,
            droop,
        )


# gran hombrera de lobo (hombro izquierdo)
f.add(
    ell([0.308, 1.572, -0.005], [0.135, 0.10, 0.145], (0, 0, -0.6)),
    {'uaL': 0.65, 'shL': 0.35},
    furD,
    0.02,
    0.95,
)
pelt(
    f,
    [0.308, 1.572, -0.005],
    [0.138, 0.105, 0.15],
    96,
    0.115,
    0.027,
    {'uaL': 0.65, 'shL': 0.35},
    [0.75, -0.75, 0],
    lambda w, n: n[1] > -0.25 and w[0] > 0.19,
    (0, 0, -0.6),
)
# cuello y espalda alta
f.add(
    curve(
        [
            [0.21, 1.635, 0.075],
            [0.19, 1.655, -0.04],
            [0.08, 1.655, -0.12],
            [-0.08, 1.64, -0.125],
            [-0.19, 1.61, -0.075],
        ],
        [0.05, 0.066, 0.062, 0.056, 0.036],
    ),
    'chest',
    furD,
    0.03,
    0.95,
)
for t in np.linspace(0, 1, 30):
    a = np.array(
        [
            [0.22, 1.65, 0.085],
            [0.20, 1.69, -0.04],
            [0.09, 1.695, -0.13],
            [-0.08, 1.675, -0.14],
            [-0.20, 1.63, -0.08],
        ]
    )
    x = t * 4
    i = min(int(x), 3)
    w = a[i] + (a[i + 1] - a[i]) * (x - i)
    for q in range(2):
        out = nz([w[0] * 0.8, 0.25 - q * 0.6, w[2] * 1.6 - 0.05])
        lock(
            f,
            w - V([0, 0.02 + 0.035 * q, 0]) + out * 0.012,
            out + V([0, -0.4, 0]),
            0.10 * rng.uniform(0.8, 1.3),
            0.024,
            'chest',
            V(furc) * rng.uniform(0.6, 1.2),
            0.9,
        )
# hocico/orejas del pellejo: dos colmillos-hueso como broche
f.add(
    curve([[0.235, 1.60, 0.10], [0.215, 1.555, 0.15], [0.18, 1.52, 0.172]], [0.017, 0.013, 0.004]),
    'chest',
    [0.55, 0.5, 0.4],
    0.002,
    0.5,
).add(
    curve([[0.265, 1.585, 0.10], [0.258, 1.53, 0.145], [0.23, 1.49, 0.16]], [0.015, 0.012, 0.004]),
    'chest',
    [0.55, 0.5, 0.4],
    0.002,
    0.5,
)
for s, g in S:  # vueltas de piel en botas y brazal izq.
    f.add(torus([g * 0.192, 0.415, -0.01], 0.082, 0.03), 'll' + s, furD, 0.01, 0.95)
    for i in range(17):
        a = i / 17 * 6.283
        n = V([np.sin(a), 0, np.cos(a)])
        lock(
            f,
            V([g * 0.192, 0.435, -0.01]) + n * 0.088,
            n * 0.7 + V([0, -0.45, 0]),
            0.095 * rng.uniform(0.8, 1.2),
            0.022,
            'll' + s,
            V(furc) * rng.uniform(0.55, 1.05),
            0.8,
        )


def furpaint(p, n, C, X):
    st = fbm(p * V([70, 16, 70]), 3, 4)[:, None]
    C = C * (1 + 0.9 * st)
    tip = np.clip((n[:, 1:2] + 0.1) * 0.9, 0, 1)
    bone = C[:, 0:1] > 0.4
    C = np.where(bone, C, C * (0.72 + 0.75 * tip))
    X[:, 0] = 0.95
    return C, X


f.paint(furpaint)

# ---------------- PELO
h = Part('hair', 0.0085, 2050)
h.add(ell([0, 1.852, 0.0], [0.088, 0.09, 0.105]), 'head', hairD, 0.01, 0.8)
for i in range(13):  # melena peinada hacia atras, lados rapados
    x = (i - 6) / 6 * 0.07
    t = 1 - abs(i - 6) / 8
    h.add(
        curve(
            [
                [x * 0.75, 1.905 + 0.012 * t - x * x * 6, 0.112 - 0.02 * abs(x) * 10],
                [x * 1.02, 1.955 - x * x * 9, 0.05],
                [x * 1.0, 1.958 - x * x * 9, -0.03],
                [x * 0.6, 1.91 - x * x * 5, -0.10],
                [x * 0.25, 1.865, -0.128],
            ],
            [0.011, 0.0165, 0.0165, 0.0155, 0.013],
        ),
        'head',
        V(hairc) * rng.uniform(0.75, 1.25),
        0.005,
        0.75,
    )
h.add(ell([0, 1.862, -0.135], [0.036, 0.036, 0.034]), 'head', hairc, 0.01, 0.75)
for s, g in S:
    h.add(
        curve(
            [[g * 0.010, 1.855, 0.143], [g * 0.045, 1.861, 0.130], [g * 0.076, 1.848, 0.092]],
            [0.0085, 0.0105, 0.006],
        ),
        'head',
        hairD,
        0.004,
        0.8,
    )  # ceja
    h.add(
        curve(
            [
                [g * 0.006, 1.777, 0.158],
                [g * 0.04, 1.768, 0.142],
                [g * 0.068, 1.735, 0.115],
                [g * 0.078, 1.68, 0.11],
            ],
            [0.011, 0.0155, 0.0145, 0.006],
        ),
        'head',
        hairc,
        0.006,
        0.75,
    )  # bigote
    h.add(
        curve(
            [[g * 0.086, 1.82, 0.03], [g * 0.087, 1.765, 0.045], [g * 0.072, 1.715, 0.07]],
            [0.013, 0.021, 0.024],
        ),
        'head',
        hairc,
        0.012,
        0.8,
    )  # patilla
h.add(ell([0, 1.705, 0.09], [0.074, 0.052, 0.058]), 'head', hairc, 0.02, 0.8).add(
    ell([0, 1.65, 0.118], [0.064, 0.075, 0.045], (-0.3, 0, 0)), 'head', hairc, 0.02, 0.8
)
for i in range(24):  # mechones de barba
    a = (i % 8 - 3.5) / 3.5
    row = i // 8
    x = a * (0.074 - 0.012 * row)
    L = 0.085 + 0.09 * (1 - abs(a)) + 0.03 * row
    y = 1.715 - 0.028 * row
    z = 0.095 + 0.035 * row * 0.7 + 0.045 * (1 - a * a)
    h.add(
        curve(
            [
                [x, y, z],
                [x * 1.02, y - L * 0.5, z + 0.03],
                [x * 0.62, y - L, z + 0.045 + 0.03 * (1 - abs(a))],
            ],
            [0.0165, 0.0165, 0.005],
        ),
        'head',
        V(hairc) * rng.uniform(0.65, 1.3),
        0.006,
        0.78,
    )
for br in BRA:  # trenzas de barba
    P_ = np.array(br)
    tt = np.linspace(0, 1, 9)
    for j, t in enumerate(tt):
        x = t * 3
        i = min(int(x), 2)
        c = P_[i] + (P_[i + 1] - P_[i]) * (x - i)
        h.add(
            ell(
                c + V([(-1) ** j * 0.0055, 0, 0]),
                [0.0195 - 0.006 * t, 0.0165, 0.0175 - 0.005 * t],
                (0, 0, (-1) ** j * 0.6),
            ),
            'head',
            hairc,
            0.004,
            0.75,
        )


def hairpaint(p, n, C, X):
    st = fbm(p * V([95, 14, 60]), 3, 14)[:, None]
    C = C * (1 + 1.1 * st) * (0.8 + 0.4 * np.clip(n[:, 1:2] + 0.2, 0, 1))
    X[:, 0] = np.clip(0.72 + 0.3 * st[:, 0], 0.4, 1)
    return C, X


h.paint(hairpaint)


# ---------------- oclusion cruzada entre partes
def occ(others, amt=0.42):
    def fn(p, n, C, X):
        o = np.ones(len(p), np.float32)
        for q in others:
            lo = np.min([z[1].bb[0] for z in q.ops if z[0] == '+'], 0) - 0.12
            hi = np.max([z[1].bb[1] for z in q.ops if z[0] == '+'], 0) + 0.12
            m = np.all((p > lo) & (p < hi), 1)
            if m.any():
                for hh in (0.025, 0.06, 0.11):
                    o[m] -= np.clip((hh - q.sdf(p[m] + n[m] * hh)) / hh, 0, 1) * amt
        return C * np.clip(o, 0.3, 1)[:, None], X

    return fn


b.paint(occ([l, f, h]))
l.paint(occ([f], 0.3))
f.paint(occ([h], 0.25))
mt.paint(occ([f], 0.3))


# ---------------- RUNAS: cintas proyectadas sobre la piel
class Runes:
    name = 'runes'

    def __init__(s, host, strokes, w=0.0085, off=0.0045):
        s.h, s.st, s.w, s.o = host, strokes, w, off

    def proj(s, p):
        e = 0.004
        for _ in range(7):
            d = s.h.sdf(p)
            g = np.stack([s.h.sdf(p + V(a) * e) - s.h.sdf(p - V(a) * e) for a in np.eye(3)], 1)
            g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)
            p = p - g * np.clip(d, -0.05, 0.05)[:, None] * 0.9
        return p.astype(np.float32), g

    def mesh(s, bones, J=None):
        vs, ns, fs = [], [], []
        n0 = 0
        for pts, w in s.st:
            pts = np.array(pts, np.float32)
            q = []
            for i in range(len(pts) - 1):
                k = max(2, int(np.linalg.norm(pts[i + 1] - pts[i]) / 0.02))
                q += [
                    pts[i] + (pts[i + 1] - pts[i]) * t
                    for t in np.linspace(0, 1, k, endpoint=i == len(pts) - 2)
                ]
            p, g = s.proj(V(q))
            t = np.gradient(p, axis=0)
            side = np.cross(t, g)
            side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
            ta = np.ones(len(p))
            ta[0] = ta[-1] = 0.45
            hw = (w * ta)[:, None]
            for o in (-1, 1):
                vs.append(p + side * hw * o + g * s.o)
                ns.append(g)
            m = len(p)
            for i in range(m - 1):
                a, b_, c, d = n0 + i, n0 + i + 1, n0 + m + i, n0 + m + i + 1
                fs += [[a, c, b_], [b_, c, d]]
            n0 += 2 * m
        v = np.concatenate(vs).astype(np.float32)
        n = np.concatenate(ns).astype(np.float32)
        f_ = np.array(fs, np.int32)
        fn = np.cross(v[f_[:, 1]] - v[f_[:, 0]], v[f_[:, 2]] - v[f_[:, 0]])
        bad = (fn * n[f_[:, 0]]).sum(1) < 0
        f_[bad] = f_[bad][:, ::-1]
        W = np.zeros((len(v), len(bones)), np.float32)
        for op, fc, bone, col, k, ro, me, em in s.h.ops:
            if op != '+':
                continue
            w = np.exp(-np.maximum(fc(v), 0) / max(k * 0.5, 0.004)) + 1e-9
            for bb, bw in bone.items() if isinstance(bone, dict) else [(bone, 1)]:
                W[:, bones.index(bb)] += w * bw
        if getattr(s.h, '_last', None):  # la pintura se deforma igual que la piel que tiene debajo
            hv, hW = s.h._last
            for i in range(len(v)):
                d = ((hv - v[i]) ** 2).sum(1)
                q = np.argpartition(d, 6)[:6]
                ww = 1 / (d[q] + 1e-6)
                W[i] = (hW[q] * ww[:, None]).sum(0) / ww.sum()
        return (
            v,
            n,
            f_,
            W,
            np.tile(V([0.10, 0.30, 0.42]), (len(v), 1)),
            np.tile(V([0.5, 0, 1]), (len(v), 1)),
        )


def armring(t0, zig, s='R', n=16, w=0.0075, r=0.11, a0=-0.95, a1=4.09):
    a, b_ = V(J['ua' + s]), V(J['la' + s])
    d = nz(b_ - a)
    u = V([0, 0, 1])
    v = np.cross(d, u)
    out = []
    for i in range(n + 1):
        th = a0 + (a1 - a0) * i / n
        out.append(a + (b_ - a) * (t0 + zig * (i % 2)) + (u * np.cos(th) + v * np.sin(th)) * r)
    return (out, w)


def glyph(o, ux, uy, lines, sc, w=0.0085):
    o, ux, uy = V(o), nz(ux), nz(uy)
    return [([o + ux * x * sc + uy * y * sc for x, y in ln], w) for ln in lines]


G1 = [
    [(0, -1), (0, 1)],
    [(-0.6, 0.15), (0, 0.75), (0.6, 0.15)],
    [(-0.6, -0.55), (0, 0.05), (0.6, -0.55)],
]
G2 = [[(-0.45, -1), (-0.45, 1), (0.5, 0.25), (-0.45, -0.2)], [(-0.1, -0.05), (0.55, -1)]]
G3 = [[(0, -1), (0, 1)], [(-0.5, 0.6), (0.5, -0.1)], [(-0.5, -0.1), (0.5, -0.8)]]
st = [armring(0.62, 0), armring(0.70, 0.09, n=14), armring(0.88, 0)]
ua = V(J['uaR'])
dA = nz(V(J['laR']) - ua)
st += (
    glyph(ua + V([-0.10, 0.04, 0.12]), [-0.7, -0.1, -0.6], -dA, G1, 0.075, 0.0095)
    + glyph(ua + V([-0.16, 0.09, 0.0]), [0, 0, -1], -dA, G3, 0.075, 0.0095)
    + glyph(ua + V([-0.08, 0.05, -0.13]), [0.7, 0, -0.6], -dA, G2, 0.07, 0.0095)
)
st += glyph([-0.125, 1.465, 0.25], [1, 0, 0], [0, 1, 0], G1, 0.068, 0.0095)
st += [
    (
        [
            [-0.225, 1.40, 0.2],
            [-0.16, 1.375, 0.25],
            [-0.09, 1.365, 0.25],
            [-0.025, 1.40, 0.25],
            [-0.005, 1.52, 0.25],
        ],
        0.008,
    ),
    ([[-0.24, 1.56, 0.12], [-0.15, 1.575, 0.2], [-0.06, 1.55, 0.2], [-0.012, 1.56, 0.2]], 0.008),
]
st += glyph([-0.09, 1.46, -0.25], [-1, 0, 0], [0, 1, 0], G3, 0.09, 0.0095) + glyph(
    [0.07, 1.40, -0.25], [-1, 0, 0], [0, 1, 0], G2, 0.075, 0.009
)
run = Runes(b, st)

# ---------------- TELA SIMULADA (huesos propios; ver CHAINS)
CH_ = []
CB = []


def chain(name, parent, pts, kind, rad=0.0):
    CH_.append(
        dict(n=name, p=parent, pts=[[round(float(x), 4) for x in q] for q in pts], kind=kind)
    )
    CB.extend(f'{name}{i}' for i in range(len(pts) - 1))


c = Part('cloth', 0.0115, 2900)
K = [
    (0, 0.075, 0.44, 't'),
    (0.62, 0.058, 0.36, 'l'),
    (-0.62, 0.058, 0.36, 'l'),
    (1.2, 0.062, 0.40, 'f'),
    (-1.2, 0.062, 0.40, 'l'),
    (1.8, 0.062, 0.40, 'l'),
    (-1.8, 0.062, 0.40, 'f'),
    (2.45, 0.07, 0.44, 'f'),
    (-2.45, 0.07, 0.44, 'f'),
    (3.1416, 0.07, 0.48, 'f'),
]
for i, (a, w, L, kd) in enumerate(K):
    n = V([np.sin(a), 0, np.cos(a)])
    top = V([np.sin(a) * 0.2, 1.0, np.cos(a) * 0.158])
    pts = [top + n * (0.012 + 0.05 * t**0.8) + V([0, -L * t, 0]) for t in (0, 0.34, 0.67, 1)]
    chain(f'k{i}_', 'hips', pts, 'skirt')
    tn = V([np.cos(a), 0, -np.sin(a)])
    for j in range(3):
        m = (pts[j] + pts[j + 1]) / 2
        ln = np.linalg.norm(pts[j + 1] - pts[j])
        col = V(leaL if kd == 't' else lea) * rng.uniform(0.8, 1.3) if kd != 'f' else V(furD) * 1.1
        # caja orientada
        ax = np.stack([tn, nz(pts[j] - pts[j + 1]), nz(np.cross(tn, nz(pts[j] - pts[j + 1])))], 1)
        hs = V([w * (1 - 0.06 * j), ln * 0.56, 0.0125])

        def ob(p, ax=ax, hs=hs, m=m):
            q = np.abs((p - m) @ ax) - (hs - 0.008)
            return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - 0.008

        rr = np.linalg.norm(hs)
        ob.bb = (m - rr, m + rr)
        c.add(ob, f'k{i}_{j}', col, 0.022, 0.75)
        if kd == 'f':
            for q in range(7):
                x = (q % 4 - 1.5) / 1.5 if q < 4 else (q - 5) / 1.3
                y = 0.35 - 0.55 * (q >= 4)
                lock(
                    c,
                    m + tn * x * w * 0.85 + V([0, ln * y, 0]) + n * 0.012,
                    n * 0.35 + V([0, -1, 0]) + tn * x * 0.25,
                    0.12,
                    0.021,
                    f'k{i}_{j}',
                    V(furc) * rng.uniform(0.5, 1.1),
                    0.3,
                )
        elif j < 2 or kd == 't':
            if kd == 'l':
                c.add(
                    ell(m + n * 0.014, [0.014, 0.014, 0.014]), f'k{i}_{j}', iron, 0.002, 0.45, 0.5
                )
    if kd == 'l':
        c.add(
            ell(pts[3] + V([0, 0.01, 0]) + n * 0.004, [0.03, 0.022, 0.02]),
            f'k{i}_2',
            ironD,
            0.004,
            0.5,
            0.5,
        )
    if kd == 't':
        for y0 in (0.95, 0.80, 0.655):
            c.add(
                torus([0, y0 - 0.03, 0.187 + 0.0 + (0.95 - y0) * 0.13], 0.03, 0.007, (1.57, 0, 0)),
                f'k{i}_{0 if y0 > 0.9 else 1 if y0 > 0.7 else 2}',
                iron,
                0.002,
                0.45,
                0.5,
            )
        c.add(
            cone([-0.07, 0.575, 0.226], [0.07, 0.575, 0.226], 0.013, 0.013),
            f'k{i}_2',
            iron,
            0.003,
            0.45,
            0.5,
        )
# piel trasera: 3 columnas
CX = [0.21, 0.055, -0.10]
for i, x in enumerate(CX):
    L = [0.62, 0.70, 0.52][i]
    z0 = -0.165 - 0.03 * (i == 1)
    pts = [
        V([x, 1.60 - 0.02 * i, z0]),
        V([x * 1.04, 1.60 - 0.02 * i - L * 0.33, z0 - 0.055]),
        V([x * 1.07, 1.60 - 0.02 * i - L * 0.67, z0 - 0.075]),
        V([x * 1.1, 1.60 - 0.02 * i - L, z0 - 0.085]),
    ]
    chain(f'c{i}_', 'chest', pts, 'cape')
    for j in range(3):
        c.add(
            cone(pts[j], pts[j + 1], 0.086, 0.084, (1, 1, 0.2)),
            f'c{i}_{j}',
            V(furD) * 1.1,
            0.05,
            0.95,
        )
        for q in range(8):
            u = rng.uniform(-1, 1) if q > 3 else (q - 1.5) / 1.5
            v_ = ((q % 4) + rng.uniform(0, 0.8)) / 4.4
            m = pts[j] * (1 - v_) + pts[j + 1] * v_
            lock(
                c,
                m + V([u * 0.072, 0, -0.016]),
                [u * 0.25, -1, -0.42],
                0.125,
                0.024,
                f'c{i}_{j}',
                V(furc) * rng.uniform(0.5, 1.15),
                0.25,
            )
    for q in range(4):
        u = (q - 1.5) / 1.5
        lock(
            c,
            pts[3] + V([u * 0.07, 0.03, 0]),
            [u * 0.2, -1, -0.05],
            0.13,
            0.026,
            f'c{i}_2',
            V(furc) * rng.uniform(0.5, 1.0),
            0.2,
        )
# trenza del pelo
bp = [
    V([0, 1.855, -0.165]),
    V([0, 1.775, -0.215]),
    V([0, 1.675, -0.245]),
    V([0, 1.575, -0.27]),
    V([0, 1.47, -0.285]),
]
chain('b', 'head', bp, 'braid')
for j in range(20):
    t = j / 19 * 3.999
    i = int(t)
    q = bp[i] + (bp[i + 1] - bp[i]) * (t - i)
    r = 0.030 - 0.012 * j / 19
    c.add(
        ell(q + V([(-1) ** j * 0.010, 0, 0]), [r, 0.020, r * 0.85], (0, 0, (-1) ** j * 0.7)),
        f'b{i}',
        V(hairc) * rng.uniform(0.85, 1.2),
        0.004,
        0.75,
    )
c.add(torus([0, 1.52, -0.278], 0.023, 0.009), 'b3', bronze, 0.002, 0.4, 0.6).add(
    torus([0, 1.80, -0.20], 0.031, 0.009, (0.5, 0, 0)), 'b0', iron, 0.002, 0.4, 0.6
)


def clothpaint(p, n, C, X):
    fur = X[:, 0:1] > 0.9
    met = X[:, 1:2] > 0.25
    st = fbm(p * V([70, 15, 70]), 3, 31)[:, None]
    k = fbm(p * V([24, 9, 24]), 3, 32)[:, None]
    C = np.where(
        fur,
        C * (1 + 0.9 * st) * (0.8 + 0.5 * np.clip(n[:, 1:2] + 0.3, 0, 1)),
        np.where(met, C, C * (1 + 0.6 * k)),
    )
    X[:, 0] = np.where(fur[:, 0], 0.95, X[:, 0])
    return C, X


c.paint(clothpaint)

import sculpt

sculpt.SKINS = [skin]
if __name__ == '__main__':
    out = 'src/data/guerrero-data.js'
    only = sys.argv[1:]
    export([b, run, l, mt, f, h], B, out, 'HERO')
    export([c], CB, '/tmp/cloth.js', 'CLOTH')
    open(out, 'a').write(
        open('/tmp/cloth.js').read()
        + 'export const REST_HERO='
        + json.dumps(J)
        + ';\nexport const CHAINS='
        + json.dumps(CH_)
        + ';\n'
    )
    print(os.path.getsize(out) // 1024, 'KB')
    import hands

    hands.write(
        out,
        J,
        dict(skin=skin, k=1.20, rho=0.0185, dirt=0.45, vein=1.5, fore=0.075),
        dict(skin=skin, k=1.20, rho=0.0150, alpha=0.25, dirt=0.45, vein=1.5, fore=0.075),
    )
