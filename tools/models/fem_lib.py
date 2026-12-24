"""Base femenina atletica + utilidades comunes (laminas de tela con pesos suaves, plumas/cintas como mallas, mechones, oclusion).
La usan tools/models/cazador_build.py y tools/models/picaro_build.py"""

import sys, os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sculpt import *

J = dict(
    hips=[0, 1.0, 0],
    spine=[0, 1.125, 0],
    chest=[0, 1.32, 0],
    neck=[0, 1.548, -0.008],
    head=[0, 1.628, 0.012],
)
for s, g in (('R', -1), ('L', 1)):
    J['sh' + s] = [g * 0.055, 1.505, 0]
    J['ua' + s] = [g * 0.192, 1.495, -0.012]
    J['la' + s] = [g * 0.390, 1.30, -0.02]
    J['ha' + s] = [g * 0.578, 1.115, 0]
    J['ul' + s] = [g * 0.098, 0.94, 0]
    J['ll' + s] = [g * 0.128, 0.515, 0.012]
    J['ft' + s] = [g * 0.142, 0.09, -0.018]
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
ARM = 0.785
nz = lambda v: V(v) / max(np.linalg.norm(v), 1e-9)


def seg(a, b, t, o=(0, 0, 0)):
    return V(J[a]) * (1 - t) + V(J[b]) * t + V(o)


def obox(m, ax, hs, rnd=0.006):
    """caja orientada: ax = columnas ejes"""
    m, ax, hs = V(m), V(ax), V(hs)

    def f(p):
        q = np.abs((p - m) @ ax) - (hs - rnd)
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - rnd

    r = np.linalg.norm(hs)
    f.bb = (m - r, m + r)
    return f


def frame(d, up=(0, 0, 1)):
    d = nz(d)
    x = np.cross(d, V(up))
    x = nz(x) if np.linalg.norm(x) > 1e-4 else V([1, 0, 0])
    return np.stack([x, d, nz(np.cross(x, d))], 1)


def body(torso, arm, fore, hand, leg, shin, res=0.0115, tris=5200):
    """cuerpo entero sin cabeza. torso/arm/...: color lineal por zona (piel o prenda)"""
    b = Part('body', res, tris)
    b.add(ell([0, 0.980, -0.004], [0.156, 0.118, 0.110]), 'hips', leg, 0.05)
    b.add(
        ell([0, 1.155, -0.002], [0.110, 0.145, 0.081]), {'spine': 0.85, 'hips': 0.15}, torso, 0.07
    )
    b.add(ell([0, 1.375, -0.010], [0.158, 0.178, 0.112]), 'chest', torso, 0.06)
    b.add(ell([0, 1.485, -0.012], [0.150, 0.060, 0.076]), 'chest', torso, 0.05)
    b.add(cone([0, 1.50, -0.022], [0, 1.645, 0.006], 0.054, 0.047), 'neck', torso, 0.045)
    for s, g in S:
        m = lambda x, y, z: [g * x, y, z]
        b.add(
            ell(m(0.070, 0.945, -0.066), [0.078, 0.092, 0.072]),
            {'hips': 0.6, 'ul' + s: 0.4},
            leg,
            0.035,
        )  # gluteo
        b.add(ell(m(0.118, 0.985, 0.0), [0.050, 0.085, 0.075]), 'hips', leg, 0.04)  # cresta iliaca
        b.add(
            ell(m(0.064, 1.402, 0.062), [0.068, 0.064, 0.050], (0.15, g * 0.25, 0)),
            'chest',
            torso,
            0.035,
        )  # pecho (bajo prenda)
        b.add(
            ell(m(0.128, 1.33, -0.045), [0.048, 0.150, 0.062], (0, 0, g * -0.2)),
            'chest',
            torso,
            0.035,
        )  # dorsal
        b.add(
            ell(m(0.070, 1.425, -0.090), [0.062, 0.095, 0.036], (0, g * 0.2, g * 0.2)),
            'chest',
            torso,
            0.025,
        )  # escapula
        b.add(ell(m(0.034, 1.15, -0.068), [0.026, 0.15, 0.028]), 'spine', torso, 0.022)  # lumbares
        b.add(
            ell(m(0.082, 1.16, 0.040), [0.034, 0.105, 0.042], (0, 0, g * -0.12)),
            'spine',
            torso,
            0.03,
        )  # oblicuo
        b.add(
            cone(m(0.165, 1.518, -0.016), m(0.034, 1.590, -0.018), 0.037, 0.036),
            {'chest': 0.65, 'sh' + s: 0.35},
            torso,
            0.04,
        )  # trapecio
        b.add(
            cone(m(0.03, 1.500, 0.060), m(0.165, 1.520, 0.022), 0.014, 0.015),
            {'chest': 0.6, 'sh' + s: 0.4},
            torso,
            0.03,
        )  # clavicula
        b.add(
            ell(m(0.212, 1.482, -0.010), [0.070, 0.094, 0.070], (0, 0, g * 0.75)),
            'ua' + s,
            arm,
            0.03,
        )  # deltoides
        b.add(cone(J['ua' + s], J['la' + s], 0.053, 0.042), 'ua' + s, arm, 0.045)
        b.add(
            ell(
                seg('ua' + s, 'la' + s, 0.58, m(-0.006, 0.008, 0.024)),
                [0.040, 0.092, 0.040],
                (0, 0, g * ARM),
            ),
            'ua' + s,
            arm,
            0.018,
        )
        b.add(
            ell(
                seg('ua' + s, 'la' + s, 0.50, m(0.008, 0.008, -0.028)),
                [0.041, 0.100, 0.038],
                (0, 0, g * ARM),
            ),
            'ua' + s,
            arm,
            0.018,
        )
        b.add(cone(J['la' + s], J['ha' + s], 0.044, 0.029), 'la' + s, fore, 0.028)
        b.add(
            ell(
                seg('la' + s, 'ha' + s, 0.27, m(0.007, 0.014, 0.008)),
                [0.045, 0.098, 0.045],
                (0, 0, g * ARM),
            ),
            'la' + s,
            fore,
            0.02,
        )
        # piernas
        b.add(cone(J['ul' + s], J['ll' + s], 0.098, 0.060), 'ul' + s, leg, 0.05)
        b.add(
            ell(seg('ul' + s, 'll' + s, 0.42, m(0.012, 0, 0.032)), [0.066, 0.175, 0.060]),
            'ul' + s,
            leg,
            0.03,
        )
        b.add(
            ell(seg('ul' + s, 'll' + s, 0.46, m(-0.002, 0, -0.038)), [0.060, 0.165, 0.052]),
            'ul' + s,
            leg,
            0.03,
        )
        b.add(
            ell(m(0.129, 0.520, 0.040), [0.042, 0.050, 0.036]),
            {'ll' + s: 0.6, 'ul' + s: 0.4},
            leg,
            0.022,
        )
        b.add(cone(J['ll' + s], J['ft' + s], 0.057, 0.040), 'll' + s, shin, 0.03)
        b.add(ell(m(0.137, 0.375, -0.030), [0.050, 0.120, 0.052]), 'll' + s, shin, 0.022)
        # pie
        b.add(
            cone(m(0.142, 0.082, -0.045), m(0.148, 0.060, 0.060), 0.046, 0.044),
            'ft' + s,
            shin,
            0.03,
        ).add(ell(m(0.153, 0.040, 0.105), [0.046, 0.036, 0.075]), 'ft' + s, shin, 0.03)
    return b


def fist(b, s, g, col, open_=0):
    """puno alrededor del eje Z (empunadura)"""
    d = nz(V(J['ha' + s]) - V(J['la' + s]))
    u = V([-d[1], d[0], 0]) * g
    h = V(J['ha' + s])
    b.add(box(h + d * 0.040, [0.027, 0.029, 0.040], (0, 0, g * ARM), 0.017), 'ha' + s, col, 0.016)
    for i in range(4):
        z = -0.032 + 0.0215 * i
        o = V([0, 0, z])
        l = 1 - 0.10 * abs(i - 1.6)
        b.add(
            curve(
                [
                    h + d * 0.045 + u * 0.034 + o,
                    h + d * 0.092 * l + u * 0.026 + o,
                    h + d * 0.099 * l - u * 0.008 + o,
                    h + d * 0.068 - u * 0.032 + o,
                ],
                [0.0128, 0.0132, 0.0125, 0.011],
            ),
            'ha' + s,
            col,
            0.005,
        )
    b.add(
        curve(
            [
                h + d * 0.022 - u * 0.026 + V([0, 0, 0.040]),
                h + d * 0.062 - u * 0.036 + V([0, 0, 0.043]),
                h + d * 0.090 - u * 0.016 + V([0, 0, 0.041]),
            ],
            [0.0155, 0.0145, 0.012],
        ),
        'ha' + s,
        col,
        0.007,
    )


def head(skin, lips, iris, brow, res=0.0062, tris=2600):
    h = Part('head', res, tris)
    H = 'head'
    h.add(ell([0, 1.795, -0.004], [0.073, 0.088, 0.092]), H, skin, 0.03).add(
        ell([0, 1.760, 0.040], [0.060, 0.066, 0.054]), H, skin, 0.03
    )
    h.add(ell([0, 1.713, 0.050], [0.043, 0.036, 0.042]), H, skin, 0.028).add(
        ell([0, 1.690, 0.077], [0.0175, 0.0155, 0.0155]), H, skin, 0.02
    )
    h.add(
        cone([0, 1.60, -0.010], [0, 1.72, 0.010], 0.050, 0.046),
        {'neck': 0.7, 'head': 0.3},
        skin,
        0.03,
    )
    h.add(
        curve([[0, 1.806, 0.090], [0, 1.780, 0.104], [0, 1.762, 0.1155]], [0.0065, 0.0082, 0.0098]),
        H,
        skin,
        0.010,
    )
    h.add(cone([-0.0095, 1.7595, 0.104], [0.0095, 1.7595, 0.104], 0.0072, 0.0072), H, skin, 0.006)
    h.add(ell([0, 1.7365, 0.0945], [0.0215, 0.0062, 0.0095]), H, lips, 0.004, 0.45).add(
        ell([0, 1.7275, 0.0925], [0.0185, 0.0070, 0.0095]), H, lips, 0.004, 0.45
    )
    for s, g in S:
        m = lambda x, y, z: [g * x, y, z]
        h.add(
            ell(m(0.043, 1.763, 0.064), [0.021, 0.014, 0.020], (0, g * 0.5, g * 0.25)),
            H,
            skin,
            0.014,
        )  # pomulo
        h.add(
            cone(m(0.012, 1.812, 0.090), m(0.054, 1.817, 0.064), 0.0088, 0.0075), H, skin, 0.010
        )  # arco
        h.add(
            cone(m(0.034, 1.712, 0.052), m(0.058, 1.748, 0.012), 0.016, 0.018), H, skin, 0.022
        )  # mandibula
        h.add(ell(m(0.073, 1.778, -0.004), [0.008, 0.024, 0.015], (0, g * 0.35, 0)), H, skin, 0.004)
    for s, g in S:
        h.cut(
            ell([g * 0.0305, 1.7945, 0.0905], [0.0185, 0.0098, 0.0135], (0, g * 0.25, g * 0.08)),
            0.007,
            [0.035, 0.022, 0.022],
        )
    for s, g in S:
        h.add(
            ell([g * 0.0305, 1.7940, 0.0735], [0.0145, 0.0098, 0.0125]),
            H,
            [0.62, 0.62, 0.60],
            0.001,
            0.25,
        ).add(
            ell([g * 0.0300, 1.7940, 0.0835], [0.0056, 0.0066, 0.0045]),
            H,
            iris,
            0.0005,
            0.2,
            0,
            0.05,
        )
        h.add(
            curve(
                [
                    [g * 0.012, 1.8165, 0.0985],
                    [g * 0.034, 1.8235, 0.0885],
                    [g * 0.056, 1.8165, 0.0660],
                ],
                [0.0030, 0.0038, 0.0020],
            ),
            H,
            brow,
            0.002,
            0.8,
        )
    return h


HY = -0.032  # la cabeza se modela en su sitio original y se baja con shift()


def shift(part, dy=HY, i0=0):
    d = V([0, dy, 0])

    def w(f):
        g = lambda p: f(p - d)
        g.bb = (f.bb[0] + d, f.bb[1] + d)
        return g

    part.ops[i0:] = [(o[0], w(o[1]), *o[2:]) for o in part.ops[i0:]]
    part.paints = [(lambda p, n, C, X, fn=fn: fn(p - d, n, C, X)) for fn in part.paints]
    return part


# ---------------- mechones / pieles
class Fur:
    def __init__(s, seed):
        s.r = np.random.default_rng(seed)

    def lock(s, P, base, dirv, L, r, bone, col, droop=0.5, k=0.006, rnd=0.25, n=3):
        d = nz(dirv)
        q = V(base)
        pts = [q - d * 0.02]
        for i in range(n):
            d = nz(d + V([0, -droop * 0.45, 0]) + s.r.normal(0, rnd * 0.25, 3))
            q = q + d * L / n
            pts.append(q)
        P.add(curve(pts, [r, r * 0.95, r * 0.62, 0.004][:n] + [0.004]), bone, col, k, 0.95)


# ---------------- mallas directas: laminas con pesos suaves y hojas (plumas, cintas)
def _two(v, n, f, W, C, X, th, back=0.55):
    """da grosor: cara de atras desplazada y oscurecida"""
    k = len(v)
    return (
        np.r_[v + n * th / 2, v - n * th / 2],
        np.r_[n, -n],
        np.r_[f, f[:, ::-1] + k],
        np.r_[W, W],
        np.r_[C, C * back],
        np.r_[X, X],
    )


class Sheet:
    """tela entre cadenas. cols=[(prefijo,pts)], paint(u,v,p)->rgb, tail(u)->acortado 0..1 del bajo (rasgado)"""

    def __init__(
        s,
        name,
        cols,
        paint,
        nu=4,
        nv=4,
        th=0.007,
        tail=None,
        bow=0,
        side=None,
        rough=0.95,
        flip=1,
        wavy=0,
    ):
        s.name, s.c, s.pt, s.nu, s.nv, s.th, s.tail, s.bow, s.side, s.ro, s.flip, s.wavy = (
            name,
            cols,
            paint,
            nu,
            nv,
            th,
            tail,
            bow,
            side,
            rough,
            flip,
            wavy,
        )

    def mesh(s, bones, J=None):
        nc = len(s.c)
        M = len(s.c[0][1])
        single = nc == 1
        U = (s.nu * (nc - 1) if not single else s.nu) + 1
        R = s.nv * (M - 1) + 1
        P = np.zeros((U, R, 3), np.float32)
        W = np.zeros((U, R, len(bones)), np.float32)
        UV = np.zeros((U, R, 2), np.float32)

        def pt(pts, t):
            i = min(int(t), M - 2)
            f = t - i
            a, b, c, d = [V(pts[min(max(j, 0), M - 1)]) for j in (i - 1, i, i + 1, i + 2)]
            return 0.5 * (
                (2 * b)
                + (-a + c) * f
                + (2 * a - 5 * b + 4 * c - d) * f * f
                + (-a + 3 * b - 3 * c + d) * f**3
            )

        def wt(w, pre, t, a):
            i = min(int(t), M - 2)
            f = t - i
            if f < 0.5 and i > 0:
                q = 0.5 + f
                w[bones.index(f'{pre}{i}')] += a * q
                w[bones.index(f'{pre}{i - 1}')] += a * (1 - q)
            elif f >= 0.5 and i < M - 2:
                q = 1.5 - f
                w[bones.index(f'{pre}{i}')] += a * q
                w[bones.index(f'{pre}{i + 1}')] += a * (1 - q)
            else:
                w[bones.index(f'{pre}{i}')] += a

        for a in range(U):
            u = a / (U - 1)
            cut = s.tail(u) if s.tail else 0
            for r in range(R):
                t = (
                    r / (R - 1) * (M - 1) * (1 - cut)
                    if r > R - 1 - s.nv * 2
                    else r / (R - 1) * (M - 1)
                )
                if single:
                    pre, pts = s.c[0]
                    w_ = s.side(r / (R - 1))
                    P[a, r] = pt(pts, t) + V(w_) * (u * 2 - 1)
                    wt(W[a, r], pre, t, 1)
                else:
                    x = u * (nc - 1)
                    i = min(int(x), nc - 2)
                    f = x - i
                    i0, i3 = max(i - 1, 0), min(i + 2, nc - 1)
                    A, B_, C_, D_ = [pt(s.c[j][1], t) for j in (i0, i, i + 1, i3)]
                    P[a, r] = 0.5 * (
                        (2 * B_)
                        + (-A + C_) * f
                        + (2 * A - 5 * B_ + 4 * C_ - D_) * f * f
                        + (-A + 3 * B_ - 3 * C_ + D_) * f**3
                    )
                    wt(W[a, r], s.c[i][0], t, 1 - f)
                    wt(W[a, r], s.c[i + 1][0], t, f)
                UV[a, r] = (u, r / (R - 1))
        du = np.gradient(P, axis=0)
        dv = np.gradient(P, axis=1)
        N = np.cross(du, dv) * s.flip
        N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-7)
        if s.wavy:  # pliegues verticales
            ph = np.sin(UV[..., 0] * s.wavy * 6.283) * (0.25 + UV[..., 1]) * 0.012
            P += N * ph[..., None]
            du = np.gradient(P, axis=0)
            dv = np.gradient(P, axis=1)
            N = np.cross(du, dv) * s.flip
            N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-7)
        v = P.reshape(-1, 3)
        C = np.clip(s.pt(UV[..., 0].ravel(), UV[..., 1].ravel(), v), 0, 1)
        f = []
        for a in range(U - 1):
            for r in range(R - 1):
                i = a * R + r
                q = [[i, i + R, i + 1], [i + 1, i + R, i + R + 1]]
                f += q
        f = np.array(f, np.int32)
        n = N.reshape(-1, 3)
        fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
        if (fn * n[f[:, 0]]).sum() < 0:
            f = f[:, ::-1]
        return _two(
            v,
            n,
            f,
            W.reshape(-1, len(bones)),
            C.astype(np.float32),
            np.tile(V([s.ro, 0, 0]), (len(v), 1)),
            s.th,
        )


class Leaves:
    """hojas dobladas (plumas, tiras, emplumado de flechas). add(base,dir,normal,largo,ancho,bone,color,...)"""

    def __init__(s, name):
        s.name = name
        s.l = []

    def add(
        s,
        base,
        d,
        n,
        L,
        w,
        bone,
        col,
        curl=0.0,
        tip=0.25,
        rough=0.7,
        fold=0.25,
        shape='pluma',
        emis=0,
        metal=0,
    ):
        s.l.append(
            (
                V(base),
                nz(d),
                nz(n),
                L,
                w,
                bone if isinstance(bone, dict) else {bone: 1},
                V(col),
                curl,
                tip,
                rough,
                fold,
                shape,
                emis,
                metal,
            )
        )
        return s

    def mesh(s, bones, J=None):
        vs, ns, fs, Ws, Cs, Xs = [], [], [], [], [], []
        o = 0
        for b, d, n, L, w, bn, col, curl, tip, ro, fold, sh, em, me in s.l:
            n = nz(n - d * (n @ d))
            x = np.cross(d, n)
            prof = (
                [(0, 0.25), (0.22, 0.85), (0.6, 1), (0.86, 0.72), (1, 0.03)]
                if sh == 'pluma'
                else [(0, 1), (0.35, 1), (0.7, 0.92), (1, tip)]
            )
            v = []
            for t, wd in prof:
                c = b + d * L * t - n * curl * L * t * t
                for sx in (-1, 0, 1):
                    v.append(c + x * sx * w * wd - n * abs(sx) * w * wd * fold)
            v = np.array(v, np.float32)
            k = len(prof)
            f = []
            for i in range(k - 1):
                for j in (0, 1):
                    a = i * 3 + j
                    f += [[a, a + 1, a + 3], [a + 1, a + 4, a + 3]]
            f = np.array(f, np.int32)
            fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
            if (fn @ n).sum() < 0:
                f = f[:, ::-1]
            nn = np.array([nz(n + x * sx * 0.45) for _ in prof for sx in (-1, 0, 1)], np.float32)
            W = np.zeros((len(v), len(bones)), np.float32)
            for kb, vb in bn.items():
                W[:, bones.index(kb)] = vb
            sh_ = np.repeat(np.linspace(0.55, 1.15, k), 3) * np.tile([0.9, 1.35, 0.75], k)
            C = col[None] * sh_[:, None]
            r = _two(
                v,
                nn,
                f,
                W,
                C.astype(np.float32),
                np.tile(V([ro, me, em]), (len(v), 1)),
                0.0015,
                0.8,
            )
            vs.append(r[0])
            ns.append(r[1])
            fs.append(r[2] + o)
            Ws.append(r[3])
            Cs.append(r[4])
            Xs.append(r[5])
            o += len(r[0])
        return tuple(
            np.concatenate(a).astype(t)
            for a, t in (
                (vs, np.float32),
                (ns, np.float32),
                (fs, np.int32),
                (Ws, np.float32),
                (Cs, np.float32),
                (Xs, np.float32),
            )
        )


class Merge:
    def __init__(s, name, *ps):
        s.name, s.p = name, ps

    def mesh(s, bones, J=None):
        o = 0
        R = [[] for _ in range(6)]
        s.split = []
        for p in s.p:
            r = list(p.mesh(bones, J))
            k = len(r[0])
            s.split += getattr(p, 'split', [(p.name, k)])
            r[2] = r[2] + o
            o += k
            print('   ', p.name, len(r[2]), 't')
            for a, b in zip(R, r):
                a.append(b)
        return tuple(np.concatenate(a) for a in R)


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


def leapaint(wear=(0.24, 0.15, 0.085), sc=(26, 12, 26), amt=0.6):
    def fn(p, n, C, X):
        k = fbm(p * V(sc), 3, 5)[:, None]
        met = X[:, 1:2] > 0.25
        c2 = C * (1 + amt * k)
        edge = np.clip((fbm(p * 40, 2, 8) - 0.2) * 4, 0, 1)[:, None] * 0.4
        c2 = c2 * (1 - edge) + V(wear) * edge
        C = np.where(met, C * (1 + 0.4 * k), c2)
        X[:, 0] = np.where(met[:, 0], X[:, 0], np.clip(X[:, 0] - 0.18 + 0.4 * k[:, 0], 0.35, 0.97))
        return C, X

    return fn


def metpaint(p, n, C, X):
    k = fbm(p * 30, 3, 11)
    r = np.clip((fbm(p * 13, 3, 21) - 0.08) * 3, 0, 1)[:, None] * (X[:, 1:2] > 0.3)
    C = C * (1 + 0.5 * k[:, None])
    C = C * (1 - 0.55 * r) + V([0.15, 0.055, 0.024]) * 0.55 * r
    X[:, 1] *= 1 - 0.6 * r[:, 0]
    X[:, 0] = np.clip(X[:, 0] + 0.3 * r[:, 0], 0, 1)
    return C, X


def furpaint(p, n, C, X):
    st = fbm(p * V([70, 16, 70]), 3, 4)[:, None]
    C = C * (1 + 0.9 * st)
    C = C * (0.72 + 0.75 * np.clip((n[:, 1:2] + 0.1) * 0.9, 0, 1))
    X[:, 0] = 0.95
    return C, X


def hairpaint(p, n, C, X):
    st = fbm(p * V([110, 16, 110]), 3, 14)[:, None]
    C = C * (1 + 1.0 * st) * (0.8 + 0.4 * np.clip(n[:, 1:2] + 0.2, 0, 1))
    X[:, 0] = np.clip(0.66 + 0.3 * st[:, 0], 0.4, 1)
    return C, X


class Chains:
    def __init__(s):
        s.ch = []
        s.b = []

    def add(s, name, parent, pts, kind):
        s.ch.append(
            dict(n=name, p=parent, pts=[[round(float(x), 4) for x in q] for q in pts], kind=kind)
        )
        s.b.extend(f'{name}{i}' for i in range(len(pts) - 1))
        return [V(p) for p in pts]


def write(out, parts, cloth, ch, extra=''):
    export(parts, B, out, 'BODY')
    tmp = '/tmp/cloth_' + os.path.basename(out)
    export([cloth], ch.b, tmp, 'CLOTH')
    open(out, 'a').write(
        open(tmp).read()
        + 'export const REST='
        + json.dumps(J)
        + ';\nexport const CHAINS='
        + json.dumps(ch.ch)
        + ';\n'
        + extra
    )
    print(os.path.getsize(out) // 1024, 'KB')
