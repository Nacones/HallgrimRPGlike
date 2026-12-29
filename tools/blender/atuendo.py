"""Ítems de cada campeón, por hueco: prendas que nacen del propio cuerpo, telas con cadenas y piezas mitológicas ajustadas.

Cada ítem es una lista de Piezas con pesos propios (p.W) y su hueco (p.hueco).
"""

import json
import os

import numpy as np
import scipy.sparse as sp
from scipy.spatial import cKDTree

import base
import heroes
from nucleo import ruido
from piezas import TAU, Pieza, anillo, extruir, lamina, torno, tubo, unit

AQUI = os.path.dirname(os.path.abspath(__file__))
HB = [x for s in "RL" for x in ["fw" + s] + [f"{f}{k}{s}" for f in "imrpt" for k in "123"]]
HUESOS = base.BONES + HB
MUJERES = ("cazador", "picaro", "mago")
HUECOS = ["cabeza", "torso", "manos", "cintura", "pies", "manto"]


def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Cuerpo:
    """el cuerpo humano de un campeón con las medidas que usan las prendas"""

    def __init__(s, hid):
        z = np.load(os.path.join(AQUI, "cuerpos.npz"))
        s.hid, s.X, s.F = hid, z[hid + "_v"].astype(float), z["caras"].astype(int)
        s.uv, s.ojos, s.ao = z["uv"].astype(float), z[hid + "_ojos"].astype(float), z[hid + "_ao"]
        s.J = {k: np.array(v) for k, v in json.load(open(os.path.join(AQUI, "huesos.json")))[hid].items()}
        n = len(s.X)
        s.W = np.zeros((n, len(HUESOS)))
        for k in range(4):
            np.add.at(s.W, (np.arange(n), z[hid + "_i"][:, k]), z[hid + "_w"][:, k] / 255)
        s.W /= s.W.sum(1, keepdims=True)
        a = np.concatenate([s.F[:, [i, (i + 1) % 4]] for i in range(4)])
        a = a[a[:, 0] != a[:, 1]]
        A = sp.coo_matrix((np.ones(len(a) * 2), (np.r_[a[:, 0], a[:, 1]], np.r_[a[:, 1], a[:, 0]])), (n, n)).tocsr()
        A.data[:] = 1
        s.A0 = A
        s.A = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
        if hid in MUJERES:
            # la venda del pecho es lisa: sin relieve del cuerpo debajo
            m = (np.clip(z[hid + "_interior"] / 0.02 + 0.6, 0, 1) * (s.X[:, 1] > s.J["spine"][1] + 0.03))[:, None]
            for _ in range(60):
                s.X = s.X + (s.A @ s.X - s.X) * 0.6 * m
            s.X = s.X + s.normales(s.X) * 0.006 * m
            la = np.asarray((s.A0.multiply(1.0)).sum(1)).ravel() * 0
            g = s.A0.tocoo()
            np.add.at(la, g.row, np.linalg.norm(z[hid + "_v"][g.row] - z[hid + "_v"][g.col], axis=1))
            la /= np.maximum(np.asarray(s.A0.sum(1)).ravel(), 1)
            s.liso = np.zeros(n, bool)
            for sg in (1, -1):
                q = (z[hid + "_interior"] > 0) & (s.X[:, 1] > s.J["spine"][1] + 0.05) & (s.X[:, 0] * sg > 0.03) & (s.X[:, 2] > 0.02)
                k = np.nonzero(q)[0][la[q].argmin()]
                s.liso |= np.linalg.norm(z[hid + "_v"] - z[hid + "_v"][k], axis=1) < 0.036
            s.X = s.planchar(s.X)
        s.N = s.normales(s.X)
        s.k = cKDTree(s.X)
        s.grosor = np.zeros(n)  # metros de ropa que ya hay puesta en cada punto
        # coordenada del brazo: 0 hombro, 1 codo, 2 muñeca, 3 punta de los dedos; negativa en el tronco
        s.brazo = np.full(n, -9.0)
        s.lado = np.where(s.X[:, 0] > 0, 1, -1)
        for S, sg in (("L", 1), ("R", -1)):
            U, L, H = s.J["ua" + S], s.J["la" + S], s.J["ha" + S]
            t1 = (s.X - U) @ (L - U) / ((L - U) @ (L - U))
            t2 = (s.X - L) @ (H - L) / ((H - L) @ (H - L))
            bz = s.W[:, [i for i, b in enumerate(HUESOS) if b[-1] == S and b[:2] in ("ua", "la", "ha", "fw") or b in HB and b[-1] == S]].sum(1)
            m = (s.X[:, 0] * sg > U[0] * sg * 0.55) & ((bz > 0.03) | (s.X[:, 1] > U[1] - 0.10))
            t = np.where(t1 < 1, t1, 1 + np.maximum(t2, 0))
            m &= (t > 0.35) | (s.X[:, 1] > U[1] - 0.13)
            # el pecho queda cerca del brazo pero no es manga
            eje = U + np.clip(t1, 0, 1)[:, None] * (L - U)
            m &= (bz > 0.5) | (t1 > 1) | (np.linalg.norm(s.X - eje, axis=1) < 0.088) | (s.X[:, 1] > U[1] - 0.06)
            s.brazo[m] = t[m]
        s.l_ua = np.linalg.norm(s.J["laL"] - s.J["uaL"])
        s.l_la = np.linalg.norm(s.J["haL"] - s.J["laL"])
        s.mano = s.W[:, [HUESOS.index(b) for b in HUESOS if b[:2] == "ha" or b in HB and b[:2] != "fw"]].sum(1)

    def planchar(s, V):
        """rellena con una superficie tensa la zona del pecho donde la malla del cuerpo es más fina"""
        if not getattr(s, "liso", np.zeros(1, bool)).any():
            return V
        from scipy.sparse.linalg import spsolve

        i, o = np.nonzero(s.liso)[0], np.nonzero(~s.liso)[0]
        L = sp.eye(len(V), format="csr") - s.A
        L = L @ L  # curvatura mínima: sigue la forma de alrededor
        V = V.copy()
        V[i] = spsolve(L[i][:, i].tocsc(), -(L[i][:, o] @ V[o]))
        return V

    def normales(s, V):
        N = np.zeros_like(V)
        for q in ((0, 1, 2), (0, 2, 3)):
            t = s.F[:, q]
            fn = np.cross(V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]])
            for k in range(3):
                np.add.at(N, t[:, k], fn)
        return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

    def ropa(s, aire=0.0):
        """la superficie de lo que ya lleva puesto: cuerpo más prendas anteriores"""
        return s.X + s.N * (s.grosor + aire)[:, None]

    def anotar(s, ids, V):
        """suma una prenda a lo puesto"""
        h = np.zeros(len(s.X))
        np.maximum.at(h, ids, ((V - s.X[ids]) * s.N[ids]).sum(1))
        h = np.minimum(h, 0.07)
        g = s.A0.tocoo()
        q = h.copy()
        np.maximum.at(q, g.row, h[g.col])  # un anillo más, para que nada asome entre dos puntos
        q = np.maximum(h, 0.5 * (q + s.A @ q))
        s.grosor = np.maximum(s.grosor, q)

    def anotar_tela(s, p, y0):
        """la parte alta de una capa cuenta como ropa puesta"""
        q = p.V[p.V[:, 1] > y0]
        d, i = cKDTree(q).query(s.X + s.N * 0.03)
        h = ((q[i] - s.X) * s.N).sum(1)
        h = np.where((d < 0.045) & (h > 0), np.minimum(h, 0.06), 0)
        for _ in range(2):
            h = np.maximum(h, s.A @ h)
        s.grosor = np.maximum(s.grosor, h)

    # ── campos: metros hasta el borde de la prenda, positivos dentro
    def c_torso(s, abajo, manga=0.35, cuello=0.02, escote=0.03, ancho=0.075):
        x, y, z = s.X.T
        ny, nz = s.J["neck"][1], s.J["neck"][2]
        r = np.hypot(x, z - nz)
        az = np.arctan2(np.abs(x), z - nz)
        arr = ny + cuello - escote * np.exp(-((az / 0.8) ** 2)) + np.clip((r - ancho) * 3.0, 0, 1)
        arr = np.where((np.abs(x) < 0.12) & (z > nz + 0.02), np.minimum(arr, ny + cuello - escote * np.exp(-((x / 0.055) ** 2)) + np.maximum(0, np.abs(x) - 0.06) * 2.5), arr)
        f = np.minimum(arr - y, y - abajo)
        return np.where(s.brazo > 0.0, np.minimum(np.where(s.brazo > 0.3, 9, f), (manga - s.brazo) * s.l_ua), f)

    def c_pierna(s, arriba, abajo):
        y = s.X[:, 1]
        f = np.minimum(arriba - y, y - abajo)
        return np.where((s.brazo > 0.2) | (np.abs(s.X[:, 0]) > 0.36), -1, f)

    def c_brazo(s, a, b, lado=None):
        t = s.brazo
        f = np.minimum(t - a, b - t) * s.l_la
        f = np.where(t < 0.1, -1, f)
        return f if lado is None else np.where(s.lado == lado, f, -1)

    def cascara(s, campo, sale=0.004, alisa=2, pliegue=0.0, semilla=1, funcion=None, tapa=0.018, liso=None, suelta=0.0, tejido="algodon", tenso=0):
        """prenda que nace del cuerpo: conserva sus pesos, así que nunca se separa al moverse"""
        f = campo.copy()
        # dentro/fuera y cosido del borde
        V = s.X.copy()
        if alisa:
            m = sm(-0.02, 0.01, f) if liso is None else liso
            for _ in range(alisa):
                V = V * (1 - 0.55 * m[:, None]) + (s.A @ V) * 0.55 * m[:, None]
        if tenso:
            V = s.membrana(f, 0.0, tenso)
        N = s.normales(V)
        gr = s.A @ (s.A @ np.maximum(s.grosor, s.A @ s.grosor))
        gr = np.maximum(gr, s.grosor)
        if tenso:  # la membrana ya pasa por encima de lo puesto
            gr = np.zeros(len(V))
        off = np.full(len(V), sale, float) + gr
        if pliegue:
            q = ruido(s.X, 13, 3, semilla, True, (1, 0.55, 1)) - 0.55
            off += pliegue * q
        if funcion is not None:
            off += funcion(s.X, f)
        V = V + N * np.maximum(off, 0.0015)[:, None]
        # la piel siempre por dentro
        h = ((V - s.X) * s.N).sum(1)
        nec = np.maximum(0, np.maximum(0.6 * sale, 0.002) + s.grosor - h) * (0 if tenso else 1)
        if liso is not None:  # calzado: la punta envuelve los dedos juntos
            g_ = s.A0.tocoo()
            for _ in range(5):
                q_ = nec.copy()
                np.maximum.at(q_, g_.row, nec[g_.col])
                nec = nec + (q_ - nec) * (liso > 0.3)
            for _ in range(8):
                nec = nec + ((s.A @ nec) - nec) * (liso > 0.3)
            pie_ = (liso > 0.3)[:, None]
            V += s.normales(V) * nec[:, None] * pie_
            for _ in range(5):
                V = V + ((s.A @ V) - V) * 0.7 * pie_
                V = V + ((s.A @ V) - V) * 0.7 * pie_
                k_, j_ = cKDTree(s.X).query(V)
                e_ = np.maximum(0, 0.006 - ((V - s.X[j_]) * s.N[j_]).sum(1)) * (k_ < 0.03)
                for _ in range(2):
                    e_ = np.maximum(e_, s.A @ e_)
                V = V + s.normales(V) * e_[:, None] * pie_
            h = ((V - s.X) * s.N).sum(1)
            nec = np.maximum(0, 0.002 + s.grosor - h) * (liso <= 0.3)
        V += s.N * nec[:, None]
        if tenso:
            V = s.planchar(V)
        dentro = f > 0
        usa = dentro[s.F].any(1)
        ar = s.A0.tocoo()
        c = dentro[ar.col] & ~dentro[ar.row]
        r, d = ar.row[c], ar.col[c]
        k = (f[d] / np.maximum(f[d] - f[r], 1e-6))[:, None]
        P = V[d] + (V[r] - V[d]) * k
        S, n = np.zeros_like(V), np.zeros(len(V))
        np.add.at(S, r, P)
        np.add.at(n, r, 1)
        q = n > 0
        V[q] = S[q] / n[q, None]
        # el dobladillo se alisa a lo largo de sí mismo
        eb = np.concatenate([s.F[:, [i, (i + 1) % 4]] for i in range(4)])
        ub = (dentro | q)[s.F].all(1) & dentro[s.F].any(1)
        eb = eb[np.tile(ub, 4)]
        eb = eb[eb[:, 0] != eb[:, 1]]
        eb = eb[~np.isin(eb[:, 0] * 100000 + eb[:, 1], eb[:, 1] * 100000 + eb[:, 0])]
        for _ in range(7):
            S2, n2 = np.zeros_like(V), np.zeros(len(V))
            for a_, b_ in ((0, 1), (1, 0)):
                np.add.at(S2, eb[:, a_], V[eb[:, b_]])
                np.add.at(n2, eb[:, a_], 1)
            z_ = n2 > 1
            V[z_] = V[z_] * 0.45 + S2[z_] / n2[z_, None] * 0.55
        # el borde alisado vuelve a salir de la piel
        zb = np.nonzero(q)[0]
        R_ = s.ropa()
        for _ in range(2):
            j_ = cKDTree(R_).query(V[zb])[1]
            V[zb] += s.N[j_] * np.maximum(0, 0.75 * sale - ((V[zb] - R_[j_]) * s.N[j_]).sum(1))[:, None]
        # caras con algún vértice fuera que no toca el interior: fuera
        val = dentro | q
        usa &= val[s.F].all(1)
        F = s.F[usa]
        UV = s.uv[usa]
        ids = np.unique(F)
        re = np.full(len(V), -1)
        re[ids] = np.arange(len(ids))
        F2 = re[F]
        VV, WW = V[ids], s.W[ids]
        # grosor: el borde se dobla hacia dentro
        e = np.concatenate([F2[:, [i, (i + 1) % 4]] for i in range(4)])
        ue = np.concatenate([UV[:, [i, (i + 1) % 4]] for i in range(4)])
        ok = e[:, 0] != e[:, 1]
        e, ue = e[ok], ue[ok]
        cl = e[:, 0] * 100000 + e[:, 1]
        bo = ~np.isin(cl, e[:, 1] * 100000 + e[:, 0])
        e, ue = e[bo], ue[bo]
        bi = np.unique(e)
        rb = np.full(len(VV), -1)
        rb[bi] = np.arange(len(bi)) + len(VV)
        pi = ids[bi]
        dentro_ = VV[bi] - N[pi] * (np.minimum(off[pi] - gr[pi], 0.012) + 0.002)[:, None]
        VV2 = np.r_[VV, dentro_]
        caras = [tuple(dict.fromkeys(int(i) for i in q)) for q in F2]
        luv = []
        for q, u in zip(F2, UV):
            v, w = [], []
            for i, j in zip(q, u):
                if i not in v:
                    v.append(i)
                    w.append(j)
            luv.append(np.array(w))
        for (a, b), u in zip(e, ue):
            caras.append((int(b), int(a), int(rb[a]), int(rb[b])))
            dd = np.array([[0.0, 0.0008]])
            luv.append(np.r_[u[1:2], u[0:1], u[0:1] + dd, u[1:2] + dd])
        p = Pieza(VV2, caras)
        p.par = [True] * len(caras)
        p.luv = luv
        p.W = np.r_[WW, WW[bi]]
        p.capa = None
        p.cubre = f > tapa
        p.angulo = 180
        p.pli = np.r_[s.pellizco()[ids], s.pellizco()[pi] * 0]
        p.canto = (e, bi)
        p.ref = np.r_[s.X[ids], s.X[pi]]
        if suelta:  # sobra tela: se arruga sola sobre el cuerpo
            p.V = s.arrugar(p, len(VV), f[ids], suelta, tejido)
            q = p.V[: len(ids)]
            # donde la malla del cuerpo es muy fina la tela se amontona: se plancha
            g_ = s.A0.tocoo()
            la = np.zeros(len(s.X))
            np.add.at(la, g_.row, np.linalg.norm(s.X[g_.row] - s.X[g_.col], axis=1))
            la /= np.maximum(np.asarray(s.A0.sum(1)).ravel(), 1)
            w = (la < 0.55 * np.median(la[ids])).astype(float)
            for _ in range(3):
                w = np.maximum(w, s.A @ w)
            w = (np.clip(w * 1.5, 0, 1) * sm(0.02, 0.05, f) * (s.X[:, 1] > s.J["hips"][1]))[:, None]
            Z = V.copy()
            Z[ids] = q
            for _ in range(80):
                Z = Z + (s.A @ Z - Z) * 0.7 * w
            q[:] = s.planchar(Z)[ids]
            # nada por debajo de la capa anterior
            h = ((q - s.X[ids]) * s.N[ids]).sum(1)
            q += s.N[ids] * np.maximum(0, s.grosor[ids] + (0.0 if tenso else 0.003) - h)[:, None]
        s.anotar(ids, p.V[: len(ids)])
        return p

    def pellizco(s):
        """dónde se dobla la tela: codos, rodillas, cintura, ingles y axilas"""
        X, J = s.X, s.J
        g = lambda P, r: np.exp(-((np.linalg.norm(X - P, axis=1) / r) ** 2))
        m = np.zeros(len(X))
        for S in "LR":
            sg = 1 if S == "L" else -1
            for P, r, k in ((J["la" + S], 0.115, 1.0), (J["ll" + S] - [0, 0.02, 0], 0.15, 0.9), (J["ua" + S] + [-0.05 * sg, -0.07, 0], 0.10, 1.0), (J["ul" + S] + [0.0, -0.05, 0.03], 0.13, 0.8), (J["ft" + S] + [0, 0.05, 0.02], 0.10, 0.9)):
                m = np.maximum(m, k * g(P, r))
        cin = np.exp(-(((X[:, 1] - J["hips"][1] - 0.07) / 0.06) ** 2)) * (s.brazo < 0.1)
        return np.maximum(np.maximum(m, 0.75 * cin), 0.14)

    def membrana(s, campo, aire, its=90, firme=0.0):
        """tela tensada: salta de relieve en relieve en vez de copiar el ombligo o los músculos"""
        R = s.ropa(aire)
        for _ in range(10):
            R = R + (s.A @ R - R) * 0.6
        # el alisado no puede hundirse más que un poco: en el borde, nada
        hondo = ((s.ropa(aire) - R) * s.N).sum(1) - 0.004 * sm(0.004, 0.03, campo) * (s.grosor < 0.002) + 0.003 * sm(0.004, 0.012, s.grosor)
        R = R + s.N * np.maximum(0, hondo)[:, None]
        N = s.normales(R)
        m = (sm(-0.02, 0.012, campo))[:, None]
        V = R.copy()
        for k in range(its):
            V = V + (s.A @ V - V) * 0.75 * m
            e = np.maximum(-firme, ((R - V) * N).sum(1))
            V = V + N * np.maximum(0, e)[:, None]
            if k > its - 6:
                V = V + (s.A @ V - V) * 0.5 * m
        return s.planchar(V)

    def arrugar(s, p, n, borde, holgura, tejido):
        import hashlib

        import caida

        F = [q for q in p.F if max(q) < n]
        h = hashlib.md5(b"5" + np.round(np.r_[p.V.ravel(), s.grosor, holgura], 5).tobytes() + tejido.encode()).hexdigest()
        ruta = os.path.join(TELAS, h + ".npy")
        if os.path.exists(ruta):
            return np.load(ruta)
        os.makedirs(TELAS, exist_ok=True)
        V = p.V.copy()
        cuerpo = (base.a_blender(s.ropa(0.001)), [tuple(dict.fromkeys(q)) for q in s.F.tolist()])
        q = base.a_juego(caida.soltar_malla(base.a_blender(V[:n]), F, tejido, [cuerpo], np.clip(1.4 - borde / 0.02, 0, 1), holgura))
        # el canto doblado acompaña a su borde
        d = cKDTree(V[:n]).query(V[n:])[1]
        V[n:] += q[d] - V[d]
        V[:n] = q
        np.save(ruta, V)
        return V


# ─────────────────────────────────────────────── telas con cadenas


def caer(C, f, tejido, sale, cierra, sujeto=0.03, extra=(), vol=None):
    """la superficie f(u, v) después de caer 50 fotogramas sobre el cuerpo con física de tela"""
    import hashlib

    import caida

    v, u = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 17), indexing="ij")
    g = f(u, v)
    huella = hashlib.md5(b"10" + np.round(np.concatenate([np.ravel(np.broadcast_to(q, u.shape)) for q in g] + [C.ropa()[::7].ravel(), np.array([sale, sujeto, len(extra)]), *[p.V[::9].ravel() for p in extra]]), 5).tobytes() + tejido.encode()).hexdigest()
    ruta = os.path.join(TELAS, huella + ".npy")
    if os.path.exists(ruta):
        G = np.load(ruta)
    else:
        os.makedirs(TELAS, exist_ok=True)
        S = lambda a, b: base.a_blender(np.stack(np.broadcast_arrays(*f(a, b)), -1))
        obs = [(base.a_blender(C.ropa(0.004)), [tuple(dict.fromkeys(q)) for q in C.F.tolist()])] + ([(base.a_blender(q[0]), q[1]) for q in [(vol or Volumen(extra, 0.004)).malla()]] if extra else [])
        G = base.a_juego(caida.soltar(S, tejido, obs, cierra, sujeto=sujeto))
        # repaso final: nada por dentro de lo que ya había debajo
        P = G.reshape(-1, 3)
        R = C.ropa(0.004)
        K = cKDTree(R)
        for _ in range(2):
            d, i = K.query(P)
            h = ((P - R[i]) * C.N[i]).sum(1)
            P = P + C.N[i] * (np.maximum(0, 0.001 - h) * (d < 0.05))[:, None]
        if extra:
            P = (vol or Volumen(extra, 0.004)).fuera(P)
        G = P.reshape(G.shape)
        np.save(ruta, G)
    n = G.shape[0] - 1

    def f2(u, v):
        a, b = np.clip(np.asarray(u, float), 0, 1) * n, np.clip(np.asarray(v, float), 0, 1) * n
        i, j = np.minimum(a.astype(int), n - 1), np.minimum(b.astype(int), n - 1)
        p, q = (a - i)[..., None], (b - j)[..., None]
        P = (G[j, i] * (1 - p) + G[j, i + 1] * p) * (1 - q) + (G[j + 1, i] * (1 - p) + G[j + 1, i + 1] * p) * q
        return P[..., 0], P[..., 1], P[..., 2]

    return f2


TELAS = os.environ.get("HALLGRIM_TELAS", "/tmp/hallgrim-telas")


def tela(nombre, f, cols, filas, cadenas, pts, padre, tipo, hueco, cierra=False, grosor=0.004, rig=0.0):
    """superficie f(u, v) (v hacia abajo) movida por `cadenas` cadenas de `pts` puntos"""
    if cierra:
        g = lambda u, v: f(u % 1.0, v)
    else:
        g = f
    p = lamina(g, cols, filas, grosor)
    us = (np.arange(cadenas) + (0 if cierra else 0)) / (cadenas if cierra else cadenas - 1)
    cad = []
    for i, u in enumerate(us):
        P = [np.array([float(np.asarray(q)) for q in g(np.array(u), np.array(v))]) for v in np.linspace(0, 1, pts)]
        c = dict(n=f"{nombre}{i}_", p=padre, kind=tipo, pts=[q.tolist() for q in P], hueco=hueco)
        if i < cadenas - 1 or cierra:
            c["link"] = f"{nombre}{(i + 1) % cadenas}_"
        cad.append(c)
    # pesos: entre las dos cadenas vecinas y a lo largo de sus tramos
    n = len(p.V)
    uv = p.uv
    a = uv[:, 0] * (cadenas if cierra else cadenas - 1)
    i0 = np.floor(a).astype(int)
    fr = sm(0, 1, a - i0)
    i1 = i0 + 1
    if cierra:
        i0, i1 = i0 % cadenas, i1 % cadenas
    else:
        i0, i1 = np.minimum(i0, cadenas - 1), np.minimum(i1, cadenas - 1)
    b = np.clip(uv[:, 1] * (pts - 1) - 0.5, 0, pts - 2)
    j0 = np.floor(b).astype(int)
    fj = b - j0
    j1 = np.minimum(j0 + 1, pts - 2)
    M = np.zeros((n, cadenas * (pts - 1)))
    for i, wi in ((i0, 1 - fr), (i1, fr)):
        for j, wj in ((j0, 1 - fj), (j1, fj)):
            np.add.at(M, (np.arange(n), i * (pts - 1) + j), wi * wj)
    p.M, p.cad, p.hueco, p.angulo = M, cad, hueco, 180
    p.W = np.zeros((n, len(HUESOS)))
    if tipo in ("skirt", "robe", "cape"):
        # faldas, túnicas y capas: el juego simula una rejilla gruesa y esta malla la sigue con todos sus pliegues
        largo = float(np.linalg.norm(np.array(cad[0]["pts"][-1]) - cad[0]["pts"][0]))
        nc = cols_rejilla(g, cierra, 0.095)
        nf_ = max(4, int(round(largo / 0.095)) + 1)
        R = [[[float(np.asarray(q)) for q in g(np.array(i / (nc if cierra else nc - 1)), np.array(j / (nf_ - 1)))] for i in range(nc)] for j in range(nf_)]
        p.rejilla = dict(n=nombre, kind=tipo, hueco=hueco, cierra=bool(cierra), cols=nc, filas=nf_, largo=largo, padre=padre, nivel=0, pts=np.array(R))
        k = 1 - sm(0.015, 0.11, uv[:, 1] * largo)
        p.suelta = 1 - k
        p.Wc = np.zeros((n, len(HUESOS)))
        p.Wc[:, HUESOS.index(padre)] = 1
        p.rejilla["W"] = np.tile(np.eye(len(HUESOS))[HUESOS.index(padre)], (nc * 2, 1))
    if rig:  # la cintura va cosida al cuerpo
        k = (1 - sm(0, rig, uv[:, 1]))[:, None]
        p.M = M * (1 - k)
        p.W[:, HUESOS.index(padre)] = k[:, 0]
    return p


def cols_rejilla(g, cierra, paso):
    """columnas de la rejilla para que cada celda mida más o menos `paso` a media altura"""
    u = np.linspace(0, 1, 60)
    P = np.stack([np.broadcast_to(q, u.shape) for q in g(u, np.full(60, 0.7))], -1)
    L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum()
    return int(np.clip(round(L / paso), 10, 20)) if cierra else int(np.clip(round(L / paso) + 1, 3, 11))


def talle(C, V):
    """pesos de lo que rodea la cintura: los del tronco a esa altura, sin que las piernas tiren"""
    t = np.nonzero(C.brazo < 0.0)[0]
    d, i = cKDTree(C.X[t]).query(V, 12)
    w = 1 / (d**2 + 4e-4)
    W = np.zeros((len(V), len(HUESOS)))
    for k in range(12):
        W += C.W[t[i[:, k]]] * w[:, k : k + 1]
    s = np.zeros(len(HUESOS))
    s[[HUESOS.index(b) for b in ("hips", "spine", "chest")]] = 1
    W *= s
    W[:, HUESOS.index("hips")] += 1e-6
    return W / W.sum(1, keepdims=True)


def nivel(p, n):
    """qué tela va por fuera: 0 la de abajo, 1 la de encima, 2 la capa"""
    p.nivel = n
    if hasattr(p, "rejilla"):
        p.rejilla["nivel"] = n
    for c in p.cad:
        c["nivel"] = n
    return p


def falda(C, nombre, y0, y1, hueco, a0=np.pi, arco=TAU, vuelo=0.10, sale=0.012, cadenas=10, pts=4, tipo="skirt", onda=0.010, nu=0, filas=12, corte=None, ondas=7, tejido="algodon", extra=()):
    """tela que cuelga de la cadera; ángulo 0 = frente"""
    X = C.ropa(0.002)
    g = C.A0.tocoo()
    m = (g.row < g.col) & (np.abs(X[g.row, 0]) < 0.30) & (C.brazo[g.row] < 0.1) & (C.brazo[g.col] < 0.1)
    E0, E1 = [X[g.row[m]]], [X[g.col[m]]]
    for p in extra:
        e = np.array([(q[i], q[(i + 1) % len(q)]) for q in p.F for i in range(len(q))])
        E0.append(p.V[e[:, 0]])
        E1.append(p.V[e[:, 1]])
    E0, E1 = np.concatenate(E0), np.concatenate(E1)

    def radio(y, a):
        """contorno exacto del cuerpo cortado a esa altura: el mayor alcance en esa dirección"""
        d = np.stack([np.sin(a), np.cos(a)], -1)
        c = (E0[:, 1] - y) * (E1[:, 1] - y) <= 0
        t = np.clip((y - E0[c, 1]) / np.where(np.abs(E1[c, 1] - E0[c, 1]) < 1e-9, 1, E1[c, 1] - E0[c, 1]), 0, 1)[:, None]
        q = (E0[c] + (E1[c] - E0[c]) * t)[:, [0, 2]]
        if not len(q):
            return np.full(len(np.atleast_1d(a)), 0.15)
        # radio real en cada dirección, no el de una faja tirante: así entra en la curva de la espalda
        aq, rq = np.arctan2(q[:, 0], q[:, 1]), np.hypot(q[:, 0], q[:, 1])
        b = np.arctan2(np.sin(a), np.cos(a)).reshape(-1)
        D = np.abs((aq[None] - b[:, None] + np.pi) % TAU - np.pi)
        r = np.where(D < 0.09, rq[None], 0).max(1)
        s_ = (q @ d.reshape(-1, 2).T).max(0)
        return np.where(r > 0, np.maximum(r, s_ - 0.035), s_)

    ys = np.linspace(y0, y1, 14)
    an = np.linspace(-np.pi, np.pi, 73)
    T = np.array([radio(y, an) for y in ys])
    T = np.maximum.accumulate(T, 0)
    T = (T + np.roll(T, 1, 1) + np.roll(T, -1, 1)) / 3
    cierra = arco > 6.2

    def f(u, v):
        a = a0 + (u - (0 if cierra else 0.5)) * arco
        a = (a + np.pi) % TAU - np.pi
        i = np.clip(v * 13, 0, 12.999)
        j = np.clip((a + np.pi) / TAU * 72, 0, 71.999)
        i0, j0 = np.floor(i).astype(int), np.floor(j).astype(int)
        p, q = i - i0, j - j0
        r = (T[i0, j0] * (1 - q) + T[i0, j0 + 1] * q) * (1 - p) + (T[i0 + 1, j0] * (1 - q) + T[i0 + 1, j0 + 1] * q) * p
        # la cinturilla va ceñida; el vuelo empieza más abajo
        r = r + sale * (0.25 + 0.75 * sm(0.02, 0.2, v)) + vuelo * v**1.2 + onda * v * np.sin(u * TAU * ondas + 1.3) * (1 + 0.4 * np.sin(u * 31))
        y = y0 + (y1 - y0) * v
        if corte is not None:
            y = y0 + (corte(u + a0 / TAU) - y0) * v
        return np.sin(a) * r, y, np.cos(a) * r

    nu = nu or int(max(8, min(96, max(60, ondas * 6)) * arco / TAU))
    f = caer(C, f, tejido, sale * 0.8, cierra, 0.05, extra)
    p = nivel(tela(nombre, f, nu, filas, cadenas, pts, "hips", tipo, hueco, cierra, 0.004), 1 if extra else 0)
    # la cinturilla está cosida al talle: se dobla y gira con él, y suelta poco a poco
    k = (1 - sm(0.03, 0.26, p.uv[:, 1]))[:, None]
    p.M, p.W = p.M * (1 - k), talle(C, p.V) * k
    p.Wc = talle(C, p.V)
    p.rejilla["W"] = talle(C, p.rejilla["pts"][:2].reshape(-1, 3))
    if cierra:  # la piel de la cadera nunca se ve bajo la cinturilla
        p.cubre = (C.brazo < 0.1) & (np.abs(C.X[:, 0]) < 0.32) & (C.X[:, 1] < y0 - 0.012) & (C.X[:, 1] > y0 - (0.36 if y1 < 0.3 else 0.16))
    return p


class Volumen:
    """contorno exterior de lo que cuelga de la cadera, como un cuerpo macizo"""

    def __init__(s, piezas, aire=0.010, na=72, ny=40):
        Q = np.concatenate([p.V for p in piezas])
        s.y1, s.y0 = Q[:, 1].max() + 0.05, Q[:, 1].min()
        s.ys = np.linspace(s.y0, s.y1, ny)
        s.an = np.linspace(-np.pi, np.pi, na, endpoint=False)
        aq, rq = np.arctan2(Q[:, 0], Q[:, 2]), np.hypot(Q[:, 0], Q[:, 2])
        R = np.zeros((ny, na))
        ia = np.round((aq + np.pi) / TAU * na).astype(int) % na
        iy = np.clip(np.round((Q[:, 1] - s.y0) / (s.y1 - s.y0) * (ny - 1)).astype(int), 0, ny - 1)
        np.maximum.at(R, (iy, ia), rq)
        for _ in range(3):
            R = np.maximum.reduce([R, np.roll(R, 1, 1), np.roll(R, -1, 1)])
        for i in range(1, ny):  # los huecos repiten lo de abajo
            R[i] = np.where(R[i] == 0, R[i - 1], R[i])
        P = R.copy()
        P[1:] = np.maximum(P[1:], R[:-1])
        P[:-1] = np.maximum(P[:-1], R[1:])
        for _ in range(2):
            P = (P * 2 + np.roll(P, 1, 1) + np.roll(P, -1, 1)) / 4
        s.R = P + aire

    def radio(s, a, y):
        n = len(s.an)
        x = (a + np.pi) / TAU * n
        i = np.floor(x).astype(int)
        p = x - i
        t = np.clip((y - s.y0) / (s.y1 - s.y0) * (len(s.ys) - 1), 0, len(s.ys) - 1.001)
        j = t.astype(int)
        q = t - j
        g = lambda jj: s.R[jj, i % n] * (1 - p) + s.R[jj, (i + 1) % n] * p
        r = g(j) * (1 - q) + g(j + 1) * q
        return np.where((y > s.y0 - 0.02) & (y < s.y1), r, 0)

    def malla(s):
        n, m = len(s.an), len(s.ys)
        V = np.stack([np.sin(s.an)[None] * s.R, np.repeat(s.ys[:, None], n, 1), np.cos(s.an)[None] * s.R], -1).reshape(-1, 3)
        F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)]
        F += [tuple(range(n))[::-1], tuple((m - 1) * n + i for i in range(n))]
        return V, F

    def fuera(s, P, m=0.002):
        a, r = np.arctan2(P[:, 0], P[:, 2]), np.hypot(P[:, 0], P[:, 2])
        k = np.maximum(1, (s.radio(a, P[:, 1]) + m) / np.maximum(r, 1e-6))
        k = np.where(s.radio(a, P[:, 1]) > 0, k, 1)
        return P * np.stack([k, np.ones_like(k), k], 1)


def capa(C, nombre, y1, hueco="manto", ancho=0.40, vuelo=0.16, cadenas=5, pts=5, filas=22, onda=0.045, sale=0.03, alto=0.0, corte=None, tejido="lana", extra=()):
    """cuelga de los hombros por la espalda"""
    J = C.J
    y0 = J["shL"][1] + 0.02 + alto
    # deja sitio a la coraza y a las hombreras que irán debajo
    guarda = C.grosor.copy()
    C.grosor = guarda + 0.030 * sm(C.J["hips"][1], C.J["hips"][1] + 0.12, C.X[:, 1]) * (C.brazo < 0.75)
    R, RN = C.ropa(), C.N
    KR = cKDTree(R)
    vol = Volumen(extra, 0.012) if extra else None

    def f(u, v):
        s = (u - 0.5) * 2
        w = (C.J["uaL"][0] * 0.98 + (ancho - C.J["uaL"][0]) * v) * np.sin(s * 1.35) / np.sin(1.35)
        y = y0 - 0.055 * s**2 * (1 - v) + (y1 - y0) * v
        if corte is not None:
            y = y0 - 0.055 * s**2 * (1 - v) + (corte(u) - y0) * v
        z = -0.105 + 0.055 * s**2 - (0.055 + vuelo * v) * (1 - 0.35 * s**2) * np.minimum(1, v * 6) ** 0.7 - onda * (0.25 + v) * np.sin(u * TAU * 5.5 + 0.6) * (1 + 0.35 * np.sin(u * 23))
        w, y, z = np.broadcast_arrays(w, y, z)
        P = np.stack([w, y, z], -1).reshape(-1, 3)
        # empieza por detrás de todo lo que lleva puesto
        for _ in range(3):
            d, i = KR.query(P)
            h = ((P - R[i]) * RN[i]).sum(1)
            P = P + RN[i] * (np.maximum(0, sale - h) * (d < 0.15))[:, None]
        if vol:
            P = vol.fuera(P, 0.012 + 0.020 * np.ravel(np.broadcast_to(np.sin(u * TAU * 5.5) ** 2, np.shape(w))))
        P = P.reshape(np.shape(w) + (3,))
        return P[..., 0], P[..., 1], P[..., 2]

    f = caer(C, f, tejido, sale * 0.75, False, 0.05, extra, vol)
    C.grosor = guarda
    return nivel(tela(nombre, f, 48, filas, cadenas, pts, "chest", "cape", hueco, False, 0.005, 0.10), 2)


# ─────────────────────────────────────────────── ajuste de las piezas viejas al cuerpo nuevo


def _casco(tris, O, D):
    """distancia más lejana a la que el rayo sale de la malla"""
    a, e1, e2 = tris[:, 0], tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0]
    out = np.full(len(O), np.nan)
    for i, (o, d) in enumerate(zip(O, D)):
        h = np.cross(d, e2)
        det = (e1 * h).sum(1)
        ok = np.abs(det) > 1e-12
        inv = np.where(ok, 1 / np.where(ok, det, 1), 0)
        s = o - a
        u = (s * h).sum(1) * inv
        q = np.cross(s, e1)
        v = (q @ d) * inv
        t = (e2 * q).sum(1) * inv
        m = ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 0.01) & (t < 0.40)
        if m.any():
            out[i] = t[m].max()
    return out


class Ajuste:
    """lleva cualquier punto que rodeaba al cuerpo viejo al mismo sitio del nuevo"""

    def __init__(s, C, H, sale=0.010):
        from scipy.interpolate import RBFInterpolator

        r0, r1 = {k: np.array(v, float) for k, v in H["rest"].items()}, C.J
        viejo = [p for p in H["grupos"]["cuerpo"] if p["name"] in ("body", "leather", "head", "hood", "cloth")]
        t0 = np.concatenate([p["pos"][p["idx"]] for p in viejo])
        t1 = np.concatenate([(C.X + C.N * sale)[C.F[:, q]] for q in ([0, 1, 2], [0, 2, 3])])
        P0, P1 = [], []

        def tramo(a0, b0, a1, b1, ts, na, x0, x1, filtro=None):
            for t in ts:
                o0, o1 = a0 + (b0 - a0) * t, a1 + (b1 - a1) * t
                an = np.arange(na) * TAU / na
                e0, e1 = unit(b0 - a0), unit(b1 - a1)
                X0, X1 = unit(x0 - e0 * (x0 @ e0)), unit(x1 - e1 * (x1 @ e1))
                D0 = np.cos(an)[:, None] * X0 + np.sin(an)[:, None] * np.cross(e0, X0)
                D1 = np.cos(an)[:, None] * X1 + np.sin(an)[:, None] * np.cross(e1, X1)
                q0, q1 = _casco(t0, np.tile(o0, (na, 1)), D0), _casco(t1, np.tile(o1, (na, 1)), D1)
                ok = np.isfinite(q0) & np.isfinite(q1)
                if filtro is not None:
                    ok &= filtro(q0) & filtro(q1)
                P0.extend((o0 + D0 * q0[:, None])[ok])
                P1.extend((o1 + D1 * q1[:, None])[ok])
                P0.append(o0)
                P1.append(o1)

        Z = np.array([0, 0, 1.0])
        tramo(r0["hips"] - [0, 0.10, 0], r0["neck"], r1["hips"] - [0, 0.10, 0], r1["neck"], np.linspace(0, 0.93, 9), 18, Z, Z, lambda q: q < 0.29)
        c0 = max(p["pos"][p["idx"]].reshape(-1, 3)[:, 1].max() for p in viejo if p["name"] in ("body", "head", "hood"))
        c1 = C.X[:, 1].max()
        h0, h1 = np.array([0, c0, r0["head"][2]]), np.array([0, c1, r1["head"][2]])
        tramo(r0["neck"], h0, r1["neck"], h1, np.linspace(0.1, 0.92, 7), 14, Z, Z, lambda q: q < 0.2)
        P0.append(h0)
        P1.append(h1)
        for S in "LR":
            for a, b in (("ua", "la"), ("la", "ha")):
                tramo(r0[a + S], r0[b + S], r1[a + S], r1[b + S], np.linspace(0.12, 0.95, 5), 8, Z, Z, lambda q: q < 0.12)
            tramo(r0["ul" + S], r0["ll" + S], r1["ul" + S], r1["ll" + S], (0.3, 0.6, 0.95), 8, Z, Z, lambda q: q < 0.16)
            P0 += [r0["sh" + S], r0["ua" + S]]
            P1 += [r1["sh" + S], r1["ua" + S]]
        P0, P1 = np.array(P0), np.array(P1)
        _, i = np.unique(np.round(P0, 3), axis=0, return_index=True)
        s.f = RBFInterpolator(P0[i], P1[i] - P0[i], kernel="linear", smoothing=0.0015, neighbors=60)

    def __call__(s, V):
        return V + s.f(np.asarray(V, float))

    def rigido(s, V, uniforme=True):
        """la mejor traslación, giro y escala: no deforma la pieza"""
        Q = s(V)
        a, b = V.mean(0), Q.mean(0)
        X, Y = V - a, Q - b
        U, S, Vt = np.linalg.svd(X.T @ Y)
        d = np.sign(np.linalg.det(U @ Vt))
        R = (U * [1, 1, d]) @ Vt
        k = (S * [1, 1, d]).sum() / max((X**2).sum(), 1e-12)
        return lambda P: (P - a) @ R * np.clip(k, 0.8, 1.25) + b


# escala y desplazamiento extra de lo que va en la cabeza
CABEZA = {"guerrero": (1.02, 0, 0, 0), "cazador": (1.0, 0, 0, 0), "sacerdote": (1.13, 0, 0.004, -0.004), "brujo": (1.20, 0, -0.012, 0.018), "picaro": (1.0, 0, 0, 0.004), "mago": (1.02, 0, 0.002, 0)}


def separar(C, V, m):
    """aparta de la piel lo que haya quedado a menos de m"""
    V = V.copy()
    R = C.ropa()
    k_ = cKDTree(R)
    for _ in range(3):
        d, i = k_.query(V, 3)
        w = 1 / (d + 1e-4)
        w /= w.sum(1, keepdims=True)
        N = unit((C.N[i] * w[..., None]).sum(1))
        h = (((V[:, None] - R[i]) * C.N[i]).sum(-1) * w).sum(1)
        V += N * np.maximum(0, m - h)[:, None] * 0.9
    return V


def cenir(V, Q, m):
    """lleva una banda por fuera de una tela, mirando desde el eje del cuerpo"""
    V = V.copy()
    aq, rq = np.arctan2(Q[:, 0], Q[:, 2]), np.hypot(Q[:, 0], Q[:, 2])
    av, rv = np.arctan2(V[:, 0], V[:, 2]), np.hypot(V[:, 0], V[:, 2])
    # hueco parejo alrededor: la banda no copia cada pliegue, pero sí el talle
    en = (Q[:, 1] > V[:, 1].min() - 0.004) & (Q[:, 1] < V[:, 1].max() + 0.004)
    aq, rq = aq[en], rq[en]
    b = np.round((av + np.pi) / TAU * 48).astype(int) % 48
    M = np.zeros(48)
    for k in range(48):
        q = rq[np.abs((aq - (k / 48 * TAU - np.pi) + np.pi) % TAU - np.pi) < 0.09]
        M[k] = np.percentile(q, 88) if len(q) else np.nan
    M = np.where(np.isnan(M), np.nanmedian(M), M)
    M = (M + np.roll(M, 1) + np.roll(M, -1)) / 3
    med = np.array([np.percentile(rv[b == k], 20) if (b == k).any() else 0 for k in range(48)])
    e = M[b] + m - med[b]  # aprieta o cede hasta apoyar
    V[:, 0] += np.sin(av) * e
    V[:, 2] += np.cos(av) * e
    return V


def hueco_de(p, hid):
    h = p.hueso if not isinstance(p.hueso, list) else p.hueso[0][0]
    y = p.V[:, 1].mean()
    if h == "head" or p.mat == "nemes":
        return "cabeza"
    if h[:2] in ("la", "ha") or (hid == "guerrero" and h[:2] == "ua"):
        return "manos"
    if h[:2] in ("ua", "sh"):
        return "manto"
    if h in ("neck", "chest"):
        return "torso"
    if h[:2] in ("hi", "ul", "ll"):
        return "cintura"
    if hid == "cazador" and p.mat == "hoja" and y > 1.2:
        return "manto"
    if hid == "mago" and p.mat == "lino":
        return "manto"
    return "torso" if y > 1.2 else "cintura"


def ajustar(C, H, piezas, ropa=()):
    """las piezas de heroes.py, en su sitio del cuerpo nuevo y con pesos"""
    A = Ajuste(C, H)
    out = []
    cab = [p for p in piezas if hueco_de(p, C.hid) == "cabeza"]
    if cab:
        V = np.concatenate([p.V for p in cab])
        V = V[(V[:, 1] < C.J["head"][1] + 0.30) & (np.hypot(V[:, 0], V[:, 2]) < 0.22)]
        fc = A.rigido(V)
    # el cinturón tapa la costura de la falda: su borde alto queda a ras de la cinturilla
    fal = [q for q in ropa if q.hueco == "cintura" and hasattr(q, "cad")]
    anc = [p for p in piezas if p.hueso == "cuerpo" and hueco_de(p, C.hid) == "cintura" and np.ptp(p.V, axis=0).max() >= 0.20]
    baja = fal[0].V[:, 1].max() + 0.006 - np.concatenate([A(p.V)[:, 1] for p in anc]).max() if fal and anc else 0.0
    print("   cinturón", C.hid, round(float(baja), 3), [round(float(np.ptp(p.V[:, 1])), 3) for p in anc])
    baja = np.array([0, np.clip(baja, -0.08, 0.08), 0])
    for p in piezas:
        if C.hid == "sacerdote" and p.mat == "esmalte" and isinstance(p.hueso, list):
            continue  # las alas se rehacen sobre el hombro nuevo
        if C.hid == "brujo" and p.hueso == "chest" and p.V[:, 2].mean() < -0.1:
            continue  # el espejo de la espalda queda bajo la capa
        p.hueco = hueco_de(p, C.hid)
        tam = np.ptp(p.V, axis=0).max()
        if p.hueco == "cabeza":
            k, *d = CABEZA[C.hid]
            o = C.X[C.W[:, HUESOS.index("head")] > 0.9].mean(0)
            p.V = (fc(p.V) - o) * k + o + d
        elif tam < 0.20:
            p.V = A.rigido(p.V)(p.V) + (baja if p.hueco == "cintura" else 0)
            p.suelto = p.hueco in ("torso", "cintura", "manto") or p.hueso == "cuerpo"
        else:
            p.V = A(p.V) + (baja if p.hueco == "cintura" and p.hueso == "cuerpo" else 0)
            if p.hueso == "cuerpo":
                if p.hueco != "cintura":
                    p.V = separar(C, p.V, 0.006)
                else:  # el cinturón aprieta por encima de falda y túnica
                    Q = np.concatenate([q.V for q in ropa if q.hueco in ("cintura", "torso")])
                    p.V = cenir(p.V, np.r_[Q, C.ropa(0.001)[C.brazo < 0.1]], 0.004)
                    p.banda = True
        out.append(p)
    asentar(C, [p for p in out if getattr(p, "suelto", False)], [p for p in out if getattr(p, "banda", False)])
    for p in out:
        p.W = pesos(C, p)
    return out


def asentar(C, ps, bandas):
    """broches, medallones y hebillas: los que se tocan se mueven juntos hasta apoyarse en la ropa"""
    n = len(ps)
    pa = list(range(n))

    def r(i):
        while pa[i] != i:
            i = pa[i]
        return i

    caja = [(p.V.min(0) - 0.005, p.V.max(0) + 0.005) for p in ps]
    for i in range(n):
        for j in range(i):
            if ps[i].hueco == ps[j].hueco and (caja[i][0] < caja[j][1]).all() and (caja[j][0] < caja[i][1]).all():
                pa[r(i)] = r(j)
    R = C.ropa()
    k = cKDTree(R)
    B = np.concatenate([p.V for p in bandas]) if bandas else np.zeros((0, 3))
    for g in {r(i) for i in range(n)}:
        q = [ps[i] for i in range(n) if r(i) == g]
        V = np.concatenate([p.V for p in q])
        if np.ptp(V, axis=0).max() > 0.45:  # guirnaldas: cada cuenta por su lado
            d = {}
            for p in q:
                d.setdefault(str(p.hueso), []).append(p)
            grupos = []
            for v in d.values():
                w = np.concatenate([p.V for p in v])
                grupos += [v] if np.ptp(w, axis=0).max() < 0.30 else [[p] for p in v]
        else:
            grupos = [q]
        for q in grupos:
            V = np.concatenate([p.V for p in q])
            c = V.mean(0)
            _, i = k.query(c)
            m = np.linalg.norm(R - R[i], axis=1) < max(0.05, np.ptp(V, axis=0).max() * 0.6)
            nn = unit(C.N[m].mean(0))
            _, j = k.query(V)
            sup = ((R[j] - c) @ nn).max()
            if len(B) and q[0].hueco == "cintura":
                cerca = B[(np.linalg.norm((B - c) - ((B - c) @ nn)[:, None] * nn, axis=1) < 0.05) & (np.abs((B - c) @ nn) < 0.12)]
                if len(cerca):
                    sup = max(sup, ((cerca - c) @ nn).max())
            baja = np.percentile((V - c) @ nn, 2)
            d = sup - 0.002 - baja
            if abs(d) < 0.12:
                for p in q:
                    p.V = p.V + nn * d


def pesos(C, p):
    n = len(p.V)
    W = np.zeros((n, len(HUESOS)))
    if p.hueso == "cuerpo" and getattr(p, "hueco", "") == "cintura":
        W = talle(C, p.V)
        if np.ptp(p.V, axis=0).max() < 0.2:
            W[:] = W.mean(0)
    elif p.hueso == "cuerpo":
        d, i = C.k.query(p.V, 6)
        w = 1 / (d**2 + 1e-5)
        for k in range(6):
            W += C.W[i[:, k]] * w[:, k : k + 1]
        W /= W.sum(1, keepdims=True)
        if np.ptp(p.V, axis=0).max() < 0.2:
            W[:] = W.mean(0)
    else:
        for b, w in p.hueso if isinstance(p.hueso, list) else [(p.hueso, 1.0)]:
            if b in HUESOS:
                W[:, HUESOS.index(b)] += w
            else:
                W[:, 0] += w
    return W


def gemelo(V, W, J):
    """el giro de la mano entra poco a poco por el antebrazo"""
    W = W.copy()
    for s in "RL":
        la, fw = HUESOS.index("la" + s), HUESOS.index("fw" + s)
        A, B = J["la" + s], J["ha" + s]
        t = np.clip((((V - A) @ (B - A)) / ((B - A) @ (B - A)) - 0.12) / 0.8, 0, 1)
        W[:, fw] += W[:, la] * t
        W[:, la] *= 1 - t
    return W


# ─────────────────────────────────────────────── prendas de cada mitología


def suela(C, alto=0.016, tacon=0.012, sale=0.010, mat="cuero", col=(0.10, 0.055, 0.03), corta=False):
    """contorno del pie extruido"""
    from scipy.spatial import ConvexHull

    out = []
    for S, sg in (("L", 1), ("R", -1)):
        q = C.X[(C.X[:, 1] < 0.06) & (C.X[:, 0] * sg > 0)][:, [0, 2]]
        h = q[ConvexHull(q).vertices]
        c = h.mean(0)
        h = h + unit(h - c) * sale
        # remuestrea suave
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[h, h[:1]], axis=0), axis=1))]
        t = np.linspace(0, L[-1], 37)[:-1]
        h2 = np.stack([np.interp(t, L, np.r_[h[:, k], h[:1, k]]) for k in (0, 1)], 1)
        for _ in range(2):
            h2 = (np.roll(h2, 1, 0) + 2 * h2 + np.roll(h2, -1, 0)) / 4
        p = extruir([(a, -b) for a, b in h2], alto, 0.003)
        p = Pieza(np.c_[p.V[:, 0], p.V[:, 2], -p.V[:, 1]], p.F, p.uv)
        p.V[:, 1] += 0.001 - p.V[:, 1].min()
        ft = C.J["ft" + S]
        p.de(mat, col, "ft" + S)
        p.W = pesos(C, p)
        out.append(p)
        _ = (tacon, ft, corta)
    return out


def _pie(p):
    p.V[:, 1] = np.maximum(p.V[:, 1], 0.012)
    return p


def ribete(C, p, r=0.0035, mat=None, col=None, dibujo=None, plano=0.7):
    """cordón cosido al borde de una prenda: le da canto y la remata"""
    sig = {int(a): int(b) for a, b in p.canto[0]}
    out = []
    while sig:
        a = next(iter(sig))
        L = [a]
        while L[-1] in sig:
            b = sig.pop(L[-1])
            if b == a:
                break
            L.append(b)
        if len(L) < 10:
            continue
        P = p.V[L].copy()
        N = C.N[C.k.query(P)[1]]
        for _ in range(3):
            P = (np.roll(P, 1, 0) + 2 * P + np.roll(P, -1, 0)) / 4
        P = np.r_[P, P[:1]] + np.r_[N, N[:1]] * 0.0005
        q = tubo(P, r, 6, plano, tapas=False).de(mat or p.mat, col or tuple(c * 0.6 for c in p.col), "cuerpo", dibujo=dibujo)
        q.W = pesos(C, q)
        out.append(q)
    return poner(p.hueco if hasattr(p, "hueco") else "torso", out)


def con_ribete(C, hueco, p, *a, **k):
    p.hueco = hueco
    return poner(hueco, p) + ribete(C, p, *a, **k)


def bota(C, alto, mat, col, sale=0.012, dibujo=None, vuelta=0.0):
    """bota cosida sobre una horma: contornos del pie y la pierna de la suela a la caña"""
    from scipy.spatial import ConvexHull

    na, out = 36, []
    ys = np.r_[0.004, 0.012, 0.022, 0.031, 0.040, 0.050, 0.061, 0.073, 0.087, 0.103, 0.121, np.linspace(0.145, alto, max(5, int((alto - 0.145) / 0.032)))]
    for S, sg in (("L", 1), ("R", -1)):
        pie = (C.X[:, 0] * sg > 0) & (np.abs(C.X[:, 0]) < 0.36) & (C.brazo < 0.2)
        Q = C.ropa()[pie & (C.X[:, 1] < alto + 0.05)]
        dedos = Q[:, 2] - C.J["ft" + S][2]
        Q = Q.copy()
        Q[:, 1] += 0.016 * sm(0.09, 0.16, dedos)  # puntera alta: caben los dedos
        filas, base_ = [], []
        for y in ys:
            q = Q[(Q[:, 1] > y - 0.012) & (Q[:, 1] < (0.14 if y < 0.10 else y + 0.03))]
            if y >= 0.10:
                q = Q[np.abs(Q[:, 1] - y) < 0.032]
            q = q[:, [0, 2]]
            h = q[ConvexHull(q).vertices]
            # contorno separado del pie, recorrido desde el talón con pasos iguales
            e = np.roll(h, -1, 0) - h
            nn = np.c_[e[:, 1], -e[:, 0]] / np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
            nn *= np.sign(((h - h.mean(0)) * nn).sum(1).mean())
            base_.append((h, nn))
            t = np.arange(240) * TAU / 240
            D = np.stack([np.sin(t), np.cos(t)], 1)
            sop = (h @ D.T).argmax(0)
            w = h[sop] + D * sale
            w = np.concatenate([w[i] + (w[(i + 1) % 240] - w[i]) * np.linspace(0, 1, 8, endpoint=False)[:, None] for i in range(240)])
            w = np.roll(w, -int(w[:, 1].argmin()), 0)
            l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[w, w[:1]], axis=0), axis=1))]
            q = np.stack([np.interp(np.arange(na) / na * l[-1], l, np.r_[w[:, k], w[:1, k]]) for k in (0, 1)], 1)
            filas.append(np.c_[q[:, 0], np.full(na, y), q[:, 1]])
        G = np.array(filas)
        for _ in range(4):
            G[1:-1] = (G[:-2] + 2 * G[1:-1] + G[2:]) / 4 * [1, 0, 1] + G[1:-1] * [0, 1, 0]
            G = (np.roll(G, 1, 1) + 2 * G + np.roll(G, -1, 1)) / 4
        for i, (h, nn) in enumerate(base_):  # nunca por dentro del pie
            e = ((G[i][:, None, [0, 2]] - h) * nn).sum(-1)
            k = e.argmax(1)
            G[i][:, [0, 2]] += nn[k] * np.maximum(0, 0.006 - e.max(1))[:, None]
        G = (np.roll(G, 1, 1) + 6 * G + np.roll(G, -1, 1)) / 8
        # el cuero se arruga en el tobillo y la caña cae un poco
        y = G[..., 1]
        o = G.mean(1, keepdims=True)
        onda = 0.0045 * np.sin(y * 120 + 1.3 * np.sin(np.arange(na) * TAU / na * 2)) * sm(0.075, 0.11, y) * sm(0.24, 0.15, y)
        d = unit((G - o) * [1, 0, 1])
        G = G + d * onda[..., None]
        if vuelta:  # vuelta de la caña
            t = G[-1]
            dd = d[-1]
            G = np.concatenate([G, [t + dd * 0.006 + [0, 0.006, 0], t + dd * 0.012 + [0, -0.004, 0], t + dd * 0.013 + [0, -vuelta, 0], t + dd * 0.004 + [0, -vuelta, 0]]])
        else:
            G = np.concatenate([G, [G[-1] - d[-1] * 0.006 + [0, 0.002, 0], G[-1] - d[-1] * 0.008 - [0, 0.012, 0]]])
        n = len(G)
        F, uv = [], []
        for i in range(n - 1):
            for j in range(na):
                k = (j + 1) % na
                F.append((i * na + j, i * na + k, (i + 1) * na + k, (i + 1) * na + j))
        V = G.reshape(-1, 3)
        l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))]
        uv = np.stack([np.tile(np.arange(na) / na, n), np.repeat(l, na)], 1)
        p = Pieza(V, F, uv).de(mat, col, "cuerpo", dibujo=dibujo)
        p.par, p.angulo = [False] * len(F), 180
        p.W = pesos(C, p)
        p.pli = np.interp(V[:, 1], [0, 0.05, 0.11, 0.2, 0.3, 0.5], [0.1, 0.45, 1.0, 0.7, 0.2, 0.15])
        p.cubre = pie & (C.X[:, 1] < alto - 0.025)
        out.append(p)
    ids = np.nonzero(C.X[:, 1] < alto)[0]
    ids = ids[(np.abs(C.X[ids, 0]) < 0.36) & (C.brazo[ids] < 0.2)]
    K = cKDTree(np.concatenate([p.V for p in out]))
    d, _ = K.query(C.X[ids])
    C.grosor[ids] = np.maximum(C.grosor[ids], np.clip(d, 0, 0.03))
    return out + suela(C, sale=sale + 0.008)


def sandalia(C, mat, col, col2, tiras=((0.035, 0.012), (0.095, 0.014)), alto=None):
    """suela y correas: el pie queda a la vista"""
    out = suela(C, col=col2, sale=0.006)
    z, y = C.X[:, 2] - C.J["ftL"][2], C.X[:, 1]
    piso = np.where((np.abs(C.X[:, 0]) < 0.36) & (y < 0.35), 1.0, -1.0)
    for z0, w in tiras:
        out.append(_pie(C.cascara(np.where(piso > 0, w - np.abs(z - z0 - 0.35 * np.maximum(0, y - 0.05)), -1), 0.004, 3, tapa=9).de(mat, col)))
    q = y - (0.112 + 0.35 * z)
    out.append(C.cascara(np.where((piso > 0) & (y > 0.04), 0.011 - np.abs(q), -1), 0.004, 2, tapa=9).de(mat, col))
    if alto:
        for k in range(3):
            y0 = 0.17 + k * (alto - 0.17) / 2.2
            out.append(C.cascara(np.where((np.abs(C.X[:, 0]) < 0.36), 0.008 - np.abs(y - y0 - 0.02 * np.sin(z * 30 + k)), -1), 0.004, 1, tapa=9).de(mat, col))
    return out


SIN_PLACAS = True  # las placas de metal las pone blindajes.py


def greba(C, mat, col, dibujo=None, y0=0.12, y1=0.47, sale=0.016):
    if SIN_PLACAS:
        return []
    """placa que cubre la espinilla"""
    out = []
    y, z = C.X[:, 1], C.X[:, 2]
    for S, sg in (("L", 1), ("R", -1)):
        A, B = C.J["ll" + S], C.J["ft" + S]
        t = np.clip((A[1] - y) / (A[1] - B[1]), 0, 1)
        cx = A[0] + (B[0] - A[0]) * t
        cz = A[2] + (B[2] - A[2]) * t
        an = np.arctan2((C.X[:, 0] - cx) * sg - 0.01, z - cz)
        f = np.minimum(np.minimum(y1 - 0.03 * np.abs(an) - y, y - y0), (1.25 - np.abs(an)) * 0.05)
        out.append(C.cascara(np.where((C.X[:, 0] * sg > 0) & (np.abs(C.X[:, 0]) < 0.36), f, -1), sale, 5, tapa=9).de(mat, col, dibujo=dibujo))
    return out


def poner(hueco, *ps):
    q = []
    for p in ps:
        for r in p if isinstance(p, list) else [p]:
            r.hueco = hueco
            q.append(r)
    return q


def correas(C, col):
    """tahalí: dos correas de cuero cruzadas sobre el pecho"""
    out = []
    y0 = C.J["hips"][1] + 0.05
    x, y, z = C.X.T
    t = y - y0
    for sg in (1,):
        f = 0.021 - np.abs(x * sg * 0.80 - (0.155 - 0.62 * t) * 0.62) * 1.0
        f = np.where((C.brazo < 0.0) & (y > y0 - 0.02) & (y < C.J["neck"][1] + 0.02), f, -1)
        p = C.cascara(f, 0.005, 1, tapa=9, tenso=30).de("cuero", col)
        p.hueco = "torso"
        out += [p] + ribete(C, p, 0.0028, col=(0.24, 0.14, 0.07))
    return poner("torso", out)


def cordones(C, hueco, y0, y1, r=0.0035, n=6, col=(0.09, 0.05, 0.03)):
    """trenzado del pecho"""
    out = []
    X = C.X[(np.abs(C.X[:, 0]) < 0.05) & (C.X[:, 2] > 0)]
    for i in range(n):
        y = y0 + (y1 - y0) * i / (n - 1)
        z = X[np.abs(X[:, 1] - y) < 0.02][:, 2].max() + 0.016
        for s in (1, -1):
            p = tubo([(-0.022 * s, y - 0.012, z - 0.004), (0, y, z + 0.002), (0.022 * s, y + 0.012, z - 0.004)], r, 6)
            out.append(p.de("cuero", col, "cuerpo"))
            p.W = pesos(C, p)
    return poner(hueco, out)


def guerrero(C):
    J, X = C.J, C.X
    ca = J["hips"][1]
    lobo = lambda P, f: 0.016 * ruido(P, 60, 2, 5) + 0.010 * ruido(P, 22, 2, 6)
    P = []
    P += poner("torso", C.cascara(C.c_torso(ca - 0.06, 0.62, 0.012, 0.045), 0.012, 2, 0.004, tenso=70).de("hierro", (0.30, 0.31, 0.34), dibujo=("escamas", ca - 0.06, ca + 0.62, 9)))
    P += ribete(C, P[0], 0.006, "cuero", (0.13, 0.07, 0.04))
    P += correas(C, (0.14, 0.075, 0.04))
    P += poner("cintura", C.cascara(C.c_pierna(ca + 0.05, 0.345), 0.013, 2, tenso=60, suelta=0.10, tejido="lana").de("lana", (0.095, 0.075, 0.06)))
    P += poner("cintura", falda(C, "k", ca + 0.056, ca - 0.42, "cintura", tejido="algodon", vuelo=0.08, sale=0.012, cadenas=10, pts=4, onda=0.034, ondas=10, corte=lambda u: ca - 0.40 + 0.05 * np.cos(u * TAU * 2) + 0.012 * np.sin(u * 60)).de("lana", (0.20, 0.045, 0.03), dibujo="cenefa_norte"))
    P += poner("manto", capa(C, "c", 0.42, ancho=0.42, vuelo=0.16, extra=[p for p in P if hasattr(p, "cad")]).de("lana", (0.055, 0.075, 0.115), dibujo="cenefa_norte"))
    C.anotar_tela(P[-1], J["shL"][1] - 0.17)
    P += poner("manto", C.cascara(np.minimum(C.c_torso(J["shL"][1] - 0.125, 0.42, 0.045, 0.05), 9), 0.024, 2, 0, 3, lobo, tapa=0.03, tenso=40).de("pelo_lobo", (0.12, 0.105, 0.09)))
    P += poner("manto", mechones(C, P[-1], 620, 0.085, 0.030, "pelo_lobo", (0.21, 0.185, 0.16), lambda c: 0.8 + 0.7 * (c[:, 1] < J["shL"][1] - 0.055) + 0.6 * (C.brazo[C.k.query(c)[1]] > 0.25), filas=4))
    P += poner("pies", bota(C, 0.40, "cuero", (0.15, 0.08, 0.045)))
    P += poner("pies", C.cascara(np.where(np.abs(X[:, 0]) < 0.36, 0.035 - np.abs(X[:, 1] - 0.405), -1), 0.016, 3, 0, 4, lobo).de("pelo_lobo", (0.14, 0.12, 0.10)))
    P += poner("pies", mechones(C, P[-1], 220, 0.055, 0.024, "pelo_lobo", (0.23, 0.20, 0.17), None, 3, filas=4))
    P += con_ribete(C, "manos", C.cascara(C.c_brazo(1.12, 1.98), 0.007, 4, tenso=20).de("cuero", (0.15, 0.08, 0.045)), 0.004)
    return P


def cazador(C):
    J = C.J
    ca = J["hips"][1]
    P = []
    P += poner("torso", C.cascara(C.c_torso(ca - 0.02, 1.15, 0.0, 0.05), 0.012, 2, tenso=60, suelta=0.12).de("lino", (0.13, 0.19, 0.095)))
    P += con_ribete(C, "torso", C.cascara(C.c_torso(ca + 0.03, 0.03, -0.055, 0.075, 0.105), 0.008, 2, tenso=160).de("cuero", (0.15, 0.075, 0.035)), 0.0042, col=(0.24, 0.14, 0.07))
    P += cordones(C, "torso", ca + 0.08, J["chest"][1] + 0.02, 0.003, 6)
    P += poner("cintura", C.cascara(C.c_pierna(ca + 0.05, 0.385), 0.007, 2, tenso=45).de("cuero", (0.115, 0.075, 0.045)))
    P += poner("cintura", falda(C, "k", ca + 0.050, ca - 0.26, "cintura", vuelo=0.09, sale=0.012, cadenas=8, pts=3, onda=0.028, ondas=9, corte=lambda u: ca - 0.25 + 0.05 * np.cos(u * TAU)).de("lana", (0.055, 0.115, 0.06), dibujo="tartan"))
    P += poner("pies", bota(C, 0.44, "cuero", (0.12, 0.065, 0.035), 0.011, vuelta=0.035))
    P += con_ribete(C, "manos", C.cascara(C.c_brazo(1.20, 2.04), 0.006, 3, tenso=20).de("cuero", (0.14, 0.07, 0.035)), 0.0035)
    P += diadema(C, "bronce", heroes.BRONCE, "nudo", 0.016)
    P += poner("manto", capa(C, "c", 0.20, ancho=0.42, vuelo=0.16, cadenas=5, corte=lambda u: 0.24 + 0.05 * np.sin(u * 47) * 0.5 + 0.03 * np.cos(u * 21), extra=[p for p in P if hasattr(p, "cad")]).de("lana", (0.055, 0.115, 0.06), dibujo="tartan"))
    return P


def sacerdote(C):
    J = C.J
    ca = J["hips"][1]
    lino = (0.72, 0.66, 0.54)
    P = []
    P += poner("torso", C.cascara(C.c_torso(ca - 0.02, 0.30, 0.0, 0.05), 0.012, 2, tenso=70, suelta=0.12, tejido="seda").de("lino", lino))
    for k, (l, col) in enumerate(((0.20, heroes.LAPIS), (0.14, heroes.TURQUESA), (0.085, heroes.ORO))):
        P += plumas(C, J["shL"][1] - 0.055 + 0.030 * k, 34 - 4 * k, l, col, 0.018 + 0.010 * k, "esmalte", "borde", True)
    P += poner("cintura", falda(C, "h", ca + 0.045, 0.14, "cintura", tejido="seda", vuelo=0.10, sale=0.010, cadenas=12, pts=5, tipo="robe", onda=0.022, filas=20, ondas=16).de("lino", lino, dibujo="cenefa_egipcia"))
    P += poner("cintura", falda(C, "d", ca + 0.03, 0.24, "cintura", 0.0, 0.55, vuelo=0.125, sale=0.028, extra=P[-1:], tejido="lana", cadenas=2, pts=5, tipo="robe", onda=0.0, filas=16, nu=8).de("lino", (0.76, 0.62, 0.34), dibujo="jeroglificos"))
    P += poner("pies", sandalia(C, "oro", heroes.ORO, (0.30, 0.18, 0.09), alto=0.40))
    P += poner("manos", C.cascara(C.c_brazo(1.10, 2.05), 0.0045, 2, 0.003, 9).de("lino", (0.62, 0.55, 0.43), dibujo=("bandas", 0.9, 1.35, 1)))
    P += poner("manto", capa(C, "c", 0.16, ancho=0.42, vuelo=0.20, sale=0.036, alto=0.012, extra=[p for p in P if hasattr(p, "cad")]).de("lino", (0.05, 0.11, 0.33), dibujo="cenefa_egipcia"))
    return P


def brujo(C):
    J = C.J
    ca = J["hips"][1]
    noche = (0.055, 0.045, 0.06)
    P = []
    P += poner("torso", C.cascara(C.c_torso(ca - 0.04, 0.70, 0.01, 0.06), 0.013, 2, tenso=70, suelta=0.12).de("tela", noche, dibujo=("cenefa_mexica", ca - 0.04, ca + 0.17, 8)))
    for k, (y, col) in enumerate(((J["shL"][1] - 0.085, (0.015, 0.20, 0.085)), (J["shL"][1] - 0.045, (0.42, 0.03, 0.022)), (J["shL"][1] - 0.010, (0.03, 0.16, 0.30)))):
        P += plumas(C, y, 66 - 9 * k, 0.125 - 0.025 * k, col, 0.014 + 0.010 * k)
    P += poner("cintura", falda(C, "h", ca + 0.04, 0.20, "cintura", vuelo=0.12, sale=0.014, cadenas=11, pts=5, tipo="robe", onda=0.022, filas=18, ondas=11, corte=lambda u: 0.22 + 0.07 * np.abs(np.sin(u * TAU * 5.5)) + 0.03 * np.sin(u * 40)).de("tela", (0.25, 0.03, 0.028), dibujo="cenefa_mexica"))
    P += poner("cintura", falda(C, "d", ca + 0.03, 0.26, "cintura", 0.0, 0.62, vuelo=0.145, sale=0.03, extra=P[-1:], tejido="lana", cadenas=2, pts=5, tipo="robe", onda=0.0, filas=16, nu=8).de("tela", noche, dibujo="cenefa_mexica"))
    P += poner("pies", sandalia(C, "cuero", (0.26, 0.035, 0.025), (0.12, 0.06, 0.03)))
    P += poner("pies", greba(C, "mosaico", heroes.TURQUESA))
    P += con_ribete(C, "manos", C.cascara(C.c_brazo(1.35, 1.98), 0.006, 3, tenso=15).de("cuero", (0.25, 0.035, 0.025), dibujo=("greca", 1.0, 1.4, 4)), 0.004, "oro", heroes.ORO)
    P += poner("manto", capa(C, "c", 0.14, ancho=0.42, vuelo=0.15, alto=0.01, extra=[p for p in P if hasattr(p, "cad")]).de("tela", (0.045, 0.05, 0.07), dibujo="cenefa_mexica"))
    import conjuntos

    P += conjuntos.mascara(C, "mosaico")
    return P


def picaro(C):
    J = C.J
    ca = J["hips"][1]
    indigo = (0.030, 0.036, 0.070)
    P = []
    P += poner("torso", C.cascara(C.c_torso(ca - 0.02, 1.55, 0.02, 0.10, 0.07), 0.011, 2, tenso=60, suelta=0.13).de("tela", indigo))
    P += con_ribete(C, "torso", C.cascara(C.c_torso(ca + 0.02, 0.03, -0.045, 0.09, 0.105), 0.010, 2, tenso=260).de("laca", heroes.LACA, dibujo=("lamelar", ca + 0.02, ca + 0.62, 9)), 0.005, "cuero", (0.05, 0.04, 0.045))
    P += poner("manto", bufanda(C))
    P += poner("cintura", C.cascara(C.c_pierna(ca + 0.05, 0.36), 0.018, 2, 0, 2, tenso=60, funcion=lambda V, f: 0.026 * sm(0.85, 0.45, V[:, 1]) * sm(0.02, 0.10, f), suelta=0.12).de("tela", indigo))
    P += poner("pies", bota(C, 0.42, "tela", (0.030, 0.030, 0.040), 0.009))
    P += poner("pies", greba(C, "hierro", heroes.HIERRO_OSCURO, "bandas"))
    P += poner("manos", C.cascara(np.minimum(C.c_brazo(1.10, 2.62), 9), 0.004, 2).de("cuero", (0.055, 0.042, 0.044)))
    return P


def mago(C):
    J = C.J
    ca = J["hips"][1]
    noche = (0.045, 0.075, 0.19)
    P = []
    P += poner("torso", C.cascara(C.c_torso(ca - 0.02, 0.55, -0.01, 0.09, 0.085), 0.013, 2, tenso=110, suelta=0.13, tejido="seda").de("lino", (0.70, 0.65, 0.54)))
    P += poner("cintura", falda(C, "h", ca + 0.045, 0.06, "cintura", tejido="seda", vuelo=0.12, sale=0.010, cadenas=11, pts=5, tipo="robe", onda=0.026, filas=22, ondas=16).de("lino", (0.68, 0.63, 0.52), dibujo="cenefa_griega"))
    P += poner("cintura", falda(C, "s", ca + 0.035, 0.46, "cintura", vuelo=0.12, sale=0.026, extra=P[-1:], tejido="seda", cadenas=9, pts=4, tipo="robe", onda=0.022, filas=14, ondas=11, corte=lambda u: 0.50 + 0.16 * np.cos(u * TAU + 0.6)).de("lino", noche, dibujo="cenefa_griega"))
    P += poner("pies", sandalia(C, "oro", heroes.ORO, (0.34, 0.20, 0.10), alto=0.38))
    P += poner("manto", capa(C, "c", 0.12, ancho=0.42, vuelo=0.21, extra=[p for p in P if hasattr(p, "cad")]).de("lino", noche, dibujo="cenefa_griega"))
    return P


def diadema(C, mat, col, dibujo, sale, alto=0.018):
    """aro que ciñe la frente por encima del pelo"""
    cen = C.ojos[:, :3].mean(0)
    X = C.X[C.W[:, HUESOS.index("head")] > 0.8]
    y0, z0 = cen[1] + 0.060, cen[2] - 0.085

    def f(u, v):
        a = u * TAU
        y = y0 + 0.010 * np.cos(a) + (v - 0.5) * alto * (1 + 0.5 * np.exp(-((((a + np.pi) % TAU - np.pi) / 0.4) ** 2)))
        d = np.stack([np.sin(a), np.cos(a)], -1).reshape(-1, 2)
        q = X[np.abs(X[:, 1] - y0) < 0.02][:, [0, 2]] - [0, z0]
        r = (q @ d.T).max(0).reshape(np.shape(a)) + sale
        return np.sin(a) * r, y, z0 + np.cos(a) * r

    p = lamina(f, 57, 5, 0.004).de(mat, col, "head", dibujo=dibujo)
    p.W = pesos(C, p)
    return poner("cabeza", p)


def mechones(C, p, n, largo, ancho, mat, col, borde=None, semilla=2, variantes=6, filas=5):
    """pelo de verdad sobre una prenda: cintas cortas que caen, todas con la textura de unas pocas"""
    import pelo

    rng = np.random.default_rng(semilla)
    F = np.array([f[:3] for f in p.F])
    a = p.V[F]
    ar = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1)
    if borde is not None:
        ar = ar * borde(a.mean(1))
    fi = rng.choice(len(F), n, p=ar / ar.sum())
    VV, FF, UU, WW, fu, k = [], [], [], [], [], 0
    for j, i in enumerate(fi):
        b = rng.dirichlet((1, 1, 1))
        o = b @ a[i]
        d, q = C.k.query(o)
        nn = C.N[q]
        l = largo * rng.uniform(0.7, 1.25)
        t = np.linspace(0, 1, filas)[:, None]
        cae = unit(np.array([nn[0] * 0.5 + rng.normal(0, 0.15), -1.0, nn[2] * 0.5]))
        pts = o + nn * (0.016 * np.sin(t * 2.0)) + cae * t * l
        V, T, UV, _ = pelo.cinta(pts, np.tile(nn, (filas, 1)), ancho * rng.uniform(0.8, 1.2), rng, 0.5, 0.05)
        UV = np.c_[(np.arange(3 * filas) % 3) / 2 * ancho, np.repeat(np.linspace(0, 1, filas), 3) * largo]
        fu += [-1] * len(T) if j < variantes else [(j % variantes) * len(T) + z for z in range(len(T))]
        VV.append(V)
        FF += [tuple(int(z) + k for z in f) for f in T]
        UU.append(UV)
        WW.append(np.tile(C.W[q], (len(V), 1)))
        k += len(V)
    r = Pieza(np.concatenate(VV), FF, np.concatenate(UU)).de(mat, col)
    r.par, r.fuente, r.W, r.angulo = [True] * len(FF), fu, np.concatenate(WW), 180
    return r


def bufanda(C):
    """pañuelo rojo al cuello con dos colas al viento"""
    ny, nz = C.J["neck"][1], C.J["neck"][2]
    t = np.linspace(0, TAU, 60)
    out = []
    for r, y, g in ((0.078, ny + 0.012, 0.022), (0.086, ny - 0.012, 0.020)):
        pts = np.stack([np.sin(t) * r * 1.05, y + 0.012 * np.cos(t * 2 + r * 90) - 0.018 * np.cos(t), nz + 0.004 + np.cos(t) * r], -1)
        p = tubo(pts, g + 0.003 * np.sin(t * 5), 10, 0.75, tapas=False).de("tela", (0.40, 0.03, 0.03), "cuerpo")
        p.W = pesos(C, p)
        out.append(p)
    for k, (x, l) in enumerate(((0.035, 0.62), (-0.03, 0.50))):

        def f(u, v, x=x, l=l):
            w = 0.060 + 0.035 * v
            z = nz - 0.105 - 0.10 * np.minimum(1, v * 2.5) - 0.02 * v
            return x + (u - 0.5) * w + 0.02 * np.sin(v * 5 + k_), ny - 0.03 - l * v, z + 0.008 * np.sin(u * 6 + v * 4)

        k_ = k * 2.0
        f = caer(C, f, "algodon", 0.03, False, 0.05)
        out.append(tela(f"s{k}", f, 9, 26, 2, 6, "chest", "scarf", "manto", False, 0.004, 0.08).de("tela", (0.40, 0.03, 0.03), dibujo="olas"))
    return out


def plumas(C, y0, n, largo, col, sale, mat="pluma", dibujo=None, solo_hombro=False, sobre=False):
    """hilera de plumas sobre los hombros"""
    from piezas import pluma

    out = []
    m = (np.abs(C.X[:, 1] - y0) < 0.05) & (C.brazo < 0.5)
    q, N = (C.ropa() if sobre else C.X)[m], C.N[m]
    an = np.linspace(-np.pi, np.pi, 181)
    D = np.stack([np.sin(an), 0 * an, np.cos(an)], 1)
    J_ = ((q - [0, y0, 0]) @ D.T - 2.2 * np.abs(q[:, 1] - y0)[:, None]).argmax(0)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q[J_], axis=0), axis=1) + 0.002)]
    for i in range(n):
        k_ = int(np.searchsorted(L, (i + 0.5) / n * L[-1]))
        d, j = D[k_], J_[k_]
        if (solo_hombro and abs(d[0]) < 0.55) or d[2] < -0.55:
            continue
        nn = unit(N[j] + d * 0.6 + [0, 0.35, 0])
        for e in pluma(q[j] + N[j] * sale, unit(d * 0.75 + [0, -0.8, 0]), nn, largo, 0.036, 0.25)[:1]:
            e.de(mat, col, "cuerpo", dibujo=dibujo)
            e.W = pesos(C, e)
            out.append(e)
    return poner("manto", out)


def vestir(hid):
    """todas las piezas del campeón, listas para hornear, y sus armas"""
    import conjuntos

    quien = hid.split("_")[0]
    C = Cuerpo(quien)
    H = base.heroe(quien)
    _, _, armas = heroes.TRAJES[quien](H)
    if hid in conjuntos.TODOS:
        P, viejas = conjuntos.TODOS[hid](C, H)
        for p in (p for q in armas.values() for p in q):
            p.mat, p.col = conjuntos.ARMAS.get(hid, {}).get(p.mat, (p.mat, p.col))
    else:
        P = globals()[hid](C)
        viejas = heroes.TRAJES[hid](H)[0]
    import blindajes

    P += ajustar(C, H, [p for p in viejas if not blindajes.sobra(hid, p)], P)
    for p in P:  # lo que de verdad ocupa cada prenda, para que ninguna placa se hunda en ella
        if hasattr(p, "cubre") and not hasattr(p, "rejilla"):
            C.anotar_tela(p, -9)
    P += blindajes.forjar(C, hid, [p for p in P if hasattr(p, "rejilla")])
    for p in P:
        if p.mat == "mascara":  # orejas de zorro: más cortas, anchas y abiertas
            y0 = np.percentile(p.V[:, 1], 80)
            t = np.clip((p.V[:, 1] - y0) / max(np.ptp(p.V[:, 1]) * 0.3, 1e-6), 0, 1.2)
            sg = np.sign(p.V[:, 0])
            p.V[:, 1] = np.where(p.V[:, 1] > y0, y0 + (p.V[:, 1] - y0) * 0.66, p.V[:, 1])
            p.V[:, 0] += sg * t**1.5 * 0.016
            p.V[:, 2] -= t * 0.010
    for g, lista in armas.items():
        for p in lista:
            p.hueco, p.W = g, np.zeros((len(p.V), len(HUESOS)))
            P.append(p)
    _ = (anillo, torno)
    return C, P
