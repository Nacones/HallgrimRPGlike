# Hallgrim: demo de combate

Demo jugable de combate de acción en 3D con vista isométrica y estética dark fantasy nórdica.

- **Cinco clases** intercambiables en plena pelea: guerrero, cazador, sacerdote, brujo y pícaro.
- **30 habilidades** distribuidas en seis elementos, ventajas de tipo y 15 reacciones.
- **Enemigos y jefes** en cinco niveles de fuerza, con ataques anunciados en el suelo que hay que esquivar.
- **Mecánicas:** parry, físicas de trapo, una cripta de 40 metros y un menú de pruebas para generar enemigos.

## Cómo ejecutarla en local

Como el proyecto usa módulos ES (`<script type="module">`), debe abrirse mediante un servidor HTTP local (no haciendo doble clic en `index.html`).

Con Python:

```bash
python -m http.server 8000
```

Con Node.js:

```bash
npx serve .
```

Después abre `http://localhost:8000` (o la URL que muestre el servidor) en un navegador con soporte para **JavaScript** y **WebGL 2**. También requiere conexión a internet para cargar Three.js (`0.187.0`) desde jsDelivr.

## Estructura

- `index.html` — Punto de entrada y mapa de importación de Three.js.
- `style.css` — Estilos de la interfaz y pantalla de carga.
- `assets/` — Datos de personajes, enemigos, animaciones/mocap y geometrías.
- `js/` — Lógica de combate, clases (`js/classes/`), enemigos (`js/foes/`), audio, efectos y renderizado.
