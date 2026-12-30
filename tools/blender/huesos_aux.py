"""Añade a los campeones ya horneados los huesos auxiliares (AUX, en src/characters/rig.js).

    python3 tools/blender/huesos_aux.py [public/campeones/guerrero.bin …]
Reparte los pesos de cada vértice entre los huesos grandes y los que redondean columna, hombros, codos, ingles, rodillas y
punteras. Se puede repetir: un archivo que ya los trae se queda igual. El reparto sigue al esqueleto de las carreras capturadas
(columna en tres tramos y puntera propia).
"""

import glob
import gzip
import json
import os
import struct
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)

BASE = 51


def anclas(J):
    """dónde gira cada auxiliar"""
    J = {k: np.array(v, float) for k, v in J.items()}
    for s, g in (("R", -1), ("L", 1)):
        for a, b in (("de", "ua"), ("ut", "ua"), ("el", "la"), ("gl", "ul"), ("tu", "ul"), ("kn", "ll")):
            J.setdefault(a + s, J[b + s])
        J.setdefault("to" + s, J["ft" + s] * [1, 0, 1] + [0.012 * g, 0.02, 0.118])
    J.setdefault("rib", J["chest"] + [0, 0.04, 0.05])
    J.setdefault("esp", J["chest"])
    return J


def convertir(ruta):
    import armar
    import testerarosa as T

    b = gzip.open(ruta).read()
    n = struct.unpack("<I", b[4:8])[0]
    cab = json.loads(b[8 : 8 + n])
    blob = bytearray(b[8 + n :])
    if "esp" in cab["rest"] or "rest" not in cab:
        return False
    viejos = len(cab["rest"])
    assert viejos in (BASE, BASE + 15), viejos
    J = anclas(cab["rest"])
    for g, m in cab["meshes"].items():
        if g in ("armaR", "armaL", "escudo"):
            continue
        k = m["n"]
        leer = lambda o: np.frombuffer(bytes(blob[o : o + k * 4]), "u1").reshape(-1, 4)
        q = np.frombuffer(bytes(blob[m["p"] : m["p"] + k * 8]), "<u2").reshape(-1, 4)[:, :3]
        X = np.array(m["lo"]) + q / 65535 * (np.array(m["hi"]) - np.array(m["lo"]))
        si, sw = leer(m["si"]).astype(int), leer(m["sw"]) / 255
        cad = max(0, int(si[sw > 0].max()) + 1 - viejos)
        W = np.zeros((k, T.NB + cad), "f8")
        nuevo = np.where(si >= viejos, si - viejos + T.NB, si)
        for c in range(4):
            np.add.at(W, (np.arange(k), nuevo[:, c]), sw[:, c])
        A = T.auxiliares(W[:, : T.NB], X, J, todo=viejos == BASE)
        si, sw = armar.cuatro(np.concatenate([A, W[:, T.NB :]], 1))
        blob[m["si"] : m["si"] + k * 4] = si.tobytes()
        blob[m["sw"] : m["sw"] + k * 4] = sw.tobytes()
    cab["rest"] = {k: np.round(J[k], 5).tolist() for k in J}
    c = json.dumps(cab, separators=(",", ":")).encode()
    c += b" " * (-(len(c) + 8) % 4)
    with open(ruta, "wb") as f:
        f.write(gzip.compress(b"HGM1" + struct.pack("<I", len(c)) + c + bytes(blob), 9, mtime=0))
    return True


if __name__ == "__main__":
    L = sys.argv[1:] or [f for f in sorted(glob.glob(os.path.join(AQUI, "../../public/campeones/*.bin"))) if "arco" not in f]
    for f in L:
        print(os.path.basename(f), "convertido" if convertir(f) else "ya estaba")
