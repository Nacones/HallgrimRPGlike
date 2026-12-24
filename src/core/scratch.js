// Vectores reutilizables: evitan crear basura en cada fotograma. Su contenido solo vale dentro de la función que los llena.
import * as THREE from 'three';
import { vec3 } from './math.js';

export const tmp = vec3();

export const tmp2 = vec3();

export const tmp3 = vec3();

export const dirT = vec3();

export const tmpS = vec3();

export const ray = new THREE.Raycaster();

export const ndc = new THREE.Vector2();

export const plane = new THREE.Plane(vec3(0, 1, 0), -1);
