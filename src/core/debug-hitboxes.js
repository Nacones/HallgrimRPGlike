// Dibujo de zonas de golpe para depurar.
import * as THREE from 'three';
import { TAU } from './math.js';
import { options } from './config.js';
import { enemies, player, projectiles, zones } from './state.js';
import { scene } from './engine.js';

const MAX_VERTICES = 9000;

const linePositions = new Float32Array(MAX_VERTICES * 3);

const lineColors = new Float32Array(MAX_VERTICES * 3);

const lineGeometry = new THREE.BufferGeometry();

lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));

lineGeometry.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));

export const hitboxLines = new THREE.LineSegments(
  lineGeometry,
  new THREE.LineBasicMaterial({
    vertexColors: true,
    depthTest: false,
    transparent: true,
  }),
);

hitboxLines.frustumCulled = false;

hitboxLines.renderOrder = 999;

hitboxLines.visible = false;

scene.add(hitboxLines);

let vertexCount = 0;

const arcs = [];

function drawLine(x1, y1, z1, x2, y2, z2, c) {
  if (vertexCount + 2 > MAX_VERTICES) {
    return;
  }

  for (const a of [
    [x1, y1, z1],
    [x2, y2, z2],
  ]) {
    linePositions.set(a, vertexCount * 3);
    lineColors.set(c, vertexCount * 3);
    vertexCount++;
  }
}

function drawArc(x, y, z, r, c, a0 = 0, a1 = TAU) {
  for (let i = 0; i < 16; i++) {
    const a = a0 + ((a1 - a0) * i) / 16;
    const b = a0 + ((a1 - a0) * (i + 1)) / 16;
    drawLine(
      x + Math.sin(a) * r,
      y,
      z + Math.cos(a) * r,
      x + Math.sin(b) * r,
      y,
      z + Math.cos(b) * r,
      c,
    );
  }
}

export const RED = [2, 0.3, 0.2];

export const BLUE = [0.3, 1.2, 2];

export const YELLOW = [2, 1.5, 0.3];

const GREEN = [0.4, 2, 0.5];

export function drawHitboxes(dt) {
  vertexCount = 0;
  drawArc(
    player.pos.x,
    0.05,
    player.pos.z,
    player.radius,
    player.parryT > 0 ? YELLOW : player.iframes > 0 ? GREEN : BLUE,
  );

  for (const e of enemies) {
    if (!e.dead) {
      drawArc(e.pos.x, 0.05, e.pos.z, e.radius, RED);
    }
  }

  for (const s of projectiles) {
    drawArc(s.pos.x, s.pos.y, s.pos.z, s.r, s.owner === 'hero' ? BLUE : RED);
  }

  for (const z of zones) {
    drawArc(z.pos.x, 0.06, z.pos.z, z.r, YELLOW);
  }

  for (let i = arcs.length; i--;) {
    const a = arcs[i];
    a.t -= dt;

    if (a.t <= 0) {
      arcs.splice(i, 1);
      continue;
    }

    drawArc(a.x, 0.08, a.z, a.r, a.c, a.a - a.w / 2, a.a + a.w / 2);

    if (a.w < 6) {
      for (const s of [-1, 1]) {
        drawLine(
          a.x,
          0.08,
          a.z,
          a.x + Math.sin(a.a + (s * a.w) / 2) * a.r,
          0.08,
          a.z + Math.cos(a.a + (s * a.w) / 2) * a.r,
          a.c,
        );
      }
    }
  }

  lineGeometry.setDrawRange(0, vertexCount);
  lineGeometry.attributes.position.needsUpdate = lineGeometry.attributes.color.needsUpdate = true;
}

export const traceArc = (p, a, r, w, c) => {
  if (options.hitboxes) {
    arcs.push({ x: p.x, z: p.z, a, r, w, c, t: 0.35 });
  }
};
