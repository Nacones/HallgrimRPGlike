"""Dibujos de cada mitología, hechos por fórmula: color con transparencia y relieve/metal/rugosidad."""

import numpy as np

N = 512
ORO = (0.83, 0.56, 0.20)
TAU = 2 * np.pi


def ejes(w=N, h=N):
    v, u = np.meshgrid((np.arange(h) + 0.5) / h, (np.arange(w) + 0.5) / w, indexing="ij")
    return u, v


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def borroso(m, r=1.5):
    k = np.exp(-0.5 * (np.arange(-6, 7) / r) ** 2)
    k /= k.sum()
    for ax in (0, 1):
        m = sum(np.roll(m, i - 6, ax) * k[i] for i in range(13))
    return m


def mapa(filas, w=N, h=N):
    b = np.array([[c == "#" for c in f] for f in filas], float)[::-1]
    y = (np.arange(h) * b.shape[0] // h)[:, None]
    x = (np.arange(w) * b.shape[1] // w)[None]
    return borroso(b[y, x], 2.0)


def capa(alt, col=None, a=None, metal=None, rug=None):
    """alt relieve 0..1; col+a tiñen; metal/rug sustituyen donde a>0 (-1 = no tocar)"""
    h, w = alt.shape
    C = np.zeros((h, w, 4))
    if col is not None:
        C[..., :3] = col
        C[..., 3] = 1 if a is None else a
    D = np.ones((h, w, 4))
    D[..., 0] = alt
    D[..., 1] = 0 if metal is None else metal
    D[..., 2] = 0.5 if rug is None else rug
    return C, D


def hebras(n, amp, ancho, vueltas=1):
    u, v = ejes()
    alt = np.zeros_like(u)
    for k in range(n):
        f = TAU * (u * vueltas + k / n)
        y = 0.5 + amp * np.sin(f)
        p = np.clip(1 - ((v - y) / (ancho * np.sqrt(1 + (amp * TAU * vueltas * np.cos(f)) ** 2 * 0.35))) ** 2, 0, 1) ** 0.6
        sobre = 0.72 + 0.28 * np.cos(f * n / 2 + k * np.pi)
        alt = np.maximum(alt, p * sobre)
    return alt


def nudo():
    a = hebras(3, 0.30, 0.10)
    _, v = ejes()
    a = np.maximum(a, suave(0.43, 0.46, np.abs(v - 0.5)))
    return capa(a, (0.03, 0.022, 0.018), (1 - suave(0.0, 0.35, a)) * 0.75, 0.3, 0.75)


def nudo_ancho():
    a = hebras(4, 0.33, 0.062)
    _, v = ejes()
    a = np.maximum(a, suave(0.44, 0.465, np.abs(v - 0.5)) * 0.8)
    return capa(a, (0.025, 0.018, 0.015), (1 - suave(0.0, 0.35, a)) * 0.7, 0.2, 0.8)


def bandas():
    _, v = ejes()
    a = suave(0.25, 0.75, 0.5 + 0.5 * np.cos(v * TAU * 6))
    return capa(a, (0.05, 0.03, 0.015), (1 - suave(0.02, 0.4, a)) * 0.7, 0.4, 0.7)


def triskel():
    u, v = ejes()
    s = np.cos(TAU * 3 * u + v * 15) * suave(0.1, 0.2, v)
    a = np.maximum(suave(0.1, 0.65, s), suave(0.86, 0.9, v))
    return capa(a, (0.035, 0.03, 0.015), (1 - suave(0.0, 0.4, a)) * 0.75, 0.3, 0.75)


def rayos():
    u, v = ejes()
    a = suave(-0.2, 0.7, np.cos(TAU * 18 * u)) * suave(0.35, 0.42, v) * (1 - suave(0.86, 0.9, v))
    a = np.maximum(a, suave(0.88, 0.93, v))
    return capa(a, (0.05, 0.03, 0.012), (1 - suave(0.0, 0.4, a)) * 0.6, 0.4, 0.7)


def nemes():
    _, v = ejes()
    f = 0.5 + 0.5 * np.cos(v * TAU * 9)
    azul = suave(0.45, 0.55, f)
    return capa(1 - azul * 0.7, (0.03, 0.085, 0.36), azul, 0.0, 0.32)


def usej():
    u, v = ejes()
    C = np.zeros((N, N, 4))
    D = np.ones((N, N, 4))
    filas = [((0.03, 0.09, 0.38), 0), ((0.42, 0.06, 0.025), 0), ((0.04, 0.42, 0.42), 0), ((0.03, 0.09, 0.38), 0), (ORO, 1), ((0.04, 0.42, 0.42), 0)]
    n = len(filas)
    f = v * n
    i = np.minimum(f.astype(int), n - 1)
    fr = f - i
    c = np.abs(((u * 4 + 0.5 * (i % 2)) % 1) - 0.5)
    gota = suave(0.46, 0.40, np.sqrt((c * 1.05) ** 2 + ((fr - 0.5) * 0.92) ** 2))
    for k, (col, m) in enumerate(filas):
        z = i == k
        C[z, :3] = col
        D[z, 1] = m
    C[..., 3] = gota
    D[..., 0] = gota ** 0.6
    D[..., 2] = 0.22
    return C, D


def trenza():
    u, v = ejes()
    a = 0.5 + 0.5 * np.cos(TAU * (v * 9 + np.abs(((u * 4) % 1) - 0.5) * 1.6))
    return capa(a, (0.03, 0.08, 0.34), suave(0.35, 0.1, a), 0.0, 0.35)


def borde():
    u, v = ejes()
    d = np.minimum(u, 1 - u)
    b = np.maximum(suave(0.16, 0.10, d), suave(0.93, 0.96, v))
    ch = suave(0.75, 0.9, np.cos(TAU * (v * 9 - np.abs(u - 0.5) * 3)))
    a = np.maximum(b, ch * 0.9)
    return capa(a, ORO, a, 1.0, 0.28)


GRECA = ["################", "................", "############....", "#..........#....", "#.########.#..##", "#.#......#.#..#.", "#.#.####.#.#..#.", "#.#.#..#.#.#..#.", "#.#.##.#.#.#..#.", "#.#....#.#.#..#.", "#.######.#.#..#.", "#........#.####.", "##########......", "................", "################", "................"]
ESCALONADA = ["################", "................", "##..............", "####......#####.", "######....#...#.", "########..#.#.#.", "##########..#.#.", "############..#.", "##############..", "################", "................", "################"]


def greca():
    a = mapa(ESCALONADA)
    return capa(a, (0.04, 0.02, 0.012), (1 - a) * 0.8, 0.2, 0.75)


def greca_griega():
    a = mapa(GRECA)
    return capa(a, (0.05, 0.03, 0.015), (1 - a) * 0.75, 0.3, 0.75)


def ondas():
    u, v = ejes()
    alt = np.zeros_like(u)
    for fila in range(-1, 9):
        cy = fila / 4
        for d in (0, 1):
            cx = ((u * 2 + 0.5 * (fila % 2)) % 1) - 0.5 + 0 * d
            r = np.hypot(cx, (v - cy) * 2)
            z = (r < 0.5) & (v >= cy - 0.01)
            alt = np.where(z, suave(0.0, 0.7, 0.5 + 0.5 * np.cos(r * TAU * 6.5)), alt)
    return capa(alt, (0.03, 0.02, 0.018), (1 - alt) * 0.6, 0.2, 0.7)


def lamelar():
    u, v = ejes()
    f = np.abs(((u * 6) % 1) - 0.5)
    a = suave(0.5, 0.42, f) * suave(0.0, 0.08, v) * suave(1.0, 0.92, v)
    return capa(a, (0.25, 0.02, 0.015), suave(0.12, 0.0, a) * 0.8, 0.0, 0.7)


def escamas():
    u, v = ejes()
    alt = np.zeros_like(u)
    for f in range(9, -1, -1):
        cx = ((u * 5 + 0.5 * (f % 2)) % 1) - 0.5
        cy = 1 - f / 8
        r = np.hypot(cx, (v - cy) * 5 / 1.6)
        z = (r < 0.52) & (v <= cy)
        alt = np.where(z, 0.35 + 0.65 * suave(0.52, 0.40, r), alt)
    return capa(alt, (0.02, 0.012, 0.01), suave(0.4, 0.1, alt) * 0.7, 0.0, 0.8)


def tartan():
    u, v = ejes()
    C = np.zeros((N, N, 4))

    def tiras(t):
        t = t * 2 % 1
        return [(suave(0.0, 0.01, t) * suave(0.30, 0.29, t), (0.02, 0.045, 0.03)), (suave(0.44, 0.45, t) * suave(0.50, 0.49, t), (0.42, 0.24, 0.06)), (suave(0.62, 0.63, t) * suave(0.80, 0.79, t), (0.16, 0.035, 0.025)), (suave(0.90, 0.905, t) * suave(0.93, 0.925, t), (0.62, 0.55, 0.38))]

    acc = np.zeros((N, N, 3))
    al = np.zeros((N, N))
    for m, c in tiras(u) + tiras(v):
        acc += m[..., None] * np.array(c) * 0.5
        al = np.maximum(al, m * 0.72)
    C[..., :3] = acc / np.maximum(al[..., None], 1e-3) * 0.72
    C[..., 3] = al
    D = np.ones((N, N, 4))
    D[..., 0], D[..., 1], D[..., 2] = 0.5, 0, 0.88
    return C, D


SIGNOS = [
    ["....##....", "...#..#...", "...#..#...", "....##....", "..######..", "....##....", "....##....", "....##...."],
    ["..........", "..######..", ".#......#.", "#...##...#", "#...##...#", ".#......#.", "..######..", "...#....##"],
    ["..........", "#..#..#..#", ".##.##.##.", "..........", "#..#..#..#", ".##.##.##.", "..........", ".########."],
    ["...###....", "..####....", "...###....", "...#####..", "...######.", "....#####.", ".....#..##", "...###...."],
    ["....###...", "...####...", "...####...", "...####...", "....###...", "....#.....", "....#.....", "...####..."],
    ["...####...", "..#....#..", ".#..##..#.", ".#..##..#.", "..#....#..", "...####...", "..........", ".########."],
    ["##........", ".##.......", "..#...##..", "..#..#..#.", "..#..#..#.", "...##...##", "..........", ".########."],
    ["..#....#..", "...####...", ".########.", "#.######.#", ".########.", "#.######.#", "..######..", ".#..##..#."],
]


def jeroglificos():
    h = 1024
    u, v = ejes(256, h)
    a = np.zeros((h, 256))
    k = len(SIGNOS)
    for i, s in enumerate(SIGNOS):
        b = np.array([[c == "#" for c in f] for f in s], float)[::-1]
        y0, y1 = int(h * (i + 0.12) / k), int(h * (i + 0.88) / k)
        x0, x1 = 52, 204
        yy = (np.arange(y1 - y0) * b.shape[0] // (y1 - y0))[:, None]
        xx = (np.arange(x1 - x0) * b.shape[1] // (x1 - x0))[None]
        a[y0:y1, x0:x1] = b[yy, xx]
    a = borroso(a, 1.6)
    d = np.minimum(u, 1 - u)
    lin = suave(0.075, 0.085, d) * suave(0.125, 0.115, d)
    az = suave(0.065, 0.055, d)
    C, D = capa(np.maximum(np.maximum(a, lin), az * 0.6), ORO, np.maximum(a, lin), 1.0, 0.32)
    z = az > 0.5
    C[z] = (0.03, 0.09, 0.36, 1)
    D[z, 1], D[z, 2] = 0, 0.6
    return C, D


def cenefa(filas):
    """filas de abajo arriba: (hasta, color o None, metal, función de dibujo o None, color del dibujo, metal del dibujo)"""
    u, v = ejes()
    C = np.zeros((N, N, 4))
    D = np.ones((N, N, 4))
    D[..., 0], D[..., 1], D[..., 2] = 0.3, 0, 0.8
    y0 = 0
    for y1, col, m, f, cf, mf in filas:
        z = (v >= y0) & (v < y1)
        if col is not None:
            C[z] = (*col, 1)
            D[z, 1], D[z, 2], D[z, 0] = m, 0.35 if m else 0.75, 0.7 if m else 0.35
        if f is not None:
            t = (v - y0) / (y1 - y0)
            a = f(u, np.clip(t, 0, 1))
            a = np.where(z, a, 0)[..., None]
            C = C * (1 - a) + np.array([*cf, 1]) * a
            D[..., 1:2] = D[..., 1:2] * (1 - a) + mf * a
            D[..., 2:3] = D[..., 2:3] * (1 - a) + (0.33 if mf else 0.75) * a
            D[..., 0:1] = np.maximum(D[..., 0:1], a)
        y0 = y1
    return C, D


def muestra(filas, rep=2):
    m = mapa(filas)
    return lambda u, t: m[np.minimum((t * N).astype(int), N - 1), (u * rep * N).astype(int) % N]


def loto(u, t):
    x = np.abs(((u * 4) % 1) - 0.5) * 2
    p = suave(0.06, 0.0, np.abs(np.hypot(x * 0.9, t * 0.95 - 0.02) - 0.75) - 0.05)
    return np.maximum(p, suave(0.05, 0.0, np.abs(x - 0.02 - t * 0.35) - 0.04) * (t < 0.72))


def dientes(u, t):
    return (np.abs(((u * 8) % 1) - 0.5) * 2 < 1 - t).astype(float)


def cenefa_egipcia():
    return cenefa([(0.08, ORO, 1, None, None, 0), (0.24, (0.03, 0.09, 0.36), 0, None, None, 0), (0.30, ORO, 1, None, None, 0), (0.62, (0.03, 0.36, 0.36), 0, loto, ORO, 1), (0.67, ORO, 1, None, None, 0), (0.80, (0.42, 0.06, 0.03), 0, None, None, 0), (0.84, ORO, 1, None, None, 0), (1.0, None, 0, None, None, 0)])


def cenefa_norte():
    """trenza clara entre dos vivos, como los ribetes tejidos en tablillas"""
    k = hebras(2, 0.34, 0.16, 6)
    f = lambda u, t: k[np.minimum((t * N).astype(int), N - 1), (u * N).astype(int) % N]
    return cenefa([(0.03, (0.05, 0.035, 0.025), 0, None, None, 0), (0.07, ORO, 1, None, None, 0), (0.20, (0.05, 0.06, 0.09), 0, f, (0.62, 0.52, 0.36), 0), (0.24, ORO, 1, None, None, 0), (0.28, (0.05, 0.035, 0.025), 0, dientes, (0.62, 0.52, 0.36), 0), (1.0, None, 0, None, None, 0)])


def cenefa_mexica():
    return cenefa([(0.06, (0.72, 0.62, 0.42), 0, None, None, 0), (0.16, (0.03, 0.33, 0.33), 0, dientes, (0.42, 0.035, 0.025), 0), (0.20, ORO, 1, None, None, 0), (0.62, (0.42, 0.035, 0.025), 0, muestra(ESCALONADA, 3), (0.78, 0.68, 0.48), 0), (0.66, ORO, 1, None, None, 0), (0.80, None, 0, dientes, (0.03, 0.33, 0.33), 0), (1.0, None, 0, None, None, 0)])


def cenefa_griega():
    return cenefa([(0.10, ORO, 1, None, None, 0), (0.16, None, 0, None, None, 0), (0.70, None, 0, muestra(GRECA, 2), ORO, 1), (0.76, None, 0, None, None, 0), (0.82, ORO, 1, None, None, 0), (1.0, None, 0, None, None, 0)])


def cenefa_manto():
    """la u va a lo ancho del manto"""
    u, v = ejes()
    d = np.minimum(u, 1 - u)
    m = mapa(GRECA)
    t = np.clip(d / 0.13, 0, 1)
    g = m[np.minimum((t * N).astype(int), N - 1), (v * 14 * N).astype(int) % N] * (d < 0.13)
    g = np.maximum(g, suave(0.022, 0.016, d))
    return capa(np.maximum(g, 0.2), ORO, g, 1.0, 0.33)


def olas():
    C, D = ondas()
    _, v = ejes()
    a = D[..., 0]
    return capa(a * 0.6 + 0.2, (0.66, 0.50, 0.30), suave(0.75, 0.95, a) * 0.55, 0.0, 0.7)


def jaguar():
    """rosetas oscuras sobre el pelaje"""
    rng = np.random.default_rng(7)
    u, v = ejes()
    a, cen = np.zeros((N, N)), np.zeros((N, N))
    P = []
    for _ in range(4000):
        q = rng.random(2)
        if all(np.hypot(*(np.abs(q - z) - np.round(np.abs(q - z)))) > 0.105 for z in P):
            P.append(q)
    for q in P:
        dx, dy = (u - q[0] + 0.5) % 1 - 0.5, (v - q[1] + 0.5) % 1 - 0.5
        th, r = np.arctan2(dy, dx), np.hypot(dx, dy * 1.15)
        f = rng.random() * 6
        R = 0.036 * (1 + 0.16 * np.sin(th * 3 + f))
        rota = suave(-0.35, 0.25, np.sin(th * rng.integers(3, 5) + f * 2) + 0.35)
        a = np.maximum(a, suave(0.013, 0.007, np.abs(r - R)) * rota)
        cen = np.maximum(cen, suave(R, R * 0.6, r))
    C, D = capa(np.zeros((N, N)), (0.025, 0.016, 0.012), np.maximum(a, cen * 0.28), 0.0, 0.85)
    C[..., :3] = np.where((a > 0.3)[..., None], C[..., :3], np.array([0.24, 0.10, 0.03]))
    return C, D


TODOS = {n: f for n, f in globals().items() if callable(f) and n in "nudo nudo_ancho bandas triskel rayos nemes usej trenza borde greca greca_griega ondas lamelar escamas tartan jeroglificos cenefa_egipcia cenefa_mexica cenefa_griega cenefa_manto cenefa_norte olas jaguar".split()}
TODOS["escudo_nudo"] = nudo
TODOS["greca_griega_radial"] = greca_griega
# repeticiones (a lo largo de u, de v) cuando el dibujo va sobre una pieza
REP = {"nudo": (9, 1), "nudo_ancho": (12, 1), "escudo_nudo": (4, 1), "bandas": (1, 1), "usej": (14, 1), "greca": (6, 1), "greca_griega": (10, 1), "greca_griega_radial": (8, 1), "ondas": (6, 2), "lamelar": (1, 1), "escamas": (1, 1), "tartan": (5, 5), "jaguar": (2, 2)}
# cenefas del bajo: repeticiones a lo ancho y cuántas veces cabe su alto en la tela
BAJO = {"cenefa_griega": (3, 3.4), "cenefa_egipcia": (3, 3.2), "cenefa_mexica": (3, 3.0), "cenefa_norte": (2, 1.6)}
