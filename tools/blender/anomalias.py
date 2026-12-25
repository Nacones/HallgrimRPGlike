"""Anomalías en alta calidad: cada roca se vuelve a esculpir con millones de caras y su detalle se hornea sobre una malla ligera.

    python3 tools/blender/anomalias.py vharos [morghat silvara oskael bael] [--res 2048]
Lee gallery/data/<id>.js y deja public/anomalias/<id>.bin y <id>_{c,n,o,e}.webp (color, normales, oclusión-rugosidad-metal y luz).
"""

import argparse
import base64
import gzip
import json
import os
import struct
import sys
import time

import bpy
import cv2
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import base
import materiales
from atuendo import ruido, sm

RAIZ = os.path.join(AQUI, "..", "..")
LUZ = ("luz", "venda")
MAT = {"roca": "roca", "mascara": "roca", "hierro": "hierro", "madera": "madera", "hueso": "hueso", "tela": "lana", "pluma": "pluma"}
META = {"roca": 30000, "mascara": 5000, "hierro": 9000, "madera": 3500, "hueso": 4500, "tela": 1800, "pluma": 2200}


def leer(ruta):
    s = open(os.path.join(RAIZ, ruta)).read()
    return json.JSONDecoder().raw_decode(s[s.index("{") :])[0]


def dec(s, t, k=3):
    return np.frombuffer(base64.b64decode(s), t).reshape(-1, k)


def pieza(p):
    lo, hi = np.array(p["lo"]), np.array(p["hi"])
    V = lo + dec(p["pos"], "<u2") / 65535 * (hi - lo)
    F = dec(p["idx"], "<u2").astype(int)
    C = (dec(p["col"], "u1") / 255.0) ** 2 if p.get("col") else np.full((len(V), 3), 0.3)
    # suelda: los datos vienen partidos por normales
    k = np.round(V * 2e4).astype(int)
    _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    F = inv.ravel()[F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    return V[i], F, C[i]


def lee_malla(o):
    me = o.data if o.type == "MESH" else o.to_mesh()
    me.calc_loop_triangles()
    V = np.zeros(len(me.vertices) * 3, "f")
    me.vertices.foreach_get("co", V)
    F = np.zeros(len(me.loop_triangles) * 3, "i")
    me.loop_triangles.foreach_get("vertices", F)
    N = np.zeros(len(me.vertices) * 3, "f")
    me.vertices.foreach_get("normal", N)
    return base.a_juego(V.reshape(-1, 3)), F.reshape(-1, 3), base.a_juego(N.reshape(-1, 3))


def modif(V, F, tipo, col, **k):
    o = base.malla("t", V, F, col)
    m = o.modifiers.new("m", tipo)
    for a, b in k.items():
        setattr(m, a, b)
    d = bpy.context.evaluated_depsgraph_get()
    q = o.evaluated_get(d)
    me = bpy.data.meshes.new_from_object(q)
    bpy.data.objects.remove(o, do_unlink=True)
    o = bpy.data.objects.new("t2", me)
    col.objects.link(o)
    out = lee_malla(o)
    bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.meshes.remove(me)
    return out


def celdas(P, esc, semilla):
    """distancia al borde entre lajas: planos que se cortan como piedra partida"""
    from scipy.spatial import cKDTree

    rng = np.random.default_rng(semilla)
    q = P * esc
    lo, hi = np.floor(q.min(0)).astype(int) - 1, np.ceil(q.max(0)).astype(int) + 2
    g = np.stack(np.meshgrid(*[np.arange(a, b) for a, b in zip(lo, hi)], indexing="ij"), -1).reshape(-1, 3)
    c = g + rng.random(g.shape)
    d, i = cKDTree(c).query(q, 2)
    al = rng.random(len(c))
    return (d[:, 1] - d[:, 0]) / esc, al[i[:, 0]]


def esculpir(V, F, mundo, i, col, paso, fuerza=1.0):
    """talla una roca: lajas, estratos, desconchones y grietas de luz. Devuelve también cuánta luz sale por cada punto"""
    V0, F0 = V, F
    V, F, N = modif(V0, F0, "REMESH", col, mode="VOXEL", voxel_size=paso, use_smooth_shade=True)
    if len(V) < 4000:  # la roca no está cerrada: se subdivide en vez de rehacerla
        V, F, N = modif(V0, F0, "SUBSURF", col, subdivision_type="SIMPLE", levels=3, render_levels=3)
    P = V + mundo
    borde, alto = celdas(P + 0.05 * (np.stack([ruido(P, 5, 3, s) for s in (1, 2, 3)], 1) - 0.5), 4.2, 5)
    laja = (alto - 0.5) * 0.034 * sm(0.0, 0.03, borde)
    b2, a2 = celdas(P, 11, 9)
    menor = (a2 - 0.5) * 0.011 * sm(0, 0.012, b2)
    est = ruido(P * [0.4, 1, 0.4] + ruido(P, 4, 2, 7)[:, None] * 0.08, 34, 3, 4) - 0.5
    fino = ruido(P, 42, 4, 8) - 0.5
    # grietas: solo en algunas zonas y siempre siguiendo los bordes de las lajas
    zona = sm(0.50, 0.60, ruido(P, 3.1, 2, 12))
    g = sm(0.016, 0.004, borde) * zona
    d = laja + menor + est * 0.016 + fino * 0.008 - 0.030 * sm(0.03, 0.0, borde) * (0.25 + 0.75 * zona) - g * 0.022
    return V + N * d[:, None] * fuerza, F, g * min(1.0, fuerza * 1.2)


def color_de(V, V0, C0):
    from scipy.spatial import cKDTree

    d, i = cKDTree(V0).query(V, min(4, len(V0)))
    w = 1 / (d + 1e-4)
    return (C0[i] * w[..., None]).sum(1) / w.sum(1, keepdims=True)


def con_luz(m):
    """añade al material la salida de luz de las grietas"""
    r = materiales.R.__new__(materiales.R)
    r.m, r.t, r.x = m, m.node_tree, 200
    a = r.n("ShaderNodeAttribute", attribute_name="luz", sal=2)
    materiales.PASADAS[m.name]["luz"] = r.n("ShaderNodeCombineColor", a, a, a)
    return m


def alta_de(guarda, col, mats):
    # una sola malla alta: con una por roca cada rayo tendría que probarlas todas
    tipos = sorted({g[5] for g in guarda})
    n0 = np.cumsum([0] + [len(g[0]) for g in guarda[:-1]])
    V_, rep, C, loc = (np.concatenate([g[k] for g in guarda]).astype("f") for k in (0, 2, 3, 6))
    luz = np.concatenate([g[4] for g in guarda]).astype("f")
    F_ = np.concatenate([g[1] + k for g, k in zip(guarda, n0)]).astype("i")
    mi = np.concatenate([np.full(len(g[1]), tipos.index(g[5]), "i") for g in guarda])
    guarda.clear()
    o = base.malla("alta", V_, np.zeros((0, 3)), col)
    me = o.data
    me.loops.add(F_.size)
    me.loops.foreach_set("vertex_index", F_.ravel())
    me.polygons.add(len(F_))
    me.polygons.foreach_set("loop_start", np.arange(0, F_.size, 3, dtype="i"))
    me.polygons.foreach_set("use_smooth", np.ones(len(F_), bool))
    for t in tipos:
        mats[t] = con_luz(materiales.crear("AN " + t, t))
        me.materials.append(mats[t])
    me.polygons.foreach_set("material_index", mi)
    me.update(calc_edges=True)
    base.atributo(me, "reposo", "FLOAT_VECTOR", rep)
    base.atributo(me, "C", "FLOAT_COLOR", np.c_[C, np.ones(len(V_), "f")])
    base.atributo(me, "pli", "FLOAT", np.zeros(len(V_), "f"))
    base.atributo(me, "luz", "FLOAT", luz)
    base.atributo(me, "puv", "FLOAT_VECTOR", np.c_[loc[:, 0] * 3, loc[:, 1] * 3, np.zeros(len(V_), "f")])
    return o


def sin_astillas(V, F):
    """quita triángulos sin superficie: el desplegado los convierte en retazos enormes"""
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    s = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    l = np.max([np.linalg.norm(b - a, axis=1), np.linalg.norm(c - b, axis=1), np.linalg.norm(a - c, axis=1)], axis=0)
    return F[s / np.maximum(l, 1e-9) > np.maximum(l * 0.004, 2e-5)]


def proyectar(me):
    """corta por donde cambia la cara dominante de la roca: pocos retazos y grandes, en vez de miles de astillas"""
    n = len(me.polygons)
    N = np.zeros(n * 3, "f")
    me.polygons.foreach_get("normal", N)
    N = N.reshape(-1, 3)
    A = np.zeros(n, "f")
    me.polygons.foreach_get("area", A)
    le = np.zeros(len(me.loops), "i")
    me.loops.foreach_get("edge_index", le)
    cara = np.repeat(np.arange(n), 3)
    o = np.argsort(le, kind="stable")
    a, c = le[o], cara[o]
    k = np.flatnonzero(a[1:] == a[:-1])
    e, f, g = a[k], c[k], c[k + 1]
    S = N * A[:, None]
    for _ in range(14):
        T = S + N * 0.3  # la normal propia pesa siempre: en un eslabón la media se anularía
        np.add.at(T, f, S[g])
        np.add.at(T, g, S[f])
        S = T / np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    ejes = np.concatenate([np.eye(3), -np.eye(3)])
    L = (S @ ejes.T).argmax(1)
    # voto de los vecinos: se come las islas sueltas
    for _ in range(6):
        H = 2.2 * np.maximum(N @ ejes.T, 0)
        H[np.arange(n), L] += 0.6
        np.add.at(H, (f, L[g]), 1)
        np.add.at(H, (g, L[f]), 1)
        L = H.argmax(1)
    # una cara que da la espalda a su eje se doblaría sobre las demás
    mal = (N * ejes[L]).sum(1) < 0.18
    L[mal] = (N[mal] @ ejes.T).argmax(1)
    V = np.zeros(len(me.vertices) * 3, "f")
    me.vertices.foreach_get("co", V)
    V = V.reshape(-1, 3)
    lv = np.zeros(len(me.loops), "i")
    me.loops.foreach_get("vertex_index", lv)
    U = np.array([[0, 1, 0], [1, 0, 0], [1, 0, 0]] * 2, float)
    U[3:] *= -1
    U[1] *= -1
    U[4] *= -1
    W = np.cross(ejes, U)
    q = L[np.repeat(np.arange(n), 3)]
    P = V[lv]
    uv = np.c_[(P * U[q]).sum(1) + q * 100.0, (P * W[q]).sum(1)]
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    me.uv_layers.active.uv.foreach_set("vector", uv.astype("f").ravel())


def hornear(hid, V, F, altas, mats, col, res, salida, muestras, t0, filo=None):
    b = base.malla("ligera", V, F, col)
    me = b.data
    bpy.ops.object.select_all(action="DESELECT")
    b.select_set(True)
    bpy.context.view_layer.objects.active = b
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    if filo:
        me.set_sharp_from_angle(angle=filo)
    proyectar(me)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(margin=0.0022, rotate=True, shape_method="CONCAVE")
    print("    uv", f"{time.time() - t0:.0f}s", flush=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.use_denoising = False
    bk = sc.render.bake
    bk.use_selected_to_active = True
    bk.cage_extrusion = 0.05
    bk.max_ray_distance = 0.14
    bk.margin = 10
    m = bpy.data.materials.new("destino")
    m.use_nodes = True
    img = m.node_tree.nodes.new("ShaderNodeTexImage")
    m.node_tree.nodes.active = img
    me.materials.append(m)
    for o in altas:
        o.select_set(True)
    bpy.context.view_layer.objects.active = b
    os.makedirs(salida, exist_ok=True)
    for k, s, l, q in (("color", muestras[0], res, 86), ("orm", muestras[1], res // 2, 84), ("luz", 2, res // 2, 84), ("normal", muestras[2], res, 90)):
        im = bpy.data.images.new("d_" + k, res, res, alpha=False, float_buffer=True)
        im.colorspace_settings.name = "Non-Color"
        img.image = im
        sc.cycles.samples = s
        for x in mats.values():
            materiales.pasada(x, k)
        if k == "normal":
            bpy.ops.object.bake(type="NORMAL", normal_space="TANGENT")
        else:
            bpy.ops.object.bake(type="EMIT")
        a = np.zeros(res * res * 4, "f")
        im.pixels.foreach_get(a)
        a = np.clip(a.reshape(res, res, 4)[::-1, :, :3], 0, 1)
        if k == "color":
            a = np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)
        a = (a[..., ::-1] * 255 + 0.5).astype("u1")
        if l != res:
            a = cv2.resize(a, (l, l), interpolation=cv2.INTER_AREA)
        cv2.imwrite(os.path.join(salida, f"{hid}_{dict(color='c', orm='o', luz='e', normal='n')[k]}.webp"), a, [cv2.IMWRITE_WEBP_QUALITY, q])
        bpy.data.images.remove(im)
        print("   ", k, f"{time.time() - t0:.0f}s", flush=True)
    return b


def hacer(hid, res, salida, muestras):
    t0 = time.time()
    D = leer(f"gallery/data/{hid}.js")
    col = base.limpiar("Anomalia " + hid)
    huesos = list(D["bones"])
    J = {b: np.array(q["p"], float) for b, q in D["bones"].items()}
    solidas = [p for p in D["parts"] if p["m"] not in LUZ]
    tot = {}
    crudas = []
    for p in solidas:
        V, F, C = pieza(p)
        a = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1).sum() / 2
        crudas.append((p, V, F, C, a))
        tot[p["m"]] = tot.get(p["m"], 0) + a**0.8
    lado = int(np.ceil(len(crudas) ** 0.5))
    altas, bajas, guarda = [], [], []
    VV, FF, BB, n = [], [], [], 0
    lugar = []
    mats = {}
    for i, (p, V0, F0, C0, a) in enumerate(crudas):
        w = J[p["b"]]
        roca = MAT[p["m"]] == "roca"
        if roca:
            paso = float(np.clip((a / 36000) ** 0.5, 0.007, 0.02))
            V, F, luz = esculpir(V0, F0, w, i, col, paso)
        else:
            V, F, luz = V0, F0, np.zeros(len(V0))
        off = np.array([(i % lado) * 2.6, 0, (i // lado) * 2.6])
        meta = max(28, int(META[p["m"]] * a**0.8 / tot[p["m"]]))
        r = min(1.0, meta / len(F))
        Vb, Fb, _ = modif(V, F, "DECIMATE", col, ratio=r, use_collapse_triangulate=True) if r < 0.999 else (V, F, None)
        Fb = sin_astillas(Vb, Fb)
        C = color_de(V, V0, C0)
        if roca:  # el mismo tono de piedra en todo el cuerpo, con la variación del modelo original
            C = np.clip(C * 0.75 + C.mean(0) * 0.25, 0.01, 1)
        guarda.append((V + off, F, V + w, C, luz, MAT[p["m"]], V))
        VV.append(Vb)
        FF.append(Fb + n)
        BB.append(np.full(len(Vb), huesos.index(p["b"])))
        lugar.append(np.tile(off, (len(Vb), 1)))
        n += len(Vb)
        bajas.append(len(Fb))
    V, F, B, off = np.concatenate(VV), np.concatenate(FF), np.concatenate(BB), np.concatenate(lugar)
    print("   esculpido", f"{time.time() - t0:.0f}s", flush=True)
    altas.append(alta_de(guarda, col, mats))
    print("   talla", f"{time.time() - t0:.0f}s", "alta", sum(len(o.data.polygons) for o in altas), "ligera", len(F), flush=True)
    b = hornear(hid, V + off, F, altas, mats, col, res, salida, muestras, t0)
    me = b.data
    # búferes: cada esquina con su normal y su UV
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    tl = np.zeros(nt * 3, "i")
    me.loop_triangles.foreach_get("loops", tl)
    lv = np.zeros(len(me.loops), "i")
    me.loops.foreach_get("vertex_index", lv)
    ln = np.zeros(len(me.loops) * 3, "f")
    me.corner_normals.foreach_get("vector", ln)
    ln = base.a_juego(ln.reshape(-1, 3))
    uv = np.zeros(len(me.loops) * 2, "f")
    me.uv_layers.active.uv.foreach_get("vector", uv)
    uv = uv.reshape(-1, 2)
    v = lv[tl]
    cuerpo = malla(V[v] + 0, ln[tl], np.c_[uv[tl][:, 0], 1 - uv[tl][:, 1]], B[v])
    # núcleos de luz: tal cual
    L = [(pieza(p), huesos.index(p["b"])) for p in D["parts"] if p["m"] in LUZ]
    q, nn, bb = [], [], []
    for (Vl, Fl, _), h in L:
        fn = np.cross(Vl[Fl[:, 1]] - Vl[Fl[:, 0]], Vl[Fl[:, 2]] - Vl[Fl[:, 0]])
        N = np.zeros_like(Vl)
        for k in range(3):
            np.add.at(N, Fl[:, k], fn)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        q.append(Vl[Fl.ravel()])
        nn.append(N[Fl.ravel()])
        bb.append(np.full(Fl.size, h))
    luz = malla(np.concatenate(q), np.concatenate(nn), np.zeros((sum(map(len, q)), 2)), np.concatenate(bb))
    blob, ms = b"", {}
    for nom, g in (("cuerpo", cuerpo), ("luz", luz)):
        d = {}
        for k, x in g.items():
            if isinstance(x, np.ndarray):
                blob += b"\0" * (-len(blob) % 4)
                d[k] = len(blob)
                blob += x.tobytes()
            else:
                d[k] = x
        ms[nom] = d
    cab = json.dumps(dict(id=hid, nombre=D["nombre"], bones=D["bones"], vr=D["vr"], fuego=D["fuego"], meshes=ms), separators=(",", ":")).encode()
    cab += b" " * (-(len(cab) + 8) % 4)
    with open(os.path.join(salida, hid + ".bin"), "wb") as f:
        f.write(gzip.compress(b"HGA1" + struct.pack("<I", len(cab)) + cab + blob, 9, mtime=0))
    print("OK", hid, cuerpo["n"], "vértices", f"{time.time() - t0:.0f}s", flush=True)


def malla(V, N, T, B):
    k = np.c_[np.round(V * 1e5), np.round(N * 60), np.round(T * 65535), B].astype(np.int64)
    _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    orden = np.full(len(i), -1)
    _, prim = np.unique(inv, return_index=True)
    orden[np.argsort(prim)] = np.arange(len(i))
    inv = orden[inv]
    sel = np.empty(len(i), int)
    sel[orden] = i
    V, N, T, B = V[sel], N[sel], T[sel], B[sel]
    # las posiciones son locales a su hueso: rango por hueso no hace falta, el modelo mide poco
    lo, hi = V.min(0), V.max(0)
    p = np.zeros((len(V), 4), "<u2")
    p[:, :3] = np.round((V - lo) / (hi - lo) * 65535)
    nn = np.zeros((len(V), 4), "i1")
    nn[:, :3] = np.clip(np.round(N * 127), -127, 127)
    b = np.zeros((len(V), 4), "u1")
    b[:, 0] = B
    return dict(n=len(V), t=len(inv) // 3, lo=lo.tolist(), hi=hi.tolist(), w=int(len(V) > 65535), p=p, nor=nn, uv=np.clip(np.round(T * 65535), 0, 65535).astype("<u2"), b=b, i=inv.astype("<u4" if len(V) > 65535 else "<u2"))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("quien", nargs="+")
    ap.add_argument("--res", type=int, default=2048)
    ap.add_argument("--salida", default="public/anomalias")
    ap.add_argument("--rapido", action="store_true")
    ar = ap.parse_args()
    for h in ar.quien:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        materiales.PASADAS.clear()
        hacer(h, ar.res, ar.salida, (2, 2, 1) if ar.rapido else (4, 5, 4))
