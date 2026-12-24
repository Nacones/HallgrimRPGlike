# Herramientas

Generan los datos que usa el juego. No hacen falta para jugar ni para programar. Se ejecutan desde la raíz del proyecto.

```bash
pip install -r tools/requirements.txt
```

| Carpeta      | Qué genera                                                                                                              |
| ------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `models/`    | Esculpe campeones, enemigos y jefes: `src/data/*-data.js`. Las cinco Anomalías van a `gallery/data/` y `art/anomalies/` |
| `animation/` | Convierte captura de movimiento (`mocap.py`), hornea las muñecas (`wrist_bake.mjs`) y mide la anatomía de los clips     |
| `story/`     | `build_book.py` pasa `story/*.txt` al juego. `build_voices.py` graba los versos de `script.py`                          |

`build_voices.py` necesita además FFmpeg y los modelos de voz en `/tmp/voz`.
