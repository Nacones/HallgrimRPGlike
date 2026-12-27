"""Claves de animación sobre el esqueleto de control: cada gesto es una Acción de Blender con curvas Bézier.

Canales (ejes del juego: x a su izquierda, y arriba, z al frente; radianes):
  raiz [avance z]            recorrido del cuerpo por el suelo
  hip                        desplazamiento de la cadera desde el reposo
  cad esp pec cab            giros de cadera, espalda, pecho (locales) y cabeza (respecto al mundo)
  sR sL                      hombros
  hR hL · dR dL · eR eL      muñeca, dirección del arma o del pulgar, y hacia dónde apunta el codo
  fR fL · aR aL · kR kL      pie en el mundo, [rodar, girar] y hacia dónde apunta la rodilla
  gR gL                      postura de los dedos
  est                        estirón del arma (1 = normal): solo en los 2 o 3 cuadros más rápidos del golpe
"""

import math

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

import rig as R

FPS = 30
# quién sale antes y quién llega después (segundos): la cadera tira del golpe y la mano va detrás
DESFASE = dict(hip=-0.045, cad=-0.045, esp=-0.028, pec=-0.012, cab=-0.03, sR=-0.015, sL=0.0, hL=0.03, dL=0.045, eL=0.03, dR=0.008)

DEDOS = dict(
    relajada=[0.34, 0.6, 0.34, 0.42, 0.7, 0.4, 0.5, 0.78, 0.42, 0.56, 0.82, 0.44, 0.02, 0.22, 0.12, 0.28, 0.32],
    abierta=[0.02, 0.12, 0.06, 0.05, 0.12, 0.06, 0.08, 0.14, 0.08, 0.1, 0.18, 0.1, 0.55, -0.3, -0.25, 0.05, 0.05],
    garra=[-0.1, 0.85, 0.55, -0.02, 0.9, 0.6, 0.04, 0.92, 0.6, 0.08, 0.95, 0.6, 0.7, 0.15, -0.2, 0.45, 0.55],
    bendicion=[0.05, 0.12, 0.05, 0.08, 0.14, 0.05, 1.05, 1.35, 0.7, 1.15, 1.4, 0.7, 0.1, 0.7, 0.35, 0.55, 0.7],
    plana=[0.04, 0.08, 0.03, 0.04, 0.08, 0.03, 0.06, 0.09, 0.04, 0.08, 0.12, 0.05, 0.0, -0.05, 0.15, 0.05, 0.08],
)


def _aa(eje, a):
    return Quaternion(Vector(eje), a)


def dedos(HD, s, postura):
    """giros de las falanges (ejes del juego) de una postura de mano"""
    c = HD["puno"][s] if postura == "puno" else DEDOS[postura]
    b, ax, g = HD["base"][s], HD["ax"][s], 1 if s == "L" else -1
    o = {}
    for f, n in enumerate("imrp"):
        ab = (1.4 - f) * 0.16 * (c[12] - b[12])
        for j in range(3):
            q = _aa(ax[f"z{f}"], -g * (c[f * 3 + j] - b[f * 3 + j]))
            o[f"{n}{j + 1}{s}"] = _aa(ax["u"], -g * ab) @ q if j == 0 else q
    o[f"t1{s}"] = _aa(ax["d"], g * (c[13] - b[13])) @ _aa(ax["a"], c[14] - b[14])
    o[f"t2{s}"] = _aa(ax["f"], c[15] - b[15])
    o[f"t3{s}"] = _aa(ax["f"], c[16] - b[16])
    return o


def mezcla(a, b, u):
    o = dict(a)
    for k, v in b.items():
        if k in a and not isinstance(v, str):
            o[k] = [x + (y - x) * u for x, y in zip(a[k], v)]
        else:
            o[k] = v
    return o


def mas(p, **d):
    o = dict(p)
    for k, v in d.items():
        o[k] = [x + y for x, y in zip(p.get(k, (0, 0, 0)), v)]
    return o


def espejo(p):
    """la misma pose con el otro lado"""
    o = {}
    for k, v in p.items():
        q = k[0] + {"R": "L", "L": "R"}[k[1]] if len(k) == 2 and k[1] in "RL" else k
        if k in ("hip",) or k[0] in "hdefk" and k[1:] in "RL":
            v = [-v[0], v[1], v[2]]
        elif k[0] == "a" and k[1:] in "RL":
            v = [v[0], -v[1]]
        elif k in ("cad", "esp", "pec", "cab", "sR", "sL"):
            v = [v[0], -v[1], -v[2]]
        o[q] = v
    return o


class Gesto:
    def __init__(self, nombre, dur, base, bucle=False, **meta):
        self.n, self.dur, self.bucle, self.meta = nombre, dur, bucle, meta
        self.K = {}
        self.dos = meta.pop("dos", [])
        self.base = base
        for c, v in base.items():
            self.K[c] = {}
        if not bucle:
            self.p(0, 0, **base)

    def p(self, t, _lag=1.0, _tipo=None, **ch):
        """una pose en el instante t; el cuerpo se adelanta y lo que cuelga se atrasa según DESFASE"""
        for c, v in ch.items():
            tt = t + DESFASE.get(c, 0) * _lag
            tt = tt % self.dur if self.bucle else min(self.dur, max(0, tt))
            self.K.setdefault(c, {})[round(tt, 4)] = (v if isinstance(v, str) else [float(x) for x in v], _tipo)
        return self

    def paso(self, s, t0, t1, a, b, giro=None, alto=0.1, talon=0.2):
        """un paso: despega el talón, vuela la punta y aterriza. a y b: (x, z) en el mundo"""
        g0, g1 = giro or (self.base[f"a{s}"][1],) * 2
        d = min(1, math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5)
        m = lambda u: t0 + (t1 - t0) * u
        f, r = f"f{s}", f"a{s}"
        self.p(t0, 0, **{f: [a[0], 0, a[1]], r: [0.1 * d, g0]})
        self.p(m(0.3), 0, **{f: [a[0] + (b[0] - a[0]) * 0.13, 0.045 * d, a[1] + (b[1] - a[1]) * 0.13], r: [0.75 * d, g0]})
        self.p(m(0.62), 0, **{f: [a[0] + (b[0] - a[0]) * 0.62, alto * (0.35 + 0.65 * d), a[1] + (b[1] - a[1]) * 0.62], r: [0.3 * d, (g0 + g1) / 2]})
        self.p(t1, 0, **{f: [b[0], 0, b[1]], r: [-talon * d, g1]})
        return self.p(t1 + 0.05, 0, **{f: [b[0], 0, b[1]], r: [0, g1]})

    def apoya(self, s, t, x, z, giro, rodar=0.0):
        return self.p(t, 0, **{f"f{s}": [x, 0, z], f"a{s}": [rodar, giro]})


class Taller:
    """crea las acciones en el esqueleto de control y las hornea en el del juego"""

    def __init__(self, heroe, conjunto=2, malla=True):
        self.con, self.esq, self.J, self.HD = R.montar(heroe, conjunto, malla)
        self.P = self.con.pose.bones
        bpy.context.scene.render.fps = FPS
        self.con.animation_data_create()
        self.G = {}

    # ---- curvas
    def _curvas(self, act, bolsa, hueso, ruta, claves, n, grupo):
        """claves: [(cuadro, [valores], tipo)]"""
        for i in range(n):
            fc = bolsa.fcurves.ensure(f'pose.bones["{hueso}"].{ruta}', index=i, group_name=grupo)
            kp = fc.keyframe_points
            kp.clear()
            kp.add(len(claves))
            for q, (f, v, tipo) in zip(kp, claves):
                q.co = (f, v[i])
                q.interpolation = "BEZIER"
                q.handle_left_type = q.handle_right_type = tipo or "AUTO_CLAMPED"
            fc.auto_smoothing = "CONT_ACCEL"
            fc.update()

    def _claves(self, g, c, f=lambda v: v):
        L = sorted((t, f(v), tipo) for t, (v, tipo) in g.K[c].items())
        if g.bucle:
            # se repiten las claves antes y después: la costura del bucle queda igual de suave que el resto
            L = [(t - g.dur, v, k) for t, v, k in L] + L + [(t + g.dur, v, k) for t, v, k in L]
        return [(t * FPS, v, k) for t, v, k in L]

    def _arco(self, L):
        """direcciones: entre dos claves muy separadas se gira por fuera, no en línea recta"""
        if not L:
            return L
        T = [x[0] for x in L]
        V = [Vector(x[1]).normalized() for x in L]
        o = []
        for i in range(len(L)):
            o.append((T[i], V[i], L[i][2]))
            if i + 1 < len(L):
                a = V[i].angle(V[i + 1], 0)
                if a > 0.7:
                    q = V[i].rotation_difference(V[i + 1])
                    # velocidad de entrada y salida según las claves vecinas
                    def vel(j):
                        if j <= 0 or j >= len(L) - 1:
                            return 0
                        h = T[j + 1] - T[j - 1]
                        e = V[i].cross(V[i + 1]).normalized()
                        w = V[j - 1].cross(V[j + 1]).dot(e)
                        return max(0, math.atan2(w, V[j - 1].dot(V[j + 1])) / h) if h else 0

                    d = T[i + 1] - T[i]
                    m0, m1 = min(3, vel(i) * d / a), min(3, vel(i + 1) * d / a)
                    n = max(2, math.ceil(a / 0.45))
                    for k in range(1, n):
                        u = k / n
                        h = (u**3 - 2 * u * u + u) * m0 + (3 * u * u - 2 * u**3) + (u**3 - u * u) * m1
                        o.append((T[i] + d * u, Quaternion().slerp(q, h) @ V[i], None))
        return o

    def crear(self, g):
        J, P = self.J, self.P
        Jg = {k: R.C.transposed() @ v for k, v in J.items()}
        act = bpy.data.actions.new(g.n)
        act.use_fake_user = True
        ranura = act.slots.new(id_type="OBJECT", name=self.con.name)
        capa = act.layers.new("Capa")
        tira = capa.strips.new(type="KEYFRAME")
        bolsa = tira.channelbag(ranura, ensure=True)
        A = self.con.animation_data
        for pb in P:
            pb.matrix_basis = Matrix()
        A.action = act
        A.action_slot = ranura
        C = lambda *a: self._curvas(act, bolsa, *a)
        if g.bucle and "zancada" in g.meta:
            C("raiz", "location", [(0, [0, 0, 0], "VECTOR"), (g.dur * FPS, [0, 0, g.meta["zancada"]], "VECTOR")], 3, "raiz")
        elif "zancada_x" in g.meta:
            C("raiz", "location", [(0, [0, 0, 0], "VECTOR"), (g.dur * FPS, [g.meta["zancada_x"], 0, 0], "VECTOR")], 3, "raiz")
        elif "lunge" in g.meta:
            # el mismo arranque y frenada con que el juego hace avanzar al héroe
            fin = g.meta["hit"] + 0.15
            L = [(k / 10, (k / 10) ** 3 * (10 - 15 * k / 10 + 6 * (k / 10) ** 2)) for k in range(0, 11)]
            C("raiz", "location", [(u * fin * FPS, [0, 0, g.meta["lunge"] * x], None) for u, x in L], 3, "raiz")
        else:
            C("raiz", "location", [(0, [0, 0, 0], None)], 3, "raiz")
        C("cadera", "location", self._claves(g, "hip"), 3, "cadera")
        for c, h in (("cad", "cadera"), ("esp", "espalda"), ("pec", "pecho"), ("cab", "cabeza"), ("sR", "hombro_R"), ("sL", "hombro_L")):
            if g.K.get(c):
                C(h, "rotation_euler", self._claves(g, c), 3, h)
        if not g.K.get("est"):
            g.p(0, 0, est=[1])
        C("arma_R", "scale", [(f, [1 - 0.28 * (v[0] - 1), 1 - 0.28 * (v[0] - 1), v[0]], k) for f, v, k in self._claves(g, "est")], 3, "mano_R")
        for s in "RL":
            ha, ft = Jg[f"ha{s}"], Jg[f"ft{s}"]
            C(f"mano_{s}", "location", self._claves(g, f"h{s}", lambda v: Vector(v) - ha), 3, f"mano_{s}")
            C(f"punta_{s}", "location", [(f, v * 3 - Vector((0, 0, 3)), k) for f, v, k in self._arco(self._claves(g, f"d{s}"))], 3, f"mano_{s}")
            pie0 = Vector((ft.x, 0, ft.z))
            z = g.meta.get("zancada", 0) if g.bucle else 0
            zx = g.meta.get("zancada_x", 0) if g.bucle else 0
            L = self._claves(g, f"f{s}", lambda v: Vector(v) - pie0)
            if z or zx:
                n = len(L) // 3
                L = [(f, v + Vector((zx, 0, z)) * (i // n - 1), k) for i, (f, v, k) in enumerate(L)]
            C(f"pie_{s}", "location", L, 3, f"pie_{s}")
            a = self._claves(g, f"a{s}")
            C(f"pie_{s}", "rotation_euler", [(f, [0, v[1], 0], k) for f, v, k in a], 3, f"pie_{s}")
            C(f"bola_{s}", "rotation_euler", [(f, [max(0, v[0]), 0, 0], k) for f, v, k in a], 3, f"pie_{s}")
            C(f"talon_{s}", "rotation_euler", [(f, [min(0, v[0]), 0, 0], k) for f, v, k in a], 3, f"pie_{s}")
            # dedos
            if g.K.get(f"g{s}"):
                L = [(f, dedos(self.HD, s, v), k) for f, v, k in self._claves(g, f"g{s}")]
                for b in L[0][1]:
                    C(f"t_{b}", "rotation_quaternion", [(f, list(v[b]), k) for f, v, k in L], 4, f"dedos_{s}")
        # codos y rodillas: el polo se coloca respecto a la pose ya montada
        for s in "RL":
            for c, polo, a, b, d in ((f"e{s}", f"codo_{s}", f"m_brazo_{s}", f"mano_{s}", 0.7), (f"k{s}", f"rodilla_{s}", f"m_muslo_{s}", f"tobillo_{s}", 1.0)):
                base = Jg[f"ua{s}"].lerp(Jg[f"ha{s}"], 0.5) + Vector((0, 0, -0.6)) if c[0] == "e" else Jg[f"ul{s}"].lerp(Jg[f"ft{s}"], 0.5) + Vector((0, 0, 1))
                L = []
                for f, v, k in self._claves(g, c):
                    e = self.poner(f % (g.dur * FPS) if g.bucle else f)
                    r = R.C.transposed() @ e["raiz"].matrix.translation
                    m = R.C.transposed() @ ((e[a].matrix.translation + e[b].matrix.translation) / 2) - r
                    L.append((f, m + Vector(v).normalized() * d - base, k))
                C(polo, "location", L, 3, polo)
        for s in "RL":
            self.P[f"m_palma_{s}"].constraints["giro"].mute = False
        self._codo(g, bolsa, "R")
        self._puno(g, bolsa, "R")
        for t0, t1, sep in g.dos:
            self._dos_manos(g, bolsa, t0, t1, sep)
        self._codo(g, bolsa, "L")
        self._puno(g, bolsa, "L")
        for t0, t1, sep in g.dos:
            self._dos_manos(g, bolsa, t0, t1, sep)
        act.frame_range = (0, g.dur * FPS)
        act.use_frame_range = True
        act.use_cyclic = g.bucle
        for k, v in g.meta.items():
            act[k] = v
        self.G[g.n] = (g, act, ranura)
        return act

    def poner(self, f):
        e = math.floor(f)
        bpy.context.scene.frame_set(int(e), subframe=f - e)
        return self.con.evaluated_get(bpy.context.evaluated_depsgraph_get()).pose.bones

    def _escribe(self, bolsa, hueso, ruta, i, fs, V, grupo):
        fc = bolsa.fcurves.ensure(f'pose.bones["{hueso}"].{ruta}', index=i, group_name=grupo)
        kp = fc.keyframe_points
        kp.clear()
        kp.add(len(fs))
        for q, f, v in zip(kp, fs, V):
            q.co = (f, v)
            q.interpolation = "BEZIER"
            q.handle_left_type = q.handle_right_type = "AUTO_CLAMPED"
        fc.update()

    def _suave(self, g, X, peso, sigma, paso):
        """media ponderada en el tiempo; en un bucle da la vuelta"""
        n = len(X)
        r = max(1, math.ceil(3 * sigma / paso))
        o = []
        for i in range(n):
            a = b = 0
            for d in range(-r, r + 1):
                j = i + d
                x = 0
                if g.bucle:
                    j %= n - 1
                elif not 0 <= j < n:
                    continue
                w = peso[j] * math.exp(-0.5 * (d * paso / sigma) ** 2)
                a += w * (X[j] + x)
                b += w
            o.append(a / b if b > 1e-9 else X[i])
        return o

    def _codo(self, g, bolsa, s):
        """el codo gira alrededor del brazo sin latigazos: se mide su vuelta real y se suaviza"""
        if g.bucle:
            return
        n = round(g.dur * FPS * 2)
        fs = [i / 2 for i in range(n + 1)]
        polo0 = self.J[f"ua{s}"].lerp(self.J[f"ha{s}"], 0.5) + Vector((0, 0.6, 0))
        ref, eje, X, M = None, None, [], []
        for f in fs:
            e = self.poner(f)
            a, m = e[f"m_brazo_{s}"], e[f"mano_{s}"].matrix.translation
            S, codo = a.matrix.translation.copy(), a.tail.copy()
            u = (m - S).normalized()
            k = codo - S
            k = (k - u * k.dot(u)).normalized()
            if ref is None:
                ref = k
            else:
                ref = eje.rotation_difference(u) @ ref
                ref = (ref - u * ref.dot(u)).normalized()
            eje = u
            x = math.atan2(ref.cross(k).dot(u), ref.dot(k))
            if X:
                x += 2 * math.pi * round((X[-1] - x) / (2 * math.pi))
            X.append(x)
            r = e["raiz"].matrix.translation.copy()
            M.append((S.copy(), m.copy(), u.copy(), ref.copy(), r))
        Y = self._suave(g, X, [1] * len(X), 0.05, 0.5 / FPS)
        L = []
        for (S, m, u, ref_, r), y in zip(M, Y):
            d = Quaternion(u, y) @ ref_
            L.append(R.C.transposed() @ ((S + m) / 2 + d * 0.7 - r - polo0))
        for i in range(3):
            self._escribe(bolsa, f"codo_{s}", "location", i, fs, [v[i] for v in L], f"codo_{s}")

    def _puno(self, g, bolsa, s):
        """pronación del antebrazo para que el puño siga al arma. Cuando el arma pasa en línea con el brazo no dice nada:
        ahí manda lo que venía antes y lo que viene después, y la muñeca no da la vuelta de golpe"""
        paso = 0.5
        n = round(g.dur * FPS / paso)
        fs = [i * paso for i in range(n + 1)]
        X, W = [], []
        for f in fs:
            e = self.poner(f)
            ante = e[f"m_antebrazo_{s}"].matrix.to_3x3()
            d = ante.transposed() @ (e[f"punta_{s}"].matrix.translation - e[f"mano_{s}"].matrix.translation).normalized()
            w = d.x * d.x + d.z * d.z
            x = math.atan2(d.x, d.z)
            X.append(x)
            W.append(w * w + 1e-4)
        # un antebrazo no da vueltas enteras: se busca el giro suave más cercano a su postura natural
        # y, si el arma pide más, es ella la que bascula dentro del puño
        c = math.radians(50 if s == "R" else -27)
        Y = [c] * len(X)
        for _ in range(80):
            T, U = [], []
            for x, w, y in zip(X, W, Y):
                d = math.remainder(x - y, 2 * math.pi)
                k = w * (0.5 + 0.5 * math.cos(d))
                T.append((k * (y + d) + 0.02 * c) / (k + 0.02))
                U.append(k + 0.02)
            Y = [min(c + 1.9, max(c - 1.9, y)) for y in self._suave(g, T, U, 0.04, paso / FPS)]
        if not g.bucle:
            # tope de velocidad de una muñeca, repartido antes y después
            m = 20 * paso / FPS
            A, Z = Y[:], Y[:]
            for i in range(1, len(Y)):
                A[i] = min(A[i - 1] + m, max(A[i - 1] - m, Y[i]))
            for i in range(len(Y) - 2, -1, -1):
                Z[i] = min(Z[i + 1] + m, max(Z[i + 1] - m, Y[i]))
            Y = [(a + z) / 2 for a, z in zip(A, Z)]
        self.P[f"m_palma_{s}"].constraints["giro"].mute = True
        for i, V in enumerate(([0] * len(Y), Y, [0] * len(Y))):
            self._escribe(bolsa, f"m_palma_{s}", "rotation_euler", i, fs, V, f"mano_{s}")
        print("   puño", s, g.n, [round(math.degrees(v)) for v in (min(Y), max(Y))])

    def _dos_manos(self, g, bolsa, t0, t1, sep):
        """la izquierda empuña la misma asta: se busca la muñeca que deja su palma sobre el mango"""
        A = self.con.animation_data
        Jg = R.C.transposed() @ self.J["haL"]
        rutas = [bolsa.fcurves.find('pose.bones["mano_L"].location', index=i) for i in range(3)]
        puntas = [bolsa.fcurves.find('pose.bones["punta_L"].location', index=i) for i in range(3)]
        n = max(2, round((t1 - t0) * FPS))
        fs = [t0 * FPS + (t1 - t0) * FPS * i / n for i in range(n + 1)]
        sol = []
        orden = R.C.transposed()
        for f in fs:
            e = self.poner(f)
            arma = e["arma_R"].matrix.copy()
            guard = {q.name: q.matrix_basis.copy() for q in e if q.name[:2] not in ("m_", "t_")}
            eje = arma.to_3x3() @ Vector((0, 0, 1))
            d = orden @ eje
            for fc, x in zip(puntas, d * 3 - Vector((0, 0, 3))):
                fc.keyframe_points.insert(f, x, options={"FAST"})
            v = Vector([fc.evaluate(f) for fc in rutas])
            A.action = None
            pb, pp = self.P["mano_L"], self.P["punta_L"]
            for q, m in guard.items():
                self.P[q].matrix_basis = m
            pp.location = d * 3 - Vector((0, 0, 3))
            meta = arma.translation + eje * sep
            mejor = (9, v)
            for inicio in (v, sol[-1][1] if sol else v):
                x = inicio.copy()
                for _ in range(16):
                    pb.location = x
                    bpy.context.view_layer.update()
                    q = self.con.evaluated_get(bpy.context.evaluated_depsgraph_get()).pose.bones["arma_L"].matrix.translation
                    err = orden @ (meta - q)
                    if err.length < mejor[0]:
                        mejor = (err.length, x.copy())
                    if err.length < 0.002:
                        break
                    x = x + err * 0.7
                if mejor[0] < 0.01:
                    break
            sol.append((f, mejor[1], mejor[0]))
            A.action, A.action_slot = bpy.data.actions[g.n], bpy.data.actions[g.n].slots[0]
        for i, fc in enumerate(rutas):
            kp = fc.keyframe_points
            for q in reversed([q for q in kp if fs[0] - 0.4 < q.co.x < fs[-1] + 0.4]):
                kp.remove(q)
            for f, v, _ in sol:
                q = kp.insert(f, v[i])
                q.handle_left_type = q.handle_right_type = "AUTO_CLAMPED"
            fc.update()
        for fc in puntas:
            fc.update()
        print("   mano izquierda en el asta, error máximo (cm):", g.n, round(100 * max(x[2] for x in sol), 1), "en", round(max(sol, key=lambda x: x[2])[0] / FPS, 2))

    # ---- horneado
    def hornear(self, nombre, fps=60):
        """giros locales (ejes del juego) de cada hueso, cuadro a cuadro"""
        g, act, ranura = self.G[nombre]
        A = self.con.animation_data
        for pb in self.P:
            pb.matrix_basis = Matrix()
        A.action, A.action_slot = act, ranura
        n = round(g.dur * fps)
        nombres = R.ORDEN + ["weaponR"]
        Q = {b: [] for b in nombres}
        H, raiz, pies, est = [], [], {"R": [], "L": []}, []
        C3 = R.C.transposed()
        for i in range(n + 1):
            e = self.poner(i * FPS / fps)
            M = {b: e[f"t_{b}"].matrix for b in nombres}
            r = C3 @ e["raiz"].matrix.translation
            rot = {b: (C3 @ m.to_3x3()).to_quaternion() for b, m in M.items()}
            H.append(C3 @ M["hips"].translation - r)
            raiz.append(r)
            est.append(M["weaponR"].to_scale())
            for b in nombres:
                p = "haR" if b == "weaponR" else R.PADRE[b]
                q = rot[p].inverted() @ rot[b] if p else rot[b]
                L = Q[b]
                if L and L[-1].dot(q) < 0:
                    q = -q
                L.append(q.normalized())
            for s in "RL":
                pie = C3 @ e[f"pie_{s}"].matrix.translation
                pies[s].append((pie, C3 @ M[f"ft{s}"].translation))
        return dict(n=n, Q=Q, H=H, raiz=raiz, pies=pies, est=est)
