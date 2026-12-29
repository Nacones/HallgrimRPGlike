"""Segundo y tercer conjunto de cada campeón. Cada uno sale de su misma mitología con otra silueta, otros materiales y otro tocado.

Cada entrada devuelve (prendas, adornos): las prendas nacen del cuerpo; los adornos usan las medidas de heroes.py y se ajustan solos."""

import heroes
import numpy as np
from atuendo import HUESOS, TAU, bota, bufanda, capa, con_ribete, cordones, correas, diadema, falda, greba, mechones, plumas, poner, ribete, ruido, sandalia, sm
from heroes import ACERO, BRONCE, HIERRO_OSCURO, HUESO, JADE, LAPIS, OBSIDIANA, ORO, ORO_VIEJO, TURQUESA, escultura, laminas, ovalo
from piezas import Pieza, anillo, barril, curva, disco, esfera, extruir, hoja, media_luna, pluma, torno, tubo, unit, vec

PLATA = (0.76, 0.78, 0.82)
NEGRO = (0.028, 0.026, 0.032)


def de_base(H, hid, cual, pinta=None):
    """piezas del conjunto original que se conservan, con otro material si hace falta"""
    out = []
    for p in heroes.TRAJES[hid](H)[0]:
        if not cual(p):
            continue
        if pinta:
            r = pinta(p)
            if r:
                p.mat, p.col = r[0], r[1]
        out.append(p)
    return out


def cabeza(p):
    return p.hueso == "head"


def mascara(C, nombre, sube=0.0, fuera=0.0, giro=0.0, escala=1.0):
    """máscara esculpida (mascaras.py) puesta en la cara de este cuerpo"""
    import mascaras

    cen = C.ojos[:, :3].mean(0)
    # los ojos esculpidos están a 33 mm del centro: se ajusta el ancho a los de esta cara
    k = escala * np.clip(np.abs(C.ojos[:, 0]).mean() / 0.0335, 0.96, 1.04)
    out = []
    for v, f, col, mat in mascaras.partes(nombre):
        uv = np.c_[v[:, 0] / 0.2 + 0.5, v[:, 1] / 0.3 + 0.5]
        p = Pieza(v.copy(), f, uv).escalar(k)
        if giro:
            p.girar((1, 0, 0), giro)
        p.mover(cen[0], cen[1] + sube, cen[2] - 0.002 + fuera).de(mat, (1, 1, 1), em=0.9 if mat == "brillo" else 0.0)
        p.col = col
        p.W = np.zeros((len(v), len(HUESOS)))
        p.W[:, HUESOS.index("head")] = 1
        out.append(p)
    return poner("cabeza", *out)


def cinto(p):
    return p.hueso == "cuerpo" and p.V[:, 1].mean() < 1.15


def vestida(ps):
    return [p for p in ps if hasattr(p, "cad")]


def faldon(C, n, y1, col, mat="lana", dib=None, **k):
    ca = C.J["hips"][1]
    q = dict(vuelo=0.09, sale=0.012, cadenas=10, pts=4, onda=0.028, ondas=10)
    q.update(k)
    return poner("cintura", falda(C, n, q.pop("alto", ca + 0.05), y1, "cintura", **q).de(mat, col, dibujo=dib))


def hombreras(C, mat, col, dibujo=None, sale=0.020, hasta=0.50, borde=None):
    """placa que envuelve el hombro y sigue al brazo"""
    f = np.minimum(C.c_brazo(0.02, hasta) * C.l_ua / C.l_la, C.X[:, 1] - C.J["uaL"][1] + 0.095)
    p = C.cascara(np.where(C.brazo < 0, -1, f), sale, 4, tapa=9).de(mat, col, dibujo=dibujo)
    return con_ribete(C, "manto", p, 0.005, *(borde or ()))


def brazales(C, mat, col, a=1.14, b=2.0, dibujo=None, sale=0.008, borde=None):
    return con_ribete(C, "manos", C.cascara(C.c_brazo(a, b), sale, 4, tenso=20).de(mat, col, dibujo=dibujo), 0.004, *(borde or ()))


def capucha(C, mat, col, dibujo=None, sale=0.014, pelo=0):
    """piel que cubre la coronilla y la nuca y cae hasta los hombros"""
    x, y, z = C.X.T
    cen = C.ojos[:, :3].mean(0)
    f = np.maximum(y - (cen[1] + 0.050), (cen[2] - 0.078) - z)
    f = np.minimum(f, y - (C.J["neck"][1] + 0.005))
    p = C.cascara(np.where(C.brazo < 0, f, -1), sale, 4, tapa=0.012, tenso=30).de(mat, col, dibujo=dibujo)
    out = poner("cabeza", p)
    if pelo:
        out += poner("cabeza", mechones(C, p, pelo, 0.085, 0.026, "pelo_lobo", tuple(1.5 * c for c in col), None, 6, filas=4))
    return out


def calzas(C, col, mat="lana", abajo=0.36, sale=0.011, **k):
    return poner("cintura", C.cascara(C.c_pierna(C.J["hips"][1] + 0.05, abajo), sale, 2, tenso=60, **k).de(mat, col))


# ───────────────────────────────────────────── nórdica


def guerrero_2(C, H):
    """Einherjar: acero claro, oro y alas de valquiria"""
    ca = C.J["hips"][1]
    azul = (0.045, 0.09, 0.20)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.05, 0.30, 0.02, 0.03), 0.013, 2, tenso=90).de("acero", (0.55, 0.58, 0.63), dibujo=("lamelar", ca - 0.05, ca + 0.62, 11)))
    P += ribete(C, P[0], 0.006, "oro", ORO)
    P += calzas(C, (0.10, 0.11, 0.14), abajo=0.345, suelta=0.10)
    P += faldon(C, "k", ca - 0.44, azul, dib="cenefa_norte", corte=lambda u: ca - 0.42 + 0.03 * np.cos(u * TAU * 2))
    P += poner("manto", capa(C, "c", 0.20, ancho=0.44, vuelo=0.18, extra=vestida(P)).de("lana", (0.60, 0.57, 0.50), dibujo="cenefa_norte"))
    C.anotar_tela(P[-1], C.J["shL"][1] - 0.17)
    P += hombreras(C, "acero", (0.60, 0.62, 0.67), "nudo", 0.024, 0.52, ("oro", ORO))
    P += poner("pies", bota(C, 0.42, "cuero", (0.13, 0.085, 0.055)))
    P += poner("pies", greba(C, "acero", (0.58, 0.60, 0.65), "nudo"))
    P += brazales(C, "acero", (0.58, 0.60, 0.65), 1.12, 1.98, "nudo", 0.010, ("oro", ORO))

    def pinta(p):
        return {"hierro": ("acero", (0.62, 0.64, 0.69)), "oro": ("oro", ORO), "cuero": ("cuero", (0.10, 0.10, 0.14))}.get(p.mat)

    A = de_base(H, "guerrero", lambda p: cabeza(p) or cinto(p) or p.hueso == "hips" or p.hueso == "chest", pinta)
    for s in (1, -1):  # alas del yelmo, en tres hileras de plumas de metal
        for fila, (n, l, w, col) in enumerate(((7, 0.25, 0.032, PLATA), (6, 0.17, 0.030, (0.70, 0.72, 0.76)), (5, 0.10, 0.028, ORO))):
            for i in range(n):
                t = i / (n - 1)
                o = vec(s * (0.112 + 0.006 * fila), 1.845 + 0.035 * t, 0.045 - 0.075 * t)
                d = vec(s * (0.20 + 0.10 * t), 1.0 - 0.62 * t, -0.30 - 0.85 * t)
                for q in pluma(o, d, (s, 0.15, 0.25), l * (1 - 0.35 * t), w, 0.10)[:2]:
                    A.append(q.de("oro" if fila == 2 else "plata", col, "head"))
        A.append(disco(0.030, 0.016, 26).girar((0, 0, 1), -s * np.pi / 2).mover(s * 0.112, 1.85, 0.03).de("oro", ORO, "head", dibujo="rayos"))
    return P, A


def guerrero_3(C, H):
    """Ulfhednar: torso desnudo, correas y la piel del lobo por capucha"""
    J, X = C.J, C.X
    ca = J["hips"][1]
    pelaje = (0.20, 0.17, 0.14)
    lobo = lambda P, f: 0.016 * ruido(P, 60, 2, 5) + 0.010 * ruido(P, 22, 2, 6)
    P = correas(C, (0.20, 0.09, 0.05))
    P += poner("torso", C.cascara(C.c_torso(ca - 0.03, -9, -0.36, 0.0) * (C.brazo < 0) - (C.brazo >= 0), 0.012, 2, tenso=60).de("cuero", (0.17, 0.08, 0.045), dibujo=("nudo_ancho", ca - 0.02, ca + 0.16, 14)))
    P += calzas(C, (0.10, 0.075, 0.055), "cuero", 0.345, 0.010)
    P += faldon(C, "k", ca - 0.34, (0.24, 0.05, 0.035), corte=lambda u: ca - 0.32 + 0.05 * np.abs(np.sin(u * TAU * 4)) + 0.02 * np.sin(u * 70))
    P += poner("manto", capa(C, "c", 0.46, ancho=0.42, vuelo=0.14, extra=vestida(P), corte=lambda u: 0.52 + 0.06 * np.abs(np.sin(u * 23))).de("cuero", (0.13, 0.085, 0.06)))
    C.anotar_tela(P[-1], J["shL"][1] - 0.17)
    P += poner("manto", C.cascara(np.minimum(C.c_torso(J["shL"][1] - 0.16, 0.55, 0.050, 0.05), 9), 0.026, 2, 0, 3, lobo, tapa=0.03, tenso=40).de("pelo_lobo", (0.13, 0.11, 0.09)))
    P += poner("manto", mechones(C, P[-1], 760, 0.11, 0.032, "pelo_lobo", pelaje, lambda c: 0.8 + 0.8 * (c[:, 1] < J["shL"][1] - 0.07), filas=4))
    P += poner("pies", bota(C, 0.30, "cuero", (0.16, 0.09, 0.05)))
    P += poner("pies", C.cascara(np.where(np.abs(X[:, 0]) < 0.36, 0.085 - np.abs(X[:, 1] - 0.36), -1), 0.014, 3, 0, 4, lobo).de("pelo_lobo", (0.14, 0.12, 0.10)))
    P += poner("pies", mechones(C, P[-1], 420, 0.07, 0.026, "pelo_lobo", pelaje, None, 3, filas=4))
    P += brazales(C, "cuero", (0.19, 0.09, 0.05), 1.05, 2.0, ("nudo_ancho", 1.0, 1.4, 6))
    P += capucha(C, "pelo_lobo", (0.14, 0.12, 0.10), pelo=160)
    M = mascara(C, "lobo")
    cz, cy = C.ojos[0, 2], C.ojos[0, 1]
    P += M
    P += poner("cabeza", mechones(C, M[0], 420, 0.075, 0.026, "pelo_lobo", pelaje, lambda c: (c[:, 2] < cz + 0.02) * (c[:, 1] < cy + 0.17) * (0.4 + (c[:, 1] < cy + 0.06)), 11, filas=4))
    A = de_base(H, "guerrero", lambda p: cinto(p) or p.hueso == "hips" or p.hueso == "chest" or p.hueso in ("uaL", "uaR"))
    for i in range(9):  # collar de garras
        a = (i - 4) * 0.17
        o = vec(np.sin(a) * 0.125, 1.44 + 0.05 * abs(np.sin(a)) * 2, 0.135 + 0.03 * np.cos(a))
        A.append(tubo(curva([o, o + vec(0, -0.022, 0.008), o + vec(0, -0.044, 0.002)], 6), np.linspace(0.0075, 0.0012, 6), 7).de("hueso", HUESO, "chest"))
    return P, A


# ───────────────────────────────────────────── celta


def cazador_2(C, H):
    """Morrigan: cuervos, cuero negro y plata"""
    J = C.J
    ca = J["hips"][1]
    vino = (0.10, 0.018, 0.045)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.02, 1.0, 0.045, 0.02), 0.011, 2, tenso=60, suelta=0.10).de("tela", (0.045, 0.040, 0.055)))
    P += con_ribete(C, "torso", C.cascara(C.c_torso(ca + 0.02, 0.03, -0.035, 0.085, 0.10), 0.010, 2, tenso=160).de("cuero", NEGRO, dibujo=("escamas", ca + 0.02, ca + 0.52, 11)), 0.0045, "plata", PLATA)
    P += calzas(C, (0.035, 0.032, 0.040), "cuero", 0.385, 0.007)
    P += faldon(C, "k", ca - 0.36, vino, cadenas=9, corte=lambda u: ca - 0.26 - 0.12 * np.abs(np.sin(u * TAU / 2)) + 0.05 * np.abs(np.sin(u * 31)))
    for k, (l, y, col) in enumerate(((0.21, -0.105, NEGRO), (0.17, -0.070, (0.035, 0.035, 0.055)), (0.13, -0.035, NEGRO), (0.09, -0.004, (0.05, 0.03, 0.07)))):
        P += plumas(C, J["shL"][1] + y, 54 - 7 * k, l, col, 0.022 + 0.010 * k, sobre=True)
    P += poner("manto", capa(C, "c", 0.12, ancho=0.40, vuelo=0.18, extra=vestida(P), corte=lambda u: 0.16 + 0.10 * np.abs(np.sin(u * 19)) + 0.03 * np.sin(u * 60)).de("tela", (0.030, 0.028, 0.040)))
    P += poner("pies", bota(C, 0.47, "cuero", NEGRO, 0.011, vuelta=0.03))
    P += brazales(C, "cuero", NEGRO, 1.10, 2.04, None, 0.006, ("plata", PLATA))
    A = de_base(H, "cazador", lambda p: p.hueso in ("neck", "laL", "laR", "chest") or (cinto(p) and p.mat == "cuero" and np.ptp(p.V[:, 0]) > 0.3) or p.hueso == "hips", lambda p: {"oro": ("plata", PLATA), "bronce": ("plata", (0.60, 0.62, 0.67)), "cuero": ("cuero", NEGRO)}.get(p.mat))
    A.append(barril((0, 0, 0.004), 1.772, 1.792, 0.100, 0.115, None, 40, 3, 0.006).de("plata", PLATA, "head", dibujo="nudo"))
    A.append(esfera((0, 1.783, 0.122), (0.011, 0.014, 0.007), 14, 9).de("brillo", (0.55, 0.04, 0.10), "head", em=0.7))
    for s in (1, -1):  # corona de plumas de cuervo barridas hacia atrás
        for fila, (n, l) in enumerate(((8, 0.25), (6, 0.15))):
            for i in range(n):
                t = i / (n - 1)
                a = 0.75 + 1.35 * t
                o = vec(s * np.sin(a) * 0.098, 1.785 + 0.010 * fila, 0.004 + np.cos(a) * 0.112)
                d = vec(s * (0.55 + 0.25 * fila) * np.sin(a), 0.85 - 0.45 * t, np.cos(a) * 0.5 - 0.75)
                for q in pluma(o, d, (s * np.sin(a), 0.4, np.cos(a)), l * (1 - 0.25 * t), 0.034, 0.12)[:2]:
                    A.append(q.de("pluma", (0.03, 0.03, 0.045) if (i + fila) % 3 else (0.10, 0.02, 0.05), "head"))
    return P, A


def cazador_3(C, H):
    """Tuatha Dé Danann: lino claro, plata viva y hojas de luna"""
    J = C.J
    ca = J["hips"][1]
    claro = (0.62, 0.64, 0.60)
    agua = (0.10, 0.27, 0.30)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.02, 0.35, 0.0, 0.06), 0.011, 2, tenso=70, suelta=0.12, tejido="seda").de("lino", claro))
    P += con_ribete(C, "torso", C.cascara(C.c_torso(ca + 0.03, 0.02, -0.055, 0.075, 0.105), 0.010, 2, tenso=220).de("plata", (0.62, 0.66, 0.69), dibujo=("nudo", ca + 0.03, ca + 0.52, 5)), 0.0045, "oro", ORO)
    P += calzas(C, (0.40, 0.40, 0.37), "lino", 0.385, 0.007)
    P += faldon(C, "k", 0.36, agua, "lino", "cenefa_norte", tejido="seda", tipo="robe", cadenas=11, pts=5, filas=18, vuelo=0.11, ondas=14, corte=lambda u: 0.62 - 0.24 * np.abs(np.sin(u * TAU / 2)) ** 0.8)
    P += poner("pies", bota(C, 0.44, "cuero", (0.36, 0.33, 0.28), 0.010, vuelta=0.03))
    P += poner("pies", greba(C, "plata", PLATA, "nudo"))
    P += hombreras(C, "plata", PLATA, "nudo", 0.018, 0.40, ("oro", ORO))
    P += brazales(C, "plata", PLATA, 1.25, 2.02, "nudo", 0.007, ("oro", ORO))
    P += poner("manto", capa(C, "c", 0.10, ancho=0.40, vuelo=0.20, extra=vestida(P), tejido="seda").de("lino", (0.52, 0.60, 0.60), dibujo="cenefa_norte"))
    A = de_base(H, "cazador", lambda p: p.hueso in ("neck", "chest", "hips") or (cinto(p) and p.mat == "cuero" and np.ptp(p.V[:, 0]) > 0.3), lambda p: {"bronce": ("plata", PLATA), "cuero": ("cuero", (0.38, 0.34, 0.28))}.get(p.mat))
    for i in range(22):  # manto de hojas de plata
        for fila in range(3):
            a = -np.pi + (i + 0.5 * (fila % 2)) * TAU / 22
            if abs(a) < 0.75:
                continue
            q = fila / 2
            o = vec(np.sin(a) * (0.112 + 0.10 * q), 1.548 - 0.055 * q, np.cos(a) * (0.085 + 0.058 * q) - 0.02)
            A.append(hoja(o, vec(np.sin(a) * 0.9, -0.6 - 0.6 * q, np.cos(a) * 0.9), vec(np.sin(a), 0.75 - 0.5 * q, np.cos(a)), 0.080, 0.040).de("plata" if (i + fila) % 3 else "oro", PLATA if (i + fila) % 3 else ORO, "cuerpo"))
    A.append(barril((0, 0, 0.004), 1.776, 1.788, 0.0985, 0.1135, None, 40, 3, 0.006).de("plata", PLATA, "head"))
    for s in (1, -1):
        for i in range(9):
            a = s * (0.36 + i * 0.24)
            o = vec(np.sin(a) * 0.100, 1.785, 0.004 + np.cos(a) * 0.115)
            f = vec(np.sin(a), 0.15, np.cos(a))
            A.append(hoja(o, vec(-np.cos(a) * s * 0.6, 1.0, np.sin(a) * s * 0.6) + f * 0.25, f, 0.075 - 0.004 * i, 0.022).de("plata", PLATA, "head"))
        # astas finas de cierva blanca
        b = vec(s * 0.060, 1.80, 0.01)
        tr = curva([b, b + vec(s * 0.045, 0.08, -0.04), b + vec(s * 0.10, 0.17, -0.06), b + vec(s * 0.10, 0.29, -0.02)], 16)
        A.append(tubo(tr, np.linspace(0.010, 0.0025, 16), 8).de("plata", (0.80, 0.80, 0.78), "head"))
        for i, d in ((5, (s * 0.2, 0.5, 0.8)), (9, (s * 0.7, 0.6, 0.2))):
            A.append(tubo(curva([tr[i], tr[i] + unit(vec(*d)) * 0.05, tr[i] + unit(vec(*d)) * 0.085 + vec(0, 0.02, 0)], 6), np.linspace(0.0065, 0.0015, 6), 7).de("plata", (0.80, 0.80, 0.78), "head"))
    A.append(media_luna(0.024, 0.62, 20, 0.007, 0.0015).mover(0, 1.812, 0.122).de("oro", ORO, "head"))
    A.append(esfera((0, 1.812, 0.126), 0.0088, 12, 8).de("brillo", (0.20, 0.75, 0.70), "head", em=0.9))
    return P, A


# ───────────────────────────────────────────── egipcia


def sacerdote_2(C, H):
    """Anubis: negro de embalsamador y oro"""
    J = C.J
    ca = J["hips"][1]
    noche = (0.035, 0.032, 0.040)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.02, 0.18, 0.0, 0.05), 0.012, 2, tenso=110).de("cuero", noche, dibujo=("lamelar", ca - 0.02, ca + 0.62, 9)))
    P += ribete(C, P[0], 0.005, "oro", ORO)
    P += hombreras(C, "laca", NEGRO, "borde", 0.020, 0.46, ("oro", ORO))
    P += faldon(C, "h", 0.16, noche, "lino", "cenefa_egipcia", tejido="seda", tipo="robe", vuelo=0.11, cadenas=12, pts=5, filas=20, ondas=16, onda=0.022, alto=ca + 0.045)
    P += poner("cintura", falda(C, "d", ca + 0.03, 0.20, "cintura", 0.0, 0.60, vuelo=0.13, sale=0.028, extra=P[-1:], tejido="lana", cadenas=2, pts=5, tipo="robe", onda=0.0, filas=16, nu=8).de("lino", (0.60, 0.42, 0.14), dibujo="jeroglificos"))
    P += poner("pies", sandalia(C, "oro", ORO, NEGRO, alto=0.40))
    P += poner("pies", greba(C, "oro", ORO, "bandas"))
    P += brazales(C, "oro", ORO, 1.12, 1.95, "bandas", 0.008)
    P += poner("manto", capa(C, "c", 0.12, ancho=0.42, vuelo=0.20, sale=0.036, alto=0.012, extra=vestida(P)).de("lino", noche, dibujo="cenefa_egipcia"))
    A = de_base(H, "sacerdote", lambda p: p.mat == "nemes" or cinto(p) or p.hueso in ("hips", "chest"), lambda p: {"nemes": ("nemes", (0.20, 0.16, 0.10)), "lino": ("lino", noche)}.get(p.mat))
    P += mascara(C, "chacal")
    A.append(torno([(0.050, -0.006), (0.056, 0.0), (0.050, 0.006)], 28).girar((1, 0, 0), np.pi / 2).mover(0, 1.915, 0.075).de("oro", ORO, "head", dibujo="rayos"))
    A.append(esfera((0, 1.915, 0.075), (0.030, 0.030, 0.010), 20, 10).de("brillo", (0.95, 0.42, 0.08), "head", em=0.7))
    return P, A


def sacerdote_3(C, H):
    """Sekhmet: rojo de la leona, coraza de oro y plumas de fuego"""
    J = C.J
    ca = J["hips"][1]
    rojo = (0.36, 0.035, 0.022)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.02, 0.22, 0.0, 0.05), 0.012, 2, tenso=100).de("oro", (0.72, 0.46, 0.15), dibujo=("escamas", ca - 0.02, ca + 0.62, 11)))
    P += ribete(C, P[0], 0.005, "esmalte", rojo)
    for k, (l, col) in enumerate(((0.24, rojo), (0.19, (0.62, 0.17, 0.03)), (0.14, ORO), (0.09, (0.62, 0.06, 0.03)))):
        P += plumas(C, J["shL"][1] - 0.075 + 0.030 * k, 44 - 5 * k, l, col, 0.014 + 0.009 * k, "oro" if k == 2 else "pluma", sobre=True)
    P += faldon(C, "h", 0.20, rojo, "lino", "cenefa_egipcia", tejido="seda", tipo="robe", vuelo=0.12, cadenas=12, pts=5, filas=20, ondas=14, onda=0.026, alto=ca + 0.045, corte=lambda u: 0.20 + 0.22 * np.exp(-((((u + 0.5) % 1 - 0.5) / 0.11) ** 2)))
    P += poner("cintura", falda(C, "d", ca + 0.03, 0.30, "cintura", 0.0, 0.50, vuelo=0.13, sale=0.028, extra=P[-1:], tejido="lana", cadenas=2, pts=5, tipo="robe", onda=0.0, filas=16, nu=8).de("lino", (0.78, 0.64, 0.36), dibujo="jeroglificos"))
    P += poner("pies", sandalia(C, "oro", ORO, (0.30, 0.10, 0.06), alto=0.40))
    P += brazales(C, "esmalte", rojo, 1.15, 1.98, "borde", 0.007, ("oro", ORO))
    P += poner("manto", capa(C, "c", 0.14, ancho=0.42, vuelo=0.21, sale=0.036, alto=0.012, extra=vestida(P)).de("lino", (0.70, 0.60, 0.42), dibujo="cenefa_egipcia"))
    A = de_base(H, "sacerdote", lambda p: cabeza(p) or p.mat == "nemes" or cinto(p) or p.hueso in ("hips", "chest"), lambda p: {"nemes": ("nemes", (0.55, 0.12, 0.05)), "esmalte": ("esmalte", rojo)}.get(p.mat))
    for i in range(17):  # melena de plumas detrás del nemes
        a = (i / 16 - 0.5) * 3.7
        o = vec(np.sin(a) * 0.105, 1.80 + np.cos(a) * 0.085, -0.045)
        for q in pluma(o, (np.sin(a), np.cos(a) + 0.1, -0.22), (0, 0.1, 1), 0.19 - 0.03 * abs(a) / 1.85, 0.040, -0.12)[:2]:
            A.append(q.de("pluma", rojo if i % 2 else (0.66, 0.24, 0.04), "head"))
    return P, A


# ───────────────────────────────────────────── mexica


def brujo_2(C, H):
    """Ocelopilli: guerrero jaguar"""
    J = C.J
    ca = J["hips"][1]
    piel_ = (0.50, 0.29, 0.10)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.04, 1.02, 0.015, 0.06), 0.012, 2, tenso=80).de("pelo_lobo", piel_, dibujo=("jaguar", ca - 0.04, ca + 0.70, 5)))
    P += ribete(C, P[0], 0.0055, "cuero", (0.36, 0.04, 0.03))
    P += poner("cintura", C.cascara(C.c_pierna(ca + 0.05, 0.40), 0.010, 2, tenso=60).de("pelo_lobo", piel_, dibujo=("jaguar", 0.40, ca + 0.05, 5)))
    P += faldon(C, "k", ca - 0.30, (0.03, 0.22, 0.20), "tela", "cenefa_mexica", cadenas=9, corte=lambda u: ca - 0.30 + 0.05 * np.abs(np.sin(u * TAU * 4)))
    P += poner("cintura", falda(C, "d", ca + 0.03, 0.32, "cintura", 0.0, 0.62, vuelo=0.145, sale=0.03, extra=P[-1:], tejido="lana", cadenas=2, pts=5, tipo="robe", onda=0.0, filas=16, nu=8).de("tela", (0.36, 0.04, 0.03), dibujo="cenefa_mexica"))
    for k, (y, col) in enumerate(((-0.075, (0.015, 0.22, 0.085)), (-0.035, (0.72, 0.62, 0.42)), (0.0, (0.42, 0.03, 0.022)))):
        P += plumas(C, J["shL"][1] + y, 54 - 8 * k, 0.14 - 0.028 * k, col, 0.014 + 0.010 * k, sobre=True)
    P += poner("pies", sandalia(C, "cuero", (0.30, 0.17, 0.08), (0.12, 0.06, 0.03)))
    P += poner("pies", greba(C, "oro", ORO, "greca"))
    P += con_ribete(C, "manos", C.cascara(C.c_brazo(1.10, 2.02), 0.009, 3, tenso=15).de("pelo_lobo", piel_, dibujo=("jaguar", 1.0, 1.4, 4)), 0.0045, "oro", ORO)
    P += poner("manto", capa(C, "c", 0.30, ancho=0.40, vuelo=0.15, alto=0.01, extra=vestida(P)).de("pelo_lobo", piel_, dibujo="jaguar"))
    P += capucha(C, "pelo_lobo", piel_, "jaguar")
    A = de_base(H, "brujo", lambda p: p.hueso in ("chest", "hips") or cinto(p) or p.hueso in ("laL", "laR"))
    # yelmo de jaguar: el rostro asoma en las fauces
    P += mascara(C, "jaguar")
    for s in (1, -1):
        A.append(disco(0.032, 0.018, 26).girar((0, 0, 1), -s * np.pi / 2).mover(s * 0.108, 1.80, 0.045).de("oro", ORO, "head", dibujo="rayos"))
    for n, l, w, col, dz in ((13, 0.34, 0.036, (0.015, 0.20, 0.085), -0.060), (11, 0.20, 0.034, (0.42, 0.03, 0.022), -0.040), (9, 0.11, 0.03, (0.72, 0.62, 0.42), -0.022)):
        for i in range(n):
            a = (i / (n - 1) - 0.5) * 2.1
            o = vec(np.sin(a) * 0.085, 2.015 + 0.025 * np.cos(a), dz)
            for q in pluma(o, (np.sin(a), np.cos(a) + 0.1, -0.55), (0, 0.4, 1), l, w, -0.16)[: 2 if l > 0.3 else 1]:
                A.append(q.de("pluma", col, "head"))
    return P, A


def brujo_3(C, H):
    """Mictlán: el señor de los huesos"""
    J, X = C.J, C.X
    ca = J["hips"][1]
    osc = (0.040, 0.034, 0.040)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.04, 0.60, 0.01, 0.06), 0.012, 2, tenso=90).de("tela", osc))
    # costillar de hueso sobre el pecho
    th = np.arctan2(X[:, 0], X[:, 2])
    for k in range(6):
        y0 = J["chest"][1] + 0.105 - 0.052 * k
        c = y0 - 0.055 * (np.abs(th) / 1.6) ** 1.5 + 0.018 * np.cos(th * 2)
        f = np.minimum(0.0125 - 0.0035 * np.abs(th) / 2 - np.abs(X[:, 1] - c), (2.35 - np.abs(th)) * 0.08)
        f = np.minimum(f, (np.abs(X[:, 0]) - 0.016) * 0.9)
        P += poner("torso", C.cascara(np.where((C.brazo < 0) & (np.abs(X[:, 0]) < 0.25), f, -1), 0.012, 1, tapa=9).de("hueso", (0.74, 0.68, 0.54)))
    P += faldon(C, "h", 0.18, osc, "tela", "cenefa_mexica", tipo="robe", vuelo=0.12, sale=0.014, cadenas=11, pts=5, filas=18, ondas=11, onda=0.022, alto=ca + 0.04, corte=lambda u: 0.20 + 0.10 * np.abs(np.sin(u * TAU * 5.5)) + 0.04 * np.sin(u * 47))
    P += poner("cintura", falda(C, "d", ca + 0.03, 0.26, "cintura", 0.0, 0.62, vuelo=0.145, sale=0.03, extra=P[-1:], tejido="lana", cadenas=2, pts=5, tipo="robe", onda=0.0, filas=16, nu=8).de("tela", (0.62, 0.56, 0.44), dibujo="cenefa_mexica"))
    for k, (y, col, l) in enumerate(((-0.095, NEGRO, 0.19), (-0.055, (0.70, 0.66, 0.58), 0.13), (-0.012, NEGRO, 0.09))):
        P += plumas(C, J["shL"][1] + y, 58 - 8 * k, l, col, 0.014 + 0.010 * k, sobre=True)
    P += poner("pies", sandalia(C, "cuero", (0.10, 0.07, 0.06), (0.06, 0.04, 0.03)))
    P += poner("pies", greba(C, "hueso", (0.72, 0.66, 0.52)))
    P += con_ribete(C, "manos", C.cascara(C.c_brazo(1.12, 1.98), 0.006, 3, tenso=15).de("cuero", osc), 0.004, "hueso", HUESO)
    P += poner("manto", capa(C, "c", 0.10, ancho=0.42, vuelo=0.17, alto=0.01, extra=vestida(P), corte=lambda u: 0.14 + 0.09 * np.abs(np.sin(u * 17)) + 0.03 * np.sin(u * 55)).de("tela", osc))
    P += mascara(C, "mictlan")
    A = de_base(H, "brujo", lambda p: (cabeza(p) and p.mat != "pluma") or cinto(p) or (p.hueso == "hips" and p.mat == "hueso"), lambda p: {"mosaico": ("hueso", (0.78, 0.72, 0.58)), "oro": ("hueso", (0.66, 0.58, 0.42)), "turquesa": ("obsidiana", OBSIDIANA), "jade": ("obsidiana", OBSIDIANA), "cuero": ("cuero", NEGRO)}.get(p.mat))
    for n, l, w, col, dz, ab in ((23, 0.40, 0.036, NEGRO, -0.035, 1.62), (19, 0.25, 0.034, (0.74, 0.70, 0.62), -0.015, 1.52), (15, 0.13, 0.032, (0.30, 0.02, 0.02), 0.006, 1.36)):
        for i in range(n):
            a = (i / (n - 1) - 0.5) * 2 * ab
            o = vec(np.sin(a) * 0.105, 1.93 + 0.03 * np.cos(a), dz)
            for q in pluma(o, (np.sin(a), np.cos(a) * 0.95 + 0.10, -0.26), (0, 0.12, 1), l * (1.0 if i % 2 else 0.86), w, -0.14)[: 2 if l > 0.3 else 1]:
                A.append(q.de("pluma", col, "head"))
    for i in range(7):  # collar de calaveras
        a = (i - 3) * 0.36
        q = escultura("calavera")
        q = Pieza(q.V, q.F, q.uv).escalar(0.36 if i != 3 else 0.52).girar((0, 1, 0), a)
        A.append(q.mover(np.sin(a) * 0.165, 1.50 - 0.075 * np.cos(a) ** 2, np.cos(a) * 0.150).de("hueso", HUESO, "chest"))
    for s in (1, -1):  # huesos del antebrazo
        a, b = vec(s * 0.443, 1.382, -0.02), vec(s * 0.655, 1.17, 0)
        d = unit(b - a)
        n = unit(vec(s * 0.55, 0.62, -0.2))
        for k in (-1, 1):
            x = np.cross(d, n) * 0.016 * k
            pts = [a + d * t + n * 0.050 + x for t in (0.05, 0.10, 0.17, 0.22)]
            A.append(tubo(curva(pts, 9), [0.012, 0.009, 0.007, 0.0065, 0.0065, 0.0065, 0.007, 0.009, 0.012], 8).de("hueso", HUESO, "laL" if s > 0 else "laR"))
    return P, A


# ───────────────────────────────────────────── japonesa


def sode(rojo, atado):
    P = []
    for s in (1, -1):
        sh = "uaL" if s > 0 else "uaR"
        P += laminas((s * 0.170, 1.512, -0.008), (0, 0, 1), (s * 0.82, -0.62, 0), vec(s * 0.6, 0.8, 0), 5, 0.155, 0.052, sh, rojo, 0.026, atado=atado)
        P.append(tubo([(s * 0.165, 1.519, -0.082), (s * 0.170, 1.524, 0.0), (s * 0.165, 1.519, 0.068)], 0.0075, 8).de("oro", ORO_VIEJO, sh))
    return P


def picaro_2(C, H):
    """Oni: laca roja, cuernos y colmillos"""
    J = C.J
    ca = J["hips"][1]
    laca = (0.30, 0.022, 0.016)
    negro = (0.030, 0.026, 0.030)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.02, 1.30, 0.02, 0.09, 0.07), 0.011, 2, tenso=60, suelta=0.12).de("tela", negro))
    P += con_ribete(C, "torso", C.cascara(C.c_torso(ca + 0.02, 0.05, -0.030, 0.085, 0.10), 0.012, 2, tenso=260).de("laca", laca, dibujo=("lamelar", ca + 0.02, ca + 0.62, 9)), 0.0055, "oro", ORO_VIEJO)
    P += poner("cintura", C.cascara(C.c_pierna(ca + 0.05, 0.36), 0.018, 2, 0, 2, tenso=60, funcion=lambda V, f: 0.030 * sm(0.85, 0.45, V[:, 1]) * sm(0.02, 0.10, f), suelta=0.12).de("tela", negro))
    P += poner("pies", bota(C, 0.42, "tela", (0.035, 0.028, 0.030), 0.009))
    P += poner("pies", greba(C, "laca", laca, "bandas"))
    P += brazales(C, "laca", laca, 1.10, 2.0, "bandas", 0.009, ("oro", ORO_VIEJO))
    P += poner("manto", C.cascara(C.c_torso(J["neck"][1] - 0.055, -9, 0.045, 0.02) * (C.brazo < 0) - (C.brazo >= 0), 0.014, 2, tapa=9).de("pelo_lobo", (0.55, 0.52, 0.46)))
    P += poner("manto", mechones(C, P[-1], 260, 0.11, 0.030, "pelo_lobo", (0.60, 0.57, 0.50), None, 5, filas=4))
    A = de_base(H, "picaro", lambda p: p.hueso not in ("head", "uaL", "uaR", "laL", "laR") and p.mat not in ("soga", "papel"), lambda p: {"laca": ("laca", laca)}.get(p.mat))
    for p in A:
        if p.mat == "tela":
            p.col = (0.04, 0.03, 0.035)
    A += sode(laca, (0.05, 0.035, 0.035))
    A.append(barril((0, 0, 0), 1.004, 1.050, 0.176, 0.140, None, 44, 4, 0.012).de("tela", (0.05, 0.035, 0.04), "cuerpo"))
    P += mascara(C, "oni")
    return P, A


def picaro_3(C, H):
    """Tengu: plumas negras, blanco de monje y nariz larga"""
    J = C.J
    ca = J["hips"][1]
    blanco = (0.60, 0.57, 0.50)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.02, 1.25, 0.02, 0.10, 0.07), 0.012, 2, tenso=60, suelta=0.14).de("lino", blanco))
    P += con_ribete(C, "torso", C.cascara(C.c_torso(ca + 0.02, 0.02, -0.070, 0.09, 0.115), 0.010, 2, tenso=200).de("cuero", (0.10, 0.075, 0.12), dibujo=("olas", ca + 0.02, ca + 0.60, 6)), 0.0045, "oro", ORO_VIEJO)
    P += poner("cintura", C.cascara(C.c_pierna(ca + 0.05, 0.36), 0.018, 2, 0, 2, tenso=60, funcion=lambda V, f: 0.028 * sm(0.90, 0.45, V[:, 1]) * sm(0.02, 0.10, f), suelta=0.14).de("tela", (0.055, 0.045, 0.085)))
    for k, (y, l, col) in enumerate(((-0.115, 0.26, NEGRO), (-0.080, 0.21, (0.035, 0.035, 0.060)), (-0.045, 0.16, NEGRO), (-0.010, 0.11, (0.05, 0.05, 0.08)))):
        P += plumas(C, J["shL"][1] + y, 56 - 7 * k, l, col, 0.014 + 0.009 * k, sobre=True)
    P += poner("manto", capa(C, "c", 0.40, ancho=0.40, vuelo=0.16, extra=vestida(P), corte=lambda u: 0.44 + 0.09 * np.abs(np.sin(u * 21))).de("tela", (0.032, 0.030, 0.045)))
    P += poner("pies", bota(C, 0.42, "tela", blanco, 0.009))
    P += poner("pies", greba(C, "madera", (0.14, 0.08, 0.05), "bandas"))
    P += brazales(C, "tela", (0.055, 0.045, 0.085), 1.05, 2.02, None, 0.006, ("tela", (0.40, 0.03, 0.03)))
    A = de_base(H, "picaro", lambda p: p.mat in ("soga", "papel"))
    P += mascara(C, "tengu")
    A.append(torno([(0.001, 0.034), (0.020, 0.034), (0.026, 0.028), (0.028, 0.0), (0.030, -0.004)], 6).mover(0, 1.850, 0.075).de("laca", NEGRO, "head"))
    for s in (1, -1):
        A.append(tubo(curva([vec(s * 0.024, 1.848, 0.075), vec(s * 0.082, 1.820, 0.030), vec(s * 0.080, 1.79, -0.060), vec(0, 1.785, -0.098)], 12), 0.0032, 6).de("tela", (0.40, 0.03, 0.03), "head"))
        for i in range(4):  # borlas del monje de la montaña
            o = vec(s * 0.062, 1.46 - i * 0.055, 0.118 + 0.006 * i)
            A.append(esfera(o, (0.020, 0.018, 0.018), 12, 8).de("pelo_lobo", (0.62, 0.10, 0.05), "chest"))
    return P, A


# ───────────────────────────────────────────── griega


def mago_2(C, H):
    """Oráculo de Apolo: blanco, carmesí y corona de rayos"""
    J = C.J
    ca = J["hips"][1]
    lino, carm = (0.76, 0.72, 0.62), (0.30, 0.030, 0.035)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.02, 0.30, -0.01, 0.09, 0.085), 0.012, 2, tenso=110, suelta=0.12, tejido="seda").de("lino", lino))
    P += con_ribete(C, "torso", C.cascara(C.c_torso(ca + 0.06, 0.02, -0.075, 0.075, 0.11), 0.011, 2, tenso=240).de("oro", (0.76, 0.50, 0.17), dibujo=("escamas", ca + 0.06, ca + 0.50, 12)), 0.005, "oro", ORO)
    P += faldon(C, "h", 0.08, lino, "lino", "cenefa_griega", tejido="seda", tipo="robe", vuelo=0.13, sale=0.010, cadenas=11, pts=5, filas=22, ondas=18, onda=0.026, alto=ca + 0.045)
    P += poner("cintura", falda(C, "s", ca + 0.035, 0.52, "cintura", vuelo=0.12, sale=0.026, extra=P[-1:], tejido="lana", cadenas=9, pts=4, tipo="robe", onda=0.0, filas=12, ondas=11, corte=lambda u: 0.60 + 0.09 * np.abs(np.cos(u * TAU * 5)) ** 0.5).de("cuero", (0.34, 0.20, 0.09), dibujo="cenefa_griega"))
    P += poner("pies", sandalia(C, "oro", ORO, (0.34, 0.20, 0.10), alto=0.38))
    P += poner("pies", greba(C, "oro", ORO, "greca_griega"))
    P += hombreras(C, "oro", ORO, "greca_griega", 0.017, 0.36)
    P += brazales(C, "oro", ORO, 1.20, 1.98, "greca_griega", 0.007)
    P += poner("manto", capa(C, "c", 0.10, ancho=0.43, vuelo=0.21, extra=vestida(P)).de("lana", carm, dibujo="cenefa_griega"))
    A = de_base(H, "mago", lambda p: (cabeza(p) and p.mat == "oro") or cinto(p) or p.hueso in ("shL", "shR"), lambda p: ("brillo", (0.95, 0.55, 0.12)) if p.mat == "brillo" else None)
    for i in range(15):  # rayos del sol
        a = (i / 14 - 0.5) * 2.5
        o = vec(np.sin(a) * 0.100, 1.800, 0.004 + np.cos(a) * 0.112)
        d = unit(vec(np.sin(a) * 0.75, 1.0, np.cos(a) * 0.42))
        l = 0.150 if i % 2 == 0 else 0.095
        A.append(tubo([o, o + d * l * 0.35, o + d * l], [0.0062, 0.0055, 0.0006], 4).de("oro", ORO, "head"))
    A.append(disco(0.024, 0.009, 28).girar((1, 0, 0), np.pi / 2).mover(0, 1.812, 0.118).de("oro", ORO, "head", dibujo="rayos"))
    A.append(esfera((0, 1.812, 0.128), (0.011, 0.011, 0.007), 14, 9).de("brillo", (0.95, 0.55, 0.12), "head", em=1.0))
    A.append(disco(0.052, 0.013, 34).girar((1, 0, 0), np.pi / 2 - 0.16).mover(0, 1.40, 0.128).de("oro", ORO, "chest", dibujo="rayos"))
    A.append(esfera((0, 1.398, 0.139), (0.020, 0.020, 0.010), 18, 12).de("brillo", (0.95, 0.55, 0.12), "chest", em=0.8))
    return P, A


def mago_3(C, H):
    """Estigia: la corte de Hades"""
    J = C.J
    ca = J["hips"][1]
    negro, viol = (0.034, 0.030, 0.040), (0.13, 0.045, 0.21)
    P = poner("torso", C.cascara(C.c_torso(ca - 0.02, 1.05, 0.045, 0.02), 0.012, 2, tenso=90, suelta=0.10, tejido="seda").de("tela", negro))
    P += con_ribete(C, "torso", C.cascara(C.c_torso(ca + 0.03, 0.02, -0.045, 0.075, 0.105), 0.011, 2, tenso=240).de("hierro", HIERRO_OSCURO, dibujo=("escamas", ca + 0.03, ca + 0.52, 12)), 0.0045, "plata", PLATA)
    P += faldon(C, "h", 0.05, negro, "lino", "cenefa_griega", tejido="seda", tipo="robe", vuelo=0.13, sale=0.010, cadenas=11, pts=5, filas=22, ondas=16, onda=0.026, alto=ca + 0.045)
    P += poner("cintura", falda(C, "s", ca + 0.035, 0.30, "cintura", vuelo=0.13, sale=0.026, extra=P[-1:], tejido="seda", cadenas=9, pts=5, tipo="robe", onda=0.022, filas=16, ondas=11, corte=lambda u: 0.34 + 0.30 * np.exp(-((((u + 0.5) % 1 - 0.5) / 0.16) ** 2)) + 0.03 * np.sin(u * 45)).de("lino", viol, dibujo="cenefa_griega"))
    P += poner("pies", bota(C, 0.40, "cuero", negro, 0.010))
    P += poner("pies", greba(C, "hierro", HIERRO_OSCURO, "greca_griega"))
    P += hombreras(C, "hierro", HIERRO_OSCURO, "greca_griega", 0.020, 0.44, ("plata", PLATA))
    P += brazales(C, "hierro", HIERRO_OSCURO, 1.10, 2.0, "greca_griega", 0.008, ("plata", PLATA))
    P += poner("manto", capa(C, "c", 0.06, ancho=0.44, vuelo=0.24, extra=vestida(P), corte=lambda u: 0.10 + 0.06 * np.abs(np.sin(u * 17))).de("lana", (0.045, 0.026, 0.070), dibujo="cenefa_griega"))
    A = de_base(H, "mago", lambda p: cinto(p) or p.hueso in ("shL", "shR", "hips"), lambda p: {"oro": ("plata", PLATA), "brillo": ("brillo", (0.50, 0.18, 0.95))}.get(p.mat))
    A.append(barril((0, 0, 0.004), 1.778, 1.806, 0.1005, 0.1155, None, 44, 3, 0.008).de("hierro", HIERRO_OSCURO, "head", dibujo="greca_griega"))
    for i in range(13):  # corona de puntas
        a = i * TAU / 13
        o = vec(np.sin(a) * 0.104, 1.800, 0.004 + np.cos(a) * 0.119)
        l = 0.135 if i % 3 == 0 else 0.085
        d = unit(vec(np.sin(a) * 0.22, 1.0, np.cos(a) * 0.22))
        A.append(tubo([o - d * 0.02, o + d * l * 0.4, o + d * l], [0.0090, 0.0075, 0.0006], 5, 0.7).de("hierro", (0.24, 0.24, 0.28), "head"))
        if i % 3 == 0:
            A.append(esfera(o + vec(np.sin(a), 0, np.cos(a)) * 0.007 - vec(0, 0.006, 0), 0.0072, 12, 8).de("brillo", (0.50, 0.18, 0.95), "head", em=1.0))
    q = escultura("calavera")
    A.append(Pieza(q.V, q.F, q.uv).escalar(0.42).mover(0, 1.40, 0.130).de("plata", PLATA, "chest"))
    for s in (1, -1):
        A.append(esfera((s * 0.017, 1.401, 0.143), (0.006, 0.006, 0.004), 10, 7).de("brillo", (0.50, 0.18, 0.95), "chest", em=1.0))
        pts = curva([vec(s * 0.125, 1.505, 0.062), vec(s * 0.085, 1.44, 0.118), vec(s * 0.030, 1.415, 0.132)], 12)
        A.append(tubo(pts, 0.0042, 6).de("plata", PLATA, "chest"))
    return P, A


# mechones de pelo que tapa cada tocado: "aire" (nada), "gorro" (coronilla) o "yelmo" (todo lo alto)
TAPA = {
    "guerrero_2": None, "guerrero_3": "gorro", "cazador_2": "aire", "cazador_3": "aire", "sacerdote_2": None, "sacerdote_3": None,
    "brujo_2": "gorro", "brujo_3": None, "picaro_2": "aire", "picaro_3": "aire", "mago_2": "aire", "mago_3": "aire",
}
# color de las armas a juego
ARMAS = {
    "guerrero_2": {"hierro": ("oro", ORO), "cuero": ("cuero", (0.05, 0.08, 0.16))},
    "guerrero_3": {"oro": ("hierro", HIERRO_OSCURO), "madera_pintada": ("madera", (0.15, 0.09, 0.05))},
    "sacerdote_2": {"madera": ("laca", NEGRO)},
    "sacerdote_3": {"madera": ("madera", (0.26, 0.04, 0.025))},
    "brujo_3": {"madera": ("hueso", HUESO), "turquesa": ("hueso", HUESO)},
    "picaro_2": {"hueso": ("cuero", (0.22, 0.02, 0.016))},
    "picaro_3": {"hierro": ("bronce", BRONCE)},
    "mago_2": {"plata": ("oro", ORO)},
    "mago_3": {"oro": ("plata", PLATA), "madera": ("obsidiana", OBSIDIANA)},
}
TODOS = {n: f for n, f in globals().items() if n[-2:] in ("_2", "_3")}
_ = (JADE, LAPIS, TURQUESA, ACERO, bufanda, cordones, diadema, ovalo)
