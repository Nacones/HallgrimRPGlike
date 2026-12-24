// Vectores y utilidades numéricas de uso general.
import * as THREE from 'three';

export const vec3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const clamp = THREE.MathUtils.clamp;

export const TAU = Math.PI * 2;

export const randomBetween = (a, b) => a + Math.random() * (b - a);

export const angleDelta = (a, b) => {
  let d = (a - b) % TAU;

  if (d > Math.PI) {
    d -= TAU;
  }

  if (d < -Math.PI) {
    d += TAU;
  }

  return d;
};
