"""MANOS reales: palma con eminencias, muneca ovalada, cuatro dedos de tres falanges con nudillos y unas, pulgar oponible, y huesos propios.
Marco: d = hacia los dedos (eje del antebrazo), u = dorso, z = pulgar. Se esculpen semiabiertas y el puno se AJUSTA por optimizacion al mango de cada clase.
write(ruta,J,R=cfg,L=cfg) anade a la hoja de datos: export const HAND={bones,parts,rest,ax,base,puno,grip}"""

import sys, os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sculpt import *
import sculpt
from scipy.optimize import least_squares

HB = []
[HB.extend(['fw' + s] + [f'{f}{k}{s}' for f in 'imrpt' for k in (1, 2, 3)]) for s in 'RL']
nz = lambda v: np.asarray(v, float) / max(np.linalg.norm(v), 1e-12)
MCP = [
    (0.0905, 0.002, 0.0265),
    (0.0945, 0.0045, 0.0065),
    (0.0895, 0.0025, -0.0135),
    (0.0815, -0.0015, -0.0310),
]
LEN = [
    (0.043, 0.0255, 0.0215),
    (0.0475, 0.0295, 0.0225),
    (0.0445, 0.0275, 0.0225),
    (0.034, 0.0205, 0.0195),
]
RAD = [0.0098, 0.0100, 0.0094, 0.0083]
REST_A = (0.24, 0.36, 0.20)
SPR = 0.8
TH = [
    (0.024, -0.010, 0.023),
    (0.061, -0.021, 0.047),
    (0.090, -0.029, 0.0585),
    (0.115, -0.036, 0.064),
]
TR = [0.0135, 0.0118, 0.0108, 0.0088]


def rot(ax, a):
    ax = nz(ax)
    K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


class Hand:
    def __init__(s, J, side, k=1.0, long=1.0, thin=1.0, **cfg):
        s.side = side
        s.g = -1 if side == 'R' else 1
        s.cfg = cfg
        s.k = k
        h = np.array(J['ha' + side], float)
        d = nz(h - np.array(J['la' + side], float))
        s.h = h
        s.la = np.array(J['la' + side], float)
        s.d = d
        s.u = nz([-d[1] * s.g, d[0] * s.g, 0])
        s.z = np.array([0, 0, 1.0])
        s.F = np.stack([s.d, s.u, s.z], 1)
        s.J = {}
        s.rad = {}
        s.thin = thin
        for f, (m, L) in enumerate(zip(MCP, LEN)):
            p = np.array(m) * k
            sp = (1.4 - f) * 0.16 * SPR
            a = 0
            pts = [p]
            for j in range(3):
                a += REST_A[j]
                q = np.array([np.cos(a) * np.cos(sp), -np.sin(a), np.cos(a) * np.sin(sp)])
                p = p + q * L[j] * k * long
                pts.append(p)
            s.J['imrp'[f]] = [s.w(p) for p in pts]
            s.rad['imrp'[f]] = [RAD[f] * k * thin * x for x in (1.04, 1.0, 0.93, 0.80)]
        t = np.array(TH) * k
        if long > 1:
            t[2] = t[1] + (t[2] - t[1]) * long * 0.9
            t[3] = t[2] + (np.array(TH[3]) - np.array(TH[2])) * k * long * 0.9
        s.J['t'] = [s.w(p) for p in t]
        s.rad['t'] = [r * k * (thin if i else 1) for i, r in enumerate(TR)]
        ta = nz(s.J['t'][3] - s.J['t'][1])
        m = s.F @ np.array([-0.10, -0.40, -0.90])
        s.ax = dict(d=s.d, u=s.u, a=nz(np.cross(ta, s.d)), f=nz(np.cross(ta, m)))
        for f in range(4):
            sp = (1.4 - f) * 0.16 * SPR
            s.ax['z%d' % f] = s.F @ np.array([-np.sin(sp), 0, np.cos(sp)])
        s.base = [x for _ in range(4) for x in REST_A] + [SPR, 0, 0, 0, 0]

    def w(s, p):
        return s.h + s.F @ np.asarray(p, float)

    def fk(s, c):
        """articulaciones con la postura c, igual que updateHands() de rig.js"""
        ch = s.g
        b = s.base
        o = {}
        for f, n in enumerate('imrp'):
            R = rot(s.u, -ch * (1.4 - f) * 0.16 * (c[12] - b[12]))
            p = s.J[n][0].copy()
            P = [p]
            for j in range(3):
                R = R @ rot(s.ax['z%d' % f], -ch * (c[f * 3 + j] - b[f * 3 + j]))
                p = p + R @ (s.J[n][j + 1] - s.J[n][j])
                P.append(p)
            o[n] = P
        R = rot(s.d, ch * (c[13] - b[13])) @ rot(s.ax['a'], c[14] - b[14])
        p = s.J['t'][0].copy()
        P = [p]
        for j in range(3):
            if j:
                R = R @ rot(s.ax['f'], c[14 + j] - b[14 + j])
            p = p + R @ (s.J['t'][j + 1] - s.J['t'][j])
            P.append(p)
        o['t'] = P
        return o

    def grip(s, rho, alpha):
        """puno cerrado sobre un mango de radio rho inclinado alpha; devuelve (pivote d,u,z ; postura)"""
        k = s.k
        C = np.array([0.079 * k, -(0.0115 * k + rho), 0])
        c = s.w(C)
        a = s.F @ np.array([np.sin(alpha), 0, np.cos(alpha)])
        dist = lambda p: np.linalg.norm(np.cross(p - c, a))
        tip = (
            c
            + a * 0.016 * k
            + s.F
            @ (nz([0.50 * np.cos(alpha), -0.86, 0]))
            * (rho + 0.0175 * k + s.rad['t'][3] * 0.85)
        )
        x0 = np.array([1.05, 1.4, 0.75] * 4 + [1.1, 0.3, 0.4, 0.5])
        lo = [0.75, 0.4, 0.15] * 4 + [0.35, -0.6, -0.2, -0.1]
        hi = [1.62, 1.95, 1.25] * 4 + [2.0, 1.2, 1.1, 1.3]

        def res(x):
            P = s.fk(list(x[:12]) + [-0.12] + list(x[12:]))
            r = []
            for f, n in enumerate('imrp'):
                R = s.rad[n]
                for j in range(3):
                    q = [dist(P[n][j] * (1 - t) + P[n][j + 1] * t) for t in (0.35, 0.6, 0.85)]
                    r.append((min(q) - (rho + R[j] * 0.94)) * (260 if j else 170))
                r += [(x[f * 3 + 2] - 0.55 * x[f * 3 + 1]) * 0.55, (x[f * 3] - 1.1) * 0.25]
            r += list((P['t'][3] - tip) * 160)
            r += [max(0, rho + s.rad['t'][2] * 1.0 + 0.004 - dist(P['t'][2])) * 250]
            r += [(rho + s.rad['t'][1] * 0.95 - dist(P['t'][1] * 0.5 + P['t'][2] * 0.5)) * 120]
            r += list((x[12:] - [1.0, 0.3, 0.4, 0.5]) * 0.10)
            return np.array(r)

        q = least_squares(res, np.clip(x0, lo, hi), bounds=(lo, hi)).x
        return C, [float(v) for v in q[:12]] + [-0.12] + [float(v) for v in q[12:]]

    def part(s, tris=1700):
        k, h, cfg = s.k, s.h, s.cfg
        skin = cfg['skin']
        nail = cfg.get('nail', [min(1, skin[0] * 1.25), skin[1] * 1.35, skin[2] * 1.4])
        b = Part('mano' + s.side, cfg.get('res', 0.0031), tris)
        H = 'ha' + s.side
        W = s.w
        q = lambda *p: W(np.array(p) * k)
        gl = cfg.get('glove')
        gc = cfg.get('gcol', [0.05, 0.03, 0.02])
        thin = s.thin
        bony = cfg.get('bony', 0)
        R3 = (0, 0, float(np.arctan2(s.d[1], s.d[0])))
        pc = gc if gl else skin
        el = lambda c, r, bn, col, kk, **kw: b.add(
            ell(q(*c), np.array(r) * k, R3), bn, col, kk, **kw
        )
        # muneca ovalada (mas ancha que gruesa) y carpo; el antebrazo entra bajo el brazal
        f0 = cfg.get('fore', 0.085)
        a0 = W([-f0, 0, 0])

        def oval(p, s=s, k=k, f0=f0, m=cfg.get('wr', 1.0)):
            x = (p - s.h) @ s.F
            t = np.clip((x[:, 0] + f0) / f0, 0, 1)
            rz = (0.0300 - 0.0050 * t * t) * k * m
            ru = (0.0245 - 0.0060 * t * t) * k * m
            r = np.sqrt((x[:, 2] / rz) ** 2 + (x[:, 1] / ru) ** 2) + 1e-6
            dd = (r - 1) * np.minimum(rz, ru) * 0.95
            return np.maximum(dd, np.maximum(-f0 - x[:, 0], x[:, 0] - 0.004 * k)).astype(np.float32)

        oval.bb = (np.minimum(a0, h) - 0.04 * k, np.maximum(a0, h) + 0.04 * k)
        b.add(oval, 'la' + s.side, skin, 0.010 * k)
        el((0.010, 0, 0.001), (0.020, 0.0165, 0.0250), H, pc, 0.014 * k)
        el(
            (-0.012, 0.0125, -0.0165), (0.0085, 0.0070, 0.0070), 'la' + s.side, skin, 0.008 * k
        )  # carpo, apofisis del cubito
        for f, m in enumerate(MCP):  # metacarpianos: arco transversal de la palma
            z0 = [0.0150, 0.0050, -0.0050, -0.0140][f]
            b.add(
                cone(
                    q(0.014, 0.001, z0),
                    q(m[0] - 0.002, m[1] - 0.004, m[2] * 0.96),
                    0.0125 * k,
                    0.0112 * k * (0.75 + 0.25 * thin),
                ),
                H,
                pc,
                0.013 * k,
            )
        el((0.050, -0.0035, -0.002), (0.040, 0.0105 * (0.6 + 0.4 * thin), 0.030), H, pc, 0.012 * k)
        el(
            (0.044, -0.0125, 0.0205),
            (0.030, 0.0125 * thin, 0.0130),
            {H: 0.7, 't1' + s.side: 0.3},
            pc,
            0.012 * k,
        )  # tenar
        el((0.042, -0.0095, -0.0250), (0.034, 0.0110 * thin, 0.0105), H, pc, 0.012 * k)  # hipotenar
        b.add(
            cone(q(0.045, -0.006, 0.020), s.J['t'][1], 0.0105 * k, 0.0085 * k),
            {H: 0.5, 't1' + s.side: 0.5},
            pc,
            0.014 * k,
        )  # membrana del pulgar
        for f, n in enumerate('imrpt'):
            P, R = s.J[n], s.rad[n]
            cov = 0 if not gl else gl.get(n, 0)
            for j in range(3):
                bn = f'{n}{j + 1}{s.side}'
                cc = gc if j < cov else skin
                e = 0.0013 * k if j < cov else 0
                r0, r1 = R[j] + e, R[j + 1] + e
                a, c = P[j], P[j + 1]
                if j == 2:
                    c = c - nz(c - a) * r1
                if bony:  # falange huesuda: fina en medio
                    b.add(cone(a, c, r0 * 0.72, r1 * 0.72), bn, cc, 0.004 * k)
                else:
                    b.add(cone(a, c, r0, r1), bn, cc, (0.0075 if j == 0 and f < 4 else 0.0035) * k)
                t = nz(c - a)
                up = nz(s.u - t * (t @ s.u)) if f < 4 else -nz(np.cross(s.ax['f'], t))
                if j or f < 4:
                    b.add(
                        ell(
                            a + up * r0 * (0.34 if not bony else 0.1),
                            [r0 * (0.92 if not bony else 1.12)] * 3,
                        ),
                        {bn: 0.5, (f'{n}{j}{s.side}' if j else H): 0.5},
                        cc,
                        0.003 * k,
                    )  # nudillo
                if not bony and j < 2:
                    b.add(
                        ell((a + c) / 2 - up * r0 * 0.30, [r0 * 0.86] * 3), bn, cc, 0.005 * k
                    )  # yema palmar
                if j == 2:
                    if cfg.get('claw'):
                        b.add(
                            cone(
                                c - t * 0.004 * k,
                                c + t * cfg['claw'] * k - up * 0.010 * k,
                                r1 * 0.72,
                                0.0012,
                            ),
                            bn,
                            nail,
                            0.002 * k,
                            0.3,
                        )
                    elif not cov > 2:
                        sx = nz(np.cross(t, up))
                        M = np.stack([t, up, sx], 1)
                        cN = c + t * r1 * 0.10 + up * r1 * 0.80
                        hs = np.array([r1 * 0.72, r1 * 0.20, r1 * 0.62])

                        def nf(p, M=M, cN=cN, hs=hs):
                            x = (p - cN) @ M
                            k0 = np.linalg.norm(x / hs, axis=1)
                            return ((k0 - 1) * hs.min()).astype(np.float32)

                        nf.bb = (cN - r1, cN + r1)
                        b.add(nf, bn, nail, 0.0008 * k, 0.32)
        if gl:  # puno del guante y costura de los dedos
            for x, r in ((-0.006, 1.06),):

                def cuff(p, x=x * k, r=r, s=s):
                    y = (p - s.h) @ s.F
                    e = np.sqrt(
                        (y[:, 2] / (0.0262 * k * r)) ** 2 + (y[:, 1] / (0.0200 * k * r)) ** 2
                    )
                    return (
                        np.hypot((e - 1) * 0.021 * k, y[:, 0] - x).astype(np.float32) - 0.0032 * k
                    )

                cuff.bb = (h - 0.04 * k, h + 0.04 * k)
                b.add(cuff, {H: 0.5, 'la' + s.side: 0.5}, np.array(gc) * 1.7, 0.002 * k, 0.6)
        sk0 = np.array(skin)

        def paint(p, n, C, X):
            x = (p - h) @ s.F / k
            isk = (
                np.abs(C / np.maximum(C.max(1, keepdims=True), 1e-6) - sk0 / sk0.max()).max(1)
                < 0.12
            ) & (X[:, 0] > 0.5)
            kk = fbm(p * 30, 3, 3)[:, None]
            C = C * (1 + 0.22 * kk)
            red = np.zeros(len(p))
            cr = np.zeros(len(p))
            for f_, nm in enumerate('imrpt'):
                for j in range(0 if f_ < 4 else 1, 3):
                    q_ = s.J[nm][j]
                    dd = np.linalg.norm(p - q_, axis=1)
                    red = np.maximum(
                        red,
                        np.exp(-((dd / (s.rad[nm][j] * 1.5)) ** 2))
                        * (n @ s.u > -0.1 if f_ < 4 else 1),
                    )
                    t = nz(s.J[nm][j + 1] - q_)
                    cr = np.maximum(
                        cr,
                        np.exp(-((((p - q_) @ t) / (0.0013 * k)) ** 2)) * (dd < s.rad[nm][j] * 1.5),
                    )
            tip = np.max(
                [
                    np.exp(-((np.linalg.norm(p - s.J[nm][3], axis=1) / (s.rad[nm][3] * 1.6)) ** 2))
                    for nm in 'imrpt'
                ],
                0,
            )
            red = np.maximum(red * 0.8, tip * 0.6)
            m = (isk * red)[:, None] * cfg.get('red', 1.0)
            C = C * (1 - m * np.array([0.02, 0.22, 0.20]))
            C = C * (1 - 0.35 * (cr * isk)[:, None])
            pal = np.clip(-(n @ s.u) * 1.2, 0, 1) * isk
            C = C * (1 + 0.10 * pal[:, None])
            for z in (0.016, 0.004, -0.007):  # tendones y venas del dorso
                v = (
                    np.exp(
                        -(
                            (
                                (
                                    x[:, 2]
                                    - z * (0.4 + x[:, 0] * 9)
                                    - 0.0012 * np.sin(x[:, 0] * 150 + z * 300)
                                )
                                / 0.0016
                            )
                            ** 2
                        )
                    )
                    * (n @ s.u > 0.35)
                    * (x[:, 0] > 0.015)
                    * (x[:, 0] < 0.082)
                    * isk
                )
                C = C * (1 - (0.13 * cfg.get('vein', 1.0) * v)[:, None] * np.array([1, 0.8, 0.55]))
            dirt = np.clip((fbm(p * 55, 2, 9) - 0.10) * 3, 0, 1)[:, None] * cfg.get('dirt', 0.3)
            C = C * (1 - dirt * 0.6)
            X[:, 0] = np.where(isk, 0.58 + 0.12 * kk[:, 0], X[:, 0])
            return C, X

        b.paint(paint)
        if 'paint' in cfg:
            b.paint(lambda p, n, C, X: cfg['paint'](p, n, C, X, (p - h) @ s.F / k))
        return b


def write(path, J, R, L):
    H = {'R': Hand(J, 'R', **R), 'L': Hand(J, 'L', **L)}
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
    ] + HB
    out = dict(rest={}, ax={}, base={}, puno={}, piv={}, alpha={})
    for s, h in H.items():
        c = R if s == 'R' else L
        for n in 'imrpt':
            for j in range(3):
                out['rest'][f'{n}{j + 1}{s}'] = [round(float(x), 5) for x in h.J[n][j]]
        al = c.get('alpha', 0.42)
        C, p = h.grip(c.get('rho', 0.019), al)
        out['ax'][s] = {k: [round(float(x), 5) for x in v] for k, v in h.ax.items()}
        out['base'][s] = [round(float(x), 4) for x in h.base]
        out['puno'][s] = [round(x, 3) for x in p] + [0.18]
        out['piv'][s] = [round(float(x), 4) for x in C]
        out['alpha'][s] = al
        print(s, 'puno', out['puno'][s], 'pivote', out['piv'][s])
    export(
        [H['R'].part(R.get('tris', 1700)), H['L'].part(L.get('tris', 1700))],
        B,
        '/tmp/hand_%d.js' % os.getpid(),
        'HANDMESH',
    )
    t = open('/tmp/hand_%d.js' % os.getpid()).read()
    s = open(path).read()
    i = s.find('export const HANDMESH')
    s = (
        (s[:i] if i >= 0 else s).rstrip()
        + '\n'
        + t
        + 'export const HAND={mesh:HANDMESH,...'
        + json.dumps(out, separators=(',', ':'))
        + '};\n'
    )
    open(path, 'w').write(s)
    print('manos ->', path, len(s) // 1024, 'KB')
