"""Cosas que se rompen: barril, caja, vasija, ánfora, tinaja y cesta. Cada una ya viene hecha de los pedazos en los que
se deshace: duelas y aros, tablas, cascos de barro cortados con planos. Entera es la suma exacta de sus trozos.

    python3 tools/blender/rompibles.py   → public/decorado/rompibles.bin
"""

import bpy  # antes que bmesh: es quien lo trae
import bmesh
import decorado as D
import numpy as np
from decorado import HIERRO, TAU, caja, de, torno
from mathutils import Vector
from piezas import Pieza

rng = np.random.default_rng(21)
R = lambda a, b: a + (b - a) * rng.random()
VETA = lambda c: tuple(np.array(c) * R(0.78, 1.18))


def arco(perfil, a0, a1, n=3):
    """trozo de torno macizo entre dos ángulos, con tapas"""
    pr = np.array(perfil, float)
    k = len(pr)
    A = np.linspace(a0, a1, n + 1)
    V = np.concatenate([np.c_[np.sin(a) * pr[:, 0], pr[:, 1], np.cos(a) * pr[:, 0]] for a in A])
    F = [(i * k + j, (i + 1) * k + j, (i + 1) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n) for j in range(k)]
    F += [tuple(range(k)), tuple(range(n * k + k - 1, n * k - 1, -1))]
    return Pieza(V, F)


def barril():
    T = []
    n = 10
    fuera = [(0.285, 0.0), (0.345, 0.18), (0.375, 0.40), (0.38, 0.52), (0.372, 0.64), (0.345, 0.84), (0.285, 1.0)]
    dentro = [(r - 0.035, y) for r, y in fuera[::-1]]
    for i in range(n):
        a = i * TAU / n
        T.append([de(arco(fuera + dentro, a + 0.012, a + TAU / n - 0.012, 2), "wood", VETA((1.55, 1.2, 0.85)), ang=30)])
    for y in (0.17, 0.83):
        r = 0.348
        T.append([de(torno([(r - 0.012, y - 0.045), (r + 0.016, y - 0.045), (r + 0.016, y + 0.045), (r - 0.012, y + 0.045), (r - 0.012, y - 0.045)], 20), "iron", HIERRO)])
    for y in (0.06, 0.92):
        for s in (0, 1):
            T.append([de(arco([(1e-3, y), (0.262, y), (0.262, y + 0.03), (1e-3, y + 0.03)], s * np.pi + 0.01, (s + 1) * np.pi - 0.01, 6), "wood", VETA((1.35, 1.05, 0.75)))])
    return T


def cajon():
    T = []
    w, g = 0.74, 0.035
    for y in range(3):  # costados
        h = w / 3
        for e in (-1, 1):
            T.append([de(caja(w - 0.01, h - 0.008, g, 0, y * h + 0.004, e * (w / 2 - g / 2), 0.008), "wood", VETA((1.65, 1.28, 0.9)))])
            q = caja(w - 2 * g - 0.01, h - 0.008, g, 0, y * h + 0.004, 0, 0.008).girar((0, 1, 0), np.pi / 2)
            T.append([de(q.mover(e * (w / 2 - g / 2), 0, 0), "wood", VETA((1.55, 1.2, 0.85)))])
    for i in range(3):  # tapa
        T.append([de(caja(w / 3 - 0.01, 0.035, w + 0.03, (i - 1) * w / 3, w, 0, 0.008), "wood", VETA((1.8, 1.4, 0.98)))])
    for e in (-1, 1):  # listones con sus clavos
        P = [de(caja(0.085, w + 0.02, 0.03, e * (w / 2 - 0.05), 0, s * (w / 2 + 0.014), 0.006), "wood", VETA((2.0, 1.5, 1.05))) for s in (1,)]
        P += [de(D.bola((e * (w / 2 - 0.05), y, w / 2 + 0.032), 0.014), "iron", HIERRO) for y in (0.08, w / 2, w - 0.06)]
        T.append(P)
        T.append([de(caja(0.085, w + 0.02, 0.03, e * (w / 2 - 0.05), 0, -(w / 2 + 0.014), 0.006), "wood", VETA((2.0, 1.5, 1.05)))])
    return T


def cascos(perfil, grueso, n, color, seg=18, asas=()):
    """pared de barro con grosor, cortada en cascos por los planos que separan sus semillas"""
    pr = np.array(perfil, float)
    d = np.gradient(pr, axis=0)
    nn = np.c_[d[:, 1], -d[:, 0]]
    nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-6)
    ad = pr - nn * grueso
    ad[:, 0] = np.maximum(ad[:, 0], 0.004)
    p = torno([*map(tuple, pr), *map(tuple, ad[::-1]), tuple(pr[0])], seg)
    alto = pr[:, 1].max()
    s = []
    while len(s) < n:
        y = R(0.02, alto)
        r = np.interp(y, pr[:, 1], pr[:, 0]) if np.all(np.diff(pr[:, 1]) >= 0) else pr[:, 0].max() * 0.8
        a = R(0, TAU)
        c = np.array([np.sin(a) * r, y, np.cos(a) * r])
        if all(np.linalg.norm(c - q) > alto * 0.9 / np.sqrt(n) for q in s) or rng.random() < 0.02:
            s.append(c)
    T = []
    for i, c in enumerate(s):
        bm = bmesh.new()
        vs = [bm.verts.new(v) for v in p.V]
        for f in p.F:
            f = tuple(dict.fromkeys(f))
            if len(f) > 2:
                try:
                    bm.faces.new([vs[k] for k in f])
                except ValueError:
                    pass
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for j, q in enumerate(s):
            if j == i or not bm.verts:
                continue
            m, w = (c + q) / 2, q - c
            w = w / np.linalg.norm(w)
            m = m - w * 0.0004
            cor = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector(m), plane_no=Vector(w), clear_outer=True)
            ed = [e for e in cor["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
            if ed:
                bmesh.ops.holes_fill(bm, edges=ed, sides=0)
        if len(bm.faces) < 4:
            bm.free()
            continue
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.verts.index_update()
        V = np.array([v.co for v in bm.verts])
        F = [tuple(v.index for v in f.verts) for f in bm.faces]
        bm.free()
        T.append([de(Pieza(V, F), "wall", color, ang=35)])
    for g in asas:
        T.append([de(g, "wall", color)])
    return T


def banda(c, c2, y0, y1):
    return lambda V: np.where(((V[:, 1] > y0) & (V[:, 1] < y1))[:, None], np.array(c2), np.array(c)) * (0.9 + 0.14 * D.ruido(V * 9))[:, None]


def vasija():
    return cascos([(0.004, 0.0), (0.13, 0.0), (0.21, 0.12), (0.25, 0.28), (0.23, 0.42), (0.14, 0.53), (0.12, 0.58), (0.16, 0.63)], 0.018, 11, banda((1.25, 0.82, 0.55), (0.6, 0.4, 0.3), 0.30, 0.36))


def anfora():
    asa = lambda g: D.tb([(g * 0.07, 0.95, 0), (g * 0.17, 0.92, 0), (g * 0.19, 0.76, 0)], [0.018, 0.02, 0.018], 6)
    return cascos([(0.004, 0.0), (0.07, 0.0), (0.13, 0.16), (0.21, 0.42), (0.23, 0.58), (0.18, 0.74), (0.085, 0.84), (0.075, 0.96), (0.11, 1.0)], 0.018, 13, banda((1.75, 1.05, 0.62), (0.22, 0.75, 0.85), 0.55, 0.62), asas=(asa(-1), asa(1)))


def tinaja():
    return cascos([(0.004, 0.0), (0.17, 0.0), (0.30, 0.18), (0.345, 0.40), (0.31, 0.60), (0.20, 0.72), (0.19, 0.76), (0.235, 0.80)], 0.022, 13, banda((1.6, 1.12, 0.72), (1.1, 0.42, 0.28), 0.42, 0.50), 20)


def cesta():
    T = []
    for y in range(5):
        r = 0.24 + 0.05 * np.sin((y + 0.6) / 5 * np.pi)
        for s in range(2):
            a = s * np.pi + y * 0.7
            pr = [(r - 0.012, y * 0.095), (r + 0.016, y * 0.095 + 0.012), (r + 0.016, y * 0.095 + 0.082), (r - 0.012, y * 0.095 + 0.094)]
            T.append([de(arco(pr, a + 0.02, a + np.pi - 0.02, 8), "wood", VETA((2.3, 1.75, 0.95)))])
    T.append([de(torno([(1e-3, 0.0), (0.24, 0.0), (0.24, 0.02), (1e-3, 0.02)], 14), "wood", (1.6, 1.2, 0.7))])
    T.append([de(torno([(0.255, 0.465), (0.285, 0.465), (0.285, 0.51), (0.255, 0.51), (0.255, 0.465)], 16), "wood", (2.5, 1.9, 1.05))])
    return T


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    nombres = []
    for f in (barril, cajon, vasija, anfora, tinaja, cesta):
        for i, t in enumerate(f()):
            D.__dict__[f"{f.__name__}@{i}"] = lambda t=t: t
            nombres.append(f"{f.__name__}@{i}")
    D.guarda("rompibles", nombres)
