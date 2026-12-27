"""Escena de animación de un campeón: su cuerpo y su ropa sobre el esqueleto del juego, y encima un esqueleto de control.

El juego y Blender usan los mismos nombres de hueso. Las poses se escriben en ejes del juego (x a su izquierda, y arriba, z al frente).
"""

import gzip
import json
import math
import os
import re
import struct

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../.."))
# ejes del juego -> ejes de Blender
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
PADRE = dict(hips=None, spine="hips", chest="spine", neck="chest", head="neck")
for s in "RL":
    PADRE.update({f"sh{s}": "chest", f"ua{s}": f"sh{s}", f"la{s}": f"ua{s}", f"ha{s}": f"la{s}"})
for s in "RL":
    PADRE.update({f"ul{s}": "hips", f"ll{s}": f"ul{s}", f"ft{s}": f"ll{s}"})
CUERPO = list(PADRE)
MANO = [b + s for s in "RL" for b in ["fw"] + [f + k for f in "imrpt" for k in "123"]]
for b in MANO:
    s, k = b[-1], b[1]
    PADRE[b] = f"la{s}" if b[0] == "f" else f"ha{s}" if k == "1" else f"{b[0]}{int(k) - 1}{s}"
ORDEN = CUERPO + MANO


def B(v):
    """punto o dirección del juego en ejes de Blender"""
    return Vector((v[0], -v[2], v[1]))


def leer_bin(nombre):
    b = open(f"{RAIZ}/public/campeones/{nombre}.bin", "rb").read()
    if b[:2] == b"\x1f\x8b":
        b = gzip.decompress(b)
    n = struct.unpack("<I", b[4:8])[0]
    return json.loads(b[8 : 8 + n]), b[8 + n :]


def datos_mano(nombre):
    t = open(f"{RAIZ}/src/data/{nombre}-data.js", encoding="utf8").read()
    return json.loads(re.search(r"HAND = (\{.*\});", t, re.S).group(1))


def _malla(nombre, h, b, cadena, mat):
    m = h["meshes"][nombre]
    n, t = m["n"], m["t"]
    q = np.frombuffer(b, "u2", n * 4, m["p"]).reshape(-1, 4)[:, :3] / 65535
    lo, hi = np.array(m["lo"]), np.array(m["hi"])
    v = lo + q * (hi - lo)
    f = np.frombuffer(b, "u4" if m["w"] else "u2", t * 3, m["i"]).reshape(-1, 3)
    v = np.c_[v[:, 0], -v[:, 2], v[:, 1]]
    # la malla del juego parte los vértices en las costuras: se vuelven a unir
    u, ix = np.unique(np.round(v, 5), axis=0, return_inverse=True)
    ix = ix.reshape(-1)
    si = np.frombuffer(b, "u1", n * 4, m["si"]).reshape(-1, 4)
    sw = np.frombuffer(b, "u1", n * 4, m["sw"]).reshape(-1, 4) / 255
    primero = np.zeros(len(u), int)
    primero[ix[::-1]] = np.arange(n)[::-1]
    f = ix[f]
    f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(u.tolist(), [], f.tolist())
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    me.materials.append(mat)
    o = bpy.data.objects.new(nombre, me)
    if nombre != "armaR":
        grupos = {}
        for k in range(4):
            for j, vv in enumerate(primero):
                w = sw[vv, k]
                if w > 0:
                    g = cadena[si[vv, k]]
                    grupos.setdefault(g, []).append((j, float(w)))
        for g, L in grupos.items():
            vg = o.vertex_groups.new(name=g)
            for j, w in L:
                vg.add([j], w, "ADD")
    return o


def _mat(nombre, color, rug=0.7, metal=0.0):
    m = bpy.data.materials.new(nombre)
    m.diffuse_color = (*color, 1)
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = rug
    p.inputs["Metallic"].default_value = metal
    return m


def _hueso(eb, nombre, cabeza, cola=None, padre=None, z=None, largo=0.08):
    """sin cola: el hueso queda alineado con los ejes del juego (y arriba, z al frente)"""
    b = eb.new(nombre)
    b.head = cabeza
    b.tail = cola if cola is not None else Vector(cabeza) + Vector((0, 0, largo))
    b.align_roll(z if z is not None else Vector((0, -1, 0)))
    if padre:
        b.parent = eb[padre]
    return b


def montar(heroe, conjunto=2, malla=True):
    """deja la escena lista y devuelve (control, esqueleto, J)"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    esc = bpy.context.scene
    esc.render.fps = 60
    h, b = leer_bin(f"{heroe}_{conjunto}")
    J = {k: B(v) for k, v in h["rest"].items()}
    HD = datos_mano(heroe)

    # ---- esqueleto del juego
    ad = bpy.data.armatures.new("Esqueleto")
    esq = bpy.data.objects.new("Esqueleto", ad)
    esc.collection.objects.link(esq)
    bpy.context.view_layer.objects.active = esq
    bpy.ops.object.mode_set(mode="EDIT")
    for q in ORDEN:
        _hueso(ad.edit_bones, q, J[q], padre=PADRE[q], largo=0.02 if q in MANO else 0.07)
    zocalo = {}
    for s in "RL":
        fa = (J[f"ha{s}"] - J[f"la{s}"]).normalized()
        ax, piv = HD["ax"][s], HD["piv"][s]
        d, u = B(ax["d"]), B(ax["u"])
        zocalo[s] = J[f"ha{s}"] + fa * piv[0] + u * piv[1]
    _hueso(ad.edit_bones, "weaponR", zocalo["R"], padre="haR", largo=0.05)
    cadena = list(ORDEN)
    for c in h["chains"]:
        ant = c["p"]
        for i in range(len(c["pts"]) - 1):
            nom = f"{c['n']}.{i}"
            _hueso(ad.edit_bones, nom, B(c["pts"][i]), padre=ant, largo=0.02)
            cadena.append(nom)
            ant = nom
    bpy.ops.object.mode_set(mode="OBJECT")

    # ---- esqueleto de control
    cd = bpy.data.armatures.new("Control")
    con = bpy.data.objects.new("Control", cd)
    esc.collection.objects.link(con)
    bpy.context.view_layer.objects.active = con
    bpy.ops.object.mode_set(mode="EDIT")
    E = cd.edit_bones
    O0 = Vector((0, 0, 0))
    _hueso(E, "raiz", O0, largo=0.3)
    _hueso(E, "cadera", J["hips"], padre="raiz", largo=0.2)
    _hueso(E, "espalda", J["spine"], padre="cadera", largo=0.15)
    _hueso(E, "pecho", J["chest"], padre="espalda", largo=0.2)
    _hueso(E, "cabeza", J["neck"], padre="pecho", largo=0.25).use_inherit_rotation = False
    _hueso(E, "m_cuello", J["neck"], padre="pecho", largo=0.05)
    _hueso(E, "m_craneo", J["head"], padre="m_cuello", largo=0.05)
    fr = Vector((0, -1, 0))
    for s, g in (("R", -1), ("L", 1)):
        sh, ua, la, ha = (J[f"{k}{s}"] for k in ("sh", "ua", "la", "ha"))
        fa = (ha - la).normalized()
        _hueso(E, f"mano_{s}", ha, padre="raiz", largo=0.1)
        _hueso(E, f"punta_{s}", ha + 3 * fr, padre=f"mano_{s}", largo=0.1)
        _hueso(E, f"codo_{s}", (ua + ha) / 2 + Vector((0, 0.6, 0)), padre="raiz", largo=0.08)
        _hueso(E, f"m_clav_{s}", sh, ua, "pecho", fr)
        _hueso(E, f"hombro_{s}", sh, padre=f"m_clav_{s}", largo=0.1)
        _hueso(E, f"m_brazo_{s}", ua, la, f"hombro_{s}", fr)
        _hueso(E, f"m_antebrazo_{s}", la, ha, f"m_brazo_{s}", fr)
        _hueso(E, f"m_palma_{s}", ha, ha + fa * 0.09, f"m_antebrazo_{s}", fr)
        _hueso(E, f"m_giro_{s}", J[f"fw{s}"], J[f"fw{s}"] + fa * 0.05, f"m_antebrazo_{s}", fr)
        _hueso(E, f"arma_{s}", zocalo[s], padre=f"m_palma_{s}", largo=0.06)
        ul, ll, ft = (J[f"{k}{s}"] for k in ("ul", "ll", "ft"))
        suelo = Vector((ft.x, ft.y, 0))
        _hueso(E, f"pie_{s}", suelo, largo=0.12)  # sin padre: pisa en el mundo
        _hueso(E, f"talon_{s}", suelo + Vector((0, 0.055, 0)), padre=f"pie_{s}", largo=0.05)
        _hueso(E, f"bola_{s}", suelo + Vector((0, -0.135, 0)), padre=f"talon_{s}", largo=0.05)
        _hueso(E, f"tobillo_{s}", ft, padre=f"bola_{s}", largo=0.05)
        _hueso(E, f"rodilla_{s}", (ul + ft) / 2 + Vector((0, -1, 0)), padre="raiz", largo=0.08)
        _hueso(E, f"m_muslo_{s}", ul, ll, "cadera", fr)
        _hueso(E, f"m_pierna_{s}", ll, ft, f"m_muslo_{s}", fr)
    # huesos testigo: misma orientación de reposo que los del juego
    guia = dict(hips="cadera", spine="espalda", chest="pecho", neck="m_cuello", head="m_craneo")
    for s in "RL":
        guia.update({f"sh{s}": f"hombro_{s}", f"ua{s}": f"m_brazo_{s}", f"la{s}": f"m_antebrazo_{s}", f"ha{s}": f"m_palma_{s}"})
        guia.update({f"fw{s}": f"m_giro_{s}", f"ul{s}": f"m_muslo_{s}", f"ll{s}": f"m_pierna_{s}", f"ft{s}": f"m_pierna_{s}"})
    guia["weaponR"] = "arma_R"
    for q in CUERPO + ["fwR", "fwL"]:
        _hueso(E, f"t_{q}", J[q], padre=guia[q], largo=0.03)
    _hueso(E, "t_weaponR", zocalo["R"], padre="arma_R", largo=0.03)
    for q in MANO:
        if q[:2] != "fw":
            p = PADRE[q]
            _hueso(E, f"t_{q}", J[q], padre=f"m_palma_{q[-1]}" if p[:2] == "ha" else f"t_{p}", largo=0.015)
    bpy.ops.object.mode_set(mode="POSE")

    P = con.pose.bones
    for pb in P:
        pb.rotation_mode = "QUATERNION"
    for q in ("raiz", "cadera", "espalda", "pecho", "cabeza", "hombro_R", "hombro_L"):
        P[q].rotation_mode = "ZYX"
    for s in "RL":
        for q in ("pie", "talon", "bola"):
            P[f"{q}_{s}"].rotation_mode = "ZYX"

    for s in "RL":
        P[f"m_palma_{s}"].rotation_mode = "YXZ"

    def lig(hueso, tipo, obj=None, **k):
        c = P[hueso].constraints.new(tipo)
        if obj:
            c.target, c.subtarget = con, obj
        for a, v in k.items():
            setattr(c, a, v)
        return c

    lig("m_cuello", "COPY_ROTATION", "cabeza", influence=0.45, target_space="POSE", owner_space="POSE")
    lig("m_craneo", "COPY_ROTATION", "cabeza", target_space="POSE", owner_space="POSE")
    for s in "RL":
        lig(f"m_clav_{s}", "DAMPED_TRACK", f"mano_{s}", track_axis="TRACK_Y", influence=0.2)
        for ext, base, meta, polo in (
            (f"m_antebrazo_{s}", f"m_brazo_{s}", f"mano_{s}", f"codo_{s}"),
            (f"m_pierna_{s}", f"m_muslo_{s}", f"tobillo_{s}", f"rodilla_{s}"),
        ):
            c = lig(ext, "IK", meta, chain_count=2, iterations=200, use_stretch=False)
            c.pole_target, c.pole_subtarget = con, polo
            c.pole_angle = math.radians(-90 if "brazo" in ext else 90)
        # la muñeca queda firme: el puño gira con el antebrazo y el arma bascula dentro de él
        # (`clave.py` escribe el giro del puño como curva; el primer enlace solo sirve hasta entonces)
        lig(f"m_palma_{s}", "LOCKED_TRACK", f"punta_{s}", track_axis="TRACK_Z", lock_axis="LOCK_Y").name = "giro"
        lig(f"m_palma_{s}", "DAMPED_TRACK", f"punta_{s}", track_axis="TRACK_Z", influence=0.3)
        lig(f"arma_{s}", "DAMPED_TRACK", f"punta_{s}", track_axis="TRACK_Z")
        lig(f"m_giro_{s}", "COPY_ROTATION", f"m_palma_{s}", influence=0.6, use_x=False, use_z=False, target_space="LOCAL", owner_space="LOCAL")
        lig(f"t_ft{s}", "COPY_ROTATION", f"tobillo_{s}", target_space="POSE", owner_space="POSE")
    # el esqueleto del juego sigue a los testigos
    for q in ORDEN + ["weaponR"]:
        c = esq.pose.bones[q].constraints.new("COPY_TRANSFORMS")
        c.target, c.subtarget = con, f"t_{q}"
    bpy.ops.object.mode_set(mode="OBJECT")

    for bn in cd.bones:
        if bn.name[:2] in ("t_", "m_"):
            bn.hide = True
        bn.use_deform = False

    if malla:
        piel = _mat("Piel", (0.36, 0.2, 0.12))
        tela = _mat("Tela", (0.45, 0.07, 0.05))
        oro = _mat("Oro", (0.75, 0.48, 0.14), 0.35, 0.8)
        for q, m in (("cuerpo", piel), ("cabeza", oro), ("torso", tela), ("manos", oro), ("cintura", tela), ("pies", oro), ("manto", tela), ("armaR", oro)):
            o = _malla(q, h, b, cadena, m)
            esc.collection.objects.link(o)
            o.parent = esq
            if q == "armaR":
                # la hoja sale por +z del juego y gira hasta alinearse con el puño
                o.parent_type = "BONE"
                o.parent_bone = "weaponR"
                bn = ad.bones["weaponR"]
                g = Matrix.Rotation(math.radians(-135), 3, "Z")
                m4 = (C @ g @ C.transposed()).to_4x4()
                o.matrix_parent_inverse = Matrix.Identity(4)
                o.matrix_basis = Matrix.Translation((0, -bn.length, 0)) @ (C.transposed() @ (C @ g @ C.transposed())).to_4x4()
            else:
                o.modifiers.new("Esqueleto", "ARMATURE").object = esq
    esq["heroe"] = con["heroe"] = heroe
    return con, esq, J, HD
