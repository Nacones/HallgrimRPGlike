// LÁMPARAS DE RESERVA. Si el número de luces cambia, la tarjeta gráfica tiene que rehacer todos los materiales y el juego da un tirón.
// Por eso hay tres luces siempre encendidas a cero; los jefes las piden prestadas y las devuelven.
import * as THREE from 'three';

const COUNT = 3;
const lights = [];
const lamps = new Set();

export function createLamps(scene) {
  for (let i = 0; i < COUNT; i++) {
    const light = new THREE.PointLight(0xffffff, 0, 1, 1.6);
    light.name = 'reserva' + i;
    scene.add(light);
    lights.push(light);
  }
}

/** Pide una lámpara. Su `position` es local a `parent` si lo hay. Solo alumbran a la vez las tres primeras que estén a la vista. */
export function borrowLamp(color, intensity, distance, decay = 1.6, parent = null) {
  const lamp = {
    color: new THREE.Color(color),
    intensity,
    distance,
    decay,
    position: new THREE.Vector3(),
    parent,
    release() {
      lamps.delete(lamp);
    },
    /** igual que un objeto de la escena: así se limpia con el resto del jefe */
    removeFromParent() {
      lamp.release();
    },
    traverse() {},
  };
  lamps.add(lamp);
  return lamp;
}

const shown = (o) => {
  for (; o; o = o.parent) {
    if (!o.visible) {
      return false;
    }
  }

  return true;
};

export function updateLamps() {
  let n = 0;

  for (const lamp of lamps) {
    if (n < COUNT && lamp.intensity > 0 && (!lamp.parent || shown(lamp.parent))) {
      const light = lights[n++];
      light.intensity = lamp.intensity;
      light.distance = lamp.distance;
      light.decay = lamp.decay;
      light.color.copy(lamp.color);
      light.position.copy(lamp.position);

      if (lamp.parent) {
        lamp.parent.localToWorld(light.position);
      }
    }
  }

  while (n < COUNT) {
    lights[n++].intensity = 0;
  }
}
