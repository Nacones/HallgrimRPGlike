"""Cuerpos humanos a partir de la malla base de MakeHuman (CC0): sexo, edad, músculo, peso y rasgos de cada campeón.

El resultado se ajusta hueso a hueso al esqueleto del juego, así que sirven todas las animaciones.
    HUMANO=/ruta/a/mpfb2/src/mpfb/data python3 tools/blender/humano.py
Guarda cuerpos.npz, que es lo que lee Blender.
"""

import gzip
import json
import os
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else ""
sys.path.insert(0, AQUI)
DATOS = os.environ.get("HUMANO", "")

# musculo, peso, edad, altura, proporcion: 0..1 (0.5 = promedio; edad 0.5 = joven, 1 = anciano). Más de 1 exagera.


def _dos(r, k):
    """rasgo que existe para cada lado"""
    d, n = r.split("/")
    return {f"{d}/{s}-{n}": k for s in "lr"}


FUERTE = {**_dos("arms/upperarm-muscle-incr", 0.75), **_dos("arms/upperarm-shoulder-muscle-incr", 0.8), **_dos("arms/lowerarm-muscle-incr", 0.7),
          **_dos("legs/upperleg-muscle-incr", 0.6), **_dos("legs/lowerleg-muscle-incr", 0.6), "torso/torso-muscle-pectoral-incr": 0.7, "torso/torso-muscle-dorsi-incr": 0.9,
          "torso/torso-vshape-incr": 0.5, "stomach/stomach-tone-incr": 1.0, "neck/neck-scale-horiz-incr": 0.35, "neck/neck-scale-depth-incr": 0.25}


def fuerza(k):
    return {r: v * k for r, v in FUERTE.items()}


FICHA = {
    "guerrero": dict(sexo="male", raza={"caucasian": 1}, musculo=1.12, peso=0.60, edad=0.60, altura=0.70, prop=0.9,
                     rasgos={**fuerza(1.0), "head/head-square": 0.2, "chin/chin-width-incr": 0.5, "chin/chin-prominent-incr": 0.3, "eyebrows/eyebrows-trans-down": 0.5, "eyebrows/eyebrows-trans-forward": 0.5,
                             "nose/nose-hump-incr": 0.4, "nose/nose-scale-horiz-incr": 0.25, **_dos("cheek/cheek-bones-incr", 0.4), **_dos("hands/hand-scale-incr", 0.2)}),
    "cazador": dict(sexo="female", raza={"caucasian": 1}, musculo=0.88, peso=0.38, edad=0.50, altura=0.62, prop=0.95,
                    rasgos={**fuerza(0.32), "head/head-diamond": 0.35, "nose/nose-scale-horiz-decr": 0.25, "nose/nose-point-up": 0.2, **_dos("cheek/cheek-bones-incr", 0.45), "breast/breast-volume-vert-down": 0.0}),
    "sacerdote": dict(sexo="male", raza={"african": 0.65, "caucasian": 0.35}, musculo=0.95, peso=0.70, edad=0.72, altura=0.70, prop=0.75,
                      rasgos={**fuerza(0.55), "head/head-oval": 0.4, "nose/nose-hump-incr": 0.35, "eyebrows/eyebrows-trans-forward": 0.3, **_dos("cheek/cheek-bones-incr", 0.4)}),
    "brujo": dict(sexo="male", raza={"asian": 0.55, "caucasian": 0.45}, musculo=0.95, peso=0.18, edad=0.70, altura=0.80, prop=0.8,
                  rasgos={**fuerza(0.25), "head/head-fat-decr": 0.7, "nose/nose-hump-incr": 0.8, "nose/nose-scale-depth-incr": 0.3, **_dos("cheek/cheek-bones-incr", 0.8), **_dos("cheek/cheek-volume-decr", 0.6), "eyebrows/eyebrows-trans-down": 0.3}),
    "picaro": dict(sexo="female", raza={"asian": 1}, musculo=0.98, peso=0.36, edad=0.50, altura=0.60, prop=0.95,
                   rasgos={**fuerza(0.28), "head/head-triangular": 0.25, "nose/nose-scale-horiz-decr": 0.2}),
    "mago": dict(sexo="female", raza={"caucasian": 0.85, "african": 0.15}, musculo=0.85, peso=0.42, edad=0.60, altura=0.66, prop=0.95,
                 rasgos={**fuerza(0.1), "nose/nose-greek-incr": 0.5, "head/head-oval": 0.4, **_dos("cheek/cheek-bones-incr", 0.6)}),
}

# hueso del juego: huesos de MakeHuman cuyo peso recoge
MAPA = {
    "hips": ["root", "pelvis", "spine05"], "spine": ["spine04", "spine03"], "chest": ["spine02", "spine01", "breast"],
    "neck": ["neck01", "neck02", "neck03"], "sh": ["clavicle", "shoulder01"], "ua": ["upperarm01", "upperarm02"],
    "la": ["lowerarm01", "lowerarm02"], "ha": ["wrist", "metacarpal"], "ul": ["upperleg01", "upperleg02"],
    "ll": ["lowerleg01", "lowerleg02"], "ft": ["foot", "toe"],
    "t": ["finger1"], "i": ["finger2"], "m": ["finger3"], "r": ["finger4"], "p": ["finger5"],
}


def objetivo(ruta):
    with gzip.open(os.path.join(DATOS, "targets", ruta + ".target.gz"), "rt") as f:
        q = [l.split() for l in f if l.strip() and l[0] != "#"]
    return np.array([int(a[0]) for a in q], int), np.array([[float(x) for x in a[1:4]] for a in q]).reshape(-1, 3)


def leer_base():
    V, T, F, FT, G, g = [], [], [], [], [], ""
    with open(os.path.join(DATOS, "3dobjs/base.obj")) as f:
        for l in f:
            q = l.split()
            if not q:
                continue
            if q[0] == "v":
                V.append([float(x) for x in q[1:4]])
            elif q[0] == "vt":
                T.append([float(x) for x in q[1:3]])
            elif q[0] == "g":
                g = q[1]
            elif q[0] == "f":
                c = [x.split("/") for x in q[1:]]
                F.append([int(x[0]) - 1 for x in c])
                FT.append([int(x[1]) - 1 for x in c])
                G.append(g)
    return np.array(V), np.array(T), F, FT, G


def forma(V, d):
    V = V.copy()

    def suma(ruta, k):
        if abs(k) > 1e-4:
            i, dv = objetivo(ruta)
            V[i] += dv * k

    s = d["sexo"]
    vieja = max(0, d["edad"] - 0.5) * 2
    edad = {"young": 1 - vieja, "old": vieja}

    def tres(x, n):
        a = max(0, x - 0.5) * 2
        b = max(0, 0.5 - x) * 2
        return {"max" + n: a, "min" + n: b, "average" + n: 1 - a - b}

    mu, pe = tres(d["musculo"], "muscle"), tres(d["peso"], "weight")
    for e, ke in edad.items():
        for r, kr in d["raza"].items():
            suma(f"macrodetails/{r}-{s}-{e}", ke * kr)
        for m, km in mu.items():
            for p, kp in pe.items():
                k = ke * km * kp
                suma(f"macrodetails/universal-{s}-{e}-{m}-{p}", k)
                h = d["altura"]
                suma(f"macrodetails/height/{s}-{e}-{m}-{p}-{'max' if h > 0.5 else 'min'}height", k * abs(h - 0.5) * 2)
                suma(f"macrodetails/proportions/{s}-{e}-{m}-{p}-{'ideal' if d['prop'] > 0.5 else 'uncommon'}proportions", k * abs(d["prop"] - 0.5) * 2)
    for r, k in d.get("rasgos", {}).items():
        if os.path.exists(os.path.join(DATOS, "targets", r + ".target.gz")):
            suma(r, k)
        else:
            print("   sin rasgo", r)
    return V


def articulaciones(V, F, G, rig):
    """centro de cada cubo de articulación"""
    cubo = {}
    for f, g in zip(F, G):
        if g.startswith("joint-"):
            cubo.setdefault(g, set()).update(f)
    cen = {g: V[sorted(i)].mean(0) for g, i in cubo.items()}

    def punto(q):
        e = q["strategy"]
        if e == "CUBE":
            return cen[q["cube_name"]]
        if e == "VERTEX":
            return V[q["vertex_index"]]
        return V[q["vertex_indices"]].mean(0)

    return {b: (punto(v["head"]), punto(v["tail"])) for b, v in rig.items()}


def pesos(n, rig, W):
    """14 mil vértices × huesos del juego"""
    import base

    dedos = [f"{f}{k}{s}" for s in "RL" for f in "imrpt" for k in "123"]
    HB = [x for s in "RL" for x in ["fw" + s] + [f"{f}{k}{s}" for f in "imrpt" for k in "123"]]
    nombres = base.BONES + HB
    out = np.zeros((n, len(nombres)))
    cabeza = {b for b in rig}
    for hueso, lista in W["weights"].items():
        lado = {".L": "L", ".R": "R"}.get(hueso[-2:], "")
        b = hueso[:-2] if lado else hueso
        dst = None
        if b.startswith("finger"):
            f, k = b[6], b[8]
            dst = {"1": "t", "2": "i", "3": "m", "4": "r", "5": "p"}[f] + k + lado
        else:
            for k, v in MAPA.items():
                if len(k) == 1:
                    continue
                if any(b.startswith(x) for x in v):
                    dst = k + (lado if k in ("sh", "ua", "la", "ha", "ul", "ll", "ft") else "")
                    break
        dst = dst or "head"
        q = np.array(lista)
        if len(q):
            out[q[:, 0].astype(int), nombres.index(dst)] += q[:, 1]
    assert set(dedos) <= set(nombres) and cabeza
    return nombres, out / np.maximum(out.sum(1, keepdims=True), 1e-9)


# ───── postura: del reposo de MakeHuman al del juego (brazos rectos a 45°)


def _quat(R):
    from scipy.spatial.transform import Rotation as Ro

    return Ro.from_matrix(R).as_quat()


def _marco(eje, lado):
    """base ortonormal con x a lo largo del hueso y z lo más parecido a `lado`"""
    x = eje / np.linalg.norm(eje)
    z = lado - x * (lado @ x)
    z /= np.linalg.norm(z)
    return np.stack([x, np.cross(z, x), z], 1)


def dq_mezcla(V, W, Q, T0, T1, S):
    """piel con cuaterniones duales: Q giro, T0 origen, T1 destino, S estiramiento a lo largo del hueso (eje, factor)"""
    from scipy.spatial.transform import Rotation as Ro

    n = len(V)
    qr = np.zeros((n, 4))
    qd = np.zeros((n, 4))
    des = np.zeros((n, 3))
    ref = Q[W.argmax(1)]

    def mul(a, b):
        ax, ay, az, aw = a.T
        bx, by, bz, bw = b.T
        return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], 1)

    for b in range(W.shape[1]):
        w = W[:, b]
        m = w > 1e-4
        if not m.any():
            continue
        q = np.broadcast_to(Q[b], (m.sum(), 4)).copy()
        q[(q * ref[m]).sum(1) < 0] *= -1
        # estiramiento propio antes de girar
        eje, k = S[b]
        d = V[m] - T0[b]
        des[m] += w[m, None] * (d @ eje)[:, None] * eje * (k - 1)
        t = T1[b] - Ro.from_quat(Q[b]).apply(T0[b])
        qt = np.c_[np.broadcast_to(t, (m.sum(), 3)), np.zeros(m.sum())]
        qr[m] += w[m, None] * q
        qd[m] += w[m, None] * mul(qt, q) * 0.5
    l = np.linalg.norm(qr, axis=1, keepdims=True)
    qr, qd = qr / l, qd / l
    con = qr * [-1, -1, -1, 1]
    t = 2 * mul(qd, con)[:, :3]
    return Ro.from_quat(qr).apply(V + des) + t


def ajustar(V, J, nombres, W, viejo):
    """devuelve los vértices en el reposo del juego y el esqueleto nuevo, con las proporciones del cuerpo real"""
    k = viejo["uaL"][1] * 0.985 / (J["upperarm01.L"][0][1] - V[:, 1].min())
    y0 = V[:, 1].min()
    z0 = J["upperleg01.L"][0][2]
    P = lambda p: (np.asarray(p) - [0, y0, z0]) * k
    V = P(V)
    H = {b: P(v[0]) for b, v in J.items()}
    C = {b: P(v[1]) for b, v in J.items()}
    N = {}
    ul = H["upperleg01.L"]
    N["hips"] = [0, ul[1] + 0.05, 0]
    N["neck"] = [0, H["neck01"][1] - 0.012, H["neck01"][2] - 0.004]
    N["head"] = [0, H["head"][1] - 0.02, H["head"][2] - 0.012]
    N["spine"] = [0, N["hips"][1] + 0.12 * k * 1.06, 0]
    N["chest"] = [0, N["hips"][1] + (N["neck"][1] - N["hips"][1]) * 0.54, 0]
    ua = H["upperarm01.L"]
    N["uaL"] = [ua[0], ua[1], ua[2] * 0.4 - 0.004]
    N["shL"] = [0.06, N["uaL"][1] + 0.005, 0]
    d = np.array([1, -1, -0.03]) / np.linalg.norm([1, -1, -0.03])
    la, ha = H["lowerarm01.L"], H["wrist.L"]
    N["laL"] = N["uaL"] + d * np.linalg.norm(la - ua)
    d2 = np.array([1, -1, 0.09]) / np.linalg.norm([1, -1, 0.09])
    N["haL"] = N["laL"] + d2 * np.linalg.norm(ha - la)
    N["ulL"], N["llL"], N["ftL"] = [ul[0], ul[1], 0], H["lowerleg01.L"], H["foot.L"]
    dh = np.array(N["haL"]) - viejo["haL"]
    esc = {}
    for f in "imrpt":
        for q in "123":
            N[f"{f}{q}L"] = np.array(viejo[f"{f}{q}L"]) + dh
    N["fwL"] = np.array(N["laL"]) * 0.5 + np.array(N["haL"]) * 0.5
    for b in list(N):
        N[b] = np.array(N[b], float)
        if b[-1] == "L":
            N[b[:-1] + "R"] = N[b] * [-1, 1, 1]
    n = len(nombres)
    Q = np.tile([0.0, 0, 0, 1], (n, 1))
    T0, T1 = np.zeros((n, 3)), np.zeros((n, 3))
    S = [(np.array([1.0, 0, 0]), 1.0)] * n
    mh = {"ua": "upperarm01", "la": "lowerarm01", "ha": "wrist"}
    ded = dict(zip("timrp", "12345"))
    # peso del antebrazo repartido: el giro de la mano entra poco a poco
    for s in "LR":
        sg = 1 if s == "L" else -1
        h = lambda b: H[f"{b}.{s}"]
        i = nombres.index
        eje_n = np.array([0, 0, 1.0])
        # brazo y antebrazo: el codo mira atrás en los dos reposos
        pares = [("ua" + s, h("upperarm01"), h("lowerarm01"), N["ua" + s], N["la" + s]), ("la" + s, h("lowerarm01"), h("wrist"), N["la" + s], N["ha" + s])]
        codo = np.cross(h("lowerarm01") - h("upperarm01"), h("wrist") - h("lowerarm01"))
        arriba = np.cross(N["la" + s] - N["ua" + s], N["ha" + s] - N["la" + s])
        for b, a0, a1, b0, b1 in pares:
            R = _marco(b1 - b0, arriba) @ _marco(a1 - a0, codo).T
            Q[i(b)], T0[i(b)], T1[i(b)] = _quat(R), a0, b0
            e = (a1 - a0) / np.linalg.norm(a1 - a0)
            S[i(b)] = (e, np.linalg.norm(b1 - b0) / np.linalg.norm(a1 - a0))
        # mano: el eje de los nudillos manda
        nud0 = h("finger2-1") - h("finger5-1")
        nud1 = N["i1" + s] - N["p1" + s]
        R = _marco(N["m1" + s] - N["ha" + s], nud1) @ _marco(h("finger3-1") - h("wrist"), nud0).T
        Q[i("ha" + s)], T0[i("ha" + s)], T1[i("ha" + s)] = _quat(R), h("wrist"), N["ha" + s]
        for f, nn in ded.items():
            for q in "123":
                b = f"{f}{q}{s}"
                a0 = h(f"finger{nn}-{q}")
                a1 = h(f"finger{nn}-{int(q) + 1}") if q != "3" else C[f"finger{nn}-3.{s}"]
                b0 = N[b]
                b1 = N[f"{f}{int(q) + 1}{s}"] if q != "3" else b0 + (b0 - N[f"{f}2{s}"]) * np.linalg.norm(a1 - a0) / max(np.linalg.norm(a0 - h(f"finger{nn}-2")), 1e-6)
                R = _marco(b1 - b0, nud1 if f != "t" else np.cross(nud1, N["m1" + s] - N["ha" + s])) @ _marco(a1 - a0, nud0 if f != "t" else np.cross(nud0, h("finger3-1") - h("wrist"))).T
                Q[i(b)], T0[i(b)], T1[i(b)] = _quat(R), a0, b0
                S[i(b)] = ((a1 - a0) / np.linalg.norm(a1 - a0), np.linalg.norm(b1 - b0) / np.linalg.norm(a1 - a0))
        # gemelo del antebrazo a medio giro
        from scipy.spatial.transform import Rotation as Ro, Slerp

        a, b_ = Ro.from_quat(Q[i("la" + s)]), Ro.from_quat(Q[i("ha" + s)])
        rel = (a.inv() * b_).as_rotvec()
        e0 = (h("wrist") - h("lowerarm01")) / np.linalg.norm(h("wrist") - h("lowerarm01"))
        tw = Ro.from_rotvec(e0 * (rel @ e0))
        Q[i("fw" + s)] = (a * tw).as_quat()
        T0[i("fw" + s)], T1[i("fw" + s)], S[i("fw" + s)] = h("lowerarm01"), N["la" + s], S[i("la" + s)]
        t = np.clip(((V - h("lowerarm01")) @ e0 / np.linalg.norm(h("wrist") - h("lowerarm01")) - 0.05) / 0.9, 0, 1)
        W[:, i("fw" + s)] = W[:, i("la" + s)] * t
        W[:, i("la" + s)] *= 1 - t
        _ = (sg, eje_n, Slerp, esc, mh)
        # hombro: acompaña al brazo la mitad para que la axila no se pliegue
        b = i("sh" + s)
        T0[b], T1[b] = h("upperarm01"), N["ua" + s]
    X = dq_mezcla(V, W, Q, T0, T1, S)
    # el juego vuelve a repartir antebrazo y gemelo al cargar: aquí se guardan juntos
    for s in "LR":
        W[:, nombres.index("la" + s)] += W[:, nombres.index("fw" + s)]
        W[:, nombres.index("fw" + s)] = 0
    return X, N, k


def definir(X, caras, W, nombres, k):
    """marca los músculos: exagera lo que sobresale de la forma suavizada"""
    import scipy.sparse as sp

    n = len(X)
    a = np.concatenate([caras[:, [i, (i + 1) % 4]] for i in range(4)])
    a = a[a[:, 0] != a[:, 1]]
    A = sp.coo_matrix((np.ones(len(a) * 2), (np.r_[a[:, 0], a[:, 1]], np.r_[a[:, 1], a[:, 0]])), (n, n)).tocsr()
    A.data[:] = 1
    A = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    S = X.copy()
    for _ in range(14):
        S = S * 0.4 + (A @ S) * 0.6
    q = lambda *b: W[:, [nombres.index(i) for i in b]].sum(1)
    m = q("hips", "spine", "chest", "shR", "shL", "uaR", "uaL", "laR", "laL", "ulR", "ulL", "llR", "llL", "fwR", "fwL")
    for _ in range(6):
        m = A @ m
    return X + (X - S) * (np.clip(m, 0, 1) ** 2 * k)[:, None], A


def interior(X, A, N, mujer):
    """taparrabos (y banda en el pecho): la superficie se alisa y se separa de la piel, y así va en la malla.
    Devuelve también la distancia al borde de la tela, en metros (positiva dentro)"""
    y, x = X[:, 1], np.abs(X[:, 0])
    ul, ca, ch = N["ulL"], N["hips"], N["chest"]
    caida = np.where(X[:, 2] > -0.02, 0.62, 0.40)
    ingle = ul[1] - 0.085 + caida * np.maximum(0, x - 0.018)
    f = np.minimum(ca[1] + 0.045 - y, y - np.minimum(ingle, ca[1] + 0.012))
    f = np.where(x > 0.26, -0.05, f)
    if mujer:
        g = np.minimum(N["shL"][1] - 0.112 - 0.02 * np.cos(x * 22) - y, y - (ch[1] - 0.085))
        f = np.maximum(f, np.where(x < N["uaL"][0] * 0.98, g, -0.05))
    m = np.clip(f / 0.012 + 0.5, 0, 1)
    S = X.copy()
    for _ in range(26):
        S = S * (1 - 0.6 * m[:, None]) + (A @ S) * 0.6 * m[:, None]
    # hacia fuera desde el eje del cuerpo, sin hundir nada
    d = S * [1, 0, 1]
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
    X2 = X + (S - X) * m[:, None]
    hund = np.maximum(0, ((X - X2) * d).sum(1)) * (0.55 if mujer else 0.4)
    for _ in range(3):
        hund = A @ hund
    return X2 + d * (0.0045 * m + hund * m)[:, None], f


REGIONES = ("face ears lips eyelids fingernails toenails aureolae inside-mouth".split())


def mascaras(T, FT, F, n):
    """zonas de la piel por vértice, leídas de las máscaras de MakeHuman"""
    from PIL import Image

    uv = np.zeros((n, 2))
    for f, t in zip(F, FT):
        uv[f] = T[t]
    out = {}
    for r in REGIONES:
        im = np.asarray(Image.open(os.path.join(DATOS, "textures", f"mpfb_{r}.jpg")).convert("L"), float) / 255
        x = np.clip((uv[:, 0] * im.shape[1]).astype(int), 0, im.shape[1] - 1)
        y = np.clip(((1 - uv[:, 1]) * im.shape[0]).astype(int), 0, im.shape[0] - 1)
        out[r] = im[y, x]
    return out


if __name__ == "__main__":
    import base
    import sombra

    base.RAIZ = os.path.join(AQUI, "..", "..")
    V0, T, F, FT, G = leer_base()
    NP = 13380
    rig = json.load(open(os.path.join(DATOS, "rigs/standard/rig.default.json")))
    pes = json.load(open(os.path.join(DATOS, "rigs/standard/weights.default.json")))
    pf = [i for i, f in enumerate(F) if max(f) < NP]
    caras = np.array([F[i] if len(F[i]) == 4 else F[i] + F[i][-1:] for i in pf])
    uvc = np.array([[T[t] for t in (FT[i] if len(FT[i]) == 4 else FT[i] + FT[i][-1:])] for i in pf])
    out = dict(caras=caras.astype("<u2"), uv=uvc.astype("<f4"))
    reg = mascaras(T, [FT[i] for i in pf], [F[i] for i in pf], NP)
    for r, m in reg.items():
        out["reg_" + r] = (m * 255).astype("u1")
    huesos = {}
    for h, d in FICHA.items():
        V = forma(V0, d) * 0.1
        J = articulaciones(V, F, G, rig)
        nombres, W = pesos(len(V0), rig, pes)
        ojos = [np.unique([i for f, g in zip(F, G) if g == f"helper-{s}-eye" for i in f]) for s in "lr"]
        W = W[:NP]
        X, N, k = ajustar(V[:NP], J, nombres, W, base.heroe(h)["rest"])
        X, A = definir(X, caras, W, nombres, {"guerrero": 0.75, "brujo": 0.8, "sacerdote": 0.5, "cazador": 0.45, "picaro": 0.4, "mago": 0.15}[h])
        X, m = interior(X, A, N, d["sexo"] == "female")
        out[h + "_interior"] = m.astype("<f4")
        out[h + "_ao"] = (np.clip(sombra.vertices(X, caras), 0, 1) * 255).astype("u1")
        o4 = np.argsort(-W, axis=1)[:, :4]
        w4 = np.take_along_axis(W, o4, 1)
        w4 /= w4.sum(1, keepdims=True)
        y0, z0 = V[:NP, 1].min(), J["upperleg01.L"][0][2]
        oj = []
        for q in ojos:
            e = (V[q] - [0, y0, z0]) * k
            c = (e.max(0) + e.min(0)) / 2
            oj.append([*c, np.ptp(e, axis=0).max() / 2])
        out[h + "_v"], out[h + "_i"], out[h + "_w"], out[h + "_ojos"] = X.astype("<f4"), o4.astype("u1"), (w4 * 255).round().astype("u1"), np.array(oj, "<f4")
        huesos[h] = {b: [round(float(x), 5) for x in v] for b, v in N.items() if b[:2] != "zz"}
        print(h, "alto %.3f" % np.ptp(X[:, 1]), "escala %.3f" % k, {b: np.round(N[b], 3).tolist() for b in ("hips", "neck", "head", "uaL", "laL", "haL", "ulL", "llL", "ftL")})
    np.savez_compressed(os.path.join(AQUI, "cuerpos.npz"), **out)
    json.dump(huesos, open(os.path.join(AQUI, "huesos.json"), "w"), separators=(",", ":"))
