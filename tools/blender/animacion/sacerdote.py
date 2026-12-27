"""Osvald, el sacerdote: todas sus animaciones, clave por clave.

    python3 tools/blender/animacion/sacerdote.py [acciones…]    # hornea y exporta
Corpulento y solemne. La maza pesa: la cadera la arrastra, el cuerpo la sigue y tarda en detenerla.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clave import FPS, Gesto, Taller, espejo, mas, mezcla

F = 1 / FPS

# ---------------------------------------------------------------- guardia
IDLE = dict(
    hip=[-0.025, -0.075, -0.03],
    cad=[0.03, -0.34, -0.03],
    esp=[0.05, 0.05, 0.02],
    pec=[0.06, 0.08, 0.02],
    cab=[0.04, 0.03, 0.0],
    sR=[0, 0, 0],
    sL=[0, 0, 0],
    hR=[-0.39, 1.04, 0.2],
    dR=[-0.12, 0.8, 0.58],
    eR=[-0.75, -0.55, -0.7],
    hL=[0.27, 1.16, 0.4],
    dL=[-0.35, 0.85, 0.3],
    eL=[0.85, -0.75, -0.25],
    fR=[-0.21, 0, -0.2],
    aR=[0, -0.72],
    kR=[-0.5, 0, 1],
    fL=[0.15, 0, 0.2],
    aL=[0, 0.12],
    kL=[0.2, 0, 1],
    gR="puno",
    gL="relajada",
)


def guardia():
    """respira, carga el peso de una pierna a otra y sopesa la maza"""
    g = Gesto("guardia", 4.0, IDLE, bucle=True)
    a = mas(IDLE, hip=[0, 0.004, 0])
    for t, b, x in ((0.0, 0, -1), (0.95, 1, -0.4), (2.0, 0, 1), (2.95, 1, 0.4)):
        # b: pulmones llenos; x: peso a la derecha (-1) o a la izquierda (1)
        g.p(t, hip=[a["hip"][0] + 0.022 * x, a["hip"][1] + 0.009 * b - 0.004 * abs(x), a["hip"][2] + 0.008 * x])
        g.p(t, cad=[0.03 - 0.008 * b, -0.34 + 0.03 * x, -0.03 + 0.022 * x])
        g.p(t + 0.06, esp=[0.05 - 0.02 * b, 0.05 - 0.012 * x, 0.02 - 0.022 * x])
        g.p(t + 0.12, pec=[0.06 - 0.042 * b, 0.08 - 0.02 * x, 0.02 - 0.012 * x])
        g.p(t + 0.2, sR=[0, 0, -0.045 * b], sL=[0, 0, 0.045 * b])
        g.p(t + 0.25, cab=[0.04 + 0.012 * b, 0.03 + 0.05 * x, 0.012 * x])
        g.p(t + 0.28, hR=[-0.39 + 0.012 * x, 1.04 + 0.014 * b, 0.2 + 0.006 * x], eR=IDLE["eR"])
        g.p(t + 0.36, dR=[-0.12 + 0.03 * x, 0.8, 0.58 + 0.045 * b])
        g.p(t + 0.3, hL=[0.27 + 0.014 * x, 1.16 + 0.02 * b, 0.4 + 0.012 * b], eL=IDLE["eL"], dL=IDLE["dL"])
    g.p(0, fR=IDLE["fR"], aR=IDLE["aR"], kR=IDLE["kR"], fL=IDLE["fL"], aL=IDLE["aL"], kL=IDLE["kL"], gR="puno", gL="relajada")
    return g


# ---------------------------------------------------------------- andar y correr
def caminar():
    """32 cuadros. Pies con IK plantados en el mundo, cadera en 8 y brazos 4 cuadros por detrás de las piernas"""
    N = 32
    Z = 1.44  # zancada completa
    g = Gesto("caminar", N * F, IDLE, bucle=True, zancada=Z)
    f = lambda n: (n % N) * F
    medio = N // 2
    for lado, d, x in (("R", 0, -0.105), ("L", medio, 0.105)):
        s = -1 if lado == "R" else 1
        z0 = Z * d / N + 0.36  # donde cae el talón
        P = {}
        # contacto, apoyo, medio apoyo, despegue del talón, punta, paso, tibia al frente
        for n, z, y, rod in (
            (0, z0, 0.0, -0.34),
            (3, z0, 0.0, 0.0),
            (8, z0, 0.0, 0.0),
            (13, z0, 0.0, 0.16),
            (17, z0, 0.0, 0.62),
            (20, z0 + 0.09, 0.055, 0.98),
            (24, z0 + 0.62, 0.105, 0.55),
            (28, z0 + 1.2, 0.06, -0.12),
        ):
            m = n + d
            zz = z - Z * (m // N)
            g.p(f(m), 0, **{f"f{lado}": [x, y, zz], f"a{lado}": [rod, s * 0.13]})
        g.p(f(d), 0, **{f"k{lado}": [s * 0.16, 0, 1]})
        g.p(f(d + medio), 0, **{f"k{lado}": [s * 0.22, 0, 1]})
    # la cadera dibuja un 8: va y viene una vez por ciclo de lado a lado y sube y baja dos
    for n in range(0, N, 2):
        w = 2 * math.pi * n / N
        lado = -0.034 * math.sin(w - 0.25)
        alto = -0.052 - 0.024 * math.cos(2 * (w - 2 * math.pi * 3 / N))
        g.p(f(n), 0, hip=[lado, alto, 0.012 * math.sin(2 * w)])
    for n in range(0, N, 4):
        w = 2 * math.pi * n / N
        c, sn = math.cos(w), math.sin(w)
        # la cadera acompaña a la pierna que avanza y cae del lado libre; el pecho gira al revés, un poco después
        g.p(f(n), 0, cad=[0.05, 0.17 * c, 0.055 * math.sin(w + 0.3)])
        g.p(f(n + 1), 0, esp=[0.05 + 0.012 * math.cos(2 * w), -0.12 * c, -0.035 * math.sin(w + 0.3)])
        g.p(f(n + 2), 0, pec=[0.05 + 0.02 * math.cos(2 * w), -0.17 * c, -0.03 * sn])
        g.p(f(n + 2), 0, cab=[0.05 - 0.02 * math.cos(2 * w), -0.02 * c, 0.014 * sn])
        # brazos: contrarios a su pierna y 4 cuadros más tarde
        g.p(f(n + 4), 0, hL=[0.37, 0.93 + 0.03 * abs(c), 0.07 + 0.21 * c], dL=[-0.1, 0.5, 0.85], eL=[0.55, -0.2, -1])
        g.p(f(n + 4), 0, hR=[-0.4, 0.9 + 0.012 * abs(c), 0.08 - 0.075 * c], eR=[-0.6, -0.3, -1])
        # la cabeza de la maza llega aún más tarde
        g.p(f(n + 7), 0, dR=[-0.14, 0.42 - 0.1 * c, 0.9])
        g.p(f(n + 3), 0, sR=[0, 0.05 * c, 0.015 * sn], sL=[0, 0.05 * c, 0.015 * sn])
    g.p(0, 0, gR="puno", gL="relajada")
    return g


def correr():
    """22 cuadros. Zancada larga y pesada, con vuelo corto; el cuerpo cae sobre cada apoyo"""
    N = 22
    Z = 4.76 * N * F
    g = Gesto("correr", N * F, IDLE, bucle=True, zancada=Z)
    f = lambda n: (n % N) * F
    medio = N // 2
    for lado, d, x in (("R", 0, -0.075), ("L", medio, 0.075)):
        s = -1 if lado == "R" else 1
        z0 = Z * d / N + 0.4
        for n, z, y, rod in (
            (0, z0, 0.0, -0.16),
            (2, z0, 0.0, 0.0),
            (5, z0, 0.0, 0.18),
            (8, z0, 0.0, 0.85),
            (10, z0 + 0.22, 0.17, 1.5),
            (13, z0 + 1.15, 0.36, 1.45),
            (16, z0 + 2.35, 0.27, 0.6),
            (19, z0 + 3.28, 0.11, -0.2),
        ):
            m = n + d
            g.p(f(m), 0, **{f"f{lado}": [x, y, z - Z * (m // N)], f"a{lado}": [rod, s * 0.08]})
        g.p(f(d), 0, **{f"k{lado}": [s * 0.12, 0, 1]})
        g.p(f(d + medio), 0, **{f"k{lado}": [s * 0.2, 0, 1]})
    for n in range(0, N, 1):
        if n % 11 in (0, 2, 4, 6, 8, 10):
            w = 2 * math.pi * n / N
            g.p(f(n), 0, hip=[-0.03 * math.sin(w - 0.1), -0.075 - 0.05 * math.cos(2 * (w - 2 * math.pi * 3 / N)), 0.015 * math.sin(2 * w)])
    for k in range(8):
        n = N * k / 8
        w = 2 * math.pi * k / 8
        c, sn = math.cos(w), math.sin(w)
        q = lambda e: ((n + e) % N) * F
        g.p(q(0), 0, cad=[0.16 + 0.03 * math.cos(2 * w), 0.24 * c, 0.07 * math.sin(w + 0.2)])
        g.p(q(1), 0, esp=[0.1, -0.17 * c, -0.045 * math.sin(w + 0.2)])
        g.p(q(1.5), 0, pec=[0.1 + 0.03 * math.cos(2 * w + 0.8), -0.24 * c, -0.04 * sn])
        g.p(q(1.5), 0, cab=[0.08 - 0.02 * math.cos(2 * w), -0.03 * c, 0.02 * sn])
        g.p(q(3), 0, hL=[0.33 - 0.06 * c, 1.08 + 0.09 * c, 0.1 + 0.27 * c], dL=[-0.35, 0.75, 0.5], eL=[0.6, -0.25, -1])
        g.p(q(3), 0, hR=[-0.42, 0.98 + 0.03 * math.cos(2 * w), 0.08 - 0.13 * c], eR=[-0.7, -0.15, -1])
        g.p(q(5), 0, dR=[-0.22, 0.34 - 0.16 * c, 0.86])
        g.p(q(2), 0, sR=[0, 0.09 * c, 0.03 * sn], sL=[0, 0.09 * c, 0.03 * sn])
    g.p(0, 0, gR="puno", gL="puno")
    return g


# ---------------------------------------------------------------- golpes
# Lectura estilo Overwatch: la carga llega en dos cuadros y se sostiene respirando, el golpe cruza en dos o tres
# (ahí el arma se estira) y se pasa de largo; la pose final se aguanta antes de volver.
def cuerpo(p):
    return {k: v for k, v in p.items() if k[0] not in "fak"}


def estira(g, t, k=1.3):
    """smear: el arma se alarga justo antes del impacto y vuelve con un pequeño rebote"""
    for d, v in ((-0.075, 1), (-0.02, k), (0.012, 1 + (k - 1) * 0.55), (0.05, 0.95), (0.1, 1)):
        g.p(max(0, t + d), 0, est=[v])
    return g


def regreso(g, t0, z, R, L, giros=(-0.72, 0.12), d=0.2, primero="L"):
    """dos pasos cortos para volver a la guardia; z: lo avanzado"""
    fin = dict(R=(-0.21, z - 0.2), L=(0.15, z + 0.2))
    de = dict(R=R, L=L)
    giro = dict(R=giros[0], L=giros[1])
    otro = "R" if primero == "L" else "L"
    for k, s in enumerate((primero, otro)):
        t = t0 + k * d * 0.85
        a, b = de[s], fin[s]
        if math.hypot(a[0] - b[0], a[1] - b[1]) > 0.07:
            g.paso(s, t, t + d, a, b, (giro[s], IDLE[f"a{s}"][1]), alto=0.07, talon=0.1)
        else:
            g.apoya(s, t, a[0], a[1], giro[s]).apoya(s, t + d, b[0], b[1], IDLE[f"a{s}"][1])
    g.p(g.dur, 0, fR=[-0.21, 0, z - 0.2], aR=IDLE["aR"], fL=[0.15, 0, z + 0.2], aL=IDLE["aL"])


def asienta(g, t, u=0.0, **extra):
    """llega a la guardia un poco hundido y se endereza: nada se detiene de golpe"""
    g.p(t, 1, **{**cuerpo(mas(IDLE, hip=[0, -0.035, 0.012], esp=[0.03, 0, 0], pec=[0.05, 0.03, 0], hR=[0.02, -0.05, 0.03], dR=[0, -0.12, 0.1], hL=[0.01, -0.04, 0.02])), **extra})
    g.p(g.dur, 0, **cuerpo(IDLE))


def light1():
    """de arriba a la derecha hacia abajo a la izquierda; entra la pierna derecha con todo el peso"""
    Z = 1.0
    g = Gesto("light1", 1.0, IDLE, hit=0.255, end=0.38, free=0.56, lunge=Z)
    carga = dict(
        hip=[-0.08, -0.12, -0.1], cad=[-0.02, -0.78, 0.07], esp=[-0.05, -0.26, 0.05], pec=[-0.13, -0.4, 0.11], cab=[0.05, -0.08, 0.05],
        sR=[0, 0.12, -0.24], hR=[-0.49, 1.61, -0.16], dR=[-0.2, 0.55, -0.8], eR=[-1, -0.1, -0.25],
        hL=[0.2, 1.36, 0.46], dL=[-0.5, 0.8, 0.1], eL=[0.9, -0.6, 0],
    )
    g.p(0.105, 0.6, **carga)
    g.p(0.185, 1, **mas(carga, hip=[0.01, -0.012, 0.02], cad=[0, -0.05, 0], pec=[-0.02, -0.04, 0], hR=[0.01, 0.035, -0.02], dR=[-0.05, -0.12, -0.1]))
    g.p(0.225, 0, hR=[-0.4, 1.58, 0.24], dR=[-0.35, 0.88, 0.05])
    g.p(0.255, 1, hip=[0.03, -0.18, 0.16], cad=[0.16, 0.2, -0.03], esp=[0.14, 0.2, -0.05], pec=[0.19, 0.3, -0.08], cab=[0.0, -0.06, -0.03],
        sR=[0, -0.2, 0.05], hR=[-0.1, 1.22, 0.64], dR=[0.14, 0.02, 1], eR=[-0.9, -0.5, 0.1], hL=[0.52, 1.14, -0.06], dL=[0.2, 0.75, 0.6], eL=[0.7, -0.5, -1])
    paso = dict(hip=[0.085, -0.24, 0.18], cad=[0.2, 0.52, -0.06], esp=[0.17, 0.27, -0.07], pec=[0.24, 0.46, -0.11], cab=[0.05, 0.02, -0.06], sR=[0, -0.26, 0.1],
        hR=[0.33, 0.93, 0.34], dR=[0.95, -0.35, -0.2], eR=[-0.6, -0.65, 0.4], hL=[0.57, 1.05, -0.16], dL=[0.2, 0.7, 0.7], eL=[0.7, -0.5, -1])
    g.p(0.315, 1, **paso)
    g.p(0.4, 1, **mas(paso, hip=[-0.005, 0.012, 0], pec=[-0.03, -0.03, 0.01], cad=[0, -0.04, 0], hR=[-0.03, 0.01, 0.02], dR=[-0.1, 0.06, 0.05], hL=[-0.02, 0.02, 0.02]))
    estira(g, 0.255)
    g.paso("R", 0.085, 0.235, (-0.21, -0.2), (-0.15, 1.28), (-0.72, -0.12), alto=0.13)
    g.apoya("L", 0.2, 0.15, 0.2, 0.12, 0.25)
    g.paso("L", 0.25, 0.4, (0.15, 0.2), (0.2, 0.74), (0.2, 0.45), alto=0.05, talon=-0.6)
    g.p(0.5, 0, fL=[0.2, 0, 0.74], aL=[0.45, 0.45])
    g.p(0.58, 1.3, **mezcla(paso, cuerpo(IDLE), 0.45), )
    regreso(g, 0.56, Z, (-0.15, 1.28), (0.2, 0.74), (-0.12, 0.45), primero="R")
    asienta(g, 0.78)
    return g


def light2():
    """revés ascendente: la cadera izquierda empuja y la maza sube cruzando el cuerpo hasta quedar en alto"""
    Z = 1.0
    ini = {**IDLE, **dict(hip=[0.07, -0.22, 0.05], cad=[0.18, 0.5, -0.05], esp=[0.15, 0.26, -0.06], pec=[0.2, 0.42, -0.09], cab=[0.05, 0.0, -0.04],
        hR=[0.3, 0.94, 0.36], dR=[0.95, -0.3, -0.1], eR=[-0.6, -0.65, 0.4], hL=[0.52, 1.08, -0.08], dL=[0.2, 0.7, 0.7], eL=[0.7, -0.5, -1],
        fR=[-0.15, 0, 0.26], aR=[0, -0.12], fL=[0.2, 0, -0.26], aL=[0.45, 0.45])}
    g = Gesto("light2", 1.02, ini, hit=0.22, end=0.37, free=0.58, lunge=Z)
    g.p(0.09, 0.5, hip=[0.085, -0.27, 0.02], cad=[0.22, 0.66, -0.06], esp=[0.18, 0.3, -0.07], pec=[0.24, 0.5, -0.11], cab=[0.04, -0.05, -0.05],
        hR=[0.33, 0.9, 0.24], dR=[0.75, -0.42, -0.55], hL=[0.46, 1.1, 0.12], sR=[0, -0.25, 0.1])
    g.p(0.15, 1, hip=[0.08, -0.285, 0.03], cad=[0.22, 0.7, -0.06], pec=[0.25, 0.54, -0.11], hR=[0.33, 0.88, 0.22], dR=[0.65, -0.45, -0.65])
    g.p(0.19, 0, hR=[0.16, 0.98, 0.53], dR=[0.85, -0.1, 0.5])
    g.p(0.22, 1, hip=[0.0, -0.16, 0.14], cad=[0.06, 0.0, 0.0], esp=[0.04, -0.06, 0.02], pec=[0.02, -0.04, 0.02], cab=[0.0, 0.0, 0.0], sR=[0, 0.05, -0.05],
        hR=[-0.12, 1.22, 0.64], dR=[0.05, 0.3, 1], eR=[-0.9, -0.5, -0.2], hL=[0.4, 1.12, 0.26], dL=[0.1, 0.85, 0.4], eL=[0.9, -0.6, -0.5])
    alto = dict(hip=[-0.06, -0.09, 0.16], cad=[-0.03, -0.5, 0.05], esp=[-0.06, -0.26, 0.06], pec=[-0.16, -0.42, 0.12], cab=[-0.04, -0.06, 0.05], sR=[0, 0.2, -0.26],
        hR=[-0.6, 1.62, 0.04], dR=[-0.66, 0.72, -0.35], eR=[-0.9, -0.4, -0.7], hL=[0.42, 1.06, 0.4], dL=[-0.3, 0.85, 0.3], eL=[0.9, -0.6, -0.5])
    g.p(0.285, 1, **alto)
    g.p(0.385, 1, **mas(alto, hip=[0.004, -0.014, 0], cad=[0, 0.03, 0], pec=[0.03, 0.03, 0], hR=[0.015, -0.03, 0.02], dR=[0.06, 0.05, 0.12], hL=[-0.01, 0.02, 0.01]))
    estira(g, 0.22)
    g.paso("L", 0.06, 0.205, (0.2, -0.26), (0.17, 1.3), (0.45, 0.1), alto=0.11)
    g.apoya("R", 0.17, -0.15, 0.26, -0.12, 0.25)
    g.paso("R", 0.22, 0.37, (-0.15, 0.26), (-0.23, 0.78), (-0.2, -0.65), alto=0.05, talon=-0.5)
    g.p(0.47, 0, fR=[-0.23, 0, 0.78], aR=[0.3, -0.65])
    g.p(0.6, 1.3, **mezcla(alto, cuerpo(IDLE), 0.5))
    regreso(g, 0.58, Z, (-0.23, 0.78), (0.17, 1.3), (-0.65, 0.1))
    asienta(g, 0.8)
    return g


def light3():
    """mazazo a dos manos: se alza de puntillas, se cuelga un instante y cae con todo el cuerpo"""
    Z = 1.4
    ini = {**IDLE, **dict(hip=[-0.04, -0.1, 0.05], cad=[0.0, -0.4, 0.04], esp=[0, -0.16, 0.04], pec=[-0.06, -0.26, 0.07], hR=[-0.5, 1.5, 0.12], dR=[-0.45, 0.85, 0.0], eR=[-0.9, -0.4, -0.7], hL=[0.3, 1.2, 0.4],
        fR=[-0.23, 0, -0.22], aR=[0.2, -0.65], fL=[0.17, 0, 0.3], aL=[0, 0.1])}
    g = Gesto("light3", 1.25, ini, hit=0.345, end=0.56, free=0.78, lunge=Z, dos=[(0.13, 0.66, -0.13)])
    colgado = dict(hip=[-0.01, 0.015, 0.02], cad=[-0.16, -0.12, 0.0], esp=[-0.16, -0.04, 0], pec=[-0.3, -0.05, 0], cab=[-0.02, 0, 0], sR=[0, 0, -0.35], sL=[0, 0, 0.35],
        hR=[-0.13, 1.96, -0.04], dR=[0.05, -0.05, -1], eR=[-1, -0.1, 0.6], hL=[0.1, 1.94, -0.02], dL=[0, 0, -1], eL=[1, -0.1, 0.6])
    g.p(0.16, 0.8, **colgado)
    g.p(0.25, 1, **mas(colgado, hip=[0, 0.02, 0.05], cad=[-0.03, 0, 0], pec=[-0.05, 0, 0], hR=[0, 0.03, -0.05], hL=[0, 0.03, -0.05], dR=[0, -0.35, 0]))
    g.p(0.3, 0, hR=[-0.09, 1.72, 0.5], dR=[0.02, 0.82, 0.55], hL=[0.06, 1.64, 0.44], eR=[-1, -0.55, -0.1], eL=[1, -0.55, -0.1])
    g.p(0.3, 0.6, hip=[0, -0.1, 0.16], cad=[0.06, -0.02, 0], esp=[0.04, 0, 0], pec=[-0.04, 0, 0], cab=[0.03, 0, 0])
    clava = dict(hip=[0.01, -0.36, 0.26], cad=[0.42, 0.04, 0], esp=[0.28, 0.02, 0], pec=[0.32, 0.02, 0], cab=[0.12, 0, 0], sR=[0, -0.1, 0.12], sL=[0, 0.1, -0.12],
        hR=[-0.06, 0.84, 0.72], dR=[0.04, -0.42, 0.95], eR=[-1, -0.3, -0.1], hL=[0.06, 0.88, 0.62], dL=[0, -0.4, 0.95], eL=[1, -0.3, -0.1])
    g.p(0.345, 0.8, **clava)
    g.p(0.395, 0.6, **mas(clava, hip=[0, -0.075, 0.02], cad=[0.05, 0, 0], pec=[0.09, 0, 0], cab=[0.12, 0, 0], hR=[0, -0.05, 0.0]))
    g.p(0.46, 0.8, **mas(clava, hip=[0, -0.01, 0], cad=[-0.02, 0, 0], pec=[-0.03, 0, 0], cab=[-0.04, 0, 0], hR=[0, 0.05, 0.0], dR=[0, 0.12, 0]))
    g.p(0.57, 0.8, **mas(clava, hip=[0, -0.03, 0], pec=[0.02, 0, 0], cab=[-0.08, 0, 0]))
    estira(g, 0.345, 1.36)
    g.p(0.12, 0, fR=[-0.23, 0, -0.22], aR=[0.55, -0.6])
    g.paso("L", 0.1, 0.325, (0.17, 0.3), (0.21, 1.92), (0.1, 0.12), alto=0.2, talon=0.35)
    g.apoya("R", 0.2, -0.23, -0.22, -0.6, 0.7)
    g.paso("R", 0.26, 0.4, (-0.23, -0.22), (-0.23, 1.0), (-0.6, -0.4), alto=0.1, talon=-0.9)
    g.p(0.6, 0, fR=[-0.23, 0, 1.0], aR=[0.8, -0.4])
    g.p(0.72, 1.2, **{**mezcla(clava, cuerpo(IDLE), 0.55), "hR": [-0.2, 1.0, 0.5], "dR": [-0.05, 0.25, 0.95], "hL": [0.2, 1.05, 0.45]})
    regreso(g, 0.72, Z, (-0.23, 1.0), (0.21, 1.92), (-0.4, 0.12))
    asienta(g, 1.0)
    return g


CARGA = dict(
    hip=[-0.07, -0.2, -0.13], cad=[0.0, -0.75, 0.05], esp=[-0.05, -0.26, 0.05], pec=[-0.14, -0.38, 0.11], cab=[0.06, -0.05, 0.04], sR=[0, 0.1, -0.2], sL=[0, -0.1, 0.1],
    hR=[-0.42, 1.44, -0.2], dR=[-0.1, 0.1, -1], eR=[-1, -0.1, -0.2], hL=[-0.12, 1.3, 0.02], dL=[0, 0, -1], eL=[0.6, -0.4, 0.9],
    fR=[-0.27, 0, -0.42], aR=[0, -0.9], kR=[-0.75, 0, 1], fL=[0.18, 0, 0.24], aL=[0, 0.08], kL=[0.25, 0, 1], gR="puno", gL="puno",
)


def heavy_charge():
    """sostiene la maza cargada a la espalda: el cuerpo se enrosca y tiembla por el peso"""
    g = Gesto("heavy_charge", 1.0, {**IDLE, **CARGA}, bucle=True, dos=[(0, 1.0, -0.14)])
    for t, a, b in ((0, 0, 0), (0.17, 1, -0.6), (0.33, 0.3, 0.7), (0.5, 1.2, -0.3), (0.67, 0.4, 0.8), (0.83, 1, -0.7)):
        c = mas(CARGA, hip=[-0.006 * a, -0.016 * a, -0.004 * a], cad=[0, -0.03 * a, 0], pec=[-0.02 * a, -0.03 * a, 0.012 * b], hR=[0.006 * b, -0.008 * a, 0.006 * b], hL=[0.006 * b, -0.008 * a, 0.006 * b], dR=[0.03 * b, -0.05 * a, 0], cab=[0.01 * b, 0.015 * b, 0])
        g.p(t, 1, **cuerpo(c))
    g.p(0, 0, **{k: CARGA[k] for k in ("fR", "aR", "kR", "fL", "aL", "kL")})
    return g


def heavy():
    """molinete completo por encima de la cabeza y mazazo que parte el suelo"""
    Z = 1.3
    g = Gesto("heavy", 1.5, {**IDLE, **CARGA}, hit=0.35, end=0.7, free=1.02, lunge=Z, dos=[(0, 0.86, -0.14)])
    g.p(0.07, 1, **cuerpo(mas(CARGA, hip=[-0.015, -0.05, -0.03], cad=[0, -0.1, 0], pec=[-0.03, -0.08, 0.02], hR=[0, -0.03, -0.03], hL=[0, -0.03, -0.03], dR=[0, -0.4, 0.1])))
    # sube arrastrando la maza por detrás
    g.p(0.17, 0.8, hip=[-0.03, 0.0, 0.0], cad=[-0.12, -0.36, 0.02], esp=[-0.14, -0.14, 0.02], pec=[-0.28, -0.18, 0.04], cab=[-0.04, 0, 0], sR=[0, 0, -0.32], sL=[0, 0, 0.32],
        hR=[-0.2, 1.93, -0.06], dR=[-0.15, -0.35, -0.95], eR=[-1, -0.1, 0.5], hL=[0.02, 1.9, -0.04], eL=[1, -0.1, 0.5])
    g.p(0.255, 0.8, hip=[0, 0.04, 0.08], cad=[-0.16, -0.12, 0], esp=[-0.16, -0.04, 0], pec=[-0.32, -0.05, 0], cab=[0, 0, 0],
        hR=[-0.12, 1.99, -0.02], dR=[-0.02, 0.25, -1], hL=[0.08, 1.96, 0.0])
    g.p(0.305, 0, hR=[-0.08, 1.7, 0.52], dR=[0.0, 0.85, 0.55], hL=[0.06, 1.62, 0.46], eR=[-1, -0.55, -0.1], eL=[1, -0.55, -0.1])
    g.p(0.3, 0.6, hip=[0.01, -0.12, 0.2], cad=[0.1, -0.02, 0], esp=[0.06, 0, 0], pec=[-0.02, 0, 0], cab=[0.05, 0, 0])
    clava = dict(hip=[0.02, -0.46, 0.34], cad=[0.52, 0.08, 0], esp=[0.32, 0.04, 0], pec=[0.36, 0.04, 0], cab=[0.2, 0, 0], sR=[0, -0.12, 0.14], sL=[0, 0.12, -0.14],
        hR=[-0.05, 0.72, 0.84], dR=[0.03, -0.4, 0.95], eR=[-1, -0.3, 0], hL=[0.07, 0.78, 0.72], dL=[0, -0.4, 0.95], eL=[1, -0.3, 0])
    g.p(0.35, 0.8, **clava)
    g.p(0.405, 0.6, **mas(clava, hip=[0, -0.075, 0.01], cad=[0.06, 0, 0], pec=[0.12, 0, 0], cab=[0.14, 0, 0], hR=[0, -0.05, 0]))
    g.p(0.49, 0.8, **mas(clava, hip=[0, 0.01, -0.01], pec=[-0.03, 0, 0], cab=[-0.05, 0, 0], hR=[0, 0.075, -0.01], dR=[0, 0.18, 0]))
    g.p(0.6, 0.8, **mas(clava, hip=[0, -0.02, 0], hR=[0, 0.0, 0]))
    g.p(0.76, 0.8, **mas(clava, hip=[0, 0.02, -0.01], cab=[-0.16, 0, 0], pec=[-0.03, 0, 0]))
    estira(g, 0.35, 1.42)
    g.p(0, 0, **{k: CARGA[k] for k in ("fR", "aR", "kR", "fL", "aL", "kL")})
    g.paso("L", 0.1, 0.33, (0.18, 0.24), (0.24, 1.92), (0.08, 0.15), alto=0.26, talon=0.4)
    g.apoya("R", 0.14, -0.27, -0.42, -0.85, 0.3)
    g.apoya("R", 0.24, -0.27, -0.42, -0.7, 0.85)
    g.paso("R", 0.27, 0.41, (-0.27, -0.42), (-0.24, 0.98), (-0.7, -0.35), alto=0.1, talon=-1.0)
    g.p(0.8, 0, fR=[-0.24, 0, 0.98], aR=[0.95, -0.35])
    g.p(0.4, 0, kR=[-0.42, 0, 1], kL=[0.42, 0, 1])
    g.p(0.98, 1.2, **{**mezcla(clava, cuerpo(IDLE), 0.6), "hR": [-0.22, 1.0, 0.48], "dR": [-0.06, 0.3, 0.95], "hL": [0.2, 1.06, 0.45]})
    regreso(g, 0.92, Z, (-0.24, 0.98), (0.24, 1.92), (-0.35, 0.15), d=0.22)
    g.p(1.3, 0, kR=IDLE["kR"], kL=IDLE["kL"])
    asienta(g, 1.24)
    return g


# ---------------------------------------------------------------- dones
def sk_fuego():
    """INCENSARIO. Hace girar la maza por encima como un incensario; al soltar el brazo, el anillo de brasas queda girando a su alrededor"""
    g = Gesto("sk_fuego", 1.35, IDLE, hit=0.5, end=0.8, free=1.05)
    recoge = dict(hip=[-0.05, -0.17, -0.03], cad=[0.08, -0.55, 0.03], esp=[0.08, -0.16, 0.03], pec=[0.12, -0.26, 0.05], cab=[0.08, -0.05, 0.02],
        hR=[-0.5, 1.12, -0.02], dR=[-0.45, 0.1, -0.9], eR=[-0.9, -0.3, -0.7], hL=[0.2, 1.22, 0.42], dL=[-0.5, 0.8, 0.2], eL=[0.9, -0.6, -0.2])
    g.p(0.1, 0.8, **recoge)
    # vuelta y media de la maza; el tronco dibuja el círculo contrario para sostenerla
    for k in range(0, 13):
        u = k / 12
        az = math.radians(200 - 500 * u**1.25)  # 0 = al frente, positivo a su izquierda
        t = 0.17 + 0.33 * u
        c, sn = math.cos(az), math.sin(az)
        g.p(t, 0.6, hR=[-0.13 - 0.11 * -sn, 1.93, 0.05 + 0.13 * c], dR=[sn, 0.16 + 0.1 * u, c], eR=[-1, 0.1, 0.3])
        if k % 3 == 0:
            g.p(t, 1, hip=[-0.035 * sn, -0.09, -0.035 * c], cad=[-0.04 - 0.05 * c, -0.12 - 0.12 * sn, 0.05 * sn], esp=[-0.05 - 0.05 * c, -0.05 - 0.1 * sn, 0.05 * sn],
                pec=[-0.12 - 0.07 * c, -0.08 - 0.12 * sn, 0.07 * sn], cab=[-0.16, 0, 0])
    g.p(0.3, 0, hL=[0.45, 1.2, 0.26], dL=[-0.6, 0.6, 0.4], eL=[0.8, -0.7, -0.4], sR=[0, 0, -0.32])
    g.p(0.4, 0, gL="abierta")
    suelta = dict(hip=[-0.03, -0.22, 0.05], cad=[0.08, -0.18, 0.03], esp=[0.02, -0.12, 0.03], pec=[-0.06, -0.22, 0.04], cab=[0.0, 0.05, 0.0], sR=[0, 0.1, -0.08], sL=[0, -0.1, 0.12],
        hR=[-0.7, 1.28, 0.24], dR=[-0.9, 0.12, 0.35], eR=[-0.7, -0.8, -0.3], hL=[0.7, 1.34, 0.2], dL=[-0.2, 0.7, 0.7], eL=[0.6, -0.8, -0.5])
    g.p(0.56, 0.8, **suelta)
    g.p(0.8, 0.8, **mas(suelta, hip=[0.004, 0.025, 0], pec=[0.02, 0.02, 0], hR=[0.02, -0.03, 0.02], hL=[-0.02, -0.02, 0.01], dR=[0.05, 0.05, 0.05]))
    g.p(0.85, 0, gL="abierta")
    g.p(1.1, 0, gL="relajada")
    estira(g, 0.46, 1.25)
    g.paso("R", 0.12, 0.32, (-0.21, -0.2), (-0.3, -0.18), (-0.72, -0.62), alto=0.05)
    g.paso("L", 0.3, 0.5, (0.15, 0.2), (0.26, 0.26), (0.12, 0.3), alto=0.07)
    regreso(g, 0.86, 0, (-0.3, -0.18), (0.26, 0.26), (-0.62, 0.3))
    asienta(g, 1.12)
    return g


def sk_hielo():
    """SAGRARIO. Cae de rodilla abrazado a la maza mientras el hielo lo encierra; al romperse, se abre de golpe"""
    g = Gesto("sk_hielo", 2.3, IDLE, hit=0.3, end=1.62, free=2.0)
    reza = dict(hip=[0.0, -0.5, -0.03], cad=[0.2, -0.05, 0], esp=[0.26, 0, 0], pec=[0.3, 0, 0], cab=[0.72, 0, 0], sR=[0, -0.12, 0.05], sL=[0, 0.12, -0.05],
        hR=[-0.07, 1.03, 0.4], dR=[0.02, 1, 0.12], eR=[-1, -0.8, -0.1], hL=[0.1, 1.14, 0.42], dL=[-0.2, 0.96, 0], eL=[1, -0.8, -0.1], kR=[-0.35, 0, 1], kL=[0.35, 0, 1])
    g.p(0.1, 0.8, **{**cuerpo(mezcla(IDLE, reza, 0.3)), "hip": [0, -0.03, -0.02], "pec": [-0.08, 0, 0], "cab": [-0.12, 0, 0], "hR": [-0.24, 1.26, 0.36], "hL": [0.26, 1.34, 0.36]})
    g.p(0.29, 0.8, **reza)
    g.p(0.36, 0.8, **mas(reza, hip=[0, -0.03, 0], pec=[0.05, 0, 0], cab=[0.06, 0, 0], hR=[0, -0.02, 0], hL=[0, -0.02, 0]))
    g.p(0.75, 1, **mas(reza, hip=[0, 0.004, 0], pec=[-0.03, 0, 0], esp=[-0.02, 0, 0], hR=[0, 0.014, 0], hL=[0, 0.014, 0]))
    g.p(1.12, 1, **mas(reza, pec=[0.02, 0, 0]))
    g.p(1.42, 1, **mas(reza, hip=[0, -0.05, 0], cad=[0.06, 0, 0], pec=[0.1, 0, 0], cab=[0.1, 0, 0], hR=[0, -0.03, -0.03], hL=[0, -0.03, -0.03]))
    abre = dict(hip=[0, -0.03, 0.05], cad=[-0.12, -0.04, 0], esp=[-0.18, 0, 0], pec=[-0.36, 0, 0], cab=[-0.34, 0, 0], sR=[0, 0.15, -0.3], sL=[0, -0.15, 0.3],
        hR=[-0.72, 1.62, 0.02], dR=[-0.55, 0.82, -0.05], eR=[-0.3, -1, -0.5], hL=[0.74, 1.62, 0.04], dL=[0.1, 0.5, -0.85], eL=[0.3, -1, -0.5])
    g.p(1.52, 0.7, **abre)
    g.p(1.7, 0.8, **mas(abre, hip=[0, -0.02, 0], pec=[0.05, 0, 0], cab=[0.06, 0, 0], hR=[0.01, -0.05, 0.03], hL=[-0.01, -0.05, 0.03]))
    g.p(1.52, 0, est=[1.18]).p(1.44, 0, est=[1]).p(1.6, 0, est=[1])
    g.p(0.16, 0, gL="plana").p(1.4, 0, gL="puno").p(1.5, 0, gL="abierta").p(1.75, 0, gL="abierta").p(2.05, 0, gL="relajada")
    g.p(0, 0, gL="relajada")
    g.apoya("L", 0.3, 0.15, 0.2, 0.12)
    g.paso("L", 0.1, 0.28, (0.15, 0.2), (0.2, 0.3), (0.12, 0.12), alto=0.04)
    g.paso("R", 0.08, 0.3, (-0.21, -0.2), (-0.19, -0.42), (-0.72, -0.15), alto=0.04, talon=-1.15)
    g.p(0.36, 0, fR=[-0.19, 0.0, -0.42], aR=[1.15, -0.15])
    g.p(1.44, 0, fR=[-0.19, 0.0, -0.42], aR=[1.15, -0.15])
    g.p(1.56, 0, fR=[-0.21, 0.0, -0.4], aR=[0.5, -0.3])
    g.p(1.75, 0, fR=[-0.21, 0.0, -0.4], aR=[0.35, -0.4])
    g.p(1.5, 0, kR=IDLE["kR"], kL=IDLE["kL"])
    regreso(g, 1.76, 0, (-0.21, -0.4), (0.2, 0.3), (-0.4, 0.12), primero="R")
    asienta(g, 2.05)
    return g


def sk_rayo():
    """MARTILLO DEL CIELO. Apunta al cielo y descarga hacia el enemigo tres veces; cada mazazo nace más arriba y cae más hondo"""
    g = Gesto("sk_rayo", 1.8, IDLE, hits=[0.3, 0.62, 1.0], hit=1.0, end=1.2, free=1.42)
    alza = dict(hip=[-0.03, -0.02, -0.03], cad=[-0.06, -0.42, 0.03], esp=[-0.08, -0.14, 0.03], pec=[-0.2, -0.24, 0.07], cab=[-0.3, 0.05, 0.03], sR=[0, 0.05, -0.36], sL=[0, 0, 0],
        hR=[-0.32, 1.96, 0.0], dR=[-0.12, 0.96, -0.2], eR=[-1, -0.1, 0.35], hL=[0.18, 1.46, 0.52], dL=[-0.7, 0.6, 0.1], eL=[0.8, -0.7, 0])
    baja = dict(hip=[0.03, -0.2, 0.12], cad=[0.2, 0.16, -0.02], esp=[0.14, 0.12, -0.02], pec=[0.18, 0.2, -0.04], cab=[-0.04, 0, 0], sR=[0, -0.15, 0.06],
        hR=[-0.14, 1.16, 0.62], dR=[0.05, -0.12, 1], eR=[-1, -0.6, -0.1], hL=[0.5, 1.14, 0.0], dL=[0.1, 0.8, 0.6], eL=[0.7, -0.5, -1])
    for t0, t1, a, b in ((0.17, 0.3, 0.75, 0.55), (0.47, 0.62, 0.9, 0.78), (0.8, 1.0, 1.1, 1.18)):
        A = cuerpo(mezcla(IDLE, alza, a))
        X = cuerpo(mezcla(IDLE, baja, b))
        g.p(t0, 0.7, **A)
        g.p(t1 - 0.07, 0.8, **mas(A, hip=[0, 0.02 * a, 0.02], pec=[-0.03 * a, 0, 0], hR=[0, 0.025 * a, -0.02]))
        g.p(t1 - 0.035, 0, hR=[-0.26, 1.74 + 0.06 * a, 0.36], dR=[-0.05, 0.9, 0.45])
        g.p(t1, 0.8, **X)
        g.p(t1 + 0.05, 0.6, **mas(X, hip=[0, -0.05 * b, 0.01], pec=[0.06 * b, 0.03, 0], hR=[0.02, -0.08 * b, -0.01], dR=[0.05, -0.3 * b, 0]))
        estira(g, t1, 1 + 0.32 * b)
    X = cuerpo(mezcla(IDLE, baja, 1.18))
    g.p(1.2, 0.8, **mas(X, hip=[0, -0.02, 0], hR=[0, -0.02, 0.0]))
    g.p(0.1, 0, gL="abierta").p(1.25, 0, gL="abierta").p(1.5, 0, gL="relajada")
    # el último lo da entrando con la pierna izquierda
    g.p(0.2, 0, fR=[-0.21, 0, -0.2], aR=[0.3, -0.7]).p(0.3, 0, fR=[-0.21, 0, -0.2], aR=[0.05, -0.7])
    g.p(0.5, 0, fR=[-0.21, 0, -0.2], aR=[0.45, -0.7]).p(0.62, 0, fR=[-0.21, 0, -0.2], aR=[0.1, -0.7])
    g.paso("L", 0.8, 0.98, (0.15, 0.2), (0.19, 0.5), (0.12, 0.1), alto=0.16, talon=0.3)
    g.p(0.8, 0, fR=[-0.21, 0, -0.2], aR=[0.55, -0.65]).p(1.0, 0, fR=[-0.21, 0, -0.2], aR=[0.7, -0.5]).p(1.25, 0, fR=[-0.21, 0, -0.2], aR=[0.65, -0.5])
    regreso(g, 1.26, 0, (-0.21, -0.2), (0.19, 0.5), (-0.5, 0.1))
    asienta(g, 1.54)
    return g


def sk_tierra():
    """SANTUARIO. Invierte la maza, la alza a dos manos y la hinca en la piedra de rodillas: ahí nace el círculo"""
    g = Gesto("sk_tierra", 1.6, IDLE, hit=0.52, end=0.96, free=1.25, dos=[(0.27, 1.0, 0.13)])
    g.p(0.12, 0.8, hip=[0, -0.16, -0.01], cad=[0.1, -0.16, 0], esp=[0.08, 0, 0], pec=[0.1, 0.02, 0], cab=[0.18, -0.03, 0], hR=[-0.24, 1.16, 0.46], dR=[0.6, 0.45, 0.6], eR=[-0.9, -0.5, -0.3],
        hL=[0.14, 1.2, 0.46], dL=[0.4, -0.6, 0.6], eL=[0.9, -0.6, -0.2])
    g.p(0.2, 0, hR=[-0.14, 1.42, 0.48], dR=[0.75, -0.45, 0.45], hL=[0.1, 1.4, 0.46])
    arriba = dict(hip=[0, 0.03, -0.02], cad=[-0.12, -0.05, 0], esp=[-0.14, 0, 0], pec=[-0.28, 0, 0], cab=[-0.1, 0, 0], sR=[0, 0, -0.34], sL=[0, 0, 0.34],
        hR=[-0.07, 1.88, 0.26], dR=[0.02, -1, 0.18], eR=[-1, 0.15, 0.2], hL=[0.08, 1.82, 0.26], dL=[0, -1, 0.18], eL=[1, 0.15, 0.2])
    g.p(0.31, 0.8, **arriba)
    g.p(0.43, 1, **mas(arriba, hip=[0, 0.025, 0], pec=[-0.04, 0, 0], hR=[0, 0.04, -0.02], hL=[0, 0.04, -0.02], cab=[0.1, 0, 0]))
    clava = dict(hip=[0, -0.49, 0.06], cad=[0.3, 0, 0], esp=[0.26, 0, 0], pec=[0.26, 0, 0], cab=[0.55, 0, 0], sR=[0, -0.1, 0.1], sL=[0, 0.1, -0.1],
        hR=[-0.05, 0.96, 0.6], dR=[0.0, -1, 0.05], eR=[-1, 0.2, -0.3], hL=[0.07, 0.9, 0.6], dL=[0, -1, 0.05], eL=[1, 0.2, -0.3], kR=[-0.32, 0, 1], kL=[0.36, 0, 1])
    g.p(0.52, 0.8, **clava)
    g.p(0.575, 0.6, **mas(clava, hip=[0, -0.045, 0.01], pec=[0.1, 0, 0], cab=[0.12, 0, 0], hR=[0, -0.02, 0]))
    g.p(0.7, 0.8, **mas(clava, hip=[0, 0.01, 0], pec=[-0.03, 0, 0]))
    g.p(0.94, 0.8, **mas(clava, pec=[0.02, 0, 0], cab=[-0.3, 0, 0]))
    g.p(0.44, 0, est=[1]).p(0.5, 0, est=[1.24]).p(0.53, 0, est=[1]).p(1, 0, est=[1])
    g.p(0.2, 0, gL="abierta").p(0.29, 0, gL="puno").p(0.98, 0, gL="puno").p(1.12, 0, gL="relajada")
    g.p(0, 0, gL="relajada")
    g.p(0.3, 0, fR=[-0.21, 0, -0.2], aR=[0.5, -0.5])
    g.paso("L", 0.3, 0.5, (0.15, 0.2), (0.21, 0.42), (0.12, 0.15), alto=0.12, talon=0.2)
    g.paso("R", 0.38, 0.54, (-0.21, -0.2), (-0.19, -0.34), (-0.5, -0.12), alto=0.05, talon=-1.1)
    g.p(0.6, 0, fR=[-0.19, 0, -0.34], aR=[1.1, -0.12]).p(0.98, 0, fR=[-0.19, 0, -0.34], aR=[1.1, -0.12])
    g.p(1.12, 0.6, hip=[0, -0.2, 0.02], cad=[0.16, -0.15, 0], esp=[0.12, 0, 0], pec=[0.1, 0.02, 0], cab=[0.08, 0, 0], hR=[-0.26, 1.1, 0.5], dR=[-0.5, -0.45, 0.75], hL=[0.2, 1.12, 0.46], dL=[-0.3, 0.8, 0.4])
    g.p(1.3, 0, kR=IDLE["kR"], kL=IDLE["kL"])
    regreso(g, 1.02, 0, (-0.19, -0.34), (0.21, 0.42), (-0.12, 0.15), primero="R", d=0.24)
    asienta(g, 1.36)
    return g


def sk_sombra():
    """PENITENCIA. Tiende la mano hacia el grupo, cierra el puño sobre sus almas y las arrastra al suelo contra su pecho"""
    g = Gesto("sk_sombra", 1.35, IDLE, hit=0.5, end=0.78, free=1.02)
    g.p(0.11, 0.8, hip=[-0.04, -0.13, -0.07], cad=[0.02, 0.22, 0], esp=[0, 0.16, 0], pec=[-0.08, 0.34, -0.04], cab=[0.03, 0, 0.02], sL=[0, -0.2, 0.12],
        hR=[-0.5, 1.08, 0.02], dR=[-0.3, 0.92, 0.1], eR=[-0.8, -0.5, -0.9], hL=[0.42, 1.44, -0.02], dL=[-0.6, 0.7, 0.4], eL=[0.9, -0.5, -0.7])
    prende = dict(hip=[0.03, -0.17, 0.15], cad=[0.12, -0.42, -0.03], esp=[0.1, -0.22, -0.02], pec=[0.1, -0.36, -0.04], cab=[0.0, 0.03, 0], sL=[0, 0.28, -0.02],
        hR=[-0.54, 1.02, -0.22], dR=[-0.4, 0.85, -0.3], eR=[-0.7, -0.5, -1], hL=[0.13, 1.5, 0.78], dL=[-1, 0.15, 0], eL=[0.8, -0.8, 0.1])
    g.p(0.25, 0.9, **prende)
    g.p(0.36, 1, **mas(prende, hip=[0.004, -0.01, 0.015], pec=[0.02, -0.04, 0], hL=[0, 0.015, 0.012]))
    # el tirón: primero cede la cadera, después baja el puño
    tira = dict(hip=[-0.03, -0.36, -0.08], cad=[0.3, 0.12, 0.02], esp=[0.26, 0.08, 0], pec=[0.34, 0.16, 0.03], cab=[0.38, -0.02, 0], sL=[0, -0.12, -0.08],
        hR=[-0.52, 1.0, 0.04], dR=[-0.45, 0.85, 0.05], eR=[-0.8, -0.5, -0.9], hL=[0.16, 0.86, 0.38], dL=[-0.55, 0.75, 0.2], eL=[0.9, -0.2, -0.7])
    g.p(0.43, 0, hL=[0.15, 1.36, 0.66], dL=[-0.9, 0.3, 0.2])
    g.p(0.5, 0.9, **tira)
    g.p(0.56, 0.6, **mas(tira, hip=[0, -0.045, -0.01], pec=[0.07, 0.03, 0], cab=[0.08, 0, 0], hL=[0, -0.05, -0.03]))
    g.p(0.76, 0.9, **mas(tira, hip=[0, 0.01, 0], cab=[-0.25, 0, 0]))
    g.p(0.08, 0, gL="garra").p(0.2, 0, gL="abierta").p(0.29, 0, gL="garra").p(0.38, 0, gL="puno").p(0.82, 0, gL="puno").p(1.02, 0, gL="relajada")
    g.paso("L", 0.1, 0.25, (0.15, 0.2), (0.17, 0.42), (0.12, 0.06), alto=0.07)
    g.p(0.22, 0, fR=[-0.21, 0, -0.2], aR=[0.35, -0.65]).p(0.36, 0, fR=[-0.21, 0, -0.2], aR=[0.45, -0.6]).p(0.48, 0, fR=[-0.21, 0, -0.2], aR=[0.0, -0.72])
    g.paso("L", 0.4, 0.53, (0.17, 0.42), (0.18, 0.24), (0.06, 0.12), alto=0.04, talon=-0.1)
    regreso(g, 0.84, 0, (-0.21, -0.2), (0.18, 0.24), (-0.72, 0.12))
    asienta(g, 1.1)
    return g


def sk_luz():
    """HIMNO. Recoge su escudo de fe contra el pecho, y al alzar la maza el pecho se abre y la luz estalla hacia fuera"""
    g = Gesto("sk_luz", 1.7, IDLE, hit=0.58, end=1.05, free=1.35)
    recoge = dict(hip=[0, -0.24, -0.03], cad=[0.18, -0.08, 0], esp=[0.2, 0, 0], pec=[0.28, 0, 0], cab=[0.6, 0, 0], sR=[0, -0.14, 0.04], sL=[0, 0.14, -0.04],
        hR=[-0.07, 1.1, 0.4], dR=[0, 1, 0.08], eR=[-1, -0.7, -0.1], hL=[0.1, 1.2, 0.42], dL=[-0.3, 0.95, 0], eL=[1, -0.7, -0.1])
    # primero abre los brazos para abarcarlo, luego lo trae al pecho
    g.p(0.1, 0.8, hip=[0, -0.05, 0], cad=[-0.03, -0.2, 0], esp=[-0.04, 0, 0], pec=[-0.12, 0, 0], cab=[-0.02, 0, 0], hR=[-0.6, 1.16, 0.3], dR=[-0.5, 0.7, 0.5], eR=[-0.6, -0.8, -0.6], hL=[0.56, 1.2, 0.36], dL=[-0.2, 0.85, 0.4], eL=[0.6, -0.8, -0.6])
    g.p(0.29, 0.9, **recoge)
    g.p(0.45, 1, **mas(recoge, hip=[0, -0.045, 0], pec=[0.06, 0, 0], cab=[0.06, 0, 0], hR=[0, -0.03, -0.02], hL=[0, -0.03, -0.02]))
    g.p(0.52, 0, hR=[-0.12, 1.6, 0.42], dR=[0, 1, 0.05], hL=[0.2, 1.48, 0.42])
    alza = dict(hip=[0, 0.03, 0.05], cad=[-0.1, -0.02, 0], esp=[-0.18, 0, 0], pec=[-0.34, 0, 0], cab=[-0.62, 0, 0], sR=[0, 0, -0.38], sL=[0, -0.12, 0.25],
        hR=[-0.2, 2.04, 0.1], dR=[-0.02, 1, 0.0], eR=[-1, -0.2, 0.3], hL=[0.66, 1.62, 0.1], dL=[-0.2, 0.3, -0.92], eL=[0.5, -0.9, -0.3])
    g.p(0.58, 0.9, **alza)
    g.p(0.68, 0.8, **mas(alza, hip=[0, 0.012, 0], pec=[-0.05, 0, 0], hR=[0, 0.02, 0], hL=[0.02, 0.03, -0.03]))
    g.p(1.0, 1, **mas(alza, hip=[0, -0.03, 0], pec=[0.06, 0, 0], cab=[0.1, 0, 0], hR=[-0.03, -0.05, 0.02], hL=[0.01, -0.08, 0.03]))
    g.p(0.5, 0, est=[1]).p(0.565, 0, est=[1.28]).p(0.62, 0, est=[0.96]).p(0.7, 0, est=[1])
    g.p(0.08, 0, gL="abierta").p(0.27, 0, gL="plana").p(0.5, 0, gL="plana").p(0.58, 0, gL="abierta").p(1.05, 0, gL="abierta").p(1.35, 0, gL="relajada")
    g.p(0, 0, gL="relajada")
    g.p(0.45, 0, fR=[-0.21, 0, -0.2], aR=[0.05, -0.72], fL=[0.15, 0, 0.2], aL=[0, 0.12])
    g.p(0.6, 0, fR=[-0.21, 0, -0.2], aR=[0.55, -0.6], fL=[0.15, 0, 0.2], aL=[0.3, 0.12])
    g.p(1.0, 0, fR=[-0.21, 0, -0.2], aR=[0.35, -0.65], fL=[0.15, 0, 0.2], aL=[0.12, 0.12])
    g.p(1.2, 0, fR=[-0.21, 0, -0.2], aR=[0, -0.72], fL=[0.15, 0, 0.2], aL=[0, 0.12])
    asienta(g, 1.38)
    return g


def puerta():
    """LA PUERTA ABIERTA (definitiva). Golpea el suelo y la puerta se alza; agarra las dos hojas, tira de ellas con todo el cuerpo y las abre de par en par"""
    g = Gesto("puerta", 3.3, IDLE, hits=[0.46, 0.92, 2.06], end=2.55, free=2.85)
    # alza la maza y la golpea contra la losa
    g.p(0.14, 0.8, hip=[0.01, -0.2, -0.05], cad=[0.12, -0.3, 0], esp=[0.08, 0.04, 0], pec=[0.1, 0.06, 0], cab=[0.12, 0.05, 0], hR=[-0.44, 1.1, 0.3], dR=[-0.2, 0.95, 0.2], hL=[0.3, 1.06, 0.38])
    alto = dict(hip=[0, 0.02, 0.0], cad=[-0.08, -0.12, 0], esp=[-0.1, 0, 0], pec=[-0.2, -0.02, 0], cab=[-0.12, 0, 0], sR=[0, 0, -0.26], hR=[-0.4, 1.66, 0.36], dR=[-0.05, 1, 0.02], eR=[-0.9, -0.6, -0.1],
        hL=[0.42, 1.36, 0.34], dL=[-0.2, 0.7, 0.6], eL=[0.8, -0.7, -0.4])
    g.p(0.32, 0.8, **alto)
    g.p(0.39, 1, **mas(alto, hip=[0, 0.015, 0], hR=[0, 0.03, -0.01], pec=[-0.03, 0, 0]))
    clava = dict(hip=[0, -0.27, 0.03], cad=[0.24, -0.06, 0], esp=[0.2, 0, 0], pec=[0.24, 0, 0], cab=[0.16, 0, 0], sR=[0, -0.05, 0.12], hR=[-0.36, 0.98, 0.42], dR=[-0.03, 1, 0.02], eR=[-1, -0.1, -0.5],
        hL=[0.36, 1.02, 0.36], dL=[-0.3, 0.8, 0.5], eL=[0.9, -0.3, -0.5])
    g.p(0.46, 0.7, **clava)
    g.p(0.52, 0.6, **mas(clava, hip=[0, -0.045, 0], pec=[0.08, 0, 0], cab=[0.08, 0, 0]))
    g.p(0.68, 0.8, **mas(clava, hip=[0, 0.03, 0], cab=[-0.25, 0, 0], pec=[-0.06, 0, 0]))
    # las manos se juntan ante el pecho: ya tienen agarradas las dos hojas
    agarra = dict(hip=[0, -0.2, 0.05], cad=[0.16, 0, 0], esp=[0.16, 0, 0], pec=[0.2, 0, 0], cab=[0.18, 0, 0], sR=[0, 0.26, 0.02], sL=[0, -0.26, -0.02],
        hR=[-0.1, 1.36, 0.56], dR=[0.05, 1, 0.05], eR=[-1, -0.25, -0.1], hL=[0.1, 1.36, 0.56], dL=[-0.05, 1, 0.05], eL=[1, -0.25, -0.1])
    g.p(0.9, 0.8, **agarra)
    g.p(1.02, 0.8, **mas(agarra, hip=[0, -0.05, -0.02], pec=[0.04, 0, 0]))
    # tira: el peso baja, los codos salen, la puerta cede a tirones
    e1 = mas(agarra, hip=[0, -0.1, -0.05], cad=[0.06, 0, 0], esp=[0.04, 0, 0], pec=[0.03, 0, 0], cab=[0.1, 0, 0], sR=[0, -0.14, 0], sL=[0, 0.14, 0], hR=[-0.09, -0.04, -0.07], hL=[0.09, -0.04, -0.07])
    e2 = mas(agarra, hip=[0.015, -0.085, -0.06], cad=[0.05, 0.05, 0.02], esp=[0.02, 0, 0], pec=[-0.03, 0.04, 0.02], cab=[0.05, -0.03, 0], sR=[0, -0.26, 0], sL=[0, 0.26, 0], hR=[-0.17, -0.02, -0.12], hL=[0.17, -0.03, -0.12])
    e3 = mas(agarra, hip=[-0.012, -0.12, -0.08], cad=[0.06, -0.05, -0.02], esp=[0.0, 0, 0], pec=[-0.05, -0.04, -0.02], cab=[0.12, 0.03, 0], sR=[0, -0.36, 0], sL=[0, 0.36, 0], hR=[-0.27, -0.03, -0.17], hL=[0.27, -0.02, -0.17])
    g.p(1.24, 0.8, **e1)
    g.p(1.34, 0.6, **mas(e1, hip=[0, 0.012, 0.012], hR=[0.02, 0.0, 0.015], hL=[-0.02, 0.0, 0.015], pec=[0.03, 0, 0]))
    g.p(1.5, 0.8, **e2)
    g.p(1.6, 0.6, **mas(e2, hip=[0, 0.012, 0.012], hR=[0.02, 0.0, 0.015], hL=[-0.02, 0.0, 0.015], pec=[0.03, 0, 0]))
    g.p(1.78, 0.8, **e3)
    # toma aire un instante y la abre del todo
    g.p(1.94, 0.8, **mas(e3, hip=[0, -0.05, 0.03], esp=[0.08, 0, 0], pec=[0.16, 0, 0], cab=[0.12, 0, 0], hR=[0.1, -0.02, 0.06], hL=[-0.1, -0.02, 0.06]))
    abre = dict(hip=[0, 0.02, 0.07], cad=[-0.12, 0, 0], esp=[-0.2, 0, 0], pec=[-0.36, 0, 0], cab=[-0.42, 0, 0], sR=[0, -0.2, -0.24], sL=[0, 0.2, 0.24],
        hR=[-0.8, 1.6, 0.08], dR=[-0.32, 0.95, 0.04], eR=[-0.5, -0.9, -0.3], hL=[0.8, 1.6, 0.08], dL=[0.1, 0.35, -0.9], eL=[0.5, -0.9, -0.3])
    g.p(2.06, 0.9, **abre)
    g.p(2.16, 0.8, **mas(abre, hip=[0, 0.012, 0.01], pec=[-0.05, 0, 0], hR=[-0.02, 0.05, -0.05], hL=[0.02, 0.05, -0.05]))
    g.p(2.56, 1, **mas(abre, hip=[0, -0.03, 0], pec=[0.06, 0, 0], cab=[0.08, 0, 0], hR=[0.03, -0.05, 0.0], hL=[-0.03, -0.06, 0.0]))
    g.p(0.4, 0, est=[1]).p(0.45, 0, est=[1.2]).p(0.5, 0, est=[1]).p(1.96, 0, est=[1]).p(2.04, 0, est=[1.25]).p(2.1, 0, est=[0.97]).p(2.2, 0, est=[1])
    g.p(0, 0, gL="relajada").p(0.3, 0, gL="abierta").p(0.74, 0, gL="abierta").p(0.9, 0, gL="puno").p(1.96, 0, gL="puno").p(2.06, 0, gL="abierta").p(2.6, 0, gL="abierta").p(2.9, 0, gL="relajada")
    g.paso("L", 0.26, 0.44, (0.15, 0.2), (0.25, 0.24), (0.12, 0.3), alto=0.09, talon=0.1)
    g.p(0.7, 0, fR=[-0.21, 0, -0.2], aR=[0.0, -0.72])
    g.paso("R", 0.72, 0.9, (-0.21, -0.2), (-0.28, -0.14), (-0.72, -0.55), alto=0.05, talon=0.0)
    g.p(1.95, 0, fR=[-0.28, 0, -0.14], aR=[0, -0.55], fL=[0.25, 0, 0.24], aL=[0, 0.3])
    g.p(2.08, 0, fR=[-0.28, 0, -0.14], aR=[0.4, -0.5], fL=[0.25, 0, 0.24], aL=[0.2, 0.3])
    g.p(2.5, 0, fR=[-0.28, 0, -0.14], aR=[0.15, -0.52], fL=[0.25, 0, 0.24], aL=[0.05, 0.3])
    regreso(g, 2.56, 0, (-0.28, -0.14), (0.25, 0.24), (-0.55, 0.3), d=0.2)
    asienta(g, 2.95)
    return g


# ---------------------------------------------------------------- defensa
GUARDIA2 = dict(hip=IDLE["hip"], cad=[0.08, -0.3, 0], esp=[0.1, 0.06, 0], pec=[0.12, 0.12, 0], cab=[0.12, 0.0, 0], sR=[0, -0.08, -0.1], sL=[0, 0.08, 0.1],
    hR=[-0.22, 1.08, 0.42], dR=[0.62, 0.78, 0.1], eR=[-1, -0.5, -0.2], hL=[0.06, 1.36, 0.42], dL=[0.62, 0.78, 0.1], eL=[1, -0.5, -0.2], gR="puno", gL="puno")


def block():
    """maza cruzada ante el pecho, apoyado detrás de ella"""
    g = Gesto("block", 1.6, {**IDLE, **GUARDIA2}, bucle=True, mask="upper", dos=[(0, 1.6, 0.36)])
    for t, b in ((0, 0), (0.8, 1)):
        g.p(t, 1, **cuerpo(mas({k: v for k, v in GUARDIA2.items() if k[0] != "g"}, pec=[-0.03 * b, 0, 0], hR=[0, 0.014 * b, 0.006 * b], hL=[0, 0.014 * b, 0.006 * b], cab=[-0.012 * b, 0.02 * b, 0])))
    g.p(0, 0, gR="puno", gL="puno", **{k: IDLE[k] for k in ("fR", "aR", "kR", "fL", "aL", "kL")})
    return g


def parry():
    """MANO ABIERTA. Aparta la maza y planta la palma por delante: de ella sale el destello"""
    palma = dict(hip=IDLE["hip"], cad=[0.02, -0.4, 0.0], esp=[0.02, -0.18, 0], pec=[0.0, -0.36, -0.02], cab=[0.02, 0, 0.02], sL=[0, 0.26, 0.06], sR=[0, 0.1, 0],
        hR=[-0.55, 1.14, -0.12], dR=[-0.6, 0.7, -0.3], eR=[-0.8, -0.5, -0.9], hL=[0.1, 1.6, 0.58], dL=[-1, 0.0, 0.1], eL=[0.5, -1, 0.1])
    g = Gesto("parry", 0.62, {**IDLE, **mezcla({k: v for k, v in IDLE.items()}, palma, 0.6), "hL": [0.2, 1.44, 0.36], "gL": "garra"}, mask="upper", hit=0.03, end=0.23, free=0.38)
    g.p(0.045, 0, **palma)
    g.p(0.09, 0, **mas(palma, pec=[0.03, -0.05, 0], hL=[-0.005, 0.02, 0.03]))
    g.p(0.24, 0, **mas(palma, pec=[0.0, 0.02, 0], hL=[0.01, -0.02, -0.02], hR=[0.02, -0.02, 0.02]))
    g.p(0.04, 0, gL="abierta").p(0.28, 0, gL="abierta").p(0.5, 0, gL="relajada")
    g.p(0.62, 0, **cuerpo(IDLE))
    return g


def dash():
    """se lanza bajo, con la maza a rastras, y clava el pie para frenar"""
    bajo = dict(hip=[0, -0.3, 0.1], cad=[0.5, -0.16, 0.02], esp=[0.2, -0.06, 0], pec=[0.16, -0.1, 0], cab=[0.12, 0, 0], hR=[-0.44, 1.0, -0.16], dR=[-0.3, 0.35, -0.9], eR=[-0.7, 0.1, -1],
        hL=[0.32, 0.98, 0.44], dL=[-0.3, 0.8, 0.4], eL=[0.9, -0.3, -0.6], kR=[-0.25, 0, 1], kL=[0.25, 0, 1])
    g = Gesto("dash", 0.62, {**IDLE, **cuerpo(mezcla(IDLE, bajo, 0.55)), "fR": [-0.2, 0.0, -0.4], "aR": [0.8, -0.3], "fL": [0.16, 0.05, 0.3], "aL": [-0.1, 0.08]}, hit=0.0, end=0.19, free=0.28, vuelo=True)
    g.p(0.05, 0, **bajo)
    g.p(0.15, 0, **mas(bajo, hip=[0, -0.02, 0.01]))
    g.p(0.06, 0, fR=[-0.17, 0.12, -0.62], aR=[1.3, -0.2], fL=[0.16, 0.06, 0.5], aL=[-0.25, 0.06])
    g.p(0.15, 0, fR=[-0.17, 0.16, -0.5], aR=[1.2, -0.2], fL=[0.16, 0.03, 0.54], aL=[-0.25, 0.06])
    # frena: el pie de delante muerde el suelo y el tronco se echa atrás
    g.p(0.25, 0, hip=[0, -0.25, -0.06], cad=[0.06, -0.3, 0], esp=[0.02, 0, 0], pec=[-0.03, 0.02, 0], cab=[0.04, 0, 0], hR=[-0.46, 1.02, 0.18], dR=[-0.25, 0.5, 0.8], hL=[0.34, 1.12, 0.44])
    g.p(0.2, 0, fL=[0.16, 0, 0.44], aL=[-0.2, 0.08], fR=[-0.19, 0.12, -0.34], aR=[0.8, -0.4])
    g.p(0.29, 0, fL=[0.16, 0, 0.36], aL=[0, 0.1], fR=[-0.21, 0.0, -0.26], aR=[0.2, -0.66])
    g.p(0.36, 0, kR=IDLE["kR"], kL=IDLE["kL"])
    regreso(g, 0.36, 0, (-0.21, -0.26), (0.16, 0.36), (-0.66, 0.1), d=0.13)
    g.p(0.4, 0, **cuerpo(mas(IDLE, hip=[0, -0.06, 0.0], pec=[0.06, 0, 0], hR=[0, -0.04, 0.02])))
    g.p(0.62, 0, **cuerpo(IDLE))
    return g


def hurt():
    """el golpe le echa el pecho atrás, da medio paso y se rehace"""
    g = Gesto("hurt", 0.66, IDLE, end=0.2, free=0.34)
    dolor = dict(hip=[-0.03, -0.1, -0.12], cad=[-0.16, -0.2, 0.05], esp=[-0.16, 0.12, 0.05], pec=[-0.28, 0.3, 0.12], cab=[-0.34, 0.24, 0.18], sR=[0, 0.1, -0.14], sL=[0, -0.1, 0.2],
        hR=[-0.58, 1.16, 0.08], dR=[-0.6, 0.72, 0.25], eR=[-0.8, -0.5, -0.6], hL=[0.44, 1.38, 0.32], dL=[-0.2, 0.85, 0.4], eL=[0.9, -0.5, -0.4])
    g.p(0.045, 0, **dolor)
    g.p(0.1, 0, **mas(dolor, hip=[0, -0.03, -0.03], pec=[-0.03, 0.02, 0], cab=[0.06, 0, 0]))
    g.p(0.21, 0, hip=[-0.03, -0.19, -0.12], cad=[0.14, -0.3, 0.02], esp=[0.14, 0.05, 0.02], pec=[0.18, 0.12, 0.04], cab=[0.2, 0.02, 0.04], sR=[0, 0, 0], sL=[0, 0, 0],
        hR=[-0.46, 1.0, 0.18], dR=[-0.35, 0.8, 0.45], hL=[0.22, 1.12, 0.38], eR=IDLE["eR"], dL=IDLE["dL"], eL=IDLE["eL"])
    g.p(0.02, 0, gL="abierta").p(0.18, 0, gL="garra").p(0.4, 0, gL="relajada")
    g.paso("R", 0.0, 0.13, (-0.21, -0.2), (-0.25, -0.44), (-0.72, -0.72), alto=0.05, talon=-0.4)
    regreso(g, 0.3, 0, (-0.25, -0.44), (0.15, 0.2), (-0.72, 0.12), primero="R", d=0.18)
    asienta(g, 0.44)
    return g


# ---------------------------------------------------------------- frenar, girar, cambiar
def freno(s):
    """viene corriendo y se planta: la pierna de delante frena, el cuerpo sigue un instante y vuelve"""
    d = 1 if s == "r" else -1
    A, Bp = ("R", "L") if s == "r" else ("L", "R")
    x = -0.18 if A == "R" else 0.17
    y = 0.15 if A == "R" else -0.21
    ini = {**IDLE, **dict(hip=[0, -0.1, 0.02], cad=[0.12, -0.2 * d, 0], esp=[0.1, 0.1 * d, 0], pec=[0.1, 0.2 * d, 0], cab=[0.08, 0, 0], hR=[-0.42, 0.98, 0.0 + 0.1 * -d], dR=[-0.2, 0.35, 0.9],
        hL=[0.34, 1.06, 0.12 + 0.18 * d], eR=[-0.7, -0.2, -1], eL=[0.6, -0.3, -1], gL="puno")}
    ini[f"f{A}"], ini[f"a{A}"] = [x, 0.05, 0.42], [-0.25, IDLE[f"a{A}"][1] * 0.5]
    ini[f"f{Bp}"], ini[f"a{Bp}"] = [y, 0.06, -0.42], [0.9, 0]
    g = Gesto(f"freno_{s}", 0.95, ini, free=0.0, soft=True)
    g.p(0.09, 0, **{f"f{A}": [x, 0, 0.42], f"a{A}": [0, IDLE[f"a{A}"][1] * 0.6]})
    g.p(0.1, 1, hip=[0, -0.2, -0.05], cad=[-0.03, -0.26, 0], esp=[0.0, 0.03, 0], pec=[-0.02, 0.05, 0], cab=[0.06, 0, 0], hR=[-0.42, 1.0, 0.22], dR=[-0.18, 0.4, 0.9], hL=[0.34, 1.06, 0.36])
    g.p(0.22, 1, hip=[0, -0.21, 0.04], cad=[0.16, -0.3, 0], esp=[0.12, 0.04, 0], pec=[0.16, 0.08, 0], cab=[0.05, 0, 0], hR=[-0.38, 0.93, 0.32], dR=[-0.1, 0.25, 0.97], hL=[0.3, 1.02, 0.44], eR=IDLE["eR"], eL=IDLE["eL"])
    b = IDLE[f"f{Bp}"]
    g.paso(Bp, 0.02, 0.2, (y, -0.42), (b[0], b[2] if Bp == "R" else 0.12), (0, IDLE[f"a{Bp}"][1]), alto=0.08, talon=0.1)
    a = IDLE[f"f{A}"]
    g.paso(A, 0.36, 0.56, (x, 0.42), (a[0], a[2]), (IDLE[f"a{A}"][1] * 0.6, IDLE[f"a{A}"][1]), alto=0.06, talon=0.05)
    if Bp == "L":
        g.paso("L", 0.5, 0.68, (0.15, 0.12), (0.15, 0.2), (0.12, 0.12), alto=0.03)
    g.p(0.3, 0, gL="relajada")
    g.p(0.42, 1, **cuerpo(mas(IDLE, hip=[-0.01, -0.03, -0.02], pec=[-0.03, 0, 0], hR=[0, 0.02, -0.02])))
    g.p(0.95, 0, **{k: v for k, v in IDLE.items()})
    return g


def giro(s):
    """media vuelta en carrera: clava la pierna de fuera, el pecho gira antes que la cadera y sale empujando"""
    d = 1 if s == "r" else -1
    A, Bp = ("R", "L") if s == "r" else ("L", "R")
    ini = {**IDLE, **dict(hip=[0.03 * d, -0.2, -0.06], cad=[0.02, -0.7 * d, -0.06 * d], esp=[0.08, 0.1 * d, 0], pec=[0.1, 0.36 * d, 0], cab=[0.1, 0.05 * d, 0],
        hR=[-0.44, 1.02, 0.12], dR=[-0.35, 0.4, 0.85], hL=[0.38, 1.08, 0.24], eR=[-0.7, -0.2, -1], eL=[0.6, -0.3, -1], gL="puno")}
    ini[f"f{A}"], ini[f"a{A}"] = [-0.24 * d, 0, -0.44], [0.1, -0.9 * d]
    ini[f"f{Bp}"], ini[f"a{Bp}"] = [0.14 * d, 0.05, 0.12], [0.2, -0.2 * d]
    g = Gesto(f"giro_{s}", 0.42, ini, free=0.17, soft=True, vuelo=True)
    g.p(0.12, 0.6, hip=[0.0, -0.17, 0.06], cad=[0.2, -0.2 * d, 0], esp=[0.12, 0.1 * d, 0], pec=[0.12, 0.2 * d, 0], cab=[0.08, 0, 0], hR=[-0.42, 0.98, -0.02], dR=[-0.25, 0.35, 0.9], hL=[0.32, 1.06, 0.3])
    g.p(0.12, 0, **{f"f{A}": [-0.18 * d, 0, -0.5], f"a{A}": [0.7, -0.3 * d]})
    g.p(0.2, 0, **{f"f{A}": [-0.12 * d, 0.16, -0.5], f"a{A}": [1.2, -0.1 * d]})
    g.p(0.13, 0, **{f"f{Bp}": [0.1 * d, 0.07, 0.34], f"a{Bp}": [-0.2, 0]})
    g.p(0.21, 0, **{f"f{Bp}": [0.09 * d, 0, 0.36], f"a{Bp}": [-0.1, 0.05 * d]})
    g.p(0.42, 0, **{**IDLE})
    return g


def swap():
    """aparece agachado y se alza llevando la maza a la guardia"""
    g = Gesto("swap", 0.6, {**IDLE, **dict(hip=[0, -0.3, -0.02], cad=[0.28, -0.3, 0], esp=[0.2, 0, 0], pec=[0.24, 0, 0], cab=[0.3, 0, 0], hR=[-0.3, 0.96, 0.42], dR=[-0.1, 0.1, 0.98], hL=[0.28, 0.98, 0.4])}, hit=0.0, end=0.15, free=0.3)
    g.p(0.14, 0.8, **cuerpo(mas(IDLE, hip=[0, 0.045, 0.01], pec=[-0.12, -0.05, 0], cab=[-0.05, 0, 0], hR=[-0.05, 0.16, 0.0], dR=[-0.1, 0.15, -0.35], hL=[0.03, 0.1, 0.02])))
    asienta(g, 0.34)
    return g


# ---------------------------------------------------------------- suelo
ESPALDA = {**IDLE, **dict(
    hip=[0, -0.94, 0], cad=[-1.45, 0, 0], esp=[0.06, 0, 0], pec=[0.08, 0, 0], cab=[-1.0, 0.1, 0], hR=[-0.6, 0.1, -0.22], dR=[-0.9, 0.05, 0.35], eR=[-0.7, 0.5, -0.3], hL=[0.58, 0.09, -0.2], dL=[0.35, 0.3, -0.8], eL=[0.7, 0.5, -0.3],
    fR=[-0.19, 0.0, 0.84], aR=[-1.0, -0.35], kR=[-0.25, 1, 0.2], fL=[0.18, 0.02, 0.8], aL=[-0.95, 0.3], kL=[0.25, 1, 0.2])}
SENTADO = {**IDLE, **dict(
    hip=[0.02, -0.9, -0.04], cad=[-0.55, -0.25, 0.05], esp=[0.34, -0.05, 0.04], pec=[0.34, -0.05, 0.05], cab=[0.15, 0, 0], hR=[-0.5, 0.1, -0.36], dR=[-0.8, 0.08, 0.55], eR=[-0.7, 0.3, -0.7], hL=[0.32, 0.62, 0.42], dL=[-0.6, 0.6, 0.3], eL=[0.9, -0.1, -0.2],
    fR=[-0.24, 0.0, 0.52], aR=[-0.4, -0.6], kR=[-0.8, 1, 0.3], fL=[0.19, 0, 0.36], aL=[0, 0.2], kL=[0.3, 1, 0.6])}
RODILLA = {**IDLE, **dict(
    hip=[0.03, -0.54, 0.06], cad=[0.42, -0.1, 0], esp=[0.24, -0.05, 0], pec=[0.22, -0.05, 0], cab=[0.3, 0, 0], hR=[-0.34, 0.8, 0.42], dR=[-0.05, 0.96, 0.1], eR=[-0.9, -0.2, -0.6], hL=[0.24, 0.74, 0.42], dL=[-0.7, 0.5, 0.4], eL=[0.9, -0.2, -0.5],
    fR=[-0.2, 0.0, -0.36], aR=[1.1, -0.2], kR=[-0.35, 0, 1], fL=[0.19, 0, 0.3], aL=[0, 0.12], kL=[0.35, 0, 1])}
BRUCES = {**IDLE, **dict(
    hip=[0, -0.93, 0], cad=[1.42, 0, 0], esp=[0.02, 0, 0], pec=[-0.04, 0, 0], cab=[1.15, 0.55, 0], hR=[-0.5, 0.09, 0.58], dR=[-0.45, 0.05, 0.9], eR=[-1, 0.5, -0.2], hL=[0.5, 0.09, 0.58], dL=[-0.85, 0.1, 0.4], eL=[1, 0.5, -0.2],
    fR=[-0.18, 0.02, -0.86], aR=[1.5, -0.2], kR=[-0.2, -1, 0.2], fL=[0.18, 0.02, -0.84], aL=[1.5, 0.2], kL=[0.2, -1, 0.2], gL="plana")}


def _alzarse(g, t):
    """de la rodilla a la guardia, empujando con la pierna y la maza"""
    g.p(t, 0, **RODILLA)
    g.p(t + 0.07, 0.6, **cuerpo(mas(RODILLA, hip=[0, -0.02, 0.03], pec=[0.05, 0, 0])))
    g.p(t + 0.1, 0, fL=RODILLA["fL"], aL=RODILLA["aL"], fR=RODILLA["fR"], aR=[1.0, -0.25])
    m = mezcla(RODILLA, IDLE, 0.6)
    g.p(t + 0.24, 0.8, **{**cuerpo(m), "cad": [0.32, -0.2, 0], "pec": [0.16, 0, 0], "cab": [0.12, 0, 0]})
    g.paso("R", t + 0.16, t + 0.36, (-0.2, -0.36), (-0.21, -0.2), (-0.25, -0.72), alto=0.06)
    g.paso("L", t + 0.3, t + 0.46, (0.19, 0.3), (0.15, 0.2), (0.12, 0.12), alto=0.03)
    g.p(t + 0.42, 0, kR=IDLE["kR"], kL=IDLE["kL"])
    asienta(g, t + 0.42)


def getup_back():
    g = Gesto("getup_back", 1.45, ESPALDA, end=0.95, free=1.15, suelo=True)
    g.p(0.12, 0, cab=[-0.6, 0.05, 0], pec=[0.24, 0, 0], fL=[0.19, 0.0, 0.5], aL=[-0.2, 0.2], kL=[0.3, 1, 0.5], hL=[0.5, 0.3, 0.1])
    g.p(0.42, 0.6, **SENTADO)
    m = mezcla(SENTADO, RODILLA, 0.5)
    g.p(0.56, 0, **{**m, "hip": [0.05, -0.72, 0.0], "cad": [0.1, -0.2, 0.03], "hR": [-0.46, 0.34, -0.02], "fR": [-0.26, 0.06, 0.06], "aR": [0.5, -0.4], "kR": [-0.7, 0.4, 1]})
    _alzarse(g, 0.72)
    return g


def getup_front():
    g = Gesto("getup_front", 1.42, BRUCES, end=0.9, free=1.1, suelo=True)
    g.p(0.1, 0, cab=[0.8, 0.2, 0], pec=[-0.12, 0, 0], hR=[-0.38, 0.09, 0.5], hL=[0.38, 0.09, 0.5], hip=[0, -0.92, 0])
    empuja = dict(hip=[0, -0.66, -0.14], cad=[1.0, 0, 0], esp=[0.04, 0, 0], pec=[-0.04, 0, 0], cab=[0.5, 0.05, 0], hR=[-0.34, 0.1, 0.5], hL=[0.34, 0.09, 0.5], eR=[-1, 0.2, -0.6], eL=[1, 0.2, -0.6],
        fR=[-0.19, 0.0, -0.66], aR=[1.25, -0.15], kR=[-0.25, -0.4, 1], fL=[0.19, 0.0, -0.58], aL=[1.2, 0.15], kL=[0.3, -0.2, 1])
    g.p(0.34, 0.5, **empuja)
    g.p(0.5, 0, hip=[0.03, -0.6, -0.06], cad=[0.82, -0.06, 0], esp=[0.14, 0, 0], hR=[-0.34, 0.2, 0.5], hL=[0.28, 0.34, 0.5], fL=[0.19, 0.1, 0.02], aL=[0.4, 0.15], fR=[-0.2, 0.0, -0.5], aR=[1.2, -0.2])
    g.p(0.45, 0, gL="relajada")
    _alzarse(g, 0.67)
    return g


def knock():
    """sale despedido, rueda sobre la espalda y se rehace sobre una rodilla"""
    g = Gesto("knock", 1.4, {**IDLE, **dict(hip=[0, 0.0, -0.1], cad=[-0.42, 0, 0], pec=[-0.22, 0, 0], cab=[-0.1, 0, 0], hR=[-0.6, 1.2, 0.2], hL=[0.55, 1.3, 0.3])}, end=0.84, free=1.0, suelo=True)
    g.p(0.1, 0, **{**ESPALDA, "hip": [0, -0.34, -0.26], "cad": [-1.0, 0, 0.08], "pec": [0.2, 0, 0], "cab": [-0.45, 0, 0], "hR": [-0.66, 1.0, -0.12], "dR": [-0.8, 0.4, 0.4], "hL": [0.66, 1.08, 0.0], "fR": [-0.2, 0.42, 0.44], "aR": [-0.6, -0.2], "fL": [0.2, 0.32, 0.5], "aL": [-0.6, 0.2]})
    g.p(0.22, 0, **{**ESPALDA, "hip": [0, -0.93, -0.22], "cab": [-0.85, 0, 0], "fR": [-0.2, 0.2, 0.62], "fL": [0.2, 0.28, 0.52]})
    g.p(0.29, 0, **{**ESPALDA, "hip": [0, -0.9, -0.22], "fR": [-0.2, 0.05, 0.56], "aR": [-0.6, -0.3], "fL": [0.19, 0.0, 0.34], "aL": [-0.1, 0.2]})
    g.p(0.45, 0.5, **{**SENTADO, "hip": [0.02, -0.86, -0.16], "fL": [0.19, 0, 0.3], "fR": [-0.24, 0, 0.36]})
    _alzarse(g, 0.62)
    return g


def death():
    """se le doblan las rodillas, se sostiene en la maza, y al fin vence hacia delante"""
    g = Gesto("death", 2.1, IDLE, end=1.5, free=1.9, suelo=True)
    g.p(0.06, 0, hip=[-0.03, -0.1, -0.13], cad=[-0.18, -0.15, 0.05], esp=[-0.16, 0.1, 0], pec=[-0.34, 0.2, 0.08], cab=[-0.55, 0.05, 0.15], hR=[-0.6, 1.16, 0.02], dR=[-0.55, 0.75, 0.2], hL=[0.42, 1.4, 0.3])
    g.p(0.05, 0, gL="abierta").p(0.4, 0, gL="garra")
    g.p(0.42, 0.8, hip=[0.0, -0.28, 0.0], cad=[0.2, -0.1, 0], esp=[0.22, 0, 0], pec=[0.28, 0, 0], cab=[0.55, 0.05, 0.05], hR=[-0.22, 1.04, 0.5], dR=[0.03, -0.96, 0.12], eR=[-1, -0.2, -0.3], hL=[0.12, 1.1, 0.26], dL=[-0.5, 0.8, 0])
    cae = {**RODILLA, **dict(hip=[0, -0.56, 0.02], cad=[0.12, 0, 0], esp=[0.22, 0, 0], pec=[0.3, 0, 0.04], cab=[0.8, 0, 0.1], hR=[-0.2, 0.84, 0.6], dR=[0.02, -1, 0.04], hL=[0.02, 0.92, 0.58], dL=[0, -1, 0.05], eL=[1, -0.2, 0],
        fR=[-0.19, 0.0, -0.48], aR=[1.3, -0.1], fL=[0.19, 0.0, -0.46], aL=[1.3, 0.1], kR=[-0.28, 0, 1], kL=[0.28, 0, 1], gL="puno")}
    g.p(0.45, 0, fL=[0.15, 0, 0.2], aL=[0.2, 0.12], fR=[-0.21, 0, -0.2], aR=[0.3, -0.6])
    g.p(0.62, 0, fL=[0.17, 0.05, -0.15], aL=[0.9, 0.1], fR=[-0.2, 0.02, -0.38], aR=[0.95, -0.3])
    g.p(0.78, 0, **cae)
    g.p(0.88, 0, hip=[0, -0.59, 0.03], pec=[0.38, 0, 0.05], cab=[0.92, 0, 0.12])
    g.p(1.2, 0, hip=[0.01, -0.56, 0.05], cad=[0.16, 0.05, 0], pec=[0.42, 0.05, 0.05], cab=[1.05, 0.05, 0.14], hR=[-0.21, 0.8, 0.54], hL=[0.04, 0.88, 0.52])
    fin = {**BRUCES, **dict(hip=[0.04, -0.93, 0.14], cad=[1.4, 0.14, 0], cab=[1.2, 0.7, 0], hR=[-0.46, 0.1, 0.92], dR=[-0.5, 0.03, 0.85], hL=[0.42, 0.09, 0.82], fR=[-0.2, 0.02, -0.72], fL=[0.2, 0.02, -0.7], aL=[1.5, 0.3], gL="relajada")}
    g.p(1.5, 0.5, **fin)
    g.p(1.58, 0, hip=[0.04, -0.905, 0.14]).p(1.68, 0, hip=[0.04, -0.935, 0.14]).p(2.1, 0, **fin)
    return g


def intro():
    """de rodillas, rezando sobre la maza; se alza, da un golpe de pomo que hace temblar el suelo y queda en guardia"""
    reza = {**RODILLA, **dict(hip=[0, -0.52, 0], cad=[0.16, 0, 0], esp=[0.22, 0, 0], pec=[0.26, 0, 0], cab=[0.85, 0, 0], hR=[-0.05, 1.0, 0.46], dR=[0, -1, 0.05], eR=[-1, -0.2, -0.2], hL=[0.07, 0.94, 0.46], dL=[0, -1, 0.05], eL=[1, -0.2, -0.2],
        fR=[-0.2, 0.0, -0.4], aR=[1.15, -0.1], fL=[0.22, 0, 0.3], aL=[0, 0.15], gL="puno")}
    g = Gesto("intro", 2.6, reza, hit=1.66, end=1.9, free=2.3, dos=[(0, 0.98, 0.13)])
    g.p(0.5, 1, **cuerpo(mas(reza, hip=[0, -0.012, 0], pec=[0.05, 0, 0], cab=[0.04, 0, 0])))
    g.p(0.8, 1, **{**cuerpo(reza), "cab": [0.05, 0, 0], "pec": [0.1, 0, 0]})
    g.p(0.92, 0, fR=reza["fR"], aR=reza["aR"], fL=reza["fL"], aL=reza["aL"])
    g.p(1.16, 1, hip=[0, -0.14, 0.02], cad=[0.14, -0.15, 0], esp=[0.1, 0, 0], pec=[0.08, 0, 0], cab=[0.02, 0, 0], hR=[-0.24, 1.18, 0.48], dR=[-0.55, -0.5, 0.65], eR=[-0.9, -0.4, -0.4], hL=[0.2, 1.12, 0.44], dL=[-0.3, 0.8, 0.4], eL=[0.9, -0.6, -0.3])
    g.p(1.0, 0, gL="puno").p(1.15, 0, gL="relajada")
    alto = dict(hip=[-0.02, 0.0, -0.02], cad=[-0.02, -0.4, 0.02], esp=[-0.04, -0.04, 0.02], pec=[-0.14, -0.14, 0.05], cab=[0.0, 0.02, 0.02], sR=[0, 0, -0.2], hR=[-0.46, 1.52, 0.26], dR=[-0.1, 1, 0.05], eR=[-0.9, -0.4, -0.5], hL=[0.32, 1.22, 0.36], dL=[-0.3, 0.85, 0.3], eL=[0.9, -0.6, -0.4])
    g.p(1.42, 1, **alto)
    g.p(1.57, 1, **mas(alto, hip=[0, 0.02, 0], pec=[-0.03, 0, 0], hR=[0, 0.05, 0]))
    g.p(1.66, 0.8, hip=[-0.02, -0.2, 0.03], cad=[0.14, -0.32, 0], esp=[0.12, 0, 0], pec=[0.18, 0, 0], cab=[0.0, 0, 0], sR=[0, 0, 0.1], hR=[-0.42, 0.98, 0.34], dR=[-0.02, 1, 0.08], hL=[0.32, 1.06, 0.36])
    g.p(1.72, 0.6, hip=[-0.02, -0.235, 0.03], pec=[0.24, 0, 0], cab=[0.05, 0, 0], hR=[-0.42, 0.95, 0.34])
    g.p(1.92, 1, hip=[-0.02, -0.17, 0.02], cad=[0.1, -0.33, 0], pec=[0.12, 0.02, 0], cab=[-0.02, 0, 0], hR=[-0.42, 0.98, 0.33], dR=[-0.03, 1, 0.1])
    g.paso("R", 0.98, 1.24, (-0.2, -0.4), (-0.22, -0.22), (-0.1, -0.65), alto=0.08)
    g.paso("L", 1.2, 1.42, (0.22, 0.3), (0.15, 0.2), (0.15, 0.12), alto=0.05)
    g.p(1.35, 0, kR=IDLE["kR"], kL=IDLE["kL"])
    g.p(2.6, 0, **IDLE)
    asienta(g, 2.2)
    return g


# ---------------------------------------------------------------- atrás y de lado
def atras():
    N, Z = 26, -1.5
    g = Gesto("atras", N * F, IDLE, bucle=True, zancada=Z)
    f = lambda n: (n % N) * F
    m2 = N // 2
    for s, d, x in (("R", 0, -0.14), ("L", m2, 0.13)):
        q = -1 if s == "R" else 1
        z0 = Z * d / N - 0.36
        for n, z, y, r in ((0, z0, 0, 0.6), (3, z0, 0, 0.12), (7, z0, 0, 0), (12, z0, 0, -0.05), (15, z0, 0.0, -0.3), (18, z0 - 0.4, 0.07, 0.1), (22, z0 - 1.15, 0.09, 0.55)):
            m = n + d
            g.p(f(m), 0, **{f"f{s}": [x, y, z - Z * (m // N)], f"a{s}": [r, q * 0.22]})
        g.p(f(d), 0, **{f"k{s}": [q * 0.25, 0, 1]})
    for k in range(8):
        w = 2 * math.pi * k / 8
        n = N * k / 8
        c, sn = math.cos(w), math.sin(w)
        q = lambda e: ((n + e) % N) * F
        g.p(q(0), 0, hip=[-0.035 * math.sin(w - 0.2), -0.12 - 0.02 * math.cos(2 * w - 1.1), 0.01 * math.sin(2 * w)], cad=[0.06, -0.24 - 0.1 * c, 0.04 * sn])
        g.p(q(1), 0, esp=[0.07, 0.04 + 0.06 * c, -0.03 * sn])
        g.p(q(2), 0, pec=[0.08 + 0.015 * math.cos(2 * w), 0.08 + 0.08 * c, -0.02 * sn], cab=[0.05, 0, 0.012 * sn])
        g.p(q(4), 0, hR=[-0.4, 1.03 + 0.012 * math.cos(2 * w), 0.2 + 0.03 * c], eR=IDLE["eR"], hL=[0.29, 1.14 + 0.012 * math.cos(2 * w), 0.38 - 0.05 * c], dL=IDLE["dL"], eL=IDLE["eL"])
        g.p(q(6), 0, dR=[-0.13, 0.78 + 0.04 * c, 0.6])
    g.p(0, 0, gR="puno", gL="relajada", sR=[0, 0, 0], sL=[0, 0, 0])
    return g


def lateral(s):
    """de lado sin cruzar los pies: abre uno, recoge el otro. s: hacia su derecha (r) o su izquierda (l)"""
    N, Z = 24, 1.3
    d = -1 if s == "r" else 1
    guia, sigue = ("R", "L") if d < 0 else ("L", "R")
    g = Gesto(f"lado_{s}", N * F, IDLE, bucle=True, zancada_x=Z * d)
    f = lambda n: (n % N) * F
    for p, n0, x0, z in ((guia, 0, 0.34, 0.0), (sigue, N // 2, -0.02, 0.0)):
        q = -1 if p == "R" else 1
        zz = IDLE[f"f{p}"][2] * 0.6
        for n, x, y, r in ((0, x0, 0, -0.05), (3, x0, 0, 0), (9, x0, 0, 0), (14, x0, 0, 0.35), (17, x0 + 0.3, 0.07, 0.4), (21, x0 + 1.0, 0.08, 0.05)):
            m = n + n0
            xx = x + (Z * n0 / N) - Z * (m // N)
            g.p(f(m), 0, **{f"f{p}": [d * (xx - 0.16), y, zz], f"a{p}": [r, IDLE[f"a{p}"][1] * 0.6]})
        g.p(f(n0), 0, **{f"k{p}": IDLE[f"k{p}"]})
    for k in range(8):
        w = 2 * math.pi * k / 8
        n = N * k / 8
        c, sn = math.cos(w), math.sin(w)
        q = lambda e: ((n + e) % N) * F
        g.p(q(0), 0, hip=[d * 0.02 * sn, -0.13 - 0.022 * math.cos(2 * w - 0.9), 0.012 * c], cad=[0.07, -0.26 + 0.05 * c, -d * 0.05 - 0.03 * d * c])
        g.p(q(1), 0, esp=[0.07, 0.05, d * 0.03 + 0.02 * d * c], pec=[0.09, 0.09 - 0.03 * c, d * 0.02])
        g.p(q(2), 0, cab=[0.05, 0, 0])
        g.p(q(4), 0, hR=[-0.4, 1.03 + 0.014 * math.cos(2 * w), 0.22], eR=IDLE["eR"], hL=[0.29, 1.14 + 0.014 * math.cos(2 * w), 0.39 + 0.02 * c], dL=IDLE["dL"], eL=IDLE["eL"])
        g.p(q(6), 0, dR=[-0.13 + 0.05 * c * d, 0.78, 0.6])
    g.p(0, 0, gR="puno", gL="relajada", sR=[0, 0, 0], sL=[0, 0, 0])
    return g


# ---------------------------------------------------------------- gestos de reposo
def reposo_mira():
    """algo se mueve en lo oscuro: escucha, gira la cabeza, luego el cuerpo, y vuelve"""
    g = Gesto("reposo_mira", 3.2, IDLE, reposo=True)
    g.p(0.45, 1, cab=[0.02, 0.75, -0.04], pec=[0.05, 0.16, 0.0], hip=[-0.01, -0.07, -0.03])
    g.p(0.95, 1, cab=[-0.02, 0.86, -0.05], pec=[0.03, 0.26, 0.0], esp=[0.04, 0.12, 0], cad=[0.03, -0.26, -0.02], hL=[0.31, 1.2, 0.38], hR=[-0.38, 1.08, 0.21])
    g.p(1.55, 1, cab=[0.03, 0.8, -0.03], pec=[0.05, 0.24, 0.0], hL=[0.31, 1.19, 0.38])
    g.p(2.05, 1, cab=[0.05, -0.38, 0.04], pec=[0.06, -0.02, 0.02], esp=[0.05, 0.02, 0], cad=[0.03, -0.36, -0.03], hL=[0.26, 1.15, 0.4])
    g.p(2.5, 1, cab=[0.03, -0.34, 0.03], pec=[0.05, 0.0, 0.02])
    g.p(3.2, 0, **IDLE)
    return g


def reposo_maza():
    """sopesa la maza, la apoya en el hombro, suelta el aire y la devuelve a la guardia"""
    g = Gesto("reposo_maza", 4.2, IDLE, reposo=True)
    g.p(0.25, 1, **cuerpo(mas(IDLE, hip=[-0.01, -0.03, 0], pec=[0.05, 0, 0], hR=[0.0, -0.07, 0.03], dR=[0, -0.25, 0.1], cab=[0.12, -0.18, 0])))
    hombro = dict(hip=[-0.05, -0.05, -0.02], cad=[0.0, -0.26, 0.05], esp=[0.0, 0.03, -0.05], pec=[-0.04, 0.04, -0.03], cab=[0.0, 0.1, -0.06], sR=[0, 0, -0.06], hR=[-0.33, 1.27, 0.28], dR=[0.02, 0.72, -0.72], eR=[-0.8, -0.8, 0.1], hL=[0.33, 1.0, 0.24], dL=[-0.2, 0.7, 0.6], eL=[0.8, -0.4, -0.8])
    g.p(0.85, 1, **hombro)
    g.p(1.0, 1, hR=[-0.33, 1.23, 0.28], hip=[-0.05, -0.07, -0.02], dR=[0.03, 0.68, -0.76])
    g.p(1.7, 1, **mas(hombro, pec=[-0.06, 0, 0], hR=[0, 0.015, 0], cab=[-0.08, 0.15, 0], sL=[0, 0, 0.05], hL=[0.01, 0.02, 0]) if "sL" in hombro else mas(hombro, pec=[-0.06, 0, 0], hR=[0, 0.015, 0], cab=[-0.08, 0.15, 0], hL=[0.01, 0.02, 0]))
    g.p(2.5, 1, **mas(hombro, pec=[0.07, 0, 0], hip=[0.01, -0.02, 0], cab=[0.1, -0.22, 0.04], hR=[0, -0.02, 0], hL=[0, -0.03, 0]))
    g.p(3.1, 1, **hombro)
    g.p(3.55, 1, **cuerpo(mas(IDLE, hip=[0, -0.035, 0.01], pec=[0.05, 0.02, 0], hR=[0.02, -0.08, 0.06], dR=[0.05, -0.35, 0.15])))
    g.p(4.2, 0, **IDLE)
    return g


GESTOS = [
    guardia, caminar, correr, atras, lambda: lateral("r"), lambda: lateral("l"), reposo_mira, reposo_maza,
    light1, light2, light3, heavy_charge, heavy, sk_fuego, sk_hielo, sk_rayo, sk_tierra, sk_sombra, sk_luz, puerta,
    block, parry, dash, hurt, lambda: freno("r"), lambda: freno("l"), lambda: giro("r"), lambda: giro("l"), swap,
    getup_back, getup_front, knock, death, intro,
]

if __name__ == "__main__":
    import time

    pedidos = [a for a in sys.argv[1:] if a[0] != "-"]
    T = Taller("sacerdote")
    for q in GESTOS:
        g = q()
        if not pedidos or g.n in pedidos:
            T.crear(g)
    if "--ver" in sys.argv:
        import vista

        for n in T.G:
            g, k = T.G[n][0], 16
            vista.hoja(T, n, [g.dur * i / (k if g.bucle else k - 1) for i in range(k)], salida=f"/tmp/h_{n}.jpg", cols=8)
    if not pedidos:
        import exportar

        t = time.time()
        exportar.glb(T, "public/campeones/sacerdote_anim.glb")
        exportar.blend(T, "art/animacion/Osvald.blend")
        print("exportado en", round(time.time() - t, 1), "s")
