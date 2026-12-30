"""Convierte el guerrero esculpido aparte («Vestidor del guerrero», piezas .glb sin huesos) en un campeón del juego.

    python3 tools/blender/testerarosa.py --piezas CARPETA --cuerpo guerrero.bin [--sin-horno]
Las piezas ya están sobre el esqueleto de Hallgrim. Aquí se aligeran, se pegan a los huesos, se juntan en una textura
y reciben lo que les falta: pantalón, vendas, zapatos y cinturón. Cara y cuerpo salen de public/campeones/guerrero.bin.
"""

import argparse
import gzip
import io
import json
import os
import struct
import sys

import bpy
import cv2
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import armar

RAIZ = os.path.join(AQUI, "..", "..")
SLOTS = ["cabeza", "torso", "manos", "cintura", "pies", "manto"]
BONES = "hips spine chest neck head shR uaR laR haR shL uaL laL haL ulR llR ftR ulL llL ftL".split()
HB = [b for s in "RL" for b in ["fw" + s] + [f"{f}{k}{s}" for f in "imrpt" for k in (1, 2, 3)]]
# mismos nombres y orden que AUX en src/characters/rig.js
AUX = ["rib"] + [k + s for s in "RL" for k in ("de", "ut", "el", "gl", "tu", "kn", "to")] + ["esp"]
HUESOS = BONES + HB + AUX
IX = {b: i for i, b in enumerate(HUESOS)}
NB = len(HUESOS)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
rng = np.random.default_rng(7)
# colocación de cada pieza suelta (ejes de Blender), tal como la deja su visor
PUESTO = {
    "espada": [[0.80187, -0.55638, -0.21784, 0.235], [0.57999, 0.81241, 0.05996, -0.075], [0.14361, -0.17443, 0.97414, 1.075], [0, 0, 0, 1]],
    "bolsa": [[0.81388, 0.58104, 0, -0.19], [-0.58104, 0.81388, 0, -0.18277], [0, 0, 1, 0.945], [0, 0, 0, 1]],
    "cuchillo": [[0.36391, 0.29552, -0.88331, -0.135], [-0.11257, 0.95534, 0.27324, -0.2245], [0.92461, 0, 0.38092, 1.04], [0, 0, 0, 1]],
    "cuerno": [[0.93937, -0.3429, 0, 0.15], [0.3429, 0.93937, 0, -0.23021], [0, 0, 1, 0.925], [0, 0, 0, 1]],
    "brazal": [[0.57935, 0.40789, -0.70568, 0.52713], [-0.52163, 0.8508, 0.06352, -0.00825], [0.6263, 0.33131, 0.70568, 1.21162], [0, 0, 0, 1]],
}
EJE = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.0]])
# recuadro de cada pieza en la textura (celdas de una cuadrícula de 4 × 4): x, y, ancho, alto
CELDA = {
    "cota": (0, 0, 2, 2), "casco": (2, 0, 1, 1), "tunica_f": (3, 0, 1, 1), "brazal": (2, 1, 1, 1), "hacha": (3, 1, 1, 1),
    "escudo": (0, 2, 1.5, 1.5), "espada": (1.5, 2, 1, 1), "pantalon": (2.5, 2, 0.75, 1), "vendas": (3.25, 2, 0.75, 1),
    "bolsa": (1.5, 3, 0.5, 0.5), "cuchillo": (2, 3, 0.5, 0.5), "cuerno": (2.5, 3, 0.5, 0.5), "zapato": (3, 3, 0.5, 0.5),
    "gambeson": (3.5, 3, 0.5, 0.75), "cuero": (1.5, 3.5, 1, 0.25), "laton": (2.5, 3.5, 0.25, 0.25),
}
TRIS = dict(cota=15000, tunica_f=11000, casco=11000, brazal=5500, hacha=6500, escudo=9000, espada=6500, bolsa=3200, cuchillo=2600, cuerno=2200)


# ------------------------------------------------------------ lectura
def glb(ruta):
    b = open(ruta, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20 : 20 + n])
    B = b[28 + n :]
    tipo = {5126: "<f4", 5125: "<u4", 5123: "<u2", 5121: "u1"}

    def acc(i):
        a = j["accessors"][i]
        v = j["bufferViews"][a["bufferView"]]
        k = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)[a["type"]]
        o = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        assert not v.get("byteStride") or v["byteStride"] == k * np.dtype(tipo[a["componentType"]]).itemsize
        return np.frombuffer(B, tipo[a["componentType"]], a["count"] * k, o).reshape(-1, k)

    img = []
    for i in j.get("images", []):
        v = j["bufferViews"][i["bufferView"]]
        o = v.get("byteOffset", 0)
        img.append(cv2.imdecode(np.frombuffer(B, "u1", v["byteLength"], o), cv2.IMREAD_COLOR)[..., ::-1].astype("f") / 255)
    P = []
    for nodo in j["nodes"]:
        if "mesh" not in nodo:
            continue
        s, t, q = nodo.get("scale", [1] * 3), nodo.get("translation", [0] * 3), nodo.get("rotation", [0, 0, 0, 1])
        x, y, z, w = q
        R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
        for p in j["meshes"][nodo["mesh"]]["primitives"]:
            A = p["attributes"]
            m = j["materials"][p["material"]]
            pbr = m.get("pbrMetallicRoughness", {})
            tex = lambda q: img[j["textures"][q["index"]].get("extensions", {}).get("EXT_texture_webp", {}).get("source", j["textures"][q["index"]].get("source"))] if q else None
            P.append(dict(
                V=(acc(A["POSITION"]) * s) @ R.T + t, N=acc(A["NORMAL"]) @ R.T, T=acc(A["TEXCOORD_0"]).astype(float),
                F=acc(p["indices"]).astype(int).reshape(-1, 3),
                c=tex(pbr.get("baseColorTexture")), n=tex(m.get("normalTexture")), o=tex(pbr.get("metallicRoughnessTexture")), mat=m["name"],
            ))
    return P


def hebras(ruta):
    b = open(ruta, "rb").read()
    l = struct.unpack("<I", b[:4])[0]
    out = []
    for m in json.loads(b[4 : 4 + l]):
        q = np.frombuffer(b, "<u2", m["n"] * m["k"] * 3, 4 + l + m["o"]).reshape(m["n"], m["k"], 3)
        lo, hi = np.array(m["lo"]), np.array(m["hi"])
        out.append(lo + q / 65535 * (hi - lo))
    return out


def campeon(ruta):
    b = gzip.open(ruta).read()
    n = struct.unpack("<I", b[4:8])[0]
    h = json.loads(b[8 : 8 + n])
    B = b[8 + n :]
    M = {}
    for g, m in h["meshes"].items():
        a = lambda o, t, k: np.frombuffer(B, t, m["n"] * k, o).reshape(-1, k)
        lo, hi = np.array(m["lo"]), np.array(m["hi"])
        M[g] = dict(
            V=lo + a(m["p"], "<u2", 4)[:, :3] / 65535 * (hi - lo), N=a(m["nor"], "i1", 4)[:, :3] / 127, T=a(m["uv"], "<u2", 2) / 65535,
            si=a(m["si"], "u1", 4), sw=a(m["sw"], "u1", 4) / 255, ex=a(m["ex"], "u1", 4),
            F=np.frombuffer(B, "<u4" if m["w"] else "<u2", m["t"] * 3, m["i"]).reshape(-1, 3).astype(int),
            m=np.frombuffer(B, "u1", m["t"], m["m"]) if m["m"] >= 0 else np.zeros(m["t"], "u1"),
        )
    return h, M


# ------------------------------------------------------------ malla
def objeto(V, F, T=None, nombre="pieza"):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(V.tolist(), [], F.tolist())
    if T is not None:
        uv = me.uv_layers.new(name="uv")
        uv.data.foreach_set("uv", T[F.ravel()].astype("f").ravel())
    me.update()
    o = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def solda(V, *resto):
    _, i, inv = np.unique(np.round(V * 2e5).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    return V[i], inv.ravel()


def aligera(p, n):
    """menos triángulos conservando costuras de textura; las normales vuelven de la malla original"""
    V, inv = solda(p["V"])
    F = inv[p["F"]]
    ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])
    F0, F = p["F"][ok], F[ok]
    o = objeto(V, F)
    uv = o.data.uv_layers.new(name="uv")
    uv.data.foreach_set("uv", p["T"][F0.ravel()].astype("f").ravel())
    d = o.modifiers.new("d", "DECIMATE")
    d.ratio = min(1, n / len(F))
    d.use_collapse_triangulate = True
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    L, vi = np.zeros(nt * 3, "i"), np.zeros(len(me.loops), "i")
    me.loop_triangles.foreach_get("loops", L)
    me.loops.foreach_get("vertex_index", vi)
    X = np.zeros(len(me.vertices) * 3, "f")
    me.vertices.foreach_get("co", X)
    X = X.reshape(-1, 3).astype(float)
    U = np.zeros(len(me.loops) * 2, "f")
    me.uv_layers[0].data.foreach_get("uv", U)
    v = vi[L]
    T = U.reshape(-1, 2)[L].astype(float)
    ev.to_mesh_clear()
    bpy.data.objects.remove(o)
    P = X[v].reshape(-1, 3, 3)
    fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    fn = np.repeat(fn, 3, 0)
    dd, ii = cKDTree(p["V"]).query(X[v], k=8)
    c = p["N"][ii]
    pun = (c * fn[:, None]).sum(2) - dd / (dd[:, -1:] + 1e-6) * 0.25
    N = c[np.arange(len(v)), pun.argmax(1)]
    N = np.where((N * fn).sum(1, keepdims=True) < 0.2, fn, N)
    return dict(p, V=X[v], N=N, T=T, F=np.arange(len(v)).reshape(-1, 3))


def mover(p, M):
    M = np.asarray(M, float)
    R = M[:3, :3]
    q = dict(p, V=p["V"] @ R.T + M[:3, 3], N=p["N"] @ R.T)
    if np.linalg.det(R) < 0:
        q["F"] = p["F"][:, ::-1]
    return q


def normales(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    N = np.zeros_like(V)
    for k in range(3):
        np.add.at(N, F[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def tubo(P, cierra=True):
    """rejilla [fila][columna] → pieza con textura a lo ancho y a lo alto"""
    r, c = P.shape[:2]
    if cierra:
        P = np.concatenate([P, P[:, :1]], 1)
        c += 1
    V = P.reshape(-1, 3)
    i = np.arange((r - 1) * c).reshape(r - 1, c)[:, :-1].ravel()
    F = np.concatenate([np.stack([i, i + c, i + 1], 1), np.stack([i + 1, i + c, i + c + 1], 1)])
    U, W = np.meshgrid(np.linspace(0, 1, c), np.linspace(0, 1, r))
    N = normales(V, F)
    if cierra:
        G = N.reshape(r, c, 3)
        G[:, 0] = G[:, -1] = G[:, 0] + G[:, -1]
        N = G.reshape(-1, 3) / np.linalg.norm(G.reshape(-1, 3), axis=1, keepdims=True)
    return dict(V=V, N=N, T=np.stack([U.ravel(), W.ravel()], 1), F=F)


def pega(L):
    n, out = 0, {k: [] for k in ("V", "N", "T", "F")}
    for p in L:
        for k in ("V", "N", "T"):
            out[k].append(p[k])
        out["F"].append(p["F"] + n)
        n += len(p["V"])
    return {k: np.concatenate(v) for k, v in out.items()}


# ------------------------------------------------------------ pesos
def auxiliares(W, X, J, todo=True):
    """reparte parte del peso de los huesos grandes entre los auxiliares que redondean cada articulación"""
    W = np.pad(W, ((0, 0), (0, NB - W.shape[1]))) if W.shape[1] < NB else W.copy()

    def pasa(a, b, k):
        q = W[:, IX[a]] * np.clip(k, 0, 1)
        W[:, IX[a]] -= q
        W[:, IX[b]] += q

    def t(a, b):
        A, B = J[a], J[b]
        return ((X - A) @ (B - A)) / ((B - A) @ (B - A))

    y, z = X[:, 1], X[:, 2]
    # tramo medio de la columna: la espalda se curva en vez de quebrarse por la cintura
    m = 4 * W[:, IX["spine"]] * W[:, IX["chest"]]
    for h in ("spine", "chest"):
        pasa(h, "esp", m * 0.7)
    if not todo:
        return W
    pasa("chest", "rib", sm(1.28, 1.38, y) * sm(1.56, 1.47, y) * sm(0.02, 0.09, z) * sm(0.2, 0.13, np.abs(X[:, 0])) * 0.9)
    for s in "RL":
        a = t("ua" + s, "la" + s)
        # hombro: donde tronco y brazo se juntan
        m = 4 * W[:, IX["ua" + s]] * (W[:, IX["sh" + s]] + W[:, IX["chest"]])
        for h in ("chest", "sh" + s, "ua" + s):
            pasa(h, "de" + s, m * 0.6)
        pasa("ua" + s, "ut" + s, 1 - sm(0.05, 0.6, a))
        m = 4 * W[:, IX["la" + s]] * (W[:, IX["ua" + s]] + W[:, IX["ut" + s]])
        for h in ("ua" + s, "la" + s):
            pasa(h, "el" + s, m * 0.65)
        a = t("ul" + s, "ll" + s)
        m = 4 * W[:, IX["ul" + s]] * W[:, IX["hips"]]
        for h in ("hips", "ul" + s):
            pasa(h, "gl" + s, m * 0.6)
        pasa("ul" + s, "tu" + s, 1 - sm(0.05, 0.6, a))
        m = 4 * W[:, IX["ll" + s]] * (W[:, IX["ul" + s]] + W[:, IX["tu" + s]])
        for h in ("ul" + s, "ll" + s):
            pasa(h, "kn" + s, m * 0.65)
        pasa("ft" + s, "to" + s, sm(-0.02, 0.025, z - J["to" + s][2]))
    return W


def suaviza(W, V, F, n=10):
    X, inv = solda(V)
    G = inv[F]
    e = np.unique(np.sort(np.concatenate([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]]), 1), axis=0)
    S = np.zeros((len(X), W.shape[1]))
    c = np.bincount(inv, minlength=len(X))[:, None]
    np.add.at(S, inv, W)
    S /= c
    g = np.maximum(np.bincount(e.ravel(), minlength=len(X)), 1)[:, None]
    for _ in range(n):
        Q = np.zeros_like(S)
        np.add.at(Q, e[:, 0], S[e[:, 1]])
        np.add.at(Q, e[:, 1], S[e[:, 0]])
        S = 0.5 * S + 0.5 * Q / g
    return S[inv]


# ------------------------------------------------------------ texturas de lo que falta
def ruido(h, w, esc, semilla):
    r = np.random.default_rng(semilla)
    out = np.zeros((h, w), "f")
    for k in range(4):
        a = r.random((max(2, int(esc[0] * 2**k)), max(2, int(esc[1] * 2**k)))).astype("f")
        a[:, -1] = a[:, 0]
        out += cv2.resize(a, (w, h), interpolation=cv2.INTER_CUBIC) / 2**k
    return (out - out.mean()) / out.std()


def relieve(A, k):
    gx = (np.roll(A, -1, 1) - np.roll(A, 1, 1)) * k
    gy = (np.roll(A, -1, 0) - np.roll(A, 1, 0)) * k
    n = np.stack([-gx, gy, np.ones_like(A)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5


def lana(h=1024, w=768):
    y, x = np.mgrid[:h, :w].astype("f")
    sarga = np.sin((x + y) * np.pi / 4) * 0.5 + np.sin((x - y) * np.pi / 2) * 0.2
    n = ruido(h, w, (6, 6), 1)
    mug = sm(0.55, 1.0, y / h) * (0.6 + 0.4 * ruido(h, w, (9, 9), 2))
    c = np.array([0.215, 0.165, 0.115]) * (1 + 0.10 * n + 0.08 * sarga)[..., None]
    c = c * (1 - 0.35 * np.clip(mug, 0, 1)[..., None])
    pli = 6 * ruido(h, w, (9, 3), 3)
    return c, relieve(sarga * 0.6 + pli, 0.35), np.stack([np.ones((h, w)), np.full((h, w), 0.93), np.zeros((h, w))], -1)


def vendas(h=1024, w=768, vueltas=11):
    y, x = np.mgrid[:h, :w].astype("f")
    f = y / h * vueltas + x / w + 0.03 * ruido(h, w, (5, 4), 4)
    b = f - np.floor(f)
    q = np.floor(f)
    alto = sm(0, 0.10, b) * (1 - 0.35 * b)
    trama = np.sin(x * np.pi / 2.5) * 0.25 + np.sin((y + x * 0.3) * np.pi / 2) * 0.25
    tono = 1 + 0.12 * np.sin(q * 12.9898) + 0.10 * ruido(h, w, (8, 8), 5) + 0.10 * trama
    c = np.array([0.36, 0.285, 0.20]) * tono[..., None] * (0.45 + 0.55 * sm(0, 0.16, b))[..., None]
    c *= (1 - 0.45 * sm(0.6, 1.0, y / h))[..., None]
    return c, relieve(alto * 9 + trama, 0.5), np.stack([0.5 + 0.5 * sm(0, 0.2, b), np.full((h, w), 0.9), np.zeros((h, w))], -1)


def cuero(h, w, col, costura=True, semilla=6):
    y, x = np.mgrid[:h, :w].astype("f")
    g = ruido(h, w, (h / 14, w / 14), semilla)
    m = ruido(h, w, (4, max(4, w / h * 4)), semilla + 1)
    A = g * 0.5
    c = np.array(col) * (1 + 0.16 * m + 0.05 * g)[..., None]
    if costura:
        v = y / h
        for l in (0.12, 0.88):
            p = np.exp(-(((v - l) * h / 2.2) ** 2)) * (np.sin(x * np.pi / 7) > -0.2)
            A += 3 * p
            c = c * (1 - p[..., None]) + np.array([0.5, 0.38, 0.22]) * p[..., None]
        canto = np.minimum(v, 1 - v)
        c *= (0.62 + 0.38 * sm(0, 0.07, canto))[..., None]
        A += 5 * sm(0, 0.05, canto)
    return c, relieve(A, 0.4), np.stack([np.ones((h, w)), np.clip(0.62 + 0.06 * m, 0.4, 0.8), np.zeros((h, w))], -1)


def acolchado(h=768, w=512, tiras=26):
    y, x = np.mgrid[:h, :w].astype("f")
    b = (x / w * tiras) % 1
    alto = np.sin(b * np.pi) ** 0.5
    trama = np.sin(x * np.pi / 2) * 0.2 + np.sin(y * np.pi / 2) * 0.2
    n = ruido(h, w, (6, 6), 14)
    c = np.array([0.47, 0.40, 0.30]) * ((0.5 + 0.5 * alto) * (1 + 0.09 * n + 0.06 * trama))[..., None]
    return c, relieve(alto * 5 + trama, 0.6), np.stack([0.5 + 0.5 * alto, np.full((h, w), 0.92), np.zeros((h, w))], -1)


def laton(h=256, w=256):
    n = ruido(h, w, (7, 7), 11)
    c = np.array([0.62, 0.42, 0.17]) * (1 + 0.08 * n)[..., None]
    return c, relieve(n, 0.12), np.stack([np.ones((h, w)), np.clip(0.38 + 0.07 * n, 0.25, 0.6), np.ones((h, w))], -1)


# ------------------------------------------------------------ anillas
def anillas(p, ruta, res):
    """hornea las anillas sueltas sobre la lámina de la cota"""
    R = np.fromfile(ruta, "<f4").reshape(-1, 7).astype(float)
    nt, ns, ra, rb = 14, 5, 0.0064, 0.00135
    a, b = np.meshgrid(np.arange(nt) * 2 * np.pi / nt, np.arange(ns) * 2 * np.pi / ns, indexing="ij")
    T = np.stack([(ra + rb * np.cos(b)) * np.cos(a), (ra + rb * np.cos(b)) * np.sin(a), rb * np.sin(b)], -1).reshape(-1, 3)
    i = np.arange(nt * ns).reshape(nt, ns)
    q = [i, np.roll(i, -1, 0), np.roll(np.roll(i, -1, 0), -1, 1), np.roll(i, -1, 1)]
    Fq = np.stack([z.ravel() for z in q], 1)
    x, y, z, w = R[:, 3:].T
    M = np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], 1).reshape(-1, 3, 3)
    V = np.einsum("nij,mj->nmi", M, T) + R[:, None, :3]
    F = (Fq[None] + np.arange(len(R))[:, None, None] * nt * ns).reshape(-1, 4)
    me = bpy.data.meshes.new("anillas")
    me.vertices.add(V.size // 3)
    me.vertices.foreach_set("co", V.astype("f").ravel())
    me.loops.add(F.size)
    me.loops.foreach_set("vertex_index", F.astype("i").ravel())
    me.polygons.add(len(F))
    me.polygons.foreach_set("loop_start", np.arange(0, F.size, 4, "i"))
    me.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
    me.update(calc_edges=True)
    alto = bpy.data.objects.new("anillas", me)
    bpy.context.scene.collection.objects.link(alto)
    bajo = objeto(p["V"], p["F"], np.c_[p["T"][:, 0], 1 - p["T"][:, 1]], "lamina")
    bajo.data.polygons.foreach_set("use_smooth", np.ones(len(p["F"]), bool))
    bajo.data.normals_split_custom_set_from_vertices(p["N"].tolist())
    out = {}
    for tipo in ("EMIT", "NORMAL"):
        m = bpy.data.materials.new("m" + tipo)
        m.use_nodes = True
        t = m.node_tree
        im = bpy.data.images.new("h" + tipo, res, res, float_buffer=True, is_data=True)
        im.generated_color = (0, 0, 0, 0)
        nd = t.nodes.new("ShaderNodeTexImage")
        nd.image = im
        t.nodes.active = nd
        bajo.data.materials.clear()
        bajo.data.materials.append(m)
        e = bpy.data.materials.new("luz")
        e.use_nodes = True
        e.node_tree.nodes.clear()
        s, sal = e.node_tree.nodes.new("ShaderNodeEmission"), e.node_tree.nodes.new("ShaderNodeOutputMaterial")
        s.inputs[0].default_value = (1, 1, 1, 1)
        e.node_tree.links.new(s.outputs[0], sal.inputs[0])
        me.materials.clear()
        me.materials.append(e)
        bpy.ops.object.select_all(action="DESELECT")
        alto.select_set(True)
        bajo.select_set(True)
        bpy.context.view_layer.objects.active = bajo
        sc = bpy.context.scene
        sc.render.engine = "CYCLES"
        sc.cycles.samples = 6
        sc.render.bake.margin = 4
        bpy.ops.object.bake(type=tipo, use_selected_to_active=True, cage_extrusion=0.012, max_ray_distance=0.03)
        a = np.zeros(res * res * 4, "f")
        im.pixels.foreach_get(a)
        out[tipo] = a.reshape(res, res, 4)[::-1]
    bpy.data.objects.remove(alto)
    bpy.data.objects.remove(bajo)
    return out["EMIT"][..., 0], out["NORMAL"][..., :3]


# ------------------------------------------------------------ montaje
def hacer(dir_, salida, cuerpo, hornea=True, lado=3072):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    h, G = campeon(cuerpo)
    assert len(h["rest"]) == 51, "el cuerpo de partida va sin auxiliares: usa el guerrero.bin que deja armar.py"
    J = {k: np.array(v) for k, v in h["rest"].items()}
    for s in "RL":
        J.update({"de" + s: J["ua" + s], "ut" + s: J["ua" + s], "el" + s: J["la" + s], "gl" + s: J["ul" + s], "tu" + s: J["ul" + s], "kn" + s: J["ll" + s]})
        J["to" + s] = J["ft" + s] * [1, 0, 1] + [0.012 * (1 if s == "L" else -1), 0.02, 0.118]
    J["rib"] = J["chest"] + [0, 0.04, 0.05]
    J["esp"] = J["chest"]
    z = {n: glb(os.path.join(dir_, n + ".glb")) for n in ["cota", "tunica_f", "casco", "brazal", "hacha", "escudo", "espada", "bolsa", "cuchillo", "cuerno", "barba_cota"]}

    # ---- cuerpo de referencia: solo piel
    C = G["cuerpo"]
    piel = (C["ex"][:, 0] == 1)[C["F"]].all(1)
    X, inv = solda(C["V"])
    Fp = inv[C["F"][piel]]
    W0 = np.zeros((len(C["V"]), 51 + 4))
    for k in range(4):
        np.add.at(W0, (np.arange(len(W0)), C["si"][:, k]), C["sw"][:, k])
    Wx = np.zeros((len(X), 51))
    Wx[inv] = W0[:, :51]
    usado = np.unique(Fp)
    arbol = cKDTree(X[usado])
    bvh = lambda V, F: BVHTree.FromPolygons(V.tolist(), F.tolist())
    bp = bvh(X, Fp)

    def de_la_piel(V, k=6):
        d, i = arbol.query(V, k=k)
        w = 1 / (d + 0.004)
        return (Wx[usado[i]] * (w / w.sum(1, keepdims=True))[..., None]).sum(1)

    def hacia(b, origen, dirs, lejos=0.6):
        """primera superficie entrando desde fuera hacia un eje"""
        out = np.full(len(dirs), np.nan)
        for i, (o, d) in enumerate(zip(origen, dirs)):
            r = b.ray_cast(Vector(o + d * lejos), Vector(-d), lejos)
            if r[0] is not None:
                out[i] = lejos - r[3]
        return out

    P = []  # (hueco, pieza, celda, superficie, pesos, cl)
    uno = lambda b, n: np.eye(NB)[[IX[b]] * n]
    SRF = dict(cuero=2, metal=3, tela=4, hueso=5)

    def pon(hueco, p, celda, srf, W, cl=None, capa=0):
        P.append(dict(p, hueco=hueco, celda=celda, srf=srf, W=W, cl=np.zeros((len(p["V"]), 4)) if cl is None else cl, capa=capa))

    # ---- cota y túnica: arriba van con el cuerpo, abajo son tela simulada
    telas = []

    def talle(V):
        W = de_la_piel(V)
        q = sm(1.12, 0.98, V[:, 1])[:, None]
        return W * (1 - q) + np.eye(51)[IX["hips"]] * q

    def falda(b, arriba, abajo, filas, hueco, nivel, nombre):
        cols = 20
        a = np.arange(cols) * 2 * np.pi / cols
        d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
        ys = np.linspace(arriba, abajo, filas)
        R = np.stack([hacia(b, np.tile([0, y, 0.02], (cols, 1)), d) for y in ys])
        for j in range(filas):
            bien = ~np.isnan(R[j])
            R[j] = np.interp(np.arange(cols), np.arange(-cols, 2 * cols)[np.tile(bien, 3)], np.tile(R[j], 3)[np.tile(bien, 3)]) if bien.sum() > 4 else R[j - 1]
        for _ in range(2):
            R = 0.5 * R + 0.25 * (np.roll(R, 1, 1) + np.roll(R, -1, 1))
        pts = np.array([0, 0, 0.02]) + d[None] * R[..., None]
        pts[..., 1] = ys[:, None]
        W = np.zeros((cols * 2, NB))
        W[:, :51] = talle(pts[:2].reshape(-1, 3))
        telas.append(dict(n=nombre, kind="skirt", hueco=hueco, cierra=True, cols=cols, filas=filas, largo=arriba - abajo, padre="hips", nivel=nivel, pts=pts, W=W))
        gid = len(telas)

        def cl(V):
            u = (np.arctan2(V[:, 0], V[:, 2] - 0.02) / (2 * np.pi)) % 1
            v = np.clip((arriba - V[:, 1]) / (arriba - abajo), 0, 1)
            w = sm(arriba, ys[1], V[:, 1])
            return np.stack([u, v, np.where(w > 0, gid / 255, 0), w], 1)

        return cl

    co = aligera(z["cota"][0], TRIS["cota"])
    tu = aligera(z["tunica_f"][0], TRIS["tunica_f"])
    clC = falda(bvh(z["cota"][0]["V"], z["cota"][0]["F"]), 0.985, 0.72, 5, "torso", 1, "cota")
    clT = falda(bvh(z["tunica_f"][0]["V"], z["tunica_f"][0]["F"]), 0.90, 0.49, 6, "cintura", 0, "tunica")
    V = co["V"]
    W = suaviza(talle(V), V, co["F"], 12)
    # la manga cuelga lejos de la piel: sus pesos salen de a qué altura del brazo está, y la axila los reparte
    for s in "RL":
        A, B = J["ua" + s], J["la" + s]
        t = ((V - A) @ (B - A)) / ((B - A) @ (B - A))
        q = sm(0.88, 1.2, t)[:, None] * 0.7
        M = np.eye(51)[IX["ua" + s]] * (1 - q) + np.eye(51)[IX["la" + s]] * q
        lejos = np.linalg.norm(V - A - t[:, None] * (B - A), axis=1)
        k = (sm(0.42, 0.72, t) * sm(0.20, 0.145, lejos) * (V[:, 0] * np.sign(A[0]) > 0.24))[:, None]
        W = W * (1 - k) + M * k
    ax = np.max([np.exp(-((np.linalg.norm(V - (J["ua" + s] + [-0.02 * np.sign(J["ua" + s][0]), -0.19, 0]), axis=1) / 0.13) ** 4)) for s in "RL"], 0)[:, None]
    W = W * (1 - ax) + suaviza(W, V, co["F"], 45) * ax
    W = auxiliares(W, V, J)
    pon("torso", co, "cota", 3, W, clC(co["V"]), 40)
    W = np.zeros((len(tu["V"]), NB))
    W[:, IX["hips"]] = 1
    pon("cintura", tu, "tunica_f", 4, W, clT(tu["V"]))

    # ---- gambesón: asoma por el cuello y por los rotos de la cota
    ln = lambda s: ((X - J["ua" + s]) @ (J["la" + s] - J["ua" + s])) / ((J["la" + s] - J["ua" + s]) @ (J["la" + s] - J["ua" + s]))
    dentro = (X[:, 1] > 0.98) & (X[:, 1] < 1.565 + 0.03 * sm(0.04, 0.09, np.abs(X[:, 0]))) & (ln("L") < 0.72) & (ln("R") < 0.72)
    f = dentro[Fp].all(1)
    vu, vi = np.unique(Fp[f], return_inverse=True)
    F = vi.reshape(-1, 3)
    N = normales(X[vu], F)
    V = X[vu] + N * 0.0065
    for _ in range(3):
        V = suaviza(V, X[vu], F, 1)
    T = np.stack([(np.arctan2(V[:, 0], V[:, 2]) / (2 * np.pi)) * 0.98 + 0.5, np.clip((1.62 - V[:, 1]) / 0.66, 0.01, 0.99)], 1)
    giro = np.ptp(T[F][:, :, 0], axis=1) > 0.5  # cara que cruza la costura de la espalda
    T3 = T[F]
    T3[giro, :, 0] = 0.985
    gb = aligera(dict(V=V[F].reshape(-1, 3), N=N[F].reshape(-1, 3), T=T3.reshape(-1, 2), F=np.arange(len(F) * 3).reshape(-1, 3)), 4200)
    pon("torso", gb, "gambeson", 4, auxiliares(suaviza(de_la_piel(gb["V"]), gb["V"], gb["F"], 2), gb["V"], J))

    # ---- casco: el hierro va con la cabeza, la malla del cuello acompaña a los hombros
    ca = aligera(z["casco"][0], TRIS["casco"])
    W = np.pad(suaviza(de_la_piel(ca["V"]), ca["V"], ca["F"], 14), ((0, 0), (0, NB - 51)))
    q = sm(1.60, 1.72, ca["V"][:, 1])[:, None]
    W = W * (1 - q) + uno("head", len(W)) * q
    cab = np.zeros(NB)
    cab[[IX["neck"], IX["chest"], IX["head"]]] = 0.5, 0.35, 0.15
    k = sm(1.66, 1.56, ca["V"][:, 1])[:, None] * 0.35
    ca["V"] = ca["V"] + ca["N"] * (0.006 * sm(1.62, 1.55, ca["V"][:, 1]))[:, None]
    pon("cabeza", ca, "casco", 3, W * (1 - k) + cab * k, None, 70)

    # ---- brazales
    br = aligera(mover(z["brazal"][0], EJE @ np.array(PUESTO["brazal"]) @ np.linalg.inv(EJE)), TRIS["brazal"])
    for s, g in (("L", 1), ("R", -1)):
        p = mover(br, np.diag([g, 1, 1, 1]))
        A, B = J["la" + s], J["ha" + s]
        t = ((p["V"] - A) @ (B - A)) / ((B - A) @ (B - A))
        W = np.zeros((len(t), NB))
        W[:, IX["fw" + s]] = 0.35 + 0.4 * sm(0.2, 0.95, t)
        W[:, IX["la" + s]] = 1 - W[:, IX["fw" + s]]
        pon("manos", p, "brazal", 2, W)

    # ---- pantalón y vendas: tubos tallados sobre la pierna
    for s in "LR":
        A, K, T_ = J["ul" + s], J["ll" + s], J["ft" + s]

        def pierna(y0, y1, filas, cols, holgura, onda=0.0):
            a = np.arange(cols) * 2 * np.pi / cols
            d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
            R, O = [], []
            for y in np.linspace(y0, y1, filas):
                M, N_ = (A, K) if y > K[1] else (K, T_)
                o = M + (N_ - M) * (M[1] - y) / (M[1] - N_[1])
                r = hacia(bp, np.tile(o, (cols, 1)), d, 0.16)
                # entre las piernas el rayo tropieza con la otra: se queda con lo normal de esa altura
                m = np.nanmedian(r)
                R.append(np.clip(np.where(np.isnan(r), m, r), m * 0.72, m * (1.3 if y > 0.7 else 2.2)))
                O.append(o)
            R = np.array(R)
            for _ in range(3):
                R = 0.5 * R + 0.25 * (np.roll(R, 1, 1) + np.roll(R, -1, 1))
            yy, aa = np.meshgrid(np.linspace(y0, y1, filas), a, indexing="ij")
            R = R + holgura(yy) + onda * (np.sin(yy * 74 + 2.2 * np.sin(aa + 1)) * np.exp(-(((yy - 0.47) / 0.07) ** 2)) + 0.6 * np.sin(aa * 5 + yy * 9) * sm(0.45, 0.6, yy))
            return np.array(O)[:, None] + d[None] * R[..., None]

        pa = tubo(pierna(0.99, 0.36, 40, 30, lambda y: 0.012 + 0.012 * np.exp(-(((y - 0.45) / 0.06) ** 2)), 0.0045))
        W = auxiliares(suaviza(de_la_piel(pa["V"]), pa["V"], pa["F"], 6), pa["V"], J)
        otro = "R" if s == "L" else "L"
        for b in HUESOS:
            if b.endswith(otro) and b != otro:
                W[:, IX["hips"]] += W[:, IX[b]]
                W[:, IX[b]] = 0
        pon("pies", pa, "pantalon", 4, W)
        G_ = pierna(0.435, 0.085, 40, 30, lambda y: 0.0125 + 0.003 * np.abs(np.sin(y * 98)))
        ve = tubo(np.concatenate([G_[:1] + (G_[:1].mean(1, keepdims=True) - G_[:1]) * 0.14, G_]))
        pon("pies", ve, "vendas", 4, auxiliares(suaviza(de_la_piel(ve["V"]), ve["V"], ve["F"], 4), ve["V"], J))
        # zapato de cuero: el pie, inflado y sin dedos
        sg = 1 if s == "L" else -1
        f = (X[Fp][:, :, 1].max(1) < 0.15) & ((X[Fp][:, :, 0] * sg).min(1) > 0)
        o = objeto(X, Fp[f])
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        for tipo, pr in (("SOLIDIFY", dict(thickness=0.016, offset=1)), ("REMESH", dict(mode="VOXEL", voxel_size=0.007)), ("SMOOTH", dict(factor=0.6, iterations=9)), ("DISPLACE", dict(strength=0.006, mid_level=0)), ("DECIMATE", dict(ratio=0.2))):
            m = o.modifiers.new(tipo, tipo)
            for k_, v_ in pr.items():
                setattr(m, k_, v_)
        ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me = ev.to_mesh()
        me.calc_loop_triangles()
        V = np.array([v.co for v in me.vertices])
        F = np.array([t.vertices for t in me.loop_triangles])
        ev.to_mesh_clear()
        bpy.data.objects.remove(o)
        V[:, 1] = np.maximum(V[:, 1], 0.001)
        # solo la cáscara de fuera
        fuera = bvh(V, F)
        cen = V[F].mean(1)
        n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
        ok = np.array([fuera.ray_cast(Vector(c + q * 1e-3), Vector(q), 0.2)[0] is None or c[1] > 0.12 for c, q in zip(cen, n)])
        F, n = F[ok], n[ok]
        N = normales(V, F)
        eje = np.argmax(np.abs(n), 1)
        v = F.ravel()
        e3 = np.repeat(eje, 3)
        Q = V[v] - [sg * 0.2, 0, 0.05]
        U = np.where((e3 == 0)[:, None], Q[:, [2, 1]], np.where((e3 == 1)[:, None], Q[:, [0, 2]], Q[:, [0, 1]])) * 2.6 + 0.5
        za = dict(V=V[v], N=N[v], T=np.clip(U, 0.02, 0.98), F=np.arange(len(v)).reshape(-1, 3))
        pon("pies", za, "zapato", 2, auxiliares(suaviza(de_la_piel(za["V"]), za["V"], za["F"], 3), za["V"], J))

    # ---- cinturón doble sobre la cota
    bc = bvh(z["cota"][0]["V"], z["cota"][0]["F"])
    cols = 72
    a = np.arange(cols) * 2 * np.pi / cols
    d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)

    def contorno(yc):
        r = np.nanmax(np.stack([hacia(bc, np.c_[0 * a, 0 * a + yc + k, 0 * a + 0.02], d) for k in (-0.02, 0, 0.02)]), 0)
        r = np.where(np.isnan(r), np.nanmedian(r), r)
        for _ in range(4):
            r = 0.5 * r + 0.25 * (np.roll(r, 1) + np.roll(r, -1))
        return r

    def correa(yc, alto, fuera):
        r = contorno(yc) + fuera
        s = np.array([(-0.5, 0), (-0.5, 0.0045), (-0.42, 0.0055), (0.42, 0.0055), (0.5, 0.0045), (0.5, 0)])
        G_ = np.stack([np.stack([d[:, 0] * (r + e), 0 * r + yc - k * alto, 0.02 + d[:, 2] * (r + e)], 1) for k, e in s])
        p = tubo(G_)
        p["T"] = np.stack([p["T"][:, 0], np.repeat([0, 0.02, 0.1, 0.9, 0.98, 1], cols + 1)], 1)
        return p

    frente = lambda yc, fuera, ang: np.array([np.sin(ang), 0, np.cos(ang)]) * np.interp(ang % (2 * np.pi), a, contorno(yc) + fuera) + [0, yc, 0.02]

    def hebilla(c, ang, an, al, g=0.0045):
        """marco ovalado con su aguja"""
        t = np.arange(20) * 2 * np.pi / 20
        L = np.stack([an * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** 0.6, al * np.sign(np.sin(t)) * np.abs(np.sin(t)) ** 0.6], 1)
        tg = np.roll(L, -1, 0) - np.roll(L, 1, 0)
        nn = np.stack([tg[:, 1], -tg[:, 0]], 1) / np.linalg.norm(tg, axis=1, keepdims=True)
        b = np.arange(8) * 2 * np.pi / 8
        G_ = np.stack([np.concatenate([L + nn * g * np.cos(q), np.full((20, 1), g * np.sin(q))], 1) for q in b] + [np.concatenate([L + nn * g, np.zeros((20, 1))], 1)])
        ag = np.stack([np.stack([np.linspace(-an, an * 1.1, 6), g * 0.7 * np.cos(q) * np.ones(6), np.full(6, g * 0.7 * np.sin(q) + g)], 1) for q in np.r_[b, 0]])
        q = pega([tubo(G_), tubo(ag, False)])
        ux, uz = np.array([np.cos(ang), 0, -np.sin(ang)]), np.array([np.sin(ang), 0, np.cos(ang)])
        R = np.stack([ux, [0, 1, 0], uz], 1)
        q["V"], q["N"] = q["V"] @ R.T + c, q["N"] @ R.T
        q["N"] = np.where(((q["V"] - c) * 1).sum(1, keepdims=True) > 9, q["N"], q["N"])
        return q

    CU = pega([correa(1.035, 0.05, 0.004), correa(0.985, 0.034, 0.011)])
    # la punta que sobra cae por delante
    c0 = frente(1.0, 0.02, 0.12)
    tira = np.stack([np.stack([c0[0] + np.linspace(0, 0.03, 14) + k, c0[1] - np.linspace(0, 0.24, 14), c0[2] + 0.004 * np.sin(np.linspace(0, 3, 14)) + e - np.linspace(0, 0.004, 14)], 1) for k, e in ((-0.015, 0), (-0.013, 0.003), (0.013, 0.003), (0.015, 0))])
    ti = tubo(tira, False)
    ti["T"] = ti["T"][:, ::1] * [0.35, 1]
    LA = pega([hebilla(frente(1.035, 0.012, 0.0), 0.0, 0.03, 0.034), hebilla(frente(0.985, 0.019, 0.12), 0.12, 0.022, 0.025)])
    for p, celda, srf, ca_ in ((CU, "cuero", 2, 85), (LA, "laton", 3, 100)):
        W = np.zeros((len(p["V"]), NB))
        W[:, :51] = talle(p["V"])
        pon("cintura", p, celda, srf, W, None, ca_)
    cadenas = [dict(h["chains"][0])]
    nb = NB + len(cadenas[0]["pts"]) - 1

    def cuelga(nombre, hueco, pts, kind="cuelga", padre="hips"):
        nonlocal nb
        cadenas.append(dict(n=nombre, p=padre, kind=kind, pts=[list(map(float, q)) for q in pts], hueco=hueco))
        nb += len(pts) - 1
        return nb - len(pts) + 1

    colg = []
    W = ("cinta", "cintura", ti, "cuero", 2, [c0, c0 + [0.012, -0.08, 0.003], c0 + [0.022, -0.16, 0.002], c0 + [0.03, -0.24, 0]])
    colg.append(W)

    # ---- lo que cuelga del cinturón, cada cosa con su propio hueso
    for n, srf in (("espada", 2), ("bolsa", 2), ("cuchillo", 2), ("cuerno", 5)):
        p = aligera(mover(z[n][0], EJE @ np.array(PUESTO[n]) @ np.linalg.inv(EJE)), TRIS[n])
        V = p["V"]
        alto = V[:, 1].max()
        if n == "espada":  # gira donde la agarra el cinturón
            eje = np.array(PUESTO[n]) @ [0, 0, -1, 0]
            eje = (EJE @ eje)[:3]
            o = (EJE @ np.array(PUESTO[n]) @ [0, 0, -0.06, 1])[:3]
            pts = [o, o + eje * 0.35, o + eje * 0.70]
        else:
            o = V[V[:, 1] > alto - 0.03].mean(0)
            b = V[V[:, 1] < V[:, 1].min() + 0.03].mean(0)
            pts = [o, b]
        colg.append((n, "manto", p, n, srf, pts))
    pesos = []
    for n, hueco, p, celda, srf, pts in colg:
        i = cuelga(n, hueco, pts, "correa" if n == "cinta" else "cuelga")
        W = np.zeros((len(p["V"]), 160))
        if n == "cinta":
            t = np.clip((pts[0][1] - p["V"][:, 1]) / 0.08, 0, 2.999)
            W[np.arange(len(t)), i + t.astype(int)] = 1
        else:  # rígido: todo el objeto con el primer hueso
            W[:, i] = 1
        pon(hueco, p, celda, srf, W, None, 105 if n == "cinta" else 95)

    # ---- barba: hebras de verdad, en cintas, y la trenza con su remate
    trenza = z["barba_cota"]
    y0, y1 = 1.645, 1.46
    Bp = [[0, y, zz] for y, zz in ((1.64, 0.168), (1.585, 0.178), (1.535, 0.185), (1.475, 0.187))]
    ib = cuelga("barba", "pelo", Bp, "barba", "head")
    MX = (0.60, 0.004, 0.385, 0.098)  # recuadro del pelo en la textura de la piel
    H = hebras(os.path.join(dir_, "barba_cota.bin"))
    cen = np.array([0, 1.70, 0.05])
    cuerpo = []
    for g, n, an, pasos in ((0, 5200, 0.0024, 4), (1, 700, 0.0017, 3), (2, 260, 0.0012, 3)):
        S = H[g][rng.permutation(len(H[g]))[:n]]
        i = np.linspace(0, S.shape[1] - 1, pasos).round().astype(int)
        S = S[:, i]
        t = np.gradient(S, axis=1)
        r = S - cen
        r /= np.linalg.norm(r, axis=2, keepdims=True)
        lado_ = np.cross(t, r)
        lado_ /= np.maximum(np.linalg.norm(lado_, axis=2, keepdims=True), 1e-9)
        k = np.linspace(0, 1, pasos)
        anc = an * np.where(k < 0.65, 1, 1 - (k - 0.65) / 0.4)[None, :, None] * rng.uniform(0.7, 1.3, (len(S), 1, 1))
        Q = np.stack([S - lado_ * anc, S + lado_ * anc], 2)
        nn = np.cross(lado_, t)
        nn /= np.maximum(np.linalg.norm(nn, axis=2, keepdims=True), 1e-9)
        nn = nn * np.sign((nn * r).sum(2, keepdims=True))
        N = nn * 0.55 + r * 0.55
        N /= np.linalg.norm(N, axis=2, keepdims=True)
        N = np.repeat(N[:, :, None], 2, 2) + np.stack([-lado_, lado_], 2) * 0.35
        N /= np.linalg.norm(N, axis=3, keepdims=True)
        u = rng.uniform(0.06, 0.9, (len(S), 1, 1)) + np.array([0, 0.03])[None, None]
        T = np.stack(np.broadcast_arrays(MX[0] + MX[2] * u, MX[1] + MX[3] * (0.08 + 0.84 * k)[None, :, None]), -1)
        f = np.array([[[2 * j, 2 * j + 1, 2 * j + 2], [2 * j + 1, 2 * j + 3, 2 * j + 2]] for j in range(pasos - 1)]).reshape(-1, 3)
        F = (f[None] + np.arange(len(S))[:, None, None] * pasos * 2).reshape(-1, 3)
        q = dict(V=Q.reshape(-1, 3), N=N.reshape(-1, 3), T=T.reshape(-1, 2), F=F)
        fn = np.cross(q["V"][F[:, 1]] - q["V"][F[:, 0]], q["V"][F[:, 2]] - q["V"][F[:, 0]])
        mal = (fn * q["N"][F].mean(1)).sum(1) < 0
        q["F"][mal] = q["F"][mal][:, ::-1]
        cuerpo.append(q)
    for p in trenza:
        q = dict(V=p["V"].astype(float), N=p["N"].astype(float), F=p["F"])
        u = p["T"] % 1 if "Rasta" in p["mat"] else p["T"] * 0 + 0.5
        q["T"] = np.stack([MX[0] + MX[2] * (0.1 + 0.8 * u[:, 0]), MX[1] + MX[3] * (0.1 + 0.8 * u[:, 1])], 1)
        cuerpo.append(q)
    ba = pega(cuerpo)
    y, x = ba["V"][:, 1], np.abs(ba["V"][:, 0])
    W = np.zeros((len(y), 160))
    suelta = sm(1.645, 1.585, y) * sm(0.075, 0.035, x)
    t = np.clip((1.62 - y) / 0.052, 0, 2)
    j = np.minimum(t.astype(int), 1)
    for k in (0, 1):
        W[np.arange(len(y)), ib + j + k] += suelta * (np.abs(1 - k - (t - j)))
    W[:, IX["head"]] = 1 - suelta

    # ---- piel: pierde la barba vieja y sabe qué prenda la tapa
    pelo = C["ex"][:, 0] == 6
    vieja = (pelo & (C["V"][:, 2] > 0.045) & (C["V"][:, 1] < 1.735))[C["F"]].any(1)
    Fc = C["F"][~vieja]
    Wc = np.zeros((len(C["V"]), 160))
    Wc[:, :NB] = auxiliares(W0[:, :51], C["V"], J)
    Wc[:, NB : NB + 4] = W0[:, 51:55]
    ma = np.where(pelo[Fc].all(1), 1, 0)  # el pelo se esconde bajo el casco
    dirs = np.array([[0, 1, 0]] + [[np.sin(a_) * c_, s_, np.cos(a_) * c_] for s_, c_ in ((0.0, 1), (0.55, 0.835), (-0.55, 0.835)) for a_ in np.arange(8) * np.pi / 4])
    Vn = np.zeros_like(X)
    Vn[inv] = C["N"]
    for i, hueco in enumerate(SLOTS):
        q = [p for p in P if p["hueco"] == hueco and p["celda"] in ("cota", "gambeson", "casco", "brazal", "pantalon", "vendas", "zapato")]
        if not q:
            continue
        b = bvh(*(lambda r: (r["V"], r["F"]))(pega(q)))
        tap = np.zeros(len(X), bool)
        for v in usado:
            nn = Vn[v]
            D_ = dirs[dirs @ nn > 0.25]
            tap[v] = all(b.ray_cast(Vector(X[v] + nn * 5e-4), Vector(e), 0.35)[0] is not None for e in [nn, *D_])
        if hueco == "torso":  # bajo el gambesón no hace falta mirar
            tap |= dentro & (X[:, 1] < 1.535) & (ln("L") < 0.66) & (ln("R") < 0.66)
        # lo que la tela enseña al moverse, o lo que asoma al girar la cabeza, no se esconde
        yy = X[:, 1]
        tap &= {"torso": yy > 1.0, "cabeza": (yy > 1.70), "pies": yy < 0.93}.get(hueco, np.ones(len(X), bool))
        ma = ma | np.where(tap[inv][Fc].all(1) & ~pelo[Fc].any(1), 1 << i, 0)
    n0 = len(C["V"])
    cu = dict(V=np.r_[C["V"], ba["V"]], N=np.r_[C["N"], ba["N"]], T=np.r_[C["T"], ba["T"]], W=np.r_[Wc, W],
              ex=np.r_[C["ex"], np.tile([6, 0, 0, 0], (len(ba["V"]), 1))].astype(int), F=np.r_[Fc, ba["F"] + n0], m=np.r_[ma, 0 * ba["F"][:, 0]].astype("u1"))
    v = cu["F"].ravel()
    mallas = {"cuerpo": armar.soldar(cu["V"][v], cu["N"][v], cu["T"][v], cu["W"][v], cu["ex"][v], None, cu["m"])}

    # ---- armas: hacha por +Z con el puño en el origen; escudo con la cara pintada hacia +Z
    ha = aligera(z["hacha"][0], TRIS["hacha"])
    V = ha["V"]
    arriba = np.sign(V[V[:, 0] < -0.12][:, 1].mean())
    # local de Blender: x filo, y mango → hoja del juego: z mango, x filo
    M = np.array([[-1, 0, 0, 0], [0, 0, arriba, 0], [0, arriba, 0, 0.27], [0, 0, 0, 1.0]])
    if np.linalg.det(M) < 0:
        M[1] *= -1
    ha = mover(ha, M)
    es = aligera(z["escudo"][0], TRIS["escudo"])
    r = np.hypot(es["V"][:, 0], es["V"][:, 1]) < 0.05
    frente_ = 1 if es["V"][r][:, 2].max() > -es["V"][r][:, 2].min() else -1
    if frente_ < 0:
        es = mover(es, np.diag([-1, 1, -1, 1.0]))
    es["V"] = es["V"] + [0, 0, 0.03]
    print("hacha", arriba, ha["V"].min(0).round(3), ha["V"].max(0).round(3), "escudo", frente_, es["V"].min(0).round(3), es["V"].max(0).round(3))
    pon("armaR", ha, "hacha", 3, np.eye(1, 160).repeat(len(ha["V"]), 0))
    pon("escudo", es, "escudo", 2, np.eye(1, 160).repeat(len(es["V"]), 0))

    def en_celda(p):
        x_, y_, w_, h_ = CELDA[p["celda"]]
        T = p["T"] % 1.0000001
        mg = 0.004
        return np.stack([(x_ + w_ * (mg + T[:, 0] * (1 - 2 * mg))) / 4, (y_ + h_ * (mg + T[:, 1] * (1 - 2 * mg))) / 4], 1)

    for g in SLOTS + ["armaR", "escudo"]:
        q = [p for p in P if p["hueco"] == g]
        if not q:
            continue
        ac = {k: [] for k in ("V", "N", "T", "W", "ex", "cl")}
        for p in q:
            v = p["F"].ravel()
            ac["V"].append(p["V"][v])
            ac["N"].append(p["N"][v] / np.maximum(np.linalg.norm(p["N"][v], axis=1, keepdims=True), 1e-9))
            ac["T"].append(en_celda(p)[v])
            ac["W"].append(np.pad(p["W"], ((0, 0), (0, 160 - p["W"].shape[1])))[v])
            tela = 230 * p["cl"][v, 3] if p["celda"] in ("cota", "tunica_f") else np.zeros(len(v))
            ac["ex"].append(np.c_[np.tile([p["srf"], 0, p["capa"]], (len(v), 1)), tela].round().astype(int))
            ac["cl"].append(p["cl"][v])
        ac = {k: np.concatenate(v) for k, v in ac.items()}
        mallas[g] = armar.soldar(ac["V"], ac["N"], ac["T"], ac["W"], ac["ex"], None, np.zeros(len(ac["V"]) // 3, "u1"), ac["cl"])
    # grueso de muslo y pantorrilla vestidos: contra eso choca la tela
    patas = []
    for a_, b_, celda in (("ulL", "llL", "pantalon"), ("llL", "ftL", "vendas")):
        q = np.concatenate([p["V"] for p in P if p["celda"] == celda and p["V"][:, 0].mean() > 0])
        t = ((q - J[a_]) @ (J[b_] - J[a_])) / ((J[b_] - J[a_]) @ (J[b_] - J[a_]))
        d = np.linalg.norm(q - J[a_] - t[:, None] * (J[b_] - J[a_]), axis=1)
        patas += [round(float(np.percentile(d[np.abs(t - c) < 0.12], 97)) + 0.012, 4) for c in ((0.2, 0.85) if celda == "pantalon" else (0.25, 0.85))]
    patas[1] = patas[2] = max(patas[1:3])
    print("patas", patas)
    blob, meshes = armar.empacar(mallas)
    tel = []
    for t in telas:
        si, sw = armar.cuatro(t["W"])
        tel.append({**{k: v for k, v in t.items() if k not in ("W", "pts")}, "pts": np.round(t["pts"], 4).reshape(-1).tolist(), "si": si.ravel().tolist(), "sw": sw.ravel().tolist()})
    cab = dict(telas=tel, v=1, id="testerarosa", piel="guerrero", rest={k: np.round(v, 5).tolist() for k, v in J.items()}, ojos=h["ojos"], chains=cadenas, patas=patas, espalda=h["espalda"], meshes=meshes)
    a_, b_ = armar.escribir(cab, blob, os.path.join(salida, "testerarosa.bin"))
    print("huesos", NB, "+", nb - NB, {g: m["t"] for g, m in meshes.items()}, sum(m["t"] for m in meshes.values()), f"{b_ / 1e6:.2f} MB")
    if not hornea:
        return

    # ---- texturas
    L = 4096
    im = {k: np.zeros((L, L, 3), "f") for k in "cno"}
    im["n"][:] = (0.5, 0.5, 1)
    im["o"][:] = (1, 0.8, 0)
    im["c"][:] = 0.12

    def pega_tex(celda, c, n, o):
        x_, y_, w_, h_ = (int(round(q * L / 4)) for q in CELDA[celda])
        mg = int(round(0.004 * w_)), int(round(0.004 * h_))
        for k, t in (("c", c), ("n", n), ("o", o)):
            t = cv2.resize(t.astype("f"), (w_ - 2 * mg[0], h_ - 2 * mg[1]), interpolation=cv2.INTER_AREA if t.shape[0] >= h_ else cv2.INTER_CUBIC)
            im[k][y_ : y_ + h_, x_ : x_ + w_] = cv2.copyMakeBorder(t, mg[1], mg[1], mg[0], mg[0], cv2.BORDER_REPLICATE)

    for n in ("tunica_f", "brazal", "hacha", "escudo", "espada", "bolsa", "cuchillo", "cuerno"):
        p = z[n][0]
        o = cv2.resize(p["o"], p["c"].shape[1::-1])
        o = np.stack([np.ones(o.shape[:2]), o[..., 1], o[..., 2]], -1)
        pega_tex(n, p["c"], p["n"], o)
    for n, res in (("cota", 2048), ("casco", 2048)):
        p = z[n][0]
        k, nn = anillas(p, os.path.join(dir_, n + "_anillas.bin"), res)
        k = np.clip(k, 0, 1)[..., None]
        r = lambda t: cv2.resize(t, (res, res), interpolation=cv2.INTER_CUBIC)
        oc = r(p["o"])
        v = 0.92 + 0.16 * cv2.resize(rng.random((300, 300)).astype("f"), (res, res))[..., None]
        ox = np.clip(0.16 * ruido(res, res, (6, 6), 21) - 0.04, 0, 0.22)[..., None]
        hierro = np.array([0.50, 0.51, 0.54]) * v * (1 - ox) + np.array([0.28, 0.17, 0.10]) * ox
        ori = r(p["c"])
        # alrededor de las anillas la lámina es sombra; el galón, el cuero y el hierro del casco quedan como estaban
        cerca = cv2.GaussianBlur(cv2.dilate(k[..., 0], np.ones((13, 13))), (0, 0), 3)[..., None]
        fondo = ori * (1 - 0.68 * cerca)
        rs, mt = oc[..., 1:2], oc[..., 2:3]
        pega_tex(n, np.clip(fondo * (1 - k) + hierro * k, 0, 1), np.where(k > 0.35, np.clip(nn, 0, 1), r(p["n"])),
                 np.concatenate([1 - 0.55 * cerca * (1 - k), rs * (1 - k) + (0.42 + 0.35 * ox) * k, mt * (1 - k) + k], -1))
    pega_tex("pantalon", *map(np.asarray, lana()))
    pega_tex("gambeson", *map(np.asarray, acolchado()))
    pega_tex("vendas", *map(np.asarray, vendas()))
    pega_tex("zapato", *cuero(512, 512, (0.20, 0.125, 0.075), False, 31))
    pega_tex("cuero", *cuero(256, 1024, (0.25, 0.145, 0.08)))
    pega_tex("laton", *laton())
    for q, l, c in (("c", lado, 86), ("n", lado, 88), ("o", lado // 2, 84)):
        t = (np.clip(im[q], 0, 1)[..., ::-1] * 255 + 0.5).astype("u1")
        cv2.imwrite(os.path.join(salida, f"testerarosa_ropa_{q}.webp"), cv2.resize(t, (l, l), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, c])
    cv2.imwrite("/tmp/an/atlas.png", cv2.resize((np.concatenate([im["c"], im["n"], im["o"]], 1)[..., ::-1].clip(0, 1) * 255).astype("u1"), (2100, 700), interpolation=cv2.INTER_AREA))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--piezas", required=True)
    ap.add_argument("--salida", default="public/campeones")
    ap.add_argument("--cuerpo", required=True, help="guerrero.bin recién salido de armar.py, antes de huesos_aux.py")
    ap.add_argument("--sin-horno", action="store_true")
    a = ap.parse_args()
    hacer(a.piezas, a.salida, a.cuerpo, not a.sin_horno)
