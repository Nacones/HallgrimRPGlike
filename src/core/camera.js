// Director de cámara. Acimut fijo; distancia, inclinación y foco los pide el combate. `cine` toma el control para una escena.
import { vec3 } from './math.js';
import { cameraOffset, cameraTarget } from './state.js';
import { camera, scene } from './engine.js';

export const cameraDirector = {
  dist: cameraOffset.length(),
  el: Math.asin(cameraOffset.y / cameraOffset.length()),
  w: 0,
  foc: vec3(),
  to: {
    dist: cameraOffset.length(),
    el: Math.asin(cameraOffset.y / cameraOffset.length()),
    w: 0,
    foc: vec3(),
  },
  k: 2.2,
  cine: null,
  cw: 0,
  cp: vec3(),
  cl: vec3(),
  fov: 0,
  fog: 0,
  fogT: 0,
  /** ladeo de la imagen, en radianes: el suelo que pisas se inclina */
  roll: 0,
  rollT: 0,
  def() {
    this.rollT = 0;
    Object.assign(this.to, {
      dist: cameraOffset.length(),
      el: Math.asin(cameraOffset.y / cameraOffset.length()),
      w: 0,
    });
    this.k = 2.2;
    this.fogT = 0;
    this.cine = null;
  },
  snap() {
    this.dist = this.to.dist;
    this.el = this.to.el;
    this.w = this.to.w;
    this.foc.copy(this.to.foc);
    this.cw = this.cine ? 1 : 0;
    this.fog = this.fogT;
  },
};

const cf = vec3();

const cp = vec3();

const CAMERA_AZIMUTH = vec3(Math.SQRT1_2, 0, Math.SQRT1_2);

export function updateCamera(rdt) {
  const T = cameraDirector.to;
  const k = 1 - Math.exp(-rdt * cameraDirector.k);
  cameraDirector.dist += (T.dist - cameraDirector.dist) * k;
  cameraDirector.el += (T.el - cameraDirector.el) * k;
  cameraDirector.w += (T.w - cameraDirector.w) * k;
  cameraDirector.foc.lerp(T.foc, 1 - Math.exp(-rdt * 3.2));
  cameraDirector.fog += (cameraDirector.fogT - cameraDirector.fog) * k;
  cf.set(cameraTarget.x, 1, cameraTarget.z).lerp(cameraDirector.foc, cameraDirector.w);
  cp.copy(cf).addScaledVector(CAMERA_AZIMUTH, Math.cos(cameraDirector.el) * cameraDirector.dist);
  cp.y += Math.sin(cameraDirector.el) * cameraDirector.dist;
  let fv = innerWidth / innerHeight < 1.2 ? 34 : 24;

  if (cameraDirector.cine) {
    cameraDirector.cw = cameraDirector.cine.cut
      ? 1
      : Math.min(1, cameraDirector.cw + rdt / (cameraDirector.cine.in || 0.9));
    cameraDirector.cp.copy(cameraDirector.cine.p);
    cameraDirector.cl.copy(cameraDirector.cine.l);
    cameraDirector.fov = cameraDirector.cine.fov || 24;
  } else {
    cameraDirector.cw = Math.max(0, cameraDirector.cw - rdt / 0.9);
  }

  if (cameraDirector.cw > 0) {
    const c = cameraDirector.cw * cameraDirector.cw * (3 - 2 * cameraDirector.cw);
    cp.lerp(cameraDirector.cp, c);
    cf.lerp(cameraDirector.cl, c);
    fv += (cameraDirector.fov - fv) * c;
  }

  if (Math.abs(camera.fov - fv) > 0.01) {
    camera.fov = fv;
    camera.updateProjectionMatrix();
  }

  camera.position.copy(cp);
  camera.lookAt(cf);
  cameraDirector.roll += (cameraDirector.rollT - cameraDirector.roll) * (1 - Math.exp(-rdt * 3.4));

  if (Math.abs(cameraDirector.roll) > 1e-4) {
    camera.rotateZ(cameraDirector.roll);
  }

  const ex = cp.distanceTo(cf) - cameraOffset.length();
  scene.fog.near = 36 + Math.max(0, ex) + cameraDirector.fog * 4;
  scene.fog.far = 66 + Math.max(0, ex) + cameraDirector.fog * 70;
}
