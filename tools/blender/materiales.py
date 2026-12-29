"""Materiales por capas para hornear. Cada uno da color, rugosidad, metal y relieve a partir de la posición en reposo."""

import bpy
import numpy as np
import patrones

# tipo de superficie que lee el sombreador del juego: 1 piel, 2 cuero, 3 metal, 4 tela, 5 hueso, 6 pelo y pluma, 7 laca o esmalte
# rug, metal, rug_var: rugosidad y cuánto varía · grano: detalle · desg: color del canto gastado · suc: mugre en las grietas
B = dict(srf=0, metal=0.0, rug=0.7, rug_var=0.12, var=0.25, esc=22, grano=None, alt=0.0006, desg=None, desg_k=0.7, desg_m=None, suc=0.6, suc_c=(0.02, 0.015, 0.011))
M = {
    "piel": dict(srf=1, rug=0.52, rug_var=0.10, var=0.16, esc=30, grano="poros", alt=0.00035, suc=0.35, suc_c=(0.09, 0.025, 0.015)),
    "tela": dict(srf=4, rug=0.84, rug_var=0.07, var=0.20, esc=11, grano="trama", alt=0.0006, desg=(0.32, 0.29, 0.25), desg_k=0.35),
    "lana": dict(srf=4, rug=0.92, rug_var=0.05, var=0.24, esc=10, grano="trama", alt=0.0009, desg=(0.30, 0.26, 0.21), desg_k=0.3, suc=0.7, suc_c=(0.05, 0.035, 0.02)),
    "lino": dict(srf=4, rug=0.76, rug_var=0.08, var=0.10, esc=9, grano="trama_fina", alt=0.0004, suc=0.55, suc_c=(0.10, 0.07, 0.04)),
    "cuero": dict(srf=2, rug=0.58, rug_var=0.2, var=0.45, esc=18, grano="cuero", alt=0.0009, desg=(0.42, 0.26, 0.14), desg_k=0.65, desg_m=0),
    "hierro": dict(srf=3, metal=1.0, rug=0.44, rug_var=0.1, var=0.14, esc=26, grano="rayones", alt=0.0005, desg=(0.80, 0.81, 0.83), desg_k=0.85, suc=0.75, suc_c=(0.10, 0.045, 0.02), oxido=0.16),
    "acero": dict(srf=3, metal=1.0, rug=0.24, rug_var=0.06, var=0.08, esc=30, grano="rayones", alt=0.00025, desg=(0.92, 0.93, 0.95), desg_k=0.8, suc=0.6, suc_c=(0.09, 0.05, 0.03), oxido=0.03),
    "temple": dict(srf=3, metal=1.0, rug=0.14, rug_var=0.04, var=0.06, esc=30, grano="temple", alt=0.0002, desg=(0.95, 0.95, 0.96), desg_k=0.8, suc=0.4),
    "oro": dict(srf=3, metal=1.0, rug=0.30, rug_var=0.09, var=0.1, esc=30, grano="martillado", alt=0.0007, desg=(1.0, 0.80, 0.42), desg_k=0.7, suc=0.85, suc_c=(0.07, 0.03, 0.012)),
    "plata": dict(srf=3, metal=1.0, rug=0.24, rug_var=0.09, var=0.08, esc=30, grano="martillado", alt=0.0005, desg=(0.97, 0.97, 0.98), desg_k=0.7, suc=0.85, suc_c=(0.05, 0.05, 0.06)),
    "bronce": dict(srf=3, metal=1.0, rug=0.40, rug_var=0.1, var=0.18, esc=24, grano="martillado", alt=0.0007, desg=(0.90, 0.62, 0.33), desg_k=0.8, suc=0.85, suc_c=(0.03, 0.13, 0.10)),
    "obsidiana": dict(srf=7, rug=0.09, rug_var=0.08, var=0.2, esc=20, grano="concoide", alt=0.0012, desg=(0.20, 0.17, 0.24), desg_k=0.6, suc=0.2),
    "losa": dict(srf=7, rug=0.82, rug_var=0.12, var=0.35, esc=26, grano="roca", alt=0.0014, desg=(0.30, 0.28, 0.21), desg_k=0.4, suc=0.7),
    "jade": dict(srf=7, rug=0.2, rug_var=0.1, var=0.6, esc=45, grano="liso", desg=(0.25, 0.55, 0.36), desg_k=0.4),
    "turquesa": dict(srf=7, rug=0.34, rug_var=0.12, var=0.4, esc=50, grano="grietas", alt=0.0004, desg=(0.30, 0.66, 0.62), desg_k=0.4),
    "mosaico": dict(srf=7, rug=0.30, rug_var=0.16, var=0.45, esc=40, grano="mosaico", alt=0.0014, suc=0.7),
    "teselas": dict(srf=7, rug=0.26, rug_var=0.12, var=0.05, esc=40, grano="teselas", alt=0.0012, suc=0.6),
    "jaguar": dict(srf=6, rug=0.72, rug_var=0.08, var=0.25, esc=40, grano="jaguar", alt=0.0014, suc=0.6),
    "esmalte": dict(srf=7, rug=0.26, rug_var=0.14, var=0.2, esc=30, grano="liso", desg=(1.0, 0.78, 0.38), desg_k=0.75, desg_m=1.0, suc=0.6),
    "nemes": dict(srf=4, metal=0.85, rug=0.42, rug_var=0.12, var=0.15, esc=20, grano="trama_fina", alt=0.0005, suc=0.6),
    "laca": dict(srf=7, rug=0.22, rug_var=0.16, var=0.2, esc=30, grano="liso", desg=(0.42, 0.16, 0.06), desg_k=0.6, desg_m=0, suc=0.4),
    "mascara": dict(srf=7, rug=0.30, rug_var=0.12, var=0.08, esc=24, grano="mascara", alt=0.0003, desg=(0.50, 0.36, 0.22), desg_k=0.35, suc=0.8, suc_c=(0.16, 0.08, 0.05)),
    "madera": dict(srf=2, rug=0.62, rug_var=0.16, var=0.35, esc=12, grano="vetas", alt=0.0009, desg=(0.45, 0.30, 0.17), desg_k=0.7),
    "madera_pintada": dict(srf=2, rug=0.66, rug_var=0.16, var=0.3, esc=12, grano="vetas", alt=0.0011, desg=(0.34, 0.22, 0.12), desg_k=0.9, pintura=0.55),
    "hueso": dict(srf=5, rug=0.6, rug_var=0.14, var=0.25, esc=24, grano="grietas", alt=0.0006, desg=(0.88, 0.82, 0.68), desg_k=0.5, suc=0.9, suc_c=(0.13, 0.07, 0.035)),
    "asta": dict(srf=5, rug=0.66, rug_var=0.12, var=0.45, esc=26, grano="vetas", alt=0.0014, desg=(0.72, 0.62, 0.46), desg_k=0.8, suc=0.8),
    "pelo": dict(srf=6, rug=0.55, rug_var=0.12, var=0.55, esc=90, grano="mechas", alt=0.0016, suc=0.75),
    "pelo_lobo": dict(srf=6, rug=0.86, rug_var=0.06, var=0.7, esc=70, grano="mechas", alt=0.0022, suc=0.8),
    "pluma": dict(srf=6, rug=0.48, rug_var=0.12, var=0.4, esc=50, grano="barbas", alt=0.0006, suc=0.5),
    "hoja": dict(srf=4, rug=0.62, rug_var=0.12, var=0.5, esc=30, grano="nervios", alt=0.0010, desg=(0.34, 0.24, 0.08), desg_k=0.7, desg_m=0),
    "soga": dict(srf=4, rug=0.92, rug_var=0.04, var=0.4, esc=60, grano="mechas", alt=0.0012, suc=0.8),
    "papel": dict(srf=4, rug=0.88, rug_var=0.04, var=0.12, esc=20, grano="liso", suc=0.4, suc_c=(0.2, 0.13, 0.07)),
    "roca": dict(srf=0, rug=0.88, rug_var=0.10, var=0.42, esc=9, grano="roca", alt=0.0022, desg=(0.62, 0.58, 0.52), desg_k=0.6, suc=0.9, suc_c=(0.035, 0.030, 0.034)),
    "brillo": dict(srf=0, rug=0.35, rug_var=0.05, var=0.1, esc=30, grano="liso", suc=0.0),
}
SRF = {k: v["srf"] for k, v in M.items()}


class R:
    """atajos para enlazar nodos: cada operación devuelve el conector de salida"""

    def __init__(s, nombre):
        s.m = bpy.data.materials.get(nombre)
        if s.m:
            bpy.data.materials.remove(s.m)
        s.m = bpy.data.materials.new(nombre)
        s.m.use_nodes = True
        s.t = s.m.node_tree
        s.t.nodes.clear()
        s.x = 0

    def n(s, tipo, *ent, sal=0, **pr):
        q = s.t.nodes.new(tipo)
        s.x += 1
        q.location = (s.x * 60, -(s.x % 9) * 160)
        for k, v in pr.items():
            setattr(q, k, v)
        for i, e in enumerate(ent):
            if e is None:
                continue
            s.pon(q.inputs[i], e)
        return q.outputs[sal]

    def pon(s, a, e):
        if isinstance(e, bpy.types.NodeSocket):
            s.t.links.new(e, a)
        elif hasattr(a.default_value, "__len__"):
            e = tuple(e) if hasattr(e, "__len__") else (e,) * 3
            a.default_value = (*e, 1)[: len(a.default_value)] if len(e) < len(a.default_value) else e
        else:
            a.default_value = e

    def mat(s, op, a, b=None, c=None, sat=False):
        return s.n("ShaderNodeMath", a, b, c, operation=op, use_clamp=sat)

    def rampa(s, x, a, b, c=0.0, d=1.0):
        return s.n("ShaderNodeMapRange", x, a, b, c, d, interpolation_type="SMOOTHSTEP")

    def mezcla(s, f, a, b, modo="MIX"):
        q = s.t.nodes.new("ShaderNodeMix")
        q.data_type, q.blend_type = "RGBA", modo
        for i, e in ((0, f), (6, a), (7, b)):
            s.pon(q.inputs[i], e)
        return q.outputs[2]

    def entre(s, f, a, b):
        q = s.t.nodes.new("ShaderNodeMix")
        for i, e in ((0, f), (2, a), (3, b)):
            s.pon(q.inputs[i], e)
        return q.outputs[0]

    def ruido(s, p, esc, det=3, rug=0.55):
        q = s.t.nodes.new("ShaderNodeTexNoise")
        s.pon(q.inputs["Vector"], p)
        q.inputs["Scale"].default_value = esc
        q.inputs["Detail"].default_value = det
        q.inputs["Roughness"].default_value = rug
        return q.outputs[0]

    def estira(s, p, k, rot=(0, 0, 0)):
        q = s.t.nodes.new("ShaderNodeMapping")
        s.pon(q.inputs[0], p)
        q.inputs["Rotation"].default_value = rot
        q.inputs["Scale"].default_value = k
        return q.outputs[0]

    def celdas(s, p, esc, modo="DISTANCE_TO_EDGE", sal="Distance"):
        q = s.t.nodes.new("ShaderNodeTexVoronoi")
        q.feature = modo
        s.pon(q.inputs["Vector"], p)
        q.inputs["Scale"].default_value = esc
        return q.outputs[sal]

    def imagen(s, img, uv, repite=True):
        q = s.t.nodes.new("ShaderNodeTexImage")
        q.image = img
        q.extension = "REPEAT" if repite else "EXTEND"
        s.pon(q.inputs[0], uv)
        return q.outputs[0], q.outputs[1]


def imagen(nombre):
    out = []
    par = patrones.TODOS[nombre]()
    for i, a in enumerate(par):
        n = f"HG_{nombre}_{'color' if i == 0 else 'datos'}"
        img = bpy.data.images.get(n)
        if not img:
            img = bpy.data.images.new(n, a.shape[1], a.shape[0], alpha=True, float_buffer=True)
            img.colorspace_settings.name = "Non-Color"
            img.alpha_mode = "CHANNEL_PACKED"
            img.pixels.foreach_set(a.astype("f").ravel())
            img.update()
        out.append(img)
    return out


def crear(nombre, tipo, dibujo=None):
    """dibujo: nombre (usa la coordenada de la pieza) o (nombre, y0, y1, repeticiones) para bandas alrededor del cuerpo"""
    p = {**B, **M[tipo]}
    r = R(nombre)
    at = lambda n, s=0: r.n("ShaderNodeAttribute", attribute_name=n, sal=s)
    P = at("reposo", 1)  # posición en reposo, ejes del juego
    C = at("C")
    uvp = at("puv", 1)
    n1 = r.ruido(P, p["esc"], 4)
    n2 = r.ruido(P, p["esc"] * 4.1, 3)
    nn = r.mat("ADD", r.mat("MULTIPLY", n1, 0.6), r.mat("MULTIPLY", n2, 0.4))
    v = p["var"]
    col = r.mezcla(1.0, C, r.n("ShaderNodeCombineColor", *[r.rampa(nn, 0.37, 0.63, 1 - v, 1 + v)] * 3), "MULTIPLY")
    alt = r.mat("MULTIPLY", nn, 0.35)
    rug = r.mat("ADD", p["rug"], r.rampa(n2, 0.36, 0.64, -p["rug_var"], p["rug_var"]))
    met = p["metal"]
    g = p["grano"]
    if g == "poros":
        c = r.celdas(P, 260, "F1")
        l = r.ruido(r.estira(P, (1, 0.45, 1)), 95, 3)
        alt = r.mat("ADD", r.mat("MULTIPLY", c, 0.45), r.mat("MULTIPLY", l, 0.6))
        col = r.mezcla(r.rampa(r.ruido(P, 14, 2), 0.42, 0.62, 0, 0.7), col, r.mezcla(1.0, col, (1.22, 0.70, 0.60), "MULTIPLY"))
    elif g in ("trama", "trama_fina"):
        # el hilo lo pone el sombreador del juego (más fino que un píxel de esta textura);
        # aquí van el cuerpo del tejido, los hilos gruesos sueltos y el uso
        gru = 1.0 if g == "trama" else 0.6
        urd = r.ruido(r.estira(P, (1, 0.045, 1)), 150, 2)
        tra = r.ruido(r.estira(P, (0.06, 1, 0.06)), 190, 2)
        caida = r.ruido(r.estira(P, (1, 0.10, 1)), 17, 3)
        hil = r.mat("ADD", r.mat("MULTIPLY", urd, 0.55), r.mat("MULTIPLY", tra, 0.45))
        alt = r.mat("ADD", r.mat("MULTIPLY", hil, 0.55 * gru), r.mat("MULTIPLY", caida, 1.1))
        col = r.mezcla(1.0, col, r.n("ShaderNodeCombineColor", *[r.rampa(hil, 0.36, 0.64, 1 - 0.13 * gru, 1 + 0.10 * gru)] * 3), "MULTIPLY")
        col = r.mezcla(1.0, col, r.n("ShaderNodeCombineColor", *[r.rampa(caida, 0.34, 0.66, 0.86, 1.10)] * 3), "MULTIPLY")
    elif g == "cuero":
        c = r.celdas(P, 130)
        a = r.celdas(r.n("ShaderNodeVectorMath", P, r.n("ShaderNodeVectorMath", r.n("ShaderNodeCombineXYZ", n1, n2, n1), (0.05, 0.05, 0.05), operation="MULTIPLY"), operation="ADD"), 27)
        ar = r.rampa(a, 0.0, 0.07)
        alt = r.mat("ADD", r.mat("MULTIPLY", r.rampa(c, 0, 0.12), 0.45), r.mat("MULTIPLY", ar, 0.5))
        col = r.mezcla(1.0, col, r.n("ShaderNodeCombineColor", *[r.rampa(alt, 0.1, 0.9, 0.42, 1.15)] * 3), "MULTIPLY")
    elif g in ("rayones", "temple"):
        q = [r.rampa(r.ruido(r.estira(P, (1, 0.05, 0.05), ro), 170, 1), 0.60, 0.70) for ro in ((0.4, 0.9, 0.2), (1.1, 0.3, 1.4))]
        ray = r.mat("MAXIMUM", *q)
        alt = r.mat("SUBTRACT", r.mat("MULTIPLY", n1, 0.8), r.mat("MULTIPLY", ray, 0.6))
        rug = r.mat("ADD", rug, r.mat("MULTIPLY", ray, 0.12))
        if g == "temple":
            u = r.n("ShaderNodeSeparateXYZ", uvp, sal=1)
            o = r.mat("ADD", u, r.mat("MULTIPLY", r.ruido(P, 60, 3), 0.16))
            f = r.rampa(o, 0.17, 0.22)
            col = r.mezcla(f, (0.92, 0.93, 0.95), r.mezcla(1.0, col, (0.72, 0.74, 0.78), "MULTIPLY"))
            rug = r.mat("ADD", rug, r.entre(f, 0.2, 0.0))
    elif g == "roca":
        # estratos, lajas y poros
        e = r.ruido(r.estira(P, (0.35, 2.6, 0.35), (0.25, 0, 0.12)), 16, 5, 0.62)
        l = r.celdas(P, 11)
        po = r.rampa(r.celdas(P, 70, "F1"), 0.08, 0.30)
        f = r.rampa(l, 0.0, 0.045)
        alt = r.mat("ADD", r.mat("MULTIPLY", e, 0.9), r.mat("ADD", r.mat("MULTIPLY", f, 0.30), r.mat("MULTIPLY", po, 0.22)))
        col = r.mezcla(1.0, col, r.n("ShaderNodeCombineColor", *[r.rampa(e, 0.34, 0.66, 0.62, 1.28)] * 3), "MULTIPLY")
        col = r.mezcla(r.mat("MULTIPLY", r.rampa(r.ruido(P, 5, 3), 0.52, 0.66), 0.45), col, r.mezcla(1.0, col, (0.72, 0.80, 1.05), "MULTIPLY"))
        col = r.mezcla(f, r.mezcla(1.0, col, (0.40, 0.36, 0.38), "MULTIPLY"), col)
        rug = r.mat("ADD", rug, r.mat("MULTIPLY", r.rampa(e, 0.4, 0.6), -0.08))
    elif g == "martillado":
        c = r.celdas(P, 95, "SMOOTH_F1")
        alt = r.mat("ADD", r.mat("MULTIPLY", c, 0.7), r.mat("MULTIPLY", n2, 0.25))
    elif g == "concoide":
        c = r.celdas(P, 42, "F1")
        alt = r.mat("SINE", r.mat("MULTIPLY", c, 34))
    elif g == "grietas":
        c = r.mat("ADD", r.celdas(P, 34), r.mat("MULTIPLY", n2, 0.05))
        f = r.rampa(c, 0.022, 0.05)
        alt = r.mat("ADD", r.mat("MULTIPLY", f, 0.7), r.mat("MULTIPLY", n1, 0.3))
        col = r.mezcla(f, r.mezcla(1.0, col, (0.35, 0.28, 0.2), "MULTIPLY"), col)
    elif g == "mosaico":
        e = 105
        bor = r.rampa(r.celdas(P, e), 0.03, 0.075)
        t = r.n("ShaderNodeSeparateColor", r.celdas(P, e, "F1", "Color"))
        y = r.n("ShaderNodeSeparateXYZ", P, sal=1)
        ban = r.rampa(r.mat("SINE", r.mat("ADD", r.mat("MULTIPLY", y, 92), 1.1)), 0.05, 0.12)
        tur = r.mezcla(t, (0.02, 0.26, 0.29), (0.10, 0.58, 0.52))
        neg = r.mezcla(t, (0.012, 0.010, 0.014), (0.05, 0.038, 0.034))
        col = r.mezcla(bor, (0.10, 0.06, 0.03), r.mezcla(ban, neg, tur))
        alt = r.mat("ADD", bor, r.mat("MULTIPLY", t, 0.35))
        rug = r.entre(ban, 0.16, 0.36)
    elif g == "teselas":
        # la banda (turquesa o lignito) la decide el color del vértice; las piedras, su celda
        e = 150
        bor = r.rampa(r.celdas(P, e), 0.03, 0.085)
        t = r.n("ShaderNodeSeparateColor", r.celdas(P, e, "F1", "Color"))
        ban = r.rampa(r.n("ShaderNodeSeparateColor", C, sal=1), 0.44, 0.56)
        tur = r.mezcla(t, (0.012, 0.20, 0.24), (0.13, 0.62, 0.54))
        neg = r.mezcla(t, (0.010, 0.009, 0.013), (0.055, 0.042, 0.038))
        col = r.mezcla(bor, (0.07, 0.040, 0.020), r.mezcla(ban, neg, tur))
        alt = r.mat("ADD", bor, r.mat("MULTIPLY", t, 0.45))
        rug = r.entre(ban, 0.14, 0.32)
    elif g == "jaguar":
        a = r.ruido(r.estira(P, (1, 0.35, 1)), 420, 2)
        alt = a
        col = r.mezcla(1.0, col, r.n("ShaderNodeCombineColor", *[r.rampa(a, 0.36, 0.64, 0.72, 1.25)] * 3), "MULTIPLY")
        w = r.n("ShaderNodeVectorMath", P, r.n("ShaderNodeVectorMath", r.n("ShaderNodeCombineXYZ", r.ruido(P, 60, 2), r.ruido(P, 71, 2), r.ruido(P, 83, 2)), (0.010, 0.010, 0.010), operation="MULTIPLY"), operation="ADD")
        d = r.celdas(w, 46, "F1")
        cor = r.rampa(r.ruido(P, 105, 1), 0.40, 0.46)
        dentro = r.rampa(d, 0.34, 0.26)
        aro = r.mat("MULTIPLY", r.mat("MULTIPLY", r.rampa(d, 0.26, 0.31), r.rampa(d, 0.46, 0.40)), cor)
        punto = r.rampa(d, 0.07, 0.045)
        osc = r.mezcla(1.0, col, (0.62, 0.45, 0.34), "MULTIPLY")
        col = r.mezcla(dentro, col, osc)
        # sin manchas donde el color base no es pelaje (encías, hocico claro)
        s = r.n("ShaderNodeSeparateColor", C)
        manto = r.mat("MULTIPLY", r.rampa(s.node.outputs[1], 0.12, 0.2), r.rampa(s.node.outputs[2], 0.40, 0.25))
        col = r.mezcla(r.mat("MULTIPLY", r.mat("MAXIMUM", aro, punto), manto), col, (0.016, 0.012, 0.011))
    elif g == "vetas":
        a = r.ruido(r.estira(P, (1, 0.07, 0.07) if tipo != "asta" else (1, 0.16, 1)), 80, 3, 0.6)
        b_ = r.ruido(r.estira(uvp, (9, 0.6, 1)), 6, 4)
        w = r.mat("ADD", r.mat("MULTIPLY", a, 0.55), r.mat("MULTIPLY", b_, 0.45))
        alt = w
        col = r.mezcla(1.0, col, r.n("ShaderNodeCombineColor", *[r.rampa(w, 0.38, 0.6, 0.35, 1.35)] * 3), "MULTIPLY")
    elif g == "mechas":
        a = r.ruido(r.estira(P, (1, 0.10, 1)), 170, 2)
        b_ = r.ruido(r.estira(P, (1, 0.13, 1)), 60, 2)
        w = r.mat("ADD", r.mat("MULTIPLY", a, 0.5), r.mat("MULTIPLY", b_, 0.5))
        alt = w
        col = r.mezcla(1.0, col, r.n("ShaderNodeCombineColor", *[r.rampa(w, 0.39, 0.62, 0.22, 1.6)] * 3), "MULTIPLY")
    elif g in ("barbas", "nervios"):
        s = r.n("ShaderNodeSeparateXYZ", uvp, sal=0)
        t = s.node.outputs[1]
        d = r.mat("ABSOLUTE", r.mat("SUBTRACT", s, 0.5))
        f = 120 if g == "barbas" else 46
        o = r.mat("SINE", r.mat("ADD", r.mat("MULTIPLY", t, f), r.mat("MULTIPLY", d, -f * 0.55)))
        ner = r.rampa(d, 0.02, 0.05)
        alt = r.mat("ADD", r.mat("MULTIPLY", r.rampa(o, -1 if g == "barbas" else 0.6, 1), 0.5 if g == "barbas" else -0.4), r.mat("MULTIPLY", ner, -0.7))
        col = r.mezcla(1.0, col, r.n("ShaderNodeCombineColor", *[r.rampa(o, -1, 1, 0.7, 1.2)] * 3), "MULTIPLY")
        if g == "barbas":  # brillo tornasolado hacia la punta
            col = r.mezcla(r.rampa(t, 0.45, 0.95, 0, 0.5), col, r.mezcla(1.0, col, (0.7, 1.5, 2.1), "MULTIPLY"))
        else:
            col = r.mezcla(r.rampa(r.mat("ADD", d, r.mat("MULTIPLY", n2, 0.3)), 0.42, 0.62, 0, 0.7), col, (0.24, 0.13, 0.035))
    elif g == "mascara":
        s = r.n("ShaderNodeSeparateXYZ", uvp, sal=0)
        y = s.node.outputs[1]
        d = r.mat("ABSOLUTE", r.mat("SUBTRACT", s, 0.5))
        rojo = (0.42, 0.02, 0.014)
        tinta = lambda c, f, k: r.mezcla(f, c, k)
        caja = lambda x, a, b, s_=0.012: r.mat("MULTIPLY", r.rampa(x, a - s_, a + s_), r.rampa(x, b + s_, b - s_))
        col = tinta(col, r.mat("MULTIPLY", caja(d, 0.27, 0.36), caja(y, 0.79, 1.05)), rojo)  # interior de las orejas
        ce = r.mat("SUBTRACT", y, r.mat("MULTIPLY", d, 0.52))
        col = tinta(col, r.mat("MULTIPLY", caja(ce, 0.518, 0.548, 0.006), caja(d, 0.06, 0.30)), rojo)
        bi = r.mat("ADD", y, r.mat("MULTIPLY", d, 0.28))
        for h in (0.415, 0.465):
            col = tinta(col, r.mat("MULTIPLY", caja(bi, h, h + 0.016, 0.005), caja(d, 0.215, 0.33)), rojo)
        fr = r.mat("ADD", y, r.mat("MULTIPLY", d, 2.2))
        col = tinta(col, r.mat("MULTIPLY", caja(fr, 0.68, 0.80, 0.01), r.rampa(y, 0.60, 0.62)), (0.80, 0.50, 0.14))
        z = r.n("ShaderNodeSeparateXYZ", P, sal=2)
        col = tinta(col, r.rampa(z, 0.222, 0.228), (0.02, 0.015, 0.015))
        alt = r.mat("MULTIPLY", nn, 0.6)
    if p["srf"] in (2, 4) and g not in ("mechas", "nervios", "vetas"):
        # arrugas de uso: donde la prenda se dobla (codos, rodillas, cintura, axilas)
        q = r.n("ShaderNodeVectorMath", r.estira(P, (0.42, 1, 0.42), (0, 0, 0.16)), r.n("ShaderNodeVectorMath", r.n("ShaderNodeCombineXYZ", r.ruido(P, 7, 2), r.ruido(P, 9, 2), r.ruido(P, 5, 2)), (0.10, 0.10, 0.10), operation="MULTIPLY"), operation="ADD")
        cr = lambda e: r.mat("SUBTRACT", 1.0, r.mat("ABSOLUTE", r.mat("MULTIPLY", r.mat("SUBTRACT", r.ruido(q, e, 1), 0.5), 5.0)), sat=True)
        a = r.mat("ADD", r.mat("MULTIPLY", cr(21), 0.7), r.mat("MULTIPLY", cr(47), 0.3))
        a = r.mat("MULTIPLY", a, at("pli", 2))
        alt = r.mat("ADD", alt, r.mat("MULTIPLY", a, 0.014 / (p["alt"] * 4)))
        col = r.mezcla(1.0, col, r.n("ShaderNodeCombineColor", *[r.mat("ADD", 0.80, r.mat("MULTIPLY", a, 0.55))] * 3), "MULTIPLY")
    if dibujo:
        banda = isinstance(dibujo, tuple)
        nom = dibujo[0] if banda else dibujo
        ic, id_ = imagen(nom)
        if banda:
            _, y0, y1, rep = dibujo
            s = r.n("ShaderNodeSeparateXYZ", P, sal=0)
            y, z = s.node.outputs[1], s.node.outputs[2]
            vv = r.rampa(y, y0, y1)
            vv.node.interpolation_type = "LINEAR"
            vv.node.clamp = True
            if rep:
                uu = r.mat("MULTIPLY", r.mat("DIVIDE", r.mat("ARCTAN2", s, z), 2 * np.pi), rep)
                if nom in ("escamas", "lamelar"):  # tantas hileras como pida el ancho
                    vv = r.mat("MULTIPLY", vv, max(1, round((y1 - y0) * rep / 1.05)))
                if nom in ("tartan", "olas"):
                    vv = r.mat("MULTIPLY", vv, 8 if nom == "tartan" else 5)
            else:
                uu = r.rampa(r.mat("ABSOLUTE", s), 0.018, 0.145)
                uu.node.interpolation_type = "LINEAR"
            uv = r.n("ShaderNodeCombineXYZ", uu, vv)
        elif nom in patrones.BAJO:  # cenefa tejida en el bajo de la tela
            a, k = patrones.BAJO[nom]
            s = r.n("ShaderNodeSeparateXYZ", uvp, sal=0)
            uv = r.n("ShaderNodeCombineXYZ", r.mat("MULTIPLY", s, a), r.mat("MINIMUM", r.mat("MULTIPLY", r.mat("SUBTRACT", 1.0, s.node.outputs[1]), k), 0.995))
        else:
            a, b_ = patrones.REP.get(nom, (1, 1))
            uv = r.estira(uvp, (a, b_, 1))
        cc, ca = r.imagen(ic, uv, True)
        dd, _ = r.imagen(id_, uv, True)
        s = r.n("ShaderNodeSeparateColor", dd)
        ph, pm, pr = s, s.node.outputs[1], s.node.outputs[2]
        ca = r.mat("MULTIPLY", ca, r.rampa(nn, 0.16, 0.34, 0.45, 1.0))
        col = r.mezcla(ca, col, cc)
        met = r.entre(ca, met, r.mat("MULTIPLY", pm, 1.0))
        rug = r.entre(ca, rug, pr)
        alt = r.mat("ADD", alt, r.mat("MULTIPLY", ph, 2.2 if p["srf"] != 4 else 0.9))
    # cantos gastados: donde la normal redondeada se aparta de la real
    geo = r.n("ShaderNodeNewGeometry", sal=1)
    bis = r.n("ShaderNodeBevel", 0.0035, samples=4)
    dot = r.n("ShaderNodeVectorMath", bis, geo, operation="DOT_PRODUCT", sal=1)
    ao = r.n("ShaderNodeAmbientOcclusion", (1, 1, 1), 0.06, samples=4, sal=1)
    if p["desg"]:
        f = r.mat("MULTIPLY", r.rampa(dot, 0.985, 0.86), r.rampa(ao, 0.45, 0.8))
        f = r.mat("MULTIPLY", f, r.rampa(nn, 0.36, 0.56, 0.25, 1.0), sat=True)
        if p.get("pintura"):
            f = r.mat("MAXIMUM", f, r.mat("MULTIPLY", r.rampa(r.ruido(P, 34, 5, 0.65), 0.53, 0.60), p["pintura"]))
        f = r.mat("MULTIPLY", f, p["desg_k"])
        col = r.mezcla(f, col, p["desg"])
        if p["desg_m"] is not None:
            met = r.entre(f, met, p["desg_m"])
        rug = r.mat("ADD", rug, r.mat("MULTIPLY", f, -0.08 if p["metal"] else 0.12))
        alt = r.mat("SUBTRACT", alt, r.mat("MULTIPLY", f, 0.4))
    # mugre y óxido en los rincones
    if p["suc"]:
        f = r.mat("MULTIPLY", r.rampa(r.mat("ADD", ao, r.mat("MULTIPLY", n1, 0.35)), 1.02, 0.55), p["suc"], sat=True)
        col = r.mezcla(f, col, r.mezcla(0.45, p["suc_c"], r.mezcla(1.0, col, (0.5, 0.45, 0.4), "MULTIPLY")))
        rug = r.entre(f, rug, 0.88)
        met = r.entre(r.mat("MULTIPLY", f, 0.75), met, 0.0)
    if p.get("oxido"):
        f = r.mat("MULTIPLY", r.rampa(r.ruido(P, 19, 6, 0.68), 0.56, 0.68), p["oxido"])
        col = r.mezcla(f, col, (0.17, 0.065, 0.025))
        rug = r.entre(f, rug, 0.9)
        met = r.entre(f, met, 0.15)
    rug = r.mat("MINIMUM", r.mat("MAXIMUM", rug, 0.05), 1.0)
    bump = r.t.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = p["alt"] * 4.0
    r.pon(bump.inputs["Height"], alt)
    if p["srf"] in (3, 7, 2, 5):
        r.pon(bump.inputs["Normal"], bis)
    # salidas: se conmutan para cada pasada del horneado
    em = r.t.nodes.new("ShaderNodeEmission")
    di = r.t.nodes.new("ShaderNodeBsdfDiffuse")
    out = r.t.nodes.new("ShaderNodeOutputMaterial")
    r.pon(di.inputs["Normal"], bump.outputs[0])
    aog = r.n("ShaderNodeAmbientOcclusion", (1, 1, 1), 0.16, samples=6, sal=1)
    orm = r.n("ShaderNodeCombineColor", aog, rug, met)
    img = r.t.nodes.new("ShaderNodeTexImage")
    img.name = "DESTINO"
    r.t.nodes.active = img
    r.m["srf"] = p["srf"]
    PASADAS[r.m.name] = dict(color=col, orm=orm)
    return r.m


def grabar(mats, img):
    """suma a cada material el relieve grabado: normales nítidas, mugre en el surco y brillo en el resalte"""
    if img is None:
        return
    for m in mats:
        t = m.node_tree
        im = t.nodes.new("ShaderNodeTexImage")
        im.image, im.interpolation, im.extension = img, "Cubic", "EXTEND"
        s = t.nodes.new("ShaderNodeSeparateColor")
        t.links.new(im.outputs[0], s.inputs[0])
        di = next(n for n in t.nodes if n.type == "BSDF_DIFFUSE")
        viejo = di.inputs["Normal"].links[0].from_socket
        b = t.nodes.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = 1.0
        b.inputs["Distance"].default_value = 1.6
        t.links.new(s.outputs[0], b.inputs["Height"])
        t.links.new(viejo, b.inputs["Normal"])
        t.links.new(b.outputs[0], di.inputs["Normal"])
        k = PASADAS[m.name]

        def mez(modo, f, a, bb):
            q = t.nodes.new("ShaderNodeMix")
            q.data_type, q.blend_type = "RGBA", modo
            for i, e in ((0, f), (6, a), (7, bb)):
                if isinstance(e, bpy.types.NodeSocket):
                    t.links.new(e, q.inputs[i])
                else:
                    q.inputs[i].default_value = e if not hasattr(e, "__len__") else (*e, 1)
            return q.outputs[2]

        def por(a, f):
            q = t.nodes.new("ShaderNodeMath")
            q.operation = "MULTIPLY"
            t.links.new(a, q.inputs[0])
            q.inputs[1].default_value = f
            return q.outputs[0]

        metal = m["srf"] == 3
        surco, alto = s.outputs[1], s.outputs[2]
        c = mez("MULTIPLY", por(surco, 0.85), k["color"], (0.20, 0.15, 0.12))
        k["color"] = mez("ADD", por(alto, 0.22 if metal else 0.10), c, (0.55, 0.50, 0.42))
        # r oclusión · g rugosidad · b metal
        k["orm"] = mez("MIX", por(surco, 0.55), k["orm"], (0.55, 0.85, 0.35 if metal else 0.0))


PASADAS = {}


def pasada(m, cual):
    t = m.node_tree
    out = next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL")
    if cual == "normal":
        t.links.new(next(n for n in t.nodes if n.type == "BSDF_DIFFUSE").outputs[0], out.inputs[0])
        return
    em = next(n for n in t.nodes if n.type == "EMISSION")
    t.links.new(PASADAS[m.name][cual], em.inputs[0])
    t.links.new(em.outputs[0], out.inputs[0])
