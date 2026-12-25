"""Formas para vestir a los personajes. Espacio del juego: Y arriba, mira a +Z, su derecha es -X, metros.

Cada función devuelve una Pieza: vértices, caras, coordenadas propias (puv, para los dibujos) y a qué hueso va.
"""

import numpy as np

TAU = 2 * np.pi


def vec(*a):
    return np.array(a if len(a) > 1 else a[0], float)


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def giro(eje, a):
    x, y, z = unit(eje)
    c, s = np.cos(a), np.sin(a)
    k = 1 - c
    return np.array(
        [
            [c + x * x * k, x * y * k - z * s, x * z * k + y * s],
            [y * x * k + z * s, c + y * y * k, y * z * k - x * s],
            [z * x * k - y * s, z * y * k + x * s, c + z * z * k],
        ]
    )


class Pieza:
    def __init__(s, V, F, uv=None):
        s.V = np.asarray(V, float).reshape(-1, 3)
        s.F = [tuple(int(i) for i in f) for f in F]
        s.uv = np.zeros((len(s.V), 2)) if uv is None else np.asarray(uv, float)
        # par: la cara se despliega con uv · fuente: cara cuya textura comparte (-1 = ninguna)
        s.par, s.fuente = [False] * len(s.F), [-1] * len(s.F)
        s.mat, s.col, s.em, s.hueso, s.angulo, s.dibujo = "hierro", (0.4, 0.4, 0.42), 0.0, "chest", 38, None

    def de(s, mat, col, hueso=None, em=0.0, angulo=None, dibujo=None):
        """material, color y hueso ('cuerpo' copia los pesos de la piel más cercana)"""
        s.mat, s.col, s.em, s.dibujo = mat, tuple(col), em, dibujo
        s.hueso = hueso or s.hueso
        s.angulo = angulo or s.angulo
        return s

    def mover(s, *d):
        s.V = s.V + vec(*d)
        return s

    def girar(s, eje, a, c=(0, 0, 0)):
        c = vec(c)
        s.V = (s.V - c) @ giro(eje, a).T + c
        return s

    def escalar(s, k, c=(0, 0, 0)):
        c = vec(c)
        s.V = (s.V - c) * np.asarray(k) + c
        return s

    def marco(s, o, x, y, z):
        """de ejes propios (x, y, z) a la base dada con origen o"""
        s.V = vec(o) + s.V[:, :1] * unit(x) + s.V[:, 1:2] * unit(y) + s.V[:, 2:] * unit(z)
        return s

    def espejo(s):
        """copia al otro lado del cuerpo, con los huesos cambiados de mano"""
        q = Pieza(s.V * [-1, 1, 1], [f[::-1] for f in s.F], s.uv)
        q.par, q.fuente = list(s.par), list(s.fuente)
        q.mat, q.col, q.em, q.angulo, q.dibujo = s.mat, s.col, s.em, s.angulo, s.dibujo
        cambia = lambda b: b[:-1] + {"L": "R", "R": "L"}[b[-1]] if b[-1] in "LR" else b
        q.hueso = [(cambia(b), w) for b, w in s.hueso] if isinstance(s.hueso, list) else cambia(s.hueso)
        return q


def unir(ps):
    V, F, U, n = [], [], [], 0
    par, fu = [], []
    for p in ps:
        fu += [q + len(F) if q >= 0 else -1 for q in p.fuente]
        par += p.par
        V.append(p.V)
        U.append(p.uv)
        F += [tuple(i + n for i in f) for f in p.F]
        n += len(p.V)
    q = Pieza(np.vstack(V), F, np.vstack(U))
    q.par, q.fuente = par, fu
    return q


def rejilla(P, uv, cierra_u=False, volteo=False):
    """P[nu][nv] -> caras de cuatro lados"""
    nu, nv = P.shape[:2]
    F = []
    for i in range(nu if cierra_u else nu - 1):
        for j in range(nv - 1):
            a, b = i * nv + j, ((i + 1) % nu) * nv + j
            f = (a, b, b + 1, a + 1)
            F.append(f[::-1] if volteo else f)
    p = Pieza(P.reshape(-1, 3), F, uv.reshape(-1, 2))
    p.par = [True] * len(F)
    return p


def lamina(f, nu, nv, grosor=0.004):
    """superficie f(u,v) con u,v en 0..1 y grosor: queda cerrada por los cantos"""
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing="ij")
    P = np.stack(np.broadcast_arrays(*f(u, v)), -1).astype(float)
    n = unit(np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)))
    A, B = P + n * grosor / 2, P - n * grosor / 2
    uv = np.stack([u, v], -1)
    a, b = rejilla(A, uv), rejilla(B, uv, volteo=True)
    p = unir([a, b])
    m = nu * nv
    nf = len(a.F)
    p.fuente = [-1] * nf + list(range(nf))
    p.salto = m
    idx = lambda i, j: i * nv + j
    for i in range(nu - 1):
        for j, s in ((0, 1), (nv - 1, 0)):
            q = (idx(i, j), idx(i, j) + m, idx(i + 1, j) + m, idx(i + 1, j))
            p.F.append(q if s else q[::-1])
    for j in range(nv - 1):
        for i, s in ((0, 0), (nu - 1, 1)):
            q = (idx(i, j), idx(i, j) + m, idx(i, j + 1) + m, idx(i, j + 1))
            p.F.append(q if s else q[::-1])
    p.par = [True] * len(p.F)
    p.fuente += [-1] * (len(p.F) - len(p.fuente))
    return p


def torno(perfil, n=24, arco=TAU):
    """perfil [(radio, alto)] alrededor de +Y"""
    pr = np.array(perfil, float)
    lleno = arco >= TAU - 1e-6
    a = np.linspace(0, arco, n, endpoint=not lleno)
    P = np.stack(
        [
            np.outer(np.sin(a), pr[:, 0]),
            np.broadcast_to(pr[:, 1], (n, len(pr))),
            np.outer(np.cos(a), pr[:, 0]),
        ],
        -1,
    )
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]
    uv = np.stack(np.meshgrid(a / TAU, l / max(l[-1], 1e-9), indexing="ij"), -1)
    return rejilla(P, uv, cierra_u=lleno)


def tubo(puntos, radios, n=10, aplana=1.0, arriba=(0, 1, 0), tapas=True):
    """barrido con marco estable; radios puede ser una lista. aplana<1 lo deja como una cinta"""
    P = np.array(puntos, float)
    m = len(P)
    r = np.broadcast_to(np.asarray(radios, float), (m,))
    T = unit(np.gradient(P, axis=0))
    N = np.zeros_like(P)
    x = np.cross(arriba, T[0])
    if np.linalg.norm(x) < 1e-3:
        x = np.cross((1, 0, 0), T[0])
    x = unit(x)
    for i in range(m):
        x = unit(x - T[i] * np.dot(x, T[i]))
        N[i] = x
    B = np.cross(T, N)
    a = np.linspace(0, TAU, n, endpoint=False)
    A = P[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * N[:, None] + aplana * np.sin(a)[None, :, None] * B[:, None])
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    uv = np.stack(np.meshgrid(a / TAU, l / max(l[-1], 1e-9), indexing="ij"), -1)
    p = rejilla(A.transpose(1, 0, 2), uv, cierra_u=True)
    if tapas:
        p.F += [tuple(k * m for k in range(n))[::-1], tuple(k * m + m - 1 for k in range(n))]
        p.F[-2:] = [f[::-1] for f in p.F[-2:]]
        p.par += [False, False]
        p.fuente += [-1, -1]
    return p


def curva(ctrl, n=12):
    """Catmull-Rom por los puntos dados"""
    C = np.array(ctrl, float)
    C = np.vstack([2 * C[0] - C[1], C, 2 * C[-1] - C[-2]])
    out = []
    k = len(C) - 3
    for t in np.linspace(0, k - 1e-6, n):
        i = int(t)
        f = t - i
        a, b, c, d = C[i : i + 4]
        out.append(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f**3))
    return np.array(out)


def esfera(c, r, n=14, m=9):
    pr = [(np.sin(t) * 1.0, -np.cos(t)) for t in np.linspace(0.02, np.pi - 0.02, m)]
    return torno(pr, n).escalar(r).mover(c)


def anillo(R, r, n=32, m=8, trenza=0, aplana=1.0, arco=TAU, a0=0.0):
    """aro en el plano XZ. trenza>0: cordón de ese número de vueltas"""
    lleno = arco >= TAU - 1e-6
    a = np.linspace(a0, a0 + arco, n, endpoint=not lleno)
    b = np.linspace(0, TAU, m, endpoint=False)
    A, Bb = np.meshgrid(a, b, indexing="ij")
    rr = r * (1 + (0.28 * np.cos(3 * (Bb + A * trenza)) if trenza else 0))
    q = R + np.cos(Bb) * rr
    P = np.stack([np.sin(A) * q, np.sin(Bb) * rr * aplana, np.cos(A) * q], -1)
    uv = np.stack([A / TAU, Bb / TAU], -1)
    P2 = P.transpose(1, 0, 2)
    p = rejilla(P2, uv.transpose(1, 0, 2), cierra_u=True, volteo=True)
    if lleno:
        for j in range(m):
            i0, i1 = j * n + n - 1, ((j + 1) % m) * n + n - 1
            p.F.append((i0, j * n, ((j + 1) % m) * n, i1)[::-1][::-1])
            p.F[-1] = (i1, ((j + 1) % m) * n, j * n, i0)[::-1]
            p.F[-1] = p.F[-1][::-1]
        p.par = [True] * len(p.F)
        p.fuente = [-1] * len(p.F)
    return p


def disco(r, h=0.008, n=24, canto=0.25):
    """medallón con el borde redondeado, mira a +Y"""
    k = r * canto
    return torno([(1e-4, 0), (r - k, 0), (r, h * 0.4), (r - k * 0.3, h), (r - k, h * 0.8), (r * 0.6, h * 0.85), (1e-4, h)][::1], n)


def extruir(contorno, h=0.01, bisel=0.0):
    """silueta plana en XY (antihoraria) con grosor en Z y canto biselado"""
    C = np.array(contorno, float)
    n = len(C)
    if bisel:
        d = np.roll(C, -1, 0) - np.roll(C, 1, 0)
        nn = unit(np.stack([d[:, 1], -d[:, 0]], -1))
        I = C - nn * bisel
    else:
        I = C
    capas = [(I, 0), (C, bisel), (C, h - bisel), (I, h)] if bisel else [(C, 0), (C, h)]
    V = np.vstack([np.c_[q, np.full(n, z)] for q, z in capas])
    F = []
    for k in range(len(capas) - 1):
        for i in range(n):
            j = (i + 1) % n
            F.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    F += [tuple(range(n))[::-1], tuple(range((len(capas) - 1) * n, len(capas) * n))]
    lo, hi = C.min(0), C.max(0)
    return Pieza(V, F, (V[:, :2] - lo) / (hi - lo).max())


def pluma(base, hacia, normal, largo, ancho, curva_=0.12, ojo=False):
    """pluma con raquis y barbas; la punta cae hacia la normal"""
    d, n = unit(hacia), unit(normal)
    n = unit(n - d * np.dot(n, d))
    s = np.cross(d, n)

    def f(u, v):
        w = ancho * np.sin(np.pi * np.clip(v * 0.94 + 0.06, 0, 1)) ** 0.55 * (0.45 + 0.55 * v) * (1 - 0.65 * v**7)
        x = (u - 0.5) * 2 * w * 0.5
        y = v * largo
        z = -curva_ * largo * v**2 - np.abs(u - 0.5) * w * 0.5
        P = vec(base) + x[..., None] * s + y[..., None] * d + z[..., None] * -n
        return P[..., 0], P[..., 1], P[..., 2]

    p = lamina(f, 3, 7, 0.0022)
    raq = tubo([vec(base) + d * largo * t + n * (curva_ * largo * t * t + 0.0012) for t in np.linspace(0, 0.93, 4)], np.linspace(0.003, 0.0008, 4) * (largo / 0.3) ** 0.5, 3)
    return p, raq


def hoja(base, hacia, normal, largo, ancho):
    d, n = unit(hacia), unit(normal)
    n = unit(n - d * np.dot(n, d))
    s = np.cross(d, n)

    def f(u, v):
        w = ancho * np.sin(np.pi * v**0.75) * 0.5 + 0.0006
        x = (u - 0.5) * 2 * w
        P = vec(base) + x[..., None] * s + (v * largo)[..., None] * d + (0.25 * largo * np.sin(v * 2.4) * 0.5 + np.abs(u - 0.5) * w * 0.9)[..., None] * n
        return P[..., 0], P[..., 1], P[..., 2]

    return lamina(f, 3, 6, 0.0016)


def media_luna(r, k=0.62, n=22, h=0.007, bisel=0.0015):
    """luna creciente en XY con los cuernos hacia +Y"""
    a = np.linspace(np.pi * 0.86, np.pi * 2.14, n)
    fuera = np.c_[np.cos(a) * r, np.sin(a) * r]
    p0, p1 = fuera[0], fuera[-1]
    b = np.linspace(1, 0, n)[1:-1]
    x = p0[0] + (p1[0] - p0[0]) * b
    y = p0[1] - np.sin(b * np.pi) ** 0.8 * r * (1 + np.sin(np.pi * 0.14)) * k
    return extruir(np.vstack([fuera, np.c_[x, y]]), h, bisel)


def barril(c, y0, y1, rx, rz, f=None, n=40, m=6, grosor=0.006, a0=0, arco=TAU, z0=0.0):
    """banda alrededor del torso: elipse rx, rz entre dos alturas. f(v) agranda el radio"""

    def g(u, v):
        a = a0 + u * arco
        k = 1 + (f(v) if f else 0)
        return c[0] + np.sin(a) * rx * k, c[1] + y0 + (y1 - y0) * v, c[2] + z0 + np.cos(a) * rz * k

    return lamina(g, n, m, grosor)
