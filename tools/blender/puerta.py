"""La puerta de la definitiva de Osvald: una falsa puerta egipcia de dos hojas, con las doce horas de la noche en el marco.

    python3 tools/blender/puerta.py [--ver]   → public/campeones/sacerdote_puerta.glb
"""

import math
import os
import random
import sys

import bpy  # antes que bmesh: es quien lo trae
import bmesh  # isort: skip
from mathutils import Matrix, Vector

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
SALE = os.path.join(RAIZ, "public", "campeones", "sacerdote_puerta.glb")
TEX = 1024
random.seed(12)

bpy.ops.wm.read_factory_settings(use_empty=True)
E = bpy.context.scene
PIEDRA, ORO = 0, 1


# ---------------------------------------------------------------- geometría (x ancho, y fondo, z alto; el frente mira a -y)
class Obra:
    def __init__(self):
        self.b = bmesh.new()

    def caja(self, x0, x1, y0, y1, z0, z1, mat=PIEDRA, bisel=0.012, tras=None):
        r = bmesh.ops.create_cube(self.b, size=1)
        M = Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1))
        bmesh.ops.transform(self.b, matrix=(tras or Matrix()) @ M, verts=r["verts"])
        f = list({q for v in r["verts"] for q in v.link_faces})
        for q in f:
            q.material_index = mat
        if bisel:
            a = list({q for v in r["verts"] for q in v.link_edges})
            n = bmesh.ops.bevel(self.b, geom=a, offset=bisel, segments=1 if bisel < 0.02 else 2, profile=0.6, affect="EDGES", clamp_overlap=True)
            for q in n["faces"]:
                q.material_index = mat

    def placa(self, puntos, y, alto, mat=PIEDRA, bisel=0.006, tras=None):
        """polígono (x, z) que sobresale `alto` desde el plano y"""
        T = tras or Matrix()
        v = [self.b.verts.new(T @ Vector((p[0], y, p[1]))) for p in puntos]
        f = self.b.faces.new(v)
        f.normal_update()
        if (T.to_3x3() @ Vector((0, -1, 0))).dot(f.normal) < 0:
            f.normal_flip()
        r = bmesh.ops.extrude_face_region(self.b, geom=[f])
        nv = [q for q in r["geom"] if isinstance(q, bmesh.types.BMVert)]
        nf = [q for q in r["geom"] if isinstance(q, bmesh.types.BMFace)]
        bmesh.ops.translate(self.b, verts=nv, vec=T.to_3x3() @ Vector((0, -alto, 0)))
        lados = {q for x in nv for q in x.link_faces} | {f}
        for q in lados:
            q.material_index = mat
        if bisel and nf:
            bor = list(nf[0].edges)
            n = bmesh.ops.bevel(self.b, geom=bor, offset=bisel, segments=1, affect="EDGES", clamp_overlap=True)
            for q in n["faces"]:
                q.material_index = mat
        bmesh.ops.delete(self.b, geom=[f], context="FACES_ONLY")  # la tapa pegada a la losa no se ve

    def disco(self, x, z, r, y, alto, mat=PIEDRA, n=28, bisel=0.008, tras=None):
        self.placa([(x + r * math.cos(k / n * math.tau), z + r * math.sin(k / n * math.tau)) for k in range(n)], y, alto, mat, bisel, tras)

    def aro(self, x, z, r0, r1, y, alto, mat=ORO, n=28, tras=None):
        T = tras or Matrix()
        V = [
            [self.b.verts.new(T @ Vector((x + r * math.cos(k / n * math.tau), y - h, z + r * math.sin(k / n * math.tau)))) for k in range(n)]
            for r, h in ((r0, 0), (r0 + (r1 - r0) * 0.25, alto), (r1 - (r1 - r0) * 0.25, alto), (r1, 0))
        ]
        for a, b in zip(V, V[1:]):
            for k in range(n):
                q = (a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])
                self.b.faces.new(q if T.determinant() < 0 else q[::-1]).material_index = mat

    def malla(self, nombre, origen=(0, 0, 0)):
        bmesh.ops.remove_doubles(self.b, verts=self.b.verts, dist=1e-5)
        bmesh.ops.triangulate(self.b, faces=[f for f in self.b.faces if len(f.verts) > 4])
        m = bpy.data.meshes.new(nombre)
        bmesh.ops.translate(self.b, verts=self.b.verts, vec=-Vector(origen))
        self.b.to_mesh(m)
        o = bpy.data.objects.new(nombre, m)
        o.location = origen
        E.collection.objects.link(o)
        return o


# ---------------------------------------------------------------- signos
def signo(o, k, x, z, s, y, alto, mat, tras=None):
    P = lambda L: o.placa([(x + a * s, z + b * s) for a, b in L], y, alto, mat, 0, tras)
    if k == "ankh":
        o.aro(x, z + 0.24 * s, 0.09 * s, 0.19 * s, y, alto, mat, 14, tras=tras)
        P([(-0.05, -0.48), (0.05, -0.48), (0.05, 0.05), (-0.05, 0.05)])
        P([(-0.26, -0.08), (0.26, -0.08), (0.26, 0.04), (-0.26, 0.04)])
    elif k == "agua":
        for j in (-0.24, 0, 0.24):
            z0 = [(-0.4 + 0.1 * i, j + (0.07 if i % 2 else -0.03)) for i in range(9)]
            P(z0 + [(a, b - 0.08) for a, b in reversed(z0)])
    elif k == "sol":
        o.disco(x, z, 0.15 * s, y, alto, mat, 12, 0, tras)
        o.aro(x, z, 0.24 * s, 0.32 * s, y, alto, mat, 18, tras=tras)
    elif k == "pan":
        P([(-0.3, -0.2)] + [(0.3 * math.cos(a), -0.2 + 0.42 * math.sin(a)) for a in [math.pi - math.pi * i / 10 for i in range(1, 10)]] + [(0.3, -0.2)])
    elif k == "pluma":
        P([(-0.05, -0.45), (0.05, -0.45), (0.06, -0.05), (0.18, 0.1), (0.16, 0.34), (0.02, 0.46), (-0.1, 0.3), (-0.07, 0)])
    elif k == "ojo":
        P([(-0.42, 0.04), (-0.18, 0.2), (0.12, 0.2), (0.42, 0.02), (0.36, -0.02), (0.1, 0.12), (-0.16, 0.12), (-0.36, 0.0)])
        o.disco(x - 0.02 * s, z + 0.03 * s, 0.09 * s, y, alto, mat, 10, 0, tras)
        P([(-0.36, 0.0), (0.3, -0.04), (0.3, -0.1), (-0.3, -0.07)])
        P([(-0.06, -0.09), (0.04, -0.09), (0.0, -0.36), (-0.08, -0.36)])
        P([(0.08, -0.1), (0.17, -0.1), (0.4, -0.32), (0.32, -0.36)])
    elif k == "ave":
        P([(-0.34, 0.26), (-0.2, 0.4), (-0.06, 0.38), (0.0, 0.2), (0.22, 0.02), (0.42, -0.2), (0.3, -0.24), (0.06, -0.14), (-0.12, -0.1), (-0.2, 0.08), (-0.2, 0.24)])
        P([(-0.05, -0.12), (0.03, -0.13), (0.03, -0.4), (-0.12, -0.42), (-0.12, -0.36), (-0.05, -0.34)])
    elif k == "cesta":
        P([(-0.34, 0.08), (0.34, 0.08), (0.2, -0.16), (-0.2, -0.16)])
    elif k == "yed":
        P([(-0.14, -0.45), (0.14, -0.45), (0.08, 0.1), (0.2, 0.1), (0.2, 0.17), (0.08, 0.17), (0.08, 0.22), (0.18, 0.22), (0.18, 0.29), (0.08, 0.29), (0.08, 0.42), (-0.08, 0.42), (-0.08, 0.29), (-0.18, 0.29), (-0.18, 0.22), (-0.08, 0.22), (-0.08, 0.17), (-0.2, 0.17), (-0.2, 0.1), (-0.08, 0.1)])


SIGNOS = ["ankh", "agua", "sol", "pan", "pluma", "ojo", "ave", "cesta", "yed"]
W, H = 0.84, 2.95  # media luz de la puerta y su alto

# ---------------------------------------------------------------- marco
m = Obra()
m.caja(-1.75, 1.75, -0.5, 0.42, 0, 0.16, bisel=0.03)
m.caja(-1.62, 1.62, -0.4, 0.36, 0.16, 0.3, bisel=0.025)
for s in (-1, 1):
    X = lambda a, b: (min(a * s, b * s), max(a * s, b * s))
    m.caja(*X(W, W + 0.17), -0.16, 0.24, 0.3, H + 0.07, bisel=0.014)
    m.caja(*X(W + 0.17, W + 0.42), -0.24, 0.28, 0.3, H + 0.31, bisel=0.018)
    m.caja(*X(W + 0.42, W + 0.68), -0.32, 0.32, 0.3, H + 0.51, bisel=0.022)
    # baquetón de las esquinas, atado con cintas de oro
    for k in range(17):
        z = 0.32 + k * (H + 0.4) / 17
        a = (W + 0.72) * s
        m.caja(a - 0.055, a + 0.055, -0.36, -0.25, z, z + (H + 0.4) / 17 - 0.03, bisel=0.03)
        if k % 4 == 3:
            m.caja(a - 0.065, a + 0.065, -0.372, -0.238, z + 0.16, z + 0.2, ORO, bisel=0.008)
    # columna de signos del marco ancho: seis horas por lado, cada una con su hueco para la luz
    for k in range(6):
        z = 0.62 + k * 0.5
        x = (W + 0.55) * s
        m.aro(x, z, 0.075, 0.105, -0.32, 0.02, ORO, 18)
        signo(m, SIGNOS[(k * 2 + (s > 0)) % 9], x, z + 0.25, 0.2, -0.32, 0.016, PIEDRA)
    for k in range(9):
        signo(m, SIGNOS[(k * 4 + 2 * (s > 0) + 1) % 9], (W + 0.295) * s, 0.55 + k * 0.33, 0.22, -0.24, 0.014, ORO if k % 3 == 1 else PIEDRA)
# dinteles
m.caja(-W - 0.17, W + 0.17, -0.16, 0.24, H + 0.06, H + 0.3, bisel=0.014)
m.caja(-W - 0.42, W + 0.42, -0.24, 0.28, H + 0.3, H + 0.5, bisel=0.018)
m.caja(-W - 0.68, W + 0.68, -0.32, 0.32, H + 0.5, H + 0.86, bisel=0.022)
for k in range(11):
    signo(m, SIGNOS[(k * 5 + 3) % 9], -1.1 + k * 0.22, H + 0.4, 0.15, -0.24, 0.012, PIEDRA)
# gola: la cornisa que se abre hacia fuera, con sus hojas
n = 23
for k in range(n):
    x0, x1 = -1.62 + 3.24 * k / n, -1.62 + 3.24 * (k + 1) / n - 0.012
    pr = [(0.33, 0.9), (0.335, 1.0), (0.36, 1.1), (0.41, 1.2), (0.48, 1.27), (0.5, 1.29)]
    for (a, z0), (b, z1) in zip(pr, pr[1:]):
        r = [m.b.verts.new(p) for p in ((x0, -a, H + z0), (x1, -a, H + z0), (x1 + 0.006, -b, H + z1), (x0 - 0.006, -b, H + z1), (x0, 0.33, H + z0), (x1, 0.33, H + z0), (x1, 0.33, H + z1), (x0, 0.33, H + z1))]
        for q in ((0, 1, 2, 3), (5, 4, 7, 6), (4, 0, 3, 7), (1, 5, 6, 2)):
            m.b.faces.new([r[i] for i in q]).material_index = ORO if k % 4 == 1 else PIEDRA
m.caja(-1.66, 1.66, -0.38, 0.34, H + 0.84, H + 0.92, ORO, bisel=0.02)
m.caja(-1.72, 1.72, -0.53, 0.36, H + 1.28, H + 1.4, bisel=0.02)
# disco alado
zc = H + 0.68
m.disco(0, zc, 0.17, -0.32, 0.075, ORO, 36, 0.03)
m.aro(0, zc, 0.19, 0.225, -0.32, 0.05, ORO, 32)
for s in (-1, 1):
    for fila, (n, l0, l1, dz) in enumerate(((13, 0.1, 0.17, 0.08), (15, 0.12, 0.3, 0.0), (17, 0.1, 0.36, -0.07))):
        for k in range(n):
            u = k / (n - 1)
            x = s * (0.24 + u * (1.02 if fila else 0.8))
            z = zc + dz + 0.05 * math.sin(u * 3) + 0.02
            L = l1 * (1 - 0.72 * u) * 0.5 + 0.03
            w = 0.03
            i = s * 0.05 * u
            m.placa([(x - w, z), (x + w, z), (x + w + i, z - L * 0.8), (x + i, z - L), (x - w + i, z - L * 0.8)], -0.32, 0.018 + 0.012 * (2 - fila), ORO, 0)
marco = m.malla("marco")


# ---------------------------------------------------------------- hojas
def hoja(s):
    h = Obra()
    x0, x1 = (0.004, W) if s > 0 else (-W, -0.004)
    z0, z1 = 0.3, H + 0.06
    h.caja(x0, x1, -0.05, 0.05, z0, z1, bisel=0.012)
    c = (x0 + x1) / 2
    for y, cara in ((-0.05, Matrix()), (0.05, Matrix.Diagonal((1, -1, 1, 1)))):
        T = cara
        F = -0.05
        # bastidor
        for a, b in ((x0 + 0.02, x0 + 0.1), (x1 - 0.1, x1 - 0.02)):
            h.placa([(a, z0 + 0.02), (b, z0 + 0.02), (b, z1 - 0.02), (a, z1 - 0.02)], F, 0.03, PIEDRA, 0.01, T)
        for z in (0.32, 1.12, 1.98, 2.86):
            h.placa([(x0 + 0.1, z), (x1 - 0.1, z), (x1 - 0.1, z + 0.1), (x0 + 0.1, z + 0.1)], F, 0.03, PIEDRA, 0.01, T)
            for k in range(5):
                h.disco(x0 + 0.15 + k * (W - 0.3) / 4, z + 0.05, 0.022, F - 0.03, 0.018, ORO, 8, 0.006, T)
        # medio sol en cada hoja: cerrada la puerta, forman uno entero partido por la rendija
        zs = 1.6
        xi = 0.004 * s
        A = [math.pi / 2 - s * math.pi * k / 18 for k in range(19)]
        h.placa([(xi + s * 0.0, zs + 0.2)] + [(xi + abs(0.2 * math.cos(a)) * s, zs + 0.2 * math.sin(a)) for a in A[1:-1]] + [(xi, zs - 0.2)], F - 0.002, 0.045, ORO, 0.012, T)
        for k in range(1, 9):
            a = math.pi / 2 - math.pi * k / 9
            d, p = Vector((math.cos(a) * s, math.sin(a))), Vector((-math.sin(a) * s, math.cos(a)))
            q0, q1 = d * 0.25, d * (0.4 if k % 2 else 0.34)
            h.placa([(xi + v.x, zs + v.y) for v in (q0 + p * 0.02, q0 - p * 0.02, q1 - p * 0.008, q1 + p * 0.008)], F - 0.002, 0.03, ORO, 0.004, T)
        # signos arriba y abajo
        for j in range(3):
            for i in range(2):
                signo(h, SIGNOS[(j * 2 + i * 5 + (s > 0) * 3) % 9], c + (i - 0.5) * 0.3, 2.68 - j * 0.24, 0.22, F, 0.016, PIEDRA, T)
                signo(h, SIGNOS[(j * 4 + i * 2 + (s > 0)) % 9], c + (i - 0.5) * 0.3, 0.98 - j * 0.24, 0.22, F, 0.016, PIEDRA, T)
        # argolla
        h.aro(xi + s * 0.17, 1.22, 0.05, 0.075, F - 0.03, 0.03, ORO, 18, tras=T)
    return h.malla("hojaR" if s > 0 else "hojaL", (W * s, 0, 0))


hojas = [hoja(-1), hoja(1)]
objs = [marco, *hojas]

# ---------------------------------------------------------------- piedra y oro: colores cocidos a textura
bpy.context.view_layer.update()
mats = []
for nombre in ("piedra", "oro"):
    M = bpy.data.materials.new(nombre)
    M.use_nodes = True
    mats.append(M)
for o in objs:
    for M in mats:
        o.data.materials.append(M)
    o.data.polygons.foreach_set("use_smooth", [False] * len(o.data.polygons))

bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = marco
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0015, area_weight=0.6)
bpy.ops.object.mode_set(mode="OBJECT")

E.render.engine = "CYCLES"
E.cycles.device = "CPU"
E.cycles.samples = 16


def nodos(M, modo, img):
    t = M.node_tree
    t.nodes.clear()
    N = lambda k, **p: _n(t, k, p)
    sale = N("ShaderNodeOutputMaterial")
    geo = N("ShaderNodeNewGeometry")
    r1 = N("ShaderNodeTexNoise")
    r1.inputs["Scale"].default_value = 3.1
    r1.inputs["Detail"].default_value = 9
    r2 = N("ShaderNodeTexNoise")
    r2.inputs["Scale"].default_value = 42
    r2.inputs["Detail"].default_value = 6
    obj = N("ShaderNodeTexCoord")
    for r in (r1, r2):
        t.links.new(obj.outputs["Object"], r.inputs["Vector"])
    bis = N("ShaderNodeBevel", samples=6)
    bis.inputs["Radius"].default_value = 0.02
    fil = N("ShaderNodeVectorMath", operation="DOT_PRODUCT")
    t.links.new(bis.outputs[0], fil.inputs[0])
    t.links.new(geo.outputs["Normal"], fil.inputs[1])
    bor = N("ShaderNodeMapRange")  # 1 en las aristas
    bor.inputs["From Min"].default_value, bor.inputs["From Max"].default_value = 0.995, 0.86
    t.links.new(fil.outputs["Value"], bor.inputs["Value"])
    ao = N("ShaderNodeAmbientOcclusion", samples=12)
    ao.inputs["Distance"].default_value = 0.16
    oro = M.name == "oro"
    ramp = N("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    if oro:
        e[0].color, e[1].color = (0.34, 0.16, 0.035, 1), (0.95, 0.62, 0.2, 1)
    else:
        e[0].color, e[1].color = (0.018, 0.017, 0.026, 1), (0.085, 0.08, 0.1, 1)
    e[0].position, e[1].position = 0.35, 0.68
    t.links.new(r1.outputs[0], ramp.inputs[0])
    canto = N("ShaderNodeMix", data_type="RGBA")
    canto.inputs["B"].default_value = (1.0, 0.8, 0.42, 1) if oro else (0.3, 0.27, 0.27, 1)
    pes = N("ShaderNodeMath", operation="MULTIPLY")
    t.links.new(bor.outputs[0], pes.inputs[0])
    t.links.new(r2.outputs[0], pes.inputs[1])
    t.links.new(pes.outputs[0], canto.inputs["Factor"])
    t.links.new(ramp.outputs[0], canto.inputs["A"])
    hueco = N("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
    hueco.inputs["Factor"].default_value = 0.85
    t.links.new(canto.outputs["Result"], hueco.inputs["A"])
    t.links.new(ao.outputs["Color"], hueco.inputs["B"])
    dest = N("ShaderNodeTexImage", image=img)
    t.nodes.active = dest
    em = N("ShaderNodeEmission")
    if modo == "color":
        t.links.new(hueco.outputs["Result"], em.inputs[0])
        t.links.new(em.outputs[0], sale.inputs[0])
    elif modo == "orm":
        rug = N("ShaderNodeMapRange")
        rug.inputs["To Min"].default_value, rug.inputs["To Max"].default_value = (0.25, 0.5) if oro else (0.55, 0.92)
        t.links.new(r2.outputs[0], rug.inputs["Value"])
        j = N("ShaderNodeCombineColor")
        t.links.new(ao.outputs["AO"], j.inputs[0])
        t.links.new(rug.outputs[0], j.inputs[1])
        j.inputs[2].default_value = 1.0 if oro else 0.0
        t.links.new(j.outputs[0], em.inputs[0])
        t.links.new(em.outputs[0], sale.inputs[0])
    else:
        b = N("ShaderNodeBsdfPrincipled")
        rel = N("ShaderNodeBump")
        rel.inputs["Strength"].default_value = 0.35 if oro else 0.8
        rel.inputs["Distance"].default_value = 0.012
        suma = N("ShaderNodeMath", operation="MULTIPLY_ADD")
        suma.inputs[1].default_value = 0.5
        t.links.new(r2.outputs[0], suma.inputs[0])
        t.links.new(r1.outputs[0], suma.inputs[2])
        t.links.new(suma.outputs[0], rel.inputs["Height"])
        t.links.new(bis.outputs[0], rel.inputs["Normal"])
        t.links.new(rel.outputs[0], b.inputs["Normal"])
        t.links.new(b.outputs[0], sale.inputs[0])


def _n(t, k, p):
    n = t.nodes.new(k)
    for a, v in p.items():
        setattr(n, a, v)
    return n


img = {}
for modo in ("color", "orm", "normal"):
    I = bpy.data.images.new("puerta_" + modo, TEX, TEX, alpha=False)
    I.colorspace_settings.name = "sRGB" if modo == "color" else "Non-Color"
    img[modo] = I
    for M in mats:
        nodos(M, modo, I)
    E.render.bake.margin = 6
    bpy.ops.object.bake(type="NORMAL" if modo == "normal" else "EMIT", use_clear=True)
    I.pack()

# un solo material final
F = bpy.data.materials.new("puerta")
F.use_nodes = True
t = F.node_tree
b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED")
C, O, Nn = (_n(t, "ShaderNodeTexImage", {"image": img[k]}) for k in ("color", "orm", "normal"))
sep = _n(t, "ShaderNodeSeparateColor", {})
nm = _n(t, "ShaderNodeNormalMap", {})
t.links.new(C.outputs[0], b.inputs["Base Color"])
t.links.new(O.outputs[0], sep.inputs[0])
t.links.new(sep.outputs[1], b.inputs["Roughness"])
t.links.new(sep.outputs[2], b.inputs["Metallic"])
t.links.new(Nn.outputs[0], nm.inputs["Color"])
t.links.new(nm.outputs[0], b.inputs["Normal"])
for o in objs:
    o.data.materials.clear()
    o.data.materials.append(F)
    o.data.polygons.foreach_set("material_index", [0] * len(o.data.polygons))
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o], selected_editable_objects=[o]):
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))

print("triángulos", [len(o.data.loop_triangles) or sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs])
bpy.ops.export_scene.gltf(filepath=SALE, export_format="GLB", use_selection=False, export_image_format="WEBP", export_image_quality=88, export_tangents=False, export_animations=False, export_yup=True)
print("puerta", os.path.getsize(SALE) // 1024, "KB")

if "--ver" in sys.argv:
    for o, a in zip(hojas, (0.5, -0.5)):
        o.rotation_euler.z = a
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    E.collection.objects.link(cam)
    cam.location = (-3.2, -9.5, 4.2)
    cam.rotation_euler = (Vector((0, 0, 2.1)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 60
    E.camera = cam
    for p, w, c in (((-4, -5, 6), 900, (1, 0.8, 0.55)), ((4, -4, 3), 300, (0.6, 0.55, 1)), ((0, 2.5, 1.8), 500, (1, 0.75, 0.4))):
        l = bpy.data.objects.new("l", bpy.data.lights.new("l", "AREA"))
        l.data.energy, l.data.color, l.data.size = w, c, 1.5
        l.location = p
        l.rotation_euler = (Vector((0, 0, 1.8)) - l.location).to_track_quat("-Z", "Y").to_euler()
        E.collection.objects.link(l)
    E.render.resolution_x = E.render.resolution_y = 1000
    E.cycles.samples = 24
    E.render.filepath = "/tmp/pu/v.png"
    bpy.ops.render.render(write_still=True)
