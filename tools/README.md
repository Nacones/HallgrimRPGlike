# Herramientas

Generan los datos que usa el juego. No hacen falta para jugar ni para programar. Se ejecutan desde la raíz del proyecto.

```bash
pip install -r tools/requirements.txt
```

| Carpeta      | Qué genera                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `models/`    | Esculpe campeones, enemigos y jefes: `src/data/*-data.js`. Las cinco Anomalías van a `gallery/data/` y `art/anomalies/`                                |
| `animation/` | Convierte captura de movimiento (`mocap.py`), hornea las muñecas (`wrist_bake.mjs`) y mide la anatomía de los clips                                    |
| `blender/`   | Campeones: cuerpo (`humano.py`), piel, pelo, ropa simulada con física de tela y horneado. `armar.py <campeón>` hace todo y escribe `public/campeones/` |
| `vfx/`       | `fluido.c` simula fuego, polvo y humo en 3D; `hoja.py` los junta en `public/efectos/volumenes.webp`                                                    |
| `audio/`     | `grabaciones.py` recorta y junta las grabaciones CC0 en `src/assets/sounds/`                                                                           |
| `story/`     | `build_book.py` pasa `story/*.txt` al juego. `build_voices.py` graba los versos de `script.py`                                                         |

`blender/anomalias.py <id>` y `blender/coloso.py` esculpen y hornean las Anomalías en `public/anomalias/`. `enemigos.py` y `utileria.py` hacen los enemigos y las piezas de la segunda mazmorra.

`blender/` funciona con el paquete `bpy` 5.3 o dentro de Blender. `humano.py` necesita además los recursos CC0 de MPFB2 (variable `HUMANO`).

`blender/caida.py` también se puede usar suelto: viste cualquier cuerpo con una capa, falda o túnica simulada.

`blender/puerta.py` modela y hornea la puerta de la definitiva de Osvald (`public/campeones/sacerdote_puerta.glb`).

`blender/animacion/` anima campeones clave por clave en Blender. `sacerdote.py` crea los 34 movimientos sobre un esqueleto de control (`rig.py`, IK de manos y pies) y escribe un `.glb` y `art/animacion/Osvald.blend`, que se puede abrir y retocar. El juego no los usa: se retiraron en la 0.19.1. `sacerdote.py caminar --ver` dibuja una hoja con las poses sin exportar.

`build_voices.py` necesita además FFmpeg y los modelos de voz en `/tmp/voz`.
