"""Esculpe a SIGRUN, la picara: cuero negro cenido, vendas, bufanda larga rasgada, media mascara de hierro y hueso, cintos con frascos, pelo cano rapado a un lado.
Uso: python3 tools/models/picaro_build.py -> src/data/picaro-data.js (BODY, CLOTH, REST, CHAINS)"""

from fem_lib import *

F = Fur(23)
rng = np.random.default_rng(9)
skin = [0.47, 0.30, 0.225]
suit = [0.046, 0.043, 0.052]
suitL = [0.060, 0.046, 0.050]
wrap = [0.34, 0.30, 0.24]
wrapD = [0.20, 0.17, 0.135]
lea = [0.115, 0.062, 0.040]
leaD = [0.024, 0.018, 0.018]
leaL = [0.17, 0.095, 0.055]
iron = [0.36, 0.37, 0.40]
ironD = [0.11, 0.11, 0.125]
bone = [0.58, 0.52, 0.41]
red = [0.27, 0.022, 0.026]
redD = [0.075, 0.010, 0.014]
hairc = [0.62, 0.60, 0.57]
b = body(suit, suit, wrap, skin, suit, suit, 0.0115, 3900)


def bp(p, n, C, X):
    k = fbm(p * 12, 3, 3)[:, None]
    w = C[:, 0] > 0.27
    sk = w & (C[:, 2] < 0.235)
    C = C * (1 + 0.35 * k)
    seam = (
        (np.abs(np.abs(p[:, 0]) - 0.062 - 0.10 * np.maximum(0, 1.30 - p[:, 1])) < 0.0045)
        & (p[:, 1] > 1.08)
        & (p[:, 1] < 1.5)
    )
    C[seam] = C[seam] * 0.3 + V(leaL) * 0.6  # costuras del jubon
    q = np.abs(((p[:, 1] * 30 + np.abs(p[:, 0]) * 14) % 1) - 0.5) < 0.07
    m = q & (p[:, 1] < 0.93) & (p[:, 1] > 0.62)
    C[m] = C[m] * 0.5  # acolchado del muslo
    X[:, 0] = np.where(sk, 0.6, np.where(w, 0.95, 0.52))
    return C, X


b.paint(bp)
h = head(skin, [0.33, 0.13, 0.12], [0.70, 0.62, 0.28], [0.42, 0.40, 0.38], tris=2100)


def face(p, n, C, X):
    f = p[:, 2] > 0.030
    eye = X[:, 0] < 0.3
    m = f & (np.abs(p[:, 1] - 1.795) < 0.0165 + 0.012 * np.clip(fbm(p * 60, 2, 3), -1, 1)) & ~eye
    C[m] = C[m] * 0.12 + V([0.014, 0.012, 0.016])  # kohl corrido
    for x0 in (-0.030, 0.030):
        m = f & (np.abs(p[:, 0] - x0) < 0.0028) & (p[:, 1] < 1.785) & (p[:, 1] > 1.752)
        C[m] *= 0.15
    a, c = V([0.018, 1.850, 0.08]), V([0.044, 1.802, 0.08])
    u = np.clip(((p - a) @ (c - a)) / ((c - a) @ (c - a)), 0, 1)
    d = np.linalg.norm((p - a - u[:, None] * (c - a))[:, :2], axis=1)
    m = f & (d < 0.0032)
    C[m] = V([0.52, 0.26, 0.21])  # cicatriz
    X[:, 0] = np.where(eye, X[:, 0], 0.55)
    return C, X


h.paint(face)
shift(h)
# ---------------- CUERO
l = Part('leather', 0.0100, 3900)
l.add(ell([0, 1.18, 0], [0.117, 0.115, 0.090]), 'spine', lea, 0.012, 0.6).add(
    ell([0, 1.285, 0.002], [0.138, 0.050, 0.107]), {'spine': 0.4, 'chest': 0.6}, lea, 0.02, 0.6
)  # corpino
for i in range(5):
    y = 1.10 + 0.045 * i
    l.add(
        cone(
            [-0.024, y, 0.094 + 0.010 * (i > 2)],
            [0.024, y + 0.018, 0.094 + 0.010 * (i > 2)],
            0.0052,
            0.0052,
        ),
        'spine' if i < 4 else 'chest',
        leaL,
        0.002,
        0.6,
    ).add(
        cone(
            [0.024, y, 0.094 + 0.010 * (i > 2)],
            [-0.024, y + 0.018, 0.094 + 0.010 * (i > 2)],
            0.0052,
            0.0052,
        ),
        'spine' if i < 4 else 'chest',
        leaL,
        0.002,
        0.6,
    )
l.add(
    cone([0, 1.505, -0.014], [0, 1.575, -0.006], 0.076, 0.064),
    {'neck': 0.7, 'chest': 0.3},
    leaD,
    0.02,
    0.6,
)  # cuello alto
for y, r, rz, c in (
    (1.060, 0.150, 0.10, lea),
    (1.012, 0.164, -0.16, leaL),
    (0.985, 0.168, 0.13, lea),
):
    l.add(
        torus([0, y, -0.002], r, 0.0135, (0, 0, rz), (1, 1, 0.75)),
        {'hips': 0.8, 'spine': 0.2} if y > 1.03 else 'hips',
        c,
        0.004,
        0.6,
    )


def strap(P, pts, r, bn, c, k=0.006):
    for i in range(len(pts) - 1):
        P.add(cone(pts[i], pts[i + 1], r, r, (1, 1, 0.55)), bn[min(i, len(bn) - 1)], c, k, 0.6)


strap(
    l,
    [
        [-0.150, 1.530, 0.02],
        [-0.115, 1.46, 0.108],
        [-0.03, 1.36, 0.140],
        [0.055, 1.25, 0.110],
        [0.115, 1.12, 0.078],
    ],
    0.017,
    ['chest', 'chest', 'chest', 'spine'],
    leaL,
)  # bandolera de frascos
strap(
    l,
    [[-0.150, 1.530, -0.04], [-0.08, 1.42, -0.128], [0.03, 1.30, -0.112], [0.115, 1.12, -0.078]],
    0.017,
    ['chest', 'chest', 'spine'],
    leaL,
)
strap(
    l,
    [[0.135, 1.535, 0.02], [0.120, 1.44, 0.100], [0.128, 1.34, 0.085], [0.130, 1.28, 0.0]],
    0.013,
    ['chest'],
    leaD,
)
strap(l, [[0.135, 1.535, -0.04], [0.120, 1.42, -0.110], [0.130, 1.28, 0.0]], 0.013, ['chest'], leaD)
for i, (y, x, r) in enumerate(
    ((1.526, 0.243, 0.062), (1.489, 0.283, 0.058), (1.452, 0.320, 0.052))
):
    l.add(
        ell([x, y, -0.010], [r, 0.020, 0.078 - 0.006 * i], (0, 0, -0.74)),
        {'uaL': 1} if i else {'uaL': 0.7, 'shL': 0.3},
        lea,
        0.003,
        0.55,
    ).add(
        cone([x + 0.034, y - 0.026, -0.060], [x + 0.034, y - 0.026, 0.040], 0.0065, 0.0065),
        'uaL',
        leaL,
        0.002,
        0.6,
    )  # hombrera de laminas
for s, g in S:
    m = lambda x, y, z: [g * x, y, z]
    l.add(
        cone(seg('la' + s, 'ha' + s, 0.66), seg('la' + s, 'ha' + s, 0.97), 0.042, 0.037),
        'la' + s,
        leaD,
        0.008,
        0.6,
    )
    for t in (0.72, 0.90):
        l.add(
            torus(seg('la' + s, 'ha' + s, t), 0.043 - 0.004 * (t > 0.8), 0.0052, (0, 0, g * ARM)),
            'la' + s,
            leaL,
            0.002,
            0.6,
        )
    # coderas, rodilleras, botas blandas
    l.add(
        ell(V(J['la' + s]) + V([g * 0.006, 0.004, -0.026]), [0.036, 0.046, 0.026], (0, 0, g * ARM)),
        {'la' + s: 0.6, 'ua' + s: 0.4},
        lea,
        0.004,
        0.6,
    )
    l.add(
        ell(m(0.129, 0.525, 0.058), [0.044, 0.064, 0.026], (-0.1, 0, 0)),
        {'ll' + s: 0.65, 'ul' + s: 0.35},
        lea,
        0.004,
        0.55,
    ).add(
        torus(m(0.128, 0.500, 0.004), 0.061, 0.0065, (0.1, 0, 0)),
        {'ll' + s: 0.7, 'ul' + s: 0.3},
        leaL,
        0.002,
        0.6,
    )
    l.add(
        cone(m(0.140, 0.215, -0.020), m(0.142, 0.10, -0.020), 0.056, 0.049),
        'll' + s,
        leaD,
        0.02,
        0.7,
    ).add(
        cone(m(0.142, 0.085, -0.048), m(0.149, 0.058, 0.060), 0.050, 0.046),
        'ft' + s,
        leaD,
        0.03,
        0.7,
    ).add(ell(m(0.154, 0.038, 0.105), [0.048, 0.036, 0.080]), 'ft' + s, leaD, 0.02, 0.7).add(
        box(m(0.150, 0.010, 0.030), [0.045, 0.010, 0.122], (0, g * 0.06, 0), 0.008),
        'ft' + s,
        lea,
        0.003,
    )
    l.add(
        torus(m(0.142, 0.200, -0.020), 0.057, 0.0085, (0.12, 0, 0)), 'll' + s, leaL, 0.003, 0.6
    ).add(torus(m(0.146, 0.078, 0.030), 0.050, 0.0075, (0.9, 0, 0)), 'ft' + s, leaL, 0.003, 0.6)
    l.add(
        torus(m(0.104, 0.800, 0.002), 0.094, 0.0100, (0, 0, g * 0.10)), 'ul' + s, leaL, 0.003, 0.6
    )
l.add(ell([0.190, 0.800, 0.020], [0.030, 0.075, 0.046], (0, 0, -0.05)), 'ulL', lea, 0.006, 0.6).add(
    torus([0.110, 0.740, 0.002], 0.089, 0.0085, (0, 0, 0.08)), 'ulL', leaL, 0.003, 0.6
)  # funda de cuchillos
l.add(
    ell([-0.150, 0.985, -0.075], [0.042, 0.048, 0.034], (0, 0.6, 0)), 'hips', lea, 0.005, 0.6
).add(ell([-0.02, 0.985, -0.135], [0.050, 0.040, 0.030]), 'hips', leaL, 0.005, 0.6)
l.paint(leapaint((0.17, 0.10, 0.07), amt=0.5))
# ---------------- VENDAS (aros inclinados: antebrazos, espinilla, muslo der.)
v = Part('wraps', 0.0082, 1700)
for s, g in S:
    for i in range(7):
        t = 0.10 + 0.085 * i
        r = 0.0475 - 0.013 * max(0, t - 0.2)
        v.add(
            torus(
                seg('la' + s, 'ha' + s, t),
                r,
                0.0080,
                (0.16 * (-1) ** i, 0, g * ARM + 0.16 * (-1) ** (i // 2)),
            ),
            'la' + s,
            V(wrap) * rng.uniform(0.65, 1.15),
            0.002,
            0.95,
        )
    for i in range(6):
        y = 0.245 + 0.036 * i
        v.add(
            torus(
                [g * (0.140 - 0.02 * (y - 0.2)), y, -0.018 - 0.010 * (i in (3, 4))],
                0.052 + 0.0065 * np.sin(i / 5 * 3.14) + 0.0015 * i,
                0.0088,
                (0.14 * (-1) ** i, 0, 0.12 * (-1) ** (i // 2)),
            ),
            'll' + s,
            V(wrap) * rng.uniform(0.55, 1.05),
            0.002,
            0.95,
        )
for i in range(4):
    v.add(
        torus(
            [-0.114, 0.640 + 0.030 * i, 0.004],
            0.076 + 0.006 * i,
            0.0085,
            (0.10 * (-1) ** i, 0, 0.10),
        ),
        'ulR',
        V(wrapD) * rng.uniform(0.8, 1.3),
        0.002,
        0.95,
    )


def wp(p, n, C, X):
    k = fbm(p * V([40, 40, 40]), 3, 6)[:, None]
    st = np.clip((fbm(p * 9, 2, 17) - 0.18) * 4, 0, 1)[:, None] * 0.5
    return C * (1 + 0.5 * k) * (1 - st) + V([0.10, 0.03, 0.02]) * st, X


v.paint(wp)
# ---------------- METAL: media mascara, hebillas, cuchillos
mt = Part('metal', 0.0068, 1500)
HD = 'head'
_h = head(skin, skin, skin, skin)  # la mascara es la superficie de la propia cara desplazada 9 mm


def mask(p):
    top = p[:, 1] - (1.7800 - 0.42 * np.abs(p[:, 0]) + 0.016 * np.exp(-((p[:, 0] / 0.012) ** 2)))
    bot = 1.688 - 0.0 * p[:, 1] - p[:, 1]
    return np.maximum(
        np.maximum(
            np.maximum(_h.sdf(p) - 0.0088, top), -(p[:, 2] - 0.004 + 0.25 * (1.745 - p[:, 1]))
        ),
        bot,
    )


mask.bb = (V([-0.09, 1.67, -0.02]), V([0.09, 1.81, 0.14]))
mt.add(mask, HD, bone, 0.002, 0.55, 0)
for s, g in S:
    for i in range(4):
        x = 0.0065 + 0.0115 * i
        z = 0.1125 - 14 * x * x
        mt.add(
            cone([g * x, 1.7440, z], [g * x, 1.7205, z - 0.004], 0.0045, 0.0030),
            HD,
            [0.030, 0.022, 0.020],
            0.0006,
            0.6,
        )  # rejilla oscura
    mt.add(ell([g * 0.057, 1.742, 0.040], [0.0100, 0.0085, 0.0100]), HD, iron, 0.001, 0.35, 0.7)
    mt.add(
        curve(
            [[g * 0.0620, 1.746, 0.030], [g * 0.0790, 1.772, -0.010], [g * 0.071, 1.792, -0.055]],
            [0.0050, 0.0050, 0.0050],
        ),
        HD,
        leaD,
        0.001,
        0.6,
    )
shift(mt)
mt.add(
    box([0.045, 1.058, 0.110], [0.024, 0.020, 0.007], (0, 0.35, 0.1), 0.004),
    {'hips': 0.8, 'spine': 0.2},
    iron,
    0.001,
    0.4,
    0.6,
).add(
    box([-0.055, 1.022, 0.122], [0.021, 0.018, 0.007], (0, -0.35, -0.16), 0.004),
    'hips',
    iron,
    0.001,
    0.4,
    0.6,
)
mt.add(torus([-0.030, 1.362, 0.150], 0.019, 0.0055, (1.4, 0, 0)), 'chest', iron, 0.001, 0.4, 0.6)
for i in range(3):
    mt.add(
        cone(
            [0.214, 0.845 + 0.004 * i, -0.006 + 0.024 * i],
            [0.220, 0.900 + 0.004 * i, -0.004 + 0.024 * i],
            0.0062,
            0.0050,
        ),
        'ulL',
        iron,
        0.001,
        0.35,
        0.7,
    ).add(
        torus([0.2215, 0.910 + 0.004 * i, -0.004 + 0.024 * i], 0.0085, 0.0032, (0, 0, 1.57)),
        'ulL',
        iron,
        0.001,
        0.35,
        0.7,
    )
for i in range(5):
    a = -1.2 + 0.6 * i
    p = V([0.262, 1.546, -0.010]) + V([0, 0, np.sin(a) * 0.055])
    mt.add(ell(p, [0.0070, 0.0070, 0.0070]), 'uaL', iron, 0.001, 0.35, 0.7)
for s, g in S:
    mt.add(
        ell([g * 0.130, 0.530, 0.082], [0.020, 0.034, 0.009], (-0.1, 0, 0)),
        {'ll' + s: 0.65, 'ul' + s: 0.35},
        ironD,
        0.002,
        0.45,
        0.5,
    )
mt.paint(metpaint)
# ---------------- FRASCOS (emisivos)
fr = Part('flasks', 0.0060, 700)
liq = [0.50, 0.62, 0.10]


def flask(c, bn, r=0.017, col=liq, e=0.3):
    c = V(c)
    fr.add(ell(c, [r, r * 1.15, r]), bn, col, 0.003, 0.12, 0, e).add(
        cone(c + V([0, r, 0]), c + V([0, r * 1.9, 0]), r * 0.42, r * 0.42),
        bn,
        [0.10, 0.12, 0.08],
        0.003,
        0.2,
    ).add(
        ell(c + V([0, r * 2.1, 0]), [r * 0.55, r * 0.35, r * 0.55]),
        bn,
        [0.20, 0.12, 0.06],
        0.001,
        0.8,
    ).add(torus(c + V([0, r * 1.15, 0]), r * 0.62, 0.0032), bn, leaD, 0.001, 0.6)


P_ = [
    [-0.150, 1.530, 0.02],
    [-0.115, 1.46, 0.108],
    [-0.03, 1.36, 0.140],
    [0.055, 1.25, 0.110],
    [0.115, 1.12, 0.078],
]
for k, (i, t) in enumerate(((1, 0.25), (1, 0.68), (2, 0.42), (2, 0.85))):
    c = V(P_[i]) * (1 - t) + V(P_[i + 1]) * t + V([0, -0.004, 0.026])
    flask(c, 'chest' if i < 2 or t < 0.5 else 'spine', 0.0145)
for x, y, z in ((-0.118, 0.975, 0.098), (-0.152, 0.978, 0.062), (0.132, 0.965, 0.088)):
    flask([x, y, z], 'hips', 0.0185)
# ---------------- PELO: rapado lado der., melena corta barrida a la izq.
hr = Part('hair', 0.0070, 1500)
hr.add(ell([0, 1.806, -0.012], [0.0765, 0.084, 0.0895]), HD, V(hairc) * 0.30, 0.006, 0.85).cut(
    ell([0, 1.752, 0.078], [0.064, 0.074, 0.064]), 0.010
)
for i in range(17):
    t = i / 16
    z = 0.060 - 0.150 * t
    L = 1 - 0.30 * t
    c = V(hairc) * rng.uniform(0.55, 1.2)
    hr.add(
        curve(
            [
                [-0.036 + 0.012 * np.sin(i * 2.1), 1.876 - 0.02 * t * t, z],
                [0.012, 1.905 - 0.020 * t * t + 0.006 * np.sin(i * 1.7), z + 0.010],
                [0.058, 1.880 - 0.026 * t * t, z + 0.014],
                [0.088, 1.830 - 0.02 * t, z + 0.010 - 0.02 * t],
                [
                    0.090 + 0.006 * np.sin(i * 3.3),
                    1.768 - 0.030 * L + 0.02 * t * np.sin(i),
                    z + 0.018 - 0.03 * t,
                ],
            ],
            [0.010, 0.0150, 0.0150, 0.0130, 0.0035],
        ),
        HD,
        c,
        0.004,
        0.7,
    )
for i in range(6):
    x = -0.020 + 0.014 * i
    hr.add(
        curve(
            [
                [x, 1.878, 0.052],
                [x + 0.014, 1.876, 0.086],
                [x + 0.030, 1.838, 0.0985 - 0.004 * i],
                [x + 0.038, 1.806 - 0.004 * i, 0.0900 - 0.007 * i],
            ],
            [0.0100, 0.0105, 0.0080, 0.0025],
        ),
        HD,
        V(hairc) * rng.uniform(0.7, 1.25),
        0.003,
        0.7,
    )
for i in range(6):
    a = -0.9 + 0.36 * i
    hr.add(
        curve(
            [
                [0.02 * a, 1.868, -0.070],
                [0.05 * a + 0.01, 1.862, -0.105],
                [0.06 * a + 0.014, 1.80, -0.122],
                [0.05 * a + 0.018, 1.735 - 0.012 * (i % 3), -0.118],
            ],
            [0.014, 0.015, 0.0125, 0.003],
        ),
        HD,
        V(hairc) * rng.uniform(0.5, 1.05),
        0.004,
        0.75,
    )
shift(hr)
hr.paint(hairpaint)
# ---------------- TELA: bufanda (vueltas rigidas al cuello + 2 colas), faldones cortos
sc = Part('bufanda', 0.0088, 1500)
for y, r, rx, rz, c in (
    (1.592, 0.084, 0.16, 0.06, red),
    (1.566, 0.098, -0.10, -0.10, redD),
    (1.545, 0.110, 0.12, 0.10, red),
):
    sc.add(
        torus([0, y, 0.004], r, 0.0205, (rx, 0, rz), (1, 1.15, 0.95)),
        {'neck': 0.55, 'chest': 0.45},
        c,
        0.008,
        0.95,
    )
sc.add(
    ell([0.050, 1.575, -0.098], [0.036, 0.030, 0.030]), {'neck': 0.4, 'chest': 0.6}, red, 0.01, 0.95
)


def scp(p, n, C, X):
    a = np.arctan2(p[:, 0], p[:, 2])
    k = np.sin(a * 7 + p[:, 1] * 170 + 3 * fbm(p * 14, 2, 3))[:, None]
    return C * (1 + 0.32 * k) * (1 + 0.4 * fbm(p * 50, 2, 8)[:, None]), X


sc.paint(scp)
ch = Chains()
t1 = ch.add(
    's0_',
    'chest',
    [
        V([0.060, 1.570, -0.118]),
        V([0.078, 1.440, -0.180]),
        V([0.086, 1.285, -0.205]),
        V([0.090, 1.125, -0.215]),
        V([0.092, 0.960, -0.222]),
        V([0.094, 0.790, -0.228]),
    ],
    'scarf',
)
t2 = ch.add(
    's1_',
    'chest',
    [
        V([0.030, 1.565, -0.122]),
        V([0.004, 1.445, -0.176]),
        V([-0.010, 1.310, -0.196]),
        V([-0.018, 1.170, -0.206]),
        V([-0.024, 1.035, -0.214]),
    ],
    'scarf',
)


def spaint(dk):
    def f(u, v, p):
        k = fbm(p * V([22, 6, 22]), 3, 12)[:, None]
        C = (
            V(red)
            * (1 + 0.7 * k)
            * (1 + 0.2 * np.sin(p[:, 0] * 560) * np.sin(p[:, 1] * 560))[:, None]
        )
        C = C * (1 - 0.60 * np.clip(v * 1.2 - 0.25, 0, 1))[:, None] * dk
        m = (np.abs(v - 0.80) < 0.012) | (np.abs(v - 0.85) < 0.007)
        C[m] = V([0.30, 0.20, 0.10]) * 0.8
        return C

    return f


rg = np.random.default_rng(4).uniform(0, 1, 30)
s0 = Sheet(
    'cola1',
    [('s0_', t1)],
    spaint(1.0),
    6,
    4,
    0.007,
    lambda u: 0.03 + 0.24 * rg[int(round(u * 6))],
    side=lambda t: [0.052 + 0.012 * np.sin(t * 7), 0, 0.012 * np.cos(t * 9)],
    flip=-1,
    wavy=1.5,
)
s1 = Sheet(
    'cola2',
    [('s1_', t2)],
    spaint(0.8),
    5,
    4,
    0.007,
    lambda u: 0.03 + 0.26 * rg[8 + int(round(u * 5))],
    side=lambda t: [0.044 + 0.010 * np.sin(t * 6 + 1), 0, 0.012 * np.cos(t * 8)],
    flip=-1,
    wavy=1.5,
)
sk = Part('faldon', 0.0100, 1300)
KS = [
    (0.55, 0.048, 0.24),
    (-0.55, 0.048, 0.24),
    (1.45, 0.052, 0.34),
    (-1.45, 0.052, 0.30),
    (2.5, 0.062, 0.36),
    (-2.5, 0.062, 0.36),
]
for i, (a, w, L) in enumerate(KS):
    n = V([np.sin(a), 0, np.cos(a)])
    tn = V([np.cos(a), 0, -np.sin(a)])
    top = V([np.sin(a) * 0.170, 0.985, np.cos(a) * 0.128])
    pts = [top + n * (0.006 + 0.045 * t**0.8) + V([0, -L * t, 0]) for t in (0, 0.5, 1)]
    ch.add(f'k{i}_', 'hips', pts, 'skirt')
    for j in range(2):
        m = (pts[j] + pts[j + 1]) / 2
        ln = np.linalg.norm(pts[j + 1] - pts[j])
        up = nz(pts[j] - pts[j + 1])
        ax = np.stack([tn, up, nz(np.cross(tn, up))], 1)
        sk.add(
            obox(m, ax, [w * (1 - 0.22 * j), ln * 0.55, 0.0085]),
            f'k{i}_{j}',
            V(suitL if i % 2 else lea) * rng.uniform(0.9, 1.3),
            0.012,
            0.6,
        )
        sk.add(
            cone(
                pts[j] + tn * w * (0.92 - 0.2 * j) + n * 0.006,
                pts[j + 1] + tn * w * (0.80 - 0.2 * j) + n * 0.006,
                0.0050,
                0.0050,
            ),
            f'k{i}_{j}',
            leaL,
            0.002,
            0.6,
        )
    e = pts[2] - up * (-0.0)
    sk.add(
        cone(pts[2] + up * 0.03, pts[2] - up * 0.045, w * 0.55, 0.006, (1, 1, 1))
        if 0
        else obox(
            pts[2] - up * 0.008,
            np.stack([nz(tn + up), nz(up - tn), nz(np.cross(tn, up))], 1),
            [w * 0.50, w * 0.50, 0.0085],
        ),
        f'k{i}_1',
        lea,
        0.01,
        0.6,
    )
sk.paint(leapaint((0.17, 0.10, 0.07), amt=0.5))
b.paint(occ([l, v, sc]))
h.paint(occ([mt, sc, hr], 0.25))
l.paint(occ([sc, fr], 0.25))
mt.paint(occ([sc], 0.3))
import sculpt

sculpt.SKINS = [skin]
if __name__ == '__main__':
    write(
        'src/data/picaro-data.js',
        [Merge('body', b, h, v, sc), l, Merge('metal', mt, fr), hr],
        Merge('cloth', s0, s1, sk),
        ch,
    )
    import hands

    hands.write(
        'src/data/picaro-data.js',
        J,
        dict(
            skin=skin,
            k=0.95,
            thin=0.94,
            rho=0.0150,
            fore=0.06,
            dirt=0.3,
            vein=0.5,
            glove=dict(i=1, m=1, r=1, p=1, t=1),
            gcol=[0.055, 0.034, 0.024],
        ),
        dict(
            skin=skin,
            k=0.95,
            thin=0.94,
            rho=0.0150,
            fore=0.06,
            dirt=0.3,
            vein=0.5,
            glove=dict(i=1, m=1, r=1, p=1, t=1),
            gcol=[0.055, 0.034, 0.024],
        ),
    )
