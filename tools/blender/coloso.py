"""La primera Anomalía (el coloso de la Herida) en alta calidad: conserva su talla y le hornea grano, golpes y sombra de contacto.

    python3 tools/blender/coloso.py [--res 2048]
Lee tools/blender/origen/coloso.json.gz (piezas originales) y deja src/data/anomalia-data.js y public/anomalias/coloso_{c,n,o}.webp.
"""

import argparse
import base64
import gzip
import json
import os
import time

import bpy
import numpy as np
from scipy.spatial import cKDTree

import anomalias as an
import base
import materiales

ORIGEN = os.path.join(an.AQUI, "origen", "coloso.json.gz")
DATOS = os.path.join(an.RAIZ, "src", "data", "anomalia-data.js")


def original():
    if not os.path.exists(ORIGEN):
        with gzip.open(ORIGEN, "wt") as f:
            json.dump(an.leer(DATOS), f, separators=(",", ":"))
    with gzip.open(ORIGEN, "rt") as f:
        return json.load(f)["parts"]


def leer(p):
    lo, hi = np.array(p["lo"]), np.array(p["hi"])
    V = lo + an.dec(p["pos"], "<u2") / 65535 * (hi - lo)
    F = an.dec(p["idx"], "<u4" if p["wide"] else "<u2").astype(int)
    C, R = an.dec(p["col"], "u1"), an.dec(p["rme"], "u1")
    k = np.round(V * 2e4).astype(int)
    _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    F = inv.ravel()[F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    return V[i], F, C[i], R[i]


def desgaste(P):
    borde, alto = an.celdas(P + 0.03 * (np.stack([an.ruido(P, 9, 3, q) for q in (1, 2, 3)], 1) - 0.5), 9, 5)
    lasca = (alto - 0.5) * 0.007 * an.sm(0.0, 0.012, borde)
    pica = -0.009 * an.sm(0.62, 0.75, an.ruido(P, 24, 2, 3))
    est = (an.ruido(P * [0.5, 1, 0.5], 40, 3, 4) - 0.5) * 0.007
    return lasca + pica + est + (an.ruido(P, 80, 3, 8) - 0.5) * 0.004 - 0.006 * an.sm(0.008, 0.0, borde)


def main(res, salida, datos):
    t0 = time.time()
    materiales.PASADAS.clear()
    col = base.limpiar("Coloso")
    P = original()
    guarda, VV, FF, sit, lig, n = [], [], [], [], [], 0
    lado = int(np.ceil(len(P) ** 0.5))
    for i, p in enumerate(P):
        V0, F0, C0, R0 = leer(p)
        w = np.array([i * 1.7, i * 0.9, i * 2.3])
        a = np.linalg.norm(np.cross(V0[F0[:, 1]] - V0[F0[:, 0]], V0[F0[:, 2]] - V0[F0[:, 0]]), axis=1).sum() / 2
        # la silueta tallada no se toca: solo se le cincela el grano y los golpes
        nv = 3 if len(F0) < 3000 else 2
        V, F, N = an.modif(V0, F0, "SUBSURF", col, subdivision_type="SIMPLE", levels=nv, render_levels=nv)
        d = desgaste(V + w) * (0.45 if p["name"] in ("mask", "jaw") else 1.0)
        V = V + N * d[:, None]
        luz = np.zeros(len(V))
        C = np.full((len(V), 3), 0.16)
        Vb, Fb = V0, an.sin_astillas(V0, F0)
        off = np.array([(i % lado) * 2.6, 0, (i // lado) * 2.6])
        guarda.append((V + off, F, V + w, C, luz, "roca", V))
        VV.append(Vb + off)
        FF.append(Fb + n)
        lig.append((off, V0, C0, R0))
        sit.append((n, len(Fb)))
        n += len(Vb)
    print("   esculpido", f"{time.time() - t0:.0f}s", flush=True)
    mats = {}
    altas = [an.alta_de(guarda, col, mats)]
    V, F = np.concatenate(VV), np.concatenate(FF)
    print("   alta", len(altas[0].data.polygons), "ligera", len(F), flush=True)
    b = an.hornear("coloso", V, F, altas, mats, col, res, salida, (4, 5, 4), t0, np.radians(42))
    me = b.data
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    tl = np.zeros(nt * 3, "i")
    me.loop_triangles.foreach_get("loops", tl)
    tp = np.zeros(nt, "i")
    me.loop_triangles.foreach_get("polygon_index", tp)
    lv = np.zeros(len(me.loops), "i")
    me.loops.foreach_get("vertex_index", lv)
    ln = np.zeros(len(me.loops) * 3, "f")
    me.corner_normals.foreach_get("vector", ln)
    ln = base.a_juego(ln.reshape(-1, 3))
    uv = np.zeros(len(me.loops) * 2, "f")
    me.uv_layers.active.uv.foreach_get("vector", uv)
    uv = uv.reshape(-1, 2)
    e64 = lambda a: base64.b64encode(a.tobytes()).decode()
    out, f0 = [], 0
    for p, (off, V0, C0, R0), (_, nf) in zip(P, lig, sit):
        c = tl.reshape(-1, 3)[(tp >= f0) & (tp < f0 + nf)].ravel()
        f0 += nf
        g = an.malla(V[lv[c]] - off, ln[c], np.c_[uv[c][:, 0], 1 - uv[c][:, 1]], np.zeros(len(c), int))
        Vg = np.array(g["lo"]) + g["p"][:, :3] / 65535 * (np.array(g["hi"]) - np.array(g["lo"]))
        _, j = cKDTree(V0).query(Vg)
        out.append(dict(name=p["name"], n=g["n"], lo=g["lo"], hi=g["hi"], pos=e64(np.ascontiguousarray(g["p"][:, :3])), nor=e64(np.ascontiguousarray(g["nor"][:, :3])), uv=e64(g["uv"]), idx=e64(g["i"]), wide=int(g["w"]), col=e64(C0[j].astype("u1")), rme=e64(R0[j].astype("u1"))))
    with open(datos, "w") as f:
        f.write("// generado por tools/blender/coloso.py\nexport const ANOMALIA=" + json.dumps(dict(parts=out), separators=(",", ":")) + ";\n")
    print("OK coloso", sum(q["n"] for q in out), "vértices", f"{time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--res", type=int, default=2048)
    ap.add_argument("--salida", default="public/anomalias")
    ap.add_argument("--datos", default=DATOS)
    ar = ap.parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    main(ar.res, ar.salida, ar.datos)
