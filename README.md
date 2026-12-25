# Hallgrim

RPG de acción isométrico de fantasía oscura para el navegador, hecho con [Three.js](https://threejs.org).

El tiempo se partió, los dioses cayeron al barro y del hueco salieron las Anomalías. Eliges un campeón, bajas por una mazmorra de diecisiete salas hasta la Herida y, si sales vivo, cruzas a otra de siete enterrada en la arena.

- **Seis campeones** de seis mitologías, con carga propia: furia, carcaj, fe, sangre, veneno o runas.
- **Equipo visible**: empiezas casi sin nada y cada pieza que hallas cambia tu aspecto y tus números.
- **Seis elementos** y quince reacciones. Combinarlos rompe las costras y devuelve pulso.
- **36 habilidades** con variantes, árbol de talentos, reliquias, tienda y decisiones que cambian el final.
- **Cuatro jefes** con refuerzos y un jefe gigante de tres fases.
- **Historia en quince cantos**, contada con voz por dos ecos.

## Jugar

**https://nacones.github.io/HallgrimRPGlike/**

Funciona en un navegador de computador con WebGL 2, sin instalar nada. Cada cambio en `main` actualiza el juego solo (`.github/workflows/pages.yml`).

## Empezar

Necesitas [Node.js](https://nodejs.org) 20.19 o superior y un navegador con WebGL 2.

```bash
npm install
npm run dev
```

Abre la dirección que muestra la consola. La galería de las cinco Anomalías está en `/gallery/`.

## Controles

| Acción                 | Teclado y mouse          |
| ---------------------- | ------------------------ |
| Moverse                | `W` `A` `S` `D`          |
| Golpe ligero y fuerte  | Clic izquierdo y derecho |
| Esquivar               | `Espacio`                |
| Bloquear y parar       | `Mayús`                  |
| Habilidades            | `Q` `E` `R` `F` `C` `V`  |
| Usar o hablar          | `X`                      |
| Poción                 | `1`                      |
| Talentos, mapa y libro | `T` `M` `H`              |
| Guía                   | `G`                      |
| Pausa                  | `Esc`                    |

### Control USB o Bluetooth

Conéctalo y pulsa cualquier botón. Los de Xbox y PlayStation funcionan sin configurar nada. Si es genérico y algún botón no cuadra, asígnalos en **Opciones → Control → Configurar botones**.

| Acción                | Control                             |
| --------------------- | ----------------------------------- |
| Moverse y apuntar     | Stick izquierdo y derecho           |
| Golpe ligero y fuerte | `RB` y `RT`                         |
| Esquivar              | `A`                                 |
| Bloquear y parar      | `LB`                                |
| Habilidades           | `X` `Y` `B`, y con `LT` las otras 3 |
| Usar, poción          | Cruceta arriba, abajo               |
| Dones, mapa y libro   | Cruceta izquierda, derecha, y `R3`  |
| Guía y pausa          | `Select` y `Start`                  |

## Comandos

| Comando            | Qué hace                                        |
| ------------------ | ----------------------------------------------- |
| `npm run dev`      | Servidor de desarrollo con recarga              |
| `npm run build`    | Versión final en `dist/`                        |
| `npm run preview`  | Sirve `dist/` para probarla                     |
| `npm run lint`     | Busca errores en el código                      |
| `npm run format`   | Da formato a todo el proyecto                   |
| `npm test`         | Pruebas unitarias                               |
| `npm run test:e2e` | Juega partidas simuladas en un navegador        |
| `npm run check`    | Todo lo que debe pasar antes de subir un cambio |

## Estructura

```
src/
  main.js        Punto de entrada: monta el juego en orden
  core/          Motor, estado, bucle, cámara, entrada y calidad gráfica
  combat/        Daño, elementos, recursos, habilidades, golpes y defensa
  player/        Movimiento y cambio de campeón
  characters/    Esqueleto, animación, trapo y los seis campeones
  enemies/       Motor de enemigos, tipos, El Sin Nombre y el jefe gigante
  world/         Salas, geometría, materiales y luz horneada
  effects/       Partículas, efectos elementales y posproceso
  audio/         Sonidos y música, sintetizados al cargar
  run/           Partida: progreso, oleadas, pruebas, lección y guardado
  story/         Textos, versos y narrador
  ui/            Interfaz, menús, paneles y estilos
  data/          Modelos y animaciones (generados, no se editan a mano)
  assets/        Voces
story/           Texto original del Libro de Horas
gallery/         Visor 3D de las Anomalías
art/             Modelos GLB para Blender o Unreal
tools/           Programas que generan modelos, animaciones y voces
tests/           Pruebas unitarias y partidas simuladas
docs/            Arquitectura, formato de enemigos y créditos
```

Para saber cómo encajan las piezas y dónde tocar cada cosa: [docs/architecture.md](docs/architecture.md).

## Licencia

Todos los derechos reservados. Los recursos de terceros están en [docs/credits.md](docs/credits.md).
