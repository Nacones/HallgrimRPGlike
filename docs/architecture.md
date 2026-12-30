# Arquitectura

## Arranque

`src/main.js` es el único punto de entrada y monta el juego en este orden:

1. `core/engine.js` crea el renderizador, la escena, la sala, los efectos, los campeones y el audio.
2. `core/warm-up.js` dibuja una vez todo lo que existe, para que nada se compile en plena pelea.
3. `core/systems.js` crea lo que depende del combate: salas, jefe gigante, narrador, paneles y partida.
4. `core/loop.js` arranca el bucle.

## Un paso del juego

`step(dt)` avanza la simulación y `runFrame` la llama una vez por fotograma. El orden importa:

```
entrada → jugador → temporizadores → zonas → partida → enemigos → proyectiles → efectos → cámara → interfaz
```

`step` no necesita pantalla ni reloj real. Por eso las pruebas pueden jugar una mazmorra entera en un minuto.

## Estado

`core/state.js` reúne lo que comparten los módulos:

- `game`: valores que cambian, como el campeón actual, el tiempo o la partida en curso.
- `player`: el jugador (vida, aliento, pulso, posición).
- `enemies`, `projectiles`, `zones`, `tasks`, `timers`: colecciones que se modifican en su sitio.

Un módulo que necesita cambiar un valor compartido escribe en `game`. El resto de variables son privadas de su archivo.

## Del botón al golpe

```
core/input.js            traduce la tecla a una orden
combat/commands.js       la guarda un instante y la ejecuta cuando se puede
combat/actions.js        lanza la animación y espera su evento de golpe
combat/melee.js          busca a quién alcanza (o projectiles.js, o areas.js)
combat/damage.js         ventaja elemental, crítico, costra y marca
combat/reactions.js      si había otra marca, la reacción
```

Las habilidades (`combat/skills.js`) no tocan el motor: reciben `abilityKit`, un conjunto de herramientas. Si un talento les cambia el elemento, `infuseKit` les entrega ese mismo conjunto ya traducido.

## Dónde tocar cada cosa

| Quiero cambiar…                                                | Archivo                                                               |
| -------------------------------------------------------------- | --------------------------------------------------------------------- |
| Ítems de equipo: nombres, lo que dan y en qué orden salen      | `run/gear.js`                                                         |
| Reflejos de cada enemigo para esquivar                         | `enemies/evade.js` (`REFLEXES`)                                       |
| Nubes simuladas y su color por elemento                        | `effects/volumes.js`, `effects/element-effects.js` (`CLOUD`)          |
| Vida, aliento y coste de esquivar de un campeón                | `combat/resources.js` (`CUERPO`)                                      |
| Cuánto pulso se gana y se gasta                                | `combat/resources.js` (`PULSO`, `coste`)                              |
| Daño y recarga de una habilidad                                | `combat/skills.js`                                                    |
| Ventajas y reacciones                                          | `combat/elements.js`, `combat/reactions.js`                           |
| Oleadas y forma de una sala                                    | `world/dungeon-rooms.js`                                              |
| Dificultad según la profundidad, refuerzos y mecánicas de jefe | `run/run.js`                                                          |
| Reliquias                                                      | `combat/resources.js` (`REL`)                                         |
| Nivel de entrada y salida de cada tierra, y cuánto da una sala | `run/progress.js` (`STAGES`)                                          |
| Oro por tramo, precios y cifra de poder                        | `run/economy.js`, `run/power.js`                                      |
| Trajes: elemento, piezas y mejora completa; cofres             | `run/gear.js`, `combat/set-perks.js`, `run/chest.js`                  |
| Premio de cuatro piezas y lobo de sombra                       | `combat/set-skills.js`, `combat/shadow-wolf.js`                       |
| Barras y definitivas                                           | `combat/ultimate-rules.js`, `combat/ultimates.js`                     |
| El instante detenido                                           | `combat/stillness.js`                                                 |
| Equipo y baúl                                                  | `ui/equipment.js`, `core/dressing-room.js`                            |
| Compañero en la puerta                                         | `combat/friend-rules.js`, `combat/friend-call.js`                     |
| Agua, reflejos y piel                                          | `world/water-light.js`, `characters/skin-light.js`                    |
| Dúos de habilidades                                            | `combat/duo-rules.js`, `combat/duos.js`                               |
| Encargos del Usurero y balanza de Egipto                       | `run/deals.js` (reglas), `run/run.js` (cobros)                        |
| La copia que guarda tus recuerdos                              | `enemies/fallen.js`, `run/memories.js`                                |
| Tres puertas: premios, riesgos y reparto por semilla           | `run/paths.js` (reglas), `run/doors.js` (velos), `world/openings.js`  |
| De qué está hecho el borde de cada sala                        | `world/walls.js`                                                      |
| Postura y escudos elementales                                  | `combat/posture.js`, `combat/shield-rules.js`                         |
| Telas de los campeones                                         | `characters/fabric.js`                                                |
| Jefes de la mazmorra, esculpidos                               | `tools/blender/jefes.py`                                              |
| Recuerdos, La mesa larga y juramentos                          | `run/memories.js` (reglas), `run/table.js` (la mesa)                  |
| Dones: qué cuestan, qué piden y qué dan                        | `combat/talent-tree.js`, `combat/craft.js`                            |
| Pantallas de dones, mapa y tienda                              | `ui/gifts.js`, `ui/route-map.js`, `ui/counter-art.js`, `ui/panels.js` |
| Placa del héroe: retrato, camino de niveles y cenefas          | `ui/hero-plate.js`, `ui/styles/plate.css`, `public/retratos/`         |
| Controles USB: lectura, perfiles y asistente                   | `core/gamepad.js`                                                     |
| Teclas y botones que se ven en pantalla                        | `ui/glyphs.js`                                                        |
| Un enemigo nuevo                                               | `enemies/foes/`, con el formato de [enemy-format.md](enemy-format.md) |
| Diálogos junto al fuego                                        | `story/dialogues.js`                                                  |
| El Libro de Horas                                              | `story/*.txt`, y después `npm run story`                              |

## Convenciones

- Carpetas, archivos y funciones del núcleo en inglés. El vocabulario del juego se queda en español: `guerrero`, `costra`, `pulso`, `fosa`.
- Los identificadores de campeones, elementos y salas son claves de datos y se guardan en las partidas. No los renombres sin migrar el guardado.
- Nada se crea en cada fotograma: los vectores temporales viven en `core/scratch.js` y las mallas se reutilizan.
- Los archivos de `src/data/` los generan los programas de `tools/`.

## Deuda conocida

- `core/engine.js`, `ui/interface.js` y otros módulos se importan en círculo. Funciona porque las referencias se usan después del arranque, pero obliga a no ejecutar lógica al cargar un módulo.
- `enemies/enemy.js`, `run/run.js`, `world/room.js` y los tres archivos de `effects/` siguen siendo grandes. Son el siguiente paso si se quiere dividir más.
- Dentro de esos archivos quedan nombres cortos (`P`, `V`, `R`) heredados del prototipo.

## Campeones

`tools/blender/armar.py` escribe `public/campeones/<id>.bin` y seis texturas. `characters/champion-assets.js` los lee: el cuerpo y la ropa son dos mallas con el mismo esqueleto, y cada triángulo de ropa lleva el hueco al que pertenece. Vestir un ítem solo rehace la lista de triángulos, así que un campeón vestido sigue siendo dos llamadas de dibujo más sus armas. Lo que una prenda tapa del cuerpo no se dibuja.

Un campeón de `DOUBLES` (`core/config.js`) pone cuerpo, equipo y gestos propios, y `game.heroId` sigue siendo el de quien le presta las reglas; `player/wardrobe.js` cambia un peleador por otro. Testerarosa es el primero: `tools/blender/testerarosa.py` convierte sus piezas `.glb`, que no están en el repositorio, y sus huesos auxiliares (`AUX`, en `rig.js`) se deducen de los grandes.

El movimiento de un campeón se arma por capas. `rig.js` mezcla la marcha capturada con el clip en curso; `flow.js` convierte poses en gestos con inercia y, con `push`, las exagera; `gesture.js` hornea los gestos escritos por partes; `steps.js` planta los pies. Encima van `liveliness.js` (respiración, vaivén, sacudidas) y `dynamics.js`, el peso: masas con muelle, giro en cadena, retenciones vivas, retroceso de los haces (`clip.recoil`) y mordida al acertar (`hero.bite`). `weight` y `push`, en la ficha del campeón, dicen cuánto. En `heroes/shared/` están los gestos comunes: `flinch-clips.js` (golpes por los cuatro lados), `stride-clips.js` (frenada y media vuelta), `spell-clips.js` (conjuros) y `calm.js` (pose relajada y pausas). El juego avisa con `hero.alert` de que hay enemigos y con `hero.mayBreak` de que puede distraerse. Si se cambia un clip hay que volver a hornear las muñecas (`data/wrist-data.js`).

Las animaciones completas (GLB) entran por `tools/animation/carreras.py CARPETA`: las carreras pasan a ciclos de marcha (`data/carreras-data.js`, opción `sprint` de `mocapLoco`) y los golpes a `data/capturas-data.js`. `captures.js` adapta cada golpe al esqueleto, al arma, a los tiempos del juego y a lo que avanza; `heroes/shared/captured-strikes.js` dice quién usa cuál. Al cambiar uno hay que repetir `node tools/animation/wrist_bake.mjs --capturados`.

Después de hornear un campeón con `armar.py` se pasan, en este orden, `tools/blender/huesos_aux.py` (huesos auxiliares) y `tools/blender/placas.py` (cose a la falda lo que va encima). Ambos se pueden repetir.

El sacerdote no usa pulso. `combat/vigil.js` lleva sus doce velas (`VIGIL`, en `combat/resources.js`), `core/config.js` (`KITS`) dice qué ranuras tiene y en qué teclas, `ui/vigil-hud.js` dibuja su altar y `effects/open-door.js`, la puerta de la definitiva. Si otro campeón necesita su propia barra, se añade su entrada en `KITS`.

Se usa `WebGLRenderer` con `MeshPhysicalMaterial` y GLSL propio, no `WebGPURenderer`: los efectos y el posprocesado están escritos en GLSL y así el juego funciona en más equipos.

## La segunda mazmorra

`enemies/egypt.js` descarga aparte sus enemigos y sus piezas desde que se entra en la Herida, y cada guardián una sala antes de su combate. Los guardianes viven en `enemies/gods/`: `god.js` es el motor (guiones con generadores, umbrales de vida, marcas y posturas) y cada archivo describe un combate. Los favores están en `combat/favors.js` y los medidores en `ui/encounter.js`. Sus cuerpos salen de `tools/blender/dioses.py`. Las marcas que cambian una oleada están en `enemies/marked.js`. El arco de Ylva sale de `tools/blender/arco.py`, con malla y texturas propias (`champion-assets.js`, EXTRA), y sus flechas se cuentan en `combat/quiver.js`. Las salas están en `world/egypt-rooms.js` (`act: 2`) y los corredores de trampas en `run/egypt-trials.js`.

El movimiento de los guardianes está separado de sus combates. `gods/actor.js` guarda posturas por canales y los mueve con muelles: las posturas marcan el gesto y los muelles ponen arrastre y rebote. `gods/legs.js` planta las patas de los artrópodos en el suelo y las hace andar por grupos. `gods/biped.js` anima a Sobek: posturas clave (`sobek-poses.js`), pies plantados, arma en la mano y cadenas con inercia para cola, tela y tocado. Vharos usa los mismos muelles para el tronco y tres modos para cada mano: libre, golpe en arco y paso.

`enemies/shared/guide.js` es la guía de las mecánicas: `mission` pone la orden en la tarjeta, `point` señala un lugar en el suelo y recuerda qué mecánicas ya se conocen. En `god.js`, `brief` la presenta con calma, `ask` cambia la orden, `win` y `fail` cierran con el motivo. En la primera mazmorra cada jefe devuelve su orden en `guia()` (`run/run.js`).

Las Anomalías de `public/anomalias/` son una malla de piedra y otra de luz con un hueso rígido por pedazo. `enemies/anomaly-model.js` las monta y `enemies/anomaly-body.js` las mueve: cada pose dice dónde van manos, pies y cadera, y la cinemática inversa dobla codos y rodillas. Al caminar, el apoyo retrocede a la velocidad del cuerpo, así que no patina.

`run/scenes.js` guarda las escenas. Una escena es una función del tiempo que fija cámara y héroe; mientras dura, los enemigos no piensan y el héroe no recibe daño.

## Decorado y vida de las salas

`world/decor/` viste cada sala sin tocar sus mecánicas: nada de lo que pone tiene colisión y todo va en la franja del muro.

- `pieces.js` lee `public/decorado/<tierra>.bin`, que sale de `tools/blender/decorado.py`: una malla ligera por pieza, partida por material, con la oclusión horneada en el color y el peso del viento en cada vértice.
- `dressing.js` reparte las piezas por tramos de muro según la tierra (`SETS`), esquiva puertas, ventanas y lo que la sala ya puso, y añade luz de realce horneada.
- `floor-art.js` pinta calcos que se hornean con el suelo: mosaicos, alfombras, arena y hojarasca.
- `wildlife.js`, `debris.js` y `ambience.js` mueven animales, restos con física, hojas y piezas colgadas. Se compilan en la carga y cuestan unas centésimas de milisegundo por cuadro.

Para sumar una pieza: escribe su función en `decorado.py`, añádela a `TIERRAS`, vuelve a generar, sube `VERSION` en `pieces.js` y ponla en `SETS`.

## Superficies, luz y ajustes gráficos

- `world/surfaces.js`: una receta por material (altura, grieta, musgo, tinte, rugosidad) que la gráfica convierte en color, normal, oclusión y rugosidad. `use(tierra, detalle)` retalla solo lo que cambió, sobre la misma memoria. `DETAIL` dice el tamaño por nivel.
- `lab/texturas.html` (local, fuera del repositorio) enseña todas las recetas juntas.
- `world/baked-light.js`: el mapa guarda color, dirección dominante y distancia a la fuente; con eso cada punto sabe dónde está la llama a su altura.
- Una luz necesita fuente: `kit.torch`, `kit.candles`, `kit.brazier`, `kit.pool` o `kit.sky` (claro de cielo con rayo y mancha). `kit.lamp` a solas deja una luz fantasma y `tests/e2e/graphics.spec.js` falla.
- `core/quality.js`: `applyDetail()` junta el nivel general con los ajustes sueltos; lo que está en `auto` sigue al nivel.
- `world/decor/rigid.js`: cuerpos rígidos de caja contra suelo, muros y columnas. Lo usan `debris.js` y `breakables.js`.
- `world/decor/breakables.js`: enteros y trozos en dos `BatchedMesh`. Se piden con `kit.breakable(id, x, z)`; sus piezas salen de `tools/blender/rompibles.py`.
- `tests/unit/sonidos.test.js`: un nombre de sonido que no existe rompe la prueba.

## Annwn

`world/annwn-rooms.js` describe sus salas y `run/annwn-trials.js` el portón, los molinos y la cacería. El barro vive en `run/mud.js`, con sus cifras en `run/mud-rules.js`. `enemies/gods/morghat.js` hereda de `vharos.js` y cambia el sitio: la sala es la espalda del gigante (modelo `lomo`, de `tools/blender/annwn.py`).

Los guardianes con cuerpo de hombre (Dullahan, Cernunnos, la Morrígan) heredan de `enemies/gods/duelist.js`, con sus posturas en `annwn-poses.js`; Each-Uisge galopa con `steed.js` y Crom Cruach mueve sus manos con `actor.js`. Sus objetos (ciervos, raíces, hogueras, bandadas) están en `annwn-props.js` y sus modelos salen de `tools/blender/celtas.py`.

Los guardianes que acuden en las mecánicas los llama `god.js` (`guards`, `muster`, `sentry`), y se marchan al resolverlas. Las reglas de los escudos elementales están en `combat/shield-rules.js`.
