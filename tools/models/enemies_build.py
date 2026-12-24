"""Esculpe los 4 enemigos -> src/data/enemies-data.js.  Uso: python3 tools/models/enemies_build.py [melee archer brute]
ENEMIES={tipo:{rest,bones,parts}} : 'rest' se pasa a buildRig para compartir proporciones. Huesos extra: str (cuerda), arw (flecha), orb (orbe)."""

import sys, os, json

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sculpt import *

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BASE = dict(
    hips=[0, 1.0, 0],
    spine=[0, 1.12, 0],
    chest=[0, 1.32, 0],
    neck=[0, 1.6, 0],
    head=[0, 1.68, 0.01],
    shR=[-0.06, 1.53, 0],
    uaR=[-0.22, 1.52, 0],
    laR=[-0.42, 1.32, 0],
    haR=[-0.6, 1.14, 0],
    shL=[0.06, 1.53, 0],
    uaL=[0.22, 1.52, 0],
    laL=[0.42, 1.32, 0],
    haL=[0.6, 1.14, 0],
    ulR=[-0.11, 0.95, 0],
    llR=[-0.12, 0.52, 0.01],
    ftR=[-0.12, 0.09, -0.01],
    ulL=[0.11, 0.95, 0],
    llL=[0.12, 0.52, 0.01],
    ftL=[0.12, 0.09, -0.01],
)


def joints(**k):
    j = {a: list(b) for a, b in BASE.items()}
    for a, b in k.items():
        if a in j:
            j[a] = list(b)
        else:
            j[a + 'R'] = [-b[0], b[1], b[2]]
            j[a + 'L'] = list(b)
    return j


def mir(p, s):
    return [p[0] * (-1 if s == 'R' else 1), p[1], p[2]]


def L(a, b, t):
    return (V(a) * (1 - t) + V(b) * t).tolist()


def cracks(freq, wid, ytop=9, ybot=-9, seed=3, em=1.0, col=(0.5, 0.09, 0.02), mask=None):
    """zonas con brasa: mascara suave por vertice (canal emisivo). El hilo fino lo dibuja el shader de enemies.js; aqui solo se ennegrece un poco"""

    def f(p, n, C, X):
        v = np.abs(fbm(p * freq, 2, seed))
        m = np.clip(1 - v / (wid * 3.2), 0, 1) ** 0.8 * ((p[:, 1] < ytop) & (p[:, 1] > ybot))
        if mask is not None:
            m = m * mask(p, n)
        m = m[:, None]
        C = C * (1 - m * 0.45) + V([0.05, 0.02, 0.012]) * m * 0.45
        X = X.copy()
        X[:, 2] = np.maximum(X[:, 2], m[:, 0] * em)
        return C, X

    return f


def toplight(am=0.35, lo=1.0, hi=1.7, col=(0.5, 0.5, 0.46)):
    """valores mas claros en hombros y cabeza, superficies que miran arriba (lectura isometrica)"""

    def f(p, n, C, X):
        m = (
            np.clip((p[:, 1] - lo) / (hi - lo), 0, 1)
            * np.clip(n[:, 1] * 0.8 + 0.2, 0, 1)
            * am
            * (X[:, 2] < 0.1)
        )[:, None]
        return C * (1 - m) + V(col) * m * (0.4 + C.max(1, keepdims=True) * 2).clip(0, 1), X

    return f


def mottled(seed, am=0.45, f0=9):
    def f(p, n, C, X):
        v = fbm(p * f0, 3, seed)
        return C * (1 + am * v[:, None] * 2).clip(0.35, 1.6), X

    return f


def stumps(J, rad, flesh=(0.34, 0.02, 0.012)):
    """munones: 'interiores' que solo se ven al cortar. padre=lado cuerpo, hijo=lado gib"""
    out = []
    for side in ('p', 'c'):
        P = Part('stump_' + side, 0.014, 0)
        n = 0
        for b, (r, par, ax) in rad.items():
            c = V(J[b])
            a = V(ax)
            a = a / np.linalg.norm(a)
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
            n += 44
        P.tris = n
        out.append(P)
    return out


def sock(J, s):
    """centro del puño: ahí va el mango (hueso wpR/wpL)"""
    h, l = V(J['ha' + s]), V(J['la' + s])
    d = (h - l) / np.linalg.norm(h - l)
    return h + d * 0.07, d


def hand(part, J, s, col, grip=True, size=1.0, claw=0.0, nail=None, bone=None, rough=0.7, r=0.0165):
    """mano anatómica: palma con talón y nudillos, 4 dedos de 3 falanges y pulgar oponible. grip=cerrada sobre un mango (eje +Z de radio r) que pasa por sock(); si no, abierta y relajada
    (claw 0..1 alarga las puntas en garra). Los dedos salen hacia la punta del antebrazo; el pulgar queda del lado +Z (el de la hoja)."""
    b = bone or 'ha' + s
    x = -1 if s == 'R' else 1
    h = V(J['ha' + s])
    o, d = sock(J, s)
    z = V([0, 0, 1])
    n = np.cross(z, d) * x
    n /= np.linalg.norm(n)
    n = n if n[1] > 0 else -n  # n = dorso (arriba y afuera)
    k = size
    P = lambda f, u, w: (h + d * f * k + n * u * k + z * w * k).tolist()
    up = (r / k + 0.013) if grip else 0.0
    # palma: metacarpos en abanico, talón e hipotenar
    part.add(
        cone(P(-0.012, 0, 0), P(0.02, up * 0.55, 0), 0.024 * k, 0.025 * k, (1, 1, 1.12)),
        b,
        col,
        0.012,
        rough,
    )
    W = [0.031, 0.0105, -0.0105, -0.030]
    L = [0.92, 1.0, 0.95, 0.78]
    rad = [0.0112, 0.0118, 0.0112, 0.0098]
    kn = []
    for i in range(4):
        q = P(0.078 + 0.007 * (1 - abs(i - 1.3) / 2), up + 0.004, W[i] * 0.98)
        kn.append(q)
        part.add(
            cone(P(0.012, up * 0.6, W[i] * 0.55), q, 0.0145 * k, 0.0125 * k), b, col, 0.016, rough
        )
    part.add(
        ell(P(0.03, up * 0.35 - 0.010, -0.022), [0.021 * k, 0.017 * k, 0.017 * k]),
        b,
        col,
        0.014,
        rough,
    ).add(
        ell(P(0.026, up * 0.35 - 0.012, 0.024), [0.022 * k, 0.018 * k, 0.018 * k]),
        b,
        col,
        0.014,
        rough,
    )
    for i in range(4):
        l = L[i] * k
        q = V(kn[i])
        w = W[i]
        if grip:  # rodea el mango: por delante, por debajo y la yema vuelve a la palma
            R = r + 0.0095 * k
            a = [(1.05, 0.25), (0.55, -1.0), (-0.62, -0.92)]
            pts = [q] + [o + d * (R * u) + n * (R * v) + z * w * k * 1.0 for u, v in a]
        else:  # cascada natural: el meñique cierra más que el índice
            c = 0.28 + 0.13 * i + claw * 0.25
            a1, a2, a3 = c * 0.55, c * 1.35, c * 2.0 + claw * 0.35
            f = lambda a: d * np.cos(a) - n * np.sin(a)
            sp = z * (w * 0.35)
            p1 = q + f(a1) * 0.040 * l + sp * 0.5
            p2 = p1 + f(a2) * 0.027 * l + sp * 0.25
            p3 = p2 + f(a3) * (0.021 + 0.02 * claw) * l
            pts = [q, p1, p2, p3]
        rr = [rad[i] * 1.06 * k, rad[i] * k, rad[i] * 0.9 * k, rad[i] * (0.74 - 0.5 * claw) * k]
        for j in range(3):
            part.add(
                cone(pts[j].tolist(), pts[j + 1].tolist(), rr[j], rr[j + 1]),
                b,
                col if not (nail and j == 2) else nail,
                0.004,
                rough,
            )
        for j in (1, 2):
            part.add(ell(pts[j].tolist(), [rr[j] * 1.1] * 3), b, col, 0.003, rough)
    # pulgar: nace en la base, lado +Z, y cruza por delante de la palma
    t0 = V(P(0.014, up * 0.35 - 0.006, 0.026))
    if grip:
        R = r + 0.010 * k
        T = [
            t0,
            o - d * R * 0.55 - n * R * 0.55 + z * 0.040 * k,
            o + d * R * 0.35 - n * R * 1.02 + z * 0.034 * k,
            o + d * R * 1.02 - n * R * 0.55 + z * 0.024 * k,
        ]
    else:
        T = [
            t0,
            t0 + (d * 0.018 - n * 0.014 + z * 0.022) * k,
            t0 + (d * 0.043 - n * 0.022 + z * 0.030) * k,
            t0 + (d * (0.064 + 0.012 * claw) - n * 0.028 + z * 0.030) * k,
        ]
    rt = [0.0165 * k, 0.0135 * k, 0.012 * k, (0.0088 - 0.005 * claw) * k]
    for j in range(3):
        part.add(
            cone(T[j].tolist(), T[j + 1].tolist(), rt[j], rt[j + 1]),
            b,
            col if not (nail and j == 2) else nail,
            0.006,
            rough,
        )
    part.add(ell(T[2].tolist(), [0.0125 * k] * 3), b, col, 0.003, rough)
    return part


# ============ MELEE: draugr flaco
def melee():
    J = joints(
        hips=[0, 0.98, 0],
        spine=[0, 1.1, 0],
        chest=[0, 1.3, 0],
        neck=[0, 1.57, 0.0],
        head=[0, 1.66, 0.02],
        sh=[0.05, 1.5, 0],
        ua=[0.2, 1.49, 0],
        la=[0.41, 1.27, 0],
        ha=[0.62, 1.05, 0],
        ul=[0.095, 0.93, 0],
        ll=[0.11, 0.51, 0.01],
        ft=[0.11, 0.09, -0.01],
    )
    sk = [0.47, 0.49, 0.41]
    bone = [0.70, 0.64, 0.48]
    drk = [0.035, 0.025, 0.022]
    iron = [0.36, 0.34, 0.32]
    rust = [0.30, 0.12, 0.05]
    cloth = [0.15, 0.06, 0.045]
    wood = [0.10, 0.06, 0.035]
    b = Part('body', 0.0105, 3150)
    b.add(ell([0, 0.98, 0], [0.125, 0.075, 0.085]), 'hips', sk, 0.04).add(
        cone([0, 1.0, -0.015], [0, 1.22, -0.02], 0.05, 0.055), 'spine', sk, 0.05
    )
    b.add(ell([0, 1.36, -0.005], [0.125, 0.16, 0.085]), 'chest', drk, 0.03, 0.9, 0, 0.1)
    for i, (y, r) in enumerate([(1.235, 0.118), (1.295, 0.137), (1.355, 0.145), (1.415, 0.138)]):
        b.add(
            torus([0, y, 0], r, 0.0155, (0.24, 0, 0), (1.08, 1.1, 0.76)), 'chest', bone, 0.006, 0.65
        )
    b.add(
        cone([0, 1.24, 0.095], [0, 1.46, 0.1], 0.016, 0.03, (1.3, 1, 0.7)),
        'chest',
        bone,
        0.012,
        0.65,
    )  # esternon
    b.add(
        curve(
            [[0, 1.06, -0.06], [0, 1.25, -0.1], [0, 1.42, -0.105], [0, 1.56, -0.045]],
            [0.026, 0.03, 0.032, 0.03],
        ),
        {'spine': 0.4, 'chest': 0.6},
        bone,
        0.02,
        0.7,
    )  # columna
    b.add(cone(J['neck'], J['head'], 0.036, 0.036), 'neck', sk, 0.03)
    b.add(ell([0, 1.77, 0.015], [0.082, 0.098, 0.1]), 'head', sk, 0.02).add(
        box([0, 1.69, 0.062], [0.05, 0.035, 0.045], (0.15, 0, 0), 0.02), 'head', bone, 0.025
    ).add(ell([0, 1.735, 0.09], [0.066, 0.03, 0.03]), 'head', sk, 0.02)
    for s in 'RL':
        x = -1 if s == 'R' else 1
        g = lambda p: mir(p, s)
        b.add(cone(J['sh' + s], J['ua' + s], 0.028, 0.04), 'sh' + s, bone, 0.03).add(
            ell(g([0.205, 1.5, 0]), [0.062, 0.056, 0.058]), 'ua' + s, sk, 0.03
        )
        b.add(cone(J['ua' + s], J['la' + s], 0.038, 0.027), 'ua' + s, sk, 0.02).add(
            ell(J['la' + s], [0.038] * 3), 'la' + s, bone, 0.02
        )
        b.add(
            cone(
                L(J['la' + s], J['ha' + s], 0.05), L(J['la' + s], J['ha' + s], 0.35), 0.034, 0.036
            ),
            'la' + s,
            sk,
            0.02,
        ).add(
            cone(L(J['la' + s], J['ha' + s], 0.35), J['ha' + s], 0.036, 0.022), 'la' + s, sk, 0.02
        )
        b.add(cone(J['ul' + s], J['ll' + s], 0.062, 0.036), 'ul' + s, sk, 0.03).add(
            ell([J['ll' + s][0], 0.515, 0.022], [0.045, 0.05, 0.045]), 'll' + s, bone, 0.02
        )
        b.add(cone(J['ll' + s], J['ft' + s], 0.04, 0.027), 'll' + s, sk, 0.02).add(
            cone(
                [J['ft' + s][0], 0.05, -0.04],
                [J['ft' + s][0] * 1.12, 0.032, 0.15],
                0.035,
                0.03,
                (1.25, 1, 1),
            ),
            'ft' + s,
            sk,
            0.02,
        )
        b.cut(ell([x * 0.034, 1.755, 0.115], [0.026, 0.022, 0.035]), 0.008, (0.01, 0.008, 0.008))
    b.cut(
        box([0, 1.705, 0.115], [0.04, 0.007, 0.03], (0.1, 0, 0), 0.004), 0.004, (0.01, 0.008, 0.008)
    )
    b.displace(lambda p: fbm(p * 22, 2, 5) * 0.007)
    b.paint(mottled(7)).paint(
        cracks(6.5, 0.03, 1.52, 1.05, 11, 0.55, mask=lambda p, n: np.abs(p[:, 0]) < 0.19)
    ).paint(toplight(0.35))
    hd = Part('hands', 0.0058, 1150)
    hand(hd, J, 'R', [0.50, 0.50, 0.41], True, 1.12, 0.0, None, None, 0.7, 0.0165)
    hand(hd, J, 'L', [0.50, 0.50, 0.41], False, 1.12, 0.75, bone)
    hd.displace(lambda p: fbm(p * 60, 2, 3) * 0.0018).paint(mottled(7, 0.4, 30))
    # casco roto, hombrera, harapos, barba
    m = Part('metal', 0.011, 1150)
    m.add(ell([0, 1.8, 0.008], [0.104, 0.105, 0.118]), 'head', iron, 0.01, 0.42, 0.3).cut(
        ell([0, 1.785, 0.005], [0.088, 0.098, 0.1]), 0.005
    ).cut(box([0, 1.66, 0.03], [0.2, 0.1, 0.2]), 0.004)
    m.cut(
        box([0.095, 1.86, 0.055], [0.07, 0.085, 0.075], (0.5, 0.4, 0.5), 0.004),
        0.004,
        (0.3, 0.1, 0.03),
    )
    m.add(
        torus([0, 1.772, 0.008], 0.108, 0.013, (0, 0, 0), (0.97, 1.3, 1.1)),
        'head',
        rust,
        0.008,
        0.55,
        0.5,
    ).add(
        box([-0.004, 1.735, 0.132], [0.014, 0.055, 0.01], (0.12, 0, 0), 0.006),
        'head',
        iron,
        0.01,
        0.4,
        0.8,
    )
    m.add(
        cone([0, 1.89, 0.0], [-0.012, 1.99, -0.03], 0.02, 0.004), 'head', iron, 0.02, 0.4, 0.8
    ).cut(box([0.1, 1.77, 0.07], [0.055, 0.05, 0.07], (0, 0, 0.3), 0.004), 0.004)
    m.add(
        ell([-0.245, 1.525, 0], [0.105, 0.075, 0.1], (0, 0, 0.45)), 'uaR', iron, 0.01, 0.42, 0.3
    ).cut(ell([-0.23, 1.49, 0], [0.092, 0.07, 0.088], (0, 0, 0.45)), 0.004)
    m.add(
        ell([-0.29, 1.47, 0], [0.085, 0.055, 0.082], (0, 0, 0.75)), 'uaR', rust, 0.006, 0.5, 0.6
    ).cut(ell([-0.275, 1.44, 0], [0.075, 0.06, 0.074], (0, 0, 0.75)), 0.004)
    m.add(cone([-0.26, 1.58, 0], [-0.3, 1.68, -0.01], 0.02, 0.003), 'uaR', iron, 0.015, 0.4, 0.8)
    m.add(
        torus([0, 1.0, 0], 0.13, 0.02, (0, 0, 0.06), (1.05, 1.3, 0.8)), 'hips', rust, 0.01, 0.6, 0.4
    )
    for t in (0.5, 0.72):
        m.add(
            torus(L(J['laR'], J['haR'], t), 0.038, 0.011, (0, 0, -0.78)),
            'laR',
            rust,
            0.004,
            0.5,
            0.6,
        )
    m.paint(mottled(3, 0.6, 14)).paint(toplight(0.3, 1.2, 1.8, (0.55, 0.55, 0.55)))
    c = Part('cloth', 0.012, 900)
    rag = [0.40, 0.35, 0.27]
    for x0, w, y1, z0, z1, bn in [
        (-0.03, 0.05, 0.52, 0.095, 0.13, 'ulR'),
        (0.045, 0.042, 0.62, 0.095, 0.12, 'ulL'),
        (0, 0.075, 0.5, -0.09, -0.14, 'hips'),
        (0.13, 0.04, 0.66, 0.0, 0.02, 'ulL'),
        (-0.135, 0.04, 0.6, -0.02, -0.02, 'ulR'),
    ]:
        c.add(
            cone(
                [x0 * 0.9, 0.98, z0],
                [x0 * 1.15, y1, z1],
                w,
                w * 0.55,
                (1, 1, 0.28) if abs(x0) < 0.1 else (0.3, 1, 1),
            ),
            {'hips': 0.55, bn: 0.45},
            cloth,
            0.012,
            0.95,
        )
    c.add(
        ell([0.17, 1.535, -0.01], [0.125, 0.05, 0.1], (0, 0, -0.35)),
        {'shL': 0.6, 'chest': 0.4},
        rag,
        0.03,
        0.98,
    ).add(
        cone([0.1, 1.54, -0.09], [-0.03, 1.02, -0.15], 0.075, 0.03, (1.2, 1, 0.3)),
        'chest',
        rag,
        0.03,
        0.98,
    ).add(
        cone([0.12, 1.52, 0.08], [0.02, 1.33, 0.125], 0.045, 0.018, (1.1, 1, 0.35)),
        'chest',
        rag,
        0.03,
        0.98,
    )
    for a in range(6):
        x = (a - 2.5) * 0.03
        c.add(
            curve(
                [
                    [x, 1.8, -0.075],
                    [x * 1.4, 1.66, -0.11],
                    [x * 1.8 + 0.01 * (a % 2), 1.5 - 0.05 * (a % 3), -0.125],
                ],
                [0.022, 0.02, 0.005],
            ),
            {'head': 0.8, 'neck': 0.2},
            [0.42, 0.41, 0.38],
            0.008,
            0.9,
        )
    for a in (-1, 0, 1):
        c.add(
            curve(
                [
                    [a * 0.03, 1.655, 0.09],
                    [a * 0.035, 1.58, 0.105],
                    [a * 0.02, 1.5 - 0.03 * (a == 0), 0.1],
                ],
                [0.02, 0.017, 0.004],
            ),
            'head',
            [0.42, 0.41, 0.38],
            0.008,
            0.9,
        )
    c.displace(lambda p: fbm(p * V([26, 7, 26]), 2, 9) * 0.016).paint(mottled(2, 0.5, 10)).paint(
        toplight(0.3)
    )
    e = Part('eyes', 0.005, 72)
    for x in (-0.034, 0.034):
        e.add(
            ell([x, 1.757, 0.094], [0.021, 0.017, 0.015]), 'head', [1, 0.25, 0.05], 0.001, 0.4, 0, 1
        )
    # hacha mellada: mango por +Z, filo en direccion del antebrazo
    w = Part('weapon', 0.0085, 720)
    o, d = sock(J, 'R')
    P = lambda z, f=0, sd=0: (o + V([0, 0, z]) + d * f + V([0.7071, -0.7071, 0]) * sd).tolist()
    w.add(cone(P(-0.2), P(0.56), 0.017, 0.015), 'wpR', wood, 0.004, 0.85).add(
        cone(P(0.38), P(0.5), 0.026, 0.026), 'wpR', iron, 0.01, 0.45, 0.8
    )
    R = (0, 0, -0.7854)  # eje y local -> perpendicular; caja con x hacia fuera
    bl = lambda f, z, a, zz, t, rx=0: box(P(z, f), [a, t, zz], (0, 0, np.pi / 4), 0.004)
    w.add(bl(0.07, 0.45, 0.075, 0.042, 0.014), 'wpR', iron, 0.012, 0.4, 0.85).add(
        bl(0.165, 0.43, 0.055, 0.15, 0.011), 'wpR', [0.3, 0.3, 0.3], 0.02, 0.3, 0.9
    ).add(bl(-0.05, 0.45, 0.035, 0.025, 0.012), 'wpR', iron, 0.01, 0.45, 0.8)
    w.cut(ell(P(0.55, 0.075), [0.065] * 3), 0.006).cut(ell(P(0.34, 0.07), [0.075] * 3), 0.006)
    for z, f, r in [(0.47, 0.2, 0.018), (0.40, 0.2, 0.014), (0.355, 0.195, 0.02)]:
        w.cut(ell(P(z, f), [r] * 3), 0.003, (0.35, 0.1, 0.03))
    for z in (-0.05, 0.03):
        w.add(cone(P(z), P(z + 0.05), 0.022, 0.021), 'wpR', cloth, 0.003, 0.95)

    def edge(p, n, C, X):
        q = (p - o) @ d
        m = np.clip((q - 0.13) / 0.05, 0, 1) * (p[:, 2] > 0.2)
        X = X.copy()
        X[:, 2] = np.maximum(X[:, 2], m * 0.2)
        return C, X

    w.paint(mottled(8, 0.5, 20)).paint(edge)
    # espada larga mellada
    sw = Part('sword', 0.0078, 640)
    steel = [0.33, 0.34, 0.36]
    sw.add(cone(P(-0.075), P(0.075), 0.0165, 0.0165), 'wpR', wood, 0.003, 0.9).add(
        ell(P(-0.095), [0.026, 0.026, 0.02]), 'wpR', rust, 0.004, 0.5, 0.7
    ).add(
        box(P(0.09, 0.0), [0.012, 0.075, 0.012], (0, 0, -np.pi / 4), 0.004),
        'wpR',
        iron,
        0.004,
        0.45,
        0.8,
    )
    sw.add(
        box(P(0.40), [0.0085, 0.030, 0.31], (0, 0, -np.pi / 4), 0.003),
        'wpR',
        steel,
        0.004,
        0.35,
        0.9,
    ).add(cone(P(0.68), P(0.80), 0.026, 0.003, (1, 1, 1)), 'wpR', steel, 0.004, 0.35, 0.9)
    for z, f, r in [
        (0.3, 0.034, 0.014),
        (0.46, 0.036, 0.02),
        (0.58, 0.034, 0.011),
        (0.41, -0.036, 0.013),
        (0.66, -0.03, 0.014),
    ]:
        sw.cut(ell(P(z, f), [r] * 3), 0.003, (0.35, 0.1, 0.03))

    def edge2(p, n, C, X):
        q = np.abs((p - o) @ d)
        m = np.clip((q - 0.018) / 0.012, 0, 1) * (p[:, 2] > 0.12)
        X = X.copy()
        X[:, 2] = np.maximum(X[:, 2], m * 0.16)
        return C, X

    sw.paint(mottled(5, 0.5, 24)).paint(edge2)
    # garrote de hueso con clavos
    cl = Part('club', 0.0095, 620)
    cl.add(
        curve([P(-0.18), P(0.1), P(0.3), P(0.55, 0.01)], [0.02, 0.0165, 0.026, 0.052]),
        'wpR',
        bone,
        0.004,
        0.7,
    ).add(ell(P(0.56, 0.045), [0.05, 0.045, 0.045]), 'wpR', bone, 0.02, 0.65).add(
        ell(P(0.57, -0.035), [0.045, 0.045, 0.042]), 'wpR', bone, 0.02, 0.65
    )
    for a in range(9):
        t = a * 2.4
        z = 0.36 + 0.024 * a
        q = V([0.7071, -0.7071, 0])
        dd = d * np.cos(t) + q * np.sin(t)
        c_ = o + V([0, 0, z])
        cl.add(
            cone((c_ + dd * 0.025).tolist(), (c_ + dd * 0.105).tolist(), 0.009, 0.002),
            'wpR',
            iron,
            0.002,
            0.4,
            0.85,
        )
    for z in (0.02, 0.05, 0.2):
        cl.add(torus(P(z), 0.021, 0.006, (np.pi / 2, 0, 0)), 'wpR', cloth, 0.002, 0.95)
    cl.paint(mottled(8, 0.5, 18)).paint(
        lambda p, n, C, X: (
            C
            * (
                1
                - 0.55
                * np.clip((p[:, 2] - o[2] - 0.38) / 0.2, 0, 1)[:, None]
                * np.clip(fbm(p * 30, 2, 4) * 3 + 0.4, 0, 1)[:, None]
                * V([0.3, 1, 1])
            ),
            X,
        )
    )
    # capucha rota (variante) y cuernos con cráneo desnudo (variante)
    ho = Part('hood', 0.0115, 760)
    hc = [0.17, 0.16, 0.17]
    ho.add(ell([0, 1.785, -0.012], [0.112, 0.13, 0.125]), 'head', hc, 0.02, 0.98).add(
        cone([0, 1.84, -0.07], [0, 1.74, -0.18], 0.07, 0.01), 'head', hc, 0.05, 0.98
    ).add(
        cone([0, 1.68, -0.01], [0, 1.53, 0], 0.09, 0.155),
        {'head': 0.3, 'neck': 0.3, 'chest': 0.4},
        hc,
        0.05,
        0.98,
    )
    ho.cut(ell([0, 1.76, 0.1], [0.078, 0.1, 0.11]), 0.012, (0.02, 0.015, 0.015)).cut(
        ell([0, 1.775, 0.0], [0.092, 0.105, 0.105]), 0.004, (0.03, 0.025, 0.025)
    ).cut(ell([0, 1.6, 0.02], [0.075, 0.09, 0.075]), 0.004)
    ho.displace(lambda p: fbm(p * V([24, 8, 24]), 2, 9) * 0.014).paint(mottled(2, 0.5, 10)).paint(
        toplight(0.3)
    )
    hn = Part('horns', 0.0095, 520)
    for sx in (-1, 1):
        hn.add(
            curve(
                [
                    [sx * 0.065, 1.82, 0.03],
                    [sx * 0.14, 1.85, 0.02],
                    [sx * 0.19, 1.92, 0.04],
                    [sx * 0.185, 2.02, 0.09],
                ],
                [0.027, 0.024, 0.017, 0.003],
            ),
            'head',
            bone,
            0.01,
            0.6,
        )
        for a in (0.25, 0.5, 0.75):
            c_ = L([sx * 0.08, 1.825, 0.03], [sx * 0.185, 1.91, 0.035], a)
            hn.add(
                torus(c_, 0.024 - 0.006 * a, 0.004, (0, 0, sx * 1.1)),
                'head',
                [0.4, 0.35, 0.25],
                0.003,
                0.7,
            )
    hn.add(
        ell([-0.235, 1.53, 0], [0.09, 0.06, 0.085], (0, 0, 0.45)),
        'uaR',
        [0.27, 0.22, 0.17],
        0.02,
        0.95,
    ).add(
        torus([0, 1.79, 0.01], 0.092, 0.011, (0.1, 0, 0), (0.96, 1.2, 1.08)),
        'head',
        rust,
        0.004,
        0.6,
        0.3,
    )
    hn.paint(mottled(4, 0.5, 16)).paint(toplight(0.3))
    st = stumps(
        J,
        dict(
            head=(0.029, 'neck', [0, 1, 0]),
            uaR=(0.034, 'shR', [-1, -0.6, 0]),
            uaL=(0.034, 'shL', [1, -0.6, 0]),
            ulR=(0.055, 'hips', [0, -1, 0]),
            ulL=(0.055, 'hips', [0, -1, 0]),
            spine=(0.048, 'hips', [0, 1, 0]),
        ),
    )
    return J, [b, hd, m, ho, hn, c, e, w, sw, cl] + st


# ============ ARCHER: brujo-arquero encapuchado con astas
def skirt(top, bot, y0, y1, th, seed, flat=0.8, amp=0.09, phase=0):
    """campana de tela hueca con pliegues y borde raido"""

    def f(p):
        a = np.arctan2(p[:, 0], p[:, 2] / flat)
        t = np.clip((y0 - p[:, 1]) / (y0 - y1), 0, 1.2)
        r = np.hypot(p[:, 0], p[:, 2] / flat)
        R = (
            top
            + (bot - top) * t**0.8
            + np.cos(a * 9 + phase) * 0.018 * t
            + np.cos(a * 4 + 1) * 0.012 * t
        )
        d = (np.abs(r - R) - th) * 0.75
        hem = y1 + amp * (
            np.abs(np.sin(a * 3.5 + seed)) * 0.9 + 0.5 * np.sin(a * 8 + seed * 2) * np.sin(a * 13)
        )
        return np.maximum(np.maximum(d, hem - p[:, 1]), p[:, 1] - y0)

    m = bot + 0.05
    f.bb = (V([-m, y1 - 0.05, -m]), V([m, y0, m]))
    return f


def archer():
    J = joints(
        hips=[0, 1.05, 0],
        spine=[0, 1.18, 0],
        chest=[0, 1.38, 0],
        neck=[0, 1.66, 0],
        head=[0, 1.74, 0.015],
        sh=[0.05, 1.58, 0],
        ua=[0.18, 1.57, 0],
        la=[0.38, 1.35, 0],
        ha=[0.57, 1.14, 0],
        ul=[0.09, 0.99, 0],
        ll=[0.1, 0.54, 0.01],
        ft=[0.1, 0.09, -0.01],
    )
    robe = [0.21, 0.045, 0.034]
    robe2 = [0.075, 0.026, 0.028]
    pelt = [0.40, 0.36, 0.29]
    bone = [0.6, 0.53, 0.4]
    sk = [0.26, 0.27, 0.25]
    lea = [0.09, 0.05, 0.03]
    gold = [0.30, 0.19, 0.07]
    b = Part('robe', 0.0125, 3300)
    b.add(
        ell([0, 1.12, 0], [0.14, 0.15, 0.105]), {'hips': 0.6, 'spine': 0.4}, robe, 0.05, 0.95
    ).add(ell([0, 1.27, 0], [0.135, 0.14, 0.1]), 'spine', robe, 0.05, 0.95).add(
        ell([0, 1.46, 0], [0.175, 0.16, 0.12]), 'chest', robe, 0.05, 0.95
    )
    # falda: pesos por pierna pintados a mano mas abajo (dos campanas)
    b.add(skirt(0.125, 0.30, 1.14, 0.16, 0.013, 1.3), 'hips', robe, 0.02, 0.97).add(
        skirt(0.15, 0.27, 1.12, 0.52, 0.014, 0.4, 0.85, 0.12, 1.5), 'hips', robe2, 0.012, 0.97
    )
    for s in 'RL':
        g = lambda p: mir(p, s)
        b.add(cone(J['sh' + s], J['ua' + s], 0.06, 0.066), 'sh' + s, robe, 0.05, 0.95).add(
            cone(J['ua' + s], J['la' + s], 0.062, 0.056), 'ua' + s, robe, 0.03, 0.95
        )
        e = J['la' + s]
        h = J['ha' + s]
        b.add(cone(e, L(e, h, 0.72), 0.055, 0.088), 'la' + s, robe, 0.03, 0.95).cut(
            cone(L(e, h, 0.5), L(e, h, 0.95), 0.02, 0.085), 0.006, (0.02, 0.008, 0.008)
        )
        b.add(
            curve(
                [
                    L(e, h, 0.35),
                    (V(L(e, h, 0.62)) + V([0, -0.09, -0.03])).tolist(),
                    (V(L(e, h, 0.75)) + V([0, -0.19, -0.05])).tolist(),
                ],
                [0.05, 0.045, 0.008],
                (1, 1, 0.7),
            ),
            'la' + s,
            robe,
            0.03,
            0.95,
        )
        b.add(cone(L(e, h, 0.3), h, 0.032, 0.024), 'la' + s, sk, 0.004, 0.8)
        b.add(cone(J['ul' + s], J['ll' + s], 0.06, 0.045), 'ul' + s, robe2, 0.01, 0.95).add(
            cone(J['ll' + s], J['ft' + s], 0.045, 0.035), 'll' + s, lea, 0.01, 0.9
        ).add(
            cone([J['ft' + s][0], 0.055, -0.03], [J['ft' + s][0] * 1.15, 0.04, 0.16], 0.042, 0.03),
            'ft' + s,
            lea,
            0.02,
            0.9,
        )
    hd = Part('hands', 0.0058, 1150)
    hand(hd, J, 'R', [0.30, 0.31, 0.28], False, 1.1, 0.55, bone)
    hand(hd, J, 'L', [0.30, 0.31, 0.28], True, 1.1, 0, None, None, 0.7, 0.025)
    hd.displace(lambda p: fbm(p * 60, 2, 3) * 0.0015).paint(mottled(5, 0.4, 30))
    # capucha
    b.add(ell([0, 1.835, -0.01], [0.118, 0.135, 0.135]), 'head', robe, 0.03, 0.95).add(
        cone([0, 1.86, -0.07], [0, 1.8, -0.2], 0.085, 0.012), 'head', robe, 0.05, 0.95
    ).add(
        cone([0, 1.74, -0.005], [0, 1.6, 0], 0.095, 0.13),
        {'head': 0.35, 'neck': 0.65},
        robe,
        0.05,
        0.95,
    )
    b.cut(ell([0, 1.815, 0.105], [0.078, 0.105, 0.115]), 0.014, (0.006, 0.004, 0.004))
    b.add(ell([0, 1.8, 0.035], [0.062, 0.085, 0.06]), 'head', [0.02, 0.015, 0.014], 0.006, 0.9)
    b.displace(lambda p: fbm(p * V([20, 6, 20]), 2, 4) * 0.012)

    def legs(p, n, C, X):
        return C, X

    b.paint(mottled(5, 0.45, 8)).paint(toplight(0.18, 1.2, 1.9, (0.42, 0.14, 0.1)))

    def hemdark(p, n, C, X):
        m = np.clip((0.6 - p[:, 1]) / 0.5, 0, 1)[:, None] * 0.6
        return C * (1 - m) + V([0.03, 0.024, 0.022]) * m, X

    b.paint(hemdark)
    m = Part('pelt', 0.012, 1500)
    # manto de piel clara y astas de hueso
    for i in range(15):
        a = i / 15 * 2 * np.pi
        x, z = np.sin(a), np.cos(a)
        r = 0.17 + 0.05 * abs(x)
        ln = 0.12 + 0.05 * (i % 3)
        bn = {'chest': 0.6, ('shL' if x > 0 else 'shR'): 0.4} if abs(x) > 0.35 else 'chest'
        m.add(
            curve(
                [
                    [x * 0.1, 1.66, z * 0.09],
                    [x * r, 1.61, z * 0.135],
                    [x * (r + 0.045), 1.61 - ln, z * 0.165],
                ],
                [0.04, 0.046, 0.007],
            ),
            bn,
            pelt,
            0.02,
            0.98,
        )
    m.add(
        box([0, 1.9, 0.115], [0.05, 0.03, 0.012], (-0.35, 0, 0), 0.008), 'head', bone, 0.02, 0.6
    )  # placa frontal de hueso
    m.add(
        torus([0, 1.13, 0], 0.142, 0.018, (0, 0, 0), (1, 1.4, 0.78)),
        {'hips': 0.5, 'spine': 0.5},
        lea,
        0.006,
        0.7,
    ).add(
        ell([0, 1.125, 0.118], [0.035, 0.04, 0.018]), {'hips': 0.5, 'spine': 0.5}, bone, 0.004, 0.5
    )
    an = Part('antlers', 0.0105, 560)
    for s in (-1, 1):
        an.add(
            curve(
                [
                    [s * 0.06, 1.93, 0.02],
                    [s * 0.12, 2.02, 0.02],
                    [s * 0.2, 2.08, 0.0],
                    [s * 0.235, 2.2, -0.01],
                ],
                [0.026, 0.022, 0.017, 0.004],
            ),
            'head',
            bone,
            0.008,
            0.55,
        )
        an.add(
            curve(
                [[s * 0.125, 2.025, 0.02], [s * 0.13, 2.1, 0.05], [s * 0.115, 2.17, 0.07]],
                [0.016, 0.013, 0.004],
            ),
            'head',
            bone,
            0.008,
            0.55,
        ).add(
            curve(
                [[s * 0.2, 2.08, 0], [s * 0.27, 2.11, 0.02], [s * 0.31, 2.17, 0.03]],
                [0.014, 0.011, 0.003],
            ),
            'head',
            bone,
            0.008,
            0.55,
        )
    an.paint(mottled(6, 0.5, 16)).paint(toplight(0.35, 1.3, 1.8, (0.62, 0.58, 0.5)))
    # variante: cuernos de carnero enroscados · variante: corona de velas y púas
    ra = Part('ram', 0.0105, 640)
    cr = Part('crown', 0.0095, 620)
    for s in (-1, 1):
        q = [
            [
                s * (0.09 + 0.075 * np.sin(t * 0.5) + 0.012 * t),
                1.90 + 0.085 * np.cos(t) - 0.02 * t,
                -0.035 - 0.085 * np.sin(t) + 0.03 * t,
            ]
            for t in np.linspace(0, 4.6, 9)
        ]
        ra.add(curve(q, np.linspace(0.036, 0.006, 9).tolist()), 'head', bone, 0.004, 0.6)
    ra.displace(lambda p: np.sin(p[:, 1] * 170 + p[:, 2] * 120) * 0.0025).paint(
        mottled(6, 0.6, 20)
    ).paint(toplight(0.3, 1.3, 1.8, (0.62, 0.58, 0.5)))
    cr.add(
        torus([0, 1.925, 0.0], 0.098, 0.013, (0.12, 0, 0), (0.98, 1.2, 1.12)),
        'head',
        gold,
        0.004,
        0.45,
        0.7,
    )
    for t in np.linspace(0, 2 * np.pi, 9)[:-1]:
        x, z = np.sin(t) * 0.098, np.cos(t) * 0.108
        hh = 0.11 if abs(np.sin(t * 2)) < 0.5 else 0.065
        cr.add(
            cone([x, 1.93, z], [x * 1.25, 1.93 + hh, z * 1.22], 0.011, 0.003),
            'head',
            gold if hh < 0.1 else bone,
            0.003,
            0.45,
            0.5,
        )
    for x, z in ((-0.05, 0.085), (0.06, 0.075), (0.0, -0.1)):
        cr.add(
            cone([x, 1.935, z], [x, 1.99, z], 0.013, 0.011), 'head', [0.6, 0.55, 0.42], 0.002, 0.6
        ).add(
            cone([x, 1.99, z], [x, 2.015, z], 0.006, 0.002),
            'head',
            [1, 0.4, 0.1],
            0.001,
            0.4,
            0,
            0.9,
        )
    cr.paint(toplight(0.25, 1.3, 1.8, (0.62, 0.58, 0.5)))
    # carcaj a la espalda
    m.add(cone([-0.1, 1.62, -0.17], [0.08, 1.22, -0.17], 0.05, 0.042), 'chest', lea, 0.004, 0.8)
    for i, (x, z) in enumerate([(-0.13, -0.18), (-0.1, -0.15), (-0.09, -0.2)]):
        m.add(
            cone([x, 1.62, z], [x - 0.055, 1.75, z - 0.01], 0.011, 0.02),
            'chest',
            [0.35, 0.06, 0.04],
            0.003,
            0.9,
        )
    m.displace(lambda p: fbm(p * V([45, 14, 45]), 2, 6) * 0.010 * (p[:, 1] < 1.75)).paint(
        mottled(6, 0.5, 16)
    ).paint(toplight(0.35, 1.3, 1.8, (0.62, 0.58, 0.5)))
    e = Part('eyes', 0.005, 64)
    for x in (-0.03, 0.03):
        e.add(
            ell([x, 1.815, 0.09], [0.02, 0.014, 0.014], (0, 0, -0.35 if x < 0 else 0.35)),
            'head',
            [1, 0.25, 0.05],
            0.001,
            0.4,
            0,
            1,
        )
    # arco de hueso en la mano izq.: palas por +-Z, vientre hacia el antebrazo (d)
    o, d = sock(J, 'L')
    P = lambda z, f: (o + V([0, 0, z]) + d * f).tolist()
    w = Part('bow', 0.0085, 760)
    for s in (-1, 1):
        w.add(
            curve(
                [
                    P(0, 0.0),
                    P(s * 0.16, 0.035),
                    P(s * 0.34, 0.02),
                    P(s * 0.5, -0.07),
                    P(s * 0.58, -0.16),
                    P(s * 0.64, -0.17),
                ],
                [0.021, 0.024, 0.02, 0.015, 0.012, 0.006],
            ),
            'wpL',
            bone,
            0.004,
            0.5,
        )
        w.add(
            curve([P(s * 0.3, 0.03), P(s * 0.36, 0.09)], [0.014, 0.003]), 'wpL', bone, 0.006, 0.5
        ).add(
            curve([P(s * 0.45, -0.03), P(s * 0.53, 0.02)], [0.012, 0.003]), 'wpL', bone, 0.006, 0.5
        )
    w.add(cone(P(-0.05, 0), P(0.05, 0), 0.027, 0.027), 'wpL', lea, 0.004, 0.9)

    def ember(p, n, C, X):
        z = np.abs(p[:, 2] - o[2])
        m = ((np.sin(z * 48) > 0.55) & (z > 0.09) & (z < 0.5)).astype(np.float32)
        X = X.copy()
        X[:, 2] = np.maximum(X[:, 2], m * 0.2)
        return C * (1 - m[:, None] * 0.5), X

    w.paint(ember)
    x = Part('extra', 0.006, 250)  # cuerda, flecha y orbe
    mid = P(0, -0.16)
    sc = [0.5, 0.4, 0.3]
    for s in (-1, 1):

        def st(p, s=s, a=V(P(s * 0.575, -0.155)), bb=V(mid)):
            q = p - a
            l = bb - a
            hh = np.clip((q @ l) / (l @ l), 0, 1)
            return np.linalg.norm(q - hh[:, None] * l, axis=1) - 0.0045

        st.bb = (
            np.minimum(P(s * 0.575, -0.155), mid) - 0.01,
            np.maximum(P(s * 0.575, -0.155), mid) + 0.01,
        )
        x.add(st, 'wpL', sc, 0.0, 0.8, 0, 0.12)
    J2 = dict(J)
    J2['str'] = mid
    A = V([0, 2.6, 0])
    J2['arw'] = A.tolist()
    O_ = V([0, 3.0, 0])
    J2['orb'] = O_.tolist()
    x.add(cone(A, A + V([0, 0, 0.62]), 0.013, 0.013), 'arw', bone, 0.002, 0.8).add(
        cone(A + V([0, 0, 0.62]), A + V([0, 0, 0.74]), 0.036, 0.002, (1, 1, 1)),
        'arw',
        [1, 0.3, 0.1],
        0.002,
        0.4,
        0,
        0.8,
    ).add(box(A + V([0, 0, 0.05]), [0.036, 0.007, 0.06]), 'arw', [0.6, 0.08, 0.05], 0.002, 0.9)
    x.add(ell(O_, [0.09] * 3), 'orb', [1, 0.3, 0.08], 0.002, 0.3, 0, 0.4)

    def fix(W_v, W):
        return W

    st = stumps(
        J,
        dict(
            head=(0.05, 'neck', [0, 1, 0]),
            uaR=(0.045, 'shR', [-1, -0.6, 0]),
            uaL=(0.045, 'shL', [1, -0.6, 0]),
            ulR=(0.05, 'hips', [0, -1, 0]),
            ulL=(0.05, 'hips', [0, -1, 0]),
            spine=(0.075, 'hips', [0, 1, 0]),
        ),
    )
    return J2, [b, hd, m, an, ra, cr, e, w, x] + st


def archer_w(name, v, W, bones, J):
    """pesos a mano: falda repartida entre cadera y piernas, cuerda central al hueso str"""
    i = bones.index
    if name == 'robe':
        low = np.clip((1.02 - v[:, 1]) / 0.45, 0, 1)
        leg = np.array([W[:, i(b)] for b in ('llR', 'llL', 'ftR', 'ftL', 'ulR', 'ulL')]).sum(0)
        t = (low > 0) & (W[:, i('hips')] > 0.4)
        sd = np.clip(v[:, 0] / 0.12 * 0.5 + 0.5, 0, 1)
        k = low * 0.72
        kn = np.clip((0.6 - v[:, 1]) / 0.4, 0, 1) * 0.45
        for s, sw in (('R', 1 - sd), ('L', sd)):
            W[t] *= 1
        h = np.where(t, W[:, i('hips')], 0)
        W[:, i('hips')] -= h
        W[:, i('hips')] += h * (1 - k)
        for s, sw in (('R', 1 - sd), ('L', sd)):
            W[:, i('ul' + s)] += h * k * sw * (1 - kn)
            W[:, i('ll' + s)] += h * k * sw * kn
    if name == 'extra':
        c = V(J['str'])
        z = np.abs(v[:, 2] - c[2]) / 0.575
        t = v[:, 1] < 2
        W[t] = 0
        s = 1 - np.clip(z, 0, 1)
        W[t, i('str')] = s[t]
        W[t, i('wpL')] = 1 - s[t]
    return W


# ============ BRUTE: coloso jorobado
def brute():
    J = joints(
        hips=[0, 0.82, 0],
        spine=[0, 0.95, 0],
        chest=[0, 1.14, 0],
        neck=[0, 1.4, 0.14],
        head=[0, 1.44, 0.22],
        sh=[0.12, 1.4, 0.02],
        ua=[0.38, 1.38, 0.02],
        la=[0.68, 1.08, 0.02],
        ha=[0.98, 0.78, 0.02],
        ul=[0.17, 0.76, 0],
        ll=[0.2, 0.42, 0.02],
        ft=[0.21, 0.1, -0.01],
    )
    sk = [0.20, 0.215, 0.225]
    stone = [0.27, 0.285, 0.30]
    iron = [0.10, 0.085, 0.075]
    rust = [0.2, 0.085, 0.035]
    lea = [0.08, 0.045, 0.03]
    fur = [0.27, 0.23, 0.19]
    b = Part('body', 0.017, 2700)
    b.add(ell([0, 0.84, 0], [0.24, 0.17, 0.19]), 'hips', sk, 0.08).add(
        ell([0, 1.0, 0.05], [0.27, 0.21, 0.23]), 'spine', sk, 0.08
    ).add(ell([0, 1.24, -0.01], [0.36, 0.26, 0.25]), 'chest', sk, 0.1).add(
        ell([0, 1.42, -0.13], [0.28, 0.17, 0.2]), 'chest', sk, 0.1
    )
    for x in (-1, 1):
        b.add(ell([x * 0.15, 1.24, 0.17], [0.17, 0.12, 0.09]), 'chest', sk, 0.05)
    b.add(cone([0, 1.37, 0.06], [0, 1.45, 0.2], 0.12, 0.085), 'neck', sk, 0.06).add(
        ell([0, 1.49, 0.24], [0.085, 0.1, 0.095]), 'head', sk, 0.03
    ).add(box([0, 1.425, 0.3], [0.06, 0.035, 0.04], (0, 0, 0), 0.02), 'head', sk, 0.03)
    for s in 'RL':
        x = -1 if s == 'R' else 1
        g = lambda p: mir(p, s)
        u, l, h = J['ua' + s], J['la' + s], J['ha' + s]
        b.add(
            ell(g([0.36, 1.38, 0.02]), [0.17, 0.16, 0.16]),
            {'ua' + s: 0.75, 'sh' + s: 0.25},
            sk,
            0.08,
        ).add(cone(u, l, 0.125, 0.095), 'ua' + s, sk, 0.06).add(
            cone(L(l, h, 0.0), L(l, h, 0.4), 0.1, 0.135), 'la' + s, sk, 0.05
        ).add(cone(L(l, h, 0.4), h, 0.135, 0.085), 'la' + s, sk, 0.04)
        b.add(cone(J['ul' + s], J['ll' + s], 0.145, 0.1), 'ul' + s, sk, 0.06).add(
            cone(J['ll' + s], J['ft' + s], 0.11, 0.085), 'll' + s, sk, 0.05
        ).add(
            cone([x * 0.21, 0.07, -0.04], [x * 0.24, 0.055, 0.17], 0.09, 0.075, (1.2, 1, 1)),
            'ft' + s,
            sk,
            0.04,
        )
    hd = Part('hands', 0.0105, 1300)
    hand(hd, J, 'R', sk, True, 2.35, 0, None, None, 0.8, 0.034)
    hand(hd, J, 'L', sk, False, 2.35, 0.12)
    hd.displace(lambda p: fbm(p * 22, 2, 5) * 0.006).paint(mottled(7, 0.4, 12)).paint(
        toplight(0.3, 0.5, 1.2, (0.45, 0.46, 0.47))
    )
    b.cut(
        curve(
            [[0, 1.36, 0.27], [0.03, 1.24, 0.27], [-0.03, 1.13, 0.28], [0.02, 1.0, 0.3]],
            [0.018, 0.022, 0.02, 0.012],
        ),
        0.02,
        (0.05, 0.02, 0.012),
    )
    b.displace(lambda p: fbm(p * 9, 3, 5) * 0.02)
    b.paint(mottled(7, 0.4, 6)).paint(cracks(3.6, 0.022, 1.6, 0.3, 21, 0.8)).paint(
        toplight(0.35, 0.9, 1.5, (0.45, 0.46, 0.47))
    )
    r = Part('rock', 0.016, 2050)
    # placas de piedra brutalistas en la joroba, hombros y antebrazos
    rng = np.random.RandomState(4)
    for x, y, z, sx, sy, sz, rx, rz in [
        (0, 1.56, -0.17, 0.14, 0.15, 0.06, -0.5, 0),
        (-0.17, 1.55, -0.12, 0.10, 0.17, 0.055, -0.45, 0.32),
        (0.18, 1.53, -0.14, 0.11, 0.13, 0.055, -0.5, -0.4),
        (0, 1.36, -0.32, 0.16, 0.11, 0.055, -1.15, 0),
        (-0.19, 1.33, -0.27, 0.1, 0.1, 0.05, -1.0, 0.4),
        (0.2, 1.32, -0.27, 0.1, 0.12, 0.05, -1.0, -0.35),
        (0.0, 1.17, -0.32, 0.13, 0.08, 0.045, -1.45, 0.1),
    ]:
        r.add(box([x, y, z], [sx, sy, sz], (rx, 0, rz), 0.012), 'chest', stone, 0.004, 0.85)
    for s in 'RL':
        x = -1 if s == 'R' else 1
        g = lambda p: mir(p, s)
        l, h = J['la' + s], J['ha' + s]
        for (px, py, pz), hs, rz in [
            ((0.42, 1.5, 0.02), (0.13, 0.045, 0.14), -0.35),
            ((0.52, 1.4, 0.0), (0.11, 0.04, 0.125), -0.75),
            ((0.36, 1.6, -0.02), (0.07, 0.09, 0.05), -0.25),
        ]:
            r.add(
                box(g([px, py, pz]), hs, (0, 0, x * rz), 0.012),
                {'ua' + s: 0.7, 'sh' + s: 0.3},
                stone,
                0.004,
                0.85,
            )
        c = V(L(l, h, 0.45))
        r.add(
            box(
                (c + V([x * 0.075, 0.075, 0])).tolist(),
                [0.16, 0.04, 0.1],
                (0, 0, -x * 0.785),
                0.012,
            ),
            'la' + s,
            stone,
            0.004,
            0.85,
        )
        r.add(
            box([x * 0.21, 0.43, 0.125], [0.075, 0.09, 0.035], (0.1, 0, 0), 0.012),
            'll' + s,
            stone,
            0.004,
            0.85,
        )
    r.displace(lambda p: np.round(fbm(p * 7, 2, 8) * 3) / 3 * 0.014)
    r.paint(mottled(9, 0.5, 9)).paint(cracks(4.6, 0.016, 9, -9, 31, 0.6)).paint(
        toplight(0.45, 0.9, 1.6, (0.62, 0.63, 0.63))
    )
    m = Part('metal', 0.013, 1050)
    m.add(ell([0, 1.52, 0.235], [0.112, 0.115, 0.125]), 'head', iron, 0.01, 0.4, 0.8).cut(
        box([0, 1.36, 0.24], [0.2, 0.07, 0.2]), 0.004
    ).cut(box([0, 1.475, 0.36], [0.07, 0.017, 0.05]), 0.003, (0.01, 0.01, 0.01)).cut(
        box([0, 1.44, 0.37], [0.015, 0.05, 0.04]), 0.003, (0.01, 0.01, 0.01)
    )
    m.add(
        box([0, 1.6, 0.23], [0.014, 0.05, 0.11], (0.1, 0, 0), 0.006), 'head', rust, 0.01, 0.5, 0.7
    ).add(
        torus([0, 1.515, 0.235], 0.115, 0.012, (0, 0, 0), (0.98, 1.3, 1.1)),
        'head',
        rust,
        0.006,
        0.5,
        0.6,
    )
    for s in (-1, 1):
        m.add(
            curve(
                [[s * 0.1, 1.56, 0.23], [s * 0.17, 1.58, 0.25], [s * 0.2, 1.66, 0.29]],
                [0.03, 0.024, 0.004],
            ),
            'head',
            [0.42, 0.38, 0.3],
            0.008,
            0.6,
        )
    m.add(
        torus([0, 0.86, 0.01], 0.225, 0.035, (0.05, 0, 0), (1.08, 1.5, 0.88)),
        'hips',
        iron,
        0.01,
        0.5,
        0.6,
    ).add(box([0, 0.86, 0.225], [0.07, 0.06, 0.02], (0, 0, 0), 0.01), 'hips', rust, 0.006, 0.5, 0.7)
    for x, w, y1, z, bn in [
        (0, 0.11, 0.4, 0.21, 'hips'),
        (-0.14, 0.08, 0.5, 0.17, 'ulR'),
        (0.14, 0.08, 0.46, 0.17, 'ulL'),
        (0, 0.17, 0.38, -0.2, 'hips'),
    ]:
        m.add(
            cone([x, 0.83, z], [x * 1.1, y1, z * 1.12], w, w * 0.6, (1, 1, 0.25)),
            {'hips': 0.6, bn: 0.4},
            lea,
            0.01,
            0.95,
        )
    for s in 'RL':
        l, h = J['la' + s], J['ha' + s]
        m.add(
            torus(L(l, h, 0.86), 0.098, 0.022, (0, 0, -0.785 if s == 'R' else 0.785), (1, 1.5, 1)),
            'la' + s,
            iron,
            0.006,
            0.45,
            0.8,
        )
    m.add(
        curve(
            [[-0.32, 1.42, 0.17], [-0.1, 1.2, 0.285], [0.12, 1.02, 0.3], [0.25, 0.9, 0.2]],
            [0.026] * 4,
            (1, 1, 0.6),
        ),
        {'chest': 0.7, 'spine': 0.3},
        iron,
        0.004,
        0.5,
        0.7,
    )
    m.paint(mottled(3, 0.5, 12)).paint(toplight(0.3, 1.0, 1.6, (0.5, 0.5, 0.5)))
    e = Part('eyes', 0.007, 60)
    for x in (-0.038, 0.038):
        e.add(
            ell([x, 1.478, 0.322], [0.026, 0.015, 0.016]), 'head', [1, 0.25, 0.05], 0.001, 0.4, 0, 1
        )
    w = Part('weapon', 0.0145, 640)
    o, d = sock(J, 'R')
    P = lambda z, f=0, sd=0: (o + V([0, 0, z]) + d * f + V([0.7071, -0.7071, 0]) * sd).tolist()
    w.add(cone(P(-0.32), P(0.78), 0.034, 0.032), 'wpR', [0.09, 0.055, 0.035], 0.004, 0.85).add(
        box(P(0.8), [0.22, 0.13, 0.145], (0, 0, np.pi / 4), 0.02), 'wpR', stone, 0.01, 0.85
    )
    for f in (-0.15, 0.15):
        w.add(
            box(P(0.8, f), [0.025, 0.143, 0.158], (0, 0, np.pi / 4), 0.006),
            'wpR',
            iron,
            0.004,
            0.45,
            0.8,
        )
    for f in (-0.24, 0.24):
        for a in (-1, 1):
            for z in (0.72, 0.88):
                w.add(
                    cone(P(z, f * 0.85, a * 0.06), P(z, f * 1.22, a * 0.06), 0.032, 0.004),
                    'wpR',
                    iron,
                    0.004,
                    0.4,
                    0.8,
                )
    w.add(cone(P(-0.32), P(-0.4), 0.045, 0.02), 'wpR', iron, 0.01, 0.45, 0.8).displace(
        lambda p: np.round(fbm(p * 9, 2, 8) * 3) / 3 * 0.012
    )
    w.paint(mottled(4, 0.5, 10)).paint(
        cracks(5.2, 0.035, 9, -9, 14, 0.45, mask=lambda p, n: p[:, 2] > 0.6)
    ).paint(lambda p, n, C, X: (C * 1.25, X))
    st = stumps(
        J,
        dict(
            head=(0.075, 'neck', [0, 0.6, 0.8]),
            uaR=(0.1, 'shR', [-1, -0.5, 0]),
            uaL=(0.1, 'shL', [1, -0.5, 0]),
            ulR=(0.11, 'hips', [0, -1, 0]),
            ulL=(0.11, 'hips', [0, -1, 0]),
        ),
    )
    # variantes: costra de hielo con carámbanos · musgo, setas y raíces
    ic = Part('ice', 0.0135, 900)
    ice = [0.42, 0.60, 0.74]
    for x, y, z, l in [
        (-0.3, 1.62, -0.1, 0.2),
        (-0.18, 1.70, -0.2, 0.27),
        (0.02, 1.72, -0.22, 0.32),
        (0.2, 1.68, -0.17, 0.24),
        (0.33, 1.6, -0.08, 0.18),
        (-0.08, 1.5, -0.36, 0.2),
        (0.13, 1.47, -0.36, 0.22),
    ]:
        ic.add(
            cone(
                [x * 0.8, y - 0.12, z * 0.8],
                [x * 1.25, y + l * 0.72, z * 1.35 - 0.03],
                0.052,
                0.003,
                (1, 1, 0.8),
            ),
            'chest',
            ice,
            0.012,
            0.22,
        )
    for s in (-1, 1):
        bn = 'uaR' if s < 0 else 'uaL'
        for dx, l in ((0.0, 0.2), (0.1, 0.16), (0.19, 0.12)):
            ic.add(
                cone(
                    [s * (0.42 + dx), 1.5 - dx * 0.6, 0.02],
                    [s * (0.5 + dx * 1.5), 1.5 - dx * 0.6 + l, 0.0],
                    0.042,
                    0.003,
                ),
                bn,
                ice,
                0.012,
                0.22,
            )
    for x in (-0.06, 0, 0.06):
        ic.add(
            cone([x, 1.4, 0.33], [x * 1.1, 1.25 - 0.03 * (x == 0), 0.35], 0.022, 0.002),
            'head',
            ice,
            0.01,
            0.2,
        )
    ic.displace(lambda p: np.round(fbm(p * 8, 2, 8) * 3) / 3 * 0.01).paint(
        lambda p, n, C, X: (C * (1 + 0.5 * fbm(p * 14, 2, 3))[:, None], X)
    )
    mo = Part('moss', 0.0135, 1000)
    mg = [0.11, 0.16, 0.05]
    for x, y, z, sx, sz in [
        (0, 1.70, -0.17, 0.17, 0.1),
        (-0.2, 1.68, -0.12, 0.11, 0.08),
        (0.2, 1.65, -0.14, 0.12, 0.08),
        (0, 1.46, -0.36, 0.16, 0.05),
    ]:
        mo.add(ell([x, y, z], [sx, 0.045, sz]), 'chest', mg, 0.05, 1)
    for s in (-1, 1):
        mo.add(
            ell([s * 0.46, 1.56, 0.02], [0.14, 0.04, 0.13], (0, 0, -s * 0.35)),
            'uaR' if s < 0 else 'uaL',
            mg,
            0.04,
            1,
        ).add(
            curve(
                [
                    [s * 0.4, 1.5, 0.12],
                    [s * 0.36, 1.3, 0.2],
                    [s * 0.4, 1.12, 0.17],
                    [s * 0.37, 1.0, 0.2],
                ],
                [0.02, 0.016, 0.013, 0.004],
            ),
            {'chest': 0.7, ('uaR' if s < 0 else 'uaL'): 0.3},
            [0.16, 0.10, 0.05],
            0.01,
            0.9,
        )
    for x, y, z, q in [
        (-0.1, 1.74, -0.13, 0.05),
        (0.06, 1.75, -0.2, 0.065),
        (0.16, 1.71, -0.1, 0.04),
        (-0.24, 1.71, -0.14, 0.045),
    ]:
        mo.add(
            cone([x, y - 0.03, z], [x * 1.05, y + q, z], 0.012, 0.009),
            'chest',
            [0.6, 0.55, 0.42],
            0.003,
            0.8,
        ).add(
            ell([x * 1.05, y + q, z], [q * 0.75, q * 0.42, q * 0.75]),
            'chest',
            [0.42, 0.13, 0.07],
            0.004,
            0.6,
        )
    mo.displace(lambda p: fbm(p * 38, 2, 4) * 0.016 * (1)).paint(mottled(6, 0.7, 18)).paint(
        toplight(0.3, 0.9, 1.7, (0.35, 0.42, 0.2))
    )
    return J, [b, hd, r, m, ic, mo, e, w] + st


# ============ HUSKARL: guardia del túmulo, cota de malla, lanza larga y escudo redondo
def huskarl():
    J = joints(
        hips=[0, 1.0, 0],
        spine=[0, 1.12, 0],
        chest=[0, 1.33, 0],
        neck=[0, 1.6, 0.005],
        head=[0, 1.69, 0.02],
        sh=[0.06, 1.53, 0],
        ua=[0.225, 1.52, 0],
        la=[0.435, 1.29, 0],
        ha=[0.625, 1.08, 0],
        ul=[0.11, 0.95, 0],
        ll=[0.125, 0.52, 0.01],
        ft=[0.13, 0.09, -0.01],
    )
    sk = [0.40, 0.43, 0.40]
    mail = [0.155, 0.165, 0.18]
    lea = [0.12, 0.065, 0.035]
    iron = [0.30, 0.31, 0.33]
    gold = [0.42, 0.27, 0.10]
    fur = [0.30, 0.25, 0.20]
    hair = [0.36, 0.17, 0.07]
    wood = [0.16, 0.095, 0.05]
    bone = [0.66, 0.6, 0.46]
    cloth = [0.10, 0.13, 0.17]
    b = Part('body', 0.0118, 2650)
    b.add(ell([0, 1.0, 0], [0.165, 0.12, 0.125]), 'hips', mail, 0.05, 0.55, 0.7).add(
        ell([0, 1.16, 0.0], [0.155, 0.15, 0.12]), 'spine', mail, 0.06, 0.55, 0.7
    ).add(ell([0, 1.39, -0.005], [0.205, 0.19, 0.145]), 'chest', mail, 0.07, 0.55, 0.7)
    b.add(
        skirt(0.16, 0.235, 1.02, 0.60, 0.016, 2.1, 0.82, 0.05, 0.4), 'hips', mail, 0.02, 0.6, 0.65
    ).add(cone(J['neck'], J['head'], 0.058, 0.056), 'neck', sk, 0.04, 0.7)
    b.add(ell([0, 1.785, 0.015], [0.08, 0.105, 0.1]), 'head', sk, 0.02, 0.7).add(
        box([0, 1.70, 0.055], [0.052, 0.034, 0.045], (0.1, 0, 0), 0.02), 'head', sk, 0.03, 0.7
    ).add(cone([0, 1.79, 0.105], [0, 1.752, 0.128], 0.012, 0.017), 'head', sk, 0.012, 0.7)
    for s in 'RL':
        x = -1 if s == 'R' else 1
        g = lambda p: mir(p, s)
        u, l, h = J['ua' + s], J['la' + s], J['ha' + s]
        b.add(cone(J['sh' + s], u, 0.07, 0.078), 'sh' + s, mail, 0.05, 0.55, 0.7).add(
            cone(u, L(u, l, 0.62), 0.078, 0.070), 'ua' + s, mail, 0.04, 0.55, 0.7
        ).add(cone(L(u, l, 0.55), l, 0.052, 0.045), 'ua' + s, sk, 0.012, 0.7)
        b.add(cone(l, L(l, h, 0.42), 0.046, 0.052), 'la' + s, lea, 0.02, 0.75).add(
            cone(L(l, h, 0.42), h, 0.052, 0.031), 'la' + s, lea, 0.02, 0.75
        )
        b.add(cone(J['ul' + s], J['ll' + s], 0.085, 0.058), 'ul' + s, cloth, 0.03, 0.95).add(
            cone(J['ll' + s], L(J['ll' + s], J['ft' + s], 0.4), 0.055, 0.062),
            'll' + s,
            lea,
            0.02,
            0.8,
        ).add(
            cone(L(J['ll' + s], J['ft' + s], 0.4), J['ft' + s], 0.062, 0.042),
            'll' + s,
            lea,
            0.02,
            0.8,
        )
        b.add(
            cone([x * 0.13, 0.058, -0.045], [x * 0.148, 0.042, 0.15], 0.046, 0.036, (1.15, 1, 1)),
            'ft' + s,
            lea,
            0.03,
            0.8,
        )
        b.cut(ell([x * 0.034, 1.795, 0.113], [0.022, 0.014, 0.03]), 0.008, (0.02, 0.015, 0.015))

    # anillas de la malla y vendas de pierna
    def rings(p, n, C, X):
        m = X[:, 1] > 0.4
        u = np.sin(p[:, 1] * 330) * np.sin(
            (np.arctan2(p[:, 0], p[:, 2]) * 0.16 + p[:, 0] * 0.5) * 420
        )
        return np.where(m[:, None], C * (1 + 0.55 * u[:, None]).clip(0.35, 1.6), C), X

    def wraps(p, n, C, X):
        m = (p[:, 1] < 0.47) & (p[:, 1] > 0.1)
        u = np.clip(np.sin(p[:, 1] * 150 + p[:, 0] * 40), -1, 0.2)[:, None] * 0.5
        return np.where(m[:, None], C * (1.1 + u), C), X

    b.displace(lambda p: fbm(p * 18, 2, 5) * 0.006).paint(rings).paint(wraps).paint(
        mottled(7, 0.35, 14)
    ).paint(toplight(0.3))
    hd = Part('hands', 0.0058, 1150)
    hand(hd, J, 'R', sk, True, 1.18, 0, None, None, 0.7, 0.0165)
    hand(hd, J, 'L', sk, True, 1.18, 0, None, None, 0.7, 0.016)
    hd.displace(lambda p: fbm(p * 60, 2, 3) * 0.0015).paint(mottled(7, 0.4, 30))
    # yelmo con antifaz, carrilleras, hombreras de láminas, cinturón
    m = Part('metal', 0.0098, 1500)
    m.add(ell([0, 1.825, 0.005], [0.1, 0.115, 0.118]), 'head', iron, 0.01, 0.35, 0.9).cut(
        ell([0, 1.81, 0.0], [0.086, 0.105, 0.103]), 0.004
    ).cut(box([0, 1.68, 0.02], [0.2, 0.085, 0.2]), 0.004)
    m.add(
        torus([0, 1.775, 0.006], 0.103, 0.0105, (0, 0, 0), (0.96, 1.2, 1.1)),
        'head',
        gold,
        0.004,
        0.4,
        0.9,
    ).add(
        curve(
            [[0, 1.77, 0.118], [0, 1.88, 0.095], [0, 1.945, 0.0], [0, 1.87, -0.105]], [0.012] * 4
        ),
        'head',
        gold,
        0.004,
        0.4,
        0.9,
    )
    for x in (-0.036, 0.036):
        m.add(
            torus([x, 1.785, 0.108], 0.026, 0.0065, (np.pi / 2 - 0.15, 0, 0), (1.05, 1, 1)),
            'head',
            gold,
            0.003,
            0.4,
            0.9,
        )
    m.add(
        box([0, 1.752, 0.13], [0.0085, 0.04, 0.008], (0.12, 0, 0), 0.004),
        'head',
        gold,
        0.004,
        0.4,
        0.9,
    )
    for x in (-1, 1):
        m.add(
            box([x * 0.082, 1.715, 0.045], [0.007, 0.055, 0.036], (0.1, x * 0.35, x * 0.1), 0.005),
            'head',
            iron,
            0.006,
            0.4,
            0.85,
        )
    for s in 'RL':
        x = -1 if s == 'R' else 1
        for k, (dx, dy, rr) in enumerate(
            [(0.0, 0.0, 0.112), (0.05, -0.045, 0.1), (0.095, -0.095, 0.088)]
        ):
            c = [x * (0.225 + dx), 1.555 + dy, 0]
            m.add(
                ell(c, [rr, rr * 0.55, rr * 1.02], (0, 0, -x * (0.45 + 0.18 * k))),
                'ua' + s,
                iron if k != 1 else [0.22, 0.23, 0.25],
                0.003,
                0.38,
                0.9,
            ).cut(
                ell(
                    [c[0] - x * 0.014, c[1] - 0.024, 0],
                    [rr * 0.93, rr * 0.55, rr * 0.95],
                    (0, 0, -x * (0.45 + 0.18 * k)),
                ),
                0.003,
            )
        for t in (0.3, 0.78):
            m.add(
                torus(
                    L(J['la' + s], J['ha' + s], t),
                    0.05 if t < 0.5 else 0.043,
                    0.0085,
                    (0, 0, -x * 0.735),
                ),
                'la' + s,
                gold,
                0.003,
                0.4,
                0.9,
            )
    m.add(
        torus([0, 1.055, 0], 0.158, 0.02, (0, 0, 0), (1.04, 1.35, 0.82)),
        'hips',
        lea,
        0.004,
        0.7,
        0.1,
    ).add(ell([0, 1.055, 0.132], [0.045, 0.045, 0.016]), 'hips', gold, 0.004, 0.4, 0.9)
    m.paint(mottled(3, 0.45, 16)).paint(toplight(0.3, 1.2, 1.9, (0.6, 0.6, 0.6)))
    # piel de lobo sobre un hombro, barba trenzada, cola de caballo del yelmo, faldón
    c = Part('fur', 0.0125, 1500)
    rng = np.random.RandomState(7)
    for i in range(20):
        a = i / 20 * 2 * np.pi
        x, z = np.sin(a), np.cos(a)
        r = 0.17 + 0.055 * abs(x)
        ln = 0.10 + 0.05 * (i % 3)
        bn = {'chest': 0.6, ('shL' if x > 0 else 'shR'): 0.4} if abs(x) > 0.35 else 'chest'
        c.add(
            curve(
                [
                    [x * 0.1, 1.63, z * 0.1],
                    [x * r, 1.605, z * 0.145],
                    [x * (r + 0.05), 1.605 - ln, z * 0.185],
                ],
                [0.036, 0.042, 0.006],
            ),
            bn,
            fur,
            0.02,
            0.98,
        )
    c.add(
        cone([0.05, 1.56, -0.14], [0.02, 0.82, -0.23], 0.17, 0.13, (1.05, 1, 0.24)),
        {'chest': 0.65, 'hips': 0.35},
        [0.17, 0.055, 0.045],
        0.03,
        0.98,
    )
    c.displace(lambda p: fbm(p * V([40, 12, 40]), 2, 6) * 0.014).paint(mottled(6, 0.5, 16)).paint(
        toplight(0.35, 1.3, 1.8, (0.55, 0.5, 0.42))
    )
    h = Part('hair', 0.0095, 1000)
    for a in (-1, 0, 1):
        h.add(
            curve(
                [
                    [a * 0.035, 1.705, 0.085],
                    [a * 0.045, 1.62, 0.13],
                    [a * 0.028, 1.53 - 0.02 * (a == 0), 0.155],
                    [a * 0.02, 1.45 - 0.03 * (a == 0), 0.15],
                ],
                [0.026, 0.026, 0.02, 0.006],
            ),
            {'head': 0.8, 'neck': 0.2},
            hair,
            0.008,
            0.85,
        )
    for y in (1.6, 1.52):
        h.add(torus([0, y, 0.142], 0.022, 0.007), 'head', gold, 0.003, 0.4, 0.9)
    for a in range(5):
        h.add(
            curve(
                [
                    [(a - 2) * 0.014, 1.93, -0.02],
                    [(a - 2) * 0.02, 1.95, -0.12],
                    [(a - 2) * 0.03, 1.8, -0.2],
                    [(a - 2) * 0.036, 1.6 - 0.03 * (a % 2), -0.2],
                ],
                [0.02, 0.022, 0.02, 0.004],
            ),
            {'head': 0.7, 'neck': 0.3},
            hair,
            0.006,
            0.9,
        )
    h.displace(lambda p: fbm(p * V([60, 10, 60]), 2, 4) * 0.008).paint(mottled(3, 0.6, 20)).paint(
        toplight(0.3)
    )
    # variante: yelmo de jabalí (colmillos y cresta) en vez de cola de caballo
    bo = Part('boar', 0.0095, 560)
    for a in range(7):
        t = a / 6
        y = 1.95 - 0.1 * (t - 0.35) ** 2 * 4
        z = 0.1 - 0.24 * t
        bo.add(
            cone(
                [0, y - 0.03, z],
                [0, y + 0.075 - 0.03 * abs(t - 0.4), z - 0.035],
                0.017,
                0.004,
                (0.7, 1, 1),
            ),
            'head',
            [0.09, 0.075, 0.065],
            0.008,
            0.9,
        )
    for x in (-1, 1):
        bo.add(
            curve(
                [[x * 0.05, 1.70, 0.1], [x * 0.088, 1.70, 0.14], [x * 0.1, 1.76, 0.17]],
                [0.013, 0.012, 0.003],
            ),
            'head',
            bone,
            0.003,
            0.5,
        ).add(
            cone([x * 0.07, 1.9, 0.0], [x * 0.11, 1.965, -0.015], 0.024, 0.006, (1, 1, 0.55)),
            'head',
            iron,
            0.006,
            0.4,
            0.85,
        )
    for a in (-1, 0, 1):
        bo.add(
            curve(
                [[a * 0.035, 1.705, 0.085], [a * 0.05, 1.61, 0.12], [a * 0.045, 1.53, 0.12]],
                [0.026, 0.022, 0.005],
            ),
            {'head': 0.8, 'neck': 0.2},
            [0.34, 0.33, 0.31],
            0.008,
            0.9,
        )
    bo.paint(mottled(3, 0.5, 20)).paint(toplight(0.3))
    e = Part('eyes', 0.005, 72)
    for x in (-0.034, 0.034):
        e.add(
            ell([x, 1.793, 0.103], [0.018, 0.012, 0.012]), 'head', [1, 0.25, 0.05], 0.001, 0.4, 0, 1
        )
    # lanza de hoja ancha
    o, d = sock(J, 'R')
    P = lambda z, f=0, sd=0: (o + V([0, 0, z]) + d * f + V([0.7071, -0.7071, 0]) * sd).tolist()
    ang = float(np.arctan2(d[1], d[0]))
    w = Part('weapon', 0.0085, 760)
    w.add(cone(P(-0.85), P(1.0), 0.0155, 0.0155), 'wpR', wood, 0.003, 0.8).add(
        cone(P(-0.85), P(-0.98), 0.018, 0.003), 'wpR', iron, 0.004, 0.4, 0.9
    ).add(cone(P(0.93), P(1.08), 0.023, 0.017), 'wpR', iron, 0.004, 0.4, 0.9)
    w.add(cone(P(1.08), P(1.18), 0.012, 0.048, (1, 1, 1)), 'wpR', iron, 0.004, 0.35, 0.9).add(
        cone(P(1.18), P(1.46), 0.048, 0.002), 'wpR', iron, 0.004, 0.32, 0.9
    )
    q = V([0.7071, -0.7071, 0])
    w.cut(
        box((o + V([0, 0, 1.27]) + q * 0.044).tolist(), [0.1, 0.035, 0.22], (0, 0, ang), 0.002),
        0.003,
    ).cut(
        box((o + V([0, 0, 1.27]) - q * 0.044).tolist(), [0.1, 0.035, 0.22], (0, 0, ang), 0.002),
        0.003,
    )
    for s in (-1, 1):
        w.add(
            curve(
                [P(1.02, s * 0.015), P(1.05, s * 0.07), P(1.10, s * 0.075)], [0.009, 0.007, 0.003]
            ),
            'wpR',
            gold,
            0.002,
            0.4,
            0.9,
        )
    for a in range(4):
        w.add(
            curve(
                [
                    P(0.95, 0.012 * (a - 1.5)),
                    (V(P(0.93, 0.02 * (a - 1.5))) + V([0, -0.09, 0])).tolist(),
                    (V(P(0.9, 0.03 * (a - 1.5))) + V([0, -0.17, 0])).tolist(),
                ],
                [0.01, 0.011, 0.003],
            ),
            'wpR',
            [0.25, 0.05, 0.04],
            0.003,
            0.95,
        )

    def edge(p, n, C, X):
        z = p[:, 2] - o[2]
        m = np.clip((np.abs((p - o) @ d) - 0.022) / 0.02, 0, 1) * (z > 1.12)
        X = X.copy()
        X[:, 2] = np.maximum(X[:, 2], m * 0.22)
        return C, X

    w.paint(mottled(8, 0.5, 20)).paint(edge)
    # escudo redondo: tablas, borde, umbo, runas de brasa. Normal +Z
    c0 = V(L(J['laL'], J['haL'], 0.75)) + V([0, 0, 0.075])
    sh = Part('shield', 0.0125, 1500)
    cx = c0.tolist()
    sh.add(ell(cx, [0.45, 0.45, 0.075]), 'shd', [0.20, 0.09, 0.06], 0.003, 0.8).cut(
        ell((c0 - V([0, 0, 0.028])).tolist(), [0.435, 0.435, 0.07]), 0.004, (0.13, 0.08, 0.045)
    )
    sh.add(torus(cx, 0.437, 0.017, (np.pi / 2, 0, 0)), 'shd', iron, 0.004, 0.4, 0.9).add(
        ell((c0 + V([0, 0, 0.05])).tolist(), [0.095, 0.095, 0.07]), 'shd', iron, 0.006, 0.35, 0.9
    ).add(
        torus((c0 + V([0, 0, 0.062])).tolist(), 0.1, 0.012, (np.pi / 2, 0, 0)),
        'shd',
        gold,
        0.004,
        0.4,
        0.9,
    )
    for a in range(8):
        t = a / 8 * 2 * np.pi
        p0 = c0 + V([np.cos(t) * 0.41, np.sin(t) * 0.41, 0.022])
        sh.add(ell(p0.tolist(), [0.019, 0.019, 0.014]), 'shd', gold, 0.003, 0.4, 0.9)
    for y in (-0.0,):
        sh.add(
            cone(
                (c0 + V([-0.1, y, -0.045])).tolist(),
                (c0 + V([0.1, y, -0.045])).tolist(),
                0.016,
                0.016,
            ),
            'shd',
            lea,
            0.003,
            0.8,
        )
    for A, B_, r in [((0.24, 0.26), (0.40, 0.10), 0.03), ((-0.3, -0.2), (-0.18, -0.36), 0.024)]:
        sh.cut(
            cone(
                (c0 + V([A[0], A[1], 0.06])).tolist(),
                (c0 + V([B_[0], B_[1], 0.06])).tolist(),
                r * 0.6,
                r * 0.35,
            ),
            0.003,
            (0.32, 0.22, 0.12),
        )

    def paintS(p, n, C, X):
        q = p - c0
        r = np.hypot(q[:, 0], q[:, 1])
        a = np.arctan2(q[:, 1], q[:, 0])
        f = (n[:, 2] > 0.3) & (X[:, 1] < 0.2)
        wed = np.sin(a * 4 + r * 5) > 0
        C = np.where((f & wed)[:, None], V([0.30, 0.275, 0.23]), C)
        pl = np.abs(((q[:, 0] / 0.098) % 1) - 0.5) * 2
        C = np.where(f[:, None], C * (0.55 + 0.45 * np.clip((1 - pl) * 9, 0, 1))[:, None], C)
        g = (
            f
            & (np.abs(r - 0.27) < 0.028)
            & (np.sin(a * 24) > 0.1)
            & (np.sin(a * 24 + r * 120) > -0.35)
        )
        X = X.copy()
        X[:, 2] = np.where(g, 0.35, X[:, 2])
        return C, X

    sh.displace(lambda p: fbm(p * V([60, 9, 30]), 2, 3) * 0.004).paint(paintS).paint(
        mottled(5, 0.45, 16)
    )
    st = stumps(
        J,
        dict(
            head=(0.05, 'neck', [0, 1, 0]),
            uaR=(0.055, 'shR', [-1, -0.6, 0]),
            uaL=(0.055, 'shL', [1, -0.6, 0]),
            ulR=(0.07, 'hips', [0, -1, 0]),
            ulL=(0.07, 'hips', [0, -1, 0]),
            spine=(0.09, 'hips', [0, 1, 0]),
        ),
    )
    return J, [b, hd, m, c, h, bo, e, w, sh] + st


def huskarl_w(name, v, W, bones, J):
    """faldón de malla repartido entre cadera y muslos"""
    if name == 'body':
        i = bones.index
        low = np.clip((0.98 - v[:, 1]) / 0.4, 0, 1) * 0.6
        t = (v[:, 1] > 0.56) & (np.hypot(v[:, 0], v[:, 2] / 0.82) > 0.15)
        sd = np.clip(v[:, 0] / 0.14 * 0.5 + 0.5, 0, 1)
        h = np.where(t, W[:, i('hips')] * low, 0)
        W[:, i('hips')] -= h
        W[:, i('ulR')] += h * (1 - sd)
        W[:, i('ulL')] += h * sd
    return W


if __name__ == '__main__':
    out = os.path.join(ROOT, 'src/data/enemies-data.js')
    cur = {}
    if os.path.exists(out):
        cur = json.loads(open(out).read().split('=', 1)[1].rstrip().rstrip(';'))
    for t in sys.argv[1:] or ['melee', 'archer', 'brute', 'huskarl']:
        J, parts = dict(melee=melee, archer=archer, brute=brute, huskarl=huskarl)[t]()
        bones = (
            list(BASE)
            + dict(
                melee=['wpR'],
                archer=['wpL', 'str', 'arw', 'orb'],
                brute=['wpR'],
                huskarl=['wpR', 'shd'],
            )[t]
        )
        WF = dict(archer=archer_w, huskarl=huskarl_w).get(t)
        if WF:
            for p in parts:

                def wrap(bs, p=p, mesh=p.mesh, WF=WF):
                    v, n, f, W, C, X = mesh(bs)
                    return v, n, f, WF(p.name, v, W, bs, J), C, X

                p.mesh = wrap
        tmp = '/tmp/enemy_%s.js' % t
        print('==', t)
        export(parts, bones, tmp, 'X')
        d = json.loads(open(tmp).read().split('=', 1)[1].rstrip().rstrip(';'))
        cur[t] = dict(rest={k: v for k, v in J.items()}, **d)
        os.remove(tmp)
    cur = {k: cur[k] for k in ('melee', 'archer', 'brute', 'huskarl') if k in cur}
    open(out, 'w').write('export const ENEMIES=' + json.dumps(cur, separators=(',', ':')) + ';\n')
    print(os.path.getsize(out) // 1024, 'KB')
