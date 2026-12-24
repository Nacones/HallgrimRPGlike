"""Esculpe berserker, nigromante y jarl -> src/data/foes-data.js (export FOES={id:{rest,bones,parts}}).  Uso: python3 tools/models/foes_build.py [berserker nigromante jarl]
Marco de mano: d = dedos (sigue al antebrazo), u = dorso, +Z = pulgar. El arma (hueso wpR/wpL) cruza el puno por h+d*.07 a lo largo de +Z y su filo mira a d. Huesos extra: capa del jarl (c<col><seg>)."""

import sys, os, json

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sculpt import *

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BN = [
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
S2 = (('R', -1), ('L', 1))
Z = V([0, 0, 1])
nz = lambda v: V(v) / max(float(np.linalg.norm(v)), 1e-9)
L = lambda a, b, t: V(a) * (1 - t) + V(b) * t


def joints(k):
    J = {}
    for a, b in k.items():
        if a in ('hips', 'spine', 'chest', 'neck', 'head'):
            J[a] = list(b)
        else:
            J[a + 'R'] = [-b[0], b[1], b[2]]
            J[a + 'L'] = list(b)
    J = {b: J[b] for b in BN}
    for s in 'RL':
        J['wp' + s] = (V(J['ha' + s]) + nz(V(J['ha' + s]) - V(J['la' + s])) * 0.07).tolist()
    return J


class FP(Part):
    """Part con recorte por caja: cada primitiva solo se evalua cerca de si misma"""

    def sdf(s, p):
        d = np.full(len(p), 9.0, np.float32)
        for op, f, *r in s.ops:
            k = r[2]
            M = 0.13 + k
            q = ((p > f.bb[0] - M) & (p < f.bb[1] + M)).all(1)
            if not q.any():
                continue
            a = f(p[q])
            d[q] = smin(d[q], a, k) if op == '+' else -smin(-d[q], a, k)
        if s.disp is not None:
            m = np.abs(d) < 0.08
            if m.any():
                d[m] -= s.disp(p[m])
        return d


def poly(o, X, Y, pts, th, bev=0.03, edge=0.12):
    """placa de contorno 2D (pts en ejes X,Y) con filo: el grosor th cae hacia el borde en 'bev' metros"""
    o, X, Y = V(o), nz(X), nz(Y)
    N = np.cross(X, Y)
    P = V(pts)
    n = len(P)

    def f(p):
        q = p - o
        x = np.stack([q @ X, q @ Y], 1)
        z = np.abs(q @ N)
        d = np.full(len(p), 1e9, np.float32)
        s = np.ones(len(p), np.float32)
        for i in range(n):
            a, b = P[i], P[i - 1]
            e = b - a
            w = x - a
            t = np.clip((w @ e) / (e @ e), 0, 1)[:, None]
            c = w - e * t
            d = np.minimum(d, (c * c).sum(1))
            c1 = x[:, 1] >= a[1]
            c2 = x[:, 1] < b[1]
            c3 = e[0] * w[:, 1] > e[1] * w[:, 0]
            fl = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
            s[fl] *= -1
        d = np.sqrt(d) * s
        t = th * (edge + (1 - edge) * np.clip(-d / bev, 0, 1))
        return np.maximum(d, (z - t) * 0.85)

    C = o + P[:, :1] * X + P[:, 1:] * Y
    f.bb = (C.min(0) - th, C.max(0) + th)
    return f


def shell(c, r, th, rot=(0, 0, 0), low=0.0):
    """elipsoide hueco cortado por debajo de low (eje y local, fraccion de r)"""
    a = ell(c, r, rot)
    b = ell(c, V(r) - th, rot)
    R = rotm(rot)
    c0, rr = V(c), V(r)

    def f(p):
        return np.maximum(np.maximum(a(p), -b(p)), low * rr[1] - (p - c0) @ R[:, 1])

    f.bb = a.bb
    return f


def band(c, R_, h, th, rot=(0, 0, 0), sq=(1, 1, 1)):
    """aro plano (cinturon, corona): radio R_, semialto h, grosor th"""
    c, M, sq = V(c), rotm(rot), V(sq)

    def f(p):
        q = ((p - c) @ M) / sq
        return np.maximum(np.abs(np.hypot(q[:, 0], q[:, 2]) - R_) - th, np.abs(q[:, 1]) - h) * 0.85

    m = max((R_ + th) * sq.max(), h)
    f.bb = (c - m, c + m)
    return f


def skirt(
    top, bot, y0, y1, th, seed, flat=0.85, amp=0.09, n=9, fold=0.02, open_=0, cz=0, pw=0.8, ph=0
):
    """campana de tela hueca con pliegues y borde rasgado; open_>0 abre el frente"""

    def f(p):
        z = (p[:, 2] - cz) / flat
        a = np.arctan2(p[:, 0], z)
        t = np.clip((y0 - p[:, 1]) / (y0 - y1), 0, 1.2)
        r = np.hypot(p[:, 0], z)
        R = (
            top
            + (bot - top) * t**pw
            + (np.cos(a * n + ph) * fold + np.cos(a * 4 + 1 + ph) * fold * 0.6) * t
        )
        d = (np.abs(r - R) - th * (1 - 0.45 * t)) * 0.72
        hem = y1 + amp * (
            np.abs(np.sin(a * n * 0.5 + seed)) * 0.9
            + 0.5 * np.sin(a * 8 + seed * 2) * np.sin(a * 13)
        )
        d = np.maximum(np.maximum(d, hem - p[:, 1]), p[:, 1] - y0)
        if open_:
            d = np.maximum(d, (open_ * t**0.7 - np.abs(a)) * r * 0.7)
        return d

    m = bot + 0.08
    f.bb = (V([-m, y1 - 0.05, cz - m]), V([m, y0, cz + m]))
    return f


# ---- pintura
def mottled(seed, am=0.4, f0=9):
    def f(p, n, C, X):
        return C * (1 + am * fbm(p * f0, 3, seed)[:, None] * 2).clip(0.35, 1.6), X

    return f


def toplight(am=0.35, lo=1.0, hi=1.7, col=(0.5, 0.5, 0.46)):
    def f(p, n, C, X):
        m = (
            np.clip((p[:, 1] - lo) / (hi - lo), 0, 1)
            * np.clip(n[:, 1] * 0.8 + 0.2, 0, 1)
            * am
            * (X[:, 2] < 0.1)
        )[:, None]
        return C * (1 - m) + V(col) * m * (0.4 + C.max(1, keepdims=True) * 2).clip(0, 1), X

    return f


def worn(s, col, am=0.8, h=0.012):
    """canto gastado: aclara y pule donde la superficie es convexa"""

    def f(p, n, C, X):
        g = sum(s.sdf(p + V(e) * h * q) for e in np.eye(3) for q in (-1, 1)) / h
        m = (np.clip(g * 0.45 - 0.25, 0, 1) * am * np.clip(0.6 + fbm(p * 30, 2, 3) * 1.6, 0, 1))[
            :, None
        ] * (X[:, 2:] < 0.1)
        X = X.copy()
        X[:, 0] *= 1 - 0.35 * m[:, 0]
        return C * (1 - m) + V(col) * m, X

    return f


def ink(pts, w, col, em=0, soft=0.4):
    """trazo pintado sobre la superficie (runas, cicatrices, pintura de guerra)"""
    g = curve([list(map(float, q)) for q in pts], [w] * len(pts))

    def f(p, n, C, X):
        m = np.clip(-g(p) / (w * soft), 0, 1)
        X = X.copy()
        X[:, 2] = np.maximum(X[:, 2], m * em)
        m = m[:, None]
        return C * (1 - m) + V(col) * m, X

    return f


def cracksoot(am=0.8):
    """hollin en grietas y junturas del hueso"""

    def f(p, n, C, X):
        v = np.clip(1 - np.abs(fbm(p * V([30, 16, 30]), 2, 12)) * 9, 0, 1)
        w = np.clip(0.45 - fbm(p * 11, 2, 2) * 1.6, 0, 1)
        m = (v * 0.7 + w * 0.25)[:, None] * am * (C.max(1, keepdims=True) > 0.35)
        return C * (1 - m) + V([0.09, 0.055, 0.03]) * m, X

    return f


def stumps(J, rad, flesh=(0.34, 0.02, 0.012)):
    out = []
    for side in ('p', 'c'):
        P = Part('stump_' + side, 0.014, 0)
        n = 0
        for b, (r, par, ax) in rad.items():
            c = V(J[b])
            a = nz(ax)
            bone = par if side == 'p' else b
            sg = 1 if side == 'p' else -1
            P.add(ell(c, [r] * 3), bone, flesh, 0.002, 0.25, 0).add(
                cone(c, c + a * sg * r * 1.25, r * 0.33, r * 0.26),
                bone,
                [0.55, 0.45, 0.3],
                0.004,
                0.5,
                0,
            )
            n += 40
        P.tris = int(n * 0.7)
        out.append(P)
    return out


# ---- manos anatomicas
def frame(J, s):
    d = nz(V(J['ha' + s]) - V(J['la' + s]))
    return V(J['ha' + s]), d, V([-d[1], d[0], 0]) * (-1 if s == 'R' else 1)


def fist(b, J, s, c, k=1.0, grip=0.018, plate=None, m=(0.7, 0)):
    """puno cerrado sobre una empunadura de radio 'grip' que corre por +Z: metacarpo en arco, 4 dedos de 3 falanges con nudillos y pulgar cruzado"""
    h, d, u = frame(J, s)
    bn = 'ha' + s
    A = dict(rough=m[0], metal=m[1])
    at = lambda a, b_, z: h + d * a + u * b_ + Z * z
    g = max(grip, 0.012)
    b.add(cone(h - d * 0.03, h + d * 0.012, 0.026 * k, 0.03 * k, (1, 1, 1.15)), bn, c, 0.02, **A)
    for i in range(4):
        z = (-0.034 + 0.0225 * i) * k
        arch = [0.0, 0.004, 0.005, 0.002][i]
        b.add(
            cone(
                at(0.008, g + 0.004, z * 0.6),
                at(0.082, g + 0.008 + arch, z),
                0.0155 * k,
                0.0135 * k,
            ),
            bn,
            c,
            0.013,
            **A,
        )
        r = [0.0098, 0.0112, 0.0116, 0.0112][i] * k
        ln = [0.86, 0.98, 1.04, 1.0][i]
        o = 0.07
        p = [
            at(0.086, g + 0.008 + arch, z),
            at(o + (g + 0.018) * ln, -0.004, z),
            at(o + (g + 0.006) * ln * 0.9, -(g + 0.012), z),
            at(o - 0.012, -(g + 0.009), z * 0.97),
        ]
        b.add(curve(p, [r * 1.16, r, r * 0.94, r * 0.78]), bn, c, 0.0045, **A).add(
            ell(p[0] + u * 0.003, [r * 1.28] * 3), bn, c, 0.006, **A
        ).add(ell(p[1], [r * 1.13] * 3), bn, c, 0.004, **A)
        if plate is not None:
            b.add(
                ell(
                    p[0] + u * 0.008,
                    [0.013 * k, 0.009 * k, 0.011 * k],
                    (0, 0, -0.785 if s == 'R' else 0.785),
                ),
                bn,
                plate,
                0.002,
                0.4,
                0.35,
            )
    b.add(ell(at(0.03, -0.004, 0.026 * k), [0.02 * k, 0.02 * k, 0.018 * k]), bn, c, 0.014, **A)
    b.add(
        curve(
            [
                at(0.018, 0.002, 0.03 * k),
                at(0.044, -0.014, 0.044 * k),
                at(0.075, -(g + 0.014), 0.043 * k),
                at(0.096, -(g + 0.006), 0.03 * k),
            ],
            [0.0165 * k, 0.0145 * k, 0.0132 * k, 0.0095 * k],
        ),
        bn,
        c,
        0.006,
        **A,
    )


def claw(b, J, s, c, ln=0.1, r=0.0098, curl=0.42, spread=0.5, nail=None, m=(0.6, 0)):
    """mano abierta y huesuda de dedos largos"""
    h, d, u = frame(J, s)
    bn = 'ha' + s
    A = dict(rough=m[0], metal=m[1])
    b.add(cone(h - d * 0.03, h + d * 0.01, 0.02, 0.022), bn, c, 0.012, **A)
    for i in range(4):
        z = -0.03 + 0.02 * i
        b.add(
            cone(h + d * 0.005 + Z * z * 0.45, h + d * 0.078 + Z * z + u * 0.003, 0.011, 0.0105),
            bn,
            c,
            0.008,
            **A,
        )
        p = h + d * 0.08 + Z * z
        a = -0.15
        P = [p]
        for j, f in enumerate((0.46, 0.32, 0.26)):
            a += curl * (0.4 if j == 0 else 1)
            q = nz(d * np.cos(a) - u * np.sin(a) + Z * (z / 0.03) * spread * 0.6)
            p = p + q * ln * [0.84, 1.0, 1.06, 0.96][i] * f
            P.append(p)
        b.add(curve(P, [r * 1.1, r * 0.95, r * 0.85, r * 0.6]), bn, c, 0.004, **A)
        for q2 in P[:3]:
            b.add(ell(q2, [r * 1.32] * 3), bn, c, 0.003, **A)
        if nail:
            b.add(
                cone(P[-1], P[-1] + q * 0.032 - u * 0.008, r * 0.6, 0.0015), bn, nail, 0.001, 0.35
            )
    p = h + d * 0.012 + Z * 0.024
    P = [
        p,
        p + nz(d * 0.55 + Z * 0.85 - u * 0.3) * 0.045,
        p + nz(d * 0.7 + Z * 0.75 - u * 0.45) * 0.085,
        p + nz(d * 0.85 + Z * 0.55 - u * 0.6) * 0.115,
    ]
    b.add(curve(P, [r * 1.5, r * 1.2, r, r * 0.6]), bn, c, 0.006, **A)


def wframe(J, s):
    h, d, u = frame(J, s)
    o = h + d * 0.07
    return o, d, u, (lambda z, f=0, sd=0: o + Z * z + d * f + u * sd)


def face(b, y, z, c, k=1.0, skull=False):
    """cabeza humana: craneo, pomulos, mandibula, nariz y cuencas. y=altura de ojos"""
    b.add(
        ell([0, y + 0.045 * k, z - 0.008], [0.078 * k, 0.09 * k, 0.098 * k]), 'head', c, 0.02
    ).add(
        ell([0, y - 0.055 * k, z + 0.03 * k], [0.054 * k, 0.055 * k, 0.06 * k]), 'head', c, 0.03
    ).add(
        box(
            [0, y - 0.092 * k, z + 0.058 * k], [0.028 * k, 0.018 * k, 0.022 * k], (0.1, 0, 0), 0.012
        ),
        'head',
        c,
        0.02,
    )
    for x in (-1, 1):
        b.add(
            ell(
                [x * 0.05 * k, y - 0.022 * k, z + 0.062 * k],
                [0.026 * k, 0.016 * k, 0.024 * k],
                (0, 0, x * 0.3),
            ),
            'head',
            c,
            0.015,
        ).add(
            cone(
                [x * 0.012 * k, y + 0.024 * k, z + 0.095 * k],
                [x * 0.055 * k, y + 0.022 * k, z + 0.066 * k],
                0.011 * k,
                0.011 * k,
            ),
            'head',
            c,
            0.012,
        )
        b.cut(
            ell([x * 0.031 * k, y - 0.001, z + 0.093 * k], [0.02 * k, 0.0145 * k, 0.024 * k]),
            0.006,
            (0.012, 0.008, 0.007),
        )
    if skull:
        b.cut(
            ell([0, y - 0.036 * k, z + 0.1 * k], [0.011 * k, 0.018 * k, 0.02 * k]),
            0.004,
            (0.012, 0.008, 0.007),
        )
    else:
        b.add(
            curve(
                [[0, y + 0.008 * k, z + 0.092 * k], [0, y - 0.03 * k, z + 0.118 * k]],
                [0.009 * k, 0.0145 * k],
            ),
            'head',
            c,
            0.01,
        )


def muscles(b, J, sk, k=1.0, arm=1.0, leg=None):
    """torso y miembros con anatomia superficial real: pectorales, recto abdominal, oblicuos, serratos, trapecio, dorsales, deltoides, biceps/triceps, gemelos"""
    y = lambda a: J['chest'][1] + a
    b.add(ell([0, J['hips'][1] + 0.01, 0], [0.142 * k, 0.095, 0.1 * k]), 'hips', sk, 0.05).add(
        ell([0, y(-0.13), 0.0], [0.118 * k, 0.13, 0.085 * k]), 'spine', sk, 0.05
    ).add(ell([0, y(0.055), -0.012], [0.16 * k, 0.17, 0.105 * k]), 'chest', sk, 0.05)
    b.add(cone([0, y(0.2), -0.03], J['neck'], 0.09, 0.062), 'chest', sk, 0.05).add(
        cone(V(J['neck']) + V([0, -0.02, -0.005]), V(J['head']) + V([0, 0.03, 0.0]), 0.062, 0.055),
        'neck',
        sk,
        0.03,
    )
    for s, x in S2:
        b.add(
            ell(
                [x * 0.075 * k, y(0.095), 0.082 * k],
                [0.083 * k, 0.056, 0.036],
                (0.12, x * 0.35, x * -0.18),
            ),
            'chest',
            sk,
            0.012,
        )
        b.add(
            cone([x * 0.035, y(0.26), -0.035], [x * 0.17 * k, y(0.2), -0.015], 0.045, 0.036),
            {'chest': 0.6, 'sh' + s: 0.4},
            sk,
            0.03,
        )
        b.add(
            cone([x * 0.145 * k, y(0.12), -0.045], [x * 0.085 * k, y(-0.1), -0.055], 0.05, 0.026),
            {'chest': 0.75, 'spine': 0.25},
            sk,
            0.025,
        )
        b.add(
            ell([x * 0.055 * k, y(0.09), -0.1 * k], [0.055, 0.07, 0.025], (0, 0, x * 0.3)),
            'chest',
            sk,
            0.015,
        )
        for i in range(3):
            b.add(
                ell(
                    [x * (0.125 - 0.006 * i) * k, y(0.03 - 0.035 * i), 0.05 * k - 0.004 * i],
                    [0.018, 0.013, 0.028],
                    (0, x * 0.7, x * 0.5),
                ),
                'chest' if i < 2 else 'spine',
                sk,
                0.01,
            )
        for i in range(4):
            b.add(
                ell(
                    [x * 0.031 * k, y(-0.008 - 0.046 * i), 0.09 * k - 0.004 * i],
                    [0.028 * k, 0.021, 0.015],
                ),
                {'spine': 1} if i > 0 else {'chest': 0.6, 'spine': 0.4},
                sk,
                0.008,
            )
        b.add(
            cone(
                [x * 0.088 * k, y(-0.06), 0.045],
                [x * 0.08 * k, J['hips'][1] + 0.04, 0.06],
                0.034,
                0.026,
            ),
            'spine',
            sk,
            0.02,
        )
        u, l, h = V(J['ua' + s]), V(J['la' + s]), V(J['ha' + s])
        A = nz(l - u)
        U = V([-A[1], A[0], 0]) * x
        b.add(cone(J['sh' + s], u, 0.045, 0.055 * arm), 'sh' + s, sk, 0.03).add(
            ell(
                u + A * 0.03 + U * 0.018, [0.073 * arm, 0.06 * arm, 0.066 * arm], (0, 0, -x * 0.785)
            ),
            {'ua' + s: 0.8, 'sh' + s: 0.2},
            sk,
            0.02,
        )
        b.add(cone(u, l, 0.047 * arm, 0.038 * arm), 'ua' + s, sk, 0.02).add(
            ell(L(u, l, 0.55) + Z * 0.022, [0.032 * arm, 0.075, 0.031 * arm], (0, 0, x * 0.785)),
            'ua' + s,
            sk,
            0.014,
        ).add(
            ell(L(u, l, 0.48) - Z * 0.026, [0.031 * arm, 0.085, 0.029 * arm], (0, 0, x * 0.785)),
            'ua' + s,
            sk,
            0.014,
        )
        b.add(ell(l, [0.04 * arm] * 3), 'la' + s, sk, 0.02).add(
            cone(L(l, h, 0.06), L(l, h, 0.36), 0.041 * arm, 0.045 * arm), 'la' + s, sk, 0.018
        ).add(cone(L(l, h, 0.36), h, 0.044 * arm, 0.026 * arm), 'la' + s, sk, 0.018).add(
            ell(
                L(l, h, 0.22) + Z * 0.02 + U * 0.008,
                [0.026 * arm, 0.07, 0.024 * arm],
                (0, 0, x * 0.785),
            ),
            'la' + s,
            sk,
            0.012,
        )
        a, k_, f = V(J['ul' + s]), V(J['ll' + s]), V(J['ft' + s])
        sk_ = sk
        sk = leg or sk
        b.add(cone(a, k_, 0.088 * k, 0.062), 'ul' + s, sk, 0.04).add(
            ell(L(a, k_, 0.4) + Z * 0.03, [0.055, 0.13, 0.045]), 'ul' + s, sk, 0.02
        ).add(ell(k_ + Z * 0.02, [0.046, 0.05, 0.042]), 'll' + s, sk, 0.02).add(
            cone(k_, f, 0.05, 0.033), 'll' + s, sk, 0.02
        ).add(ell(L(k_, f, 0.3) - Z * 0.03, [0.042, 0.09, 0.035]), 'll' + s, sk, 0.02)
        sk = sk_


def boot(b, J, s, c, k=1.0, rough=0.85, metal=0):
    f = V(J['ft' + s])
    x = f[0]
    b.add(
        cone([x, 0.055, -0.045], [x * 1.04, 0.05, 0.06], 0.045 * k, 0.045 * k),
        'ft' + s,
        c,
        0.02,
        rough,
        metal,
    ).add(
        cone([x * 1.04, 0.05, 0.05], [x * 1.12, 0.034, 0.155], 0.043 * k, 0.031 * k, (1.25, 1, 1)),
        'ft' + s,
        c,
        0.02,
        rough,
        metal,
    ).add(
        cone([x, 0.05, -0.03], [x, 0.16, -0.012], 0.042 * k, 0.044 * k),
        {'ll' + s: 0.5, 'ft' + s: 0.5},
        c,
        0.02,
        rough,
        metal,
    )


# ============ BERSERKER: piel de oso por capucha, torso desnudo tatuado, dos hachas barbadas
def berserker():
    J = joints(
        dict(
            hips=[0, 1.02, 0],
            spine=[0, 1.14, 0],
            chest=[0, 1.35, 0],
            neck=[0, 1.63, 0.0],
            head=[0, 1.71, 0.015],
            sh=[0.06, 1.56, 0],
            ua=[0.215, 1.545, 0],
            la=[0.425, 1.325, 0],
            ha=[0.625, 1.11, 0],
            ul=[0.1, 0.97, 0],
            ll=[0.112, 0.535, 0.01],
            ft=[0.112, 0.09, -0.01],
        )
    )
    sk = [0.42, 0.27, 0.2]
    fur = [0.085, 0.055, 0.038]
    fur2 = [0.36, 0.26, 0.17]
    lea = [0.1, 0.05, 0.028]
    iron = [0.33, 0.33, 0.34]
    wrap = [0.42, 0.36, 0.27]
    blood = [0.3, 0.02, 0.012]
    hair = [0.33, 0.12, 0.045]
    b = FP('body', 0.0088, 2700)
    muscles(b, J, sk, 1.14, 1.28, [0.075, 0.06, 0.055])
    face(b, 1.775, 0.02, sk)
    b.displace(lambda p: fbm(p * 24, 2, 5) * 0.0035).paint(mottled(7, 0.25, 7))
    for y in (1.45, 1.40, 1.35):
        b.paint(
            ink([[0.02, y + 0.02, 0.12], [0.1, y, 0.115], [0.16, y - 0.03, 0.07]], 0.011, blood)
        )
    b.paint(ink([[-0.06, 1.80, 0.11], [0, 1.785, 0.14], [0.06, 1.80, 0.11]], 0.014, blood)).paint(
        ink([[0.0, 1.755, 0.14], [0, 1.70, 0.13]], 0.008, blood)
    )
    for i in range(3):
        c = L(J['uaL'], J['laL'], 0.3 + 0.22 * i) + Z * 0.05
        b.paint(
            ink(
                [c + V([-0.02, 0.02, 0]), c + V([0.02, -0.02, 0]), c + V([0.0, 0.03, -0.01])],
                0.0065,
                (0.05, 0.02, 0.01),
                0.7,
            )
        )
    for q in (
        [[-0.12, 1.47, 0.1], [-0.07, 1.41, 0.12], [-0.115, 1.36, 0.11]],
        [[-0.07, 1.47, 0.12], [-0.03, 1.42, 0.12], [-0.07, 1.37, 0.12]],
        [[-0.10, 1.415, 0.12], [-0.03, 1.415, 0.13]],
    ):
        b.paint(ink(q, 0.0065, (0.05, 0.02, 0.01), 0.7))
    b.paint(toplight(0.25, 1.1, 1.8, (0.62, 0.42, 0.32)))
    h_ = FP('hands', 0.0055, 900)
    for s, x in S2:
        fist(h_, J, s, sk, 1.14, 0.0165)
    h_.paint(
        lambda p, n, C, X: (
            C * (0.72 + 0.28 * np.clip(np.abs(fbm(p * 40, 2, 3)) * 4, 0, 1))[:, None],
            X,
        )
    )
    f = FP('pelt', 0.0115, 2560)
    Y = 1.925  # cabeza de oso con fauces sobre la frente, melena y manto
    f.add(ell([0, Y, -0.012], [0.142, 0.118, 0.15]), 'head', fur, 0.02, 0.97).add(
        cone([0, Y - 0.0, 0.09], [0, Y - 0.03, 0.25], 0.078, 0.05, (1.1, 0.85, 1)),
        'head',
        fur2,
        0.025,
        0.97,
    ).add(
        ell([0, Y - 0.002, 0.292], [0.032, 0.024, 0.024]),
        'head',
        [0.015, 0.012, 0.012],
        0.006,
        0.35,
    )
    f.add(
        cone([0, Y - 0.02, -0.06], [0, 1.62, -0.09], 0.12, 0.13),
        {'head': 0.45, 'neck': 0.55},
        fur,
        0.04,
        0.97,
    ).cut(ell([0, 1.755, 0.07], [0.088, 0.1, 0.13]), 0.012, (0.02, 0.012, 0.01)).cut(
        box([0, Y - 0.075, 0.2], [0.036, 0.016, 0.09], (0.12, 0, 0), 0.01),
        0.004,
        (0.12, 0.01, 0.01),
    )
    for x in (-1, 1):
        f.add(
            ell([x * 0.112, Y + 0.1, -0.03], [0.046, 0.05, 0.02], (0, x * 0.4, -x * 0.4)),
            'head',
            fur2,
            0.014,
            0.97,
        ).add(
            ell([x * 0.055, Y + 0.055, 0.095], [0.036, 0.022, 0.036]), 'head', fur, 0.015, 0.97
        ).cut(
            ell([x * 0.056, Y + 0.036, 0.143], [0.016, 0.012, 0.016]), 0.003, (0.005, 0.003, 0.003)
        )
        for i in range(3):
            f.add(
                cone(
                    [x * (0.026 + 0.015 * i), Y - 0.062, 0.255 - 0.042 * i],
                    [
                        x * (0.028 + 0.016 * i),
                        Y - 0.062 - [0.07, 0.042, 0.036][i],
                        0.262 - 0.042 * i,
                    ],
                    0.012,
                    0.002,
                ),
                'head',
                [0.8, 0.74, 0.56],
                0.002,
                0.4,
            )
    rng = np.random.RandomState(3)
    for r in range(3):
        n = [13, 17, 19][r]
        for i in range(n):
            a = (i + 0.5 * (r % 2)) / n * 2 * np.pi
            x, z = np.sin(a), np.cos(a)
            if z > 0.8 and r > 0:
                continue
            R = [0.115, 0.2, 0.262][r]
            yy = [1.64, 1.60, 1.555][r] - 0.02 * abs(x)
            l = 0.12 + 0.05 * rng.rand() + 0.03 * r
            q = V([x * R, yy, z * R * 0.72 - 0.015])
            e = V([x * (R + 0.05 + 0.02 * r), yy - l, z * (R * 0.72 + 0.055) - 0.02])
            bn = {'chest': 0.65, ('shL' if x > 0 else 'shR'): 0.35} if abs(x) > 0.45 else 'chest'
            f.add(
                curve(
                    [
                        q * V([0.6, 1, 0.6]) + V([0, 0.02, 0]),
                        q,
                        L(q, e, 0.55) + V([x * 0.018, 0.012, z * 0.018]),
                        e,
                    ],
                    [0.045, 0.052, 0.036, 0.004],
                ),
                bn,
                fur if (i + r) % 3 else fur2,
                0.012,
                0.97,
            )
    for r in range(6):
        yy = 1.5 - 0.125 * r
        n = 5 if r < 4 else 4
        for i in range(n):
            x = (i - (n - 1) / 2) * (0.078 - 0.004 * r) + (0.02 if r % 2 else -0.01)
            bn = (
                {'chest': 1}
                if r < 2
                else {'chest': 0.45, 'spine': 0.55}
                if r < 4
                else {'spine': 0.45, 'hips': 0.55}
            )
            f.add(
                curve(
                    [
                        [x, yy + 0.06, -0.11 - 0.008 * r],
                        [x * 1.05, yy - 0.03, -0.145 - 0.01 * r],
                        [x * 1.12, yy - 0.15 - 0.04 * rng.rand(), -0.15 - 0.014 * r],
                    ],
                    [0.045, 0.043, 0.004],
                ),
                bn,
                fur if (i + r) % 4 else fur2,
                0.012,
                0.97,
            )
    for s, x in S2:
        f.add(
            curve(
                [[x * 0.15, 1.58, 0.06], [x * 0.1, 1.52, 0.125], [x * 0.03, 1.475, 0.145]],
                [0.036, 0.03, 0.03],
                (1, 1, 0.7),
            ),
            'chest',
            fur2,
            0.012,
            0.97,
        )
        for i in (-1, 0, 1):
            f.add(
                cone(
                    [x * 0.02 + i * 0.014, 1.462, 0.155],
                    [x * 0.012 + i * 0.017, 1.425, 0.165],
                    0.0075,
                    0.001,
                ),
                'chest',
                [0.04, 0.03, 0.025],
                0.002,
                0.35,
            )
        f.add(
            cone(L(J['ll' + s], J['ft' + s], 0.42), L(J['ll' + s], J['ft' + s], 0.85), 0.066, 0.06),
            'll' + s,
            fur,
            0.012,
            0.97,
        )
    f.displace(
        lambda p: (
            (np.abs(fbm(p * V([42, 11, 42]), 2, 6)) * 0.03 - 0.006)
            * (1 - np.clip((p[:, 2] - 0.1) / 0.04, 0, 1) * (p[:, 1] > 1.8))
        )
    ).paint(mottled(6, 0.6, 14)).paint(toplight(0.38, 1.3, 1.9, (0.46, 0.36, 0.26)))
    m = FP('gear', 0.0085, 1000)
    m.add(
        band([0, 1.02, 0], 0.148, 0.032, 0.01, (0, 0, 0.04), (1, 1, 0.76)), 'hips', lea, 0.004, 0.7
    ).add(ell([0, 1.02, 0.118], [0.042, 0.045, 0.018]), 'hips', iron, 0.004, 0.4, 0.35).cut(
        ell([0, 1.02, 0.137], [0.02, 0.024, 0.012]), 0.003, (0.05, 0.02, 0.01)
    )
    for x0, w, y1, z0, z1, bn in [
        (0, 0.075, 0.6, 0.1, 0.135, 'hips'),
        (0, 0.085, 0.66, -0.1, -0.13, 'hips'),
        (-0.115, 0.05, 0.66, 0.03, 0.05, 'ulR'),
        (0.115, 0.05, 0.7, 0.03, 0.05, 'ulL'),
    ]:
        m.add(
            cone(
                [x0, 1.0, z0],
                [x0 * 1.15, y1, z1],
                w,
                w * 0.6,
                (1, 1, 0.2) if x0 == 0 else (0.3, 1, 1),
            ),
            {'hips': 0.5, bn: 0.5},
            lea,
            0.01,
            0.95,
        )
    m.add(
        curve(
            [[-0.17, 1.5, 0.07], [-0.05, 1.33, 0.115], [0.06, 1.18, 0.105], [0.12, 1.05, 0.07]],
            [0.018] * 4,
            (1, 1, 0.5),
        ),
        {'chest': 0.6, 'spine': 0.4},
        lea,
        0.003,
        0.7,
    )
    for s, x in S2:
        l, h = J['la' + s], J['ha' + s]
        for t in (0.45, 0.54, 0.63, 0.72, 0.81):
            m.add(
                torus(L(l, h, t), 0.047 - 0.02 * (t - 0.4), 0.0085, (0, 0, x * 0.755), (1, 1.6, 1)),
                'la' + s,
                wrap if s == 'L' else iron,
                0.003,
                0.8 if s == 'L' else 0.45,
                0 if s == 'L' else 0.3,
            )
        boot(m, J, s, lea, 1.0)
        for t in (0.45, 0.65, 0.82):
            m.add(
                torus(L(J['ll' + s], J['ft' + s], t), 0.066, 0.008, (0, 0, x * 0.1)),
                'll' + s,
                lea,
                0.002,
                0.8,
            )
    for x, l, rr in [(0, 0.2, 0.021), (-0.036, 0.15, 0.017), (0.036, 0.15, 0.017)]:
        m.add(
            curve(
                [
                    [x * 0.8, 1.70, 0.085],
                    [x, 1.645, 0.115],
                    [x * 0.9, 1.70 - l * 0.7, 0.14],
                    [x * 0.6, 1.70 - l, 0.125],
                ],
                [rr * 0.9, rr, rr * 0.7, rr * 0.3],
            ),
            {'head': 0.9, 'neck': 0.1},
            hair,
            0.01,
            0.9,
        )
    m.add(torus([0, 1.55, 0.137], 0.019, 0.006), 'head', iron, 0.002, 0.4, 0.35).paint(
        mottled(3, 0.45, 14)
    )
    w = []
    for s, x in S2:
        o, d, u, P = wframe(J, s)
        p = FP('axe' + s, 0.0072, 720)
        b_ = 'wp' + s
        p.add(
            curve(
                [P(-0.17, 0.012), P(-0.05), P(0.2, 0.0), P(0.44, 0.012)],
                [0.0155, 0.0145, 0.0145, 0.016],
            ),
            b_,
            [0.12, 0.06, 0.03],
            0.003,
            0.75,
        ).add(cone(P(-0.17, 0.012), P(-0.2, 0.02), 0.021, 0.017), b_, iron, 0.004, 0.4, 0.35)
        p.add(
            poly(
                P(0.385, 0.0),
                d,
                Z,
                [
                    (-0.03, -0.045),
                    (0.05, -0.04),
                    (0.1, -0.12),
                    (0.135, -0.215),
                    (0.205, -0.2),
                    (0.255, -0.1),
                    (0.27, 0.0),
                    (0.252, 0.095),
                    (0.21, 0.165),
                    (0.15, 0.1),
                    (0.085, 0.048),
                    (-0.03, 0.045),
                ],
                0.0165,
                0.06,
                0.1,
            ),
            b_,
            iron,
            0.004,
            0.32,
            0.35,
        )
        p.add(cone(P(0.35), P(0.42), 0.0275, 0.0275), b_, iron, 0.006, 0.4, 0.35).add(
            cone(P(0.385, -0.02), P(0.375, -0.14), 0.026, 0.003), b_, iron, 0.008, 0.35, 0.35
        )
        for z in (-0.12, -0.09, 0.16, 0.19):
            p.add(
                torus(P(z, 0.005), 0.0175, 0.0045, (1.57, 0, 0)),
                b_,
                wrap if z < 0 else lea,
                0.002,
                0.8,
            )

        def edge(pp, n, C, X, o=o, d=d):
            q = pp - o
            a = q @ d
            e = np.clip((a - 0.205) / 0.03, 0, 1)
            C = C * (1 - e[:, None] * 0.7) + V([0.62, 0.62, 0.63]) * e[:, None] * 0.7
            X = X.copy()
            X[:, 0] = np.where(e > 0.3, 0.2, X[:, 0])
            zz = q[:, 2] - 0.385
            run = (
                (np.abs(a - 0.125 - np.abs(((zz * 26) % 1) - 0.5) * 0.045) < 0.0075)
                & (np.abs(zz) < 0.1)
                & (a > 0.05)
            ).astype(np.float32)
            X[:, 2] = np.maximum(X[:, 2], run * 0.6)
            return C * (1 - 0.6 * run[:, None]), X

        w.append(p.paint(mottled(8 + x, 0.35, 26)).paint(edge))
    e = FP('eyes', 0.0045, 60)
    for x in (-1, 1):
        e.add(
            ell([x * 0.031, 1.774, 0.1], [0.0135, 0.0095, 0.009]),
            'head',
            [1, 0.4, 0.15],
            0.001,
            0.4,
            0,
            1,
        )
    st = stumps(
        J,
        dict(
            head=(0.052, 'neck', [0, 1, 0]),
            uaR=(0.05, 'shR', [-1, -0.6, 0]),
            uaL=(0.05, 'shL', [1, -0.6, 0]),
            ulR=(0.07, 'hips', [0, -1, 0]),
            ulL=(0.07, 'hips', [0, -1, 0]),
            spine=(0.085, 'hips', [0, 1, 0]),
        ),
    )
    return J, [b, h_, f, m, e] + w + st, ['wpR', 'wpL'], None


# ============ NIGROMANTE: osamenta coronada por un nimbo de costillas, sudario flotante y baculo
def nigromante():
    J = joints(
        dict(
            hips=[0, 1.12, 0],
            spine=[0, 1.25, 0],
            chest=[0, 1.45, 0],
            neck=[0, 1.73, 0.015],
            head=[0, 1.82, 0.035],
            sh=[0.05, 1.66, 0],
            ua=[0.185, 1.645, 0],
            la=[0.4, 1.4, 0],
            ha=[0.6, 1.18, 0],
            ul=[0.09, 1.06, 0],
            ll=[0.1, 0.58, 0.01],
            ft=[0.1, 0.09, -0.01],
        )
    )
    robe = [0.085, 0.07, 0.10]
    shroud = [0.34, 0.33, 0.31]
    bone = [0.66, 0.59, 0.43]
    gold = [0.36, 0.23, 0.08]
    sk = [0.40, 0.42, 0.36]
    b = FP('robe', 0.0118, 3400)
    b.add(
        ell([0, 1.18, 0], [0.125, 0.15, 0.095]), {'hips': 0.6, 'spine': 0.4}, robe, 0.05, 0.95
    ).add(ell([0, 1.36, 0], [0.115, 0.13, 0.088]), 'spine', robe, 0.05, 0.95).add(
        ell([0, 1.54, -0.008], [0.165, 0.15, 0.108]), 'chest', robe, 0.05, 0.95
    )
    b.add(
        skirt(0.115, 0.40, 1.2, 0.07, 0.013, 1.3, 0.92, 0.17, 10, 0.034, 0, -0.05, 1.25),
        'hips',
        robe,
        0.02,
        0.97,
    ).add(
        skirt(0.135, 0.31, 1.22, 0.50, 0.013, 0.4, 0.88, 0.2, 8, 0.024, 0.62, -0.03, 1.1, 1.5),
        'hips',
        shroud,
        0.01,
        0.96,
    )
    b.add(
        skirt(0.1, 0.27, 1.735, 1.47, 0.012, 0.9, 0.74, 0.10, 7, 0.02, 0.5, -0.01, 0.62, 0.5),
        'chest',
        shroud,
        0.012,
        0.96,
    )
    for s, x in S2:
        u, l, h = J['ua' + s], J['la' + s], J['ha' + s]
        b.add(cone(J['sh' + s], u, 0.062, 0.066), 'sh' + s, robe, 0.05, 0.95).add(
            cone(u, l, 0.06, 0.052), 'ua' + s, robe, 0.03, 0.95
        ).add(cone(l, L(l, h, 0.8), 0.052, 0.105), 'la' + s, robe, 0.03, 0.95).cut(
            cone(L(l, h, 0.45), L(l, h, 1.0), 0.02, 0.115), 0.006, (0.012, 0.008, 0.014)
        )
        for j, (t, dy, r) in enumerate(
            [(0.45, 0.17, 0.05), (0.62, 0.3, 0.055), (0.76, 0.42, 0.05)]
        ):
            q = L(l, h, t)
            b.add(
                curve(
                    [
                        q + V([0, -0.03, -0.02]),
                        q + V([0, -dy * 0.55, -0.045]),
                        q + V([x * 0.012, -dy, -0.06]),
                    ],
                    [r, r * 0.8, 0.006],
                    (0.5, 1, 1),
                ),
                'la' + s,
                robe if j < 2 else shroud,
                0.02,
                0.95,
            )
    b.displace(lambda p: fbm(p * V([19, 5, 19]), 2, 4) * 0.011).paint(mottled(5, 0.45, 8)).paint(
        lambda p, n, C, X: (C * (0.45 + 0.55 * np.clip((p[:, 1] - 0.05) / 0.6, 0, 1))[:, None], X)
    ).paint(toplight(0.2, 1.2, 1.9, (0.3, 0.27, 0.36)))
    k = FP('skull', 0.0068, 1300)
    face(k, 1.90, 0.035, bone, 1.02, True)
    for x in np.linspace(-0.032, 0.032, 6):
        k.add(
            ell([x, 1.822, 0.128 - abs(x) * 0.55], [0.0058, 0.012, 0.006]),
            'head',
            [0.74, 0.68, 0.5],
            0.001,
            0.4,
        )
    k.cut(
        box([0, 1.811, 0.12], [0.036, 0.0035, 0.03], (0, 0, 0), 0.001), 0.002, (0.01, 0.006, 0.006)
    ).add(cone(V(J['neck']) + V([0, -0.05, 0]), V(J['head']), 0.034, 0.03), 'neck', sk, 0.02)
    for i in range(4):
        k.add(
            ell([0, 1.70 + 0.032 * i, -0.028 + 0.006 * i], [0.017, 0.011, 0.02]),
            'neck',
            bone,
            0.004,
        )
    for s, x in S2:
        l, h = J['la' + s], J['ha' + s]
        k.add(cone(L(l, h, 0.45), L(l, h, 0.97), 0.017, 0.015), 'la' + s, bone, 0.006).add(
            cone(L(l, h, 0.45) + Z * 0.02, L(l, h, 0.97) + Z * 0.012, 0.012, 0.012),
            'la' + s,
            bone,
            0.004,
        )
    k.paint(cracksoot())
    h_ = FP('hands', 0.005, 1000)
    fist(h_, J, 'R', bone, 0.92, 0.017, m=(0.55, 0))
    claw(h_, J, 'L', bone, 0.125, 0.0092, 0.38, 0.6, [0.05, 0.03, 0.04])
    h_.paint(cracksoot())
    m = FP('regalia', 0.009, 2150)
    c = V([0, 1.93, -0.1])
    m.add(
        torus(c.tolist(), 0.215, 0.0135, (1.45, 0, 0)),
        {'chest': 0.5, 'neck': 0.5},
        gold,
        0.003,
        0.4,
        0.35,
    )
    for i in range(11):
        a = (i - 5) * 0.30
        q = V([np.sin(a), np.cos(a), 0])
        l = 0.25 + 0.12 * np.cos(a) + (0.06 if i % 2 else 0)
        t = V([0, 0, -1.0])
        m.add(
            curve(
                [c + q * 0.19, c + q * (0.215 + l * 0.45) + t * 0.035, c + q * (0.215 + l)],
                [0.017, 0.0145, 0.003],
            ),
            {'chest': 0.5, 'neck': 0.5},
            bone,
            0.006,
            0.55,
        )
    for s, x in S2:
        for i in range(5):
            y = 1.68 - 0.062 * i
            w_ = 0.19 + 0.012 * (i == 0) - 0.012 * i
            m.add(
                curve(
                    [
                        [x * 0.02, y + 0.02, -0.135],
                        [x * w_ * 0.8, y + 0.035, -0.1],
                        [x * w_, y, 0.02],
                        [x * w_ * 0.62, y - 0.035, 0.12],
                        [x * 0.03, y - 0.05, 0.14],
                    ],
                    [0.013, 0.0155, 0.0145, 0.013, 0.006],
                ),
                {'chest': 1} if i else {'chest': 0.7, 'sh' + s: 0.3},
                bone,
                0.004,
                0.55,
            )
        m.add(
            curve(
                [
                    [x * 0.14, 1.70, -0.05],
                    [x * 0.245, 1.76, -0.075],
                    [x * 0.30, 1.89, -0.07],
                    [x * 0.27, 2.01, -0.04],
                ],
                [0.03, 0.026, 0.017, 0.003],
            ),
            {'chest': 0.5, 'sh' + s: 0.5},
            bone,
            0.01,
            0.55,
        )
        m.add(
            curve(
                [
                    [x * 0.17, 1.68, 0.0],
                    [x * 0.29, 1.70, -0.015],
                    [x * 0.38, 1.79, -0.02],
                    [x * 0.40, 1.9, 0.0],
                ],
                [0.03, 0.025, 0.016, 0.003],
            ),
            {'chest': 0.35, 'sh' + s: 0.65},
            bone,
            0.01,
            0.55,
        )
    m.add(
        band([0, 1.2, 0], 0.142, 0.028, 0.009, (0, 0, 0), (1, 1, 0.8)),
        {'hips': 0.5, 'spine': 0.5},
        gold,
        0.003,
        0.45,
        0.35,
    )
    for i, (x, z, y) in enumerate(
        [
            (-0.1, 0.1, 1.05),
            (0.0, 0.135, 0.99),
            (0.1, 0.1, 1.06),
            (0.15, 0.0, 1.0),
            (-0.15, -0.01, 1.02),
        ]
    ):
        m.add(
            cone([x * 0.93, 1.19, z * 0.93], [x, y, z], 0.005, 0.005),
            'hips',
            gold,
            0.002,
            0.4,
            0.35,
        ).add(
            ell([x * 1.08, y - 0.03, z * 1.08], [0.036, 0.04, 0.042]), 'hips', bone, 0.003, 0.6
        ).add(
            box([x * 1.12, y - 0.065, z * 1.12], [0.02, 0.018, 0.018], (0, 0, 0), 0.008),
            'hips',
            bone,
            0.01,
            0.6,
        )
        q = nz([x, 0, z])
        r_ = V([q[2], 0, -q[0]])
        for e_ in (-1, 1):
            m.cut(
                ell(V([x * 1.08, y - 0.032, z * 1.08]) + q * 0.034 + r_ * e_ * 0.014, [0.0115] * 3),
                0.002,
                (0.01, 0.006, 0.008),
            )
    for x, w_, y1, z in [
        (0, 0.055, 0.42, 0.15),
        (-0.075, 0.022, 0.6, 0.14),
        (0.075, 0.022, 0.55, 0.14),
    ]:
        m.add(
            cone([x, 1.16, 0.118], [x * 1.1, y1, z + 0.09], w_, w_ * 0.85, (1, 1, 0.16)),
            {'hips': 0.55, 'ulR': 0.225, 'ulL': 0.225},
            gold if x else [0.24, 0.03, 0.05],
            0.004,
            0.8,
        )
    for i in range(5):
        m.paint(
            ink(
                [
                    [-0.022, 1.06 - 0.13 * i, 0.15],
                    [0.024 * (-1) ** i, 1.02 - 0.13 * i, 0.18],
                    [0.0, 0.975 - 0.13 * i, 0.2],
                ],
                0.0095,
                (0.05, 0.02, 0.03),
                0.6,
            )
        )
    m.displace(lambda p: fbm(p * 30, 2, 6) * 0.004).paint(mottled(6, 0.4, 16)).paint(
        cracksoot(0.6)
    ).paint(toplight(0.35, 1.5, 2.2, (0.74, 0.68, 0.54)))
    e = FP('eyes', 0.0045, 60)
    for x in (-1, 1):
        e.add(
            ell([x * 0.0315, 1.898, 0.113], [0.0125, 0.0105, 0.01]),
            'head',
            [1, 0.4, 0.15],
            0.001,
            0.4,
            0,
            1,
        )
    w = FP('staff', 0.0088, 1000)
    o, d, u, P = wframe(J, 'R')
    b_ = 'wpR'
    w.add(
        curve(
            [P(-1.0, 0.01), P(-0.6, -0.012), P(-0.2, 0.0), P(0.25, 0.0), P(0.62, 0.0)],
            [0.010, 0.0165, 0.0165, 0.0165, 0.021],
        ),
        b_,
        [0.13, 0.09, 0.07],
        0.004,
        0.8,
    )
    for a0, a1, n in ((-0.85, -0.1, 16), (0.12, 0.62, 11)):
        w.add(
            curve(
                [
                    P(z, 0.02 * np.cos(z * 16), 0.02 * np.sin(z * 16))
                    for z in np.linspace(a0, a1, n)
                ],
                [0.008] * n,
            ),
            b_,
            bone,
            0.004,
            0.55,
        )
    for i in range(5):
        a = i / 5 * 2 * np.pi
        ca, sa = np.cos(a), np.sin(a)
        w.add(
            curve(
                [
                    P(0.58, 0.014 * ca, 0.014 * sa),
                    P(0.67, 0.075 * ca, 0.075 * sa),
                    P(0.78, 0.098 * ca, 0.098 * sa),
                    P(0.90, 0.062 * ca, 0.062 * sa),
                    P(0.98 - 0.03 * (i % 2), 0.018 * ca, 0.018 * sa),
                ],
                [0.018, 0.015, 0.0135, 0.0105, 0.003],
            ),
            b_,
            bone,
            0.008,
            0.55,
        )
    w.add(ell(P(0.775), [0.058] * 3), b_, [1, 0.5, 0.3], 0.001, 0.3, 0, 1).add(
        torus(P(0.62), 0.034, 0.011, (1.57, 0, 0)), b_, gold, 0.004, 0.4, 0.35
    )
    for a in (-1, 1):
        w.add(
            curve([P(0.62, 0.03 * a), P(0.5, 0.055 * a), P(0.36, 0.05 * a)], [0.004] * 3),
            b_,
            gold,
            0.002,
            0.4,
            0.35,
        ).add(ell(P(0.335, 0.05 * a), [0.021, 0.021, 0.026]), b_, bone, 0.004, 0.6)

    def orb(pp, n, C, X):
        X = X.copy()
        q = np.linalg.norm(pp - P(0.775), axis=1)
        X[:, 2] = np.where(q < 0.062, 1, X[:, 2])
        return C, X

    w.paint(mottled(4, 0.35, 20)).paint(orb)
    st = stumps(
        J,
        dict(
            head=(0.036, 'neck', [0, 1, 0]),
            uaR=(0.045, 'shR', [-1, -0.6, 0]),
            uaL=(0.045, 'shL', [1, -0.6, 0]),
            spine=(0.075, 'hips', [0, 1, 0]),
        ),
        (0.09, 0.03, 0.10),
    )

    def wt(name, v, W, B):
        i = B.index
        if name == 'robe':
            low = np.clip((1.1 - v[:, 1]) / 0.55, 0, 1)
            t = (low > 0) & (W[:, i('hips')] > 0.4)
            sd = np.clip(v[:, 0] / 0.2 * 0.5 + 0.5, 0, 1)
            kn = np.clip((0.62 - v[:, 1]) / 0.45, 0, 1) * 0.5
            k_ = low * 0.6
            H = np.where(t, W[:, i('hips')], 0)
            W[:, i('hips')] -= H * k_
            for s, sw in (('R', 1 - sd), ('L', sd)):
                W[:, i('ul' + s)] += H * k_ * sw * (1 - kn)
                W[:, i('ll' + s)] += H * k_ * sw * kn
        return W

    return J, [b, k, h_, m, e, w] + st, ['wpR'], wt


# ============ JARL DEL TUMULO: arnes regio, corona-yelmo, manto, capa por huesos y espadon
def jarl():
    J = joints(
        dict(
            hips=[0, 1.0, 0],
            spine=[0, 1.13, 0],
            chest=[0, 1.34, 0],
            neck=[0, 1.62, 0],
            head=[0, 1.70, 0.015],
            sh=[0.065, 1.55, 0],
            ua=[0.24, 1.535, 0],
            la=[0.45, 1.315, 0],
            ha=[0.645, 1.115, 0],
            ul=[0.115, 0.95, 0],
            ll=[0.13, 0.525, 0.01],
            ft=[0.13, 0.095, -0.01],
        )
    )
    st_ = [0.30, 0.315, 0.35]
    st2 = [0.12, 0.125, 0.145]
    gold = [0.56, 0.35, 0.1]
    mail = [0.10, 0.10, 0.11]
    fur = [0.42, 0.39, 0.35]
    cap = [0.42, 0.022, 0.026]
    lea = [0.07, 0.035, 0.022]
    hair = [0.52, 0.50, 0.45]
    M = 0.35
    b = FP('mail', 0.0125, 2300)
    b.add(ell([0, 1.02, 0], [0.17, 0.12, 0.125]), 'hips', mail, 0.05, 0.6, 0.2).add(
        ell([0, 1.2, 0], [0.15, 0.14, 0.115]), 'spine', mail, 0.05, 0.6, 0.2
    ).add(ell([0, 1.42, -0.005], [0.2, 0.17, 0.135]), 'chest', mail, 0.05, 0.6, 0.2).add(
        cone([0, 1.52, 0], [0, 1.70, 0.0], 0.085, 0.07), 'neck', mail, 0.04, 0.6, 0.2
    )
    b.add(
        skirt(0.165, 0.245, 1.06, 0.60, 0.013, 0.4, 0.85, 0.03, 8, 0.012, 0.0, 0, 0.9),
        'hips',
        mail,
        0.01,
        0.6,
        0.2,
    )
    for s, x in S2:
        u, l, h = J['ua' + s], J['la' + s], J['ha' + s]
        b.add(cone(J['sh' + s], u, 0.07, 0.078), 'sh' + s, mail, 0.04, 0.6, 0.2).add(
            cone(u, l, 0.076, 0.06), 'ua' + s, mail, 0.03, 0.6, 0.2
        ).add(cone(l, h, 0.058, 0.038), 'la' + s, mail, 0.03, 0.6, 0.2)
        b.add(cone(J['ul' + s], J['ll' + s], 0.1, 0.07), 'ul' + s, lea, 0.03, 0.8).add(
            cone(J['ll' + s], J['ft' + s], 0.066, 0.05), 'll' + s, lea, 0.03, 0.8
        )

    def rings(p, n, C, X):
        r = np.sin(p[:, 1] * 330 + np.sin(np.arctan2(p[:, 0], p[:, 2]) * 46) * 1.2) > 0.1
        return C * np.where(r & (C[:, 0] > 0.085), 1.5, 0.7)[:, None], X

    b.paint(rings).paint(toplight(0.2))
    a = FP('plate', 0.0074, 6700)
    a.add(ell([0, 1.41, 0.012], [0.215, 0.17, 0.15]), 'chest', st_, 0.01, 0.42, M).add(
        ell([0, 1.27, 0.012], [0.168, 0.12, 0.133]),
        {'spine': 0.7, 'chest': 0.3},
        st_,
        0.02,
        0.42,
        M,
    ).cut(box([0, 1.62, 0], [0.13, 0.075, 0.2], (0, 0, 0), 0.03), 0.02).cut(
        box([0, 1.14, 0], [0.3, 0.045, 0.3], (0, 0, 0), 0.01), 0.004
    )
    a.add(
        cone([0, 1.2, 0.152], [0, 1.49, 0.163], 0.013, 0.02, (1, 1, 0.8)),
        'chest',
        gold,
        0.008,
        0.35,
        M,
    )
    for s, x in S2:
        for i in range(5):
            y = 1.485 - 0.05 * i
            w_ = 0.165 - 0.012 * i
            a.add(
                curve(
                    [
                        [x * 0.012, y - 0.012, 0.163],
                        [x * w_ * 0.62, y + 0.012, 0.142],
                        [x * w_ * 1.12, y + 0.022, 0.07],
                    ],
                    [0.0145, 0.0155, 0.005],
                ),
                'chest' if i < 4 else 'spine',
                gold if i == 0 else st_,
                0.004,
                0.38,
                M,
            )
    a.add(
        band([0, 1.54, 0.0], 0.118, 0.03, 0.012, (-0.12, 0, 0), (1.05, 1, 0.95)),
        {'chest': 0.7, 'neck': 0.3},
        st2,
        0.004,
        0.42,
        M,
    )
    a.add(
        band([0, 1.085, 0], 0.176, 0.036, 0.014, (0, 0, 0), (1, 1, 0.76)), 'hips', lea, 0.003, 0.7
    ).add(ell([0, 1.075, 0.148], [0.052, 0.052, 0.02]), 'hips', gold, 0.004, 0.35, M).cut(
        ell([0, 1.075, 0.17], [0.025, 0.025, 0.015]), 0.003, (0.03, 0.02, 0.02)
    )
    for x, z, ry, bn in [
        (-0.135, 0.095, -0.75, 'ulR'),
        (0.135, 0.095, 0.75, 'ulL'),
        (-0.185, -0.01, -1.57, 'ulR'),
        (0.185, -0.01, 1.57, 'ulL'),
        (-0.05, 0.142, -0.12, 'ulR'),
        (0.05, 0.142, 0.12, 'ulL'),
    ]:
        for j in range(2):
            n_ = V([np.sin(ry), 0, np.cos(ry)])
            a.add(
                poly(
                    V([x, 1.03 - 0.125 * j, z]) + n_ * (0.014 + 0.022 * j),
                    [np.cos(ry), 0, -np.sin(ry)],
                    [0, 1, 0],
                    [
                        (-0.05, 0.02),
                        (0.05, 0.02),
                        (0.056 + 0.004 * j, -0.11),
                        (0.0, -0.165),
                        (-0.056 - 0.004 * j, -0.11),
                    ],
                    0.0085,
                    0.016,
                    0.45,
                ),
                {'hips': 0.6 - 0.25 * j, bn: 0.4 + 0.25 * j},
                st_,
                0.002,
                0.4,
                M,
            )
    for s, x in S2:
        u, l, h = V(J['ua' + s]), V(J['la' + s]), V(J['ha' + s])
        A = nz(l - u)
        U = V([-A[1], A[0], 0]) * x
        F = nz(h - l)
        for j, (t, r, rz) in enumerate(
            [
                (-0.005, (0.15, 0.112, 0.142), 0.3),
                (0.055, (0.125, 0.09, 0.125), 0.62),
                (0.11, (0.105, 0.078, 0.108), 0.8),
            ]
        ):
            a.add(
                shell(
                    u + A * t + U * (0.022 - 0.004 * j), r, 0.011, (0, 0, -x * rz), 0.02 + 0.05 * j
                ),
                {'ua' + s: 0.55 + 0.2 * j, 'sh' + s: 0.45 - 0.2 * j} if j < 2 else 'ua' + s,
                st_ if j % 2 == 0 else st2,
                0.002,
                0.4,
                M,
            )
        a.add(
            torus(u + U * 0.03, 0.139, 0.0095, (0, 0, -x * 0.3), (1.06, 1, 1)),
            {'ua' + s: 0.55, 'sh' + s: 0.45},
            gold,
            0.003,
            0.35,
            M,
        )
        for j, (p0, p1) in enumerate(
            [
                ((0.0, 0.13, 0.0), (0.045, 0.27, -0.02)),
                ((0.075, 0.095, 0.0), (0.17, 0.2, -0.015)),
                ((-0.075, 0.12, 0.0), (-0.075, 0.235, -0.02)),
            ]
        ):
            a.add(
                cone(
                    u + V([x * p0[0], p0[1], p0[2]]), u + V([x * p1[0], p1[1], p1[2]]), 0.021, 0.002
                ),
                {'ua' + s: 0.55, 'sh' + s: 0.45},
                st2 if j else gold,
                0.008,
                0.35,
                M,
            )
        a.add(
            shell(
                l - Z * 0.012 + U * 0.006, (0.072, 0.066, 0.07), 0.01, (-1.2, 0, -x * 0.785), -0.25
            ),
            'la' + s,
            st_,
            0.003,
            0.4,
            M,
        ).add(cone(l - Z * 0.06, l - Z * 0.125, 0.02, 0.002), 'la' + s, st2, 0.008, 0.35, M)
        a.add(cone(L(l, h, 0.28), L(l, h, 0.86), 0.066, 0.048), 'la' + s, st_, 0.003, 0.4, M).add(
            poly(
                L(l, h, 0.55) + U * 0.055,
                F,
                Z,
                [(-0.12, -0.04), (0.1, -0.032), (0.13, 0), (0.1, 0.032), (-0.12, 0.04), (-0.16, 0)],
                0.012,
                0.02,
                0.4,
            ),
            'la' + s,
            st2,
            0.003,
            0.4,
            M,
        )
        for t in (0.3, 0.85):
            a.add(
                torus(L(l, h, t), 0.066 - 0.03 * (t - 0.3), 0.008, (0, 0, x * 0.785)),
                'la' + s,
                gold,
                0.002,
                0.35,
                M,
            )
        k_, f_ = V(J['ll' + s]), V(J['ft' + s])
        a.add(
            cone(L(k_, f_, 0.12), L(k_, f_, 0.84), 0.076, 0.057), 'll' + s, st_, 0.004, 0.4, M
        ).add(
            curve([L(k_, f_, 0.12) + Z * 0.075, L(k_, f_, 0.8) + Z * 0.055], [0.014, 0.01]),
            'll' + s,
            st2,
            0.008,
            0.4,
            M,
        ).add(ell(k_ + Z * 0.045, [0.064, 0.07, 0.045]), 'll' + s, st_, 0.004, 0.4, M).add(
            cone(k_ + Z * 0.08, k_ + V([0, 0.06, 0.13]), 0.02, 0.002),
            'll' + s,
            gold,
            0.012,
            0.35,
            M,
        )
        a.add(
            ell(L(J['ul' + s], k_, 0.5) + Z * 0.03, [0.078, 0.14, 0.078]),
            'ul' + s,
            st2,
            0.004,
            0.42,
            M,
        )
        boot(a, J, s, st_, 1.18, 0.4, M)
        for j in range(3):
            a.add(
                torus(
                    [f_[0] * (1.03 + 0.03 * j), 0.055 - 0.006 * j, 0.035 + 0.04 * j],
                    0.052 - 0.004 * j,
                    0.0065,
                    (1.35, 0, 0),
                    (1.05, 1, 0.85),
                ),
                'ft' + s,
                st2,
                0.002,
                0.4,
                M,
            )
    Y = 1.80
    a.add(ell([0, Y + 0.005, 0.01], [0.101, 0.125, 0.122]), 'head', st_, 0.008, 0.38, M).add(
        cone([0, Y - 0.03, 0.02], [0, Y - 0.09, 0.055], 0.092, 0.05), 'head', st_, 0.02, 0.38, M
    ).cut(box([0, Y - 0.17, -0.02], [0.2, 0.06, 0.2]), 0.004)
    a.add(
        cone([0, Y + 0.1, 0.09], [0, Y - 0.04, 0.139], 0.012, 0.011), 'head', gold, 0.006, 0.35, M
    )
    for x in (-1, 1):
        a.cut(
            ell([x * 0.038, Y - 0.004, 0.125], [0.031, 0.0095, 0.05], (0, 0, -x * 0.18)),
            0.003,
            (0.008, 0.004, 0.004),
        )
        a.add(
            cone([x * 0.012, Y + 0.012, 0.135], [x * 0.078, Y + 0.027, 0.09], 0.009, 0.008),
            'head',
            gold,
            0.003,
            0.35,
            M,
        )
    a.cut(
        box([0, Y - 0.085, 0.12], [0.0055, 0.05, 0.05], (0, 0, 0), 0.002),
        0.002,
        (0.008, 0.004, 0.004),
    )
    for x in (-1, 1):
        for j in range(3):
            a.cut(
                ell([x * (0.024 + 0.012 * j), Y - 0.06 - 0.014 * j, 0.115], [0.0042, 0.012, 0.03]),
                0.001,
                (0.008, 0.004, 0.004),
            )
    a.add(
        band([0, Y + 0.062, 0.006], 0.108, 0.02, 0.0105, (0, 0, 0), (1, 1, 1.12)),
        'head',
        gold,
        0.003,
        0.32,
        M,
    )
    for i in range(9):
        t = i / 9 * 2 * np.pi
        x, z = np.sin(t), np.cos(t)
        hg = 0.25 if i == 0 else 0.20 if i in (1, 8) else 0.155
        a.add(
            poly(
                V([x * 0.108, Y + 0.07, z * 0.121 + 0.006]),
                V([z, 0, -x]),
                V([x * 0.32, 1, z * 0.32]),
                [
                    (-0.026, -0.012),
                    (0.026, -0.012),
                    (0.013, hg * 0.45),
                    (0.021, hg * 0.6),
                    (0, hg),
                    (-0.021, hg * 0.6),
                    (-0.013, hg * 0.45),
                ],
                0.0095,
                0.014,
                0.3,
            ),
            'head',
            gold,
            0.003,
            0.32,
            M,
        )
    a.displace(lambda p: np.clip(fbm(p * 34, 2, 9), -0.3, 0.3) * 0.0035).paint(
        mottled(3, 0.3, 12)
    ).paint(worn(a, (0.52, 0.52, 0.55), 0.55))
    a.paint(
        lambda p, n, C, X: (
            np.where(
                (np.clip(fbm(p * 8, 3, 21) - 0.12, 0, 1) * 4 > 0.35)[:, None] & (C[:, 2:] > 0.1),
                C * 0.6 + V([0.09, 0.03, 0.012]) * 0.4,
                C,
            ),
            X,
        )
    ).paint(toplight(0.25, 1.3, 2.0, (0.62, 0.62, 0.66)))
    for s, x in S2:
        for i in range(4):
            a.paint(
                ink(
                    [[x * 0.05, 1.45 - 0.055 * i, 0.17], [x * 0.1, 1.462 - 0.055 * i, 0.14]],
                    0.0068,
                    (0.05, 0.015, 0.01),
                    0.7,
                )
            )
    h_ = FP('hands', 0.0058, 1150)
    for s, x in S2:
        fist(h_, J, s, st2, 1.16, 0.0195, plate=st_, m=(0.45, M))
    f = FP('mantle', 0.0135, 1300)
    rng = np.random.RandomState(5)
    for r in range(2):
        n = [15, 18][r]
        for i in range(n):
            t = (i + 0.5 * r) / n * 2 * np.pi
            x, z = np.sin(t), np.cos(t)
            if z > 0.72:
                continue
            R = [0.115, 0.185][r]
            yy = [1.665, 1.625][r]
            l = 0.11 + 0.05 * rng.rand()
            q = V([x * R, yy, z * R * 0.78 - 0.01])
            e = V([x * (R + 0.075), yy - l * (0.75 + 0.25 * r), z * (R * 0.78 + 0.08) - 0.015])
            bn = {'chest': 0.7, ('shL' if x > 0 else 'shR'): 0.3} if abs(x) > 0.5 else 'chest'
            f.add(
                curve([q, L(q, e, 0.5) + V([x * 0.02, 0.022, z * 0.02]), e], [0.046, 0.04, 0.005]),
                bn,
                fur,
                0.012,
                0.97,
            )
    for x, l, rr, z in [
        (0, 0.25, 0.03, 0.14),
        (-0.045, 0.2, 0.022, 0.125),
        (0.045, 0.2, 0.022, 0.125),
    ]:
        f.add(
            curve(
                [
                    [x * 0.8, 1.705, 0.1],
                    [x, 1.65, z + 0.02],
                    [x * 1.05, 1.69 - l * 0.65, z + 0.035],
                    [x * 0.8, 1.69 - l, z + 0.03],
                ],
                [rr, rr, rr * 0.75, rr * 0.3],
            ),
            {'head': 0.75, 'chest': 0.25},
            hair,
            0.006,
            0.9,
        ).add(
            torus([x * 1.02, 1.69 - l * 0.72, z + 0.034], rr * 0.78, 0.006),
            {'head': 0.75, 'chest': 0.25},
            gold,
            0.001,
            0.35,
            M,
        )
    f.displace(lambda p: np.abs(fbm(p * V([46, 13, 46]), 2, 6)) * 0.022 - 0.004).paint(
        mottled(6, 0.55, 14)
    ).paint(toplight(0.3, 1.3, 1.8, (0.72, 0.7, 0.66)))
    extra = ['wpR']
    X0 = [-0.19, 0, 0.19]
    for c in range(3):
        x = X0[c]
        zz = -0.02 * (c == 1)
        pts = [[x, 1.60, -0.135 + zz], [x * 1.25, 1.18, -0.215 + zz], [x * 1.5, 0.72, -0.27 + zz]]
        for j in range(3):
            n_ = 'c%d%d' % (c, j)
            J[n_] = pts[j]
            extra.append(n_)

    def cf(p):
        t = np.clip((1.62 - p[:, 1]) / 1.46, 0, 1.1)
        hw = 0.2 + 0.17 * t**0.8
        zc = -0.13 - 0.2 * t**0.75
        x = p[:, 0] / hw
        fo = 0.026 * t**0.7 * np.cos(p[:, 0] * (38 - 12 * t)) + 0.045 * (x * x) * (1 - t * 0.4)
        d = np.abs(p[:, 2] - (zc + fo)) - (0.0115 - 0.003 * t)
        hem = (
            0.13
            + 0.10 * np.abs(np.sin(p[:, 0] * 17 + 0.6)) * np.abs(np.sin(p[:, 0] * 7 + 1.1))
            + 0.05 * np.sin(p[:, 0] * 41)
        )
        hole = 0.045 - np.hypot(p[:, 0] - 0.17, (p[:, 1] - 0.46) * 0.55)
        return np.maximum.reduce(
            [
                d * 0.7,
                (np.abs(p[:, 0]) - hw) * 0.9,
                (hem - p[:, 1]) * 0.7,
                (p[:, 1] - 1.63),
                hole * 0.8,
            ]
        )

    cf.bb = (V([-0.42, 0.05, -0.42]), V([0.42, 1.64, 0.0]))
    k = FP('cape', 0.0125, 1700)
    k.add(cf, 'chest', cap, 0.0, 0.92)

    def capcol(p, n, C, X):
        t = np.clip((1.62 - p[:, 1]) / 1.46, 0, 1)
        hw = 0.2 + 0.17 * t**0.8
        e = np.abs(p[:, 0]) / hw
        C = C * (1.25 - 0.75 * t)[:, None] * (1 + 0.35 * np.cos(p[:, 0] * (38 - 12 * t)))[:, None]
        bd = ((e > 0.86) & (e < 0.95))[:, None]
        C = np.where(bd, V([0.36, 0.22, 0.07]) * (1.1 - 0.6 * t)[:, None], C)
        C = np.where((n[:, 2] > 0)[:, None], C * 0.35, C)
        q = p[:, :2] - V([0, 1.02])
        s_ = (
            (np.abs(q[:, 0]) < 0.012) & (np.abs(q[:, 1]) < 0.2)
            | (np.abs(q[:, 0]) < 0.06) & (np.abs(q[:, 1] - 0.12) < 0.011)
            | (np.abs(np.hypot(q[:, 0], q[:, 1] + 0.02) - 0.105) < 0.0105)
        )
        C = np.where((s_ & (n[:, 2] < 0))[:, None], V([0.5, 0.32, 0.1]), C)
        m = np.clip((0.45 - p[:, 1]) / 0.4, 0, 1)[:, None] * 0.6
        return C * (1 - m) + V([0.03, 0.02, 0.018]) * m, X

    k.paint(mottled(2, 0.35, 9)).paint(capcol)
    e = FP('eyes', 0.0042, 70)
    for x in (-1, 1):
        e.add(
            ell([x * 0.036, Y - 0.004, 0.115], [0.019, 0.0065, 0.012], (0, 0, -x * 0.18)),
            'head',
            [1, 0.4, 0.15],
            0.001,
            0.4,
            0,
            1,
        )
    w = FP('sword', 0.0075, 1700)
    o, d, u, P = wframe(J, 'R')
    b_ = 'wpR'
    w.add(
        poly(
            P(0),
            d,
            Z,
            [
                (-0.075, 0.13),
                (0.075, 0.13),
                (0.1, 0.2),
                (0.08, 0.32),
                (0.083, 0.95),
                (0.1, 1.15),
                (0.068, 1.40),
                (0, 1.58),
                (-0.068, 1.40),
                (-0.1, 1.15),
                (-0.083, 0.95),
                (-0.08, 0.32),
                (-0.1, 0.2),
            ],
            0.018,
            0.055,
            0.07,
        ),
        b_,
        [0.36, 0.37, 0.40],
        0.004,
        0.25,
        M,
    )
    for q in (-1, 1):
        w.cut(
            cone(P(0.24, 0, q * 0.022), P(1.0, 0, q * 0.022), 0.0115, 0.0115),
            0.004,
            (0.05, 0.02, 0.015),
        )
        w.add(
            curve(
                [P(0.115), P(0.105, q * 0.11), P(0.13, q * 0.2), P(0.215, q * 0.245)],
                [0.03, 0.026, 0.02, 0.003],
            ),
            b_,
            gold,
            0.006,
            0.32,
            M,
        )
    w.add(cone(P(-0.27), P(0.1), 0.0165, 0.0195), b_, lea, 0.003, 0.75).add(
        ell(P(-0.305), [0.034] * 3), b_, gold, 0.004, 0.32, M
    ).add(cone(P(-0.33), P(-0.365), 0.016, 0.004), b_, gold, 0.004, 0.32, M).add(
        ell(P(0.115), [0.036, 0.036, 0.032]), b_, gold, 0.008, 0.32, M
    )
    for z in (-0.235, -0.13, -0.02, 0.065):
        w.add(torus(P(z), 0.0205, 0.0045, (1.57, 0, 0)), b_, gold, 0.002, 0.4, M)

    def runes(p, n, C, X):
        q = p - o
        x, z = q @ d, q[:, 2]
        X = X.copy()
        c = (z - 0.24) / 0.074
        i = np.floor(c)
        t = c - i - 0.5
        g = np.abs(x * 30)
        pat = np.where(
            i % 3 == 0,
            np.abs(np.abs(t) - g * 0.9),
            np.where(
                i % 3 == 1,
                np.minimum(np.abs(g - 0.08), np.abs(t - g * 0.5)),
                np.minimum(np.abs(t + 0.25 - g * 0.6), np.abs(t - 0.15 + g * 0.6)),
            ),
        )
        r = ((pat < 0.13) & (np.abs(x) < 0.0165) & (z > 0.24) & (z < 1.0)).astype(np.float32)
        X[:, 2] = np.maximum(X[:, 2], r * 0.85)
        e_ = np.clip((np.abs(x) - 0.055) / 0.02, 0, 1) * (z > 0.2)
        C = C * (1 - e_[:, None] * 0.6) + V([0.7, 0.7, 0.72]) * e_[:, None] * 0.6
        X[:, 0] = np.where(e_ > 0.3, 0.16, X[:, 0])
        return C * (1 - 0.5 * r[:, None]), X

    w.paint(mottled(8, 0.25, 24)).paint(runes)

    def wt(name, v, W, B):
        if name == 'cape':
            W[:] = 0
            t = np.clip((1.60 - v[:, 1]) / 1.44, 0, 0.999) * 3
            x = np.clip(v[:, 0] / (0.19 * (1 + 0.23 * t)) + 1, 0, 1.999)
            c = np.floor(x).astype(int)
            fx = x - c
            j = np.floor(t - 0.5).astype(int)
            fj = t - 0.5 - j
            for a_, wa in ((c, 1 - fx), (c + 1, fx)):
                for b2, wb in ((np.clip(j, 0, 2), 1 - fj), (np.clip(j + 1, 0, 2), fj)):
                    np.add.at(
                        W,
                        (
                            np.arange(len(v)),
                            [B.index('c%d%d' % (p_, q_)) for p_, q_ in zip(a_, b2)],
                        ),
                        wa * wb,
                    )
            top = np.clip((v[:, 1] - 1.5) / 0.1, 0, 1)[:, None]
            W *= 1 - top
            W[:, B.index('chest')] += top[:, 0]
        return W

    st = stumps(
        J,
        dict(
            head=(0.06, 'neck', [0, 1, 0]),
            uaR=(0.065, 'shR', [-1, -0.6, 0]),
            uaL=(0.065, 'shL', [1, -0.6, 0]),
            ulR=(0.085, 'hips', [0, -1, 0]),
            ulL=(0.085, 'hips', [0, -1, 0]),
            spine=(0.11, 'hips', [0, 1, 0]),
        ),
    )
    return J, [b, a, h_, f, k, e, w] + st, extra, wt


if __name__ == '__main__':
    out = os.path.join(ROOT, 'src/data/foes-data.js')
    cur = {}
    if os.path.exists(out):
        cur = json.loads(open(out).read().split('=', 1)[1].rstrip().rstrip(';'))
    F = dict(berserker=berserker, nigromante=nigromante, jarl=jarl)
    for t in sys.argv[1:] or list(F):
        J, parts, extra, wt = F[t]()
        B = BN + extra
        if wt:
            for p in parts:

                def wrap(bs, p=p, mesh=p.mesh):
                    v, n, f, W, C, X = mesh(bs)
                    return v, n, f, wt(p.name, v, W, bs), C, X

                p.mesh = wrap
        tmp = '/tmp/foe_%s.js' % t
        print('==', t, flush=True)
        export(parts, B, tmp, 'X')
        d = json.loads(open(tmp).read().split('=', 1)[1].rstrip().rstrip(';'))
        os.remove(tmp)
        cur[t] = dict(rest={k: list(map(float, v)) for k, v in J.items() if k in B}, **d)
    open(out, 'w').write(
        'export const FOES='
        + json.dumps({k: cur[k] for k in F if k in cur}, separators=(',', ':'))
        + ';\n'
    )
    print(os.path.getsize(out) // 1024, 'KB')
