# Genera src/data/mocap-data.js desde BVH de CMU (libre uso). python3 -I tools/animation/mocap.py <carpeta con SS_TT.bvh>
# Fuente: https://github.com/una-dinosauria/cmu-mocap (CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu; conversion BVH de Bruce Hahne)
import sys, os, base64, json

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mocap_lib import *

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/data/mocap-data.js')
cache = {}


def B(x):
    if x not in cache:
        cache[x] = load(f'{SRC}/{x}.bvh')
    return cache[x]


def resamp(V, t, tt):
    from scipy.interpolate import CubicSpline

    return CubicSpline(t, V, axis=0)(tt)


# ---------- ciclos
PH = 32


def sole(V, S):
    p = V[:, OFF['a' + S]]
    return (
        V[:, OFF['f' + S] + 1]
        + 0.09
        - np.where(
            p > 0,
            0.135 * np.sin(np.clip(p, 0, 1.57)) + 0.09 * np.cos(p),
            0.055 * np.sin(-p) + 0.09 * np.cos(p),
        )
    )


def ground(V, mode, wrap=False):
    """apoya las suelas en y=0. mode: 'paso' siempre hay un pie en el suelo; 'vuelo' solo calibra cada pie"""
    for S in 'RL':
        V[:, OFF['f' + S] + 1] -= np.percentile(sole(V, S), 12)
    if mode == 'paso':
        c = gf(np.minimum(sole(V, 'R'), sole(V, 'L')), 1.2, mode='wrap' if wrap else 'nearest')
        for k in ('hip', 'hR', 'hL', 'fR', 'fL'):
            V[:, OFF[k] + 1] -= c
    return V


def cycles(x, kind, t0=0, t1=99, want=None):
    b = B(x)
    ks, ka = scales(b)
    a, z = int(t0 * 120), min(b['n'], int(t1 * 120))
    hp = smooth(b['P']['Hips'], 18)
    hd = smooth(heading(b), 30)
    v = np.gradient(hp, axis=0) * 120 * ks
    tr = np.arctan2(v[:, 0], v[:, 2])
    rel = (tr - hd + np.pi) % (2 * np.pi) - np.pi
    sp = np.hypot(v[:, 0], v[:, 2])
    d = np.c_[np.sin(tr), 0 * tr, np.cos(tr)]
    hj = (b['P']['LeftUpLeg'] + b['P']['RightUpLeg']) / 2
    r = smooth(((b['P']['RightFoot'] - hj) * d).sum(1) * ks, 3)
    from scipy.signal import find_peaks

    pk, _ = find_peaks(r[a:z], distance=45 if kind != 'run' else 30, prominence=0.08)
    pk += a
    C = []
    for i, j in zip(pk[:-1], pk[1:]):
        if j - i > 200 or sp[i:j].min() < 0.25 * sp[i:j].max():
            continue
        th = np.arctan2(hp[j, 0] - hp[i, 0], hp[j, 2] - hp[i, 2])
        h = np.median(hd[i:j])
        L = np.hypot(hp[j, 0] - hp[i, 0], hp[j, 2] - hp[i, 2]) * ks
        ra = np.degrees((th - h + np.pi) % (2 * np.pi) - np.pi)
        if abs(hd[j] - hd[i]) > 0.3:
            continue
        # rumbo: hacia delante/atras alinea con la marcha; lateral conserva el frente medio
        H = th if kind in ('walk', 'run') else th + np.pi if kind == 'back' else th - np.pi / 2
        u = np.linspace(0, 1, j - i)
        root = hp[i, [0, 2]] + (hp[j, [0, 2]] - hp[i, [0, 2]]) * u[:, None]
        off = (hj[i:j, [0, 2]] - root).mean(0)
        V = channels(
            b,
            i,
            j,
            H,
            root + off,
            sm=1.5,
            floor=np.percentile(np.minimum(b['P']['LeftFoot'][:, 1], b['P']['RightFoot'][:, 1]), 3),
        )
        for c in ('hipR', 'aR', 'aL'):
            y = OFF[c] + 1
            V[:, y] -= 2 * np.pi * np.round(V[:, y].mean() / (2 * np.pi))
        t = np.linspace(0, 1, j - i, endpoint=False)
        err = np.abs(V[-1] - V[0])
        V = V - (V[-1] - V[0]) * (t - 0.5)[:, None]
        C.append(
            dict(
                V=resamp(np.r_[V, V[:1]], np.r_[t, 1], np.arange(PH) / PH),
                L=L,
                T=(j - i) / 120,
                ra=ra,
                err=err.sum(),
                x=x,
                i=i,
            )
        )
    return C


def best(cs, n=3, name=''):
    m = np.median([c['L'] for c in cs])
    cs = [c for c in cs if abs(c['L'] - m) < 0.25 * m]
    cs = sorted(cs, key=lambda c: c['err'])[:n]
    V = ground(
        np.mean([c['V'] for c in cs], 0), 'vuelo' if name in ('jog', 'run') else 'paso', True
    )
    L = np.mean([c['L'] for c in cs])
    T = np.mean([c['T'] for c in cs])
    print(
        'ciclo', name, [c['x'] for c in cs], 'zancada %.2f m  T %.2f s  v %.2f m/s' % (L, T, L / T)
    )
    return dict(V=V, L=round(float(L), 4), T=round(float(T), 4))


CY = {}
CY['walk'] = best(
    cycles('07_01', 'walk') + cycles('07_12', 'walk') + cycles('35_01', 'walk'), 4, 'walk'
)
CY['jog'] = best(cycles('16_35', 'run') + cycles('02_03', 'run') + cycles('35_17', 'run'), 2, 'jog')
CY['run'] = best(cycles('16_55', 'run') + cycles('35_22', 'run') + cycles('09_01', 'run'), 2, 'run')
CY['back'] = best(
    cycles('76_11', 'back', 0.8, 3) + cycles('69_36', 'back', 4, 9) + cycles('69_50', 'back'),
    3,
    'back',
)
s = [c for c in cycles('69_60', 'side') + cycles('69_67', 'side') if 60 < c['ra'] < 120]
CY['side'] = best(s, 4, 'side')
# ---------- clips: nombre:(archivo,t0,t1,hit,modo). modo: pies=origen fijo en los apoyos · cadera=origen sigue a la cadera · giro
CL = {
    'tajo_derecha': ('02_08', 0.95, 2.7, 1.85, 'pies'),
    'tajo_derecha2': ('02_08', 3.55, 5.2, 4.36, 'pies'),
    'tajo_ascendente': ('02_08', 6.05, 7.9, 6.92, 'pies'),
    'tajo_bajo': ('02_08', 8.7, 10.5, 9.54, 'pies'),
    'reves': ('02_09', 1.45, 3.0, 2.12, 'pies'),
    'reves2': ('02_09', 3.5, 5.1, 4.2, 'pies'),
    'reves_ascendente': ('02_09', 5.6, 7.3, 6.43, 'pies'),
    'dosmanos_vertical': ('02_07', 4.6, 6.3, 5.45, 'pies'),
    'dosmanos_izq': ('02_07', 10.35, 11.6, 10.92, 'pies'),
    'dosmanos_der': ('02_07', 11.7, 12.9, 12.15, 'pies'),
    'dosmanos_bajo': ('02_07', 15.0, 16.2, 15.55, 'pies'),
    'estocada': ('02_05', 0.75, 1.95, 1.2, 'pies'),
    'estocada_baja': ('02_05', 12.4, 13.5, 12.92, 'pies'),
    'mazazo': ('79_01', 2.1, 3.4, 2.87, 'pies'),
    'batazo': ('124_07', 2.1, 3.9, 2.83, 'pies'),
    'lanzar': ('113_24', 2.4, 3.8, 2.95, 'cadera'),
    'conjurar': ('120_03', 1.95, 3.75, 3.1, 'cadera'),
    'conjurar2': ('120_03', 7.75, 9.5, 8.95, 'cadera'),
    'arco': ('79_86', 1.0, 5.0, 4.1, 'pies'),
    'golpes': ('79_08', 0.95, 3.05, 1.35, 'pies'),
    'tropiezo': ('105_59', 0.35, 1.8, 0.6, 'cadera'),
    'caida_atras': ('90_18', 0.45, 1.45, 1.05, 'cadera'),
    'levantar_bocabajo': ('140_01', 1.25, 5.1, 4.4, 'cadera'),
    'levantar_bocarriba': ('140_08', 1.3, 6.0, 5.2, 'cadera'),
    'idle_guardia': ('140_06', 8.6, 12.9, None, 'loop'),
    'idle_listo': ('77_03', 4.7, 8.1, None, 'loop'),
    'giro_izq': ('69_16', 0.35, 1.35, None, 'giro'),
    'giro_der': ('69_18', 0.9, 1.9, None, 'giro'),
}
FPS = 30
clips = {}
for name, (x, t0, t1, hit, mode) in CL.items():
    b = B(x)
    ks, ka = scales(b)
    a, z = int(t0 * 120), min(b['n'], int(t1 * 120))
    P = b['P']
    hd = heading(b)
    m = int((hit if hit else (t0 + t1) / 2) * 120)
    fm = (P['LeftFoot'] + P['RightFoot']) / 2
    hj = (P['LeftUpLeg'] + P['RightUpLeg']) / 2
    floor = np.percentile(np.minimum(P['LeftFoot'][:, 1], P['RightFoot'][:, 1]), 3)
    if mode == 'giro':
        h = smooth(hd, 25)[a:z]
    elif name.startswith('levantar') or name == 'tropiezo':
        h = np.median(hd[z - 30 : z]) if name != 'tropiezo' else np.median(hd[a : a + 30])
    elif name == 'caida_atras':
        h = np.median(hd[a : a + 20])
    elif name.startswith('arco'):
        h = np.arctan2(*((P['LeftHand'][int(3.5 * 120)] - P['RightArm'][int(3.5 * 120)])[[0, 2]]))
    else:  # frente del golpe: direccion media pelvis+pecho en el impacto y al empezar
        h = np.median(hd[a:z])
        if name in ('mazazo', 'batazo', 'lanzar', 'conjurar', 'conjurar2') or name.startswith(
            'estocada'
        ):
            h = (
                np.arctan2(*((P['RightHand'][m] - hj[m])[[0, 2]]))
                if name != 'batazo'
                else hd[m + 20]
            )
    if mode == 'pies' or mode == 'giro':
        root = np.repeat(fm[a:z].mean(0)[None, [0, 2]], z - a, 0)
    elif mode == 'loop':
        root = np.repeat(fm[a:z].mean(0)[None, [0, 2]], z - a, 0)
    else:
        w = np.clip((np.arange(z - a) / (z - a) - 0.65) / 0.35, 0, 1)[:, None]
        w = w * w * (3 - 2 * w)
        root = (
            smooth(hj[:, [0, 2]], 40)[a:z] * (1 - w)
            + (fm[a:z, [0, 2]] * 0.6 + hj[a:z, [0, 2]] * 0.4) * w
            if name != 'caida_atras'
            else np.repeat(hj[a][None, [0, 2]], z - a, 0)
        )
    V = channels(b, a, z, h, root, sm=1.2, floor=floor)
    for c in ('hipR', 'aR', 'aL'):
        y = OFF[c] + 1
        V[:, y] -= 2 * np.pi * np.round(np.median(V[:, y]) / (2 * np.pi))
    dur = (z - a) / 120
    if mode == 'loop':
        k = 60
        w = np.linspace(0, 1, k)[:, None]
        w = w * w * (3 - 2 * w)
        V[:k] = V[-k:] * (1 - w) + V[:k] * w
        V = V[: -k + 1]
        dur = (len(V) - 1) / 120
    n = int(round(dur * FPS)) + 1
    V = resamp(V, np.linspace(0, dur, len(V)), np.linspace(0, dur, n))
    if mode in ('pies', 'loop', 'giro') or name in ('lanzar', 'conjurar', 'conjurar2'):
        V = ground(V, 'paso')
    if name == 'idle_guardia' or name == 'idle_listo':
        V[-1] = V[0]
    if (
        name[:4] in ('tajo', 'reve', 'dosm', 'esto', 'maza', 'bata')
    ):  # la hoja: la captura solo da el pulgar; se compone con el antebrazo, que la adelanta en el impacto (la muneca se suelta)
        t = np.arange(n) / FPS
        u = np.clip((t - (hit - t0 - 0.16)) / 0.2, 0, 1)
        u = u * u * (3 - 2 * u)
        w = np.clip((t - (hit - t0 + 0.15)) / 0.4, 0, 1)
        m_ = 0.3 + 0.45 * u - 0.25 * w
        if name[:4] == 'esto':
            m_ = 0.85 + 0 * t
        if name[:4] == 'dosm':
            m_ = 0.35 + 0.2 * u - 0.1 * w
        i0 = np.clip((np.linspace(a, z - 1, n)).astype(int), 0, b['n'] - 1)
        U = R.from_euler(
            'y', -(np.broadcast_to(h, (z - a,))[np.clip(i0 - a, 0, z - a - 1)])[:, None]
        )
        fd = unit(smooth(U.apply(P['RightHand'][i0] - P['RightForeArm'][i0]), 1))
        k = OFF['dR']
        V[:, k : k + 3] = unit(V[:, k : k + 3] * (1 - m_)[:, None] + fd * m_[:, None])
    clips[name] = dict(
        V=V, dur=round(dur, 4), hit=round(hit - t0, 3) if hit else None, loop=mode == 'loop'
    )
    hs = np.linalg.norm(np.gradient(V[:, OFF['hR'] : OFF['hR'] + 3], axis=0), axis=1) * FPS
    print(
        '%-20s %.2fs hip.y %.2f..%.2f  mano max %.1f m/s en %.2f  hR@hit %s d %s'
        % (
            name,
            dur,
            V[:, 1].min(),
            V[:, 1].max(),
            hs.max(),
            hs.argmax() / FPS,
            np.round(
                V[min(n - 1, int((hit - t0 if hit else 0) * FPS)), OFF['hR'] : OFF['hR'] + 3], 2
            ),
            np.round(
                V[min(n - 1, int((hit - t0 if hit else 0) * FPS)), OFF['dR'] : OFF['dR'] + 3], 2
            ),
        )
    )


def pack(V):
    lo, hi = V.min(0), V.max(0)
    r = np.maximum(hi - lo, 1e-5)
    q = np.round((V - lo) / r * 65535).astype('<u2')
    return dict(
        n=len(V),
        lo=[round(float(x), 4) for x in lo],
        hi=[round(float(x), 4) for x in lo + r],
        q=base64.b64encode(q.T.tobytes()).decode(),
    )


o = {
    'cycles': {k: {**pack(c['V']), 'L': c['L'], 'T': c['T']} for k, c in CY.items()},
    'clips': {
        k: {**pack(c['V']), 'dur': c['dur'], 'hit': c['hit'], 'loop': c['loop']}
        for k, c in clips.items()
    },
}
open(OUT, 'w').write(
    '// Captura real: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), uso libre. Generado por tools/animation/mocap.py. Canales = pose de rig.js, 30 Hz, uint16.\nexport const MOCAP='
    + json.dumps(o, separators=(',', ':'))
    + ';\n'
)
print(os.path.getsize(OUT) // 1024, 'KB', len(clips), 'clips')
if len(sys.argv) > 2:  # ajuste del plano natural del codo a partir de las capturas
    X = []
    Y = []
    W = []
    for c in list(CY.values()) + list(clips.values()):
        V = c['V']
        g = lambda k: V[:, OFF[k] : OFF[k] + 3]
        for i in range(len(V)):
            e = lambda k: R.from_euler('XYZ', g(k)[i])
            C = e('hipR') * e('spR') * e('chR')
            cp = (
                g('hip')[i]
                + REST['hips']
                + e('hipR').apply(REST['spine'] - REST['hips'])
                + (e('hipR') * e('spR')).apply(REST['chest'] - REST['spine'])
            )
            for S, sg in (('R', -1), ('L', 1)):
                sh = cp + C.apply(REST['ua' + S] - REST['chest'])
                u = C.inv().apply(g('h' + S)[i] - sh) / ARM
                p = C.inv().apply(g('e' + S)[i])
                u[0] *= sg
                p[0] *= sg
                X.append(u)
                Y.append(p)
                W.append(np.sqrt(max(0, 1 - min(1, u @ u))))
    X = np.array(X)
    Y = np.array(Y)
    W = np.array(W)
    F = lambda X: np.c_[
        np.ones(len(X)),
        X,
        X**2,
        X[:, [0]] * X[:, [1]],
        X[:, [0]] * X[:, [2]],
        X[:, [1]] * X[:, [2]],
    ]
    A = F(X)
    K = np.linalg.solve(
        (A * W[:, None]).T @ A + np.eye(10) * W.sum() * 0.004, (A * W[:, None]).T @ Y
    )
    p = unit(A @ K)
    n = unit(X)
    pr = lambda v: unit(v - n * (v * n).sum(1)[:, None])
    an = np.degrees(np.arccos(np.clip((pr(p) * pr(Y)).sum(1), -1, 1)))[W > 0.3]
    print(
        'codo: error angular mediana %.0f p90 %.0f' % (np.median(an), np.percentile(an, 90)),
        'n',
        len(an),
    )
    print(json.dumps(np.round(K.T, 3).tolist()))
    print('rango', X.min(0), X.max(0))
