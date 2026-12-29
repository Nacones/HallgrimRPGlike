"""Armaduras de placas esculpidas sobre el cuerpo de cada campeón.

Cada placa es una lámina entre dos distancias al cuerpo (con lo que ya lleva puesto), suavizado para que el metal salte
de relieve en relieve, recortada por su silueta y con relieve de verdad: láminas solapadas, nervios, remaches y dibujos.
El canto lleva su propio cordón de metal, que sigue exactamente el borde.
"""

import numpy as np
import patrones
from atuendo import HUESOS, TAU, poner, sm
from skimage.measure import marching_cubes
from piezas import Pieza, unit
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

_DATOS = {}


def relieve_de(nombre, u, v):
    """alto (0..1) del dibujo tejido `nombre` en (u, v), con repetición"""
    if nombre not in _DATOS:
        _DATOS[nombre] = patrones.TODOS[nombre]()[1][..., 0].astype("f")
    a = _DATOS[nombre]
    h, w = a.shape
    return map_coordinates(a, [(np.mod(v, 1) * h).ravel(), (np.mod(u, 1) * w).ravel()], order=1, mode="wrap").reshape(np.shape(u))


def malla(f, lo, hi, res):
    """superficie f = 0 dentro de la caja, sin reducir"""
    lo, hi = np.array(lo, float), np.array(hi, float)
    n = np.ceil((hi - lo) / res).astype(int) + 1
    # primero en grueso: solo se afina cerca de la superficie
    k = 4
    m = (n + k - 1) // k + 1
    g = np.stack(np.meshgrid(*[lo[i] + np.arange(m[i]) * res * k for i in range(3)], indexing="ij"), -1).reshape(-1, 3)
    cerca = (np.abs(f(g)) < res * k * 2.2).reshape(m)
    d = np.full(n, 1.0, "f")
    ix = np.argwhere(cerca)
    if not len(ix):
        return np.zeros((0, 3)), np.zeros((0, 3), int)
    of = np.stack(np.meshgrid(*[np.arange(-k // 2, k // 2 + 1)] * 3, indexing="ij"), -1).reshape(-1, 3)
    q = (ix[:, None] * k + of[None]).reshape(-1, 3)
    q = q[((q >= 0) & (q < n)).all(1)]
    q = np.unique(q[:, 0] * n[1] * n[2] + q[:, 1] * n[2] + q[:, 2])
    I = np.stack(np.unravel_index(q, n), 1)
    d[I[:, 0], I[:, 1], I[:, 2]] = np.concatenate([f(lo + I[i : i + 300000] * res) for i in range(0, len(I), 300000)])
    if d.min() >= 0:
        return np.zeros((0, 3)), np.zeros((0, 3), int)
    v, t, _, _ = marching_cubes(d, 0, spacing=(res,) * 3)
    v = v + lo
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    vol = np.einsum("ij,ij->i", a, np.cross(b, c)).sum()
    return v, (t if vol > 0 else t[:, ::-1])


def suave_min(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


class Campo:
    """distancia con signo a la ropa puesta, en una rejilla y suavizada"""

    def __init__(s, C, sel, lo, hi, sigma, paso=0.007, telas=()):
        R, N = C.ropa()[sel], C.N[sel]
        for p in telas:  # faldas que ya cuelgan ahí
            q = p.V[: getattr(p, "salto", len(p.V))]
            q = q[q[:, 1] > lo[1] - 0.05]
            R, N = np.r_[R, q], np.r_[N, unit(q * [1, 0, 1])]
        s.lo, s.paso = np.array(lo) - 0.03, paso
        n = np.ceil((np.array(hi) + 0.03 - s.lo) / paso).astype(int) + 1
        g = np.stack(np.meshgrid(*[s.lo[i] + np.arange(n[i]) * paso for i in range(3)], indexing="ij"), -1).reshape(-1, 3)
        d, i = cKDTree(R).query(g, 4)
        w = 1 / (d + 1e-3) ** 2
        w /= w.sum(1, keepdims=True)
        q = ((g[:, None] - R[i]) * N[i]).sum(-1)
        # lejos de la superficie el plano tangente engaña: se usa la distancia con ese signo
        q = np.where(np.abs(q) < 0.6 * d, np.sign(q) * d, q)
        s.d = (q * w).sum(1).reshape(n)
        s.fino = gaussian_filter(s.d, 0.0085 / paso)
        s.d = gaussian_filter(s.d, sigma / paso)
        # suave, pero nunca por dentro de lo que cubre
        s.d = suave_min(s.d, s.fino + 0.0025, 0.012)

    def __call__(s, P, fino=False):
        q = ((P - s.lo) / s.paso).T
        return map_coordinates(s.fino if fino else s.d, q, order=1, mode="nearest")


class Tronco:
    """coordenadas del torso: th ángulo desde el frente, y altura, ax lejanía a los brazos, cu al cuello"""

    def __init__(s, C):
        s.C, s.J = C, C.J
        s.zc = C.J["chest"][2] * 0.5 + C.J["hips"][2] * 0.5

    def __call__(s, P):
        J = s.J
        o = {"x": P[:, 0], "y": P[:, 1], "z": P[:, 2] - s.zc}
        o["th"] = np.arctan2(P[:, 0], P[:, 2] - s.zc)
        a = J["uaL"]
        o["brazo"] = np.hypot(P[:, 1] - a[1] + 0.012, P[:, 2] - a[2])  # radio del hueco de la sisa
        o["cuello"] = np.hypot(P[:, 0], P[:, 2] - J["neck"][2])
        return o


class Miembro:
    """coordenadas de un brazo o una pierna: t a lo largo (0 arriba, 1 abajo), f ángulo desde `frente`, r radio"""

    def __init__(s, A, B, frente):
        s.A, s.B = np.array(A), np.array(B)
        s.L = np.linalg.norm(s.B - s.A)
        s.e = (s.B - s.A) / s.L
        s.u = unit(np.array(frente, float) - s.e * (np.array(frente, float) @ s.e))
        s.v = np.cross(s.e, s.u)

    def __call__(s, P):
        q = P - s.A
        t = q @ s.e
        a, b = q @ s.u, q @ s.v
        return {"x": P[:, 0], "y": P[:, 1], "z": P[:, 2], "t": t / s.L, "l": t, "f": np.arctan2(b, a), "r": np.hypot(a, b), "a": a, "b": b}

    def punto(s, t, f, r):
        return s.A + s.e * t * s.L + (s.u * np.cos(f) + s.v * np.sin(f)) * r


def en_lineas(x, y, lineas):
    """distancia a trazos [(x, y)…] en el plano, simétricos respecto a x = 0"""
    x = np.abs(x)
    d = np.full(len(x), 9.0)
    for pts in lineas:
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            dx, dy = x1 - x0, y1 - y0
            t = np.clip(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1)
            d = np.minimum(d, np.hypot(x - x0 - dx * t, y - y0 - dy * t))
    return d


class Forja:
    def __init__(s, C, telas=()):
        s.C, s.tr = C, Tronco(C)
        s.telas = telas
        s._campos = {}
        J = C.J
        s.todo = np.ones(len(C.X), bool)
        s.caja_t = ((-0.30, J["hips"][1] - 0.22, -0.26), (0.30, J["neck"][1] + 0.10, 0.28))

    def campo(s, clave, sel, lo, hi, sigma):
        return Campo(s.C, sel, lo, hi, sigma)

    def placa(s, campo, coord, mask, sale, mat, col, hueco, W, lo, hi, grosor=0.0035, relieve=None, filo=None, res=0.0028, tris=3500, extra=None, em=0.0, abre=0.0):
        """`mask(o)`: metros hasta el borde, positivo dentro · `sale`: aire bajo la placa · `relieve(o, m)`: metros hacia fuera
        `filo`: (material, color, radio) del cordón del canto · `extra(P)`: volumen que se suma (púas, cabujones)"""
        C = s.C

        def f(P):
            P = P.astype(float)
            d = campo(P)
            o = coord(P)
            o["P"] = P
            m = mask(o)
            h = sale(o) if callable(sale) else sale
            h = h + abre * sm(0.030, 0.0, m)
            top = grosor
            fondo = h - 0.006  # más gruesa que un vóxel; la cara de dentro se quita después
            # canto redondeado
            q = -suave_min(suave_min(-(d - h - top), m, 0.003), d - fondo, 0.0012)
            if extra:
                q = suave_min(q, extra(P), 0.006)
            return q.astype("f")

        v, t = malla(f, lo, hi, res)
        if len(v) < 30:
            return []
        # por dentro no se ve: fuera las caras interiores salvo junto al borde
        o = coord(v.astype(float))
        o["P"] = v
        m = mask(o)
        h = sale(o) if callable(sale) else np.full(len(v), sale)
        den = (campo(v) < h + abre * sm(0.030, 0.0, m) - 0.0025) & (m > 0.008)
        t = t[~den[t].all(1)]
        import fast_simplification

        v, t = fast_simplification.simplify(v.astype("f"), t.astype("i4"), target_count=min(tris, len(t) - 1))
        out = [s.pieza(v, t, mat, col, hueco, W, em)]
        if relieve:  # el grabado va al mapa de normales, texel a texel: nítido y sin gastar triángulos

            def alto(P):
                o = coord(P)
                o["P"] = P
                m = mask(o)
                return np.asarray(relieve(o, m), float) * sm(0.001, 0.004, m)

            out[0].alto = alto
        if filo:
            fm, fc, r = filo

            def g(P):
                P = P.astype(float)
                d = campo(P)
                o = coord(P)
                o["P"] = P
                m = mask(o)
                h = sale(o) if callable(sale) else sale
                h = h + abre * sm(0.030, 0.0, m)
                return (np.hypot(d - h - grosor * 0.6, m - r * 0.35) - r).astype("f")

            v, t = malla(g, lo, hi, min(res, r * 0.62))
            if len(v) > 30:
                v, t = fast_simplification.simplify(v.astype("f"), t.astype("i4"), target_count=min(max(260, int(tris * 0.45)), len(t) - 1))
                out.append(s.pieza(v, t, fm, fc, hueco, W, 0.0))
        return out

    def pieza(s, v, t, mat, col, hueco, W, em):
        v = np.asarray(v, float)
        uv = np.c_[v[:, 0] / 0.2 + 0.5, v[:, 1] / 0.3 + 0.5]
        p = Pieza(v, t, uv).de(mat, (1, 1, 1), em=em)
        p.col = col
        C = s.C
        if W == "piel":
            d, i = C.k.query(v, 8)
            w = 1 / (d + 0.01) ** 2
            p.W = np.einsum("ij,ijk->ik", w, C.W[i]) / w.sum(1, keepdims=True)
        else:
            p.W = np.zeros((len(v), len(HUESOS)))
            for b, k in W:
                p.W[:, HUESOS.index(b)] = k
        return poner(hueco, p)[0]

    # ───────────────────────── piezas de la armadura

    def peto(s, mat, col, filo, y0=None, escote=0.045, sisa=0.105, sigma=0.012, sale=0.006, relieve=None, pico=0.0, tris=5200, hueco="torso", abierto=0.0, alto=None, W="piel"):
        """coraza: del talle al cuello, con sisas"""
        C, J = s.C, s.C.J
        y0 = J["hips"][1] + 0.055 if y0 is None else y0
        sel = (C.brazo < 0.12) | (np.abs(C.X[:, 0]) < 0.15)
        lo, hi = (-0.27, y0 - 0.05 - pico, -0.24), (0.27, J["neck"][1] + 0.06, 0.27)
        c = Campo(C, sel, lo, hi, sigma)
        hom = J["shL"][1] + 0.005 if alto is None else alto

        def mask(o):
            baja = o["y"] - (y0 - pico * np.exp(-((o["th"] / 0.42) ** 2)))
            fr = np.where(o["z"] > 0, escote, escote * 0.35)
            sube = (J["neck"][1] + 0.004 - fr * np.exp(-((o["x"] / 0.060) ** 2)) + np.maximum(0, np.abs(o["x"]) - 0.055) * 0.4) - o["y"]
            cue = o["cuello"] - (0.070 + 0.35 * np.maximum(0, J["neck"][1] - 0.01 - o["y"]))
            sube = np.maximum(sube, np.minimum(cue, 0.05))
            r = sisa + 0.055 * np.clip((np.abs(o["x"]) - 0.21) / 0.05, 0, 1)
            si = np.where(np.abs(o["x"]) > 0.10, o["brazo"] - r + 3.0 * np.maximum(0, 0.155 - np.abs(o["x"])), 9)
            m = np.minimum(np.minimum(baja, sube), si)
            if alto is not None:
                m = np.minimum(m, hom - o["y"])
            if abierto:
                m = np.minimum(m, np.where(o["z"] > 0, np.abs(o["x"]) - abierto, 9))
            return m

        rel = (lambda o, m: relieve(o, m, c)) if relieve else None
        return s.placa(c, s.tr, mask, sale, mat, col, hueco, W, lo, hi, relieve=rel, filo=filo, tris=tris)

    def lado(s, L):
        J = s.C.J
        g = 1 if L == "L" else -1
        return J, g

    def hombrera(s, L, mat, col, filo, n=3, largo=0.62, sale=0.014, abre=0.010, ancho=1.75, relieve=None, extra=None, paso_=0.0055, cresta=0.0, pico=0.0, tris=2200, arriba=-0.36, hueco="manto", W=None):
        """hombrera de `n` láminas solapadas, la de arriba por encima"""
        C = s.C
        J, g = s.lado(L)
        A, B = J["ua" + L], J["la" + L]
        co = Miembro(A, B, (g * 0.55, 1.0, 0.02))
        x = C.X[:, 0] * g
        sel = (x > 0.09) & (C.X[:, 1] > A[1] - 0.34) & (C.brazo < 1.3) & ((C.brazo > -0.5) | (C.X[:, 1] > A[1] - 0.05))
        lo = np.minimum(A, B) - 0.15
        hi = np.maximum(A, B) + 0.15
        lo[1], hi[1] = B[1] + 0.02, A[1] + 0.20
        if g > 0:
            lo[0], hi[0] = 0.07, B[0] + 0.12
        else:
            lo[0], hi[0] = B[0] - 0.12, -0.07
        c = Campo(C, sel, lo, hi, 0.018)
        out = []
        cor = np.linspace(0.12, largo, n)
        LL = co.L
        for i in range(n):
            t1 = cor[i]
            t0 = arriba if i == 0 else cor[i - 1] - 0.10

            def mask(o, t0=t0, t1=t1, i=i):
                an = (ancho - 0.10 * i) * (0.86 + 0.14 * np.clip((o["t"] - t0) / (t1 - t0), 0, 1))
                abajo = t1 + pico * np.maximum(0, 1 - np.abs(o["f"]) / 0.9) / LL
                m = np.minimum((o["t"] - t0) * LL, (abajo - o["t"]) * LL)
                m = np.minimum(m, (an - np.abs(o["f"])) * 0.075)
                # no se mete en el cuello
                return np.minimum(m, np.abs(o["P"][:, 0]) - 0.105)

            def sal(o, t0=t0, t1=t1, i=i):
                k = np.clip((o["t"] - t0) / (t1 - t0), 0, 1)
                return sale + (n - 1 - i) * paso_ + abre * k**2

            def rel(o, m, i=i):
                r = cresta * np.exp(-((o["f"] / 0.16) ** 2)) if cresta else 0
                return r + (relieve(o, m, i) if relieve else 0)

            ex = extra(co, c, sal, i) if extra else None
            out += s.placa(c, co, mask, sal, mat, col, hueco, W or [("ua" + L, 0.62 + 0.38 * i / max(1, n - 1)), ("sh" + L, 0.38 - 0.38 * i / max(1, n - 1))], lo, hi, relieve=rel, filo=filo, tris=tris if i == 0 else int(tris * 0.7), extra=ex, grosor=0.0040)
        return out

    def brazal(s, L, mat, col, filo, a=0.14, b=0.93, sale=0.004, abre=0.010, relieve=None, tris=2200, dorso=None, extra=None):
        """antebrazo entero, abierto por dentro; `dorso`: placa añadida (material, color, relieve)"""
        C = s.C
        J, g = s.lado(L)
        A, B = J["la" + L], J["ha" + L]
        co = Miembro(A, B, (g * 0.45, 0.75, -0.35))
        sel = (C.lado == g) & (C.brazo > 0.75) & (C.brazo < 2.2)
        lo, hi = np.minimum(A, B) - 0.11, np.maximum(A, B) + 0.11
        c = Campo(C, sel, lo, hi, 0.009)
        LL = co.L

        def mask(o):
            pico = 0.10 * np.maximum(0, 1 - np.abs(o["f"]) / 1.1)
            return np.minimum(np.minimum((o["t"] - (a - pico)) * LL, (b - o["t"]) * LL), (2.55 - np.abs(o["f"])) * 0.045)

        sal = lambda o: sale + abre * sm(a + 0.30, a - 0.08, o["t"])
        W = "piel"
        out = s.placa(c, co, mask, sal, mat, col, "manos", W, lo, hi, relieve=(lambda o, m: relieve(o, m)) if relieve else None, filo=filo, tris=tris, extra=extra(co, c, sal, 0) if extra else None)
        if dorso:
            dm, dc, dr = dorso
            mk = lambda o: np.minimum(np.minimum((o["t"] - (a + 0.03)) * LL, (b - 0.07 - o["t"]) * LL), (0.78 - 0.25 * o["t"] - np.abs(o["f"])) * 0.045)
            out += s.placa(c, co, mk, lambda o: sal(o) + 0.0042, dm, dc, "manos", W, lo, hi, relieve=dr, filo=filo, tris=1300)
        return out

    def codera(s, L, mat, col, filo, r=0.052, relieve=None):
        C = s.C
        J, g = s.lado(L)
        A = J["la" + L]
        n = unit(np.array([g * 0.55, -0.15, -0.9]))
        co = Miembro(A - n * 0.02, A + n * 0.08, (0, 1, 0))
        sel = (C.lado == g) & (C.brazo > 0.5) & (C.brazo < 1.6)
        lo, hi = A - 0.10, A + 0.10
        c = Campo(C, sel, lo, hi, 0.014)
        mask = lambda o: r * (1 + 0.16 * np.cos(o["f"] * 2)) - o["r"] - np.where(o["l"] < 0.0, 9, 0)
        rel = lambda o, m: 0.006 * np.exp(-((o["r"] / 0.018) ** 2)) + (relieve(o, m) if relieve else 0)
        return s.placa(c, co, mask, 0.009, mat, col, "manos", [("la" + L, 0.55), ("ua" + L, 0.45)], lo, hi, relieve=rel, filo=filo, tris=1200)

    def greba(s, L, mat, col, filo, a=0.10, b=0.86, sale=0.012, relieve=None, cresta=0.007, tris=2600, rodilla=True, vuelta=1.95, extra=None, alas=0.0):
        C = s.C
        J, g = s.lado(L)
        A, B = J["ll" + L], J["ft" + L]
        co = Miembro(A, B, (g * 0.10, 0, 1.0))
        sel = (C.X[:, 0] * g > 0) & (C.X[:, 1] < A[1] + 0.16) & (np.abs(C.X[:, 0]) < 0.40)
        lo, hi = np.minimum(A, B) - [0.12, 0.02, 0.15], np.maximum(A, B) + [0.12, 0.13, 0.16]
        c = Campo(C, sel, lo, hi, 0.010)
        LL = co.L

        def mask(o):
            pico = 0.06 * np.maximum(0, 1 - np.abs(o["f"]) / 0.8)
            ab = b + 0.07 * np.maximum(0, 1 - np.abs(o["f"]) / 1.0)
            return np.minimum(np.minimum((o["t"] - (a - pico)) * LL, (ab - o["t"]) * LL), (vuelta - np.abs(o["f"])) * 0.055)

        rel = lambda o, m: cresta * np.exp(-((o["f"] / 0.13) ** 2)) + (relieve(o, m) if relieve else 0)
        out = s.placa(c, co, mask, sale, mat, col, "pies", [("ll" + L, 1.0)], lo, hi, relieve=rel, filo=filo, tris=tris, abre=0.003)
        if rodilla:
            mk = lambda o: np.minimum(0.062 * (1 + alas * np.clip(np.abs(o["f"]) - 0.35, 0, 0.6)) - np.hypot(o["l"] + 0.004, o["f"] * 0.058), (1.45 - np.abs(o["f"])) * 0.06)
            rr = lambda o, m: 0.010 * np.exp(-(np.hypot(o["l"] + 0.004, o["f"] * 0.06) / 0.024) ** 2) + 0.0022 * (np.abs(np.hypot(o["l"] + 0.004, o["f"] * 0.06) - 0.038) < 0.004)
            out += s.placa(c, co, mk, sale + 0.008, mat, col, "pies", [("ll" + L, 0.6), ("ul" + L, 0.4)], lo, hi, relieve=rr, filo=filo, tris=1500, extra=extra(co, c, lambda o: np.full(len(o["t"]), sale + 0.008), 0) if extra else None)
        return out

    def escarcela(s, mat, col, filo, centros=(0.95, -0.95), ancho=0.52, largo=0.17, n=3, sale=0.008, relieve=None, y=None, abre=0.018, tris=620, punta=0.35):
        """faldar de láminas a los lados de la cadera"""
        C, J = s.C, s.C.J
        y1 = J["hips"][1] + 0.050 if y is None else y
        sel = (C.brazo < 0.0) & (C.X[:, 1] < y1 + 0.12)
        lo, hi = (-0.32, y1 - largo - 0.06, -0.28), (0.32, y1 + 0.03, 0.30)
        c = Campo(C, sel, lo, hi, 0.022, telas=[p for p in s.telas if p.hueco == "cintura"])
        out = []
        h = largo / n
        for a0 in centros:
            for i in range(n):
                ya, yb = y1 - h * i + (0.010 if i else 0), y1 - h * (i + 1)

                def mask(o, ya=ya, yb=yb, i=i, a0=a0):
                    da = np.abs((o["th"] - a0 + np.pi) % TAU - np.pi)
                    w = ancho * (1 + 0.10 * i)
                    pie = yb - punta * h * np.maximum(0, 1 - da / w)
                    return np.minimum(np.minimum(ya - o["y"], o["y"] - pie), (w - da) * 0.17)

                sal = lambda o, i=i, ya=ya: sale + (n - 1 - i) * 0.004 + abre * np.clip((y1 - o["y"]) / largo, 0, 1.2) ** 1.4 + 0.004 * np.clip((ya - o["y"]) / h, 0, 1)
                out += s.placa(c, s.tr, mask, sal, mat, col, "cintura", [("hips", 1.0)], lo, hi, relieve=(lambda o, m, i=i, a0=a0: relieve(o, m, i, a0)) if relieve else None, filo=filo, tris=tris, res=0.0032)
        return out

    def gola(s, mat, col, filo, sale=0.010, alto=0.045, baja=0.055, relieve=None, tris=2000, hueco="torso"):
        """cuello de placa"""
        C, J = s.C, s.C.J
        ny = J["neck"][1]
        sel = (np.abs(C.X[:, 0]) < 0.2) & (C.X[:, 1] > ny - 0.2) & (C.X[:, 1] < ny + 0.10)
        lo, hi = (-0.20, ny - baja - 0.10, -0.20), (0.20, ny + alto + 0.03, 0.24)
        c = Campo(C, sel, lo, hi, 0.012)

        def mask(o):
            pie = ny - baja - 0.055 * np.exp(-((o["th"] / 0.45) ** 2)) * (o["z"] > 0) + 0.03 * (np.abs(o["th"]) / np.pi)
            return np.minimum(np.minimum(ny + alto - 0.030 * np.exp(-((o["th"] / 0.7) ** 2)) - o["y"], o["y"] - pie), 0.155 - o["cuello"])

        return s.placa(c, s.tr, mask, lambda o: sale + 0.008 * sm(0, alto, o["y"] - ny), mat, col, hueco, "piel", lo, hi, relieve=relieve, filo=filo, tris=tris)

    def emblema(s, nombre, donde, escala, normal, arriba=(0, 1, 0), hueso="chest", hueco="torso", mat=None, col=None, fuera=0.0, sin=(), tris=0.35):
        """cabeza esculpida (mascaras.py) en miniatura, como adorno de metal"""
        import fast_simplification
        import mascaras

        z = unit(np.array(normal, float))
        x = unit(np.cross(arriba, z))
        y = np.cross(z, x)
        out = []
        for k, (v, f, c, m) in enumerate(mascaras.partes(nombre)):
            if k in sin:
                continue
            v2, f2 = fast_simplification.simplify(v.astype("f"), f.astype("i4"), target_count=max(150, int(len(f) * tris)))
            _, i = cKDTree(v).query(v2)
            q = np.array(donde) + (v2 * escala) @ np.stack([x, y, z]) + z * fuera
            glow = m == "brillo"
            p = s.pieza(q, f2, m if glow or not mat else mat, c[i] if glow or not mat else (col if k == 0 else tuple(0.8 * a for a in col)), hueco, [(hueso, 1.0)] if isinstance(hueso, str) else hueso, 0.9 if glow else 0.0)
            out.append(p)
        return out


# ───────────────────────── relieves


def r_laminas(y1, h, alto=0.0045):
    """láminas horizontales solapadas por debajo de y1"""
    return lambda o, m, *_: np.where(o["y"] < y1, alto * ((y1 - o["y"]) / h % 1.0) ** 1.6, 0)


def r_musculos(k=0.55):
    """marca los músculos del cuerpo de debajo"""
    return lambda o, m, c: np.clip(k * (c(o["P"]) - c(o["P"], True)), -0.004, 0.010)


def r_trazos(lineas, ancho=0.0045, alto=0.0035, detras=False):
    """nervios en relieve dibujados de frente, simétricos"""
    return lambda o, m, *_: alto * sm(ancho, ancho * 0.35, en_lineas(o["x"], o["y"], lineas)) * ((o["z"] > 0) | detras)


def r_patron(nombre, rep, y0, y1, alto=0.003, filas=1):
    """dibujo repetido alrededor del cuerpo entre dos alturas"""
    return lambda o, m, *_: alto * relieve_de(nombre, o["th"] / TAU * rep, (o["y"] - y0) / (y1 - y0) * filas) * sm(0.0, 0.006, np.minimum(o["y"] - y0, y1 - o["y"])) * sm(0.004, 0.010, m)


def r_banda(nombre, rep, t0, t1, alto=0.003, fw=0.9):
    """banda de dibujo en un miembro, entre dos alturas t"""
    return lambda o, m, *_: alto * relieve_de(nombre, o["f"] / TAU * rep, (o["t"] - t0) / (t1 - t0)) * sm(0, 0.03, np.minimum(o["t"] - t0, t1 - o["t"]))


def r_remaches(paso=0.026, r=0.0042, dentro=0.012, alto=0.0045, por="f", k=0.06):
    """cabezas de remache a lo largo del borde"""

    def f(o, m, *_):
        a = o[por] * k if por == "f" else o["th"] * 0.16 + o["y"] * 0.6
        return alto * sm(r, r * 0.5, np.hypot((a / paso - np.round(a / paso)) * paso, m - dentro))

    return f


def r_estrias(n=7, alto=0.0030, fw=1.6):
    """estrías que se abren en abanico"""
    return lambda o, m, *_: alto * (0.5 + 0.5 * np.cos(np.clip(o["f"], -fw, fw) / fw * np.pi * n)) * sm(0.006, 0.016, m)


def suma(*fs):
    return lambda o, m, *k: sum(f(o, m, *k) for f in fs)


def puas(lista, curva=0.25):
    """púas sobre una lámina: [(lámina, t, ángulo, largo, radio)]"""

    def hacer(co, campo, sal, i):
        qs = [q[1:] for q in lista if q[0] == i]
        if not qs:
            return None
        fs = []
        for t, f, l, r in qs:
            # avanza por la dirección hasta tocar la placa
            rr = np.linspace(0.02, 0.24, 90)
            P = np.array([co.punto(t, f, x) for x in rr])
            d = campo(P) - sal(co(P))
            k = int(np.argmin(np.abs(d)))
            a = co.punto(t, f, rr[k] - 0.004)
            n = unit(co.punto(t, f, rr[k]) - co.punto(t, f, rr[k] - 0.02))
            m = a + n * l * 0.55 - co.e * l * curva * 0.12
            b = a + n * l - co.e * l * curva
            fs.append((a, m, b, r))

        def g(P):
            d = np.full(len(P), 9.0)
            for a, m, b, r in fs:
                for p, q, r0, r1 in ((a, m, r, r * 0.62), (m, b, r * 0.62, r * 0.06)):
                    e = q - p
                    h = np.clip((P - p) @ e / (e @ e), 0, 1)
                    d = np.minimum(d, np.linalg.norm(P - p - h[:, None] * e, axis=1) - (r0 + (r1 - r0) * h))
            return d

        return g

    return hacer
