"""Hoja de contactos: dibuja cuadros de una acción para revisar poses y arcos sin abrir Blender."""

import math

import bpy
import numpy as np
from mathutils import Vector


def preparar(w=200, h=250):
    e = bpy.context.scene
    e.render.engine = "CYCLES"
    e.cycles.samples = 3
    e.cycles.use_denoising = False
    e.cycles.max_bounces = 1
    e.render.use_persistent_data = True
    e.render.resolution_x, e.render.resolution_y = w, h
    e.view_settings.view_transform = "Standard"
    mundo = bpy.data.worlds.new("Mundo")
    e.world = mundo
    next(n for n in mundo.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (0.42, 0.46, 0.52, 1)
    cam = bpy.data.objects.new("Camara", bpy.data.cameras.new("Camara"))
    e.collection.objects.link(cam)
    cam.data.lens = 55
    e.camera = cam
    s = bpy.data.objects.new("Sol", bpy.data.lights.new("Sol", "SUN"))
    s.data.energy, s.rotation_euler = 3.5, (0.7, 0.35, 0.4)
    e.collection.objects.link(s)
    bpy.ops.mesh.primitive_plane_add(size=40)
    m = bpy.data.materials.new("Suelo")
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    k = nt.nodes.new("ShaderNodeTexChecker")
    k.inputs["Scale"].default_value = 80
    k.inputs[1].default_value, k.inputs[2].default_value = (0.3, 0.32, 0.35, 1), (0.42, 0.44, 0.48, 1)
    nt.links.new(k.outputs[0], p.inputs["Base Color"])
    bpy.context.object.data.materials.append(m)
    return cam


def foto(cam, centro, az, dist=4.6, alto=1.5):
    c = Vector((centro[0], -centro[2], 0.92))
    cam.location = c + Vector((math.sin(az) * dist, -math.cos(az) * dist, alto - 0.92))
    cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.render.filepath = "/tmp/_v.png"
    bpy.ops.render.render(write_still=True)
    import cv2

    return cv2.imread("/tmp/_v.png")


def hoja(taller, nombre, tiempos, vistas=(0.75, -1.2), salida="/tmp/hoja.jpg", cols=10):
    import cv2

    cam = bpy.data.objects.get("Camara") or preparar()
    g, act, ranura = taller.G[nombre]
    A = taller.con.animation_data
    A.action, A.action_slot = act, ranura
    filas = []
    for t in tiempos:
        e = taller.poner(t * 30)
        r = e["raiz"].matrix.translation
        F = [foto(cam, (r.x, 0, -r.y), a) for a in vistas]
        im = np.vstack(F)
        cv2.putText(im, f"{t:.2f}", (5, 16), 0, 0.45, (255, 255, 255), 1, cv2.LINE_AA)
        filas.append(im)
    while len(filas) % cols:
        filas.append(np.zeros_like(filas[0]))
    L = [np.hstack(filas[i : i + cols]) for i in range(0, len(filas), cols)]
    cv2.imwrite(salida, np.vstack(L), [cv2.IMWRITE_JPEG_QUALITY, 88])
