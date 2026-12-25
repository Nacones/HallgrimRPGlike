"""Pelo, barbas y trenzas: mechones que nacen del cuero cabelludo y siguen el peinado de cada campeón."""

import numpy as np
from scipy.spatial import cKDTree

from piezas import curva, unit

# altura de la línea del pelo sobre los ojos según el ángulo (0 = frente, pi = nuca)
LINEA = np.array([[0, 0.064], [0.45, 0.066], [0.80, 0.056], [1.10, 0.030], [1.32, -0.006], [1.48, 0.012], [1.75, 0.020], [2.05, -0.022], [2.5, -0.066], [3.15, -0.078]])

ESTILO = {
    "guerrero": dict(raiz=0.9, n=190, largo=0.20),
    "cazador": dict(raiz=0.9, n=330, largo=0.46),
    "sacerdote": dict(raiz=0.16, n=0, largo=0),
    "brujo": dict(raiz=0.92, n=300, largo=0.52),
    "picaro": dict(raiz=0.95, n=300, largo=0.2),
    "mago": dict(raiz=0.8, n=300, largo=0.2),
}


def campo(P, cen):
    """metros por encima de la línea del pelo; negativo fuera"""
    x, y, z = P[:, 0], P[:, 1] - cen[1], P[:, 2] - (cen[2] - 0.085)
    a = np.arctan2(np.abs(x), z)
    f = y - np.interp(a, LINEA[:, 0], LINEA[:, 1])
    return np.where(y < -0.10, -0.05, f)


def cresta(P, cen):
    """franja central sin rapar"""
    return 0.056 - np.abs(P[:, 0]) - 0.35 * np.maximum(0, cen[1] + 0.035 - P[:, 1])


class Cabeza:
    def __init__(s, V, caras, ojos, J):
        s.V, s.J = V, J
        T = np.concatenate([caras[:, [0, 1, 2]], caras[:, [0, 2, 3]]]).astype(int)
        s.cen = ojos[:, :3].mean(0)
        s.C = np.array([0, s.cen[1] + 0.035, s.cen[2] - 0.085])
        N = np.zeros_like(V, dtype=float)
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        for k in range(3):
            np.add.at(N, T[:, k], fn)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
        s.N, s.T = N, T
        # superficie densa de cabeza, cuello y hombros para no atravesarla
        q = T[(V[T][:, :, 1].max(1) > s.cen[1] - 0.55) & (np.abs(V[T][:, :, 0]).max(1) < 0.32)]
        b = np.array([[1, 1, 1], [2, 0.5, 0.5], [0.5, 2, 0.5], [0.5, 0.5, 2]]) / 3
        s.S = np.concatenate([(V[q] * k[None, :, None]).sum(1) for k in b])
        s.SN = np.concatenate([(N[q] * k[None, :, None]).sum(1) for k in b])
        s.SN /= np.linalg.norm(s.SN, axis=1, keepdims=True)
        s.k = cKDTree(s.S)

    def fuera(s, p, m):
        """empuja un punto hasta quedar a `m` de la piel"""
        d, i = s.k.query(p, 4)
        w = 1 / (d + 1e-4)
        w /= w.sum()
        n = unit((s.SN[i] * w[:, None]).sum(0))
        h = ((p - s.S[i]) * s.SN[i]).sum(1) @ w
        return (p + n * (m - h) if h < m else p), n

    def raices(s, n, zona, rng):
        """puntos repartidos por igual en la zona"""
        t = s.T[(zona(s.V)[s.T].min(1) > 0)]
        a = np.linalg.norm(np.cross(s.V[t[:, 1]] - s.V[t[:, 0]], s.V[t[:, 2]] - s.V[t[:, 0]]), axis=1)
        i = rng.choice(len(t), n * 14, p=a / a.sum())
        r1, r2 = np.sqrt(rng.random(len(i))), rng.random(len(i))
        b = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)[:, :, None]
        P, N = (s.V[t[i]] * b).sum(1), (s.N[t[i]] * b).sum(1)
        ok = [0]
        d = np.linalg.norm(P - P[0], axis=1)
        while len(ok) < min(n, len(P)):
            j = d.argmax()
            ok.append(j)
            d = np.minimum(d, np.linalg.norm(P - P[j], axis=1))
        return P[ok], N[ok] / np.linalg.norm(N[ok], axis=1, keepdims=True)


def cinta(pts, nor, ancho, rng, alto=0.35, punta=0.15):
    """mechón: cinta abombada que se afina hacia la punta"""
    n = len(pts)
    T = np.gradient(pts, axis=0)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    L = np.cross(T, nor)
    L /= np.maximum(np.linalg.norm(L, axis=1, keepdims=True), 1e-9)
    B = np.cross(L, T)
    t = np.linspace(0, 1, n)
    w = ancho * (0.55 + 0.45 * np.minimum(1, t * 5)) * np.where(t > 0.55, 1 - (1 - punta) * (np.maximum(t - 0.55, 0) / 0.45) ** 1.5, 1)
    V, UV, F = [], [], []
    u0, du = rng.random(), 0.05
    for j, (a, h) in enumerate(((-1, 0), (0, alto), (1, 0))):
        V.append(pts + L * (a * w / 2)[:, None] + B * (h * w * 0.5)[:, None])
        UV.append(np.c_[np.full(n, (u0 * 0.94) + (a + 1) / 2 * du), t])
    V, UV = np.stack(V, 1).reshape(-1, 3), np.stack(UV, 1).reshape(-1, 2)
    for i in range(n - 1):
        for j in range(2):
            a = i * 3 + j
            F += [(a, a + 1, a + 4), (a, a + 4, a + 3)]
    return V, np.array(F), UV, np.repeat(t, 3)


def trenza(pts, r, nor0, rng, vueltas=None):
    """tres cabos entrelazados"""
    pts = np.asarray(pts, float)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    n = max(16, int(L[-1] / (r * 0.55)))
    s = np.linspace(0, L[-1], n)
    C = np.stack([np.interp(s, L, pts[:, k]) for k in range(3)], 1)
    T = np.gradient(C, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    X = np.cross(T, nor0)
    X /= np.linalg.norm(X, axis=1, keepdims=True)
    Y = np.cross(X, T)
    t = s / L[-1]
    rr = r * (1 - 0.45 * t**2)
    out = []
    w = L[-1] / (r * 4.4) if vueltas is None else vueltas
    for k in range(3):
        a = t * 2 * np.pi * w + k * 2 * np.pi / 3
        q = C + X * (np.sin(a) * rr * 0.80)[:, None] + Y * (np.sin(2 * a) * rr * 0.42)[:, None]
        m = 7
        TT = np.gradient(q, axis=0)
        TT /= np.linalg.norm(TT, axis=1, keepdims=True)
        A = np.cross(TT, Y)
        A /= np.linalg.norm(A, axis=1, keepdims=True)
        B = np.cross(A, TT)
        th = np.arange(m + 1) / m * 2 * np.pi
        g = rr * 0.60 * np.where(t > 0.95, 0.6, 1)
        V = q[:, None] + (A[:, None] * np.cos(th)[None, :, None] + B[:, None] * np.sin(th)[None, :, None] * 0.85) * g[:, None, None]
        U = np.stack(np.broadcast_arrays((k * 0.31 + np.arange(m + 1) / m * 0.12)[None], (t * 3 % 1)[:, None]), -1)
        U = np.stack([np.broadcast_to(U[..., 0], (n, m + 1)), np.broadcast_to(0.25 + 0.7 * np.abs(((t * 4) % 2) - 1)[:, None], (n, m + 1))], -1)
        F = [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1) for i in range(n - 1) for j in range(m)]
        F += [(i * (m + 1) + j, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(n - 1) for j in range(m)]
        out.append((V.reshape(-1, 3), np.array(F), U.reshape(-1, 2), np.repeat(t, m + 1)))
    return out


def crecer(K, p, n, largo, meta, rng, pasos=9, aire=(0.004, 0.012), onda=0.0, grav=0.0, pega=0.0):
    """un pelo guía: meta(punto, avance) da la dirección deseada"""
    q = [p - n * 0.003]
    x = p + n * 0.002
    d = None
    l = largo / pasos
    f1, f2 = rng.uniform(0, 6.28, 2)
    nn = [n]
    for i in range(pasos):
        t = (i + 1) / pasos
        g = np.asarray(meta(x, t), float)
        g = g + [0, -grav * t, 0]
        d = unit(g) if d is None else unit(d * 0.45 + unit(g) * 0.55)
        o = onda * np.array([np.sin(t * 9 + f1), 0, np.cos(t * 8 + f2)])
        x = x + (d + o) * l
        mm = aire[0] + (aire[1] - aire[0]) * min(1, t * 2.5)
        x, m = K.fuera(x, mm)
        if pega:  # no se despega de la cara
            dd, j = K.k.query(x)
            h = (x - K.S[j]) @ K.SN[j]
            x = x - m * max(0, h - mm) * pega
        q.append(x)
        nn.append(m)
    q, nn = np.array(q), np.array(nn)
    nn[1:-1] = (nn[:-2] + nn[1:-1] * 2 + nn[2:]) / 4
    # lejos de la cabeza la cinta mira hacia fuera del cuerpo
    nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    return q, nn


class Pelo:
    """acumula mechones: grupo 'fijo' (sigue al cráneo) y cadenas con movimiento"""

    def __init__(s):
        s.p = []

    def add(s, g, V, F, UV, t):
        s.p.append((g, np.asarray(V, float), np.asarray(F, int), np.asarray(UV, float), np.asarray(t, float)))


def barba(K, R, rng, n, zona, largo, color=None, ancho=0.012, abre=0.25):
    P, N = K.raices(n, zona, rng)
    for p, nn in zip(P, N):
        l = largo(p) * rng.uniform(0.75, 1.15)
        if l < 0.004:
            continue
        q, m = crecer(K, p, nn, l, lambda x, t, nn=nn: nn * (0.75 - 0.55 * t) + np.array([-p[0] * abre * 6 * t, -1.0, 0.05]), rng, 5, (0.003, 0.010), 0.10)
        R.add("fijo", *cinta(q, m, ancho * rng.uniform(0.8, 1.2), rng, 0.45, 0.25))


def peinar(hid, K):
    """mechones y cadenas del campeón"""
    rng = np.random.default_rng(3)
    R, E, cen = Pelo(), ESTILO[hid], K.cen
    cad = []
    J = K.J
    todo = lambda V: campo(V, cen)
    ex = np.array([0, cen[1], cen[2]])
    mandibula = lambda V: np.minimum.reduce([cen[1] - 0.062 - V[:, 1], V[:, 1] - (cen[1] - 0.135), V[:, 2] - (cen[2] - 0.070), np.where(np.hypot(V[:, 0] / 1.35, V[:, 1] - cen[1] + 0.079) < 0.0175, -1, 1.0), K_n(K, V)])
    if hid == "guerrero":
        atras = np.array([0, cen[1] + 0.040, cen[2] - 0.205])
        P, N = K.raices(E["n"], lambda V: np.minimum(campo(V, cen), cresta(V, cen)), rng)
        for p, n in zip(P, N):
            l = np.linalg.norm(p - atras) * 1.25 + 0.03
            q, m = crecer(K, p, n, l, lambda x, t: (atras - x) * [1.0, 1, 1] + np.array([0, 0.03 * (1 - t), -0.05]), rng, 9, (0.004, 0.016 + 0.010 * rng.random()), 0.03)
            R.add("fijo", *cinta(q, m, 0.017 * rng.uniform(0.8, 1.2), rng))
        # rapado: pelusa ya pintada. Trenza a la espalda
        tz = curva([atras + [0, 0.004, 0.012], atras + [0, -0.012, -0.018], atras + [0, -0.09, -0.022], [0, J["neck"][1] - 0.03, J["neck"][2] - 0.135], [0, J["neck"][1] - 0.16, J["neck"][2] - 0.165], [0, J["neck"][1] - 0.29, J["neck"][2] - 0.165]], 40)
        for a in trenza(tz, 0.021, np.array([0, 0.0, -1.0]), rng):
            R.add("b", *a)
        cad.append(dict(n="b", p="head", kind="braid", pts=puntos(tz[4:], 5)))
        barba(K, R, rng, 230, mandibula, lambda p: 0.035 + 0.085 * np.exp(-((p[0] / 0.035) ** 2)) * (p[1] < cen[1] - 0.09), ancho=0.0125)
        bigote(K, R, rng, 46, 0.034)
        for s in (1, -1):  # dos trenzas en la barba
            b = curva([[s * 0.017, cen[1] - 0.128, cen[2] + 0.008], [s * 0.021, cen[1] - 0.165, cen[2] + 0.026], [s * 0.023, cen[1] - 0.215, cen[2] + 0.030]], 20)
            for a in trenza(b, 0.0095, np.array([0, 0, 1.0]), rng):
                R.add("fijo", *a)
    elif hid in ("cazador", "brujo"):
        liso = hid == "brujo"
        P, N = K.raices(E["n"], todo, rng)
        base_ = J["neck"]
        for p, n in zip(P, N):
            s = np.sign(p[0]) or 1
            fr = max(0, (p[2] - K.C[2]) / 0.10)  # 1 = frente
            l = E["largo"] * rng.uniform(0.78, 1.05) * (0.80 if fr > 0.6 else 1)
            ab = 0.9 if not liso else 0.55

            def meta(x, t, s=s, fr=fr):
                arriba = np.clip((x[1] - K.C[1] - 0.01) / 0.06, 0, 1)
                lado = np.array([s * (ab if fr > 0.15 else 0.35), -0.15, -1.15 if fr > 0.2 else -0.9])
                baja = np.array([s * (0.10 + 0.35 * (fr > 0.2) * (x[2] > K.C[2] + 0.02)) * (1 - t), -1.0, (-0.16 - 1.1 * float(np.clip((x[2] - K.C[2] + 0.01) / 0.05, 0, 1))) if x[1] > base_[1] else 0.0])
                return lado * arriba + baja * (1 - arriba * 0.75)

            q, m = crecer(K, p, n, l, meta, rng, 12, (0.004, 0.007 + 0.013 * rng.random()), 0.02 if liso else 0.10, 0.2)
            # lejos del cráneo mira hacia fuera
            f = np.clip((base_[1] + 0.06 - q[:, 1]) / 0.06, 0, 1)[:, None]
            m = m * (1 - f) + unit(np.array([q[-1][0] * 1.2, 0, q[-1][2] - base_[2] - 0.0])) * f
            R.add("suelto", *cinta(q, m / np.linalg.norm(m, axis=1, keepdims=True), (0.020 if liso else 0.017) * rng.uniform(0.8, 1.25), rng))
        for i, a in enumerate((-2.2, -2.75, 3.14, 2.75, 2.2)):
            x, z = np.sin(a) * 0.085, base_[2] + np.cos(a) * 0.085
            y0 = base_[1] + 0.075
            pts = [[x * 0.95, y0, z], [x * 1.05, y0 - 0.10, z - 0.004], [x * 1.25, y0 - 0.21, z - 0.030], [x * 1.3, y0 - 0.32, z - 0.040], [x * 1.3, y0 - 0.43, z - 0.040]]
            cad.append(dict(n=f"p{i}", p="head", kind="hair", pts=[list(K.fuera(np.array(q), 0.012)[0]) for q in pts], **({"link": f"p{i + 1}"} if i < 4 else {})))
        if not liso:
            for s in (1, -1):  # trencitas de sien
                a0 = K.fuera(np.array([s * 0.062, cen[1] + 0.050, cen[2] - 0.022]), 0.012)[0]
                tz = [a0]
                for d in ([s * 0.022, -0.045, -0.026], [s * 0.012, -0.06, -0.012], [s * -0.002, -0.07, 0.0], [s * -0.004, -0.07, 0.012], [s * -0.002, -0.06, 0.02]):
                    tz.append(K.fuera(tz[-1] + d, 0.015)[0])
                c = curva(tz, 34)
                for a in trenza(c, 0.0098, np.array([s * 1.0, 0, 0.5]), rng):
                    R.add("z" + "RL"[s > 0], *a)
                cad.append(dict(n="z" + "RL"[s > 0], p="head", kind="hair", pts=puntos(c[8:], 4)))
        else:
            # coleta de guerrero mexica sobre la coronilla, atada con cordón
            o = np.array([0, cen[1] + 0.122, cen[2] - 0.115])
            for i in range(46):
                a = i * 2.4
                p = K.fuera(o + [np.cos(a) * 0.030, 0, np.sin(a) * 0.030], 0.002)[0]
                r = rng.uniform(0.3, 1)
                pts = curva([p, o + [np.cos(a) * 0.010, 0.030, np.sin(a) * 0.010], o + [np.cos(a) * 0.024 * r, 0.075, -0.012 + np.sin(a) * 0.022 * r], o + [np.cos(a) * 0.040 * r, 0.082, -0.060 + np.sin(a) * 0.026 * r], o + [np.cos(a) * 0.050 * r, 0.025, -0.108 + np.sin(a) * 0.03 * r]], 10)
                R.add("fijo", *cinta(pts, np.tile(unit(np.array([np.cos(a), 0.6, np.sin(a)])), (10, 1)), 0.016, rng))
            barba(K, R, rng, 60, lambda V: np.minimum(mandibula(V), 0.021 - np.abs(V[:, 0])), lambda p: 0.075, ancho=0.009, abre=0.5)
            bigote(K, R, rng, 24, 0.045, caida=1.0)
    elif hid == "sacerdote":
        barba(K, R, rng, 120, lambda V: np.minimum(mandibula(V), 0.034 - np.abs(V[:, 0])), lambda p: 0.032 + 0.02 * np.exp(-((p[0] / 0.012) ** 2)), ancho=0.0095, abre=0.6)
        bigote(K, R, rng, 26, 0.022)
    elif hid == "picaro":
        nudo = np.array([0, cen[1] + 0.098, cen[2] - 0.178])
        P, N = K.raices(E["n"] - 60, todo, rng)
        for p, n in zip(P, N):
            l = np.linalg.norm(p - nudo) * 1.18 + 0.012
            q, m = crecer(K, p, n, l, lambda x, t: (nudo - x), rng, 9, (0.003, 0.011 + 0.006 * rng.random()), 0.012)
            q[-1] = nudo + (q[-1] - nudo) * 0.35
            R.add("fijo", *cinta(q, m, 0.017 * rng.uniform(0.85, 1.2), rng, 0.4, 0.4))
        # flequillo partido y mechones junto a la cara
        for i in range(44):
            u = (i / 43 - 0.5) * 2
            s = np.sign(u) or 1
            p = K.fuera(np.array([u * 0.058, cen[1] + 0.088 - 0.022 * u * u, cen[2] + 0.004]), 0.004)[0]
            l = 0.066 + 0.115 * abs(u) ** 2.6 + rng.uniform(-0.008, 0.008)
            q, m = crecer(K, p, np.array([0, 0.5, 0.9]), l, lambda x, t, s=s, u=u: np.array([s * (0.42 - 0.35 * t) * (0.25 + abs(u)), -1, 0.30 * (1 - t) - 0.2 * abs(u)]), rng, 9, (0.005, 0.010), 0.04, 0.0, 0.7)
            R.add("fijo", *cinta(q, m, 0.0115 * rng.uniform(0.8, 1.2), rng, 0.4, 0.1))
        # coleta alta
        eje = curva([nudo, nudo + [0, 0.018, -0.045], nudo + [0, -0.03, -0.095], nudo + [0, -0.16, -0.115], nudo + [0, -0.32, -0.095], nudo + [0, -0.47, -0.085]], 14)
        for i in range(110):
            a, r = rng.uniform(0, 6.28), np.sqrt(rng.random())
            t = np.linspace(0, 1, 14)
            ab = 0.010 + 0.034 * np.sin(np.clip(t * 1.15, 0, 1) * np.pi) ** 0.8
            k = int(rng.integers(11, 15))
            q = eje + np.c_[np.cos(a) * r * ab, np.sin(a) * r * ab * 0.25, np.sin(a) * r * ab]
            q = q[:k]
            R.add("b", *cinta(q, np.tile(unit(np.array([np.cos(a), 0.15, np.sin(a)])), (k, 1)), 0.017 * rng.uniform(0.8, 1.2), rng, 0.35, 0.1))
        cad.append(dict(n="b", p="head", kind="braid", pts=puntos(eje, 6)))
    elif hid == "mago":
        mo = np.array([0, cen[1] + 0.012, cen[2] - 0.196])
        P, N = K.raices(E["n"], todo, rng)
        for p, n in zip(P, N):
            s = np.sign(p[0]) or 1
            l = np.linalg.norm(p - mo) * 1.22 + 0.01
            q, m = crecer(K, p, n, l, lambda x, t, s=s: (mo - x) * [0.8, 1, 1] + np.array([s * 0.05 * (1 - t) ** 2, 0.02 * (1 - t), 0]), rng, 10, (0.004, 0.012 + 0.010 * rng.random()), 0.075)
            R.add("fijo", *cinta(q, m, 0.0165 * rng.uniform(0.8, 1.25), rng))
        # moño griego: trenza enrollada
        an = np.linspace(0, 2 * np.pi * 2.35, 90)
        r = np.linspace(0.043, 0.012, 90)
        esp = np.c_[np.cos(an) * r, np.sin(an) * r * 0.95, -np.linspace(0.0, 0.034, 90)] + mo + [0, 0, -0.012]
        for a in trenza(esp, 0.0145, np.array([0, 0, -1.0]), rng):
            R.add("fijo", *a)
        # bucles sueltos junto a la cara y la nuca
        for s in (1, -1):
            for k in range(2):
                p = K.fuera(np.array([s * (0.070 + 0.002 * k), cen[1] + 0.010 - 0.012 * k, cen[2] - 0.045 - 0.03 * k]), 0.008)[0]
                t = np.linspace(0, 1, 26)
                l = 0.20 + 0.05 * k
                hel = 0.0085 * np.minimum(1, t * 3)
                q = p + np.c_[s * 0.018 * np.sin(t * 2.2) + np.cos(t * 21) * hel, -t * l, 0.028 * t + np.sin(t * 21) * hel]
                q = np.array([K.fuera(x, 0.011)[0] for x in q])
                R.add("r" + "RL"[s > 0], *cinta(q, np.stack([np.cos(t * 21), 0 * t, np.sin(t * 21)], 1) + [s * 0.6, 0, 0.3], 0.0125, rng, 0.4, 0.2))
            c = curva([[s * 0.074, cen[1] - 0.005, cen[2] - 0.055], [s * 0.088, cen[1] - 0.09, cen[2] - 0.040], [s * 0.088, cen[1] - 0.235, cen[2] - 0.020]], 12)
            cad.append(dict(n="r" + "RL"[s > 0], p="head", kind="hair", pts=[list(K.fuera(x, 0.012)[0]) for x in puntos(c, 4)]))
    _ = ex
    return R.p, cad


def K_n(K, V):
    """solo la piel que mira hacia fuera de la cara"""
    return np.where(((V - K.C) * K.N).sum(1) > 0.0, 1.0, -1.0) if len(V) == len(K.N) else np.ones(len(V))


def bigote(K, R, rng, n, largo, caida=0.35):
    cen = K.cen
    for i in range(n):
        u = (i + 0.5) / n * 2 - 1
        s = np.sign(u)
        p = K.fuera(np.array([u * 0.024, cen[1] - 0.0655 + 0.002 * rng.random(), cen[2] + 0.05]), 0.001)[0]
        q, m = crecer(K, p, np.array([0, 0, 1.0]), largo * (0.55 + 0.6 * abs(u)), lambda x, t, s=s, u=u: np.array([s * (0.35 + abs(u) * 0.8), -0.55 - caida * t, 0.10 - 0.95 * abs(u) * t - 0.15 * t]), rng, 6, (0.003, 0.007), 0.04, 0.0, 0.8)
        R.add("fijo", *cinta(q, m, 0.0085, rng, 0.45, 0.2))


def puntos(c, n):
    c = np.asarray(c)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
    return [[float(np.interp(s, L, c[:, k])) for k in range(3)] for s in np.linspace(0, L[-1], n)]


def pesar(piezas, cad, J, BONES, base_cad):
    """pesos: hueso de la cabeza y, según se alejan, los tramos de sus cadenas. base_cad = índice del primer hueso de cadena"""
    seg = {}
    k = base_cad
    for c in cad:
        P = np.array(c["pts"])
        seg[c["n"]] = [(k + i, P[i], P[i + 1]) for i in range(len(P) - 1)]
        k += len(P) - 1
    H = BONES.index("head")
    out = []
    for g, V, F, U, t in piezas:
        si, sw = np.zeros((len(V), 4), int), np.zeros((len(V), 4))
        si[:, 0], sw[:, 0] = H, 1
        if g != "fijo":
            ss = [q for n, l in seg.items() if (n == g or (g == "suelto" and n[0] == "p")) for q in l]
            D = []
            for b, a, e in ss:
                d = e - a
                u = np.clip((V - a) @ d / (d @ d), 0, 1)
                D.append(np.linalg.norm(V - a - u[:, None] * d, axis=1))
            D = np.array(D).T
            w = 1 / (D**2 + 2e-4) ** 1.5
            o = np.argsort(-w, 1)[:, :3]
            ww = np.take_along_axis(w, o, 1)
            ww /= ww.sum(1, keepdims=True)
            # libre en cuanto deja el cráneo
            top = max(l[0][1][1] for n, l in seg.items() if (n == g or (g == "suelto" and n[0] == "p")))
            f = np.clip((top + 0.012 - V[:, 1]) / 0.05, 0, 1)
            if g == "b":
                a0 = seg[g][0]
                f = np.clip(((V - a0[1]) @ unit(a0[2] - a0[1])) / 0.05, 0, 1)
            f = f * f * (3 - 2 * f)
            si[:, 1:] = np.array([q[0] for q in ss])[o]
            sw[:, 1:] = ww * f[:, None]
            sw[:, 0] = 1 - f
        out.append((V, F, U, t, si, sw))
    return out, k
