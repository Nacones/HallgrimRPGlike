# BVH (CMU, conversion MotionBuilder de B. Hahne: el fotograma 0 es la pose en T mirando a +Z) -> canales de pose de src/characters/rig.js
import numpy as np
from scipy.spatial.transform import Rotation as R
from scipy.ndimage import gaussian_filter1d as gf

REST = dict(
    hips=[0, 1.0, 0],
    spine=[0, 1.12, 0],
    chest=[0, 1.32, 0],
    uaR=[-0.22, 1.52, 0],
    uaL=[0.22, 1.52, 0],
    ulR=[-0.11, 0.95, 0],
    ft=[0, 0.09, 0],
)
REST = {k: np.array(v, float) for k, v in REST.items()}
ARM = np.hypot(0.2, 0.2) + np.hypot(0.18, 0.18)
LEG = 0.4302 + 0.4305
CH = dict(
    hip=3,
    hipR=3,
    spR=3,
    chR=3,
    hdR=3,
    hR=3,
    dR=3,
    eR=3,
    hL=3,
    dL=3,
    eL=3,
    sN=3,
    fR=3,
    aR=2,
    kR=3,
    fL=3,
    aL=2,
    kL=3,
)
OFF = {}
_n = 0
for k, v in CH.items():
    OFF[k] = _n
    _n += v
N = _n


def load(path):
    tk = open(path).read().split()
    i = 0
    names = []
    par = []
    off = []
    chs = []
    st = []
    p = -1
    while tk[i] != 'MOTION':
        w = tk[i]
        if w in ('ROOT', 'JOINT'):
            names.append(tk[i + 1])
            par.append(p)
            p = len(names) - 1
            i += 2
        elif w == 'End':
            i += 2
            names.append('End%d' % len(names))
            par.append(p)
            p = len(names) - 1
            chs.append([])
        elif w == '{':
            st.append(p)
            i += 1
        elif w == '}':
            st.pop()
            p = par[p]
            i += 1
        elif w == 'OFFSET':
            off.append([float(x) for x in tk[i + 1 : i + 4]])
            i += 4
        elif w == 'CHANNELS':
            n = int(tk[i + 1])
            chs.append(tk[i + 2 : i + 2 + n])
            i += 2 + n
        else:
            i += 1
    nf = int(tk[i + 2])
    D = np.array(tk[i + 6 :], float).reshape(nf, -1)
    n = len(names)
    off = np.array(off)
    G = [None] * n
    P = np.zeros((nf, n, 3))
    c = 0
    for j in range(n):
        q = chs[j]
        rot = R.identity(nf)
        t = np.repeat(off[j][None], nf, 0)
        if q:
            d = D[:, c : c + len(q)]
            c += len(q)
            if len(q) == 6:
                t = d[:, :3].copy()
                d = d[:, 3:]
            rot = R.from_euler('ZYX', d, degrees=True)
        if par[j] < 0:
            G[j] = rot
            P[:, j] = t
        else:
            G[j] = G[par[j]] * rot
            P[:, j] = P[:, par[j]] + G[par[j]].apply(t)
    ix = {a: k for k, a in enumerate(names)}
    rel = {a: G[k][1:] * G[k][0].inv() for a, k in ix.items() if not a.startswith('End')}
    pos = {a: P[1:, k] for a, k in ix.items()}
    T = {a: P[0, k] for a, k in ix.items()}
    return dict(P=pos, Q=rel, T=T, n=nf - 1)


def heading(b):
    a = b['P']['LeftUpLeg'] - b['P']['RightUpLeg']
    s = b['P']['LeftArm'] - b['P']['RightArm']
    a = a / np.linalg.norm(a, axis=1)[:, None] + 0.6 * s / np.linalg.norm(s, axis=1)[:, None]
    return np.unwrap(np.arctan2(-a[:, 2], a[:, 0]))


def scales(b):
    d = lambda x, y: np.linalg.norm(b['T'][x] - b['T'][y])
    return LEG / (d('LeftUpLeg', 'LeftLeg') + d('LeftLeg', 'LeftFoot')), ARM / (
        d('LeftArm', 'LeftForeArm') + d('LeftForeArm', 'LeftHand')
    )


def smooth(x, s):
    return gf(x, s, axis=0, mode='nearest') if s else x


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def euler(r):  # euler XYZ de three = Rx*Ry*Rz (intrinseco)
    return np.unwrap(r.as_euler('XYZ'), axis=0)


def rotsm(r, s):
    q = r.as_quat().copy()
    for i in range(1, len(q)):
        if q[i] @ q[i - 1] < 0:
            q[i] *= -1
    return R.from_quat(smooth(q, s))


def channels(b, a, z, head, root, sm=2.0, floor=None):
    """a..z fotogramas (120 Hz). head: rumbo a quitar (escalar o vector). root: xz del origen por fotograma (unidades BVH) o None = punto medio de las caderas."""
    ks, ka = scales(b)
    s = slice(a, z)
    n = z - a
    U = R.from_euler('y', -np.broadcast_to(head, (n,))[:, None])
    P = {k: v[s].copy() for k, v in b['P'].items()}
    Q = {k: rotsm(v[s], sm) for k, v in b['Q'].items()}
    for k in P:
        P[k] = smooth(P[k], sm)
    hj = (P['LeftUpLeg'] + P['RightUpLeg']) / 2
    if floor is None:
        floor = np.percentile(np.minimum(P['LeftFoot'][:, 1], P['RightFoot'][:, 1]), 4)
    o = np.zeros((n, 3))
    o[:, 1] = floor
    o[:, [0, 2]] = hj[:, [0, 2]] if root is None else root
    X = lambda k: U.apply(P[k] - o) * ks
    W = lambda k: U * Q[k]
    V = np.zeros((n, N))
    put = lambda k, v: V.__setitem__((slice(None), slice(OFF[k], OFF[k] + CH[k])), v)
    H = W('Hips')
    C = W('Spine1')
    hjm = (X('LeftUpLeg') + X('RightUpLeg')) / 2
    hips = hjm + [0, 0.09, 0] + H.apply([0, 0.05, 0])
    put('hip', hips - REST['hips'])
    put('hipR', euler(H))
    half = R.from_rotvec((H.inv() * C).as_rotvec() / 2)
    e = euler(half)
    put('spR', e)
    put('chR', e)
    put('hdR', euler(C.inv() * W('Head')))
    sp = hips + H.apply(REST['spine'] - REST['hips'])
    Sm = H * half
    ch = sp + Sm.apply(REST['chest'] - REST['spine'])
    for S, L, g in (('R', 'Right', -1), ('L', 'Left', 1)):
        A, F, D = L + 'Arm', L + 'ForeArm', L + 'Hand'
        sh = C.inv().apply(U.apply(P[A] - P['Neck']) * ka) - (b['T'][A] - b['T']['Neck']) * ka
        ua = ch + C.apply(REST['ua' + S] - REST['chest'] + np.clip(sh, -0.07, 0.07))
        w = U.apply(P[D] - P[A]) * ka
        el = U.apply(P[F] - P[A]) * ka
        put('h' + S, ua + w)
        u = unit(w)
        p = el - u * (el * u).sum(1)[:, None]
        bk = W(F).apply([0, 0, -1])
        k = np.clip(np.linalg.norm(p, axis=1) / 0.06, 0, 1)[:, None]
        put('e' + S, unit(unit(p) * k + unit(bk - u * (bk * u).sum(1)[:, None]) * (1 - k) + 1e-6))
        put('d' + S, unit(W(D).apply([g * 0.36, 0, 0.93])))
        ank = X(L + 'Foot')
        ff = W(L + 'Foot').apply([0, 0, 1])
        pit = np.arcsin(np.clip(-ff[:, 1], -1, 1))
        lt = W(L + 'Foot').apply([1, 0, 0])
        yaw = np.unwrap(np.arctan2(-lt[:, 2], lt[:, 0]))
        pl = ank[:, 1] < 0.03
        if pl.sum() > 10:
            pit = pit - np.clip(np.median(pit[pl]), -0.35, 0.35)
        put('f' + S, np.c_[ank[:, 0], np.maximum(ank[:, 1], 0), ank[:, 2]])
        put('a' + S, np.c_[pit, yaw])
        put('k' + S, unit(W(L + 'UpLeg').apply([0, 0, 1])))
    put('sN', W('LeftForeArm').apply([0, 1, 0]))
    return V
