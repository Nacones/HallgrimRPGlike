"""Lee los personajes de src/data y los arma en Blender. Sirve igual en el Blender del usuario y sin pantalla.

Ejes: el juego usa Y arriba y el personaje mira a +Z; en Blender se guarda como (x, -z, y).
"""

import base64
import json
import os
import re

import bpy
import numpy as np

RAIZ = os.environ.get("HALLGRIM_RAIZ") or ""
RAMA = os.environ.get("HALLGRIM_RAMA") or "main"
URL = "https://raw.githubusercontent.com/Nacones/HallgrimRPGlike/%s/"
HEROES = ["guerrero", "cazador", "sacerdote", "brujo", "picaro", "mago"]
CUERPO = {"guerrero": "HERO"}

BONES = "hips spine chest neck head shR uaR laR haR shL uaL laL haL ulR llR ftR ulL llL ftL".split()
REST = {
    "hips": [0, 1.0, 0], "spine": [0, 1.12, 0], "chest": [0, 1.32, 0], "neck": [0, 1.6, 0],
    "head": [0, 1.68, 0.01], "shR": [-0.06, 1.53, 0], "uaR": [-0.22, 1.52, 0], "laR": [-0.42, 1.32, 0],
    "haR": [-0.6, 1.14, 0], "shL": [0.06, 1.53, 0], "uaL": [0.22, 1.52, 0], "laL": [0.42, 1.32, 0],
    "haL": [0.6, 1.14, 0], "ulR": [-0.11, 0.95, 0], "llR": [-0.12, 0.52, 0.01], "ftR": [-0.12, 0.09, -0.01],
    "ulL": [0.11, 0.95, 0], "llL": [0.12, 0.52, 0.01], "ftL": [0.12, 0.09, -0.01],
}


def leer(ruta):
    if RAIZ:
        with open(os.path.join(RAIZ, ruta), encoding="utf-8") as f:
            return f.read()
    from urllib.request import urlopen

    return urlopen(URL % RAMA + ruta, timeout=60).read().decode("utf-8")


def modulo(ruta):
    """Los archivos de datos son `export const X={...}` en JSON: se leen sin ejecutar nada."""
    txt = leer(ruta)
    out = {}
    dec = json.JSONDecoder()
    for m in re.finditer(r"export const (\w+)\s*=\s*", txt):
        try:
            out[m.group(1)] = dec.raw_decode(txt, m.end())[0]
        except ValueError:
            i = txt.find("...{", m.end())  # HAND = {mesh:HANDMESH,...{json}}
            if i > 0 and i - m.end() < 60:
                out[m.group(1)] = dec.raw_decode(txt, i + 3)[0]
    if "HANDMESH" in out:
        out.setdefault("HAND", {})["mesh"] = out["HANDMESH"]
    return out


def b64(s, t):
    return np.frombuffer(base64.b64decode(s), dtype=t)


def parte(p):
    lo, hi = np.array(p["lo"]), np.array(p["hi"])
    pos = lo + b64(p["pos"], "<u2").reshape(-1, 3) / 65535 * (hi - lo)
    return {
        "name": p["name"],
        "pos": pos.astype(np.float64),
        "nor": b64(p["nor"], "i1").reshape(-1, 3) / 127,
        "si": b64(p["si"], "u1").reshape(-1, 4),
        "sw": b64(p["sw"], "u1").reshape(-1, 4) / 255,
        "col": b64(p["col"], "u1").reshape(-1, 3) / 255,
        "rme": b64(p["rme"], "u1").reshape(-1, 3) / 255,
        "srf": b64(p["srf"], "u1") if p.get("srf") else np.zeros(p["n"], "u1"),
        "idx": b64(p["idx"], "<u4" if p.get("wide") else "<u2").reshape(-1, 3).astype(np.int64),
    }


def a_blender(v):
    v = np.asarray(v, float)
    return np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)


def a_juego(v):
    v = np.asarray(v, float)
    return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)


def heroe(hid):
    """partes del cuerpo, manos, tela y arma + reposo, listas para montar"""
    m = modulo(f"tools/blender/origen/{hid}-data.js")
    cuerpo = m[CUERPO.get(hid, "BODY")]
    rest = {**REST, **(m.get("REST") or m.get("REST_HERO") or {}), **((m.get("HAND") or {}).get("rest") or {})}
    grupos = {
        "cuerpo": [parte(p) for p in cuerpo["parts"]],
        "manos": [parte(p) for p in m["HAND"]["mesh"]["parts"]],
        "tela": [parte(p) for p in m["CLOTH"]["parts"]] if "CLOTH" in m else [],
    }
    return {"id": hid, "rest": rest, "grupos": grupos, "chains": m.get("CHAINS"), "hand": m["HAND"], "datos": m}


def limpiar(col="Hallgrim"):
    c = bpy.data.collections.get(col)
    if c:
        for o in list(c.objects):
            bpy.data.objects.remove(o, do_unlink=True)
    else:
        c = bpy.data.collections.new(col)
        bpy.context.scene.collection.children.link(c)
    return c


def malla(nombre, pos, caras, col=None):
    """malla con vértices soldados en espacio Blender"""
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(a_blender(pos).tolist(), [], [tuple(int(i) for i in f) for f in caras])
    me.update()
    o = bpy.data.objects.new(nombre, me)
    (col or bpy.context.scene.collection).objects.link(o)
    return o


def atributo(me, nombre, tipo, datos, dominio="POINT"):
    a = me.attributes.get(nombre) or me.attributes.new(nombre, tipo, dominio)
    campo = {"FLOAT": "value", "INT": "value", "FLOAT_COLOR": "color", "FLOAT_VECTOR": "vector"}[tipo]
    a.data.foreach_set(campo, np.asarray(datos, "f" if tipo != "INT" else "i").ravel())
    return a
