"""Despliega la ropa de un campeón y hornea sus texturas (color, normales y oclusión, rugosidad y metal)."""

import os
import sys
import time

import bpy
import numpy as np

if "__file__" in globals():
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import materiales

GRUPOS = ["cuerpo", "tela", "armaR", "armaL", "escudo"]
# las armas se apartan del cuerpo al montar para que no se den sombra
LUGAR = {"armaR": (-1.15, 1.0, 0), "armaL": (1.15, 1.0, 0), "escudo": (1.25, 1.0, 0)}


def _escala_uv(v, f, puv, par):
    """metros por unidad de u y de v, para que la textura no se estire"""
    d = [], []
    for q, pa in zip(f, par):
        if not pa or len(q) != 4:
            continue
        for a, b in zip(q, q[1:] + q[:1]):
            e = np.abs(puv[a] - puv[b])
            l = np.linalg.norm(v[a] - v[b])
            if 0 < e[0] < 0.5 and e[1] < 1e-6:
                d[0].append(l / e[0])
            elif 0 < e[1] and e[0] < 1e-6:
                d[1].append(l / e[1])
    return tuple(float(np.mean(x)) if x else 1.0 for x in d)


def _cantos(me, ang):
    """marca como duros los cantos que pasan del ángulo de cada pieza"""
    ne = len(me.edges)
    nor = np.zeros(len(me.polygons) * 3, "f")
    me.polygons.foreach_get("normal", nor)
    nor = nor.reshape(-1, 3)
    le = np.zeros(len(me.loops), "i")
    me.loops.foreach_get("edge_index", le)
    lp = np.repeat(np.arange(len(me.polygons)), [p.loop_total for p in me.polygons])
    a = np.full(ne, -1)
    b = np.full(ne, -1)
    for e, p in zip(le, lp):
        if a[e] < 0:
            a[e] = p
        else:
            b[e] = p
    ev = np.zeros(ne * 2, "i")
    me.edges.foreach_get("vertices", ev)
    lim = np.cos(np.radians(ang[ev[::2]]))
    d = (nor[a] * nor[b]).sum(1)
    s = (b >= 0) & (d < lim) & (ang[ev[::2]] < 170)
    at = me.attributes.get("sharp_edge") or me.attributes.new("sharp_edge", "BOOLEAN", "EDGE")
    at.data.foreach_set("value", s)
    me.update()


def _cartas(o, caras):
    """agrupa caras en zonas grandes que miran a un mismo lado: pocos cortes y casi sin estirar"""
    me = o.data
    vec = {}
    nb = [[] for _ in range(len(me.polygons))]
    s = set(caras)
    duro = np.zeros(len(me.edges), bool)
    me.attributes["sharp_edge"].data.foreach_get("value", duro)
    for i in caras:
        for l in me.polygons[i].loop_indices:
            vec.setdefault(me.loops[l].edge_index, []).append(i)
    for e, q in vec.items():
        if len(q) == 2:
            nb[q[0]].append((q[1], e))
            nb[q[1]].append((q[0], e))
    N = np.zeros((len(me.polygons), 3))
    A = np.array([p.area for p in me.polygons])
    for i in caras:
        N[i] = me.polygons[i].normal
    M = N * A[:, None]
    for _ in range(14):
        Q = M.copy()
        for i in caras:
            for j, e in nb[i]:
                if not duro[e]:
                    Q[i] += M[j]
        M = Q / 2
    M /= np.maximum(np.linalg.norm(M, axis=1, keepdims=True), 1e-12)
    ejes = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float)
    lado = (M @ ejes.T + np.array([0.12, 0.12, 0.2, 0.2, -0.18, -0.18])).argmax(1)
    for _ in range(6):  # alisa fronteras
        for i in caras:
            v = [lado[j] for j, e in nb[i] if not duro[e]]
            if len(v) >= 2 and v.count(max(set(v), key=v.count)) >= 2:
                lado[i] = max(set(v), key=v.count)
    carta = np.full(len(me.polygons), -1)
    grupos = []
    for i in caras:
        if carta[i] >= 0:
            continue
        k = len(grupos)
        pila, g = [i], []
        carta[i] = k
        while pila:
            a = pila.pop()
            g.append(a)
            for b, e in nb[a]:
                if carta[b] < 0 and lado[b] == lado[a] and not duro[e]:
                    carta[b] = k
                    pila.append(b)
        grupos.append(g)
    # las zonas pequeñas se funden con su vecina
    for k in sorted(range(len(grupos)), key=lambda q: len(grupos[q])):
        g = grupos[k]
        if len(g) >= 60:
            break
        cu = {}
        for a in g:
            for b, e in nb[a]:
                if carta[b] != k and not duro[e] and N[a] @ N[b] > -0.2:
                    cu[carta[b]] = cu.get(carta[b], 0) + 1
        if cu:
            d = max(cu, key=cu.get)
            for a in g:
                carta[a] = d
            grupos[d] += g
            grupos[k] = []
    for e, q in vec.items():
        me.edges[e].use_seam = bool(len(q) != 2 or carta[q[0]] != carta[q[1]])
    return carta


def desplegar(o, res, D):
    me, U = o.data, D["uv"]
    nf = len(me.polygons)
    par, fuente = np.array(U["par"]), np.array(U["fuente"])
    libres = np.nonzero(~par)[0].tolist()
    _cartas(o, libres)
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    ini = np.array([p.loop_start for p in me.polygons])
    tot = np.array([p.loop_total for p in me.polygons])

    def elegir(m):
        me.polygons.foreach_set("select", m)
        me.edges.foreach_set("select", np.zeros(len(me.edges), bool))
        me.vertices.foreach_set("select", np.zeros(len(me.vertices), bool))
        me.update()

    elegir(~par)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.context.tool_settings.mesh_select_mode = (False, False, True)
    bpy.ops.uv.unwrap(method="ANGLE_BASED", fill_holes=True, margin=0.0)
    bpy.ops.object.mode_set(mode="OBJECT")
    uv = np.zeros(len(me.loops) * 2, "f")
    lay = me.uv_layers.active
    lay.uv.foreach_get("vector", uv)
    uv = uv.reshape(-1, 2)
    pz = np.array(U["pieza"])
    for i in np.nonzero(par)[0]:
        uv[ini[i] : ini[i] + tot[i]] = U["luv"][i] + float(pz[i]) * np.array([0.0, 7.0])
    # tamaño real por isla y prioridad
    isla = _islas(me, uv, ini, tot)
    prio = np.array(U["prio"])
    area = np.array([p.area for p in me.polygons])
    au = np.zeros(nf)
    for i in range(nf):
        q = uv[ini[i] : ini[i] + tot[i]]
        x, y = q[:, 0], q[:, 1]
        au[i] = abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2
    ni = isla.max() + 1
    ok = fuente < 0
    sa = np.bincount(isla[ok], area[ok], ni)
    su = np.bincount(isla[ok], au[ok], ni)
    pr = np.bincount(isla[ok], prio[ok] * area[ok], ni) / np.maximum(sa, 1e-12)
    k = np.sqrt(sa / np.maximum(su, 1e-12)) * np.where(pr > 0, pr, 1)
    k = np.where(su > 1e-10, np.minimum(k, 50), 0.0)
    for i in range(nf):
        uv[ini[i] : ini[i] + tot[i]] *= k[isla[i]]
    lay.uv.foreach_set("vector", uv.ravel())
    elegir(ok)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, rotate_method="AXIS_ALIGNED", scale=True, margin_method="FRACTION", margin=3.0 / res, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")
    lay = me.uv_layers.active
    lay.uv.foreach_get("vector", uv.reshape(-1))
    uv = uv.reshape(-1, 2)
    final = uv.copy()
    # el reverso de una lámina usa la textura del anverso; al hornear se manda fuera del cuadro
    lv = np.zeros(len(me.loops), "i")
    me.loops.foreach_get("vertex_index", lv)
    porv = {}
    for i in np.nonzero(fuente >= 0)[0]:
        a, b = fuente[i], i
        la, lb = range(ini[a], ini[a] + tot[a]), range(ini[b], ini[b] + tot[b])
        salto = min(lv[list(lb)]) - min(lv[list(la)])
        m = {lv[l]: uv[l] for l in la}
        for l in lb:
            final[l] = m[lv[l] - salto]
            uv[l] = final[l] + [2.0, 0.0]
    lay.uv.foreach_set("vector", uv.ravel())
    me.update()
    u01 = final[[l for i in np.nonzero(ok)[0] for l in range(ini[i], ini[i] + tot[i])]]
    print(f"   islas {ni} · aprovechado {np.bincount(isla[ok], au[ok] * k[isla[ok]] ** 2, ni).sum():.2f} · uv {u01.min():.3f}..{u01.max():.3f}")
    return final


def _islas(me, uv, ini, tot):
    """islas por conexión real en la textura"""
    nf = len(ini)
    pa = np.arange(nf)

    def raiz(a):
        while pa[a] != a:
            pa[a] = pa[pa[a]]
            a = pa[a]
        return a

    visto = {}
    q = np.round(uv * 1e5).astype(np.int64)
    for i in range(nf):
        L = list(range(ini[i], ini[i] + tot[i]))
        for a, b in zip(L, L[1:] + L[:1]):
            va, vb = me.loops[a].vertex_index, me.loops[b].vertex_index
            ka, kb = (va, *q[a]), (vb, *q[b])
            e = (min(ka, kb), max(ka, kb))
            if e in visto:
                x, y = raiz(visto[e]), raiz(i)
                pa[x] = y
            else:
                visto[e] = i
    _, r = np.unique([raiz(i) for i in range(nf)], return_inverse=True)
    return r


def uvs(o):
    lay = o.data.uv_layers.active
    a = np.zeros(len(o.data.loops) * 2, "f")
    lay.uv.foreach_get("vector", a)
    return a.reshape(-1, 2)


def gpu():
    p = bpy.context.preferences.addons.get("cycles")
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    if p:
        for t in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
            try:
                p.preferences.compute_device_type = t
                p.preferences.get_devices()
                if [d for d in p.preferences.devices if d.type == t]:
                    for d in p.preferences.devices:
                        d.use = d.type == t
                    sc.cycles.device = "GPU"
                    return t
            except TypeError:
                pass
    sc.cycles.device = "CPU"
    return "CPU"


def grabados(o, uv, res, D):
    """imagen con el relieve (metros) y los surcos de las placas, evaluados en el punto exacto de cada texel"""
    from numba import njit
    from scipy.ndimage import distance_transform_edt, gaussian_filter

    P = D["P"]
    con = [i for i, p in enumerate(P) if hasattr(p, "alto")]
    if not con:
        return None

    @njit(cache=False)
    def raster(T, X, L, res, quien, pos):
        for k in range(len(T)):
            a, b, c = T[k, 0] * res - 0.5, T[k, 1] * res - 0.5, T[k, 2] * res - 0.5
            det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
            if abs(det) < 1e-9:
                continue
            x0, x1 = max(0, int(min(a[0], b[0], c[0])) - 1), min(res - 1, int(max(a[0], b[0], c[0])) + 2)
            y0, y1 = max(0, int(min(a[1], b[1], c[1])) - 1), min(res - 1, int(max(a[1], b[1], c[1])) + 2)
            for y in range(y0, y1 + 1):
                for x in range(x0, x1 + 1):
                    w1 = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / det
                    w2 = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / det
                    w0 = 1 - w1 - w2
                    if w0 > -0.08 and w1 > -0.08 and w2 > -0.08 and (quien[y, x] < 0 or min(w0, w1, w2) >= 0):
                        quien[y, x] = L[k]
                        for j in range(3):
                            pos[y, x, j] = X[k, 0, j] * w0 + X[k, 1, j] * w1 + X[k, 2, j] * w2

    me = o.data
    nl = len(me.loops)
    ini, tot = np.zeros(len(me.polygons), "i"), np.zeros(len(me.polygons), "i")
    me.polygons.foreach_get("loop_start", ini)
    me.polygons.foreach_get("loop_total", tot)
    vi = np.zeros(nl, "i")
    me.loops.foreach_get("vertex_index", vi)
    V = np.vstack([p.V for p in P])
    pieza = np.asarray(D["uv"]["pieza"])
    f = np.nonzero(np.isin(pieza, con))[0]
    lp = np.concatenate([np.stack([ini[f], ini[f] + k, ini[f] + k + 1], 1)[tot[f] > k + 1] for k in range(1, 4)])
    de = np.concatenate([pieza[f][tot[f] > k + 1] for k in range(1, 4)])
    quien = np.full((res, res), -1, "i4")
    pos = np.zeros((res, res, 3))
    raster(np.mod(uv[lp].astype("f8"), 1.0), V[vi[lp]], de.astype("i4"), res, quien, pos)
    h = np.zeros((res, res), "f")
    for i in con:
        q = quien == i
        X = pos[q]
        h[q] = np.concatenate([P[i].alto(X[j : j + 200000]) for j in range(0, len(X), 200000)]) if len(X) else 0
    fuera = quien < 0
    ix = distance_transform_edt(fuera, return_distances=False, return_indices=True)
    h = h[ix[0], ix[1]]
    # surco: por debajo de lo que hay alrededor · resalte: por encima
    cav = gaussian_filter(h, 5) - h
    m = gaussian_filter((~fuera).astype("f"), 1.5)
    img = bpy.data.images.new("HG_grabado", res, res, alpha=True, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "CHANNEL_PACKED"
    a = np.stack([h, np.clip(cav / 0.0016, 0, 1) * m, np.clip(-cav / 0.0016, 0, 1) * m, m], -1).astype("f")
    img.pixels.foreach_set(a.ravel())
    img.update()
    return img


def hornear(o, res, carpeta, hid, muestras=(16, 24, 12)):
    sc = bpy.context.scene
    dev = gpu()
    sc.cycles.use_denoising = False
    sc.render.bake.margin = max(4, res // 256)
    sc.render.bake.margin_type = "EXTEND"
    sc.render.bake.use_selected_to_active = False
    out = {}
    for cual, sp in zip(("color", "orm", "normal"), muestras):
        t0 = time.time()
        n = f"{hid}_{cual}"
        if bpy.data.images.get(n):
            bpy.data.images.remove(bpy.data.images[n])
        img = bpy.data.images.new(n, res, res, alpha=False)
        img.colorspace_settings.name = "sRGB" if cual == "color" else "Non-Color"
        for m in o.data.materials:
            m.node_tree.nodes["DESTINO"].image = img
            m.node_tree.nodes.active = m.node_tree.nodes["DESTINO"]
            materiales.pasada(m, cual)
        sc.cycles.samples = sp
        bpy.ops.object.select_all(action="DESELECT")
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.bake(type="NORMAL" if cual == "normal" else "EMIT")
        img.filepath_raw = os.path.join(carpeta, n + ".png")
        img.file_format = "PNG"
        img.save()
        out[cual] = img
        print(f"   {cual} {res} {dev} {time.time() - t0:.0f}s")
    return out

