"""Los seis campeones: qué se conserva del cuerpo base, de qué está hecho y qué piezas lleva cada mitología."""

import os

import numpy as np
from piezas import (
    TAU, Pieza, anillo, barril, curva, disco, esfera, extruir, hoja, lamina, media_luna, pluma, torno, tubo, unir, unit, vec,
)

AQUI = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else ""
ESC = {}

ORO = (0.83, 0.56, 0.20)
ORO_VIEJO = (0.62, 0.42, 0.17)
BRONCE = (0.55, 0.34, 0.16)
HIERRO = (0.42, 0.43, 0.46)
HIERRO_OSCURO = (0.17, 0.175, 0.195)
ACERO = (0.62, 0.64, 0.68)
CUERO = (0.16, 0.085, 0.045)
MADERA = (0.23, 0.13, 0.065)
HUESO = (0.70, 0.62, 0.47)
LAPIS = (0.035, 0.09, 0.36)
TURQUESA = (0.05, 0.42, 0.42)
JADE = (0.06, 0.30, 0.15)
OBSIDIANA = (0.015, 0.015, 0.02)
LACA = (0.018, 0.016, 0.02)
LACA_ROJA = (0.40, 0.025, 0.018)
MARFIL = (0.78, 0.71, 0.58)


def escultura(n):
    if not ESC:
        z = np.load(os.path.join(AQUI, "esculturas.npz"))
        ESC.update({k: z[k] for k in z.files})
    v = ESC[n + "_v"].astype(float)
    uv = np.c_[v[:, 0] / 0.2 + 0.5, v[:, 1] / 0.3 + 0.5]
    return Pieza(v, ESC[n + "_f"], uv)


def par(*ps):
    """la pieza y su reflejo en el otro lado"""
    return [q for p in ps for q in (p, p.espejo())]


def trazos(lineas, k, ancho, alto, z0=0.0):
    """signos con volumen a partir de segmentos en -1..1"""
    out = []
    for x0, y0, x1, y1 in lineas:
        a, b = vec(x0 * k[0], y0 * k[1]), vec(x1 * k[0], y1 * k[1])
        d = unit(b - a)
        n = vec(-d[1], d[0]) * ancho / 2
        e = d * ancho * 0.3
        out.append(extruir([a - n - e, b - n + e, b + n + e, a + n - e], alto, alto * 0.3).mover(0, 0, z0))
    return unir(out)


RUNAS = [
    [(0, -1, 0, 1), (-0.8, 0.2, 0, 1), (0.8, 0.2, 0, 1)],
    [(-0.6, -1, -0.6, 1), (-0.6, 1, 0.7, 0.3), (0.7, 0.3, -0.6, -0.2)],
    [(0, -1, 0, 1), (-0.8, 0.7, 0.8, -0.1), (-0.8, 0, 0.8, -0.8)],
    [(-0.7, -1, 0.7, 1), (0.7, -1, -0.7, 1)],
    [(-0.6, -1, -0.6, 1), (0.6, -1, 0.6, 1), (-0.6, 0.4, 0.6, -0.4)],
    [(0, -1, 0, 1), (0, 1, 0.8, 0.4), (0, 0.3, 0.8, -0.3)],
]


def remaches(puntos, r, normal, mat="oro", col=ORO_VIEJO, hueso="hips"):
    return [esfera(p, r, 8, 5).de(mat, col, hueso) for p in puntos]


def ovalo(c, rx, rz, y, a):
    return vec(c[0] + np.sin(a) * rx, y, c[2] + np.cos(a) * rz)


# ───────────────────────────────────────────────────────── armas
# La hoja sale por +Z, el filo va en X y el plano mira a ±Y.


def hoja_recta(z0, z1, ancho, grosor, punta=0.16, canal=0.42, nz=26):
    """acanalada, de sección en rombo con canal central"""
    out = []
    zs = np.linspace(z0, z1, nz)
    for z in zs:
        t = np.clip((z1 - z) / punta, 0, 1)
        w = ancho * (1 - 0.18 * (z - z0) / (z1 - z0)) * (t**0.55 if t < 1 else 1)
        g = grosor * (1 - 0.35 * (z - z0) / (z1 - z0)) * max(t, 0.12)
        c = canal * w * min(1, max(0, (z1 - punta * 1.5 - z) / 0.05))
        out.append([(w, 0), (w * 0.86, g * 0.42), (c + 0.001, g), (0, g * (0.5 if c > 0.001 else 1)), (-c - 0.001, g), (-w * 0.86, g * 0.42), (-w, 0), (-w * 0.86, -g * 0.42), (-c - 0.001, -g), (0, -g * (0.5 if c > 0.001 else 1)), (c + 0.001, -g), (w * 0.86, -g * 0.42)])
    A = np.array(out)
    n, m = A.shape[:2]
    V = np.concatenate([A, np.broadcast_to(zs[:, None, None], (n, m, 1))], -1)
    F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m)]
    F += [tuple(range(m))[::-1], tuple((n - 1) * m + j for j in range(m))]
    uv = np.stack(np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing="ij"), -1)
    return Pieza(V.reshape(-1, 3), F, uv.reshape(-1, 2))


def eje_z(perfil, n=16, aplana=1.0):
    """torneado a lo largo de +Z: perfil [(z, radio)]"""
    p = torno([(max(r, 1e-4), z) for z, r in perfil], n)
    V = p.V[:, [0, 2, 1]] * [1, -aplana, 1]
    p.V = V
    return p


def cordon(z0, z1, r, vueltas, n=120, g=0.0035, aplana=1.0):
    t = np.linspace(0, 1, n)
    P = np.c_[np.cos(t * TAU * vueltas) * r, np.sin(t * TAU * vueltas) * r * aplana, z0 + (z1 - z0) * t]
    return tubo(P, g, 5, arriba=(0, 0, 1))


def espada():
    H = "arma"
    P = [hoja_recta(0.125, 1.055, 0.036, 0.0075).de("acero", ACERO, H, angulo=24)]
    P.append(eje_z([(-0.085, 0.013), (-0.02, 0.0155), (0.04, 0.0145), (0.095, 0.0135)], 14, 0.82).de("cuero", CUERO, H))
    P.append(cordon(-0.075, 0.09, 0.0152, 11, g=0.0022, aplana=0.82).de("oro", ORO_VIEJO, H))
    g = extruir([(-0.105, 0.012), (-0.112, 0.0), (-0.1, -0.012), (-0.05, -0.016), (0, -0.019), (0.05, -0.016), (0.1, -0.012), (0.112, 0.0), (0.105, 0.012), (0.05, 0.009), (0, 0.013), (-0.05, 0.009)], 0.034, 0.005)
    P.append(Pieza(np.c_[g.V[:, 0], g.V[:, 2] - 0.017, g.V[:, 1] + 0.112], [f[::-1] for f in g.F], g.uv).de("hierro", HIERRO, H, dibujo="nudo"))
    for x in (-0.07, 0.07):
        P.append(anillo(0.0155, 0.0032, 18, 6).girar((0, 0, 1), np.pi / 2).escalar([1, 1.3, 1]).mover(x, 0, 0.11).de("oro", ORO, H))
    P.append(eje_z([(-0.098, 0.001), (-0.098, 0.03), (-0.106, 0.036), (-0.114, 0.03), (-0.114, 0.001)], 18, 0.5).de("oro", ORO_VIEJO, H))
    for x, r in ((-0.021, 0.017), (0, 0.022), (0.021, 0.017)):
        P.append(esfera((x, 0, -0.124), (r * 0.8, 0.0135, r), 12, 8).de("hierro", HIERRO, H))
    for s in (1, -1):
        for i in range(6):
            t = trazos(RUNAS[i], (0.0085, 0.02), 0.0036, 0.0022)
            z = 0.24 + i * 0.075
            t.marco((0, s * 0.0036, z), (s, 0, 0), (0, 0, 1), (0, s, 0))
            P.append(t.de("brillo", (0.10, 0.45, 0.62), H, em=1.0))
    return P


def escudo():
    H = "escudo"
    R = 0.41

    def domo(r):
        return 0.05 * (1 - (r / R) ** 2)

    P = []
    # tablones, cada uno con su color de pintura gastada
    tab = [(0.20, 0.045, 0.03), (0.06, 0.10, 0.17), (0.22, 0.155, 0.075), (0.20, 0.045, 0.03), (0.06, 0.10, 0.17), (0.22, 0.155, 0.075), (0.20, 0.045, 0.03)]
    w = 2 * R / 7
    for i in range(7):
        x0, x1 = -R + i * w + 0.0014, -R + (i + 1) * w - 0.0014

        def f(u, v, x0=x0, x1=x1):
            x = x0 + (x1 - x0) * u
            h = np.sqrt(np.maximum((R - 0.012) ** 2 - x * x, 1e-5))
            y = (v * 2 - 1) * h
            return x, y, domo(np.hypot(x, y)) - 0.004 * np.abs(u * 2 - 1) ** 6

        P.append(lamina(f, 7, 15, 0.012).de("madera_pintada", tab[i], H))
    aro = [(R - 0.034, domo(R - 0.034) + 0.007), (R - 0.03, domo(R) + 0.018), (R - 0.004, domo(R) + 0.016), (R + 0.008, 0.002), (R + 0.004, -0.012), (R - 0.02, -0.012), (R - 0.034, 0.0)]

    def al_frente(p):
        p.V = p.V[:, [0, 2, 1]] * [1, -1, 1]
        return p

    P.append(al_frente(torno(aro[::-1], 72)).de("hierro", HIERRO, H, dibujo="nudo"))
    P.append(al_frente(torno([(0.126, 0.044), (0.13, 0.058), (0.15, 0.064), (0.2, 0.058), (0.222, 0.05), (0.226, 0.036)][::-1], 64)).de("hierro", HIERRO_OSCURO, H, dibujo="nudo_ancho"))
    P.append(al_frente(torno([(0.001, 0.171), (0.012, 0.168), (0.02, 0.155), (0.045, 0.149), (0.07, 0.134), (0.088, 0.108), (0.096, 0.078), (0.1, 0.07), (0.126, 0.066), (0.132, 0.056)][::-1], 48)).de("acero", ACERO, H))
    P.append(al_frente(anillo(0.099, 0.006, 48, 8, 18)).mover(0, 0, 0.074).de("oro", ORO, H))
    for k in range(8):
        a = k * TAU / 8 + TAU / 16
        P.append(esfera((np.cos(a) * 0.119, np.sin(a) * 0.119, 0.068), 0.0075, 10, 6).de("oro", ORO, H))
    for k in range(4):
        a = k * TAU / 4
        x, y = vec(np.cos(a), np.sin(a), 0), vec(-np.sin(a), np.cos(a), 0)
        t = extruir([(0.215, -0.012), (0.3, -0.017), (0.345, -0.03), (0.375, -0.02), (0.375, 0.02), (0.345, 0.03), (0.3, 0.017), (0.215, 0.012)], 0.009, 0.003)
        t.V[:, 2] += domo(t.V[:, 0]) + 0.006
        P.append(t.marco((0, 0, 0), x, y, (0, 0, 1)).de("hierro", HIERRO, H))
        for r in (0.245, 0.35):
            P.append(esfera(x * r + vec(0, 0, domo(r) + 0.016), 0.008, 10, 6).de("oro", ORO, H))
    for k in range(20):
        a = (k + 0.5) * TAU / 20
        P.append(esfera((np.cos(a) * (R - 0.016), np.sin(a) * (R - 0.016), domo(R) + 0.018), 0.0058, 8, 5).de("oro", ORO_VIEJO, H))
    for k in range(8):
        a = k * TAU / 8 + TAU / 16
        t = trazos(RUNAS[k % 6], (0.016, 0.027), 0.0068, 0.004)
        r = vec(np.cos(a), np.sin(a), 0)
        t.marco(r * 0.176 + vec(0, 0, 0.0605), np.cross(r, (0, 0, 1)), r, (0, 0, 1))
        P.append(t.de("brillo", (0.10, 0.45, 0.62), H, em=1.0))
    P.append(extruir([(-0.015, -0.17), (0.015, -0.17), (0.015, 0.17), (-0.015, 0.17)], 0.014, 0.003).mover(0, 0, -0.03).de("madera", MADERA, H))
    P.append(tubo(curva([(-0.05, 0, -0.012), (-0.02, 0, -0.045), (0.02, 0, -0.045), (0.05, 0, -0.012)], 8), 0.011, 8, 0.5).de("cuero", CUERO, H))
    return P


def maza():
    """cetro solar: caña de loto con el anj y el disco"""
    H = "arma"
    P = [eje_z([(-0.2, 0.001), (-0.2, 0.012), (-0.18, 0.019), (-0.165, 0.013), (0.0, 0.0145), (0.2, 0.0138), (0.42, 0.013), (0.45, 0.018)], 16).de("madera", (0.10, 0.055, 0.03), H)]
    P.append(cordon(-0.09, 0.12, 0.0155, 15, g=0.0026).de("oro", ORO_VIEJO, H))
    for z in (-0.12, 0.14, 0.27, 0.4):
        P.append(eje_z([(z - 0.012, 0.014), (z - 0.009, 0.019), (z, 0.0205), (z + 0.009, 0.019), (z + 0.012, 0.014)], 18).de("oro", ORO, H, dibujo="bandas"))
    # flor de loto
    for k in range(8):
        a = k * TAU / 8
        d = vec(np.cos(a), np.sin(a), 0)
        P.append(hoja(d * 0.013 + vec(0, 0, 0.42), vec(0, 0, 1) + d * 0.55, d, 0.085, 0.034).de("oro", ORO if k % 2 else TURQUESA, H))
    # anj con el disco dentro del lazo
    lazo = [(np.sin(t) * 0.062 * (1 - 0.25 * np.cos(t)), 0, 0.64 - np.cos(t) * 0.088) for t in np.linspace(0.18, TAU - 0.18, 26)]
    P.append(tubo(lazo, 0.0135, 8, 0.75, arriba=(0, 1, 0)).de("oro", ORO, H, dibujo="bandas"))
    for d in (-1, 1):
        P.append(tubo([(d * 0.006, 0, 0.545), (d * 0.06, 0, 0.545), (d * 0.108, 0, 0.545)], [0.011, 0.014, 0.0195], 8, 0.7).de("oro", ORO, H, dibujo="bandas"))
    P.append(eje_z([(0.44, 0.02), (0.5, 0.0135), (0.56, 0.014)], 12, 0.8).de("oro", ORO, H))
    s = esfera((0, 0, 0.652), (0.036, 0.016, 0.046), 20, 12)
    P.append(s.de("brillo", (0.95, 0.42, 0.08), H, em=1.0))
    # cuernos de vaca y sol en la cima
    for d in (-1, 1):
        P.append(tubo(curva([(d * 0.008, 0, 0.73), (d * 0.055, 0, 0.752), (d * 0.068, 0, 0.8), (d * 0.046, 0, 0.848)], 10), np.linspace(0.011, 0.002, 10), 8).de("oro", ORO, H))
    P.append(esfera((0, 0, 0.79), (0.034, 0.017, 0.034), 20, 12).de("brillo", (0.95, 0.42, 0.08), H, em=1.0))
    return P


def macuahuitl():
    """madera tallada con navajas de obsidiana, curva como la serpiente de fuego"""
    H = "arma"

    def eje(z):
        return 0.12 * np.sin(np.clip((z - 0.12) / 0.62, 0, 1) ** 1.6 * 1.5)

    zs = np.linspace(0.12, 0.7, 22)

    def f(u, v):
        z = 0.12 + 0.58 * v
        w = 0.02 + 0.024 * np.sin(np.clip(v * 1.05, 0, 1) * np.pi) ** 0.5 + 0.008 * v
        return eje(z) + (u - 0.5) * 2 * w, 0 * u, z

    P = [lamina(f, 7, 22, 0.017).de("madera", (0.13, 0.06, 0.032), H, dibujo="greca")]
    P.append(eje_z([(-0.2, 0.001), (-0.2, 0.013), (-0.185, 0.02), (-0.17, 0.014), (0.0, 0.0145), (0.13, 0.0155)], 14).de("madera", (0.10, 0.045, 0.025), H))
    P.append(cordon(-0.1, 0.1, 0.0155, 14, g=0.0028).de("cuero", (0.28, 0.03, 0.02), H))
    for s in (1, -1):
        for i in range(8):
            z = 0.2 + i * 0.062
            v = (z - 0.12) / 0.58
            w = 0.02 + 0.024 * np.sin(min(v * 1.05, 1) * np.pi) ** 0.5 + 0.008 * v
            x = eje(z) + s * (w - 0.004)
            n = extruir([(0, -0.029), (0.021, -0.022), (0.03, -0.002), (0.023, 0.02), (0, 0.029)], 0.0075, 0.0032)
            n.V[:, 2] -= 0.00375
            t = unit(vec(eje(z + 0.01) - eje(z - 0.01), 0, 0.02))
            P.append(n.marco((x, 0, z), np.cross((0, 1, 0), t) * s, t, (0, 1, 0)).de("obsidiana", OBSIDIANA, H, angulo=16))
            if n.V[:, 0].size and s < 0:
                P[-1].F = [q[::-1] for q in P[-1].F]
    # cabeza de serpiente en la punta
    e = eje(0.7)
    P.append(esfera((e, 0, 0.7), (0.034, 0.021, 0.042), 14, 9).de("turquesa", TURQUESA, H))
    for y in (1, -1):
        P.append(esfera((e + 0.004, y * 0.0185, 0.708), (0.011, 0.007, 0.011), 10, 7).de("brillo", (0.55, 0.12, 0.95), H, em=1.0))
        P.append(disco(0.022, 0.006, 16).girar((1, 0, 0), 0 if y > 0 else np.pi).mover(eje(0.4), y * 0.0085, 0.4).de("turquesa", TURQUESA, H))
        P.append(esfera((eje(0.4), y * 0.0145, 0.4), (0.0085, 0.004, 0.0085), 10, 6).de("brillo", (0.55, 0.12, 0.95), H, em=1.0))
    for k in range(5):
        a = (k - 2) * 0.35
        for q in pluma((0, 0, -0.19), (np.sin(a), 0.15, -np.cos(a)), (0, 1, 0), 0.13, 0.02):
            P.append(q.de("pluma", (0.02, 0.22, 0.10) if k % 2 else (0.36, 0.03, 0.025), H))
    return P


def tanto(s):
    """curvo, con línea de temple; x es el filo"""
    H = "arma"
    L = 0.47

    def curv(z):
        return 0.10 * ((z - 0.05) / L) ** 2

    zs = np.linspace(0.052, L, 24)
    sec = []
    for z in zs:
        t = np.clip((L - z) / 0.07, 0, 1)
        w = 0.0155 * (1 - 0.22 * (z / L)) * (t**0.6 if t < 1 else 1) + 0.0006
        g = 0.0042 * max(t, 0.15)
        c = curv(z)
        sec.append([(c + w, 0), (c + w * 0.1, g), (c - w * 0.8, g * 0.9), (c - w, 0), (c - w * 0.8, -g * 0.9), (c + w * 0.1, -g)])
    A = np.array(sec)
    n, m = A.shape[:2]
    V = np.concatenate([A, np.broadcast_to(zs[:, None, None], (n, m, 1))], -1).reshape(-1, 3)
    F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m)]
    F += [tuple(range(m))[::-1], tuple((n - 1) * m + j for j in range(m))]
    uv = np.stack(np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing="ij"), -1).reshape(-1, 2)
    P = [Pieza(V, F, uv).de("temple", ACERO, H, angulo=20)]
    # línea de luz junto al lomo
    for y in (1, -1):
        pts = [(curv(z) - 0.004, y * 0.0043, z) for z in np.linspace(0.09, L * 0.78, 10)]
        P.append(tubo(pts, np.linspace(0.0021, 0.0009, 10), 5).de("brillo", (0.55, 0.85, 0.10), H, em=1.0))
    P.append(eje_z([(0.034, 0.012), (0.036, 0.034), (0.041, 0.037), (0.046, 0.034), (0.048, 0.012)], 24, 0.86).de("hierro", HIERRO_OSCURO, H, dibujo="ondas"))
    P.append(eje_z([(0.048, 0.0165), (0.064, 0.0155)], 14, 0.6).de("oro", ORO, H))
    P.append(eje_z([(-0.1, 0.0145), (-0.03, 0.0135), (0.034, 0.0155)], 14, 0.74).de("hueso", (0.62, 0.56, 0.46), H))
    for f in (0, np.pi):
        t = np.linspace(0, 1, 90)
        a = t * TAU * 5 * (1 if f else -1) + f
        P.append(tubo(np.c_[np.cos(a) * 0.0158, np.sin(a) * 0.0122, -0.095 + 0.126 * t], 0.0034, 5, 0.6, arriba=(0, 0, 1)).de("tela", (0.05, 0.012, 0.016), H))
    P.append(eje_z([(-0.112, 0.001), (-0.112, 0.012), (-0.106, 0.0165), (-0.094, 0.0165)], 14, 0.78).de("oro", ORO_VIEJO, H))
    for k in (-1, 1):
        P.append(tubo(curva([(0, 0, -0.11), (0.012 * k, 0.01, -0.15), (0.02 * k, 0.004, -0.19)], 7), np.linspace(0.0028, 0.0055, 7), 6).de("tela", LACA_ROJA, H))
    if s < 0:
        for p in P:
            p.V = p.V * [1, 1, -1]
            p.F = [q[::-1] for q in p.F]
    return P


def baston():
    """bastón de la encrucijada: tres lunas, tres caras, tres llaves"""
    H = "arma"
    P = [eje_z([(-0.93, 0.001), (-0.92, 0.01), (-0.86, 0.0145), (-0.4, 0.0135), (0.0, 0.0145), (0.5, 0.0135), (0.7, 0.014)], 14).de("madera", (0.055, 0.035, 0.03), H)]
    P.append(eje_z([(-0.935, 0.001), (-0.93, 0.007), (-0.87, 0.017), (-0.82, 0.0155)], 14).de("oro", ORO_VIEJO, H))
    P.append(cordon(-0.12, 0.12, 0.0155, 15, g=0.0025).de("tela", MARFIL, H))
    # serpientes que suben
    for f in (0, np.pi):
        t = np.linspace(0, 1, 60)
        a = f + t * TAU * 2.5
        r = 0.02 + 0.006 * np.sin(t * np.pi)
        P.append(tubo(np.c_[np.cos(a) * r, np.sin(a) * r, 0.3 + 0.4 * t], np.r_[np.linspace(0.002, 0.0062, 50), np.linspace(0.0062, 0.0095, 6), [0.009, 0.007, 0.004, 0.001]], 7, arriba=(0, 0, 1)).de("oro", ORO, H, dibujo="bandas"))
    for z in (0.2, 0.29, 0.71):
        P.append(eje_z([(z - 0.012, 0.0145), (z - 0.008, 0.02), (z, 0.022), (z + 0.008, 0.02), (z + 0.012, 0.0145)], 18).de("oro", ORO, H, dibujo="bandas"))
    # las tres lunas
    for k in range(3):
        a = k * TAU / 3
        d = vec(np.cos(a), np.sin(a), 0)
        n = np.cross((0, 0, 1), d)
        l = media_luna(0.062, 0.62, 24, 0.011, 0.003)
        l.V[:, 2] -= 0.0055
        P.append(l.marco(d * 0.052 + vec(0, 0, 0.815), d, (0, 0, 1), np.cross(d, (0, 0, 1))).de("plata", (0.78, 0.80, 0.84), H))
        P.append(tubo(curva([(0, 0, 0.71), d * 0.034 + vec(0, 0, 0.745), d * 0.052 + vec(0, 0, 0.768)], 6), 0.0065, 7).de("oro", ORO, H))
        P.append(esfera(d * 0.052 + vec(0, 0, 0.83), (0.017, 0.017, 0.022), 12, 8).de("brillo", (0.12, 0.45, 0.85), H, em=1.0))
    P.append(eje_z([(0.72, 0.012), (0.8, 0.0085), (0.88, 0.0075), (0.9, 0.014), (0.915, 0.009), (0.94, 0.007), (1.02, 0.0008)], 12).de("oro", ORO, H))
    P.append(esfera((0, 0, 0.905), 0.02, 14, 9).de("brillo", (0.12, 0.45, 0.85), H, em=1.0))
    return P


# ───────────────────────────────────────────────────────── trajes


def guerrero(H):
    P = []
    c = vec(0, 1.838, 0.028)
    k = "head"
    # yelmo de anteojos
    cup = [(0.1165, -0.012), (0.1185, 0.0), (0.117, 0.03), (0.106, 0.065), (0.082, 0.094), (0.045, 0.11), (0.0005, 0.115)]
    P.append(torno(cup, 40).escalar([0.92, 1, 1.12]).mover(*c).de("hierro", HIERRO, k))
    P.append(torno([(0.118, -0.018), (0.1235, -0.015), (0.1245, 0.0), (0.1235, 0.015), (0.118, 0.018)], 48).escalar([0.92, 1, 1.12]).mover(*c).de("oro", ORO, k, dibujo="nudo"))
    for eje in (0, 1):
        pts = []
        for t in np.linspace(-1.45, 1.45, 17):
            r, y = np.sin(t) * 0.1205, 0.006 + np.cos(t) * 0.1125
            pts.append(c + (vec(0, y, r * 1.12) if eje else vec(r * 0.92, y, 0)))
        P.append(tubo(pts, 0.011, 8, 0.42, arriba=(1, 0, 0) if eje else (0, 0, 1)).de("oro", ORO_VIEJO, k, dibujo="nudo"))
    P.append(torno([(0.016, 0), (0.017, 0.007), (0.01, 0.012), (0.008, 0.03), (0.001, 0.046)], 14).mover(0, c[1] + 0.112, c[2]).de("oro", ORO, k))
    for s in (1, -1):
        a = anillo(0.0275, 0.0062, 26, 8).girar((1, 0, 0), np.pi / 2 - 0.1).escalar([1.12, 0.86, 1]).girar((0, 1, 0), s * 0.32).mover(s * 0.036, c[1] - 0.036, 0.146)
        P.append(a.de("hierro", HIERRO, k))
    P.append(tubo([(0, c[1] - 0.004, 0.161), (0, c[1] - 0.04, 0.172), (0, c[1] - 0.076, 0.18)], [0.0085, 0.0075, 0.0105], 8, 0.6).de("hierro", HIERRO, k))
    for s in (1, -1):
        g = barril((0, c[1], c[2]), -0.012, -0.105, 0.111, 0.13, lambda v: -0.05 * v, 8, 6, 0.004, a0=1.05 if s > 0 else -1.75, arco=0.7)
        P.append(g.de("cuero", CUERO, k, dibujo="escamas"))
    # cabeza de lobo sobre el hombro izquierdo
    L = escultura("lobo").girar((1, 0, 0), 0.32).girar((0, 1, 0), 0.30).escalar(1.22).mover(0.315, 1.655, 0.035)
    P.append(L.de("pelo_lobo", (0.30, 0.29, 0.28), [("shL", 0.75), ("chest", 0.25)]))
    # martillo al cuello
    P.append(extruir([(-0.032, 0), (0.032, 0), (0.034, 0.024), (0.011, 0.026), (0.008, 0.062), (-0.008, 0.062), (-0.011, 0.026), (-0.034, 0.024)], 0.013, 0.003).girar((1, 0, 0), -0.16).mover(0.0, 1.365, 0.176).de("plata", (0.66, 0.67, 0.70), "chest", dibujo="nudo"))
    # aros de juramento
    for s, n in ((1, 2), (-1, 2)):
        sh, el = vec(s * 0.258, 1.545, -0.01), vec(s * 0.492, 1.312, -0.02)
        d = unit(el - sh)
        for i in range(n):
            o = sh + d * (0.165 + i * 0.034)
            a = anillo(0.0735 - i * 0.0015, 0.0072, 30, 8, 12)
            P.append(a.marco(o, np.cross(d, (0, 0, 1)), d, (0, 0, 1)).de("oro", ORO, "uaL" if s > 0 else "uaR"))
    # cinturón ancho con hebilla y faldar de placas
    P.append(barril((0, 0, 0), 1.035, 1.105, 0.213, 0.176, None, 48, 4, 0.012, z0=0.006).de("cuero", CUERO, "cuerpo", dibujo="nudo_ancho"))
    P.append(disco(0.058, 0.02, 32).girar((1, 0, 0), np.pi / 2).mover(0, 1.07, 0.185).de("oro", ORO, "hips", dibujo="escudo_nudo"))
    for r in (0.028, 0.044):
        P.append(anillo(r, 0.0042, 30, 7, 9).girar((1, 0, 0), np.pi / 2).mover(0, 1.07, 0.203).de("hierro", HIERRO, "hips"))
    P += remaches([ovalo((0, 0, 0.006), 0.222, 0.185, 1.07, a) for a in np.linspace(0.5, TAU - 0.5, 14)], 0.009, None)
    # brazales con placa
    for s in (1, -1):
        a, b = vec(s * 0.492, 1.312, -0.02), vec(s * 0.69, 1.114, 0)
        d = unit(b - a)
        for i in range(4):
            o = a + d * (0.07 + i * 0.044)
            n = unit(vec(s * 0.55, 0.55, -0.25))
            t = np.cross(d, n)
            pl = extruir([(-0.034, -0.021), (0.034, -0.021), (0.03, 0.019), (0, 0.027), (-0.03, 0.019)], 0.008, 0.0025)
            pl.V[:, 2] -= pl.V[:, 0] ** 2 * 9
            P.append(pl.marco(o + n * (0.066 - i * 0.0035), t, -d, n).de("hierro", HIERRO, "laL" if s > 0 else "laR", dibujo="bandas"))
    base = {
        "body": dict(mat="piel", otro="tela", col=None),
        "runes": dict(mat="brillo", quitar=False),
        "leather": dict(mat="cuero"),
        "metal": dict(mat="hierro"),
        "fur": dict(mat="pelo_lobo"),
        "hair": dict(mat="pelo", quitar=lambda v: (v[:, 1] > 1.872) & (v[:, 2] > -0.06)),
        "cloth": dict(mat="pelo_lobo"),
        "mano": dict(mat="piel"),
    }
    return P, base, {"armaR": espada(), "escudo": escudo()}


def cazador(H):
    P = []
    k = "head"
    # astas de ciervo que nacen de la capucha
    for s in (1, -1):
        b = vec(s * 0.052, 1.815, -0.01)
        tr = curva([b, b + vec(s * 0.05, 0.07, -0.045), b + vec(s * 0.13, 0.15, -0.075), b + vec(s * 0.165, 0.27, -0.04), b + vec(s * 0.12, 0.375, 0.01)], 20)
        P.append(tubo(tr, np.linspace(0.0155, 0.0035, 20), 9).de("asta", (0.36, 0.25, 0.15), k))
        P.append(torno([(0.022, -0.004), (0.024, 0.004), (0.017, 0.012)], 12).mover(*(b + vec(s * 0.004, 0.004, 0))).de("asta", (0.30, 0.2, 0.12), k))
        for i, d, l in ((3, (s * 0.1, 0.4, 0.9), 0.085), (8, (s * 0.35, 0.75, 0.75), 0.115), (12, (s * 0.8, 0.6, -0.1), 0.095), (15, (s * -0.2, 0.75, 0.75), 0.075)):
            d = unit(d)
            q = curva([tr[i], tr[i] + d * l * 0.5, tr[i] + d * l * 0.85 + vec(0, l * 0.2, 0)], 7)
            P.append(tubo(q, np.linspace(0.0105, 0.002, 7), 7).de("asta", (0.40, 0.29, 0.18), k))
        for i in (5, 9):
            P.append(anillo(0.0155 - i * 0.0004, 0.0032, 14, 6, 5).marco(tr[i], (1, 0, 0), unit(tr[i + 1] - tr[i]), (0, 0, 1)).de("oro", ORO, k))
    # torques
    P.append(anillo(0.079, 0.0092, 40, 10, 15, arco=TAU - 0.75, a0=0.375).escalar([1.02, 1, 0.98]).girar((1, 0, 0), 0.22).mover(0, 1.545, 0.006).de("oro", ORO, "neck"))
    for s in (1, -1):
        P.append(esfera((s * 0.030, 1.531, 0.082), 0.0165, 14, 9).de("oro", ORO, "neck", dibujo="triskel"))
    # triskel en el pecho y broche en el hombro
    P.append(disco(0.047, 0.011, 30).girar((1, 0, 0), np.pi / 2 - 0.1).mover(-0.0, 1.405, 0.139).de("bronce", BRONCE, "chest", dibujo="triskel"))
    for j in range(3):
        a = j * TAU / 3 + np.pi / 2
        t = np.linspace(0, 1, 18)
        r = 0.0035 + 0.0165 * t
        q = np.c_[np.cos(a) * 0.019 + np.cos(a + t * TAU * 1.15) * r * 0.85, np.sin(a) * 0.019 + np.sin(a + t * TAU * 1.15) * r * 0.85, np.zeros(18)]
        P.append(tubo(q, 0.0021, 6).girar((1, 0, 0), -0.1).mover(0, 1.405, 0.1515).de("oro", ORO, "chest"))
    P.append(anillo(0.031, 0.0045, 26, 7, arco=TAU - 0.6, a0=0.3).girar((1, 0, 0), np.pi / 2 - 0.35).mover(0.135, 1.505, 0.098).de("oro", ORO, "chest"))
    P.append(tubo([(0.093, 1.535, 0.092), (0.178, 1.47, 0.108)], [0.0035, 0.0012], 6).de("oro", ORO, "chest"))
    # manto de hojas de roble sobre los hombros
    rng = np.random.default_rng(4)
    verdes = [(0.06, 0.105, 0.03), (0.10, 0.12, 0.035), (0.17, 0.12, 0.035), (0.045, 0.085, 0.04), (0.20, 0.09, 0.03)]
    for fila in range(4):
        n = 20 - fila
        for i in range(n):
            a = -np.pi + (i + 0.5 * (fila % 2)) * TAU / n
            if abs(a) < 0.62 + 0.1 * fila:
                continue
            q = fila / 3
            rx, rz, y = 0.112 + 0.11 * q, 0.085 + 0.062 * q, 1.548 - 0.062 * q
            o = vec(np.sin(a) * rx, y + 0.012 * np.cos(2 * a), np.cos(a) * rz - 0.02)
            fuera = unit(vec(np.sin(a), 0.75 - 0.55 * q, np.cos(a)))
            ab = unit(vec(np.sin(a) * 0.9, -0.55 - 0.7 * q, np.cos(a) * 0.9)) + rng.normal(0, 0.12, 3)
            P.append(hoja(o, ab, fuera, 0.088 + rng.uniform(-0.01, 0.014), 0.05).de("hoja", verdes[rng.integers(5)], "cuerpo"))
    # faldar de hojas largas y cinturón de placas
    for i in range(13):
        a = (i - 6) * 0.43
        if abs(a) < 0.3:
            continue
        o = ovalo((0, 0, 0), 0.176, 0.138, 1.03, a)
        f = unit(vec(np.sin(a), 0.1, np.cos(a)))
        P.append(hoja(o, vec(0, -1, 0) + f * 0.28, f, 0.17, 0.075).de("cuero", (0.11, 0.09, 0.045), "cuerpo", dibujo="triskel"))
    P.append(barril((0, 0, 0), 1.018, 1.058, 0.176, 0.137, None, 44, 4, 0.009).de("cuero", CUERO, "cuerpo", dibujo="nudo_ancho"))
    P.append(disco(0.036, 0.013, 26).girar((1, 0, 0), np.pi / 2).mover(0, 1.04, 0.142).de("oro", ORO, "hips", dibujo="triskel"))
    # brazales en espiral
    for s in (1, -1):
        a, b = vec(s * 0.39, 1.3, -0.02), vec(s * 0.578, 1.115, 0)
        d = unit(b - a)
        t = np.linspace(0, 1, 70)
        x, y = unit(np.cross(d, (0, 0, 1))), None
        y = np.cross(d, x)
        ang = t * TAU * 4
        r = 0.052 - 0.013 * t
        pts = a + d * (0.06 + 0.13 * t)[:, None] + x * (np.cos(ang) * r)[:, None] + y * (np.sin(ang) * r)[:, None]
        P.append(tubo(pts, np.r_[0.001, np.full(68, 0.0044), 0.001], 7).de("bronce", BRONCE, "laL" if s > 0 else "laR"))
    base = {
        "body": dict(mat="piel", otro="tela"),
        "leather": dict(mat="cuero"),
        "metal": dict(mat="bronce", tinte=BRONCE),
        "fur": dict(mat="pelo_lobo", tinte=(0.20, 0.15, 0.10), quitar=lambda v: (v[:, 1] > 1.835) & (np.abs(v[:, 0]) > 0.028)),
        "hair": dict(mat="pelo", tinte=(0.42, 0.15, 0.05)),
        "plumas": dict(mat="pluma", tinte=(0.10, 0.13, 0.06), quitar=lambda v: v[:, 1] > 1.80),
        "cloth": dict(mat="tela", tinte=(0.06, 0.12, 0.07), dibujo=("tartan", 0.4, 1.7, 7)),
        "mano": dict(mat="piel"),
    }
    return P, base, {}


def sacerdote(H):
    P = []
    k = "head"
    c = vec(0, 1.80, 0.02)
    # nemes: casco rayado con caídas al pecho

    def casco(u, v):
        a = 0.95 + u * (TAU - 1.9)
        t = v * 1.5
        ab = np.clip((v - 0.62) / 0.38, 0, 1)
        r = np.sin(np.minimum(t, 1.05) / 1.05 * np.pi / 2) ** 0.8
        an = 1 + 0.42 * ab * np.abs(np.sin(a)) ** 0.7
        return c[0] + np.sin(a) * 0.115 * r * an, c[1] + 0.115 * np.cos(np.minimum(t, 1.05) / 1.05 * np.pi / 2) - 0.02 - 0.15 * ab, c[2] + np.cos(a) * 0.125 * r * (1 + 0.12 * ab) - 0.006

    P.append(lamina(casco, 40, 18, 0.007).de("nemes", ORO, k, dibujo="nemes"))
    # frente cerrado
    P.append(barril(c, -0.004, 0.042, 0.1155, 0.127, lambda v: -0.02 * v, 34, 4, 0.007, a0=-1.15, arco=2.3).de("oro", ORO, k, dibujo="bandas"))
    P.append(lamina(lambda u, v: (c[0] + np.sin((u - 0.5) * 2.3) * 0.112 * np.cos(v * 1.35), c[1] + 0.035 + 0.066 * np.sin(v * 1.45), c[2] + np.cos((u - 0.5) * 2.3) * 0.124 * np.cos(v * 1.35)), 22, 9, 0.006).de("nemes", ORO, k, dibujo="nemes"))
    for s in (1, -1):

        def caida(u, v, s=s):
            x = s * (0.10 - 0.012 * v + (u - 0.5) * (0.05 + 0.026 * v))
            z = 0.055 + 0.115 * np.sin(np.minimum(v * 1.6, 1.25)) + 0.012 * np.cos((u - 0.5) * 3)
            return x, 1.745 - 0.235 * v, z

        q = lamina(caida, 7, 14, 0.009)
        P.append(q.de("nemes", ORO, [("chest", 0.55), ("neck", 0.25), ("head", 0.2)], dibujo="nemes"))
    # cobra y disco del sol
    cob = curva([(0, c[1] + 0.02, 0.146), (0, c[1] + 0.045, 0.168), (0, c[1] + 0.08, 0.16), (0, c[1] + 0.108, 0.168), (0, c[1] + 0.112, 0.192)], 16)
    P.append(tubo(cob, np.r_[np.linspace(0.006, 0.0075, 12), 0.0095, 0.0105, 0.009, 0.004], 9).de("oro", ORO, k, dibujo="bandas"))
    P.append(lamina(lambda u, v: ((u - 0.5) * 0.054 * np.sin(np.pi * np.clip(v, 0.03, 0.97)) ** 0.7, c[1] + 0.034 + 0.07 * v, 0.166 - 0.006 * np.cos((u - 0.5) * 3)), 8, 9, 0.004).de("esmalte", LAPIS, k, dibujo="bandas"))
    P.append(torno([(0.001, -0.013), (0.075, -0.011), (0.096, -0.004), (0.098, 0.0), (0.096, 0.004), (0.075, 0.011), (0.001, 0.013)], 44).girar((1, 0, 0), np.pi / 2).mover(0, c[1] + 0.225, 0.0).de("oro", ORO, k, dibujo="rayos"))
    P.append(torno([(0.001, 0.02), (0.045, 0.016), (0.066, 0.009)][::-1], 36).girar((1, 0, 0), np.pi / 2).mover(0, c[1] + 0.225, 0.0).de("brillo", (0.95, 0.42, 0.08), k, em=0.8))
    for s in (1, -1):
        P.append(tubo(curva([(s * 0.012, c[1] + 0.095, 0.0), (s * 0.075, c[1] + 0.13, 0), (s * 0.128, c[1] + 0.21, 0), (s * 0.105, c[1] + 0.32, 0)], 16), np.linspace(0.014, 0.0025, 16), 10).de("oro", ORO, k))
    # barba postiza
    P.append(tubo(curva([(0, 1.635, 0.155), (0, 1.575, 0.176), (0, 1.52, 0.19), (0, 1.49, 0.208)], 12), [0.016, 0.0175, 0.018, 0.0178, 0.0172, 0.0168, 0.0165, 0.0165, 0.0168, 0.017, 0.015, 0.006], 12).de("oro", ORO, k, dibujo="trenza"))
    # collar ancho
    P.append(barril((0, 0, 0), 1.60, 1.43, 0.112, 0.115, lambda v: 1.35 * v**0.8, 64, 9, 0.008, z0=0.004).de("esmalte", ORO, "cuerpo", dibujo="usej"))
    # alas de halcón en los hombros
    for s in (1, -1):
        for fila, (n, l, w, col) in enumerate(((7, 0.21, 0.042, LAPIS), (6, 0.15, 0.04, TURQUESA), (5, 0.095, 0.038, ORO))):
            for i in range(n):
                q = (i / (n - 1) - 0.5) * 2
                o = vec(s * (0.235 - fila * 0.012), 1.60 + 0.012 * fila - 0.012 * q * q, 0.105 * q - 0.012)
                h = unit(vec(s * 0.86, -0.50 + 0.10 * fila, 0.42 * q))
                nn = unit(vec(s * 0.5, 0.86, 0.1 * q))
                for e in pluma(o + nn * (0.012 + 0.012 * fila), h, nn, l, w, 0.35):
                    P.append(e.de("esmalte", col, [("uaL" if s > 0 else "uaR", 0.6), ("shL" if s > 0 else "shR", 0.4)], dibujo="borde"))
        P.append(disco(0.036, 0.014, 26).girar((0, 0, 1), -s * 0.55).mover(s * 0.232, 1.632, -0.01).de("oro", ORO, "shL" if s > 0 else "shR", dibujo="rayos"))
    # cinturón, escarabajo y anj colgante
    P.append(barril((0, 0, 0), 1.0, 1.062, 0.242, 0.215, None, 52, 4, 0.012, z0=0.012).de("esmalte", ORO, "cuerpo", dibujo="usej"))
    P.append(esfera((0, 1.03, 0.236), (0.034, 0.042, 0.022), 18, 11).de("esmalte", LAPIS, "hips"))
    P.append(esfera((0, 1.066, 0.242), (0.02, 0.013, 0.013), 12, 8).de("esmalte", LAPIS, "hips"))
    P.append(tubo([(0, 1.052, 0.262), (0, 0.992, 0.256)], 0.0018, 5).de("oro", ORO, "hips"))
    for s in (1, -1):
        for i in range(7):
            a = 0.25 + i * 0.13
            for e in pluma((s * 0.03, 1.028 + 0.006 * i, 0.238), (s * np.cos(a * 0.9), np.sin(a) * 0.62 - 0.12, -0.12), (0, 0, 1), 0.115 - i * 0.008, 0.02, 0.1)[:1]:
                P.append(e.de("esmalte", (LAPIS, TURQUESA, ORO)[i % 3], "hips", dibujo="borde"))
    # brazaletes
    for s in (1, -1):
        a, b = vec(s * 0.497, 1.313, -0.02), vec(s * 0.69, 1.12, 0)
        d = unit(b - a)
        for t0, r in ((0.10, 0.074), (0.185, 0.066)):
            q = torno([(r - 0.004, -0.016), (r + 0.004, -0.014), (r + 0.005, 0), (r + 0.004, 0.014), (r - 0.004, 0.016)], 30)
            P.append(q.marco(a + d * t0, np.cross(d, (0, 0, 1)), d, (0, 0, 1)).de("esmalte", ORO, "laL" if s > 0 else "laR", dibujo="usej"))
    lino = (0.70, 0.64, 0.52)
    base = {
        "body": dict(mat="piel", otro="lino", tinte_tela=lino, tinte_piel=(0.36, 0.20, 0.11)),
        "leather": dict(mat="lino", tinte=(0.62, 0.56, 0.45), quitar=lambda v: v[:, 1] > 1.52),
        "metal": dict(mat="oro", tinte=ORO, quitar=lambda v: (v[:, 1] > 1.2) & (np.abs(v[:, 0]) > 0.14) & (np.abs(v[:, 0]) < 0.5)),
        "hair": dict(quitar=True),
        "stole": dict(mat="lino", tinte=(0.75, 0.68, 0.54), em0=True, dibujo=("jeroglificos", 1.05, 1.7, 0)),
        "robe": dict(mat="lino", tinte=lino, dibujo=("cenefa_egipcia", 0.10, 0.36, 9)),
        "stR": dict(mat="lino", tinte=(0.78, 0.71, 0.56), em0=True, dibujo=("jeroglificos", 0.33, 1.03, 0)),
        "stL": dict(mat="lino", tinte=(0.78, 0.71, 0.56), em0=True, dibujo=("jeroglificos", 0.33, 1.03, 0)),
        "capa": dict(mat="lino", tinte=(0.06, 0.13, 0.36), em0=True, dibujo=("cenefa_egipcia", 1.06, 1.26, 5)),
        "charms": dict(mat="oro", tinte=ORO),
        "mano": dict(mat="piel", tinte=(0.36, 0.20, 0.11)),
    }
    return P, base, {"armaR": maza()}


def brujo(H):
    P = []
    k = "head"
    e = vec(0, 1.848, 0.118)
    P.append(escultura("calavera").escalar(1.13).girar((1, 0, 0), 0.1).mover(*e).de("mosaico", TURQUESA, k))
    for s in (1, -1):
        o = e + vec(s * 0.0405, 0.002, 0.018)
        P.append(esfera(o, (0.0165, 0.0165, 0.011), 14, 9).de("hueso", (0.82, 0.78, 0.68), k))
        P.append(esfera(o + vec(0, 0, 0.009), (0.0085, 0.0085, 0.0045), 12, 7).de("brillo", (0.55, 0.12, 0.95), k, em=1.0))
        # orejeras
        P.append(disco(0.034, 0.02, 26).girar((0, 0, 1), -s * np.pi / 2).mover(s * 0.104, 1.80, 0.055).de("oro", ORO, k, dibujo="rayos"))
        P.append(disco(0.02, 0.008, 20).girar((0, 0, 1), -s * np.pi / 2).mover(s * 0.125, 1.80, 0.055).de("turquesa", TURQUESA, k))
        P.append(tubo([(s * 0.12, 1.775, 0.055), (s * 0.122, 1.70, 0.057)], [0.004, 0.0085], 8).de("jade", JADE, k))
    # penacho de quetzal
    cb = vec(0, 1.90, 0.02)
    P.append(barril((0, 0, 0.02), 1.915, 1.962, 0.118, 0.142, lambda v: 0.05 * v, 30, 4, 0.010, a0=-1.75, arco=3.5).de("oro", ORO, k, dibujo="greca"))
    for a in np.linspace(-1.35, 1.35, 11):
        P.append(disco(0.0135, 0.007, 16).marco(vec(np.sin(a) * 0.127, 1.94, 0.02 + np.cos(a) * 0.152), (np.cos(a), 0, -np.sin(a)), (np.sin(a), 0, np.cos(a)), (0, -1, 0)).de("turquesa", TURQUESA, k))
    for n, l, w, col, dz, ab in ((21, 0.46, 0.036, (0.015, 0.20, 0.085), -0.035, 1.42), (17, 0.27, 0.036, (0.03, 0.16, 0.30), -0.015, 1.36), (15, 0.17, 0.034, (0.42, 0.03, 0.022), 0.004, 1.30), (13, 0.09, 0.03, (0.72, 0.62, 0.42), 0.02, 1.22)):
        for i in range(n):
            a = (i / (n - 1) - 0.5) * 2 * ab
            largo = l * (1 - 0.16 * abs(a) / ab)
            o = vec(np.sin(a) * 0.105, 1.935 + 0.03 * np.cos(a), dz)
            for q in pluma(o, (np.sin(a), np.cos(a) * 0.95 + 0.12, -0.26), (0, 0.12, 1), largo, w, -0.16)[: 2 if l > 0.4 else 1]:
                P.append(q.de("pluma", col, k))
    # collar de jade con corazones y pectoral de obsidiana
    for i in range(27):
        a = (i - 13) * 0.115
        r = 1 + 0.12 * np.cos(a)
        P.append(esfera((np.sin(a) * 0.150 * r, 1.565 - 0.085 * np.cos(a) ** 2, np.cos(a) * 0.150 * r - 0.012), 0.0115 if i % 3 else 0.015, 10, 7).de("jade", JADE if i % 3 else TURQUESA, "chest"))
    pe = extruir([(-0.082, -0.05), (0.082, -0.05), (0.082, 0.012), (0.056, 0.012), (0.056, 0.034), (0.028, 0.034), (0.028, 0.054), (-0.028, 0.054), (-0.028, 0.034), (-0.056, 0.034), (-0.056, 0.012), (-0.082, 0.012)], 0.016, 0.004)
    P.append(pe.girar((1, 0, 0), -0.12).mover(0, 1.40, 0.135).de("oro", ORO, "chest", dibujo="greca"))
    P.append(disco(0.036, 0.011, 30).girar((1, 0, 0), np.pi / 2 - 0.12).mover(0, 1.40, 0.151).de("obsidiana", OBSIDIANA, "chest"))
    P.append(anillo(0.036, 0.005, 30, 8, 10).girar((1, 0, 0), np.pi / 2 - 0.12).mover(0, 1.40, 0.158).de("oro", ORO, "chest"))
    # espejo humeante a la espalda
    P.append(disco(0.098, 0.018, 40).girar((1, 0, 0), -np.pi / 2 + 0.06).mover(0, 1.40, -0.152).de("mosaico", TURQUESA, "chest", dibujo="rayos"))
    P.append(disco(0.062, 0.01, 34).girar((1, 0, 0), -np.pi / 2 + 0.06).mover(0, 1.40, -0.168).de("obsidiana", OBSIDIANA, "chest"))
    # cinturón de calaveras pequeñas y paño
    P.append(barril((0, 0, 0), 1.035, 1.088, 0.172, 0.142, None, 44, 4, 0.010, z0=0.006).de("cuero", (0.30, 0.035, 0.025), "cuerpo", dibujo="greca"))
    for a in (-0.95, 0.0, 0.95):
        q = escultura("calavera")
        q = Pieza(q.V, q.F, q.uv).escalar(0.40).mover(0, 0, -0.004)
        q.girar((0, 1, 0), a).mover(*(ovalo((0, 0, 0.006), 0.178, 0.155, 1.06, a)))
        P.append(q.de("hueso", HUESO, "hips"))
    # muñequeras de pluma
    for s in (1, -1):
        a, b = vec(s * 0.443, 1.382, -0.02), vec(s * 0.655, 1.17, 0)
        d = unit(b - a)
        x = unit(np.cross(d, (0, 0, 1)))
        y = np.cross(d, x)
        o = a + d * 0.215
        P.append(torno([(0.036, -0.018), (0.043, -0.015), (0.044, 0.0), (0.043, 0.015), (0.036, 0.018)], 24).marco(o, x, d, y).de("oro", ORO, "laL" if s > 0 else "laR", dibujo="greca"))
        for i in range(12):
            t = i * TAU / 12
            r = np.cos(t) * x + np.sin(t) * y
            for q in pluma(o - d * 0.012 + r * 0.038, -d + r * 0.42, r, 0.105, 0.028, 0.1)[:1]:
                P.append(q.de("pluma", (0.02, 0.20, 0.09) if i % 2 else (0.42, 0.03, 0.022), "laL" if s > 0 else "laR"))
    noche = (0.055, 0.045, 0.06)
    base = {
        "body": dict(mat="piel", otro="tela", tinte_piel=(0.22, 0.17, 0.16)),
        "hood": dict(mat="tela", tinte=noche, quitar=lambda v: v[:, 1] > 1.99),
        "skull": dict(quitar=True),
        "gear": dict(mat="cuero", tinte=(0.16, 0.07, 0.04)),
        "tunica": dict(mat="tela", tinte=noche, dibujo=("cenefa_mexica", 0.14, 0.42, 9)),
        "tunica2": dict(mat="tela", tinte=(0.26, 0.03, 0.028), dibujo=("cenefa_mexica", 0.37, 0.62, 9)),
        "capa": dict(mat="tela", tinte=(0.045, 0.05, 0.07), dibujo=("cenefa_mexica", 0.37, 0.72, 9)),
        "manga": dict(mat="tela", tinte=(0.26, 0.03, 0.028)),
        "charms": dict(mat="hueso", tinte=HUESO),
        "mano": dict(mat="piel", tinte=(0.20, 0.155, 0.15)),
    }
    return P, base, {"armaR": macuahuitl()}


def laminas(o, x, abajo, n, filas, w, alto, hueso, col, curva_=0.02, solape=0.72, atado=LACA_ROJA):
    """panel lamelar: tablillas lacadas y cordones"""
    x, ab = unit(x), unit(abajo)
    fu = unit(np.cross(x, -ab)) * 1.0
    if np.dot(fu, n) < 0:
        fu = -fu
    P = []
    for f in range(filas):
        b = vec(o) + ab * f * alto * solape + fu * (0.0045 * f)
        ww = w * (1 + 0.05 * f)

        def g(u, v, b=b, ww=ww):
            a = (u - 0.5) * 2
            q = b + (a * ww / 2)[..., None] * x + (v * alto)[..., None] * ab + (-curva_ * a * a + 0.004 * v)[..., None] * fu
            return q[..., 0], q[..., 1], q[..., 2]

        P.append(lamina(g, 9, 3, 0.0055).de("laca", col, hueso, dibujo="lamelar"))
        for i in range(5):
            a = (i / 4 - 0.5) * 1.72
            q0 = b + x * a * ww / 2 + fu * (-curva_ * a * a + 0.0045)
            P.append(tubo([q0 + ab * alto * 0.12, q0 + ab * alto * 0.62 + fu * 0.002], 0.0046, 5, 0.45, arriba=fu).de("tela", atado, hueso))
    return P


def picaro(H):
    P = []
    k = "head"
    e = vec(0, 1.735, 0.098)
    P.append(escultura("zorro").escalar([1.03, 1.0, 1.0]).mover(*e).de("mascara", (0.80, 0.76, 0.68), k))
    for s in (1, -1):
        P.append(tubo(curva([e + vec(s * 0.072, 0.012, -0.03), vec(s * 0.092, 1.755, 0.0), vec(s * 0.062, 1.765, -0.085), vec(0, 1.768, -0.112)], 12), 0.0036, 6).de("tela", LACA_ROJA, k))
        P.append(esfera(e + vec(s * 0.074, -0.002, -0.028), 0.0085, 10, 7).de("oro", ORO, k))
        P.append(tubo(curva([e + vec(s * 0.076, -0.008, -0.03), e + vec(s * 0.084, -0.055, -0.026), e + vec(s * 0.081, -0.10, -0.022)], 8), np.linspace(0.0025, 0.0062, 8), 6).de("tela", LACA_ROJA, k))
    # hombreras
    for s in (1, -1):
        sh = "uaL" if s > 0 else "uaR"
        P += laminas((s * 0.205, 1.548, -0.008), (0, 0, 1), (s * 0.82, -0.62, 0), vec(s * 0.6, 0.8, 0), 4, 0.135, 0.048, sh, LACA, 0.024)
        P.append(tubo([(s * 0.2, 1.555, -0.072), (s * 0.205, 1.56, 0.0), (s * 0.2, 1.555, 0.058)], 0.0065, 8).de("oro", ORO_VIEJO, sh))
    # peto con emblema de luna y ola
    P += laminas((0, 1.44, 0.116), (1, 0, 0), (0, -1, 0.02), vec(0, 0, 1), 5, 0.205, 0.05, "cuerpo", LACA, 0.034)
    P.append(disco(0.030, 0.008, 28).girar((1, 0, 0), np.pi / 2).mover(0, 1.45, 0.128).de("oro", ORO, "chest", dibujo="ondas"))
    # faldar de cinco paños
    for a, hs in ((0.0, "hips"), (0.92, [("ulL", 0.6), ("hips", 0.4)]), (-0.92, [("ulR", 0.6), ("hips", 0.4)]), (1.95, [("ulL", 0.45), ("hips", 0.55)]), (-1.95, [("ulR", 0.45), ("hips", 0.55)])):
        o = ovalo((0, 0, -0.004), 0.176, 0.14, 0.995, a)
        t = vec(np.cos(a), 0, -np.sin(a))
        f = vec(np.sin(a), 0, np.cos(a))
        P += laminas(o, t, vec(0, -1, 0) + f * 0.2, f, 4 if a else 3, 0.125, 0.052, hs, LACA if a else LACA_ROJA, 0.014, atado=LACA_ROJA if a else ORO_VIEJO)
    # soga sagrada con papeles
    t = np.linspace(0, TAU, 90)
    for f in (0, TAU / 3, 2 * TAU / 3):
        r = 0.0105
        pts = np.stack([np.sin(t) * (0.174 + np.cos(t * 22 + f) * r), 1.022 + np.sin(t * 22 + f) * r, np.cos(t) * (0.137 + np.cos(t * 22 + f) * r)], -1)
        P.append(tubo(pts, 0.0095, 6, tapas=False).de("soga", (0.56, 0.46, 0.27), "cuerpo"))
    for a in (-0.55, 0.55, 2.6, -2.6):
        o = ovalo((0, 0, 0), 0.19, 0.152, 1.008, a)
        x = vec(np.cos(a), 0, -np.sin(a))
        f = vec(np.sin(a), 0, np.cos(a))
        for j in range(4):
            q = extruir([(-0.016, -0.028), (0.016, -0.028), (0.016, 0), (-0.016, 0)], 0.0014)
            P.append(q.marco(o + x * (0.011 if j % 2 else -0.011) + vec(0, -0.024 * j, 0) + f * 0.004 * j, x, (0, 1, 0), f).de("papel", (0.80, 0.77, 0.68), "hips"))
    # brazales de tablillas
    for s in (1, -1):
        a, b = vec(s * 0.39, 1.3, -0.02), vec(s * 0.578, 1.115, 0)
        d = unit(b - a)
        n = unit(vec(s * 0.6, 0.62, -0.3))
        x = unit(np.cross(d, n))
        for i in range(5):
            q = (i - 2) * 0.42
            nn = n * np.cos(q) + x * np.sin(q)
            P.append(extruir([(-0.0095, -0.062), (0.0095, -0.062), (0.0085, 0.062), (-0.0085, 0.062)], 0.0055, 0.0018).marco(a + d * 0.125 + nn * 0.045, np.cross(-d, nn), -d, nn).de("hierro", HIERRO_OSCURO, "laL" if s > 0 else "laR"))
    base = {
        "body": dict(mat="piel", otro="tela", tinte_tela=(0.045, 0.05, 0.085), quitar=lambda v: False & (v[:, 0] > 9)),
        "leather": dict(mat="cuero", tinte=(0.085, 0.045, 0.035), quitar=lambda v: (v[:, 1] > 1.42) & (np.abs(v[:, 0]) > 0.17) & (np.abs(v[:, 0]) < 0.36)),
        "metal": dict(mat="hierro", quitar=lambda v: v[:, 1] > 1.60),
        "hair": dict(mat="pelo"),
        "cloth": dict(mat="tela", tinte=(0.40, 0.03, 0.03), dibujo=("olas", 0.5, 1.6, 6)),
        "mano": dict(mat="piel"),
    }
    return P, base, {"armaR": tanto(1), "armaL": tanto(-1)}


def mago(H):
    P = []
    k = "head"
    # corona de laurel y triple luna
    for s in (1, -1):
        for i in range(13):
            a = s * (0.42 + i * 0.205)
            o = vec(np.sin(a) * 0.098, 1.79 + 0.010 * np.sin(i * 1.3), 0.004 + np.cos(a) * 0.112)
            t = vec(np.cos(a) * s * -1, 0.0, -np.sin(a) * s * -1)
            f = vec(np.sin(a), 0.15, np.cos(a))
            for u in (0.62, -0.42):
                P.append(hoja(o, t + vec(0, u, 0) + f * 0.35, f, 0.046, 0.017).de("oro", ORO, k))
    P.append(barril((0, 0, 0.004), 1.784, 1.794, 0.0985, 0.1125, None, 40, 3, 0.006).de("oro", ORO, k))
    P.append(media_luna(0.021, 0.62, 20, 0.006, 0.0014).girar((1, 0, 0), -0.05).mover(0, 1.812, 0.119).de("plata", (0.80, 0.82, 0.86), k))
    P.append(esfera((0, 1.818, 0.1225), 0.0088, 12, 8).de("brillo", (0.12, 0.45, 0.85), k, em=0.9))
    for s in (1, -1):
        l = media_luna(0.0155, 0.62, 18, 0.005, 0.0012).girar((0, 0, 1), s * np.pi / 2).girar((0, 1, 0), s * 0.36)
        P.append(l.mover(s * 0.039, 1.81, 0.112).de("plata", (0.80, 0.82, 0.86), k))
    # fíbulas y medallón de la gorgona
    for s in (1, -1):
        P.append(disco(0.031, 0.013, 28).girar((1, 0, 0), 0.75).girar((0, 0, 1), -s * 0.35).mover(s * 0.125, 1.512, 0.062).de("oro", ORO, "shL" if s > 0 else "shR", dibujo="rayos"))
        P.append(esfera((s * 0.13, 1.522, 0.073), 0.0095, 12, 8).de("brillo", (0.12, 0.45, 0.85), "shL" if s > 0 else "shR", em=0.5))
    P.append(disco(0.050, 0.012, 34).girar((1, 0, 0), np.pi / 2 - 0.16).mover(0, 1.40, 0.128).de("oro", ORO, "chest", dibujo="greca_griega_radial"))
    P.append(esfera((0, 1.398, 0.139), (0.021, 0.026, 0.013), 18, 12).de("bronce", BRONCE, "chest"))
    for i in range(12):
        a = i * TAU / 12
        d = vec(np.cos(a), np.sin(a), 0)
        q = curva([vec(0, 1.40, 0.139) + d * 0.02, vec(0, 1.40, 0.145) + d * 0.034 + vec(-d[1], d[0], 0) * 0.007, vec(0, 1.40, 0.141) + d * 0.047 - vec(-d[1], d[0], 0) * 0.005], 7)
        P.append(tubo(q, np.linspace(0.0042, 0.0014, 7), 6).de("bronce", BRONCE, "chest"))
    # manto cruzado de hombro a cadera
    def manto(u, v):
        a = 0.82 - 3.0 * v
        a2 = -2.18 - 3.28 * v
        ang = a2 + np.pi * 1.0
        y = 1.515 - 0.44 * np.sin(np.clip(v, 0, 1) * np.pi) ** 0.9 * (1) + (u - 0.5) * 0.17
        r = 1.0 + 0.05 * np.sin(u * 26 + v * 3) * 0.55
        cx, cz = 0.168 + 0.02 * np.sin(v * np.pi), 0.136
        an = 1.0 - v * TAU * 0.999
        return np.sin(an) * cx * r, y - 0.0 * a, np.cos(an) * cz * r + 0.0 * ang
    P.append(lamina(manto, 15, 60, 0.007).de("lino", (0.74, 0.69, 0.58), "cuerpo", dibujo="cenefa_manto"))
    # cinturón y placas
    P.append(barril((0, 0, 0), 1.03, 1.072, 0.171, 0.132, None, 44, 4, 0.009, z0=-0.002).de("oro", ORO, "cuerpo", dibujo="greca_griega"))
    P.append(media_luna(0.030, 0.62, 22, 0.009, 0.002).mover(0, 1.052, 0.136).de("plata", (0.80, 0.82, 0.86), "hips"))
    for s in (1, -1):
        a, b = vec(s * 0.39, 1.3, -0.02), vec(s * 0.578, 1.115, 0)
        d = unit(b - a)
        x = unit(np.cross(d, (0, 0, 1)))
        for t0, r in ((0.075, 0.054), (0.215, 0.0415)):
            P.append(torno([(r - 0.004, -0.012), (r + 0.003, -0.010), (r + 0.0035, 0), (r + 0.003, 0.010), (r - 0.004, 0.012)], 28).marco(a + d * t0, x, d, np.cross(d, x) * -1).de("oro", ORO, "laL" if s > 0 else "laR", dibujo="greca_griega"))
            P[-1].F = P[-1].F
        # llave de la encrucijada colgando a un lado
    P.append(anillo(0.013, 0.0028, 18, 6).girar((1, 0, 0), np.pi / 2).mover(0.12, 0.985, 0.118).de("oro", ORO, "hips"))
    P.append(tubo([(0.12, 0.972, 0.118), (0.122, 0.90, 0.121)], 0.003, 6).de("oro", ORO, "hips"))
    P.append(extruir([(0, 0), (0.018, 0), (0.018, 0.006), (0.009, 0.006), (0.009, 0.011), (0.018, 0.011), (0.018, 0.017), (0, 0.017)], 0.004).mover(0.122, 0.90, 0.119).de("oro", ORO, "hips"))
    P = [q for q in P if q is not None]
    noche = (0.045, 0.075, 0.19)
    base = {
        "body": dict(mat="piel", otro="lino", tinte_tela=noche),
        "head": dict(mat="piel", otro="piel"),
        "leather": dict(mat="cuero", otro="oro", tinte=(0.20, 0.12, 0.06)),
        "hair": dict(mat="pelo", otro="oro"),
        "forro": dict(mat="lino", tinte=(0.66, 0.61, 0.50), dibujo=("cenefa_griega", 0.22, 0.40, 14)),
        "abrigo": dict(mat="lino", tinte=noche, em0=True, dibujo=("cenefa_griega", 0.14, 0.34, 14)),
        "capa": dict(mat="lino", tinte=(0.05, 0.085, 0.21), em0=True, dibujo=("cenefa_griega", 0.6, 0.80, 12)),
        "coleta": dict(mat="pelo"),
        "mano": dict(mat="piel"),
    }
    return P, base, {"armaR": baston()}


TRAJES = {"guerrero": guerrero, "cazador": cazador, "sacerdote": sacerdote, "brujo": brujo, "picaro": picaro, "mago": mago}
