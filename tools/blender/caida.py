"""Prendas con física de tela sobre un cuerpo: malla densa, simulación, horneado y suavizado.

Se puede usar suelto dentro de Blender (Scripting → Run Script):
  1. Selecciona el cuerpo (objeto activo). Si no hay ninguno, se crea un maniquí de prueba.
  2. Cambia PRENDA y TELA aquí abajo y ejecuta.
El juego lo usa a través de `soltar()` para que capas, faldas, túnicas y pantalones caigan de verdad.
"""

import bmesh
import bpy
import numpy as np

PRENDA = "capa"  # capa · falda · tunica
TELA = "algodon"  # algodon · seda · cuero · lana
CORTES = 60  # subdivisiones de la malla (mínimo 40)
FOTOGRAMAS = 50
GROSOR = 0.005  # aire entre el cuerpo y la tela, en metros

TELAS = {
    #            masa: kg por vértice · tensión y compresión: resistencia a estirarse · flexión: cuanto menos, más pliegues
    "seda": dict(masa=0.12, tension=8, compresion=8, corte=4, flexion=0.04, aire=1.4, freno=3),
    "algodon": dict(masa=0.28, tension=18, compresion=18, corte=8, flexion=0.45, aire=1.0, freno=5),
    "lana": dict(masa=0.40, tension=25, compresion=22, corte=12, flexion=2.2, aire=1.0, freno=8),
    "cuero": dict(masa=0.45, tension=80, compresion=80, corte=60, flexion=28.0, aire=1.0, freno=25),
}


def plano(nombre, cortes=CORTES):
    """un cuadrado subdividido: cada vértice sabe su (u, v), con v = 0 arriba"""
    cortes = max(40, cortes)
    me = bpy.data.meshes.new(nombre)
    bm = bmesh.new()
    v = [bm.verts.new((x, y, 0)) for x, y in ((0, 0), (1, 0), (1, 1), (0, 1))]
    bm.faces.new(v)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cortes, use_grid_fill=True)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(o)
    uv = np.zeros(len(me.vertices) * 3, "f")
    me.vertices.foreach_get("co", uv)
    return o, uv.reshape(-1, 3)[:, :2].astype(float)


def colision(cuerpo, grosor=GROSOR, roce=12.0):
    """la tela descansa sobre el cuerpo sin traspasarlo"""
    m = next((m for m in cuerpo.modifiers if m.type == "COLLISION"), None) or cuerpo.modifiers.new("Colision", "COLLISION")
    cuerpo.collision.thickness_outer = grosor
    cuerpo.collision.thickness_inner = 0.05
    cuerpo.collision.cloth_friction = roce
    cuerpo.collision.use_culling = True
    return m


def tela(o, tipo=TELA, grupo=None, calidad=8, presion=0.0, encoge=0.0, propia=True):
    """modificador de tela con los valores del tejido"""
    k = TELAS[tipo]
    m = o.modifiers.new("Tela", "CLOTH")
    s = m.settings
    s.quality = calidad
    s.mass = k["masa"]
    s.air_damping = k["aire"]
    s.tension_stiffness = k["tension"]
    s.compression_stiffness = k["compresion"]
    s.shear_stiffness = k["corte"]
    s.bending_stiffness = k["flexion"]
    s.tension_damping = s.compression_damping = s.shear_damping = k["freno"]
    s.bending_damping = 0.5
    s.shrink_min = encoge  # negativo: la prenda es más ancha que el cuerpo y sobra tela para plegarse
    if grupo:
        s.vertex_group_mass = grupo
        s.pin_stiffness = 1.0
    if presion:  # prendas cerradas: un poco de aire dentro para que no se peguen
        s.use_pressure = True
        s.uniform_pressure_force = presion
    c = m.collision_settings
    c.use_collision = True
    c.distance_min = 0.003
    c.collision_quality = 4
    c.use_self_collision = propia
    c.self_distance_min = 0.003
    c.self_friction = 5
    return m


def hornear(objetos, fin=FOTOGRAMAS):
    """hornea la caché de la simulación y deja la escena en el último fotograma"""
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, fin
    sc.frame_set(1)
    for o in objetos:
        m = next(m for m in o.modifiers if m.type == "CLOTH")
        m.point_cache.frame_start, m.point_cache.frame_end = 1, fin
        with bpy.context.temp_override(scene=sc, object=o, active_object=o, point_cache=m.point_cache):
            bpy.ops.ptcache.bake(bake=True)
    for f in range(1, fin + 1):  # recorrerlos asegura la caché también sin ventana
        sc.frame_set(f)


def suavizar(o, nivel=1):
    """superficie de subdivisión y sombreado suave, después de la tela"""
    m = o.modifiers.new("Suave", "SUBSURF")
    m.levels = m.render_levels = nivel
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.shade_smooth()
    return m


def posicion(o):
    """vértices ya simulados, sin contar la subdivisión final"""
    ap = [m for m in o.modifiers if m.type == "SUBSURF" and m.show_viewport]
    for m in ap:
        m.show_viewport = False
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = e.to_mesh()
    c = np.zeros(len(me.vertices) * 3, "f")
    me.vertices.foreach_get("co", c)
    e.to_mesh_clear()
    for m in ap:
        m.show_viewport = True
    return c.reshape(-1, 3).astype(float)


def _fijar(o, w):
    g = o.vertex_groups.new(name="Sujecion")
    for i in np.nonzero(w > 0.001)[0]:
        g.add([int(i)], float(w[i]), "REPLACE")
    return "Sujecion"


def _cuerpo(nombre, V, F, grosor=GROSOR):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(V.tolist(), [], [tuple(int(i) for i in f) for f in F])
    o = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(o)
    colision(o, grosor)
    return o


def soltar(f, tipo, obstaculos, cierra=False, cortes=CORTES, sujeto=0.03, fin=FOTOGRAMAS, propia=True):
    """deja caer la superficie f(u, v) (en ejes de Blender) sobre los obstáculos [(V, F)].
    Devuelve la rejilla ya caída [v][u] → posición"""
    obs = [_cuerpo(f"obstaculo{i}", V, F) for i, (V, F) in enumerate(obstaculos)]
    o, uv = plano("prenda", cortes)
    n = max(40, cortes) + 2
    P = f(uv[:, 0], uv[:, 1])
    o.data.vertices.foreach_set("co", P.astype("f").ravel())
    o.data.update()
    j = np.round(uv * (n - 1)).astype(int)
    if cierra:  # la costura une el primer borde con el último
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.verts.ensure_lookup_table()
        ix = {(a, b): i for i, (a, b) in enumerate(map(tuple, j))}
        bmesh.ops.weld_verts(bm, targetmap={bm.verts[ix[(n - 1, b)]]: bm.verts[ix[(0, b)]] for b in range(n)})
        bm.to_mesh(o.data)
        bm.free()
        q = j[:, 0] < n - 1
        j, uv = j[q], uv[q]
    # sujeción con caída suave: un corte seco deja una arruga dura en la cinturilla
    t = np.clip((uv[:, 1] - sujeto) / 0.10, 0, 1)
    g = _fijar(o, 1 - t * t * (3 - 2 * t))
    tela(o, tipo, g, propia=propia)
    hornear([o], fin)
    suavizar(o)
    C = posicion(o)
    G = np.zeros((n, n, 3))
    G[j[:, 1], j[:, 0]] = C
    if cierra:
        G[:, n - 1] = G[:, 0]
    borrar([o] + obs)
    return G


def soltar_malla(V, F, tipo, obstaculos, fijo, holgura=0.06, fin=30, presion=0.0):
    """lo mismo para una prenda ya cosida (túnica, pantalón): sobra tela y se arruga sobre el cuerpo"""
    obs = [_cuerpo(f"obstaculo{i}", v, f, 0.004) for i, (v, f) in enumerate(obstaculos)]
    me = bpy.data.meshes.new("prenda")
    me.from_pydata(V.tolist(), [], [tuple(int(i) for i in f) for f in F])
    o = bpy.data.objects.new("prenda", me)
    bpy.context.scene.collection.objects.link(o)
    tela(o, tipo, _fijar(o, fijo), 7, presion, -holgura, False)
    hornear([o], fin)
    C = posicion(o)
    borrar([o] + obs)
    return C


def borrar(obs):
    for o in obs:
        me = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.meshes.remove(me)


# ─────────────────────────────── uso suelto en Blender


def _maniqui():
    """cuerpo de prueba: volúmenes sencillos fundidos en una sola malla"""
    bm = bmesh.new()
    partes = [((0, -0.02, 1.70), (0.085, 0.10, 0.125)), ((0, 0, 1.53), (0.06, 0.06, 0.10)), ((0, 0, 1.34), (0.17, 0.115, 0.20)), ((0, 0, 1.14), (0.135, 0.10, 0.17)), ((0, 0.01, 0.98), (0.165, 0.12, 0.14))]
    for s in (1, -1):
        partes += [((s * (0.19 + 0.035 * i), 0, 1.44 - 0.055 * i), (0.055 - 0.002 * i,) * 3) for i in range(12)]
        partes += [((s * (0.09 + 0.005 * i), 0, 0.92 - 0.07 * i), (0.088 - 0.0045 * i, 0.09 - 0.0045 * i, 0.09)) for i in range(13)]
        partes += [((s * 0.15, -0.06, 0.04), (0.05, 0.13, 0.04))]
    for p, r in partes:
        q = bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1.0)
        for v in q["verts"]:
            v.co = [v.co[k] * r[k] + p[k] for k in range(3)]
    me = bpy.data.meshes.new("Cuerpo")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("Cuerpo", me)
    bpy.context.scene.collection.objects.link(o)
    r = o.modifiers.new("Fundir", "REMESH")
    r.mode, r.voxel_size, r.use_smooth_shade = "VOXEL", 0.014, True
    m = o.modifiers.new("Alisar", "SMOOTH")
    m.factor, m.iterations = 0.5, 10
    o.data = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear()
    return o


def vestir(cuerpo, prenda=PRENDA, tipo=TELA, cortes=CORTES):
    """crea la prenda a la medida del cuerpo, la simula, la hornea y la suaviza"""
    P = np.array([cuerpo.matrix_world @ v.co for v in cuerpo.data.vertices])
    alto, suelo = np.ptp(P[:, 2]), P[:, 2].min()
    y0 = np.median(P[:, 1])
    corte = lambda k, ancho=0.16: P[(np.abs(P[:, 2] - suelo - alto * k) < alto * 0.03) & (np.abs(P[:, 0]) < alto * ancho)]
    colision(cuerpo)
    o, uv = plano(prenda.capitalize(), cortes)
    u, v = uv.T
    tau = 2 * np.pi
    if prenda == "falda":
        c = corte(0.56)
        rx, ry = np.abs(c[:, 0]).max() + 0.015, np.ptp(c[:, 1]) / 2 + 0.015
        a, k = u * tau, 1 + 0.9 * v + 0.10 * v * np.sin(u * tau * 14)
        X = np.c_[np.sin(a) * rx * k, c[:, 1].mean() - np.cos(a) * ry * k, suelo + alto * (0.57 - 0.27 * v) + 0 * a]
        w = np.clip(1 - (v - 0.03) / 0.02, 0, 1)
    elif prenda == "tunica":
        c = corte(0.70, 0.105)
        rx, ry = np.abs(c[:, 0]).max() + 0.012, np.ptp(c[:, 1]) / 2 + 0.012
        a = u * tau
        X = np.c_[np.sin(a) * rx * (1 + 0.45 * v + 0.05 * v * np.sin(a * 11)), c[:, 1].mean() - np.cos(a) * ry * (1 + 0.55 * v + 0.05 * v * np.sin(a * 11)), suelo + alto * (0.745 - 0.36 * v) + 0 * a]
        w = np.clip(1 - (v - 0.03) / 0.02, 0, 1)
    else:
        c = corte(0.80, 0.14)
        rx, atras = np.abs(c[:, 0]).max(), c[:, 1].max()
        s = (u - 0.5) * 2
        X = np.c_[s * rx * (1 + 0.55 * v), atras + 0.03 + 0.20 * v + 0.035 * np.sin(u * tau * 6) * (0.3 + v), suelo + alto * (0.83 - 0.02 * s**2 - 0.70 * v)]
        w = np.clip(1 - (v - 0.02) / 0.02, 0, 1)
    o.data.vertices.foreach_set("co", X.astype("f").ravel())
    if prenda != "capa":  # cose el tubo
        g = _fijar(o, w)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0005)
        bm.to_mesh(o.data)
        bm.free()
    else:
        g = _fijar(o, w)
    tela(o, tipo, g, presion=0.0)
    hornear([o])
    suavizar(o, 2)
    print(f"Listo: {prenda} de {tipo}, {len(o.data.vertices)} vértices, {FOTOGRAMAS} fotogramas horneados")
    return o


if __name__ == "__main__":
    act = bpy.context.view_layer.objects.active
    vestir(act if act and act.type == "MESH" and len(act.data.vertices) > 500 else _maniqui())
