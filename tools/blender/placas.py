"""Escarcelas, bolsas y colgantes que van sobre una falda: los cose a la tela simulada para que nunca asome uno a través de la otra.

    python3 tools/blender/placas.py [--ver] [public/campeones/guerrero.bin …]
Cada vértice recuerda su sitio sobre la rejilla de la falda (atributo `cl`) y queda por fuera de sus pliegues. Se puede repetir.
"""

import glob
import gzip
import json
import os
import struct
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

AQUI = os.path.dirname(os.path.abspath(__file__))
HOLGURA = 0.006


class Rejilla:
    """la misma superficie que evalúa src/characters/fabric.js"""

    def __init__(s, t):
        n, m = t["cols"], t["filas"]
        P = np.array(t["pts"], float).reshape(m, n, 3)
        c = t["cierra"]
        P = np.concatenate([P[:, -1:], P, P[:, :2]], 1) if c else np.concatenate([2 * P[:, :1] - P[:, 1:2], P, 2 * P[:, -1:] - P[:, -2:-1]], 1)
        s.P = np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]], 0)
        s.seg = (n if c else n - 1, m - 1)
        u, v = np.meshgrid(np.linspace(0, 1, 480, endpoint=not c), np.linspace(0, 1, 160))
        s.uv = np.c_[u.ravel(), v.ravel()]
        s.S, s.N = s.eval(s.uv)
        # hacia fuera del cuerpo
        c = s.S.mean(0)
        s.N *= np.sign(((s.S - c) * s.N * [1, 0, 1]).sum())
        s.arbol = cKDTree(s.S)

    def eval(s, uv):
        a = uv * s.seg
        i = np.minimum(np.floor(a), np.array(s.seg) - 1).astype(int)
        f = a - i
        q = 1 - f
        B = np.stack([q**3, 3 * f**3 - 6 * f**2 + 4, 3 * q**3 - 6 * q**2 + 4, f**3], 1) / 6
        D = np.stack([-q * q, 3 * f * f - 4 * f, -3 * q * q + 4 * q, f * f], 1) / 2
        S, U, V = (np.zeros((len(uv), 3)) for _ in range(3))
        for y in range(4):
            for x in range(4):
                p = s.P[i[:, 1] + y, i[:, 0] + x]
                S += p * (B[:, x, 0] * B[:, y, 1])[:, None]
                U += p * (D[:, x, 0] * B[:, y, 1])[:, None]
                V += p * (B[:, x, 0] * D[:, y, 1])[:, None]
        N = np.cross(U, V)
        return S, N / np.linalg.norm(N, axis=1)[:, None]

    def cerca(s, X):
        _, k = s.arbol.query(X)
        return s.uv[k], ((X - s.S[k]) * s.N[k]).sum(1), s.N[k]


def leer(ruta):
    b = gzip.open(ruta).read()
    n = struct.unpack("<I", b[4:8])[0]
    return json.loads(b[8 : 8 + n]), bytearray(b[8 + n :])


def trozos(X, F):
    u, ix = np.unique(np.round(X, 4), axis=0, return_inverse=True)
    ix = ix.ravel()
    e = np.r_[ix[F[:, :2]], ix[F[:, 1:]]]
    _, l = connected_components(coo_matrix((np.ones(len(e)), e.T), shape=(len(u),) * 2), False)
    return l[ix]


def montar(ruta, ver=False):
    cab, blob = leer(ruta)
    telas = cab.get("telas") or []
    faldas = [(i, t) for i, t in enumerate(telas) if t["hueco"] == "cintura"]
    if not faldas or "cintura" not in cab["meshes"]:
        return 0
    m = cab["meshes"]["cintura"]
    n = m["n"]
    q = np.frombuffer(bytes(blob[m["p"] : m["p"] + n * 8]), "<u2").reshape(-1, 4).copy()
    lo, hi = np.array(m["lo"]), np.array(m["hi"])
    X = lo + q[:, :3] / 65535 * (hi - lo)
    ex = np.frombuffer(bytes(blob[m["ex"] : m["ex"] + n * 4]), "u1").reshape(-1, 4).copy()
    cl = np.frombuffer(bytes(blob[m["cl"] : m["cl"] + n * 8]), "<u2").reshape(-1, 4).copy()
    F = np.frombuffer(bytes(blob[m["i"] : m["i"] + m["t"] * 3 * (4 if m["w"] else 2)]), "<u4" if m["w"] else "<u2").reshape(-1, 3)
    l = trozos(X, F)
    # la falda de más afuera manda
    g, t = max(faldas, key=lambda f: f[1]["nivel"])
    R = Rejilla(t)
    tela = cl[:, 2] == round((g + 1) / 255 * 65535)
    uvT, dT, _ = R.cerca(X[tela])
    arbolT = cKDTree(uvT * [4, 1])
    hechos = 0
    P = X.copy()
    for k in np.unique(l):
        s = np.flatnonzero(l == k)
        if len(s) < 24 or cl[s, 2].any() or ex[s, 2].any() or np.isin(ex[s, 0], (1, 4, 6)).mean() > 0.5:
            continue
        uv, d, N = R.cerca(X[s])
        largo = uv[:, 1] * t["largo"]
        # lo que va por dentro o se separa mucho del cuerpo no se apoya en la falda
        if largo.max() < 0.07 or np.median(d) < -0.004 or d.min() < -0.03 or d.max() > 0.1:
            continue
        # cuánto sobresalen los pliegues debajo de la pieza
        _, j = arbolT.query(uv * [4, 1], k=12)
        fuera = dT[j].max(1)
        cw = ex[tela][j[:, 0], 3]
        falta = np.maximum(0, fuera + HOLGURA - d)
        sube = np.percentile(falta, 92)
        if ver:
            print("  ", os.path.basename(ruta), k, len(s), "superficie", np.unique(ex[s, 0]), "cae %.2f..%.2f m" % (largo.min(), largo.max()), "por fuera %.3f..%.3f" % (d.min(), d.max()), "pliegues %.3f" % fuera.max(), "sube %.3f" % sube)
            continue
        w = np.clip((largo - 0.012) / 0.05, 0, 1)
        w = w * w * (3 - 2 * w)
        # hebillas y placas de arriba siguen firmes en el cinturón: solo pasan por delante de la tela
        if largo.max() < 0.095:
            w[:] = 0
        P[s] += N * (sube * w)[:, None]
        ex[s, 2] = np.minimum(118, int(ex[tela, 2].max()) + 45)
        hechos += 1
        if not w.any():
            continue
        cl[s, 0] = np.round(np.clip(uv[:, 0], 0, 1) * 65535)
        cl[s, 1] = np.round(np.clip(uv[:, 1], 0, 1) * 65535)
        cl[s, 2] = round((g + 1) / 255 * 65535)
        cl[s, 3] = np.round(w * 65535)
        ex[s, 3] = np.round(cw * w)
    if ver or not hechos:
        return hechos
    lo2, hi2 = np.minimum(lo, P.min(0)), np.maximum(hi, P.max(0))
    q[:, :3] = np.round((P - lo2) / (hi2 - lo2) * 65535)
    m["lo"], m["hi"] = lo2.tolist(), hi2.tolist()
    for c, a in (("p", q), ("ex", ex), ("cl", cl)):
        blob[m[c] : m[c] + a.nbytes] = a.tobytes()
    guardar(cab, blob, ruta)
    return hechos


def guardar(cab, blob, ruta):
    c = json.dumps(cab, separators=(",", ":")).encode()
    c += b" " * (-(len(c) + 8) % 4)
    with open(ruta, "wb") as f:
        f.write(gzip.compress(b"HGM1" + struct.pack("<I", len(c)) + c + bytes(blob), 9, mtime=0))


def limpiar(ruta, ver=False):
    """quita retales de prenda que quedaron sueltos sobre la piel, lejos del resto de la prenda"""
    cab, blob = leer(ruta)
    hechos = 0
    for g in ("torso", "cintura", "manos", "pies"):
        m = cab["meshes"].get(g)
        if not m:
            continue
        n = m["n"]
        q = np.frombuffer(bytes(blob[m["p"] : m["p"] + n * 8]), "<u2").reshape(-1, 4)[:, :3]
        X = np.array(m["lo"]) + q / 65535 * (np.array(m["hi"]) - np.array(m["lo"]))
        ex = np.frombuffer(bytes(blob[m["ex"] : m["ex"] + n * 4]), "u1").reshape(-1, 4)
        F = np.frombuffer(bytes(blob[m["i"] : m["i"] + m["t"] * 3 * (4 if m["w"] else 2)]), "<u4" if m["w"] else "<u2").reshape(-1, 3).copy()
        l = trozos(X, F.astype(int))[F[:, 0]]
        for a, k in zip(*np.unique(l, return_counts=True)):
            s = np.unique(F[l == a])
            if k > 24 or len(s) < 3 or ex[s[0], 0] not in (2, 3, 4) or np.ptp(X[s], 0).max() < 0.02:
                continue
            otros = np.setdiff1d(np.unique(F[l != a]), s)
            c = X[s].mean(0)
            # en la garganta cualquier retal se ve; en lo demás, solo si no toca nada
            garganta = g == "torso" and 1.54 < c[1] < 1.7 and abs(c[0]) < 0.08 and 0.02 < c[2] < 0.1
            if garganta or cKDTree(X[otros]).query(X[s])[0].min() > 0.02:
                print("  retal", os.path.basename(ruta), g, k, X[s].mean(0).round(3))
                F[l == a] = F[l == a][:, :1]
                hechos += 1
        blob[m["i"] : m["i"] + F.nbytes] = F.tobytes()
    if hechos and not ver:
        guardar(cab, blob, ruta)


if __name__ == "__main__":
    A = [a for a in sys.argv[1:] if a != "--ver"]
    for f in A or [f for f in sorted(glob.glob(os.path.join(AQUI, "../../public/campeones/*.bin"))) if "arco" not in f and "testerarosa" not in f]:
        limpiar(f, "--ver" in sys.argv)
        print(os.path.basename(f), montar(f, "--ver" in sys.argv), flush=True)
