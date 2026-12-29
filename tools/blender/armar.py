"""Monta un campeón completo: hornea sus ítems, pinta su piel y lo guarda para el juego.

    python3 tools/blender/armar.py guerrero --res 2048
Deja public/campeones/<id>.bin (mallas) y <id>_{piel,ropa}_{c,n,o}.webp (color, normales y oclusión-rugosidad-metal).
"""

import gzip
import json
import os
import struct
import sys
import time

import bpy
import cv2
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.environ.get("HALLGRIM_TOOLS", "")
if AQUI not in sys.path:
    sys.path.insert(0, AQUI)
import atuendo
import base
import conjuntos
import hornear
import materiales
import pelo
import piel

GRUPOS = atuendo.HUECOS + ["armaR", "armaL", "escudo"]
BIT = {h: 1 << i for i, h in enumerate(atuendo.HUECOS)}


def montar(hid):
    """todos los ítems en una malla de Blender con sus atributos"""
    C, P = atuendo.vestir(hid)
    K = pelo.Cabeza(C.X, C.F, C.ojos, C.J)
    mech, cad_pelo = pelo.peinar(hid.split("_")[0], K)
    nb = len(atuendo.HUESOS)
    cadenas, inicio = [], {}
    k = nb
    for c in cad_pelo:
        cadenas.append({**c, "hueco": "pelo"})
        k += len(c["pts"]) - 1
    telas = []
    for p in P:
        if hasattr(p, "rejilla"):
            p.gid = len(telas)
            telas.append(p.rejilla)
        elif hasattr(p, "cad"):
            inicio[id(p)] = k
            cadenas += p.cad
            k += sum(len(c["pts"]) - 1 for c in p.cad)
    total = k
    U = dict(par=[], fuente=[], luv=[], pieza=[], prio=[])
    V, F, G, MI, mats, n = [], [], [], [], [], 0
    A = {q: [] for q in ("C", "puv", "W", "em", "srf", "suave", "pli", "capa", "tela", "cl")}
    lug = []
    for ip, p in enumerate(P):
        m, f0 = len(p.V), len(F)
        W = np.zeros((m, total), "f")
        # el giro del antebrazo se toma del mismo punto de la piel: la prenda no se despega
        ref = getattr(p, "ref", None)
        if ref is None:
            ref = C.X[C.k.query(p.V)[1]] if p.hueco == "manos" else p.V
        W[:, :nb] = atuendo.gemelo(ref, getattr(p, "Wc", p.W), C.J)
        if hasattr(p, "rejilla"):
            A["cl"].append(np.c_[p.uv[:, :2], np.full(m, (p.gid + 1) / 255), p.suelta])
        else:
            A["cl"].append(np.zeros((m, 4)))
        if hasattr(p, "cad") and not hasattr(p, "rejilla"):
            W[:, inicio[id(p)] : inicio[id(p)] + p.M.shape[1]] = p.M
        U["par"] += list(p.par)
        U["fuente"] += [q + f0 if q >= 0 else -1 for q in p.fuente] + [-1] * (len(p.F) - len(p.fuente))
        U["pieza"] += [ip] * len(p.F)
        U["prio"] += [{"cabeza": 1.35, "torso": 1.05, "manos": 1.1, "cintura": 0.85, "manto": 0.8}.get(p.hueco, 1.0) * (0.85 if hasattr(p, "cad") else 1) * (1.2 if p.dibujo and not hasattr(p, "cad") else 1)] * len(p.F)
        if hasattr(p, "luv"):
            U["luv"] += p.luv
        else:
            e = hornear._escala_uv(p.V, p.F, p.uv, p.par)
            for q, pa in zip(p.F, p.par):
                w = p.uv[list(q)].astype(float).copy()
                if pa and np.ptp(w[:, 0]) > 0.5 and not hasattr(p, "cad") and len(q) == 4 and p.mat != "pelo_lobo":
                    w[w[:, 0] < 0.5, 0] += 1
                U["luv"].append(w * e)
        t = (p.mat, p.dibujo)
        if t not in mats:
            mats.append(t)
        V.append(p.V)
        F += [tuple(int(i) + n for i in q) for q in p.F]
        G += [GRUPOS.index(p.hueco)] * len(p.F)
        MI += [mats.index(t)] * len(p.F)
        A["C"].append(np.broadcast_to(p.col, (m, 3)))
        A["puv"].append(p.uv)
        A["W"].append(W)
        A["em"].append(np.full(m, p.em))
        A["pli"].append(np.asarray(getattr(p, "pli", np.zeros(m)), "f"))
        A["srf"].append(np.full(m, materiales.SRF[p.mat]))
        A["capa"].append(np.full(m, (0, 90, 160)[getattr(p, "nivel", 0)]))
        A["tela"].append(255 * atuendo.sm(0.03, 0.10, p.uv[:, 1]) if hasattr(p, "cad") else np.zeros(m))
        A["suave"].append(np.full(m, p.angulo))
        lug.append(np.tile(hornear.LUGAR.get(p.hueco, (0, 0, 0)), (m, 1)))
        n += m
    V, lug = np.vstack(V), np.vstack(lug)
    D = {q: np.concatenate(v) for q, v in A.items()}
    D.update(telas=telas)
    D.update(V=V, uv=U, C3=C, mech=mech, cadenas=cadenas, nb=nb, total=total, P=P, cad_pelo=cad_pelo)
    o = base.malla(hid, V + lug, F, base.limpiar("Hallgrim " + hid))
    me = o.data
    assert len(me.polygons) == len(F)
    base.atributo(me, "reposo", "FLOAT_VECTOR", V)
    base.atributo(me, "C", "FLOAT_COLOR", np.c_[D["C"], np.ones(n)])
    base.atributo(me, "pli", "FLOAT", D["pli"])
    base.atributo(me, "puv", "FLOAT_VECTOR", np.c_[D["puv"], np.zeros(n)])
    for t, d in mats:
        me.materials.append(materiales.crear(f"HG {t}" + (f" {d if isinstance(d, str) else d[0] + str(d[1:])}" if d else ""), t, d))
    me.polygons.foreach_set("material_index", np.array(MI, "i"))
    me.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
    hornear._cantos(me, D["suave"])
    return o, np.array(G), D


def cuatro(W):
    """los cuatro huesos que más pesan, en bytes que suman 255"""
    o = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, o, 1)
    w = np.round(w / np.maximum(w.sum(1, keepdims=True), 1e-9) * 255).astype(int)
    w[:, 0] += 255 - w.sum(1)
    return np.where(w > 0, o, 0).astype("u1"), np.clip(w, 0, 255).astype("u1")


def soldar(V, N, T, W, ex, L, mascara, cl=None):
    """une esquinas iguales y devuelve los búferes de una malla"""
    cl = np.zeros((len(V), 4)) if cl is None else cl
    clave = np.c_[np.round(V * 1e5), np.round(N * 127), np.round(T * 65535), ex, np.round(cl * 65535)].astype(np.int64)
    _, ini, inv = np.unique(clave, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel().reshape(-1, 3)
    # orden que aprovecha la caché de la GPU: por primera aparición
    orden = np.full(len(ini), -1)
    visto = inv.ravel()
    _, prim = np.unique(visto, return_index=True)
    orden[np.argsort(prim)] = np.arange(len(ini))
    inv = orden[inv]
    sel = np.empty(len(ini), int)
    sel[orden] = ini
    si, sw = cuatro(W[sel])
    return dict(V=V[sel], N=N[sel], T=T[sel], si=si, sw=sw, ex=ex[sel].astype("u1"), F=inv, m=mascara, cl=cl[sel])


def malla_ropa(o, G, D, uv, grupos=GRUPOS):
    me = o.data
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    tl, tp = np.zeros(nt * 3, "i"), np.zeros(nt, "i")
    me.loop_triangles.foreach_get("loops", tl)
    me.loop_triangles.foreach_get("polygon_index", tp)
    lv = np.zeros(len(me.loops), "i")
    me.loops.foreach_get("vertex_index", lv)
    ln = np.zeros(len(me.loops) * 3, "f")
    me.corner_normals.foreach_get("vector", ln)
    ln = base.a_juego(ln.reshape(-1, 3))
    tl = tl.reshape(-1, 3)
    out = {}
    for gi, g in enumerate(grupos):
        t = G[tp] == gi
        if not t.any():
            continue
        L = tl[t].ravel()
        v = lv[L]
        ex = np.stack([D["srf"][v], np.clip(D["em"][v] * 255, 0, 255), D["capa"][v], D["tela"][v]], 1).round().astype(int)
        out[g] = soldar(D["V"][v], ln[L], np.stack([uv[L][:, 0], 1 - uv[L][:, 1]], 1), D["W"][v], ex, L, np.zeros(int(t.sum()), "u1"), D["cl"][v])
    return out


# mechones que el casco o la máscara de cada campeón tapan
def tapado(hid, V, cen):
    c, r = V.mean(0), V[0]
    modo = conjuntos.TAPA.get(hid)
    if modo == "aire":
        return False
    if modo == "gorro":
        return r[1] > cen[1] + 0.02 and r[2] < cen[2] + 0.02 and c[1] > cen[1] - 0.05
    hid = hid.split("_")[0]
    if hid == "guerrero":
        return r[1] > cen[1] + 0.005 and r[2] < cen[2] + 0.03 and c[1] > cen[1] - 0.03
    if hid == "brujo":
        return c[1] > cen[1] + 0.105 or (c[2] > cen[2] - 0.05 and c[1] < cen[1] - 0.04 and abs(c[0]) < 0.05)
    if hid == "picaro":
        return r[2] > cen[2] - 0.045 and r[1] > cen[1] + 0.05
    return False


def malla_cuerpo(hid, D):
    """piel, ojos y pelo comparten textura: una sola llamada de dibujo"""
    C = D["C3"]
    T = np.concatenate([C.F[:, [0, 1, 2]], C.F[:, [0, 2, 3]]])
    U = np.concatenate([C.uv[:, [0, 1, 2]], C.uv[:, [0, 2, 3]]])
    ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])
    T, U = T[ok], U[ok]
    fi = np.load(os.path.join(AQUI, "cuerpos.npz"))[C.hid + "_interior"]
    X = C.X
    NN = C.normales(X)
    cub = np.zeros(len(C.X), int)
    for p in D["P"]:
        if hasattr(p, "cubre"):
            cub |= np.where(p.cubre, BIT[p.hueco], 0)
    ma = np.bitwise_and.reduce(cub[T], axis=1)
    W0 = np.zeros((len(C.X), D["total"]), "f")
    W0[:, : D["nb"]] = atuendo.gemelo(C.X, C.W, C.J)
    v = T.ravel()
    Vs, Ns = [X[v]], [NN[v]]
    Ts = [np.c_[U.reshape(-1, 2)[:, 0], 1 - U.reshape(-1, 2)[:, 1]]]
    Ws, Es, Ms = [W0[v]], [np.c_[np.ones(len(v), int), np.zeros(len(v), int), (fi[v] > 0) * 255, np.zeros(len(v), int)]], [ma]
    H = atuendo.HUESOS.index("head")
    # ojos
    for e in C.ojos:
        na, nr = 20, 12
        th = np.linspace(0, np.pi * 0.62, nr)
        an = np.linspace(0, 2 * np.pi, na + 1)
        S = np.stack([np.sin(th)[:, None] * np.cos(an)[None], np.sin(th)[:, None] * np.sin(an)[None], np.cos(th)[:, None] * np.ones(na + 1)[None]], -1)
        co = 1 + 0.045 * np.exp(-((th / 0.42) ** 4))[:, None, None]  # córnea
        i = np.arange((nr - 1) * (na + 1)).reshape(nr - 1, na + 1)[:, :-1].ravel()
        q = np.concatenate([np.stack([i, i + na + 1, i + na + 2], 1), np.stack([i, i + na + 2, i + 1], 1)])
        Q = (S * co).reshape(-1, 3)[q.ravel()]
        a = np.linalg.norm(np.cross(Q[1::3] - Q[::3], Q[2::3] - Q[::3]), axis=1) > 1e-9
        Q = Q.reshape(-1, 3, 3)[a].reshape(-1, 3)
        Vs.append(e[:3] + Q * e[3])
        Ns.append(Q / np.linalg.norm(Q, axis=1, keepdims=True))
        ox, oy, ol = piel.OJO
        Ts.append(np.c_[ox + ol * (Q[:, 0] * 0.5 + 0.5), oy + ol * (0.5 - Q[:, 1] * 0.5)])
        w = np.zeros((len(Q), D["total"]), "f")
        w[:, H] = 1
        Ws.append(w)
        Es.append(np.tile([8, 0, 0, 0], (len(Q), 1)))
        Ms.append(np.zeros(len(Q) // 3, int))
    # pelo
    pz, _ = pelo.pesar(D["mech"], D["cad_pelo"], C.J, base.BONES, D["nb"])
    M = piel.MECHA
    cen = C.ojos[:, :3].mean(0)
    for V, F, UV, t, si, sw in pz:
        N = np.zeros_like(V)
        fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        for k in range(3):
            np.add.at(N, F[:, k], fn)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
        # el pelo se ilumina como un volumen: mezcla con la dirección desde el cráneo
        r = V - [0, cen[1] - 0.02, cen[2] - 0.085]
        r /= np.linalg.norm(r, axis=1, keepdims=True)
        N = N * np.where((N * r).sum(1, keepdims=True) < -0.2, -1, 1) if len(V) == 0 else N
        N = N * 0.65 + r * 0.45
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        w = np.zeros((len(V), D["total"]), "f")
        for k in range(4):
            np.add.at(w, (np.arange(len(V)), si[:, k]), sw[:, k])
        v = F.ravel()
        Vs.append(V[v])
        Ns.append(N[v])
        Ts.append(np.c_[M[0] + M[2] * np.clip(UV[v, 0], 0, 1), M[1] + M[3] * np.clip(UV[v, 1], 0.01, 0.99)])
        Ws.append(w[v])
        Es.append(np.tile([6, 0, 0, 0], (len(v), 1)))
        Ms.append(np.full(len(F), BIT["cabeza"] if tapado(hid, V, cen) else 0))
    return soldar(*(np.concatenate(q) for q in (Vs, Ns, Ts, Ws, Es)), None, np.concatenate(Ms).astype("u1"))


def patas(C):
    """radio de muslo y pantorrilla ya vestidos: [cadera, rodilla, rodilla, tobillo]"""
    V, out = C.ropa(0.004), []
    for a, b in (("ul", "ll"), ("ll", "ft")):
        T, D = [], []
        for S, sg in (("L", 1), ("R", -1)):
            A, B = C.J[a + S], C.J[b + S]
            q = V[(V[:, 0] * sg > 0.01) & (np.abs(V[:, 0]) < 0.36) & (C.brazo < 0.1)]
            t = ((q - A) @ (B - A)) / ((B - A) @ (B - A))
            d = np.linalg.norm(q - A - t[:, None] * (B - A), axis=1)
            m = (t > 0.02) & (t < 1) & (d < 0.17)
            if a == "ul":  # la nalga no cuenta: al subir el muslo, lo que empuja es el frente
                m &= q[:, 2] - A[2] > -0.03
            T.append(t[m])
            D.append(d[m])
        T, D = np.concatenate(T), np.concatenate(D)
        c = np.linspace(0.08, 0.95, 9)
        r = [np.percentile(D[np.abs(T - k) < 0.06], 96) + 0.008 for k in c]
        k, n = np.polyfit(c, r, 1)
        out += [round(float(n), 4), round(float(n + k), 4)]
    out[1] = out[2] = round(max(out[1], out[2]) + 0.018, 4)  # la rodilla doblada sobresale
    return out


def espalda(C):
    """lo que sobresale la espalda ya vestida en cadera, pecho y cuello: la capa no baja de ahí"""
    V, out = C.ropa(0.006), []
    for b in ("hips", "chest", "neck"):
        J = C.J[b]
        q = V[(np.abs(V[:, 1] - J[1]) < 0.06) & (np.abs(V[:, 0]) < 0.12) & (C.brazo < 0.1) & (V[:, 2] < J[2])]
        out.append(round(float(np.percentile(J[2] - q[:, 2], 97)), 4))
    return out


def empacar(mallas):
    """los búferes de cada malla, cuantizados y seguidos, y la tabla que dice dónde está cada uno"""
    blob, meshes = b"", {}

    def poner(a):
        nonlocal blob
        blob += b"\0" * (-len(blob) % 4)
        o = len(blob)
        blob += a.tobytes()
        return o

    for g, m in mallas.items():
        lo, hi = m["V"].min(0), m["V"].max(0)
        n = len(m["V"])
        q = np.zeros((n, 4), "<u2")
        q[:, :3] = np.round((m["V"] - lo) / np.maximum(hi - lo, 1e-9) * 65535)
        nn = np.zeros((n, 4), "i1")
        nn[:, :3] = np.clip(np.round(m["N"] * 127), -127, 127)
        ex = np.zeros((n, 4), "u1")
        ex[:] = m["ex"]
        ancho = n > 65535
        meshes[g] = dict(
            n=n, t=len(m["F"]), lo=lo.round(6).tolist(), hi=hi.round(6).tolist(), w=int(ancho),
            p=poner(q), nor=poner(nn), uv=poner(np.clip(np.round(m["T"] * 65535), 0, 65535).astype("<u2")),
            si=poner(m["si"]), sw=poner(m["sw"]), ex=poner(ex), i=poner(m["F"].astype("<u4" if ancho else "<u2")),
            m=poner(m["m"]) if m["m"].any() else -1,
            cl=poner(np.round(np.clip(m["cl"], 0, 1) * 65535).astype("<u2")) if m.get("cl") is not None and m["cl"].any() else -1,
        )
    return blob, meshes


def escribir(cab, blob, ruta):
    cab = json.dumps(cab, separators=(",", ":")).encode()
    cab += b" " * (-(len(cab) + 8) % 4)
    datos = b"HGM1" + struct.pack("<I", len(cab)) + cab + blob
    with open(ruta, "wb") as f:
        f.write(gzip.compress(datos, 9, mtime=0))
    return len(datos), os.path.getsize(ruta)


def guardar(hid, mallas, D, ruta):
    C = D["C3"]
    blob, meshes = empacar(mallas)
    cad = [{**c, "pts": np.round(np.array(c["pts"]), 5).tolist()} for c in D["cadenas"]]
    tel = []
    for t in D.get("telas", []):
        si, sw = cuatro(t["W"])
        tel.append({**{k: v for k, v in t.items() if k not in ("W", "pts")}, "pts": np.round(t["pts"], 4).reshape(-1).tolist(), "si": si.ravel().tolist(), "sw": sw.ravel().tolist()})
    cab = dict(telas=tel, v=1, id=hid, rest={k: v.round(5).tolist() for k, v in C.J.items()}, ojos=C.ojos.round(5).tolist(), chains=cad, patas=patas(C), espalda=espalda(C), meshes=meshes)
    a, b = escribir(cab, blob, ruta)
    return {g: (m["n"], m["t"]) for g, m in meshes.items()}, a, b


def webp(img, ruta, lado, q):
    if img.shape[0] != lado:
        img = cv2.resize(img, (lado, lado), interpolation=cv2.INTER_AREA)
    cv2.imwrite(ruta, img, [cv2.IMWRITE_WEBP_QUALITY, q])


def hacer(hid, res=2048, carpeta="public/campeones", tmp="/tmp/horno", muestras=(5, 5, 4), pintar=True, cocer=True):
    os.makedirs(carpeta, exist_ok=True)
    os.makedirs(tmp, exist_ok=True)
    t0 = time.time()
    o, G, D = montar(hid)
    uv = hornear.desplegar(o, res, D)
    mallas = {"cuerpo": malla_cuerpo(hid, D), **malla_ropa(o, G, D, uv)}
    info, a, b = guardar(hid, mallas, D, os.path.join(carpeta, hid + ".bin"))
    print("   mallas", info, f"{a / 1e6:.2f} MB → {b / 1e6:.2f} MB")
    if cocer:
        materiales.grabar(o.data.materials, hornear.grabados(o, hornear.uvs(o), res, D))
        hornear.hornear(o, res, tmp, hid, muestras)
        for k, l, q in (("color", res, 84), ("normal", res, 88), ("orm", res // 2, 82)):
            im = cv2.imread(os.path.join(tmp, f"{hid}_{k}.png"))
            webp(im, os.path.join(carpeta, f"{hid}_ropa_{k[0]}.webp"), l, q)
    if pintar and hid not in conjuntos.TODOS:  # la piel es la misma en los tres conjuntos
        c, r, nm = piel.pintar(hid, res)
        for k, im, l, q in (("c", c, res, 86), ("n", nm, res, 88), ("o", r, res // 2, 82)):
            webp((np.clip(im, 0, 1)[..., ::-1] * 255 + 0.5).astype("u1"), os.path.join(carpeta, f"{hid}_piel_{k}.webp"), l, q)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(tmp, hid + ".blend")), compress=True, copy=True)
    print("OK", hid, f"{time.time() - t0:.0f}s")
    return o


if __name__ == "__main__":
    import argparse

    ap = argparse.ArgumentParser()
    ap.add_argument("heroes", nargs="+")
    ap.add_argument("--res", type=int, default=2048)
    ap.add_argument("--salida", default="public/campeones")
    ap.add_argument("--sin-horno", action="store_true")
    ap.add_argument("--sin-piel", action="store_true")
    ar = ap.parse_args()
    base.RAIZ = os.environ.get("HALLGRIM_RAIZ") or os.path.join(AQUI, "..", "..")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for h in base.HEROES if ar.heroes == ["todos"] else ar.heroes:
        hacer(h, ar.res, ar.salida, pintar=not ar.sin_piel, cocer=not ar.sin_horno)
