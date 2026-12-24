"""Las cinco Anomalias de la biblia (docs/biblia-narrativa.pdf). Modelos de cuerpo entero, por piezas rigidas y con huesos con nombre. NO se cargan en el juego.
Se esculpe en coordenadas de reposo (Y arriba, mira a +Z, su derecha = -X) y cada pieza se guarda relativa a su articulacion.
 -> gallery/data/<id>.js y art/anomalies/<id>.glb     python3 tools/models/anomalias5_build.py [ids]"""

import sys, os, json, base64

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from foes_build import *
from bosses_build import hexa
import anomalia_build as AB

ROOTD = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HIE = [0.085, 0.070, 0.060]
OXI = [0.20, 0.085, 0.035]
MAD = [0.155, 0.088, 0.045]
HUE = [0.50, 0.44, 0.33]
LUZ = [1.0, 0.92, 1.0]


def basis(d, tw=0.0):
    d = nz(d)
    u = nz(np.cross(d, V([0.13, 0.21, 0.97]) if abs(d[2]) < 0.9 else V([0, 1, 0.1])))
    v = np.cross(d, u)
    c, s = np.cos(tw), np.sin(tw)
    return np.stack([u * c + v * s, d, v * c - u * s], 1).astype(
        np.float32
    )  # columnas: ancho, largo(d), fondo


def rock(c, h, M=None, seed=0, n=10, lo=0.80, bev=0.0055):
    """penasco facetado: interseccion de planos al azar sobre un elipsoide de semiejes h"""
    g = np.random.default_rng(seed * 7919 + 13)
    c, h = V(c), V(h)
    M = np.eye(3, dtype=np.float32) if M is None else V(M)
    N = np.concatenate(
        [
            np.concatenate([np.eye(3), -np.eye(3)]) + g.normal(0, 0.16, (6, 3)),
            g.normal(0, 1, (n, 3)),
        ]
    ).astype(np.float32)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    r = (
        np.sqrt(((N * h) ** 2).sum(1))
        * np.concatenate([g.uniform(0.86, 1.0, 6), g.uniform(lo, 1.02, n)])
    ).astype(np.float32)

    def f(p):
        q = ((p - c) @ M) @ N.T - r
        m = q.max(1)
        return m + bev * np.log(np.exp(np.clip((q - m[:, None]) / bev, -30, 0)).sum(1)) - bev * 0.3

    e = np.abs(M) @ h * 1.12
    f.bb = (c - e, c + e)
    return f


def spike(c, d, L, r, seed=0):
    c, d = V(c), nz(d)
    M = basis(d, seed * 1.3)
    return curve(
        [c - d * r * 0.5, c + d * L * 0.45 + M[:, 0] * L * 0.05, c + d * L], [r, r * 0.62, 0.003]
    )


def tint(c, g, a=0.20):
    return V(c) * g.uniform(1 - a, 1 + a) * V([g.uniform(0.95, 1.05), 1, g.uniform(0.94, 1.06)])


class Mod:
    def __init__(s, id, nombre, J, par, st):
        s.id, s.n, s.J, s.par, s.st = id, nombre, J, par, st
        J.update({k: V(v) for k, v in J.items()})
        s.P = {}
        s.fire = []
        s.g = np.random.default_rng(st['seed'])
        s.k = st['seed'] * 100

    def p(s, b, mat='roca', res=0.014, tris=2600):
        k = b + '|' + mat
        if k not in s.P:
            s.P[k] = FP(k, res, tris)
            s.P[k].bone = b
            s.P[k].mat = mat
        return s.P[k]

    def sd(s):
        s.k += 1
        return s.k

    def R(s, b, c, h, d=None, tw=0.0, col=None, **kw):
        if b == 'torso' or b[:2] == 'sh':
            h = V(h) * s.st.get('tg', 1.14)
        s.p(b).add(
            rock(
                c,
                h,
                None if d is None else basis(d, tw),
                s.sd(),
                **{k: v for k, v in kw.items() if k in ('n', 'lo', 'bev')},
            ),
            'b',
            tint(s.st['col'] if col is None else col, s.g),
            0.004,
            s.st.get('ro', 0.88),
        )
        return s

    def L(s, b, f):
        s.p(b, 'luz', 0.018, 900).add(f, 'b', LUZ, 0.05, 0.4, 0, 1.0)
        return s

    def limb(
        s, b, A, B, r, n=3, t0=0.10, t1=0.92, core=0.36, fat=0.62, ln=0.42, tw=0.0, plates=None
    ):
        """segmento: n lascas largas abrazan un hilo de luz de A a B, dejando rendijas"""
        A, B = V(A), V(B)
        d = B - A
        Ln = np.linalg.norm(d)
        M = basis(d)
        r = r * s.st.get('gor', 1.22)
        for i in range(n):
            a = tw + i * 2 * np.pi / n + s.g.uniform(-0.25, 0.25)
            t = (t0 + t1) / 2 + s.g.uniform(-0.06, 0.06) * (1 if i else 0)
            o = M[:, 0] * np.cos(a) + M[:, 2] * np.sin(a)
            w = r * fat * s.g.uniform(0.88, 1.12)
            hl = Ln * (t1 - t0) * ln * s.g.uniform(0.86, 1.10)
            s.p(b).add(
                rock(
                    A + d * t + o * r * 0.52,
                    [w, hl, w * 0.80],
                    np.stack([np.cross(M[:, 1], o), M[:, 1], o], 1),
                    s.sd(),
                    n=8,
                    lo=0.82,
                ),
                'b',
                tint(s.st['col'], s.g),
                0.004,
                s.st.get('ro', 0.88),
            )
        s.L(b, cone(A + d * 0.02, B - d * 0.02, r * core, r * core * 0.9))
        return s


# ---------------------------------------------------------------- esqueleto comun
def skeleton(h, sho, hipw, arm, leg, foot=0.0, lean=0.0, elb=0.10, neck=0.12, stance=0.16):
    """h: altura de hombros · arm=(brazo,antebrazo) · leg=(muslo,espinilla)"""
    hy = leg[0] + leg[1] + 0.17
    J = dict(
        hips=[0, hy, 0], torso=[0, hy + (h - hy) * 0.42, lean * 0.35], head=[0, h + neck, lean]
    )
    par = dict(hips=None, torso='hips', head='torso', jaw='head')
    J['jaw'] = [0, h + neck + 0.06, lean + 0.05]
    for s, x in (('R', -1), ('L', 1)):
        S = V([x * sho, h, lean * 0.7])
        E = S + V([x * (elb + 0.10), -arm[0], -0.05])
        H = E + V([x * elb * 0.55, -arm[1], 0.13])
        J['sh' + s] = S
        J['ua' + s] = S + V([x * 0.03, -0.05, 0])
        J['la' + s] = E
        J['ha' + s] = H
        par.update({'sh' + s: 'torso', 'ua' + s: 'torso', 'la' + s: 'ua' + s, 'ha' + s: 'la' + s})
        T = V([x * hipw, hy - 0.05, 0])
        K = T + V([x * stance * 0.55, -leg[0], 0.07])
        A = K + V([x * stance * 0.45, -leg[1] + 0.02, -0.07])
        J['th' + s] = T
        J['kn' + s] = K
        J['an' + s] = A
        par.update({'th' + s: 'hips', 'kn' + s: 'th' + s, 'an' + s: 'kn' + s})
    return J, par


def hand(m, s, k=1.0, claw=0.0, fist=0.35, b=1.0):
    """mano de piedra articulada: palma, 4 dedos y pulgar de 3 y 2 piezas. fist 0 abierta..1 cerrada"""
    x = -1 if s == 'R' else 1
    H = m.J['ha' + s]
    d = nz(H - m.J['la' + s])
    d = nz(d + V([0, -0.35, 0]))
    out = V([x, 0, 0])
    out = nz(out - d * (out @ d))
    fw = np.cross(out, d) * x  # fw: hacia el frente (nudillos en fila de atras a delante)
    fw = nz(fw) if fw[2] > 0 else -nz(fw)
    inn = -out
    c = H + d * 0.11 * k
    m.R('ha' + s, c, [0.050 * k * b, 0.105 * k, 0.100 * k * b], None)
    P = m.p('ha' + s, res=0.0095, tris=1500)
    P.ops.pop()
    M = np.stack([out, d, fw], 1)
    P.add(
        rock(c, [0.052 * k * b, 0.105 * k, 0.098 * k * b], M, m.sd(), n=10),
        'b',
        tint(m.st['col'], m.g),
        0.004,
        0.88,
    )
    for i in range(3):
        P.add(
            rock(
                c + fw * (i - 1) * 0.058 * k * b + out * 0.040 * k,
                [0.022 * k, 0.080 * k, 0.027 * k],
                M,
                m.sd(),
                n=8,
            ),
            'b',
            tint(m.st['col'], m.g),
            0.003,
            0.86,
        )
    m.L('ha' + s, ell(H + d * 0.015 * k, [0.045 * k] * 3))
    for i in range(5):
        th = i == 4
        q = (1.5 - i) * 0.054 * k * b
        r = (0.027 if not th else 0.030) * k * b
        ls = [0.085, 0.070, 0.062] if not th else [0.085, 0.072]
        ls = [l * k * (1 - 0.10 * abs(i - 1.3) * (not th)) for l in ls]
        o = (
            (c + d * 0.100 * k - fw * q * 1.0 + out * 0.004)
            if not th
            else c + fw * 0.095 * k * b + inn * 0.020 * k - d * 0.010 * k
        )
        dr = d.copy() if not th else nz(d * 0.55 + fw * 0.75 + inn * 0.25)
        pb = 'ha' + s
        for j, l in enumerate(ls):
            a = fist * (0.55 + 0.35 * j) + (0.10 if j else 0)
            ax = np.cross(dr, inn)
            ax = nz(ax)
            dr = nz(dr * np.cos(a) + np.cross(ax, dr) * np.sin(a)) if j or not th else dr
            nb = f'f{s}{i}{j}'
            m.J[nb] = o.astype(np.float32)
            m.par[nb] = pb
            pb = nb
            rr = r * (1 - 0.10 * j)
            A, B = o + dr * 0.010 * k, o + dr * (l - 0.006 * k)
            X = m.p(nb, res=0.0072 * max(1, k * 0.8), tris=230)
            last = j == len(ls) - 1
            X.add(
                rock(
                    (A + B) / 2,
                    [rr * 0.95, l * 0.47, rr],
                    basis(dr, 0.3 * i),
                    m.sd(),
                    n=8,
                    lo=0.80,
                    bev=0.005,
                ),
                'b',
                tint(m.st['col'], m.g),
                0.003,
                0.85,
            )
            if last and claw:
                X.add(
                    curve(
                        [
                            B - dr * 0.02 * k,
                            B + dr * claw * 0.5 * k + inn * 0.006,
                            B + dr * claw * k + inn * claw * 0.35 * k,
                        ],
                        [rr * 0.75, rr * 0.5, 0.002],
                    ),
                    'b',
                    V(m.st.get('cu', HUE)),
                    0.006,
                    0.55,
                )
            m.L('ha' + s if not j else f'f{s}{i}{j - 1}', ell(o, [rr * 0.62] * 3))
            o = B + dr * 0.006 * k
    return d, fw, inn, c


def foot(m, s, k=1.0, claw=0.0):
    A = m.J['an' + s]
    x = -1 if s == 'R' else 1
    y = A[1]
    b = 'an' + s
    M = None
    m.R(b, [A[0], y * 0.62, A[2] + 0.03 * k], [0.125 * k, y * 0.55, 0.15 * k])
    m.R(b, [A[0] + x * 0.01, y * 0.45, A[2] + 0.17 * k], [0.13 * k, y * 0.42, 0.12 * k])
    for i in range(3):
        c = V([A[0] + (i - 1) * 0.088 * k, y * 0.30, A[2] + (0.30 - 0.025 * abs(i - 1)) * k])
        m.R(b, c, [0.045 * k, y * 0.30, 0.075 * k], n=9)
        if claw:
            m.p(b).add(
                spike(c + V([0, 0, 0.05 * k]), [0, -0.35, 1], claw, 0.035 * k, i),
                'b',
                m.st.get('cu', HUE),
                0.006,
                0.55,
            )
    m.L(b, ell(A, [0.075 * k] * 3))


def legs(m, rt, rs, n=(3, 3), kk=1.0, fk=1.0, claw=0.0):
    for s in 'RL':
        x = -1 if s == 'R' else 1
        T, K, A = m.J['th' + s], m.J['kn' + s], m.J['an' + s]
        m.limb('th' + s, T, K, rt, n[0], 0.06, 0.88, tw=0.6 + x * 0.3)
        m.limb('kn' + s, K + V([0, -0.06, 0]), A, rs, n[1], 0.06, 0.94, tw=0.9, ln=0.45)
        m.R(
            'kn' + s,
            K + V([0, 0, rs * 0.62]),
            [rs * 0.62 * kk, rs * 0.72 * kk, rs * 0.42 * kk],
            n=11,
        )
        m.L('th' + s, ell(T, [rt * 0.42] * 3))
        foot(m, s, fk, claw)


def pelvis(m, w, h=0.15, dp=0.14):
    y = m.J['hips'][1]
    m.R('hips', [0, y - 0.07, 0.05], [w * 0.42, h * 1.15, dp * 0.85])
    for x in (-1, 1):
        m.R('hips', [x * w * 0.62, y + 0.05, 0], [w * 0.46, h * 0.72, dp], [x * 0.5, 1, 0])
        m.R('hips', [x * w * 0.30, y + 0.10, -dp * 0.5], [w * 0.38, h * 0.6, dp * 0.7])
    m.L('hips', ell([0, y + 0.06, 0], [w * 0.55, h * 0.75, dp * 0.8]))


def debris(m, n, r, y0, y1, s=1.0):
    """lascas sueltas: un hueso cada una para que floten"""
    for i in range(n):
        a = m.g.uniform(0, 6.28)
        q = r * m.g.uniform(0.72, 1.12)
        c = V([np.cos(a) * q, m.g.uniform(y0, y1), np.sin(a) * q * 0.62])
        b = f'esq{i}'
        m.J[b] = c
        m.par[b] = None
        k = m.g.uniform(0.020, 0.062) * s
        m.p(b, res=0.010, tris=130).add(
            rock(c, [k, k * m.g.uniform(1, 2), k * 0.8], basis(m.g.normal(0, 1, 3)), m.sd(), n=8),
            'b',
            tint(m.st['col'], m.g),
            0.003,
            0.88,
        )


def horn(m, b, c, d, L, r, bend=(0, 1, 0)):
    c, d, w = V(c), nz(d), nz(bend)
    m.p(b, 'hueso', 0.011, 700).add(
        curve(
            [
                c - d * r,
                c + d * L * 0.35,
                c + d * L * 0.62 + w * L * 0.18,
                c + d * L * 0.72 + w * L * 0.52,
            ],
            [r * 1.05, r * 0.8, r * 0.48, 0.003],
        ),
        'b',
        HUE,
        0.02,
        0.62,
    )


def chain(m, b, pts, n, r=0.030, t=0.0095, col=HIE):
    AB.chain(m.p(b, 'hierro', 0.0085, max(1400, n * 150)), pts, n, r, t, col)


def vortex(m, b, c, r):
    m.J['vortice'] = V(c)
    m.par['vortice'] = b
    m.vr = r


def skullface(m, c, k, col, teeth=1, open_=0.5, eyes=1, crest=0):
    """calavera de roca: frente partida en placas, pomulos, dientes, boca con luz; mandibula aparte"""
    c = V(c)
    h = m.p('head', res=0.0085 * k**0.5, tris=6500)
    a = lambda q: c + V(q) * k
    g = m.g
    for x, y, z, rx, ry, rz in [
        (0, 0.115, -0.02, 0.115, 0.070, 0.125),
        (-0.062, 0.150, 0.045, 0.058, 0.045, 0.062),
        (0.060, 0.152, 0.040, 0.060, 0.048, 0.066),
        (0, 0.085, 0.105, 0.075, 0.036, 0.036),
        (-0.100, 0.060, 0, 0.040, 0.085, 0.090),
        (0.100, 0.060, 0, 0.040, 0.085, 0.090),
        (0, 0.02, -0.05, 0.095, 0.09, 0.09),
    ]:
        h.add(
            rock(a([x, y, z]), V([rx, ry, rz]) * k, None, m.sd(), n=11),
            'b',
            tint(col, g),
            0.004,
            0.86,
        )
    for x in (-1, 1):
        h.add(
            rock(
                a([x * 0.055, 0.078, 0.116]),
                V([0.050, 0.019, 0.036]) * k,
                rotm((0.25, x * 0.3, x * -0.38)),
                m.sd(),
                n=8,
            ),
            'b',
            tint(col, g),
            0.004,
            0.85,
        ).add(
            rock(
                a([x * 0.072, -0.022, 0.090]),
                V([0.042, 0.034, 0.040]) * k,
                rotm((0, x * 0.4, x * 0.3)),
                m.sd(),
                n=8,
            ),
            'b',
            tint(col, g),
            0.004,
            0.86,
        )
        h.cut(
            ell(a([x * 0.050, 0.030, 0.125]), V([0.034, 0.027, 0.050]) * k, (0, x * 0.2, x * -0.2)),
            0.005 * k,
            (0.012, 0.009, 0.014),
        )
        if eyes:
            m.L('head', ell(a([x * 0.050, 0.032, 0.112]), V([0.025, 0.016, 0.018]) * k))
    h.add(
        rock(a([0, 0.020, 0.128]), V([0.020, 0.040, 0.026]) * k, None, m.sd(), n=7),
        'b',
        tint(col, g),
        0.004,
        0.86,
    ).cut(
        ell(a([0, -0.004, 0.150]), V([0.014, 0.015, 0.024]) * k), 0.004 * k, (0.012, 0.009, 0.014)
    )
    y1 = -0.052
    yj = y1 - 0.050 - 0.055 * open_
    for i in range(7):
        x = (i - 3) * 0.0215
        z = 0.125 - 0.9 * x * x * 6
        h.add(
            rock(a([x, y1 - 0.006, z]), V([0.0105, 0.022, 0.012]) * k, None, m.sd(), n=6),
            'b',
            tint(HUE, g, 0.1),
            0.003,
            0.5,
        )
    j = m.p('jaw', res=0.0085 * k**0.5, tris=2400)
    m.J['jaw'] = a([0, -0.01, 0.0])
    j.add(
        rock(a([0, yj - 0.045, 0.085]), V([0.062, 0.036, 0.048]) * k, None, m.sd(), n=10),
        'b',
        tint(col, g),
        0.004,
        0.86,
    )
    for x in (-1, 1):
        j.add(
            rock(
                a([x * 0.070, yj - 0.018, 0.045]),
                V([0.024, 0.052, 0.058]) * k,
                rotm((-0.5, 0, x * 0.1)),
                m.sd(),
                n=8,
            ),
            'b',
            tint(col, g),
            0.004,
            0.86,
        )
    for i in range(6):
        x = (i - 2.5) * 0.0215
        z = 0.122 - 0.9 * x * x * 6
        j.add(
            rock(a([x, yj - 0.004, z]), V([0.0095, 0.022, 0.011]) * k, None, m.sd(), n=6),
            'b',
            tint(HUE, g, 0.1),
            0.003,
            0.5,
        )
    m.L('head', ell(a([0, (y1 + yj) / 2, 0.030]), V([0.050, 0.030 + 0.022 * open_, 0.040]) * k))
    m.L('head', cone(a([0, -0.13, -0.03]), a([0, 0.02, -0.01]), 0.050 * k, 0.045 * k))


# ================================================================ 1 MORGHAT
def morghat():
    J, par = skeleton(
        2.42, 0.80, 0.33, (0.60, 0.68), (0.60, 0.56), lean=0.24, elb=0.15, neck=0.06, stance=0.30
    )
    m = Mod(
        'morghat',
        'Mórghat, el Señor del Lodo',
        J,
        par,
        dict(seed=1, col=[0.265, 0.240, 0.165], ro=0.84, gor=1.36, tg=1.10),
    )
    y = J['torso'][1]
    for x in (-1, 1):
        m.R('torso', [x * 0.30, y + 0.36, 0.24], [0.265, 0.235, 0.19], [x * 0.25, 1, 0.1])
        m.R('torso', [x * 0.42, y + 0.62, 0.02], [0.24, 0.14, 0.24], [x * 0.6, 1, -0.1])
        m.R('torso', [x * 0.40, y + 0.18, -0.02], [0.17, 0.26, 0.22], [x * 0.1, 1, 0])
        m.R('torso', [x * 0.24, y + 0.42, -0.26], [0.24, 0.30, 0.16], [x * 0.1, 1, 0.1])
        m.R('torso', [x * 0.33, y - 0.04, 0.10], [0.13, 0.13, 0.13])
        m.R('torso', [x * 0.17, y + 0.60, 0.20], [0.14, 0.09, 0.13])
        m.R(
            'sh' + ('R' if x < 0 else 'L'),
            J['shR' if x < 0 else 'shL'] + V([x * 0.10, 0.10, 0]),
            [0.29, 0.20, 0.28],
            [x * 0.35, 1, 0],
        )
        m.R(
            'sh' + ('R' if x < 0 else 'L'),
            J['shR' if x < 0 else 'shL'] + V([x * 0.22, -0.07, 0.08]),
            [0.17, 0.15, 0.20],
        )
        m.R(
            'sh' + ('R' if x < 0 else 'L'),
            J['shR' if x < 0 else 'shL'] + V([x * 0.02, 0.24, -0.06]),
            [0.15, 0.10, 0.17],
        )
    m.L('torso', ell([0, y + 0.34, 0.02], [0.36, 0.33, 0.20]))
    m.L('torso', cone([0, y + 0.1, -0.06], J['hips'], 0.13, 0.11))
    for i, (x, yy, z) in enumerate(
        [
            (-0.20, -0.13, 0.10),
            (0.22, -0.15, 0.08),
            (-0.05, -0.21, 0.13),
            (0.10, -0.25, -0.02),
            (-0.15, -0.24, -0.05),
        ]
    ):
        m.R('torso', [x, y + yy + 0.02, z], [0.062, 0.050, 0.058])
    vortex(m, 'torso', [0, y + 0.05, 0.27], 0.235)
    pelvis(m, 0.40, 0.17, 0.17)
    for s in 'RL':
        m.limb('ua' + s, J['ua' + s] + V([0, -0.10, 0]), J['la' + s], 0.185, 3, 0.10, 0.90, tw=0.4)
        m.limb('la' + s, J['la' + s], J['ha' + s], 0.215, 4, 0.08, 0.96, tw=0.2, ln=0.47, fat=0.56)
        m.L('ua' + s, ell(J['sh' + s], [0.12] * 3))
        hand(m, s, 2.15, fist=0.50, b=1.20)
    legs(m, 0.225, 0.225, (4, 4), 1.2, 1.42)
    skullface(m, J['head'] + V([0, 0.02, 0.24]), 1.62, V(m.st['col']) * 1.10, open_=0.9)
    for i, (x, h_) in enumerate(
        [(-0.09, 0.09), (0, 0.13), (0.09, 0.10), (-0.15, 0.05), (0.16, 0.06)]
    ):
        m.R(
            'head',
            J['head'] + V([x * 1.3, 0.29 + h_ * 0.5, 0.22 - 0.05 * abs(i - 1)]),
            [0.050, 0.09, 0.055],
            [x, 1, -0.1],
            n=8,
        )
    # rueda de molino partida, a la espalda
    C = V([0.06, 2.98, -0.46])
    N = nz([0.10, 0.86, -0.40])
    U = nz(np.cross(N, V([0, 0, 1])))
    W = np.cross(N, U)
    J['rueda'] = C
    par['rueda'] = 'torso'
    r = m.p('rueda', res=0.017, tris=7000)
    g = m.g

    def wheel(p):
        q = p - C
        h = q @ N
        x, z = q @ U, q @ W
        R = np.hypot(x, z)
        a = np.arctan2(z, x)
        d = np.maximum(
            R - (0.92 + 0.018 * np.sin(a * 9) + 0.012 * np.sin(a * 23)), np.abs(h) - 0.135
        )
        d = np.maximum(d, 0.15 - R)
        gr = np.abs(((a / (2 * np.pi) * 14 + R * 0.35) % 1) - 0.5) * R * 0.45
        d = np.maximum(d, -np.maximum(gr - 0.022, np.abs(np.abs(h) - 0.14) - 0.022))
        crack = (
            np.abs(z * 0.92 + x * 0.30 + 0.05 + 0.035 * np.sin(x * 9) + 0.02 * np.sin(x * 23))
            - 0.030
        )
        d = np.maximum(d, -crack)
        d = np.maximum(d, -(np.hypot(x + 0.86, z - 0.52) - 0.40))
        return d * 0.85

    wheel.bb = (C - 1.02, C + 1.02)
    r.add(wheel, 'b', V([0.30, 0.275, 0.225]), 0.004, 0.9)
    for i in range(3):
        J[f'rueda_r{i}'] = C + U * (-0.86 - 0.12 * i) + W * (0.50 + 0.10 * i) + N * (0.05 * i)
        par[f'rueda_r{i}'] = 'rueda'
        m.p(f'rueda_r{i}', res=0.012, tris=400).add(
            rock(J[f'rueda_r{i}'], [0.11 - 0.02 * i, 0.09, 0.08], basis(N, i), m.sd()),
            'b',
            V([0.30, 0.275, 0.225]),
            0.004,
            0.9,
        )
    for x in (-1, 1):
        chain(
            m,
            'torso',
            [
                [x * 0.50, 3.30, 0.16],
                [x * 0.56, 2.86, 0.36],
                [x * 0.50, 2.46, 0.47],
                [x * 0.34, 2.12, 0.48],
                [x * 0.22, y + 0.10, 0.38],
            ],
            21,
            0.052,
            0.0165,
            OXI,
        )
    chain(
        m,
        'rueda',
        [[-0.50, 3.30, 0.14], [-0.47, 3.22, -0.30], [-0.42, 3.00, -0.86]],
        11,
        0.052,
        0.0165,
        OXI,
    )
    chain(
        m,
        'rueda',
        [[0.50, 3.32, 0.14], [0.48, 3.24, -0.30], [0.44, 3.02, -0.86]],
        11,
        0.052,
        0.0165,
        OXI,
    )
    debris(m, 18, 1.35, 0.7, 3.2, 1.3)
    m.fire = [
        ['shR', list(map(float, J['shR'] + V([-0.16, 0.26, 0]))), 0.42],
        ['shL', list(map(float, J['shL'] + V([0.16, 0.26, 0]))), 0.42],
    ]
    m.moss = (1.0, [0.075, 0.115, 0.022])
    m.mud = (0.95, [0.075, 0.047, 0.024])
    return m


# ================================================================ 2 SILVARA
def silvara():
    J, par = skeleton(
        3.05, 0.60, 0.27, (0.72, 0.76), (0.96, 0.92), lean=0.02, elb=0.10, neck=0.16, stance=0.20
    )
    m = Mod(
        'silvara',
        'Sílvara, la Madre de los Cien Nudos',
        J,
        par,
        dict(seed=2, col=[0.335, 0.300, 0.235], gor=1.62, tg=1.30),
    )
    y = J['torso'][1]
    for x in (-1, 1):
        m.R('torso', [x * 0.185, y + 0.50, 0.10], [0.165, 0.155, 0.10], [x * 0.10, 1, 0], lo=0.84)
        m.R('torso', [x * 0.24, y + 0.68, -0.02], [0.16, 0.065, 0.13], [x * 0.35, 1, 0])
        m.R('torso', [x * 0.27, y + 0.34, 0.03], [0.085, 0.15, 0.12], [x * -0.12, 1, 0])
        m.R('torso', [x * 0.14, y + 0.48, -0.14], [0.15, 0.21, 0.08], [0, 1, 0])
        m.R('torso', [x * 0.13, y + 0.22, 0.09], [0.085, 0.055, 0.07], [x * 0.3, 1, 0])
        s = 'R' if x < 0 else 'L'
        S = J['sh' + s]
        m.R('sh' + s, S + V([x * 0.06, 0.05, 0]), [0.155, 0.125, 0.15], [x * 0.3, 1, 0], lo=0.82)
        m.R('sh' + s, S + V([x * 0.12, -0.05, 0.03]), [0.10, 0.10, 0.11])
        for i in range(2 if x < 0 else 3):
            horn(
                m,
                'sh' + s,
                S + V([x * (0.06 + 0.075 * i), 0.13, 0.05 - 0.06 * i]),
                [x * 0.55, 0.8, 0],
                0.24 + 0.06 * i,
                0.036,
                [x * -0.25, 1, 0],
            )
    m.L('torso', ell([0, y + 0.44, -0.01], [0.21, 0.24, 0.085]))
    m.L('torso', cone([0, y + 0.62, 0], J['head'], 0.055, 0.05))
    m.L('torso', cone([0, y + 0.25, -0.02], J['hips'], 0.055, 0.06))
    m.L('hips', cone([0, y + 0.05, -0.02], J['hips'], 0.05, 0.07))
    for i in range(6):
        yy = y + 0.16 - i * 0.085
        m.R(
            'torso',
            [0.022 * np.sin(i * 2.3), yy, 0.0],
            [0.074 - 0.004 * abs(i - 3), 0.030, 0.064],
            [0.06 * np.cos(i * 1.7), 1, 0.06 * np.sin(i * 2.9)],
            n=9,
        )
    for i in range(6):
        a = i * 1.05 + 0.3
        m.R(
            'torso',
            [np.cos(a) * 0.15, y + 0.02 + 0.05 * np.sin(i * 2.1), np.sin(a) * 0.11],
            [0.028, 0.036, 0.026],
            n=7,
        )
    vortex(m, 'torso', [0, y + 0.43, 0.150], 0.135)
    pelvis(m, 0.25, 0.12, 0.11)
    chain(
        m,
        'torso',
        [
            [-0.36, y + 0.72, 0.10],
            [-0.16, y + 0.56, 0.235],
            [0.05, y + 0.38, 0.235],
            [0.27, y + 0.20, 0.14],
        ],
        15,
        0.032,
        0.0105,
    )
    chain(
        m,
        'torso',
        [
            [0.36, y + 0.72, 0.10],
            [0.16, y + 0.56, 0.245],
            [-0.05, y + 0.38, 0.245],
            [-0.27, y + 0.20, 0.14],
        ],
        15,
        0.032,
        0.0105,
    )
    for s in 'RL':
        m.limb('ua' + s, J['ua' + s] + V([0, -0.06, 0]), J['la' + s], 0.105, 3, 0.14, 0.84, tw=0.4)
        m.limb('la' + s, J['la' + s], J['ha' + s], 0.112, 3, 0.07, 0.95, tw=0.2, ln=0.46)
        m.L('ua' + s, ell(J['sh' + s], [0.075] * 3))
        H = J['la' + s]
        d = J['ha' + s] - H
        B_ = basis(d)
        chain(
            m,
            'la' + s,
            [
                H
                + d * (0.32 + 0.10 * t)
                + (B_[:, 0] * np.cos(t * 4.2) + B_[:, 2] * np.sin(t * 4.2)) * 0.170
                for t in np.linspace(0, 3, 15)
            ],
            24,
            0.022,
            0.0085,
        )
    legs(m, 0.135, 0.122, (3, 3), 1.1, 1.12)
    L = hand(m, 'L', 1.42, fist=0.78)
    R = hand(m, 'R', 1.42, fist=0.85)
    # mascara y corona del coloso ya esculpido
    m.ext = [
        ('head', AB.mask, 1.22, J['head'] + V([0, 0.20, 0.05])),
        ('jaw', AB.jaw, 1.22, J['head'] + V([0, 0.20, 0.05])),
    ]
    J['jaw'] = J['head'] + V([0, 0.08, 0.05])
    for i in range(9):
        a = (i - 4) / 4 * 1.9
        b = f'halo{i}'
        J[b] = J['head'] + V([np.sin(a) * 0.60, 0.44 + np.cos(a) * 0.42, -0.10])
        par[b] = 'head'
        m.p(b, res=0.009, tris=240).add(
            rock(
                J[b],
                [0.026, 0.115 + 0.02 * (i % 3), 0.020],
                basis([np.sin(a), np.cos(a) * 0.9, 0]),
                m.sd(),
                n=8,
            ),
            'b',
            tint(m.st['col'], m.g),
            0.003,
            0.86,
        )
    # hierro de marcar: vara, anilla y jaula con brasa
    H = R[3] + R[2] * 0.045
    d = nz([-0.42, -0.86, 0.30])
    A = H - d * 0.42
    B = H + d * 0.92
    q = m.p('haR', 'hierro', 0.0095, 4200)
    q.add(cone(A, B, 0.019, 0.021), 'b', HIE, 0.004, 0.5, 0.8).add(
        torus(A - d * 0.055, 0.050, 0.013, rotm_to(d)), 'b', HIE, 0.004, 0.5, 0.8
    )
    M = basis(d)
    for i in range(4):
        o = M[:, 0] * np.cos(i * 1.571) + M[:, 2] * np.sin(i * 1.571)
        q.add(
            curve(
                [
                    B - d * 0.02,
                    B + d * 0.06 + o * 0.085,
                    B + d * 0.26 + o * 0.110,
                    B + d * 0.40 + o * 0.075,
                ],
                [0.016, 0.015, 0.015, 0.013],
            ),
            'b',
            HIE,
            0.006,
            0.5,
            0.8,
        )
    for t, r in ((0.13, 0.105), (0.30, 0.103), (0.40, 0.075)):
        q.add(torus(B + d * t, r, 0.0125, rotm_to(d)), 'b', HIE, 0.004, 0.5, 0.8)
    m.p('haR', 'luz', 0.013, 900).add(
        rock(B + d * 0.24, [0.075, 0.13, 0.075], M, 5, n=10), 'b', LUZ, 0.004, 0.4, 0, 1.0
    )
    m.fire = [['haR', list(map(float, B + d * 0.10)), 0.50]]
    # rosario de vertebras: cuelga del puno izquierdo y se balancea por tramos
    H = L[3] + L[2] * 0.05 + L[0] * 0.03
    for k, (sx, n) in enumerate(((-0.055, 9), (0.075, 13))):
        pb = 'haL'
        for i in range(n):
            c = H + V(
                [
                    sx + 0.012 * np.sin(i * 0.8 + k),
                    -0.03 - i * 0.088,
                    0.02 + 0.03 * np.sin(i * 0.55 + k * 2),
                ]
            )
            b = f'ros{k}_{i}'
            J[b] = c + V([0, 0.044, 0])
            par[b] = pb
            pb = b
            w = 0.046 * (1 - 0.028 * i)
            v = m.p(b, 'hueso', 0.0075, 520)
            v.add(
                cone(c + V([0, 0.024, 0]), c - V([0, 0.024, 0]), w, w * 0.92, (1, 1, 0.85)),
                'b',
                HUE,
                0.006,
                0.6,
            ).add(
                cone(c + V([0, 0, -w]), c + V([0, -0.020, -w * 2.2]), w * 0.34, w * 0.20),
                'b',
                HUE,
                0.012,
                0.6,
            )
            for x in (-1, 1):
                v.add(
                    cone(
                        c + V([x * w * 0.7, 0.004, -w * 0.4]),
                        c + V([x * w * 1.75, 0.010, -w * 0.8]),
                        w * 0.30,
                        w * 0.20,
                    ),
                    'b',
                    HUE,
                    0.012,
                    0.6,
                )
            v.cut(ell(c + V([0, 0, w * 1.05]), [w * 0.7, 0.012, w * 0.35]), 0.008)
            m.L(b, ell(c - V([0, 0.045, 0]), [0.011, 0.012, 0.011]))
    debris(m, 20, 0.95, 0.6, 3.6, 0.8)
    return m


def rotm_to(d):
    """angulos euler tales que el eje Y local del toro apunte a d"""
    d = nz(d)
    return (
        (
            float(np.arcsin(np.clip(d[2], -1, 1))) if abs(d[2]) > 1e-6 else 0.0,
            0.0,
            float(np.arctan2(-d[0], d[1])),
        )
        if True
        else None
    )


# ================================================================ 3 VHAROS
def vharos():
    J, par = skeleton(
        2.28, 0.68, 0.29, (0.56, 0.62), (0.60, 0.62), lean=0.26, elb=0.17, neck=0.04, stance=0.34
    )
    m = Mod(
        'vharos',
        'Vharos, el Perro de las Mil Ciegas',
        J,
        par,
        dict(seed=3, col=[0.098, 0.100, 0.098], cu=[0.20, 0.185, 0.16], ro=0.80, tg=1.14, gor=1.30),
    )
    y = J['torso'][1]

    def sp(b, c, d, L, r):
        m.p(b).add(spike(c, d, L, r, m.sd()), 'b', tint(m.st['cu'], m.g), 0.012, 0.6)

    for x in (-1, 1):
        m.R('torso', [x * 0.24, y + 0.34, 0.24], [0.20, 0.21, 0.15], [x * 0.22, 1, 0.15])
        m.R('torso', [x * 0.32, y + 0.58, 0.05], [0.20, 0.12, 0.20], [x * 0.6, 1, 0])
        m.R('torso', [x * 0.31, y + 0.14, 0.06], [0.12, 0.21, 0.16], [x * -0.12, 1, 0])
        m.R('torso', [x * 0.18, y + 0.42, -0.17], [0.19, 0.29, 0.13], [x * 0.1, 1, 0.2])
        m.R('torso', [x * 0.22, y - 0.03, 0.13], [0.09, 0.075, 0.08])
        s = 'R' if x < 0 else 'L'
        S = J['sh' + s]
        m.R('sh' + s, S + V([x * 0.08, 0.08, 0]), [0.23, 0.17, 0.23], [x * 0.4, 1, 0])
        m.R('sh' + s, S + V([x * 0.18, -0.07, 0.05]), [0.14, 0.13, 0.16])
        for i, (dx, dy, dz, L) in enumerate(
            [
                (0.8, 0.75, 0, 0.36),
                (0.35, 1, 0.05, 0.44),
                (1, 0.25, 0.25, 0.30),
                (0.55, 0.8, -0.5, 0.34),
            ][: 3 if x < 0 else 4]
        ):
            sp(
                'sh' + s,
                S + V([x * (0.08 + 0.10 * dx), 0.10 + 0.06 * dy, dz * 0.15]),
                [x * dx, dy, dz],
                L,
                0.066,
            )
    for i in range(5):
        sp(
            'torso',
            V([0, y + 0.66 - 0.15 * i, -0.24 + 0.03 * i]),
            [0.12 * (-1) ** i, 0.35, -1],
            0.26 - 0.02 * i,
            0.055,
        )
    m.L('torso', ell([0, y + 0.34, 0.05], [0.27, 0.29, 0.15]))
    m.L('torso', cone([0, y + 0.6, 0.10], J['head'] + V([0, 0.05, 0]), 0.085, 0.075))
    m.L('torso', cone([0, y + 0.1, 0], J['hips'], 0.10, 0.09))
    vortex(m, 'torso', [0, y + 0.02, 0.23], 0.165)
    pelvis(m, 0.33, 0.15, 0.15)
    for s in 'RL':
        x = -1 if s == 'R' else 1
        m.limb('ua' + s, J['ua' + s] + V([0, -0.08, 0]), J['la' + s], 0.150, 3, 0.10, 0.90, tw=0.4)
        m.limb('la' + s, J['la' + s], J['ha' + s], 0.170, 4, 0.06, 0.96, tw=0.2, ln=0.47, fat=0.56)
        m.L('ua' + s, ell(J['sh' + s], [0.10] * 3))
        for i in range(3):
            sp(
                'la' + s,
                J['la' + s] * (1 - 0.22 * i) + J['ha' + s] * 0.22 * i + V([x * 0.13, 0.02, -0.05]),
                [x * 0.8, 0.75, -0.25],
                0.26 - 0.03 * i,
                0.05,
            )
        for i in range(2):
            sp(
                'th' + s,
                J['th' + s] * (0.65 - 0.3 * i)
                + J['kn' + s] * (0.35 + 0.3 * i)
                + V([x * 0.12, 0, 0.08]),
                [x * 0.8, 0.35, 0.6],
                0.16,
                0.045,
            )
        sp('kn' + s, J['kn' + s] + V([0, 0.03, 0.15]), [x * 0.1, 0.4, 1], 0.17, 0.05)
    legs(m, 0.175, 0.170, (4, 4), 1.1, 1.12, claw=0.10)
    R = hand(m, 'R', 1.72, fist=0.92, b=1.1)
    hand(m, 'L', 1.90, claw=0.085, fist=0.32)
    # cabeza ciega: craneo en punta, dientes de sierra, vendas de luz
    C = J['head'] + V([0, 0.12, 0.20])
    k = 1.62
    skullface(m, C, k, m.st['col'], eyes=0, open_=0.40)
    for i, (x, yy, z, h_) in enumerate(
        [
            (0, 0.20, 0.00, 0.17),
            (-0.085, 0.17, 0.02, 0.11),
            (0.085, 0.17, 0.02, 0.12),
            (-0.13, 0.11, -0.04, 0.09),
            (0.13, 0.11, -0.04, 0.09),
            (0, 0.16, -0.12, 0.12),
        ]
    ):
        m.R(
            'head',
            C + V([x, yy, z]) * k,
            [0.050 * k, h_ * k * 0.8, 0.050 * k],
            [x * 1.6, 1, -0.25 + z],
            n=8,
        )
    for i in range(9):
        x = (i - 4) * 0.021
        m.p('head').add(
            spike(
                C + V([x, -0.050, 0.128 - 5.4 * x * x]) * k,
                [x * 2, -1, 0.15],
                0.058 * k,
                0.013 * k,
                i,
            ),
            'b',
            V([0.42, 0.38, 0.33]),
            0.003,
            0.45,
        )
        m.p('jaw').add(
            spike(
                C + V([x + 0.01, -0.118, 0.122 - 5.4 * x * x]) * k,
                [x * 2, 1, 0.15],
                0.050 * k,
                0.012 * k,
                i,
            ),
            'b',
            V([0.42, 0.38, 0.33]),
            0.003,
            0.45,
        )
    v = m.p('head', 'venda', 0.0095, 2600)
    for rx, rz, yy in ((0.10, 0.30, 0.036), (0.05, -0.26, 0.030), (0.0, 0.04, 0.050)):
        v.add(
            band(
                C + V([0, yy, 0.005]) * k,
                0.150 * k,
                0.0085 * k,
                0.005 * k,
                (rx, 0, rz),
                (1, 1, 1.03),
            ),
            'b',
            LUZ,
            0.004,
            0.5,
            0,
            1.0,
        )
    # trampas para osos: aro partido en dos mandibulas con dientes; un hueso por trampa
    for i, (c, tilt, sc) in enumerate(
        [
            ([-0.36, y + 0.52, 0.50], (0.9, 0.3, 0.2), 0.95),
            ([0.30, y + 0.50, 0.52], (0.9, -0.2, -0.25), 1.0),
            ([-0.50, y + 0.98, 0.26], (0.45, 0.6, 0.40), 1.15),
            ([0.52, y + 0.96, 0.24], (0.45, -0.5, -0.36), 1.15),
            ([0.42, y + 1.24, -0.16], (0.3, 0.1, -0.3), 0.9),
            ([-0.44, y + 1.22, -0.20], (0.3, 0.1, 0.35), 0.85),
        ]
    ):
        b = f'trampa{i}'
        J[b] = V(c)
        par[b] = 'torso'
        t = m.p(b, 'hierro', 0.0082, 1900)
        M = rotm(tilt)
        r = 0.135 * sc
        for h in (-1, 1):
            op = 0.62 * h
            arc = []
            for q in np.linspace(0, np.pi, 11):
                l = V(
                    [np.cos(q) * r, np.sin(q) * np.sin(abs(op)) * r, np.sin(q) * np.cos(op) * h * r]
                )
                arc.append(V(c) + M @ l)
            t.add(curve(arc, [0.0125 * sc] * 11, (1, 1, 1)), 'b', OXI, 0.003, 0.6, 0.6)
            for q in range(1, 10):
                a_ = arc[q]
                mid = V(c) + M @ V(
                    [
                        np.cos(q * np.pi / 10) * r * 0.80,
                        np.sin(q * np.pi / 10) * np.sin(abs(op)) * r + 0.062 * sc,
                        np.sin(q * np.pi / 10) * np.cos(op) * h * r * 0.72,
                    ]
                )
                t.add(cone(a_, mid, 0.0125 * sc, 0.002), 'b', V(OXI) * 0.8, 0.003, 0.5, 0.7)
        t.add(
            box(V(c), [r * 1.12, 0.008 * sc, 0.018 * sc], tilt, 0.004), 'b', HIE, 0.003, 0.5, 0.7
        ).add(
            cone(V(c) - M @ V([0, 0.006, 0]), V(c) + M @ V([0, 0.006, 0]), 0.036 * sc, 0.036 * sc),
            'b',
            OXI,
            0.003,
            0.6,
            0.6,
        )
        if i in (2, 3):
            m.fire.append([b, list(map(float, V(c) + V([0, 0.03, 0]))), 0.26])
    # mangual
    H = R[3] + R[2] * 0.05
    P0 = H + V([0.02, -0.06, 0.08])
    BC = P0 + V([-0.06, -0.92, 0.16])
    pb = 'haR'
    n = 4
    q = m.p('haR', 'hierro', 0.0095, 2600)
    q.add(torus(H + R[0] * 0.02, 0.085, 0.020, (1.2, 0, 0.3)), 'b', HIE, 0.004, 0.5, 0.8)
    chain(
        m,
        'laR',
        [
            J['haR'] + V([np.cos(t * 3) * 0.19, 0.12 + 0.05 * t, np.sin(t * 3) * 0.19])
            for t in np.linspace(0, 4.2, 18)
        ],
        26,
        0.036,
        0.0125,
    )
    for i in range(n):
        b = f'mang{i}'
        J[b] = P0 + (BC - P0) * (i / n) * 0.80
        par[b] = pb
        pb = b
        chain(m, b, [J[b], P0 + (BC - P0) * ((i + 1) / n) * 0.80], 3, 0.040, 0.0135)
    J['bola'] = P0 + (BC - P0) * 0.80
    par['bola'] = pb
    w = m.p('bola', 'hierro', 0.0125, 5200)
    w.add(ell(BC, [0.235] * 3), 'b', HIE, 0.004, 0.55, 0.8).add(
        torus(BC + V([0, 0.25, 0]), 0.040, 0.014, (1.57, 0, 0)), 'b', HIE, 0.004, 0.5, 0.8
    )
    G = (1 + 5**0.5) / 2
    for i in range(22):
        z = 1 - 2 * (i + 0.5) / 22
        a = 2 * np.pi * i / G
        dd = V([np.sqrt(1 - z * z) * np.cos(a), z, np.sqrt(1 - z * z) * np.sin(a)])
        w.add(
            cone(BC + dd * 0.20, BC + dd * 0.375, 0.050, 0.002),
            'b',
            V(HIE) * 1.6,
            0.006,
            0.42,
            0.85,
        )
    debris(m, 18, 1.15, 0.5, 2.9, 1.0)
    return m


# ================================================================ 4 OSKAEL
def oskael():
    J, par = skeleton(
        2.72, 0.70, 0.29, (0.66, 0.70), (0.78, 0.78), lean=0.16, elb=0.15, neck=0.10, stance=0.28
    )
    m = Mod(
        'oskael',
        'Oskael, el Fuelle Ahorcado',
        J,
        par,
        dict(seed=4, col=[0.300, 0.275, 0.215], gor=1.42, tg=1.22),
    )
    y = J['torso'][1]
    # caja toracica abierta: costillas de piedra que se abren como un fuelle
    for x in (-1, 1):
        s = 'R' if x < 0 else 'L'
        for i in range(6):
            yy = y + 0.52 - i * 0.105
            w = 0.42 - 0.022 * abs(i - 1.5) - 0.016 * i
            op = 0.09 + 0.030 * i
            b = f'cos{s}{i}'
            J[b] = V([x * 0.05, yy + 0.05, -0.15])
            par[b] = 'torso'
            q = m.p(b, res=0.012, tris=1100)
            C_ = [
                [x * 0.06, yy + 0.05, -0.17],
                [x * w * 0.78, yy + 0.05, -0.13],
                [x * w, yy - 0.01, 0.04],
                [x * w * 0.80, yy - 0.05, 0.26],
                [x * (op + 0.05), yy - 0.085, 0.37 - 0.014 * i],
            ]
            for j in range(4):
                a, c = V(C_[j]), V(C_[j + 1])
                q.add(
                    rock(
                        (a + c) / 2,
                        [0.038, np.linalg.norm(c - a) * 0.57, 0.052],
                        basis(c - a, 0.4),
                        m.sd(),
                        n=9,
                        lo=0.8,
                    ),
                    'b',
                    tint(m.st['col'], m.g),
                    0.008,
                    0.86,
                )
        m.R('torso', [x * 0.22, y + 0.66, 0.06], [0.16, 0.060, 0.085], [1, x * -0.18, 0.05], 1.57)
        S = J['sh' + s]
        m.R('sh' + s, S + V([x * 0.06, 0.07, 0]), [0.18, 0.14, 0.17], [x * 0.3, 1, 0])
        m.R('sh' + s, S + V([x * 0.13, -0.05, 0.04]), [0.11, 0.11, 0.12])
        for i in range(3):
            horn(
                m,
                'sh' + s,
                S + V([x * (0.05 + 0.08 * i), 0.16, 0.05 - 0.07 * i]),
                [x * 0.5, 0.85, 0],
                0.22 + 0.09 * (i == 1),
                0.042,
                [x * -0.2, 1, 0],
            )
    for i in range(8):
        m.R(
            'torso',
            [0, y + 0.62 - i * 0.112, -0.17 + 0.012 * abs(i - 3)],
            [0.068, 0.046, 0.066],
            n=9,
        )
    m.R('torso', [0, y + 0.62, 0.16], [0.055, 0.05, 0.05])
    m.L('torso', cone([0, y + 0.62, -0.10], J['hips'], 0.050, 0.075))
    m.L('torso', cone([0, y + 0.66, 0], J['head'], 0.06, 0.055))
    m.L('torso', ell([0, y + 0.24, -0.02], [0.15, 0.22, 0.10]))
    # pulmon de hierro: vasija abollada dentro de las costillas
    J['fuelle'] = V([0, y + 0.16, 0.06])
    par['fuelle'] = 'torso'
    C = J['fuelle']
    q = m.p('fuelle', 'hierro', 0.0105, 3000)
    q.add(ell(C, [0.165, 0.175, 0.145]), 'b', OXI, 0.004, 0.6, 0.6).add(
        torus(C, 0.165, 0.014, (0, 0, 0), (1, 1, 0.88)), 'b', HIE, 0.004, 0.5, 0.8
    ).add(torus(C, 0.170, 0.011, (1.57, 0, 0), (1, 1, 1)), 'b', HIE, 0.004, 0.5, 0.8).cut(
        ell(C + V([0.03, 0.13, 0.10]), [0.095, 0.085, 0.10]), 0.006, (0.02, 0.01, 0.03)
    )
    m.p('fuelle', 'luz', 0.014, 500).add(
        ell(C + V([0.02, 0.06, 0.04]), [0.095, 0.095, 0.085]), 'b', LUZ, 0.004, 0.4, 0, 1.0
    )
    vortex(m, 'fuelle', C + V([0.03, 0.12, 0.13]), 0.105)
    pelvis(m, 0.27, 0.13, 0.12)
    for s in 'RL':
        m.limb('ua' + s, J['ua' + s] + V([0, -0.07, 0]), J['la' + s], 0.120, 3, 0.12, 0.86, tw=0.4)
        m.limb('la' + s, J['la' + s], J['ha' + s], 0.130, 3, 0.07, 0.95, tw=0.2, ln=0.46)
        m.L('ua' + s, ell(J['sh' + s], [0.085] * 3))
        hand(m, s, 1.72, fist=0.42)
    legs(m, 0.140, 0.132, (3, 3), 1.0, 1.05)
    skullface(m, J['head'] + V([0, 0.16, 0.24]), 1.72, V(m.st['col']) * 1.08, open_=1.0)

    # cepo de madera roto
    def plank(b, A, B, w, t, tw=0.0, tr=1500):
        A, B = V(A), V(B)
        d = B - A
        M = basis(d, tw)
        L_ = np.linalg.norm(d)
        q = m.p(b, 'madera', 0.0125, tr)
        sd = m.sd()

        def f(p):
            z = (p - (A + B) / 2) @ M
            e = (
                0.05 * np.sin(z[:, 0] * 70 + sd)
                + 0.045 * np.sin(z[:, 0] * 31 + sd * 2)
                + 0.03 * np.sin(z[:, 2] * 55 + sd)
            )
            u = np.abs(z[:, 1]) + e * np.clip(np.abs(z[:, 1]) / L_ * 2 - 0.5, 0, 1) * 1.6
            gr = 0.0035 * np.sin(z[:, 0] * 150 + 3 * np.sin(z[:, 1] * 5 + sd)) + 0.003 * np.sin(
                z[:, 2] * 170
            )
            return (
                np.maximum(
                    np.maximum(np.abs(z[:, 0]) - w + gr, np.abs(z[:, 2]) - t + gr), u - L_ / 2
                )
                * 0.72
            )

        e = (np.abs(M) @ V([w, L_ / 2 + 0.10, t])) * 1.05
        c = (A + B) / 2
        f.bb = (c - e, c + e)
        q.add(f, 'b', tint(MAD, m.g, 0.12), 0.003, 0.92)

    HD = J['head']
    J['cepo'] = V([0, y + 0.62, -0.25])
    par['cepo'] = 'torso'
    A, B = V([-1.18, 2.62, -0.27]), V([1.14, 3.44, -0.33])
    plank('cepo', A, B, 0.115, 0.075, 1.35, 4200)
    plank('cepo', [-0.22, 2.25, -0.36], [0.10, 3.62, -0.38], 0.085, 0.06, 1.4, 0)
    plank('cepo', [0.62, 2.35, -0.34], [-0.02, 3.05, -0.30], 0.07, 0.05, 1.4, 0)
    d = nz(B - A)
    M = basis(d, 1.35)
    q = m.p('cepo', 'hierro', 0.0105, 3600)
    for t in (0.13, 0.36, 0.66, 0.88):
        c = A + (B - A) * t
        for u, v in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q.add(
                box(
                    c + M[:, 0] * u * 0.123 + M[:, 2] * v * 0.083,
                    [0.012 if u else 0.125, 0.045, 0.012 if v else 0.085],
                    None or mat_e(M),
                    0.004,
                ),
                'b',
                HIE,
                0.003,
                0.5,
                0.75,
            )
        for w in (-1, 1):
            q.add(
                ell(c + M[:, 2] * 0.10 + M[:, 0] * w * 0.07, [0.018] * 3),
                'b',
                V(HIE) * 1.5,
                0.004,
                0.45,
                0.8,
            )
    for i, (t, L_) in enumerate(((0.13, 8), (0.36, 5), (0.66, 6), (0.88, 9))):
        c = A + (B - A) * t + V([0, -0.12, 0.07])
        pb = 'cepo'
        for j in range(0, L_, 3):
            b = f'cad{i}_{j // 3}'
            J[b] = c + V([0, -j * 0.073, 0])
            par[b] = pb
            pb = b
            chain(
                m,
                b,
                [J[b], J[b] + V([0.01 * (-1) ** i, -0.073 * min(3, L_ - j), 0])],
                min(3, L_ - j),
                0.036,
                0.0125,
            )
    chain(
        m,
        'torso',
        [[0.52, 2.98, -0.12], [0.36, 2.72, 0.16], [0.30, 2.44, 0.30], [0.12, 2.30, 0.34]],
        12,
        0.034,
        0.0115,
    )
    chain(
        m,
        'torso',
        [[-0.50, 2.80, -0.14], [-0.42, 2.62, 0.12], [-0.40, 2.30, 0.16]],
        8,
        0.034,
        0.0115,
    )
    for b, c, dd, L_ in (
        ('laR', J['laR'] + V([-0.13, 0.02, 0.04]), [-0.08, 1, 0], 0.52),
        ('laL', J['laL'] + V([0.13, -0.10, 0.05]), [0.06, 1, 0.1], 0.66),
        ('laL', J['laL'] + V([0.10, -0.18, 0.12]), [0.75, 0.65, 0.1], 0.46),
        ('thR', J['thR'] + V([-0.10, -0.12, 0.12]), [-0.45, 1, 0], 0.40),
        ('thL', J['thL'] + V([0.06, -0.45, 0.14]), [-0.75, 0.75, 0.1], 0.44),
        ('knR', J['knR'] + V([-0.13, -0.25, 0.06]), [-0.15, 1, 0], 0.46),
        ('knL', J['knL'] + V([0.13, -0.22, 0.06]), [0.22, 1, 0], 0.52),
    ):
        dd = nz(dd)
        plank(b, V(c) - dd * L_ / 2, V(c) + dd * L_ / 2, 0.042, 0.020, 0.4, 520)
    debris(m, 18, 1.1, 0.5, 3.3, 0.95)
    m.fire = [['fuelle', list(map(float, C + V([0.05, 0.20, 0.12]))), 0.30]]
    return m


def mat_e(M):
    """matriz -> euler compatible con rotm (Rx Ry Rz)"""
    M = np.asarray(M, float)
    M = M if np.linalg.det(M) > 0 else M * V([1, 1, -1])
    sy = np.clip(M[0, 2], -1, 1)
    return (
        float(np.arctan2(-M[1, 2], M[2, 2])),
        float(np.arcsin(sy)),
        float(np.arctan2(-M[0, 1], M[0, 0])),
    )


# ================================================================ 5 BAEL-NUL
def bael():
    J, par = skeleton(
        2.62, 0.70, 0.32, (0.64, 0.66), (0.76, 0.74), lean=0.0, elb=0.13, neck=0.34, stance=0.22
    )
    m = Mod(
        'bael',
        'Bael-Nul, la Santa de Cal',
        J,
        par,
        dict(seed=5, col=[0.455, 0.420, 0.345], ro=0.92, tg=1.14, gor=1.32),
    )
    y = J['torso'][1]
    for x in (-1, 1):
        s = 'R' if x < 0 else 'L'
        m.R('torso', [x * 0.23, y + 0.40, 0.13], [0.215, 0.20, 0.155], [x * 0.12, 1, 0])
        m.R('torso', [x * 0.29, y + 0.66, 0.0], [0.20, 0.10, 0.19], [x * 0.4, 1, 0])
        m.R('torso', [x * 0.33, y + 0.24, 0.0], [0.12, 0.20, 0.17], [x * -0.1, 1, 0])
        m.R('torso', [x * 0.19, y + 0.42, -0.16], [0.21, 0.30, 0.11], [0, 1, 0])
        m.R('torso', [x * 0.17, y + 0.12, 0.12], [0.14, 0.095, 0.11], [x * 0.3, 1, 0])
        m.R('torso', [x * 0.10, y - 0.04, 0.09], [0.085, 0.07, 0.085])
        m.R('torso', [x * 0.10, y + 0.66, 0.10], [0.085, 0.07, 0.08])
        S = J['sh' + s]
        m.R('sh' + s, S + V([x * 0.09, 0.09, 0]), [0.235, 0.165, 0.215], [x * 0.22, 1, 0], lo=0.82)
        m.R('sh' + s, S + V([x * 0.18, -0.08, 0.03]), [0.14, 0.13, 0.16])
    for i in range(3):
        horn(
            m,
            'shL',
            J['shL'] + V([0.10 + 0.10 * i, 0.16 - 0.03 * i, 0.06 - 0.07 * i]),
            [0.6, 0.8, 0],
            0.28 + 0.10 * (i == 1),
            0.050,
            [-0.25, 1, 0],
        )
    m.L('torso', ell([0, y + 0.38, 0.0], [0.25, 0.31, 0.13]))
    m.L('torso', cone([0, y + 0.1, 0], J['hips'], 0.10, 0.10))
    m.L('torso', ell([0, y + 0.72, 0], [0.16, 0.08, 0.11]))
    vortex(m, 'torso', [0, y + 0.24, 0.21], 0.10)
    pelvis(m, 0.36, 0.15, 0.14)
    for s in 'RL':
        m.limb('ua' + s, J['ua' + s] + V([0, -0.09, 0]), J['la' + s], 0.150, 3, 0.11, 0.88, tw=0.4)
        m.limb('la' + s, J['la' + s], J['ha' + s], 0.170, 4, 0.07, 0.95, tw=0.2, ln=0.46, fat=0.56)
        m.L('ua' + s, ell(J['sh' + s], [0.10] * 3))
        H = J['la' + s]
        d = J['ha' + s] - H
        B_ = basis(d)
        chain(
            m,
            'la' + s,
            [
                H
                + d * (0.40 + 0.05 * t)
                + (B_[:, 0] * np.cos(t * 4.2) + B_[:, 2] * np.sin(t * 4.2)) * 0.185
                for t in np.linspace(0, 3, 15)
            ],
            24,
            0.034,
            0.0120,
        )
    legs(m, 0.180, 0.168, (4, 4), 1.12, 1.16)
    R = hand(m, 'R', 1.80, fist=0.92, b=1.08)
    hand(m, 'L', 1.86, fist=0.40, b=1.08)
    # caldero en lugar de cabeza
    C = J['head'] + V([0, 0.22, 0])
    q = m.p('head', 'hierro', 0.0125, 9000)
    pr = [
        (0, -0.235),
        (0.13, -0.225),
        (0.235, -0.165),
        (0.300, -0.06),
        (0.312, 0.04),
        (0.285, 0.125),
        (0.262, 0.165),
        (0.315, 0.195),
        (0.318, 0.225),
        (0.275, 0.228),
        (0.225, 0.165),
        (0.245, 0.10),
        (0.265, 0.02),
        (0.245, -0.07),
        (0.18, -0.15),
        (0, -0.185),
    ]
    A_ = V(pr)

    def pot(p):
        z = p - C
        r = np.hypot(z[:, 0], z[:, 2])
        X = np.stack([r, z[:, 1]], 1)
        d = np.full(len(p), 1e9)
        sg = np.ones(len(p))
        n = len(A_)
        for i in range(n):
            a, b = A_[i], A_[i - 1]
            e = b - a
            w = X - a
            t = np.clip((w @ e) / (e @ e), 0, 1)[:, None]
            c = w - e * t
            d = np.minimum(d, (c * c).sum(1))
            c1 = X[:, 1] >= a[1]
            c2 = X[:, 1] < b[1]
            c3 = e[0] * w[:, 1] > e[1] * w[:, 0]
            fl = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
            sg[fl] *= -1
        d = np.sqrt(d) * sg
        an = np.arctan2(z[:, 0], z[:, 2])
        cr = np.abs(
            an - 0.42 - 0.10 * np.sin(z[:, 1] * 22) - 0.05 * np.sin(z[:, 1] * 51)
        ) * np.maximum(r, 0.05) - (0.004 + 0.030 * np.clip((z[:, 1] + 0.10) / 0.33, 0, 1))
        cr = np.where(z[:, 1] < -0.12, 1.0, cr)
        return np.maximum(d, -cr).astype(np.float32) * 0.9

    pot.bb = (C - V([0.34, 0.26, 0.34]), C + V([0.34, 0.25, 0.34]))
    q.add(pot, 'b', V([0.115, 0.070, 0.045]), 0.004, 0.62, 0.55).add(
        torus(C + V([0, 0.03, 0]), 0.312, 0.013), 'b', HIE, 0.006, 0.55, 0.7
    )
    for i in range(3):
        a = i * 2.094 + 0.5
        q.add(
            curve(
                [
                    C + V([np.sin(a) * 0.18, -0.17, np.cos(a) * 0.18]),
                    C + V([np.sin(a) * 0.225, -0.25, np.cos(a) * 0.225]),
                    C + V([np.sin(a) * 0.25, -0.315, np.cos(a) * 0.25]),
                ],
                [0.040, 0.026, 0.032],
            ),
            'b',
            HIE,
            0.015,
            0.55,
            0.7,
        )
    for x in (-1, 1):
        q.add(
            torus(C + V([x * 0.345, 0.125, 0]), 0.030, 0.013, (1.57, 0, 0)),
            'b',
            HIE,
            0.006,
            0.5,
            0.75,
        ).add(
            torus(C + V([x * 0.385, 0.06, 0]), 0.058, 0.012, (1.57, 0, 0)),
            'b',
            OXI,
            0.003,
            0.5,
            0.7,
        )
    m.p('head', 'luz', 0.018, 900).add(
        ell(C + V([0, 0.13, 0]), [0.228, 0.045, 0.228]), 'b', LUZ, 0.004, 0.4, 0, 1.0
    ).add(
        cone(C + V([0.12, -0.02, 0.215]), C + V([0.115, 0.16, 0.215]), 0.012, 0.022),
        'b',
        LUZ,
        0.004,
        0.4,
        0,
        1.0,
    )
    m.L('torso', cone([0, y + 0.76, 0], C - V([0, 0.24, 0]), 0.05, 0.030))
    m.fire = [['head', list(map(float, C + V([0, 0.12, 0]))), 0.62]]
    J['jaw'] = J['head']
    # cuervos
    for i, (x, ry) in enumerate(((-0.76, 0.9), (0.52, -1.0))):
        b = f'cuervo{i}'
        base = V([x, J['shR'][1] + (0.255 if i == 0 else 0.265), 0.03])
        J[b] = base
        par[b] = 'shR' if i == 0 else 'torso'
        M = rotm((0, ry, 0))
        a = lambda q: base + M @ V(q)
        w = m.p(b, 'pluma', 0.0070, 2400)
        N = V([0.012, 0.012, 0.017])
        w.add(
            ell(a([0, 0.105, 0]), [0.046, 0.052, 0.088], tuple(mat_e(M @ rotm((-0.45, 0, 0))))),
            'b',
            N,
            0.02,
            0.42,
        ).add(ell(a([0, 0.178, 0.066]), [0.033, 0.034, 0.040]), 'b', N, 0.025, 0.42).add(
            cone(a([0, 0.176, 0.095]), a([0, 0.160, 0.158]), 0.015, 0.003),
            'b',
            V([0.03, 0.028, 0.03]),
            0.006,
            0.3,
        )
        for z in (-1, 1):
            w.add(
                ell(
                    a([z * 0.040, 0.105, -0.030]),
                    [0.013, 0.040, 0.098],
                    tuple(mat_e(M @ rotm((-0.55, 0, 0)))),
                ),
                'b',
                N * 1.4,
                0.008,
                0.4,
            ).add(
                cone(a([z * 0.018, 0.062, 0.012]), a([z * 0.022, 0.0, 0.022]), 0.007, 0.006),
                'b',
                V([0.05, 0.04, 0.035]),
                0.004,
                0.6,
            ).add(ell(a([z * 0.026, 0.188, 0.080]), [0.006] * 3), 'b', LUZ, 0.001, 0.2, 0, 0.8)
        w.add(
            curve(
                [a([0, 0.075, -0.07]), a([0, 0.030, -0.135]), a([0, -0.005, -0.185])],
                [0.028, 0.022, 0.013],
                (1.3, 0.5, 1),
            ),
            'b',
            N,
            0.015,
            0.42,
        )
    # faldon de tela y cadena de la cadera
    hy = J['hips'][1]
    J['tela'] = V([0, hy + 0.02, 0.14])
    par['tela'] = 'hips'
    t = m.p('tela', 'tela', 0.0125, 3400)

    def rag(p):
        z = p - V([0, hy + 0.04, 0.175])
        u = -z[:, 1]
        w = 0.215 - 0.050 * np.clip(u, 0, 1) + 0.018 * np.sin(u * 19)
        dz = z[:, 2] - 0.030 * np.sin(z[:, 0] * 26 + u * 2.2) * np.clip(u * 2, 0.25, 1) - 0.03 * u
        hem = (
            0.80
            + 0.10 * np.sin(z[:, 0] * 31)
            + 0.07 * np.sin(z[:, 0] * 67 + 1)
            - 0.9 * np.abs(z[:, 0] - 0.02)
        )
        d = np.maximum(
            np.maximum(np.abs(z[:, 0]) - w, np.abs(dz) - 0.011), np.maximum(-u - 0.03, u - hem)
        )
        h = np.hypot(z[:, 0] - 0.06, (u - 0.52) * 0.5) - 0.030
        return np.maximum(d, -h) * 0.62

    rag.bb = (V([-0.25, hy - 0.95, 0.08]), V([0.25, hy + 0.09, 0.30]))
    t.add(rag, 'b', V([0.125, 0.105, 0.080]), 0.004, 0.97)
    chain(
        m,
        'hips',
        [
            [-0.44, hy + 0.10, 0.10],
            [-0.22, hy + 0.0, 0.23],
            [0.06, hy - 0.03, 0.26],
            [0.32, hy + 0.04, 0.19],
            [0.44, hy + 0.14, 0.02],
        ],
        17,
        0.040,
        0.0135,
    )
    chain(
        m,
        'torso',
        [
            [-0.16, y + 0.0, 0.28],
            [0.02, y + 0.20, 0.30],
            [0.20, y + 0.46, 0.30],
            [0.36, y + 0.70, 0.16],
        ],
        14,
        0.036,
        0.0125,
    )
    chain(
        m,
        'torso',
        [[-0.36, y + 0.50, -0.10], [-0.40, y + 0.20, -0.12], [-0.39, y - 0.16, -0.10]],
        9,
        0.036,
        0.0125,
    )
    chain(
        m,
        'torso',
        [[0.36, y + 0.50, -0.10], [0.40, y + 0.20, -0.12], [0.39, y - 0.10, -0.10]],
        8,
        0.036,
        0.0125,
    )
    # incensario: cuelga de tres cadenas
    H = R[3] + R[2] * 0.05 + V([0, -0.05, 0.05])
    J['inc'] = H
    par['inc'] = 'haR'
    O = H + V([-0.03, -0.95, 0.10])
    q = m.p('inc', 'hierro', 0.0105, 6500)
    q.add(
        shell(O, [0.205, 0.185, 0.205], 0.030, (3.14159, 0, 0), -0.02), 'b', HIE, 0.004, 0.5, 0.8
    ).add(torus(O + V([0, 0.005, 0]), 0.205, 0.020), 'b', V(HIE) * 1.5, 0.004, 0.45, 0.85).add(
        cone(O + V([0, -0.18, 0]), O + V([0, -0.235, 0]), 0.050, 0.045), 'b', HIE, 0.01, 0.5, 0.8
    ).add(
        cone(O + V([0, -0.245, 0]), O + V([0, -0.262, 0]), 0.105, 0.115), 'b', HIE, 0.006, 0.5, 0.8
    )
    for i in range(8):
        a = i * 0.7854
        q.add(
            cone(
                O + V([np.sin(a) * 0.205, 0.005, np.cos(a) * 0.205]),
                O + V([np.sin(a) * 0.285, 0.018, np.cos(a) * 0.285]),
                0.020,
                0.002,
            ),
            'b',
            V(HIE) * 1.5,
            0.004,
            0.45,
            0.85,
        ).cut(
            ell(
                O + V([np.sin(a + 0.39) * 0.178, -0.075, np.cos(a + 0.39) * 0.178]),
                [0.030, 0.036, 0.030],
            ),
            0.004,
        )
    for i in range(3):
        a = i * 2.094 + 0.4
        chain(
            m,
            'inc',
            [
                H,
                O + V([np.sin(a) * 0.10, 0.45, np.cos(a) * 0.10]),
                O + V([np.sin(a) * 0.20, 0.02, np.cos(a) * 0.20]),
            ],
            12,
            0.028,
            0.0105,
        )
    m.p('inc', 'luz', 0.014, 700).add(
        ell(O + V([0, -0.035, 0]), [0.150, 0.080, 0.150]), 'b', LUZ, 0.004, 0.4, 0, 1.0
    )
    m.fire.append(['inc', list(map(float, O + V([0, -0.02, 0]))), 0.42])
    debris(m, 16, 1.1, 0.5, 3.0, 1.0)
    return m


MODS = dict(morghat=morghat, silvara=silvara, vharos=vharos, oskael=oskael, bael=bael)


def moss(y0, col):
    def f(p, n, C, X):
        a = (
            np.clip(n[:, 1] * 1.35 - 0.35, 0, 1)
            * np.clip(fbm(p * 5, 3, 4) * 2.2 + 0.62, 0, 1)
            * np.clip((p[:, 1] - y0) / 0.5, 0, 1)
        )[:, None]
        X = X.copy()
        X[:, 0] = X[:, 0] * (1 - a[:, 0]) + 0.97 * a[:, 0]
        return C * (1 - a) + V(col) * (1 + 0.8 * fbm(p * 40, 2, 6)[:, None]) * a, X

    return f


def mud(y1, col):
    def f(p, n, C, X):
        a = (np.clip((y1 - p[:, 1]) / 0.7 + fbm(p * 6, 3, 8) * 0.7, 0, 1))[:, None] * 0.88
        X = X.copy()
        X[:, 0] = X[:, 0] * (1 - a[:, 0]) + 0.38 * a[:, 0]
        return C * (1 - a) + V(col) * a, X

    return f


def rust(p, n, C, X):
    a = np.clip(fbm(p * 14, 3, 2) * 2.0 + 0.15, 0, 1)[:, None] * 0.75
    X = X.copy()
    X[:, 1] *= 1 - 0.7 * a[:, 0]
    X[:, 0] = np.minimum(1, X[:, 0] + 0.25 * a[:, 0])
    return C * (1 - a) + V(OXI) * (1 + fbm(p * 50, 2, 5)[:, None]) * a, X


def work(a):
    id, key = a
    m = M_[id]
    if key[0] == '#':
        _, fn, k, o = m.ext[int(key[1:])]
        b = _
        q = fn()
        v, n, f, W, C, X = q.mesh(['b'])
        v = v * k + o
        lit = X[:, 2] > 0.5
        mat = 'mascara'
    else:
        q = m.P[key]
        b = q.bone
        mat = q.mat
        c = m.st['col']
        if mat == 'roca':
            q.displace(
                lambda p: np.round(fbm(p * 5, 2, 3) * 3) / 3 * 0.006 + fbm(p * 19, 2, 8) * 0.0022
            ).paint(mottled(3 + len(id), 0.34, 11)).paint(edgew(q, V(c) * 1.75 + 0.03))
            [
                q.paint(fp)
                for fp in ([moss(*m.moss)] if hasattr(m, 'moss') else [])
                + ([mud(*m.mud)] if hasattr(m, 'mud') else [])
            ]
        elif mat == 'hierro':
            q.paint(rust)
        elif mat in ('madera', 'hueso', 'tela'):
            q.paint(mottled(5, 0.45, 16))
        q.tris = max(q.tris, 120)
        v, n, f, W, C, X = q.mesh(['b'])
    return (
        id,
        key if key[0] != '#' else b + '|mascara',
        b,
        mat,
        (v - m.J[b]).astype(np.float32),
        n.astype(np.float32),
        f,
        np.clip(C, 0, 1).astype(np.float32),
        np.clip(X, 0, 1).astype(np.float32),
    )


def edgew(s, col):
    return worn(s, np.clip(col, 0, 0.75), 0.62, 0.012)


if __name__ == '__main__':
    import multiprocessing as mp, time

    ids = sys.argv[1:] or list(MODS)
    M_ = {i: MODS[i]() for i in ids}
    t0 = time.time()
    jobs = [
        (i, k)
        for i in ids
        for k in list(M_[i].P) + ['#%d' % n for n in range(len(getattr(M_[i], 'ext', [])))]
    ]
    with mp.get_context('fork').Pool(2) as pool:
        res = pool.map(work, jobs, 4)
    OD = os.path.join(ROOTD, 'gallery/data')
    os.makedirs(OD, exist_ok=True)
    import pickle

    for i in ids:
        m = M_[i]
        parts = []
        tot = 0
        b64 = lambda a: base64.b64encode(a.tobytes()).decode()
        raw = []
        for _, key, b, mat, v, n, f, C, X in [r for r in res if r[0] == i]:
            lo, hi = v.min(0), v.max(0)
            tot += len(f)
            raw.append((key, b, mat, v, n, f, C, X))
            d = dict(
                b=b,
                m=mat,
                lo=[round(float(q), 5) for q in lo],
                hi=[round(float(q), 5) for q in hi],
                pos=b64(((v - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype('<u2')),
                nor=b64(np.round(np.clip(n, -1, 1) * 127).astype('i1')),
                idx=b64(f.astype('<u2')),
            )
            if mat != 'luz':
                d.update(
                    col=b64(np.round(np.sqrt(C) * 255).astype('u1')),
                    rme=b64(np.round(X * 255).astype('u1')),
                )
            parts.append(d)
        bones = {b: dict(p=[round(float(q), 4) for q in m.J[b]], r=m.par.get(b)) for b in m.J}
        open(f'{OD}/{i}.js', 'w').write(
            'export default '
            + json.dumps(
                dict(id=i, nombre=m.n, bones=bones, vr=m.vr, fuego=m.fire, parts=parts),
                separators=(',', ':'),
            )
            + ';\n'
        )
        pickle.dump(
            dict(id=i, nombre=m.n, J=m.J, par=m.par, raw=raw), open(f'/tmp/an5_{i}.pkl', 'wb')
        )
        print(
            i,
            len(parts),
            'piezas',
            tot,
            'tris',
            os.path.getsize(f'{OD}/{i}.js') // 1024,
            'KB',
            round(time.time() - t0),
            's',
        )
