"""Oclusión ambiental por vértice con Cycles; la usan la piel y las prendas."""

import bpy
import numpy as np

import base


def vertices(V, caras, dist=0.12, muestras=48):
    o = base.malla("ao", V, [tuple(dict.fromkeys(int(i) for i in f)) for f in caras])
    me = o.data
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    a = me.color_attributes.new("AO", "FLOAT_COLOR", "POINT")
    me.color_attributes.active_color = a
    m = bpy.data.materials.new("ao")
    me.materials.append(m)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = muestras
    w = sc.world or bpy.data.worlds.new("w")
    sc.world = w
    w.light_settings.distance = dist
    sc.render.bake.target = "VERTEX_COLORS"
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.bake(type="AO")
    c = np.zeros(len(V) * 4, "f")
    me.color_attributes["AO"].data.foreach_get("color", c)
    sc.render.bake.target = "IMAGE_TEXTURES"
    bpy.data.objects.remove(o, do_unlink=True)
    return c.reshape(-1, 4)[:, 0]
