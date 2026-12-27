"""Hornea las acciones del control en un esqueleto limpio y las saca en glTF (.glb), con sus tiempos como datos extra."""

import json
import os
import struct

import bpy
from mathutils import Vector

import rig as R

FPS = 60


def _tramos(p, dur, n, ciclo):
    """tramos [desde, hasta] en los que el pie está clavado en el suelo"""
    o, desde = [], None
    for i in range(n + 1):
        a, b = p[max(0, i - 1)][0], p[min(n, i + 1)][0]
        v = Vector((b.x - a.x, b.y - a.y, b.z - a.z)).length * FPS / (min(n, i + 1) - max(0, i - 1))
        quieto = p[i][0].y < 0.012 and v < 0.25
        if quieto and desde is None:
            desde = i
        if desde is not None and (not quieto or i == n):
            if i - desde >= 2:
                o += [round(desde / FPS, 3), round(min(dur, i / FPS) if not (i == n and quieto) else dur + (0 if ciclo else 9), 3)]
            desde = None
    return o


def _esqueleto(T):
    ad = bpy.data.armatures.new("Osvald")
    o = bpy.data.objects.new("Osvald", ad)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    J = T.esq.data.bones
    for q in R.ORDEN + ["weaponR"]:
        R._hueso(ad.edit_bones, q, J[q].head_local, padre="haR" if q == "weaponR" else R.PADRE[q], largo=0.03)
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in o.pose.bones:
        pb.rotation_mode = "QUATERNION"
    return o


# dones que Osvald ya no tiene: siguen en el .blend, pero el juego no los descarga
SIN_USO = {"sk_fuego", "sk_sombra"}


def glb(T, ruta):
    esc = bpy.context.scene
    datos = {n: T.hornear(n, FPS) for n in T.G if n not in SIN_USO}
    o = _esqueleto(T)
    o.animation_data_create()
    esc.render.fps = FPS
    J = {k: R.C.transposed() @ b.head_local for k, b in o.data.bones.items()}
    nuevas, extras = [], {}
    for n, d in datos.items():
        g = T.G[n][0]
        act = bpy.data.actions.new("glb_" + n)
        ranura = act.slots.new(id_type="OBJECT", name=o.name)
        bolsa = act.layers.new("Capa").strips.new(type="KEYFRAME").channelbag(ranura, ensure=True)

        def curva(ruta_, k, V):
            fc = bolsa.fcurves.ensure(ruta_, index=k)
            fc.keyframe_points.add(len(V))
            fc.keyframe_points.foreach_set("co", [x for i, v in enumerate(V) for x in (i, v)])
            fc.keyframe_points.foreach_set("interpolation", [1] * len(V))
            fc.update()

        for b, L in d["Q"].items():
            for k in range(4):
                curva(f'pose.bones["{b}"].rotation_quaternion', k, [q[k] for q in L])
        for k in range(3):
            curva('pose.bones["hips"].location', k, [h[k] - J["hips"][k] for h in d["H"]])
            if max(abs(x[k] - 1) for x in d["est"]) > 1e-3:
                curva('pose.bones["weaponR"].scale', k, [x[k] for x in d["est"]])
        m = {k: v for k, v in g.meta.items()}
        m.update(dur=g.dur, bucle=g.bucle, apoyoR=_tramos(d["pies"]["R"], g.dur, d["n"], g.bucle), apoyoL=_tramos(d["pies"]["L"], g.dur, d["n"], g.bucle))
        extras[n] = m
        act.frame_range = (0, d["n"])
        act.use_frame_range = True
        nuevas.append((n, act, ranura))
    # solo estas acciones llevan su nombre limpio mientras se exporta
    viejas = [(v[1], n) for n, v in T.G.items()]
    for a, nom in viejas:
        a.name = "_" + nom
    for n, act, ranura in nuevas:
        act.name = n
        t = o.animation_data.nla_tracks.new()
        t.name = n
        s = t.strips.new(n, 0, act)
        s.action_slot = ranura
        t.mute = True
    for q in esc.objects:
        q.select_set(q is o)
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(ruta), export_format="GLB", use_selection=True, export_yup=True, export_extras=True, export_apply=False,
        export_animations=True, export_animation_mode="NLA_TRACKS", export_force_sampling=True, export_frame_step=1,
        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=True, export_morph=False, export_skins=True, export_materials="NONE",
    )
    bpy.data.objects.remove(o)
    for n, act, _ in nuevas:
        bpy.data.actions.remove(act)
    for a, nom in viejas:
        a.name = nom
    esc.render.fps = 30
    _anotar(ruta, extras)
    print(ruta, os.path.getsize(ruta) // 1024, "KB")


def _anotar(ruta, extras):
    """golpe, final, avance y apoyos de cada gesto viajan dentro del .glb (animations[].extras)"""
    b = open(ruta, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20 : 20 + n])
    for a in j["animations"]:
        a["extras"] = extras[a["name"]]
    t = json.dumps(j, separators=(",", ":")).encode()
    t += b" " * (-len(t) % 4)
    resto = b[20 + n :]
    open(ruta, "wb").write(b[:8] + struct.pack("<II", 20 + len(t) + len(resto), len(t)) + b[16:20] + t + resto)


def blend(T, ruta):
    """el archivo editable: control, cuerpo y una acción por movimiento"""
    n, (g, act, ranura) = next(iter(T.G.items()))
    T.con.animation_data.action, T.con.animation_data.action_slot = act, ranura
    esc = bpy.context.scene
    esc.frame_start, esc.frame_end = 0, round(g.dur * 30)
    T.esq.hide_set(True)
    T.con.show_in_front = True
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(ruta), compress=True)
    print(ruta, os.path.getsize(ruta) // 1024, "KB")
