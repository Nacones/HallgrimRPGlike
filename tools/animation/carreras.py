"""Pasa las animaciones del usuario (GLB con esqueleto de 53 huesos en T, sin girar) al juego.

    python3 tools/animation/carreras.py CARPETA   → src/data/carreras-data.js y src/data/capturas-data.js
Las carreras van a los canales de pose de src/characters/rig.js; los golpes, a giros y manos vistas desde el pecho, que
src/characters/captures.js adapta al cuerpo, el arma y los tiempos de cada héroe.
Además de los canales, guarda los brazos vistos desde el pecho: así acompañan a un tronco inclinado y a cualquier arma.
"""

import base64
import json
import os
import struct
import sys

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial.transform import Rotation as R

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from mocap_lib import ARM, LEG, N, OFF, REST, euler, unit

PH = 32
# nombre en el juego: (archivo, ciclos que trae)
CARRERAS = {"sprint": ("hunched-sprint-loop", 4), "sombra": ("frenzied-dash-loop", 1)}


def leer(ruta):
    b = open(ruta, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20 : 20 + n])
    B = b[28 + n :]

    def acc(i):
        a = j["accessors"][i]
        v = j["bufferViews"][a["bufferView"]]
        k = dict(SCALAR=1, VEC3=3, VEC4=4)[a["type"]]
        o = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(B, "<f4", a["count"] * k, o).reshape(-1, k).astype(float)

    nodos = [x for x in j["nodes"] if "mesh" not in x]
    todos = j["nodes"]
    padre = {todos[c]["name"]: x["name"] for x in todos for c in x.get("children", [])}
    A = j["animations"][0]
    nf = max(j["accessors"][s["input"]]["count"] for s in A["samplers"])
    dur = max(j["accessors"][s["input"]]["max"][0] for s in A["samplers"])
    t = {x["name"]: np.tile(np.array(x.get("translation", [0, 0, 0]), float), (nf, 1)) for x in nodos}
    q = {x["name"]: np.tile([0, 0, 0, 1.0], (nf, 1)) for x in nodos}
    reposo = {}
    for x in nodos:
        reposo[x["name"]] = t[x["name"]][0].copy() + (reposo[padre[x["name"]]] if x["name"] in padre else 0)
    for c in A["channels"]:
        v = acc(A["samplers"][c["sampler"]]["output"])
        (t if c["target"]["path"] == "translation" else q)[todos[c["target"]["node"]]["name"]][:] = v
    P, G = {}, {}
    for x in nodos:
        k = x["name"]
        r = R.from_quat(q[k])
        P[k], G[k] = (t[k], r) if k not in padre else (P[padre[k]] + G[padre[k]].apply(t[k]), G[padre[k]] * r)
    return P, G, reposo, dur, nf


def ciclo(ruta, vueltas):
    P, G, T, dur, nf = leer(ruta)
    m = lambda a, b: np.linalg.norm(T[a] - T[b])
    ks = LEG / (m("muslo.L", "pierna.L") + m("pierna.L", "pie.L"))
    ka = ARM / (m("brazo.L", "antebrazo.L") + m("antebrazo.L", "mano.L"))
    s = np.linspace(0, 1, nf)
    avance = P["raiz"][-1, 2] - P["raiz"][0, 2]
    # quita el viaje: queda la carrera en el sitio
    o = np.zeros((nf, 3))
    hj = (P["muslo.L"] + P["muslo.R"]) / 2
    o[:, 2] = s * avance
    o[:, [0, 2]] += (hj - o)[:-1, [0, 2]].mean(0)
    tobillo = T["pie.L"][1]
    o[:, 1] = tobillo
    X = lambda k: (P[k] - o) * ks
    V = np.zeros((nf, N))
    B = np.zeros((nf, 12))

    def pon(k, v):
        V[:, OFF[k] : OFF[k] + v.shape[1]] = v

    H, C = G["cadera"], G["pecho"]
    hips = (X("muslo.L") + X("muslo.R")) / 2 + [0, 0.09, 0] + H.apply([0, 0.05, 0])
    pon("hip", hips - REST["hips"])
    pon("hipR", euler(H))
    # la columna conserva su curva: el tramo bajo y el alto giran lo que giran los suyos
    S = G["columna2"]
    pon("spR", euler(H.inv() * S))
    pon("chR", euler(S.inv() * C))
    pon("hdR", euler(C.inv() * G["cabeza"]))
    ch = hips + H.apply(REST["spine"] - REST["hips"]) + S.apply(REST["chest"] - REST["spine"])
    for z, e, i in (("R", "R", 0), ("L", "L", 1)):
        w = (P["mano." + e] - P["brazo." + e]) * ka
        el = (P["antebrazo." + e] - P["brazo." + e]) * ka
        u = unit(w)
        codo = unit(el - u * (el * u).sum(1)[:, None])
        pon("h" + z, ch + C.apply(REST["ua" + z] - REST["chest"]) + w)
        pon("e" + z, codo)
        g = -1 if z == "R" else 1
        pon("d" + z, unit(G["mano." + e].apply([g * 0.36, 0, 0.93])))
        B[:, i * 6 : i * 6 + 3] = C.inv().apply(w)
        B[:, i * 6 + 3 : i * 6 + 6] = C.inv().apply(codo)
        pie = G["pie." + e]
        f, lt = pie.apply([0, 0, 1]), pie.apply([1, 0, 0])
        a = X("pie." + e)
        pon("f" + z, np.c_[a[:, 0], np.maximum(a[:, 1], 0), a[:, 2]])
        pon("a" + z, np.c_[np.unwrap(np.arctan2(-f[:, 1], np.hypot(f[:, 0], f[:, 2]) * np.sign(pie.apply([0, 1, 0])[:, 1] + 0.35))), np.clip(np.arctan2(-lt[:, 2], lt[:, 0]), -0.5, 0.5)])
        pon("k" + z, unit(G["muslo." + e].apply([0, 0, 1])))
    pon("sN", G["antebrazo.L"].apply([0, 1, 0]))
    # las vueltas que trae se promedian y se cierran
    D = np.c_[V, B][:-1]
    n = len(D) // vueltas
    D = D[: n * vueltas].reshape(vueltas, n, -1).mean(0)
    fino = np.stack([np.interp(np.arange(PH * 8) / (PH * 8) * n, np.arange(n + 1), np.r_[c, c[:1]]) for c in D.T], 1)
    fino = gaussian_filter1d(fino, 5, axis=0, mode="wrap")
    T_ = dur / vueltas
    if avance > 1:
        L = avance * ks
    else:  # corre en el sitio: la zancada es lo que recorre el pie apoyado
        v = []
        for z in "RL":
            fy, fz = fino[:, OFF["f" + z] + 1], fino[:, OFF["f" + z] + 2]
            d = (np.roll(fz, -1) - np.roll(fz, 1)) / 2 * PH * 8 / T_
            v.append(-np.median(d[fy < fy.min() + 0.05]))
        L = np.mean(v) * T_
    return fino, L, T_


# golpes: nombre en el juego → archivo
GOLPES = {
    "salto_giro": "charged-spinning-attack",
    "voltereta": "diving-roll-into-a-run-4",
    "salto_sismo": "leaping-ground-slam",
    "estocada_baja": "low-lunging-strike-2",
    "patada_giro": "spinning-side-kick-6",
    "tajo_diagonal": "stepping-diagonal-chop",
    "gancho": "turning-lunge-punch-combo",
}
# cuerpo de los campeones: pierna y cadera en reposo
PIERNA = 1.083


def golpe(ruta):
    """por fotograma: cadera(3) y giros de cadera, espalda, pecho y cabeza(4×4); por lado, brazo, codo, arma y antebrazo desde el pecho(3×4), pie(3), cabeceo, giro y rodilla(3)"""
    P, G, T, dur, nf = leer(ruta)
    k = PIERNA / T["cadera"][1]
    H, S, C = G["cadera"], G["columna2"], G["pecho"]
    i0 = P["raiz"][0] * [1, 0, 1]

    def quat(r):
        q = r.as_quat().copy()
        for i in range(1, nf):
            if q[i] @ q[i - 1] < 0:
                q[i] *= -1
        return q

    F = [(P["cadera"] - T["cadera"] - i0) * k, quat(H), quat(H.inv() * S), quat(S.inv() * C), quat(C.inv() * G["cabeza"])]
    largo = np.linalg.norm(T["brazo.R"] - T["antebrazo.R"]) + np.linalg.norm(T["antebrazo.R"] - T["mano.R"])
    for e in "RL":
        g = -1 if e == "R" else 1
        w = (P["mano." + e] - P["brazo." + e]) / largo
        el = (P["antebrazo." + e] - P["brazo." + e]) / largo
        u = unit(w)
        codo = unit(el - u * (el * u).sum(1)[:, None])
        pie = G["pie." + e]
        f, up = pie.apply([0, 0, 1]), pie.apply([0, 1, 0])
        # cabeceo y giro respecto del rumbo de la cadera: no saltan aunque el cuerpo dé vueltas
        F += [
            C.inv().apply(w),
            C.inv().apply(codo),
            C.inv().apply(G["mano." + e].apply([g * 0.3, 0, 0.95])),
            C.inv().apply(G["antebrazo." + e].apply([0, 1, 0])),
            (P["pie." + e] - T["pie." + e] * [0, 1, 0] - i0) * k,
            quat(pie),
            G["muslo." + e].apply([0, 0, 1]),
        ]
    # redondea los latigazos de un solo fotograma
    return gaussian_filter1d(np.concatenate(F, 1), 0.75, axis=0, mode="nearest"), dur


def empaca(V):
    lo, hi = V.min(0), V.max(0)
    r = np.maximum(hi - lo, 1e-5)
    q = np.round((V - lo) / r * 65535).astype("<u2")
    return dict(n=len(V), lo=[round(float(x), 4) for x in lo], hi=[round(float(x), 4) for x in lo + r], q=base64.b64encode(q.T.tobytes()).decode())


def capturada():
    """la carrera que ya usa el juego: marca en qué instante del ciclo pisa cada pie"""
    s = open(os.path.join(AQUI, "../../src/data/mocap-data.js")).read()
    c = json.JSONDecoder().raw_decode(s, s.index("{"))[0]["cycles"]["run"]
    q = np.frombuffer(base64.b64decode(c["q"]), "<u2").reshape(N, -1).T
    return np.array(c["lo"]) + q / 65535 * (np.array(c["hi"]) - np.array(c["lo"]))


if __name__ == "__main__":
    ref = capturada()
    cols = [OFF["fR"] + 1, OFF["fR"] + 2, OFF["fL"] + 1, OFF["fL"] + 2]
    nor = lambda A: (A - A.mean(0)) / A.std(0)
    out = {}
    for k, (f, vueltas) in CARRERAS.items():
        V, L, T_ = ciclo(os.path.join(sys.argv[1], f + ".glb"), vueltas)
        p = [(nor(np.roll(V, -i, 0)[::8][:, cols]) * nor(ref[:, cols])).mean() for i in range(len(V))]
        V = np.roll(V, -int(np.argmax(p)), 0)[::8]
        out[k] = dict(empaca(V[:, :N]), L=round(float(L), 4), T=round(float(T_), 4), arms=np.round(V[:, N:], 3).ravel().tolist())
        g = lambda c, i=0: V[:, OFF[c] + i]
        print(k, "zancada %.2f m  T %.2f s  v %.1f m/s  encaje %.2f" % (L, T_, L / T_, max(p)), "cadera y %.2f..%.2f" % (g("hip", 1).min(), g("hip", 1).max()), "inclina", np.round([g("hipR").mean(), g("spR").mean(), g("chR").mean()], 2), "pie y", g("fR", 1).min().round(3), g("fL", 1).min().round(3), "cabeceo", g("aR").min().round(2), g("aR").max().round(2))
    dst = os.path.join(AQUI, "../../src/data/carreras-data.js")
    with open(dst, "w") as f:
        f.write("// Carreras del usuario (hunched-sprint-loop y frenzied-dash-loop). Generado por tools/animation/carreras.py. Canales = pose de rig.js; arms = mano y codo de cada lado vistos desde el pecho.\nexport const CARRERAS=" + json.dumps(out, separators=(",", ":")) + ";\n")
    print(os.path.getsize(dst) // 1024, "KB")
    out = {}
    for k, f in GOLPES.items():
        V, dur = golpe(os.path.join(sys.argv[1], f + ".glb"))
        out[k] = dict(empaca(V), dur=round(float(dur), 4), w=V.shape[1])
    dst = os.path.join(AQUI, "../../src/data/capturas-data.js")
    with open(dst, "w") as f:
        f.write("// Golpes del usuario. Generado por tools/animation/carreras.py. Los lee src/characters/captures.js.\nexport const CAPTURAS=" + json.dumps(out, separators=(",", ":")) + ";\n")
    print(os.path.getsize(dst) // 1024, "KB", list(out))
