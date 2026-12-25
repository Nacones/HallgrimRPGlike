"""Une en un solo archivo las grabaciones CC0 que dan cuerpo a los golpes y habilidades.

    python3 tools/audio/grabaciones.py /ruta/a/las/bibliotecas
Bibliotecas (todas CC0): Kenney «Impact Sounds» y «RPG Audio», y SFX Kit de Wyzowl.
Deja src/assets/sounds/grabaciones.mp3 y src/audio/recordings-map.js
"""

import glob
import json
import os
import subprocess
import sys

import numpy as np

SR = 32000
K = "kenney-impact-sounds-for-godot"
Q = "kenney-rpg-audio-for-godot"
S = "sfx-kit/sounds"
GRUPOS = {
    "metal_fuerte": [(K, "impact_metal_heavy", 5, 0.5)], "metal_medio": [(K, "impact_metal_medium", 5, 0.4)], "metal_leve": [(K, "impact_metal_light", 4, 0.3)],
    "placa": [(K, "impact_plate_heavy", 5, 0.5)], "placa_leve": [(K, "impact_plate_light", 3, 0.3)], "lata": [(K, "impact_tin_medium", 3, 0.3)],
    "punetazo": [(K, "impact_punch_heavy", 5, 0.4)], "carne": [(K, "impact_soft_heavy", 5, 0.4)], "carne_leve": [(K, "impact_soft_medium", 4, 0.3)],
    "madera": [(K, "impact_wood_heavy", 5, 0.4)], "madera_leve": [(K, "impact_wood_medium", 3, 0.3)], "cristal": [(K, "impact_glass_heavy", 5, 0.7)], "cristal_leve": [(K, "impact_glass_light", 4, 0.4)],
    "piedra": [(K, "impact_mining", 5, 0.5)], "campana": [(K, "impact_bell_heavy", 4, 1.2)], "paso": [(K, "footstep_concrete", 5, 0.25)],
    "filo": [(Q, "knife_slice", 2, 0.5)], "desenvaina": [(Q, "draw_knife", 3, 0.6)], "tela": [(Q, "cloth", 4, 0.4)], "cuero": [(Q, "handle_small_leather", 2, 0.4)], "cruje": [(Q, "creak", 3, 0.8)],
    "soplo": [(S, "whooshes/whoosh-fast-*", 3, 0.6)], "soplo_medio": [(S, "whooshes/whoosh-medium-*", 3, 0.9)], "soplo_lento": [(S, "whooshes/whoosh-slow-*", 3, 1.4)],
    "latigo": [(S, "swishes-and-zips/swish-*", 3, 0.4)], "inverso": [(S, "reverse-whooshes/*", 4, 1.3)],
    "grave": [(S, "impacts/impact-deep-*", 3, 1.1)], "golpe": [(S, "impacts/impact-heavy-*", 3, 0.8)],
    "trueno": [(S, "cinematic-hits/cinematic-thunder-*", 2, 2.6)], "derrumbe": [(S, "cinematic-hits/cinematic-slam-*", 2, 2.2)], "metal_enorme": [(S, "cinematic-hits/cinematic-metal-*", 2, 2.2)], "tambor": [(S, "cinematic-hits/cinematic-drum-*", 2, 1.6)],
    "brillo": [(S, "shimmers/shimmer-*", 5, 1.3)], "salpica": [(S, "everyday-props/props-splash", 1, 0.9)], "sube": [(S, "risers-and-fallers/riser-1s-*", 2, 1.1)], "cae": [(S, "risers-and-fallers/faller-1s-*", 2, 1.1)],
}


def leer(f):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, "<f4").copy()


def main(raiz):
    out, mapa, n = [], {}, int(SR * 0.25)
    # un chasquido de referencia: el juego mide con él cuánto desplaza el códec
    ref = np.zeros(n, "f")
    ref[int(SR * 0.1)] = 0.95
    ref[int(SR * 0.1) + 1] = -0.95
    out.append(ref)
    for g, fuentes in GRUPOS.items():
        mapa[g] = []
        for lib, pat, maximo, dur in fuentes:
            fs = sorted(f for e in ("ogg", "wav") for f in glob.glob(os.path.join(raiz, lib, "**", pat.split("/")[-1] + ("" if "*" in pat or lib == S else "_[0-9]*") + "." + e), recursive=True))
            if not fs:
                print("falta", lib, pat)
            for f in fs[:maximo]:
                x = leer(f)
                p = np.abs(x).max()
                if p < 1e-4:
                    continue
                i = np.argmax(np.abs(x) > p * 0.02)
                x = x[max(0, i - 40) : max(0, i - 40) + int(SR * dur)] / p * 0.9
                m = min(len(x), int(SR * 0.05))
                x[-m:] *= np.linspace(1, 0, m) ** 1.5
                mapa[g].append([round(n / SR, 4), round(len(x) / SR, 4)])
                out += [x, np.zeros(int(SR * 0.06), "f")]
                n += len(x) + int(SR * 0.06)
    x = np.concatenate(out)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", "80k", "src/assets/sounds/grabaciones.mp3"], input=x.tobytes(), check=True)
    with open("src/audio/recordings-map.js", "w") as f:
        f.write("// Generado por tools/audio/grabaciones.py: grupo → [inicio, duración] en segundos de cada toma.\nexport const REFERENCE_CLICK = 0.1;\nexport const TAKES = %s;\n" % json.dumps(mapa))
    print(len(x) / SR, "s", os.path.getsize("src/assets/sounds/grabaciones.mp3") // 1024, "KB", {k: len(v) for k, v in mapa.items()})


main(sys.argv[1])
