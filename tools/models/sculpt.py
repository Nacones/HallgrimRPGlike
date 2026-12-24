"""Mini escultor SDF -> malla con skin, color de vertice y AO.  Uso: ver test/sculpt_example.py
Coordenadas: metros, Y arriba, el personaje mira a +Z, su derecha es -X. Pose de reposo: la de rig.js (restJoints).
Un Part = un material/superficie continua (cuerpo, pieles, metal...). Primitivas con suavizado 'k'.
"""

import numpy as np, base64, json, os, inspect

DETAIL = float(os.environ.get('DETAIL', '1'))  # >1: malla mas fina (heroes)
from skimage.measure import marching_cubes
import fast_simplification


def V(a):
    return np.asarray(a, np.float32)


def noise3(p, seed=0):
    i = np.floor(p).astype(np.int64)
    f = p - i
    u = f * f * (3 - 2 * f)
    out = 0

    def h(x, y, z):
        n = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 974711) & 0xFFFFFFFF
        n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
        return ((n ^ (n >> 16)) & 0xFFFF) / 32767.5 - 1

    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (
                    (u[:, 0] if a else 1 - u[:, 0])
                    * (u[:, 1] if b else 1 - u[:, 1])
                    * (u[:, 2] if c else 1 - u[:, 2])
                )
                out = out + w * h(i[:, 0] + a, i[:, 1] + b, i[:, 2] + c)
    return out.astype(np.float32)


def fbm(p, oct=3, seed=0):
    s = 0
    a = 0.5
    for o in range(oct):
        s = s + a * noise3(p * 2**o, seed + o)
        a *= 0.5
    return s


def rotm(e):
    x, y, z = e
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    return (
        V([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
        @ V([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
        @ V([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    )


# --- primitivas: devuelven funcion distancia
def cone(a, b, ra, rb, flat=(1, 1, 1)):
    """capsula conica de a a b; flat escala el radio por eje (>1 mas ancho)"""
    a, b, fl = V(a), V(b), V(flat)

    def f(p):
        pa = (p - a) / fl
        ba = (b - a) / fl
        h = np.clip((pa @ ba) / max(ba @ ba, 1e-9), 0, 1)
        return (np.linalg.norm(pa - h[:, None] * ba, axis=1) - (ra + (rb - ra) * h)) * fl.min()

    f.bb = (np.minimum(a, b) - max(ra, rb) * fl, np.maximum(a, b) + max(ra, rb) * fl)
    return f


def ell(c, r, rot=(0, 0, 0)):
    c, r, R = V(c), V(r), rotm(rot)

    def f(p):
        q = (p - c) @ R
        k0 = np.linalg.norm(q / r, axis=1)
        k1 = np.linalg.norm(q / (r * r), axis=1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)

    m = r.max()
    f.bb = (c - m, c + m)
    return f


def box(c, h, rot=(0, 0, 0), rnd=0.01):
    c, h, R = V(c), V(h), rotm(rot)

    def f(p):
        q = np.abs((p - c) @ R) - (h - rnd)
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - rnd

    m = np.linalg.norm(h)
    f.bb = (c - m, c + m)
    return f


def torus(c, R_, r, rot=(0, 0, 0), sq=(1, 1, 1)):
    c, M, sq = V(c), rotm(rot), V(sq)

    def f(p):
        q = ((p - c) @ M) / sq
        return np.hypot(np.hypot(q[:, 0], q[:, 2]) - R_, q[:, 1]) - r

    m = (R_ + r) * sq.max()
    f.bb = (c - m, c + m)
    return f


def curve(pts, rads, flat=(1, 1, 1)):
    """cadena de conos (mechones, cuernos, trenzas, correas)"""
    fs = [cone(pts[i], pts[i + 1], rads[i], rads[i + 1], flat) for i in range(len(pts) - 1)]

    def f(p):
        return np.min([g(p) for g in fs], axis=0)

    f.bb = (np.min([g.bb[0] for g in fs], 0), np.max([g.bb[1] for g in fs], 0))
    return f


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def anat_weights(v, f, W, bones, J, part=None):
    """pesos por articulacion: hombro y codo se reparten a lo largo del hueso y no por cercania a cada musculo"""
    W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
    ix = {b: i for i, b in enumerate(bones)}
    for s in 'RL':
        if 'ua' + s not in ix:
            continue
        S, E, H = (V(J[k + s]) for k in ('ua', 'la', 'ha'))
        u = (E - S) / np.linalg.norm(E - S)
        w = (H - E) / np.linalg.norm(H - E)
        L1 = np.linalg.norm(E - S)
        R = L1 / 0.33

        def dl(a, b):
            h = np.clip(((v - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
            return np.linalg.norm(v - a - h[:, None] * (b - a), axis=1)

        dist = np.minimum(dl(S, E), dl(E, H))
        arm = [ix[k + s] for k in ('ua', 'la', 'ha') if k + s in ix]
        cur = W[:, arm].sum(1)
        t = (v - S) @ u
        a = sstep(-0.085 * R, 0.105 * R, t) * np.maximum(
            sstep(0.19 * R, 0.12 * R, dist), sstep(0.55, 0.95, cur)
        )  # 0 torso .. 1 brazo
        a = np.where(cur < 0.02, np.minimum(a, sstep(0.13 * R, 0.09 * R, dist)), a)
        n = u + w
        n /= np.linalg.norm(n)
        e = sstep(-0.052 * R, 0.052 * R, (v - E) @ n)  # 0 humero .. 1 antebrazo
        fore = W[:, ix['la' + s]] + W[:, ix['ha' + s]]
        hq = np.where(fore > 1e-3, W[:, ix['ha' + s]] / np.maximum(fore, 1e-6), 0)
        rest = W.copy()
        rest[:, arm] = 0
        rs = rest.sum(1)
        z = rs < 0.05
        rest[z] = 0
        rest[z, ix['chest']] = 1
        rest /= rest.sum(1, keepdims=True)
        if (
            part is not None
        ):  # propiedad: el costado y el pecho no siguen al brazo aunque queden cerca
            da, dt_ = part.split_sdf(v, s)
            own = sstep(-0.022, 0.030, dt_ - da)
            a = a * np.maximum(own, sstep(0.45 * L1, 0.6 * L1, t) * (da < dt_))
        near = (a > 1e-4) | (cur > 1e-3)
        N = rest * (1 - a)[:, None]
        N[:, ix['ua' + s]] += a * (1 - e)
        N[:, ix['la' + s]] += a * e * (1 - hq)
        N[:, ix['ha' + s]] += a * e * hq
        W[near] = N[near]
    return smooth_w(v, f, W, 6 if DETAIL <= 1 else 12)


def smooth_w(v, f, W, n):
    # suavizado sobre la malla: transiciones continuas en hombro, codo, cadera y rodilla
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    e = np.concatenate([e, e[:, ::-1]])
    deg = np.bincount(e[:, 0], minlength=len(v)).astype(np.float32)[:, None]
    for _ in range(n):
        A = np.zeros_like(W)
        for c in range(W.shape[1]):
            if W[:, c].any():
                A[:, c] = np.bincount(e[:, 0], weights=W[e[:, 1], c], minlength=len(v))
        W = 0.5 * W + 0.5 * A / np.maximum(deg, 1)
    return W


class Part:
    """res = tamano de voxel (m). rough/metal/emis se guardan por vertice (canal extra)."""

    def __init__(s, name, res=0.012, tris=4000):
        s.name, s.res, s.tris = name, res, tris
        s.ops = []
        s.disp = None
        s.paints = []

    def add(s, f, bone, col, k=0.02, rough=0.8, metal=0, emis=0):
        s.ops.append(('+', f, bone, col, k, rough, metal, emis))
        return s

    def cut(s, f, k=0.01, col=None):
        s.ops.append(('-', f, None, col, k, 0, 0, 0))
        return s

    def displace(s, fn):
        s.disp = fn
        return s  # fn(p)->metros (+ = hacia fuera)

    def paint(s, fn):
        s.paints.append(fn)
        return s  # fn(p,n,col,rme)->(col,rme) por vertice (N,3)

    ARM = ('ua', 'la', 'ha', 'fw')

    def side(s, bone):
        b = max(bone, key=bone.get) if isinstance(bone, dict) else bone
        return b[-1] if b and b[:2] in s.ARM and b[-1] in 'RL' else None

    def split_sdf(s, p, side):
        a = np.full(len(p), 9.0, np.float32)
        t = a.copy()
        for op, f, *r in s.ops:
            if op != '+':
                continue
            if s.side(r[0]) == side:
                a = smin(a, f(p), r[2])
            else:
                t = smin(t, f(p), r[2])
        return a, t

    def sdf(s, p):
        if getattr(
            s, 'limbs', False
        ):  # cuerpo: cada brazo se esculpe aparte y se une al torso con un pliegue corto (sin membrana en la axila)
            d = np.full(len(p), 9.0, np.float32)
            A = {}
            for op, f, *r in s.ops:
                k = r[2]
                q = s.side(r[0]) if op == '+' else None
                if op == '+' and q:
                    A[q] = smin(A.get(q, np.full(len(p), 9.0, np.float32)), f(p), k)
                elif op == '+':
                    d = smin(d, f(p), k)
                else:
                    d = -smin(-d, f(p), k)
            for q in A:
                k = 0.020 + 0.060 * sstep(1.43, 1.53, p[:, 1])
                d = np.minimum(d, A[q]) - np.maximum(k - np.abs(d - A[q]), 0) ** 2 / (
                    4 * k
                )  # arriba el deltoides se funde con trapecio y clavicula; en la axila, pliegue
            if s.disp is not None:
                m = np.abs(d) < 0.08
                if m.any():
                    d[m] -= s.disp(p[m])
            return d
        d = np.full(len(p), 9.0, np.float32)
        for op, f, *r in s.ops:
            k = r[2]
            if op == '+':
                d = smin(d, f(p), k)
            else:
                d = -smin(-d, f(p), k)
        if s.disp is not None:
            m = np.abs(d) < 0.08
            if m.any():
                d[m] -= s.disp(p[m])
        return d

    def mesh(s, bones, J=None):
        if DETAIL > 1 and not getattr(s, '_hi', False):
            s._hi = True
            s.res /= min(1.35, DETAIL**0.5)
            s.tris = int(s.tris * DETAIL)
        if s.name in ('body', 'robe', 'mail') and J is not None:
            s.limbs = True
        lo = np.min([f.bb[0] for o, f, *_ in s.ops if o == '+'], 0) - 3 * s.res
        hi = np.max([f.bb[1] for o, f, *_ in s.ops if o == '+'], 0) + 3 * s.res
        n = np.ceil((hi - lo) / s.res).astype(int) + 1
        ax = [lo[i] + np.arange(n[i]) * s.res for i in range(3)]
        vol = np.empty(n, np.float32)
        yz = np.stack(np.meshgrid(ax[1], ax[2], indexing='ij'), -1).reshape(-1, 2)
        B = max(1, 300000 // len(yz))
        for i in range(0, n[0], B):
            xs = ax[0][i : i + B]
            p = np.concatenate([np.c_[np.full(len(yz), x), yz] for x in xs]).astype(np.float32)
            vol[i : i + B] = s.sdf(p).reshape(len(xs), n[1], n[2])
        v, f, _, _ = marching_cubes(vol, 0, spacing=(s.res,) * 3)
        v = (v + lo).astype(np.float32)
        f = f.astype(np.int32)
        if len(f) > s.tris:
            v, f = fast_simplification.simplify(v, f, target_reduction=1 - s.tris / len(f), agg=4)
        v = v.astype(np.float32)
        e = s.res * 0.7
        g = np.stack([s.sdf(v + V(d) * e) - s.sdf(v - V(d) * e) for d in np.eye(3)], 1)
        nrm = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)
        fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
        if (fn * nrm[f[:, 0]]).sum() < 0:
            f = f[:, ::-1]
        W = np.zeros((len(v), len(bones)), np.float32)
        C = np.zeros((len(v), 3), np.float32)
        X = np.zeros((len(v), 3), np.float32)
        T = np.zeros(len(v), np.float32)
        for op, fc, bone, col, k, ro, me, em in s.ops:
            if op != '+':
                continue
            d = np.maximum(fc(v), 0)
            w = np.exp(-d / max(k * 0.5, 0.004)) + 1e-9
            for b, bw in bone.items() if isinstance(bone, dict) else [(bone, 1)]:
                W[:, bones.index(b)] += w * bw
            wc = np.exp(-d / 0.004) + 1e-9
            C += wc[:, None] * V(col)
            X += wc[:, None] * V([ro, me, em])
            T += wc
        C /= T[:, None]
        X /= T[:, None]
        for op, fc, _, col, k, *_r in s.ops:
            if op == '-' and col is not None:
                m = np.exp(-np.abs(fc(v)) / 0.006)[:, None]
                C = C * (1 - m) + V(col) * m
        ao = np.ones(len(v), np.float32)
        for h in (0.02, 0.05, 0.1):
            ao -= np.clip((h - s.sdf(v + nrm * h)) / h, 0, 1) * 0.3
        s.ao = np.clip(ao, 0.15, 1)
        if getattr(s, 'limbs', False):
            W = anat_weights(v, f, W, bones, J, s)
        s._last = (v, W)
        if s.name == 'fur' and J is not None:
            W = smooth_w(v, f, W / np.maximum(W.sum(1, keepdims=True), 1e-9), 10)
        for fnp in s.paints:
            C, X = fnp(v, nrm, C, X)
        return v, nrm, f, W, C * s.ao[:, None], X


# --- tipo de superficie por vertice (atributo 'srf' de sculptMaterial): 0 generico/pelo · 1 piel · 2 cuero · 3 metal · 4 tela · 5 hueso. Solo se exporta si SKINS no es None (colores lineales de piel).
SKINS = None
KIND = dict(
    leather=2,
    gear=2,
    faldon=2,
    metal=3,
    flasks=3,
    fur=0,
    hair=0,
    trenza=0,
    plumas=0,
    plumas_capa=0,
    skull=5,
    charms=5,
    runes=1,
    mace=2,
    sickle=5,
)


def kinds(name, C, X):
    k = np.full(len(C), KIND.get(name, 4), np.uint8)
    c = C / np.maximum(C.max(1, keepdims=True), 1e-6)
    if name in ('body', 'head') or name.startswith('mano'):
        if name != 'body':
            k[:] = 2 if name != 'head' else 0
        for q in SKINS:
            q = V(q) / max(q)
            k[(np.abs(c - q).max(1) < 0.15) & (C.max(1) > 0.05)] = 1
    k[(X[:, 0] > 0.9) & (k != 4) & (k != 1)] = 0
    k[X[:, 1] > 0.28] = 3
    return k


def export(parts, bones, path, name='DATA'):
    """escribe modulo JS: export const NAME={bones,parts:[{name,n,..base64}]} ; cargar con buildSkinned() de rig.js. Colores en espacio LINEAL 0..1"""
    fr = inspect.currentframe().f_back
    J = fr.f_locals.get('J') or fr.f_globals.get('J')
    if not (isinstance(J, dict) and 'uaR' in J):
        J = None
    out = []
    tot = 0
    for p in parts:
        v, n, f, W, C, X = p.mesh(bones, J)
        tot += len(f)
        idx = np.argsort(-W, axis=1)[:, :4]
        w = np.take_along_axis(W, idx, 1)
        w /= w.sum(1, keepdims=True)
        lo, hi = v.min(0), v.max(0)
        b = lambda a: base64.b64encode(a.tobytes()).decode()
        wi = np.round(w * 255).astype(int)
        wi[:, 0] += 255 - wi.sum(1)
        out.append(
            dict(
                name=p.name,
                n=len(v),
                lo=lo.tolist(),
                hi=hi.tolist(),
                pos=b(((v - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype('<u2')),
                nor=b(np.round(np.clip(n, -1, 1) * 127).astype('i1')),
                idx=b(f.astype('<u2' if len(v) < 65536 else '<u4')),
                wide=len(v) >= 65536,
                si=b(idx.astype('u1')),
                sw=b(wi.astype('u1')),
                col=b(np.round(np.sqrt(np.clip(C, 0, 1)) * 255).astype('u1')),
                rme=b(np.round(np.clip(X, 0, 1) * 255).astype('u1')),
            )
        )
        if SKINS is not None:
            K = np.zeros(len(v), np.uint8)
            o = 0
            for nm, m in getattr(p, 'split', [(p.name, len(v))]):
                K[o : o + m] = kinds(nm, C[o : o + m], X[o : o + m])
                o += m
            out[-1]['srf'] = b(K)
        print(f'{p.name}: {len(v)} v {len(f)} t')
    open(path, 'w').write(
        f'export const {name}='
        + json.dumps(dict(bones=bones, parts=out), separators=(',', ':'))
        + ';\n'
    )
    print('total tris', tot, path)
