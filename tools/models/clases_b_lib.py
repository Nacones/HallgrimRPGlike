"""Utilidades compartidas por sacerdote_build.py y brujo_build.py: manos, bandas pegadas al cuerpo, telas por cadenas."""

import sys, os

sys.path.insert(0, os.path.dirname(__file__))
from sculpt import *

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


def obox(m, ax, hs, rnd=0.008):
    """caja orientada: ax columnas = ejes"""
    m, ax, hs = V(m), V(ax), V(hs)

    def f(p):
        q = np.abs((p - m) @ ax) - (hs - rnd)
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - rnd

    r = np.linalg.norm(hs)
    f.bb = (m - r, m + r)
    return f


def handframe(J, s):
    d = nz(V(J['ha' + s]) - V(J['la' + s]))
    g = -1 if s == 'R' else 1
    return V(J['ha' + s]), d, V([-d[1], d[0], 0]) * g  # origen, dedos, dorso (pulgar=+Z)


def fist(b, J, s, skin, k=1.0):
    h, d, u = handframe(J, s)
    g = -1 if s == 'R' else 1
    b.add(
        box(h + d * 0.045, [0.036 * k, 0.036 * k, 0.05 * k], (0, 0, g * 0.785), 0.02),
        'ha' + s,
        skin,
        0.018,
    )
    for i in range(4):
        o = V([0, 0, (-0.04 + 0.027 * i) * k])
        b.add(
            curve(
                [
                    h + d * 0.05 + u * 0.042 * k + o,
                    h + d * 0.105 + u * 0.03 * k + o,
                    h + d * 0.112 - u * 0.012 + o,
                    h + d * 0.075 - u * 0.04 * k + o,
                ],
                [0.0165 * k, 0.017 * k, 0.016 * k, 0.014 * k],
            ),
            'ha' + s,
            skin,
            0.006,
        )
    b.add(
        curve(
            [
                h + d * 0.03 - u * 0.035 + V([0, 0, 0.05 * k]),
                h + d * 0.075 - u * 0.045 + V([0, 0, 0.052 * k]),
                h + d * 0.105 - u * 0.02 + V([0, 0, 0.05 * k]),
            ],
            [0.02 * k, 0.018 * k, 0.015 * k],
        ),
        'ha' + s,
        skin,
        0.008,
    )


def openhand(
    b,
    J,
    s,
    skin,
    L=0.085,
    r=0.0145,
    ext=0.25,
    curl=0.5,
    spread=0.35,
    palm=0.036,
    nail=None,
    knuck=0,
):
    """mano abierta: ext=extension de muneca (rad), curl=cierre por falange, spread=abanico"""
    h, d0, u0 = handframe(J, s)
    c, sn = np.cos(ext), np.sin(ext)
    d = d0 * c + u0 * sn
    u = u0 * c - d0 * sn
    Z = V([0, 0, 1])
    bn = 'ha' + s
    b.add(cone(h - d0 * 0.02, h + d * 0.02, palm * 0.8, palm * 0.85), bn, skin, 0.02).add(
        obox(h + d * 0.052, np.stack([d, u, Z], 1), [0.046, 0.019, 0.046 * palm / 0.036], 0.016),
        bn,
        skin,
        0.02,
    )
    for i in range(4):
        zz = (-0.036 + 0.024 * i) * palm / 0.036
        ln = L * [0.82, 0.98, 1.05, 0.95][i]
        p = h + d * 0.09 + Z * zz
        a = -0.12
        pts = [p]
        z_ = Z * (zz / 0.036) * spread
        for j, f in enumerate((0.46, 0.32, 0.26)):
            a += curl * (0.35 if j == 0 else 1.0)
            q = nz(d * np.cos(a) - u * np.sin(a) + z_)
            p = p + q * ln * f
            pts.append(p)
        b.add(curve(pts, [r, r * 0.95, r * 0.82, r * 0.55]), bn, skin, 0.006)
        if knuck:
            for q in pts[:3]:
                b.add(ell(q + u * 0.002, [r * 1.22] * 3), bn, skin, 0.004)
        if nail is not None:
            b.add(
                cone(pts[-1] - q * 0.006, pts[-1] + q * 0.028 - u * 0.006, r * 0.6, 0.003),
                bn,
                nail,
                0.002,
                0.35,
            )
    p = h + d * 0.025 + Z * palm
    pts = [
        p,
        p + nz(d * 0.55 + Z * 0.8 - u * 0.25) * L * 0.5,
        p + nz(d * 0.75 + Z * 0.6 - u * 0.3) * L * 0.95,
    ]
    b.add(curve(pts, [r * 1.35, r * 1.15, r * 0.7]), bn, skin, 0.01)
    if nail is not None:
        b.add(
            cone(pts[-1], pts[-1] + nz(d * 0.8 + Z * 0.3 - u * 0.5) * 0.026, r * 0.65, 0.003),
            bn,
            nail,
            0.002,
            0.35,
        )


def _w(host, v, bones):
    W = np.zeros((len(v), len(bones)), np.float32)
    for op, fc, bone, col, k, *_ in host.ops:
        if op != '+':
            continue
        w = np.exp(-np.maximum(fc(v), 0) / max(k * 0.5, 0.004)) + 1e-9
        for bb, bw in bone.items() if isinstance(bone, dict) else [(bone, 1)]:
            W[:, bones.index(bb)] += w * bw
    return W


def proj(h, p, it=9):
    e = 0.004
    p = V(p)
    for _ in range(it):
        d = h.sdf(p)
        g = np.stack([h.sdf(p + V(a) * e) - h.sdf(p - V(a) * e) for a in np.eye(3)], 1)
        g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)
        p = p - g * np.clip(d, -0.05, 0.05)[:, None] * 0.9
    return p.astype(np.float32), g.astype(np.float32)


def densify(pts, st=0.02):
    pts = V(pts)
    q = []
    for i in range(len(pts) - 1):
        k = max(2, int(np.linalg.norm(pts[i + 1] - pts[i]) / st))
        q += [
            pts[i] + (pts[i + 1] - pts[i]) * t
            for t in np.linspace(0, 1, k, endpoint=i == len(pts) - 2)
        ]
    return V(q)


def gridfaces(n, m, o=0):
    a = (np.arange(n - 1)[:, None] * m + np.arange(m - 1)).ravel() + o
    return np.concatenate(
        [np.stack([a, a + m, a + 1], 1), np.stack([a + 1, a + m, a + m + 1], 1)]
    ).astype(np.int32)


def orient(v, n, f):
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    bad = (fn * n[f].sum(1)).sum(1) < 0
    f = f.copy()
    f[bad] = f[bad][:, ::-1]
    return f


class Bands:
    """cintas/runas proyectadas sobre un Part. items: (pts, ancho, offset, col, (rough,metal,emis), nw, side|None)"""

    def __init__(s, name, host, items, lift=None):
        s.name, s.h, s.it = name, host, items

    def mesh(s, bones, J=None):
        vs, ns, fs, cs, xs = [], [], [], [], []
        o = 0
        for pts, w, off, col, rme, nw in s.it:
            q = densify(pts, 0.022 if nw > 2 else 0.016)
            t = np.gradient(q, axis=0)
            _, g = proj(s.h, q)
            side = np.cross(t, g)
            side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
            us = np.linspace(-1, 1, nw)
            P = (q[:, None] + side[:, None] * us[None, :, None] * w).reshape(-1, 3)
            p, g = proj(s.h, P)
            n_ = len(q)
            uu = np.tile(us, n_)
            p = p + g * (off * (1 - (0.35 if nw > 2 else 0) * np.abs(uu) ** 6))[:, None]
            vs.append(p)
            ns.append(g)
            fs.append(gridfaces(n_, nw, o))
            o += len(p)
            c = (
                col(uu, np.repeat(np.linspace(0, 1, n_), nw), p)
                if callable(col)
                else np.tile(V(col), (len(p), 1))
            )
            cs.append(c)
            xs.append(np.tile(V(rme), (len(p), 1)))
            if nw > 2:  # canto
                for e in (0, nw - 1):
                    ed = p.reshape(n_, nw, 3)[:, e]
                    gg = g.reshape(n_, nw, 3)[:, e]
                    sd = side * (1 if e else -1)
                    b = np.stack([ed, ed - gg * off * 1.6], 1).reshape(-1, 3)
                    vs.append(b)
                    ns.append(np.repeat(nz_(sd), 2, 0))
                    fs.append(gridfaces(n_, 2, o))
                    o += len(b)
                    cs.append(np.repeat(c.reshape(n_, nw, 3)[:, e] * 0.5, 2, 0))
                    xs.append(np.tile(V(rme), (len(b), 1)))
        v = np.concatenate(vs).astype(np.float32)
        n = np.concatenate(ns).astype(np.float32)
        f = orient(v, n, np.concatenate(fs))
        return (
            v,
            n,
            f,
            _w(s.h, v, bones),
            np.concatenate(cs).astype(np.float32),
            np.concatenate(xs).astype(np.float32),
        )


nz_ = lambda a: a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)


# ---------- cadenas y telas
class Cloth:
    def __init__(s):
        s.ch = []
        s.bones = []
        s.by = {}

    def chain(s, name, parent, pts, kind, **kw):
        pts = [V(p) for p in pts]
        s.ch.append(
            dict(
                n=name,
                p=parent,
                pts=[[round(float(x), 4) for x in q] for q in pts],
                kind=kind,
                **kw,
            )
        )
        s.by[name] = pts
        s.bones += [f'{name}{i}' for i in range(len(pts) - 1)]


def cat(P, x):
    """Catmull-Rom sobre lista P (n,3) en parametro x (0..n-1)"""
    P = np.asarray(P)
    n = len(P)
    i = np.clip(np.floor(x).astype(int), 0, n - 2)
    t = (x - i)[:, None]
    g = lambda k: np.where(
        (k < 0)[:, None],
        2 * P[0] - P[min(1, n - 1)],
        np.where((k >= n)[:, None], 2 * P[-1] - P[-2], P[np.clip(k, 0, n - 1)]),
    )
    a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
    return 0.5 * (
        2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3
    )


class Sheet:
    """Lamina a doble cara tendida entre columnas (cadenas). closed=anillo. u en columnas (0..n), v en 0..1 a lo largo.
    fold(u,v)->m de relieve; length(u)->0..1+ (borde rasgado); color(u,v,h)->rgb ; off=separacion extra hacia fuera; runes=[(pts[(u,v)],ancho_m)]"""

    def __init__(
        s,
        name,
        cl,
        cols,
        nu,
        nv,
        color,
        fold=None,
        length=None,
        closed=False,
        off=0,
        th=0.009,
        rough=0.9,
        out=None,
        runes=[],
        rcol=(0.5, 0.33, 0.1),
        u0=None,
        u1=None,
        taper=None,
        v0=0.0,
        inner=0.45,
        ctr=(0, 0),
    ):
        s.__dict__.update({k: v for k, v in locals().items() if k != 's'})

    def P(s, u, v):
        cols = [s.cl.by[c] for c in s.cols]
        n = len(cols)
        m = len(cols[0])
        x = v * (m - 1)
        A = np.stack(
            [
                cat(c, np.clip(x, 0, m - 1)) + np.maximum(x - (m - 1), 0)[:, None] * (c[-1] - c[-2])
                for c in map(V, cols)
            ],
            0,
        )  # n,N,3
        if s.closed:
            i = np.floor(u).astype(int)
            t = (u - i)[:, None]
            g = lambda k: A[k % n, np.arange(len(u))]
        elif n == 1:
            return A[0]
        else:
            i = np.clip(np.floor(u).astype(int), 0, n - 2)
            t = (u - i)[:, None]
            g = lambda k: np.where(
                (k < 0)[:, None],
                2 * A[0] - A[1],
                np.where(
                    (k >= n)[:, None], 2 * A[-1] - A[-2], A[np.clip(k, 0, n - 1), np.arange(len(u))]
                ),
            )
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        return 0.5 * (
            2 * b
            + (c - a) * t
            + (2 * a - 5 * b + 4 * c - d) * t * t
            + (3 * b - a - 3 * c + d) * t**3
        )

    def surf(s, u, v, off=0.0):
        e = 0.02
        p = s.P(u, v)
        du = s.P(u + e, v) - s.P(u - e, v)
        if len(s.cols) == 1:
            du = np.tile(V(s.taper), (len(u), 1))
            p = p + du * (u - 0)[:, None]
        dv = s.P(u, v + e) - s.P(u, v - e)
        n = nz_(np.cross(du, dv))
        ref = p - V([s.ctr[0], 0, s.ctr[1]])
        ref[:, 1] = 0
        ref = ref if s.out is None else np.tile(V(s.out), (len(u), 1))
        n *= np.sign((n * ref).sum(1, keepdims=True) + 1e-9)
        return p + n * ((s.fold(u, v) if s.fold else 0) + s.off + off)[
            :, None
        ] if s.fold else p + n * (s.off + off), n

    def wts(s, u, v, bones):
        W = np.zeros((len(u), len(bones)), np.float32)
        n = len(s.cols)
        m = len(s.cl.by[s.cols[0]]) - 1
        if n == 1:
            cu = [(np.zeros(len(u), int), np.ones(len(u)))]
        else:
            i = np.floor(u).astype(int) if s.closed else np.clip(np.floor(u).astype(int), 0, n - 2)
            t = np.clip(u - i, 0, 1)
            cu = [(i % n, 1 - t), ((i + 1) % n, t)]
        x = np.clip(v * m, 0, m) - 0.5
        j = np.clip(np.floor(x).astype(int), 0, max(m - 2, 0))
        t = np.clip(x - j, 0, 1)
        t = t * t * (3 - 2 * t)
        cv = [(j, 1 - t), (np.minimum(j + 1, m - 1), t)]
        for ci, cw in cu:
            for vi, vw in cv:
                for c in range(n):
                    q = ci == c
                    for k in range(m):
                        r = q & (vi == k)
                        W[r, bones.index(f'{s.cols[c]}{k}')] += (cw * vw)[r]
        return W

    def mesh(s, bones, J=None):
        n = len(s.cols)
        u0 = s.u0 if s.u0 is not None else 0
        u1 = s.u1 if s.u1 is not None else (n if s.closed else n - 1)
        U, Vv = np.meshgrid(np.linspace(u0, u1, s.nu), np.linspace(0, 1, s.nv), indexing='ij')
        u = U.ravel().astype(np.float32)
        t = Vv.ravel()
        L = s.length(u) if s.length else 1.0
        v = (s.v0 + t * (L - s.v0)).astype(np.float32)
        p, _ = s.surf(u, v)
        e1 = s.surf(u + 0.03, v)[0] - s.surf(u - 0.03, v)[0]
        e2 = s.surf(u, v + 0.02)[0] - s.surf(u, v - 0.02)[0]
        nn = nz_(np.cross(e1, e2))
        _, n0 = s.surf(u, v)
        nn *= np.sign((nn * n0).sum(1, keepdims=True) + 1e-9)
        F = gridfaces(s.nu, s.nv)
        N = len(p)
        h = s.fold(u, v) if s.fold else np.zeros(N)
        C = V(s.color(u, v, h))
        ed = 1 - 0.5 * np.clip((t - 0.97) * 40, 0, 1)
        cav = (
            np.clip(1 + h / max(np.abs(h).max(), 1e-4) * 0.45, 0.45, 1.35)[:, None]
            if s.fold
            else 1.0
        )
        th = s.th * np.where(t > 0.99, 0.35, 1.0)[:, None]
        vs = [p, p - nn * th]
        ns = [nn, -nn]
        cs = [C * cav, C * s.inner * (1.2 - 0.6 * t[:, None])]
        fs = [F, F + N]
        W = s.wts(u, v, bones)
        Ws = [W, W]
        X = np.tile(V([s.rough, 0, 0]), (N, 1))
        xs = [X, X]
        o = 2 * N
        idx = np.arange(N).reshape(s.nu, s.nv)
        R = [idx[:, -1]] + ([] if s.closed else [idx[0], idx[-1]])
        for e in R:  # cantos
            a = np.stack([e, e + N], 1).ravel()
            P = np.concatenate(vs[:2])[a]
            sd = nz_(P - np.concatenate(vs[:2]).mean(0))
            vs.append(P)
            ns.append(V(sd))
            cs.append(np.repeat(C[e] * 0.8, 2, 0))
            xs.append(np.repeat(X[e], 2, 0))
            Ws.append(np.repeat(W[e], 2, 0))
            fs.append(gridfaces(len(e), 2, o))
            o += len(P)
        for pts, w in s.runes:
            pts = np.array(pts, np.float32)
            q = []
            for i in range(len(pts) - 1):
                a = s.surf(pts[i : i + 1, 0], pts[i : i + 1, 1])[0][0]
                b = s.surf(pts[i + 1 : i + 2, 0], pts[i + 1 : i + 2, 1])[0][0]
                k = max(2, int(np.linalg.norm(b - a) / 0.03) + 1)
                q += [
                    pts[i] + (pts[i + 1] - pts[i]) * x
                    for x in np.linspace(0, 1, k, endpoint=i == len(pts) - 2)
                ]
            q = np.array(q, np.float32)
            c, g = s.surf(q[:, 0], q[:, 1], 0.0045)
            tt = np.gradient(c, axis=0)
            sd = nz_(np.cross(tt, g))
            P = np.stack([c - sd * w, c + sd * w], 1).reshape(-1, 3)
            M = len(P)
            vs.append(P)
            ns.append(np.repeat(g, 2, 0))
            cs.append(np.tile(V(s.rcol), (M, 1)))
            xs.append(np.tile(V([0.5, 0, 1]), (M, 1)))
            Ws.append(np.repeat(s.wts(q[:, 0], q[:, 1], bones), 2, 0))
            fs.append(gridfaces(len(q), 2, o))
            o += M
        v_ = np.concatenate(vs).astype(np.float32)
        n_ = np.concatenate(ns).astype(np.float32)
        return (
            v_,
            n_,
            orient(v_, n_, np.concatenate(fs)),
            np.concatenate(Ws),
            np.concatenate(cs).astype(np.float32),
            np.concatenate(xs).astype(np.float32),
        )


def occ(others, amt=0.42):
    def fn(p, n, C, X):
        o = np.ones(len(p), np.float32)
        for q in others:
            for hh in (0.025, 0.06, 0.11):
                o -= np.clip((hh - q.sdf(p + n * hh)) / hh, 0, 1) * amt
        return C * np.clip(o, 0.3, 1)[:, None], X

    return fn


G = [
    [[(0, -1), (0, 1)], [(-0.7, 0.35), (0.7, 0.35)], [(-0.7, -0.35), (0.7, -0.35)]],
    [[(-0.6, -1), (0, -0.2), (0.6, -1)], [(0, -0.2), (0, 1)], [(-0.6, 0.6), (0.6, 0.6)]],
    [[(0, -1), (0.65, 0), (0, 1), (-0.65, 0), (0, -1)]],
    [[(-0.6, 1), (-0.6, -0.1), (0.6, -0.1), (0.6, -1)], [(0, 0.6), (0, -0.7)]],
    [[(-0.65, 0.8), (0.65, 0.8)], [(0, 0.8), (0, -1)], [(-0.55, -0.2), (0.55, -0.6)]],
    [[(-0.6, -1), (-0.6, 1), (0.6, 1), (0.6, -1)], [(-0.1, 0.35), (0.1, -0.4)]],
]  # glifos geometricos propios


def rust(p, n, C, X):
    k = fbm(p * 30, 3, 11)
    r = np.clip((fbm(p * 13, 3, 21) - 0.05) * 3.2, 0, 1)[:, None] * (X[:, 1:2] > 0.3)
    C = C * (1 + 0.5 * k[:, None])
    C = C * (1 - 0.6 * r) + V([0.16, 0.055, 0.022]) * 0.6 * r
    X[:, 1] *= 1 - 0.6 * r[:, 0]
    X[:, 0] = np.clip(X[:, 0] + 0.3 * r[:, 0], 0, 1)
    return C, X


def export_class(name, parts, cl, cparts, J, weapons, limit=20000):
    out = f'src/data/{name}-data.js'
    export(parts, B, out, 'BODY')
    export(cparts, cl.bones, '/tmp/%s_c.js' % name, 'CLOTH')
    export(weapons, ['w'], '/tmp/%s_w.js' % name, 'WEAPON')
    with open(out, 'a') as f:
        f.write(
            open('/tmp/%s_c.js' % name).read()
            + open('/tmp/%s_w.js' % name).read()
            + 'export const REST='
            + json.dumps({k: [round(float(x), 4) for x in v] for k, v in J.items()})
            + ';\nexport const CHAINS='
            + json.dumps(cl.ch)
            + ';\n'
        )
    print(os.path.getsize(out) // 1024, 'KB')
