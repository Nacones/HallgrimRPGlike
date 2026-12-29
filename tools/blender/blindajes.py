"""Las armaduras de los dieciocho trajes, hechas con la forja de armadura.py. Cada mitología tiene su silueta, su metal y su adorno."""

import numpy as np
from armadura import Forja, puas, r_banda, r_estrias, r_laminas, r_musculos, r_patron, r_remaches, r_trazos, relieve_de, suma
from atuendo import TAU, sm

ORO = (0.82, 0.54, 0.20)
ORO_V = (0.62, 0.42, 0.18)
PLATA = (0.80, 0.82, 0.86)
ACERO = (0.62, 0.65, 0.70)
HIERRO = (0.42, 0.43, 0.46)
OSCURO = (0.20, 0.20, 0.235)
BRONCE = (0.66, 0.40, 0.18)
CUERO = (0.20, 0.10, 0.05)
NEGRO = (0.030, 0.028, 0.034)
ROJO = (0.42, 0.022, 0.014)
HUESO = (0.80, 0.73, 0.57)
TUR = (0.02, 0.36, 0.38)
LAPIS = (0.03, 0.08, 0.36)
DOS = ("L", "R")


def _oro(r=0.0042):
    return ("oro", ORO, r)


def _pt(C):
    """alturas útiles del pecho"""
    J = C.J
    return J["hips"][1], J["chest"][1], J["neck"][1]


def _frente(C, y):
    """z de la ropa en el centro del pecho a esa altura"""
    R = C.ropa()
    q = R[(np.abs(R[:, 0]) < 0.03) & (np.abs(R[:, 1] - y) < 0.02) & (R[:, 2] > 0)]
    return q[:, 2].max()


def _hebilla(F, nombre, escala, mat="oro", col=ORO, y=None, fuera=0.018, **k):
    C = F.C
    y = C.J["hips"][1] + 0.035 if y is None else y
    return F.emblema(nombre, (0, y, _frente(C, y)), escala, (0, 0.05, 1), hueso="hips", hueco="cintura", mat=mat, col=col, fuera=fuera, **k)


def _hombro(C, L, fuera=0.030, sube=0.045, frente=0.012):
    g = 1 if L == "L" else -1
    return C.J["ua" + L] + np.array([g * fuera, sube + 0.045, frente])


# ───────────────────────── nórdica


def guerrero(F):
    C = F.C
    h, c, n = _pt(C)
    oro = _oro(0.0040)
    P = F.peto("cuero", CUERO, ("hierro", HIERRO, 0.0042), y0=h + 0.13, escote=0.075, sale=0.007, pico=0.05, relieve=suma(r_laminas(c - 0.02, 0.040, 0.0045), r_trazos([[(0, h + 0.10), (0, n - 0.09)], [(0.0, c + 0.06), (0.055, c + 0.095), (0.11, c + 0.075)], [(0.0, c - 0.02), (0.06, c + 0.02), (0.12, c + 0.005)]], 0.006, 0.0035), r_remaches(0.030, 0.0046, 0.012, 0.004, "th")))
    for L in DOS:
        P += F.hombrera(L, "hierro", HIERRO, oro, n=4 if L == "R" else 3, largo=0.62, cresta=0.004, relieve=suma(r_remaches(0.030, 0.0046, 0.011), lambda o, m, i: 0.0032 * relieve_de("nudo", o["f"] / TAU * 7, (o["t"] + 0.12) / 0.17) * (i == 0) * sm(0.012, 0.02, m) * (o["t"] < 0.05)))
        P += F.brazal(L, "cuero", CUERO, ("hierro", HIERRO, 0.0036), relieve=lambda o, m, *_: 0.0014 * np.cos(o["t"] * 60), dorso=("hierro", HIERRO, suma(r_banda("nudo_ancho", 7, 0.18, 0.88, 0.0034), r_remaches(0.022, 0.0038, 0.008))))
        P += F.greba(L, "hierro", HIERRO, oro, relieve=suma(r_banda("nudo", 8, 0.12, 0.24, 0.003), r_remaches(0.030, 0.0042, 0.011)))
        P += F.codera(L, "hierro", HIERRO, oro)
    P += F.emblema("lobo", _hombro(C, "L", 0.045, 0.030, 0.030), 0.52, (0.80, 0.02, 0.60), hueso=[("shL", 0.45), ("uaL", 0.55)], hueco="manto", mat="hierro", col=(0.50, 0.51, 0.54), sin=(3,))
    P += F.escarcela("hierro", HIERRO, oro, centros=(1.0, -1.0), n=3, largo=0.18, relieve=lambda o, m, i, a: 0.0030 * relieve_de("nudo", (o["th"] - a) * 1.6, (o["y"] - h) * 14) * sm(0.008, 0.016, m))
    P += _hebilla(F, "lobo", 0.26, sin=(3,), fuera=0.030)
    return P


def guerrero_2(F):
    """Einherjar: coraza musculada de acero con alas de oro que se abren desde el esternón"""
    C = F.C
    h, c, n = _pt(C)
    oro = _oro(0.0046)
    # dos alas que suben del esternón a los hombros, y la espada entre ellas
    alas = [[(0.016, c - 0.040 + 0.030 * i), (0.060 + 0.006 * i, c - 0.010 + 0.036 * i), (0.100 + 0.010 * i, c + 0.034 + 0.036 * i)] for i in range(4)] + [[(0, h + 0.18), (0, n - 0.075)]]
    P = F.peto("acero", ACERO, oro, escote=0.050, sale=0.008, relieve=suma(r_musculos(0.9), r_trazos(alas, 0.0095, 0.0068), r_laminas(h + 0.17, 0.036, 0.0050)))
    P += F.gola("acero", ACERO, oro, relieve=lambda o, m: 0.0028 * relieve_de("nudo", o["th"] / TAU * 10, (o["y"] - n + 0.05) / 0.05) * sm(0.006, 0.012, m))
    pl = lambda o, m, i: 0.0042 * np.abs(np.cos(o["f"] * (6.5 + i))) ** 0.6 * sm(0.004, 0.014, m)
    for L in DOS:
        P += F.hombrera(L, "acero", ACERO, oro, n=5, largo=0.70, sale=0.016, abre=0.014, pico=0.020, relieve=pl, cresta=0.004)
        P += F.brazal(L, "acero", ACERO, oro, abre=0.016, relieve=lambda o, m, *_: 0.0030 * np.abs(np.cos(o["f"] * 5)) * sm(0.006, 0.014, m), dorso=("oro", ORO, r_banda("nudo_ancho", 7, 0.18, 0.88, 0.0034)))
        P += F.codera(L, "acero", ACERO, oro, r=0.060)
        P += F.greba(L, "acero", ACERO, oro, alas=0.9, relieve=suma(r_banda("nudo_ancho", 7, 0.14, 0.32, 0.0034), lambda o, m, *_: 0.0026 * np.abs(np.cos(o["f"] * 4)) * sm(0.34, 0.45, o["t"])))
    P += F.escarcela("acero", ACERO, oro, centros=(0.62, -0.62, 1.62, -1.62), ancho=0.44, n=4, largo=0.21, relieve=lambda o, m, i, a: 0.0040 * np.abs(np.cos((o["th"] - a) * 7)) ** 0.7 * sm(0.004, 0.012, m))
    return P


def guerrero_3(F):
    """Ulfhednar: hueso, garra y hierro sin pulir"""
    C = F.C
    h, c, n = _pt(C)
    f = ("cuero", (0.10, 0.05, 0.03), 0.0044)
    P = []
    for L in DOS:
        lista = [(0, -0.02, 0.0, 0.075, 0.013), (0, 0.02, 0.55, 0.060, 0.011), (0, 0.02, -0.55, 0.060, 0.011), (1, 0.30, 0.0, 0.060, 0.011), (1, 0.32, 0.6, 0.045, 0.009), (1, 0.32, -0.6, 0.045, 0.009), (2, 0.52, 0.0, 0.045, 0.009)]
        P += F.hombrera(L, "hueso", (0.66, 0.58, 0.43), f, n=3, largo=0.60, sale=0.018, extra=puas(lista), relieve=suma(r_estrias(9, 0.0034), r_remaches(0.034, 0.005, 0.013)))
        P += F.brazal(L, "cuero", (0.17, 0.08, 0.045), ("hierro", HIERRO, 0.0040), relieve=lambda o, m, *_: 0.0024 * np.cos(o["t"] * 45), dorso=("hueso", HUESO, r_estrias(3, 0.004, 0.8)))
        P += F.greba(L, "hueso", (0.62, 0.55, 0.41), f, cresta=0.010, relieve=r_estrias(6, 0.0032), extra=puas([(0, -0.02, 0.0, 0.045, 0.010)], 0.0))
    P += F.escarcela("cuero", (0.17, 0.08, 0.045), ("hierro", HIERRO, 0.0040), n=2, largo=0.17, punta=0.9, relieve=lambda o, m, i, a: 0.0032 * relieve_de("nudo_ancho", (o["th"] - a) * 1.2, (o["y"] - h) * 11) * sm(0.008, 0.016, m))
    P += _hebilla(F, "lobo", 0.34, "hueso", HUESO, sin=(3,), fuera=0.035)
    return P


# ───────────────────────── celta


def _hojas(o, m, *_):
    """nervio y venas de hoja"""
    f = o["f"] if "t" in o else o["th"]
    v = np.cos((np.abs(f) * 9 + o["y"] * 95)) ** 2
    return (0.0034 * np.exp(-((f / 0.07) ** 2)) + 0.0020 * v) * sm(0.004, 0.012, m)


def cazador(F):
    """cuero repujado con trisqueles y bronce"""
    C = F.C
    h, c, n = _pt(C)
    f = ("bronce", BRONCE, 0.0038)
    cue = (0.17, 0.085, 0.040)
    tri = [[(0.0, h + 0.08), (0.0, n - 0.085)], [(0.0, c + 0.05), (0.045, c + 0.085), (0.095, c + 0.055), (0.080, c + 0.010), (0.045, c + 0.020)], [(0.0, h + 0.14), (0.05, h + 0.175), (0.085, h + 0.14), (0.06, h + 0.11)]]
    P = F.peto("cuero", cue, f, escote=0.080, sisa=0.112, pico=0.045, sale=0.006, sigma=0.010, relieve=suma(r_trazos(tri, 0.0055, 0.0038), r_remaches(0.030, 0.0038, 0.011, 0.0034, "th")))
    # solo el brazo del arco lleva hombrera grande
    P += F.hombrera("L", "cuero", cue, f, n=4, largo=0.66, pico=0.035, relieve=_hojas, cresta=0.003)
    P += F.hombrera("R", "cuero", cue, f, n=2, largo=0.30, pico=0.030, relieve=_hojas)
    for L in DOS:
        P += F.brazal(L, "cuero", cue, f, relieve=r_banda("nudo", 8, 0.12, 0.30, 0.003), dorso=("bronce", BRONCE, r_banda("nudo_ancho", 6, 0.20, 0.90, 0.0032)))
        P += F.greba(L, "cuero", cue, f, relieve=suma(r_banda("nudo_ancho", 7, 0.14, 0.34, 0.0032), _hojas))
    P += F.escarcela("cuero", cue, f, centros=(1.15, -1.15), n=2, largo=0.19, punta=1.2, relieve=lambda o, m, i, a: 0.0034 * (np.exp(-(((o["th"] - a) / 0.05) ** 2)) + 0.6 * np.cos(np.abs(o["th"] - a) * 16 + o["y"] * 110) ** 2) * sm(0.005, 0.014, m))
    return P


def cazador_2(F):
    """Morrigan: láminas negras en forma de pluma y filos de plata"""
    C = F.C
    h, c, n = _pt(C)
    f = ("plata", PLATA, 0.0034)
    ner = (0.055, 0.050, 0.070)
    al = [[(0.006, c + 0.02 - 0.030 * i), (0.050, c + 0.075 - 0.036 * i), (0.115, c + 0.080 - 0.050 * i)] for i in range(5)]
    P = F.peto("acero", ner, f, escote=0.085, sisa=0.112, pico=0.055, sale=0.006, relieve=suma(r_musculos(0.12), r_trazos(al, 0.0050, 0.0044), r_trazos([[(0, h), (0, n - 0.1)]], 0.0050, 0.0040)))
    plu = lambda o, m, *_: (0.0040 * np.exp(-((o["f"] / 0.05) ** 2)) + 0.0022 * np.cos(np.abs(o["f"]) * 20 + o["t"] * 55) ** 2) * sm(0.003, 0.010, m)
    for L in DOS:
        lista = [(0, 0.0, 0.0, 0.085, 0.011), (1, 0.24, 0.0, 0.070, 0.010), (2, 0.42, 0.0, 0.055, 0.009)]
        P += F.hombrera(L, "acero", ner, f, n=4, largo=0.62, ancho=1.45, pico=0.055, sale=0.016, abre=0.018, relieve=plu, extra=puas(lista, -0.30))
        P += F.brazal(L, "acero", ner, f, relieve=plu, extra=puas([(0, 0.25, 0.0, 0.050, 0.008), (0, 0.48, 0.0, 0.042, 0.007), (0, 0.70, 0.0, 0.034, 0.006)], -0.4))
        P += F.greba(L, "acero", ner, f, relieve=plu, alas=0.6)
    P += F.escarcela("acero", ner, f, centros=(0.75, -0.75, 1.75, -1.75), ancho=0.36, n=3, largo=0.20, punta=1.3, relieve=lambda o, m, i, a: 0.0036 * np.exp(-((((o["th"] - a + np.pi) % TAU - np.pi) / 0.04) ** 2)) + 0.0020 * np.cos(o["y"] * 130) ** 2 * sm(0.004, 0.010, m))
    return P


def cazador_3(F):
    """Tuatha Dé Danann: plata en hojas, filo de oro"""
    C = F.C
    h, c, n = _pt(C)
    f = _oro(0.0036)
    vides = [[(0, h + 0.03), (0, n - 0.09)], [(0, c - 0.07), (0.035, c - 0.02), (0.085, c - 0.01), (0.115, c + 0.035)], [(0, c - 0.01), (0.040, c + 0.045), (0.090, c + 0.070)], [(0, c - 0.13), (0.045, c - 0.095), (0.095, c - 0.085)]]
    P = F.peto("plata", PLATA, f, escote=0.075, sisa=0.112, pico=0.060, relieve=suma(r_musculos(0.12), r_trazos(vides, 0.0050, 0.0044)))
    for L in DOS:
        P += F.hombrera(L, "plata", PLATA, f, n=4, largo=0.60, ancho=1.55, pico=0.050, sale=0.015, abre=0.012, relieve=_hojas)
        P += F.brazal(L, "plata", PLATA, f, relieve=_hojas, dorso=("oro", ORO, _hojas))
        P += F.greba(L, "plata", PLATA, f, alas=0.7, relieve=_hojas)
    P += F.escarcela("plata", PLATA, f, centros=(0.9, -0.9), ancho=0.46, n=3, largo=0.20, punta=1.1, relieve=lambda o, m, i, a: (0.0036 * np.exp(-(((o["th"] - a) / 0.05) ** 2)) + 0.0020 * np.cos(np.abs(o["th"] - a) * 15 + o["y"] * 95) ** 2) * sm(0.004, 0.012, m))
    return P


# ───────────────────────── egipcia


def _plumas_ra(n=9, alto=0.0036):
    return lambda o, m, *_: alto * np.abs(np.cos(np.clip(o["f"], -1.7, 1.7) * n / 1.7)) ** 0.55 * sm(0.003, 0.011, m)


def _usej(F, cols, sale=0.012, filas=4):
    """collar ancho en hileras de esmalte"""
    C = F.C
    h, c, n = _pt(C)
    from armadura import Campo

    lo, hi = (-0.24, n - 0.22, -0.20), (0.24, n + 0.04, 0.27)
    ca = Campo(C, (np.abs(C.X[:, 0]) < 0.26) & (C.X[:, 1] > n - 0.30), lo, hi, 0.016)
    out = []
    r0, paso = 0.066, 0.026
    for i in range(filas):
        a, b = r0 + paso * i, r0 + paso * (i + 1) + 0.004
        dist = lambda o: np.hypot(o["cuello"], np.maximum(0, n - 0.02 - o["y"]) * 0.9)
        mask = lambda o, a=a, b=b: np.minimum(np.minimum(dist(o) - a, b - dist(o)), n + 0.02 - o["y"])
        k = 26 + 7 * i
        rel = lambda o, m, k=k: 0.0040 * np.abs(np.cos(o["th"] * k / 2)) ** 0.5 * sm(0.0, 0.006, m)
        mat, col = cols[i % len(cols)]
        out += F.placa(ca, F.tr, mask, sale + 0.0025 * (filas - i), mat, col, "torso", "piel", lo, hi, relieve=rel, filo=("oro", ORO, 0.0030), tris=3000, res=0.0026)
    return out


def sacerdote(F):
    """oro y esmalte: el collar del sol y brazaletes de lapislázuli"""
    P = _usej(F, [("esmalte", LAPIS), ("oro", ORO), ("esmalte", TUR), ("esmalte", (0.45, 0.05, 0.03))], filas=5)
    for L in DOS:
        P += F.hombrera(L, "oro", ORO, ("esmalte", LAPIS, 0.0040), n=3, largo=0.44, sale=0.015, relieve=_plumas_ra(9))
        P += F.brazal(L, "oro", ORO, ("esmalte", LAPIS, 0.0040), a=0.20, b=0.92, relieve=suma(r_banda("usej", 14, 0.16, 0.44, 0.0034), r_banda("borde", 12, 0.55, 0.90, 0.0034)))
        P += F.greba(L, "oro", ORO, ("esmalte", LAPIS, 0.0040), rodilla=False, a=0.22, relieve=suma(r_banda("usej", 14, 0.18, 0.40, 0.0034), _plumas_ra(6, 0.0024)))
    P += _hebilla(F, "chacal", 0.20, fuera=0.022)
    return P


def sacerdote_2(F):
    """Anubis: laca negra, nervios de oro"""
    C = F.C
    h, c, n = _pt(C)
    f = _oro(0.0044)
    al = [[(0.0, c - 0.015 - 0.020 * i), (0.055, c + 0.035 - 0.024 * i), (0.120, c + 0.060 - 0.034 * i)] for i in range(5)]
    P = F.peto("laca", NEGRO, f, escote=0.055, relieve=suma(r_musculos(0.9), r_trazos(al, 0.0062, 0.0046), r_laminas(h + 0.17, 0.034, 0.0050)))
    P += _usej(F, [("oro", ORO), ("laca", NEGRO), ("esmalte", LAPIS)], sale=0.018, filas=3)
    for L in DOS:
        P += F.hombrera(L, "laca", NEGRO, f, n=5, largo=0.70, sale=0.017, abre=0.016, pico=0.022, cresta=0.004, relieve=_plumas_ra(8))
        P += F.brazal(L, "laca", NEGRO, f, abre=0.014, relieve=_plumas_ra(5), dorso=("oro", ORO, r_banda("borde", 10, 0.18, 0.88, 0.0036)))
        P += F.codera(L, "oro", ORO, f)
        P += F.greba(L, "laca", NEGRO, f, alas=0.7, relieve=suma(_plumas_ra(5, 0.003), r_banda("usej", 12, 0.14, 0.30, 0.003)))
        g = 1 if L == "L" else -1
        P += F.emblema("chacal", _hombro(C, L, 0.045, 0.030, 0.020), 0.42, (g * 0.62, 0.10, 0.78), hueso=[("sh" + L, 0.45), ("ua" + L, 0.55)], hueco="manto", fuera=0.012)
    P += F.escarcela("laca", NEGRO, f, centros=(1.05, -1.05), n=4, largo=0.21, relieve=lambda o, m, i, a: 0.0036 * np.abs(np.cos((o["th"] - a) * 9)) ** 0.6 * sm(0.004, 0.012, m))
    P += _hebilla(F, "chacal", 0.24, fuera=0.026)
    return P


def sacerdote_3(F):
    """Sekhmet: oro batido, esmalte rojo y soles"""
    C = F.C
    h, c, n = _pt(C)
    f = ("esmalte", ROJO, 0.0046)
    sol = [[(0.030 * np.cos(a), c + 0.045 + 0.030 * np.sin(a)), (0.095 * np.cos(a), c + 0.045 + 0.080 * np.sin(a))] for a in np.linspace(-1.35, 1.35, 9)]
    P = F.peto("oro", ORO, f, escote=0.055, sisa=0.110, relieve=suma(r_musculos(0.8), r_trazos(sol, 0.0052, 0.0044), r_patron("escamas", 13, h + 0.05, c - 0.03, 0.0036, 6)))
    for L in DOS:
        P += F.hombrera(L, "oro", ORO, f, n=5, largo=0.66, sale=0.016, abre=0.016, pico=0.026, relieve=_plumas_ra(8), extra=puas([(0, -0.02, 0.0, 0.055, 0.010), (1, 0.18, 0.0, 0.045, 0.009)], -0.1))
        P += F.brazal(L, "oro", ORO, f, abre=0.014, relieve=_plumas_ra(5), dorso=("esmalte", ROJO, r_banda("borde", 10, 0.18, 0.88, 0.0036)))
        P += F.greba(L, "oro", ORO, f, alas=0.8, relieve=suma(_plumas_ra(5, 0.003), r_banda("escamas", 9, 0.40, 0.85, 0.003)))
    P += F.escarcela("oro", ORO, f, centros=(0.95, -0.95), n=4, largo=0.21, relieve=lambda o, m, i, a: 0.0036 * np.abs(np.cos((o["th"] - a) * 9)) ** 0.6 * sm(0.004, 0.012, m))
    return P


# ───────────────────────── mexica


def _greca(rep, t0, t1, alto=0.0040):
    return r_banda("greca", rep, t0, t1, alto)


def brujo(F):
    """pectoral de mariposa en turquesa, oro labrado"""
    C = F.C
    h, c, n = _pt(C)
    f = _oro(0.0044)
    from armadura import Campo

    lo, hi = (-0.20, c - 0.10, 0.0), (0.20, n + 0.01, 0.30)
    ca = Campo(C, (np.abs(C.X[:, 0]) < 0.24) & (C.X[:, 2] > -0.02) & (C.brazo < 0.1), lo, hi, 0.014)
    # mariposa de guerrero: cuatro alas escalonadas
    esc = lambda o: np.minimum(np.minimum(0.165 - np.abs(o["x"]), np.abs(o["y"] - (c + 0.045)) * -1 + 0.030 + 0.045 * np.round(np.clip((np.abs(o["x"]) - 0.02) / 0.10, 0, 1) * 4) / 4), o["z"] - 0.02)
    P = F.placa(ca, F.tr, esc, 0.016, "teselas", (0.0, 1.0, 0.0), "torso", [("chest", 1.0)], lo, hi, relieve=lambda o, m: 0.003 * (np.abs(o["x"]) < 0.022), filo=f, tris=4200, res=0.0024)
    for L in DOS:
        P += F.hombrera(L, "oro", ORO, ("esmalte", TUR, 0.0040), n=3, largo=0.46, sale=0.015, relieve=lambda o, m, i: 0.0042 * relieve_de("greca", o["f"] / TAU * 9, (o["t"] + 0.1 - 0.2 * i) * 5.5) * sm(0.006, 0.012, m))
        P += F.brazal(L, "oro", ORO, ("esmalte", TUR, 0.0040), a=0.20, b=0.90, relieve=suma(_greca(8, 0.16, 0.50), _greca(8, 0.56, 0.88)))
        P += F.greba(L, "oro", ORO, ("esmalte", TUR, 0.0040), relieve=suma(_greca(8, 0.14, 0.36), _greca(7, 0.58, 0.82)))
    y = c + 0.045
    P += F.emblema("mictlan", (0, y, _frente(C, y)), 0.34, (0, 0.1, 1), mat="obsidiana", col=(0.05, 0.045, 0.06), fuera=0.034, sin=(1,))
    return P


def brujo_2(F):
    """Ocelopilli: oro escalonado, garras de obsidiana"""
    C = F.C
    f = ("esmalte", (0.36, 0.03, 0.02), 0.0042)
    P = []
    for L in DOS:
        P += F.hombrera(L, "oro", ORO, f, n=4, largo=0.62, sale=0.018, abre=0.014, relieve=lambda o, m, i: 0.0044 * relieve_de("greca", o["f"] / TAU * 8, (o["t"] + 0.1 - 0.17 * i) * 5.5) * sm(0.006, 0.012, m), extra=puas([(0, 0.0, 0.42, 0.055, 0.010), (0, 0.0, -0.42, 0.055, 0.010), (0, 0.0, 0.0, 0.068, 0.011)], 0.35))
        P += F.brazal(L, "oro", ORO, f, abre=0.014, relieve=suma(_greca(8, 0.16, 0.50), _greca(8, 0.56, 0.88)), extra=puas([(0, 0.70, 0.35, 0.040, 0.007), (0, 0.70, 0.0, 0.046, 0.007), (0, 0.70, -0.35, 0.040, 0.007)], -0.7))
        P += F.greba(L, "oro", ORO, f, relieve=suma(_greca(8, 0.14, 0.36), _greca(7, 0.58, 0.82)))
    P += F.escarcela("oro", ORO, f, centros=(1.05, -1.05), n=3, largo=0.18, punta=0.0, relieve=lambda o, m, i, a: 0.0042 * relieve_de("greca", (o["th"] - a) * 1.4, (o["y"] - C.J["hips"][1]) * 17) * sm(0.006, 0.012, m))
    P += _hebilla(F, "jaguar", 0.30, sin=(3,), fuera=0.030)
    return P


def brujo_3(F):
    """Mictlán: huesos y obsidiana"""
    C = F.C
    f = ("obsidiana", (0.03, 0.025, 0.04), 0.0044)
    P = []
    for L in DOS:
        g = 1 if L == "L" else -1
        P += F.hombrera(L, "hueso", HUESO, f, n=4, largo=0.62, sale=0.018, abre=0.016, relieve=r_estrias(7, 0.0040), extra=puas([(1, 0.22, 0.5, 0.060, 0.010), (1, 0.22, 0.0, 0.070, 0.011), (1, 0.22, -0.5, 0.060, 0.010), (2, 0.40, 0.0, 0.055, 0.009)], -0.15))
        P += F.emblema("mictlan", _hombro(C, L, 0.050, 0.020, 0.020), 0.62, (g * 0.70, 0.08, 0.70), hueso=[("sh" + L, 0.45), ("ua" + L, 0.55)], hueco="manto", fuera=0.006)
        P += F.brazal(L, "hueso", (0.70, 0.63, 0.48), f, relieve=r_estrias(5, 0.0036), extra=puas([(0, 0.30, 0.0, 0.050, 0.009), (0, 0.55, 0.0, 0.042, 0.008)], -0.5))
        P += F.greba(L, "hueso", (0.72, 0.65, 0.50), f, cresta=0.010, relieve=r_estrias(6, 0.0032))
    P += _hebilla(F, "mictlan", 0.46, "hueso", HUESO, fuera=0.022, sin=(1,))
    return P


# ───────────────────────── japonesa


def _lamelar(nx, ny, alto=0.0036):
    """tablillas atadas: filas solapadas y cordones"""

    def g(o, m, *_):
        u = (o["f"] if "t" in o else o["th"] - 0) * nx
        v = (o["l"] if "t" in o else -o["y"]) * ny
        fila = v % 1.0
        t = np.abs(((u + 0.5 * (np.floor(v) % 2)) % 1.0) - 0.5) * 2
        cor = np.exp(-(((fila - 0.38) / 0.10) ** 2)) * (t > 0.55)
        return (alto * fila * (0.65 + 0.35 * sm(1.0, 0.75, t)) + 0.0020 * cor) * sm(0.002, 0.008, m)

    return g


def picaro(F):
    C = F.C
    h, c, n = _pt(C)
    f = ("oro", ORO_V, 0.0034)
    laca = (0.040, 0.034, 0.042)
    P = F.peto("laca", laca, f, escote=0.095, sisa=0.118, sale=0.007, relieve=_lamelar(9, 24))
    for L in DOS:
        P += F.hombrera(L, "laca", laca, ("tela", ROJO, 0.0034), n=5, largo=0.66, ancho=1.25, sale=0.016, abre=0.010, relieve=_lamelar(7, 30))
        P += F.brazal(L, "hierro", OSCURO, ("tela", ROJO, 0.0034), relieve=lambda o, m, *_: 0.0042 * (np.abs(np.cos(o["f"] * 5)) > 0.45) * sm(0.004, 0.010, m))
        P += F.greba(L, "hierro", OSCURO, ("tela", ROJO, 0.0034), cresta=0.004, relieve=lambda o, m, *_: 0.0040 * (np.abs(np.cos(o["f"] * 5)) > 0.45) * sm(0.004, 0.010, m))
    P += F.escarcela("laca", laca, f, centros=(0.62, -0.62, 1.75, -1.75), ancho=0.38, n=4, largo=0.21, punta=0.0, relieve=lambda o, m, i, a: 0.0030 * (0.5 + 0.5 * np.cos((o["th"] - a) * 34)) * sm(0.003, 0.008, m))
    y = c + 0.035
    P += F.emblema("oni", (0, y, _frente(C, y)), 0.30, (0, 0.1, 1), mat="oro", col=ORO_V, fuera=0.020, sin=(1, 2))
    return P


def picaro_2(F):
    """Oni: laca roja con caras de demonio en los hombros"""
    C = F.C
    h, c, n = _pt(C)
    f = ("oro", ORO, 0.0040)
    P = F.peto("laca", ROJO, f, escote=0.080, sisa=0.114, relieve=suma(r_musculos(0.8), r_laminas(c - 0.03, 0.034, 0.0052)))
    P += F.gola("laca", NEGRO, f, alto=0.03, relieve=lambda o, m: 0.0034 * ((n - o["y"]) / 0.022 % 1.0))
    for L in DOS:
        g = 1 if L == "L" else -1
        P += F.hombrera(L, "laca", ROJO, f, n=6, largo=0.78, ancho=1.35, sale=0.018, abre=0.012, relieve=_lamelar(6, 26, 0.0030))
        P += F.emblema("oni", _hombro(C, L, 0.052, 0.012, 0.012), 0.55, (g * 0.78, 0.05, 0.62), hueso=[("sh" + L, 0.40), ("ua" + L, 0.60)], hueco="manto", fuera=0.010)
        P += F.brazal(L, "laca", ROJO, f, abre=0.012, relieve=r_estrias(5, 0.0036), dorso=("hierro", OSCURO, r_remaches(0.018, 0.0040, 0.009)), extra=puas([(0, 0.22, 0.0, 0.040, 0.008)], -0.3))
        P += F.codera(L, "laca", ROJO, f)
        P += F.greba(L, "laca", ROJO, f, relieve=r_estrias(5, 0.0036), extra=puas([(0, 0.0, 0.0, 0.040, 0.009)], 0.0))
    P += F.escarcela("laca", ROJO, f, centros=(0.0, 0.92, -0.92, 1.95, -1.95), ancho=0.42, n=4, largo=0.23, punta=0.0, relieve=lambda o, m, i, a: 0.0032 * (0.5 + 0.5 * np.cos((o["th"] - a) * 30)) * sm(0.003, 0.008, m))
    return P


def picaro_3(F):
    """Tengu: madera lacada, bronce y plumas"""
    C = F.C
    h, c, n = _pt(C)
    f = ("bronce", BRONCE, 0.0036)
    ala = (0.060, 0.048, 0.075)
    P = F.peto("laca", ala, f, escote=0.100, sisa=0.116, pico=0.03, relieve=suma(r_musculos(0.12), r_patron("olas", 7, h + 0.05, c + 0.02, 0.0038, 3)))
    plu = lambda o, m, *_: (0.0036 * np.exp(-((o["f"] / 0.05) ** 2)) + 0.0020 * np.cos(np.abs(o["f"]) * 18 + o["t"] * 50) ** 2) * sm(0.003, 0.010, m)
    for L in DOS:
        P += F.hombrera(L, "laca", ala, f, n=3, largo=0.42, ancho=1.4, pico=0.040, relieve=plu)
        P += F.brazal(L, "laca", ala, f, relieve=r_banda("olas", 8, 0.15, 0.90, 0.0034))
        P += F.greba(L, "laca", ala, f, relieve=r_banda("olas", 7, 0.14, 0.84, 0.0034))
    return P


# ───────────────────────── griega


def _pteruges(o, m, i, a):
    q = ((o["th"] - a) * 11) % 1.0
    return 0.0044 * sm(0.5, 0.38, np.abs(q - 0.5)) * sm(0.002, 0.008, m)


def mago(F):
    """Hécate: plata de luna y oro sobre lino"""
    C = F.C
    h, c, n = _pt(C)
    f = _oro(0.0036)
    lunas = [[(0.045 * np.cos(a) + 0.0, c + 0.040 + 0.045 * np.sin(a)) for a in np.linspace(-1.5, 1.5, 9)], [(0.062 * np.cos(a), c + 0.040 + 0.062 * np.sin(a)) for a in np.linspace(-1.5, 1.5, 9)]]
    P = F.peto("plata", PLATA, f, y0=c - 0.085, escote=0.080, sisa=0.112, pico=0.055, relieve=suma(r_musculos(0.12), r_trazos(lunas, 0.0040, 0.0036), r_patron("greca_griega", 11, c - 0.082, c - 0.055, 0.0030)))
    for L in DOS:
        P += F.hombrera(L, "plata", PLATA, f, n=3, largo=0.44, ancho=1.6, pico=0.022, relieve=lambda o, m, i: 0.0034 * relieve_de("greca_griega", o["f"] / TAU * 11, m / 0.028) * (m < 0.028) + 0.0024 * np.cos(o["f"] * 6) ** 2 * (m > 0.03))
        P += F.brazal(L, "plata", PLATA, f, relieve=suma(r_banda("greca_griega", 12, 0.14, 0.28, 0.0032), r_banda("greca_griega", 12, 0.76, 0.90, 0.0032)), dorso=("oro", ORO, r_estrias(3, 0.0032, 0.8)))
        P += F.greba(L, "plata", PLATA, f, rodilla=False, a=0.16, relieve=suma(r_banda("greca_griega", 11, 0.14, 0.28, 0.0032), r_estrias(4, 0.0024)))
    return P


def mago_2(F):
    """Apolo: coraza musculada de oro"""
    C = F.C
    h, c, n = _pt(C)
    f = ("esmalte", (0.42, 0.030, 0.030), 0.0044)
    y = c + 0.050
    sol = [[(0.036 * np.cos(a), y + 0.036 * np.sin(a)), (0.072 * np.cos(a), y + 0.072 * np.sin(a))] for a in np.linspace(-1.57, 1.57, 9)]
    P = F.peto("oro", ORO, f, y0=h + 0.075, escote=0.060, sisa=0.112, relieve=suma(r_musculos(0.9), r_trazos(sol, 0.0044, 0.0040), r_patron("greca_griega", 12, h + 0.080, h + 0.112, 0.0034)))
    for L in DOS:
        P += F.hombrera(L, "oro", ORO, f, n=4, largo=0.56, sale=0.015, abre=0.014, pico=0.018, relieve=lambda o, m, i: 0.0040 * np.abs(np.cos(o["f"] * 5.5)) ** 0.6 * sm(0.004, 0.012, m))
        P += F.brazal(L, "oro", ORO, f, relieve=suma(r_banda("greca_griega", 12, 0.14, 0.30, 0.0034), r_banda("rayos", 5, 0.36, 0.72, 0.0030), r_banda("greca_griega", 12, 0.76, 0.90, 0.0034)))
        P += F.greba(L, "oro", ORO, f, alas=0.5, relieve=suma(r_banda("greca_griega", 11, 0.14, 0.30, 0.0034), r_estrias(5, 0.0030)))
    P += F.escarcela("cuero", (0.36, 0.20, 0.09), _oro(0.0034), centros=(0.0, 1.05, -1.05, 2.10, -2.10, 3.14), ancho=0.54, n=1, largo=0.17, punta=0.0, relieve=_pteruges, tris=2600)
    return P


def mago_3(F):
    """Hades: hierro de la Estigia, púas y fuego violeta"""
    C = F.C
    h, c, n = _pt(C)
    f = ("plata", PLATA, 0.0040)
    hi = (0.16, 0.155, 0.19)
    al = [[(0.0, c + 0.01 - 0.026 * i), (0.060, c + 0.055 - 0.030 * i), (0.118, c + 0.065 - 0.040 * i)] for i in range(4)]
    P = F.peto("hierro", hi, f, escote=0.060, relieve=suma(r_musculos(0.7), r_trazos(al, 0.0060, 0.0048), r_laminas(h + 0.17, 0.034, 0.0052)))
    P += F.gola("hierro", hi, f, alto=0.07, relieve=lambda o, m: 0.0036 * np.abs(np.cos(o["th"] * 9)) * sm(0.004, 0.012, m))
    for L in DOS:
        g = 1 if L == "L" else -1
        lista = [(0, -0.06, 0.0, 0.110, 0.015), (0, 0.00, 0.60, 0.080, 0.012), (0, 0.00, -0.60, 0.080, 0.012), (1, 0.22, 0.0, 0.080, 0.012), (2, 0.42, 0.0, 0.060, 0.010)]
        P += F.hombrera(L, "hierro", hi, f, n=4, largo=0.64, sale=0.020, abre=0.018, pico=0.020, cresta=0.005, relieve=lambda o, m, i: 0.0034 * relieve_de("greca_griega", o["f"] / TAU * 10, m / 0.030) * (m < 0.030), extra=puas(lista, -0.35))
        P += F.brazal(L, "hierro", hi, f, abre=0.018, relieve=r_estrias(4, 0.0034), dorso=("plata", PLATA, r_banda("greca_griega", 9, 0.18, 0.88, 0.0034)), extra=puas([(0, 0.18, 0.0, 0.050, 0.009)], -0.4))
        P += F.codera(L, "hierro", hi, f)
        P += F.greba(L, "hierro", hi, f, alas=0.7, cresta=0.009, relieve=r_banda("greca_griega", 10, 0.14, 0.30, 0.0034), extra=puas([(0, 0.0, 0.0, 0.045, 0.010)], 0.0))
        _ = g
    P += F.escarcela("hierro", hi, f, centros=(0.95, -0.95), n=4, largo=0.22, punta=0.5, relieve=lambda o, m, i, a: 0.0036 * np.exp(-(((o["th"] - a) / 0.05) ** 2)) + 0.0030 * relieve_de("greca_griega", (o["th"] - a) * 2.4, m / 0.026) * (m < 0.026))
    P += _hebilla(F, "mictlan", 0.42, "plata", PLATA, fuera=0.022, sin=(1,))
    return P


# piezas viejas de brazos y hombros que ocupan el sitio de las nuevas
def sobra(hid, p):
    h = p.hueso
    hs = [h] if isinstance(h, str) else [q[0] for q in (h or [])]
    if any(q in ("laL", "laR") for q in hs):
        return p.mat not in ("pluma",)
    if any(q in ("uaL", "uaR") for q in hs) and p.mat != "tela":
        return True
    if hid.startswith("guerrero") and "shL" in hs:
        return True
    if hid.startswith("picaro") and p.mat == "tela" and hs != ["head"] and np.ptp(p.V, axis=0).max() < 0.07:
        return True
    if hid.startswith("picaro") and (p.mat == "laca" or p.dibujo == "ondas") and hs != ["head"]:
        return True
    if hid in ("sacerdote", "sacerdote_2", "sacerdote_3") and p.dibujo == "usej" and p.V[:, 1].mean() > 1.3:
        return True
    if hid.startswith(("mago", "sacerdote")) and any(q in ("shL", "shR") for q in hs):
        return True
    if hid == "brujo" and "chest" in hs and p.mat in ("oro", "obsidiana") and p.V[:, 2].mean() > 0:
        return True
    return False


def forjar(C, hid, telas=()):
    return globals()[hid](Forja(C, telas))
