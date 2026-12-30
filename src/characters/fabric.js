// Faldas, túnicas y capas: una rejilla gruesa simulada en CPU (restricciones de posición, pasos cortos)
// y la malla detallada, con sus pliegues, que la sigue en el sombreador como superficie suave (B-spline).
// Así la tela no se estira, no se infla y no se quiebra entre cadenas, y cuesta décimas de milisegundo.
import * as THREE from 'three';

/** piernas: [hueso, hueso, radio arriba, radio abajo] (índices de head.patas) */
const LEGS = [
  ['ulR', 'llR', 0, 1],
  ['ulL', 'llL', 0, 1],
  ['llR', 'ftR', 2, 3],
  ['llL', 'ftL', 2, 3],
];
/** tronco (índices de head.espalda) */
const TORSO = [
  ['hips', 'chest', 0, 1],
  ['chest', 'neck', 1, 2],
];

/**
 * carry: cuánto del movimiento del cuerpo acompaña a la tela sin tirones · shape: vuelta a la caída de reposo (1/s²)
 * plumb: cuánto cuelga a plomo aunque el cuerpo se incline (0 rígida con el hueso, 1 a plomo)
 * drag: aire · damp: freno (1/s) · wind: brisa · squash: resistencia a arrugarse · bend: a doblarse
 */
const KINDS = {
  skirt: {
    carry: 0.78,
    shape: 46,
    plumb: 0.55,
    drag: 1.1,
    damp: 2.8,
    wind: 0.5,
    squash: 0.5,
    bend: 0.4,
  },
  robe: {
    carry: 0.74,
    shape: 28,
    plumb: 0.65,
    drag: 1.3,
    damp: 2.4,
    wind: 0.7,
    squash: 0.45,
    bend: 0.35,
  },
  cape: {
    carry: 0.72,
    shape: 22,
    plumb: 0.9,
    drag: 1.4,
    damp: 1.9,
    wind: 1.1,
    squash: 0.6,
    bend: 0.5,
  },
};

const COLS = 24;
const GRIDS = 4;
/** margen entre la tela y la pierna, en metros: la rejilla es gruesa y entre nudo y nudo la tela corta la curva */
const SKIN = 0.016;

// ------------------------------------------------------------ sombreador
export const CLOTH_PARS = `
attribute vec4 cl;attribute vec3 clo,cln;uniform highp sampler2D uCl;uniform vec4 uClG[${GRIDS}];uniform float uClS;
vec3 clP,clN;float clW=0.;
void clRun(){clW=cl.w;if(clW<=0.)return;vec4 g=uClG[int(cl.z*255.+.5)-1];vec2 a=cl.xy*g.yz,i=min(floor(a),g.yz-1.),f=a-i,q=1.-f;ivec2 o=ivec2(i)+ivec2(0,int(g.x));
vec4 wx=vec4(q.x*q.x*q.x,3.*f.x*f.x*f.x-6.*f.x*f.x+4.,3.*q.x*q.x*q.x-6.*q.x*q.x+4.,f.x*f.x*f.x)/6.,wy=vec4(q.y*q.y*q.y,3.*f.y*f.y*f.y-6.*f.y*f.y+4.,3.*q.y*q.y*q.y-6.*q.y*q.y+4.,f.y*f.y*f.y)/6.;
vec4 dx=vec4(-q.x*q.x,3.*f.x*f.x-4.*f.x,-3.*q.x*q.x+4.*q.x,f.x*f.x)*.5,dy=vec4(-q.y*q.y,3.*f.y*f.y-4.*f.y,-3.*q.y*q.y+4.*q.y,f.y*f.y)*.5;
vec3 S=vec3(0.),U=vec3(0.),V=vec3(0.);
for(int j=0;j<4;j++){vec3 r=vec3(0.),d=vec3(0.);for(int k=0;k<4;k++){vec3 p=texelFetch(uCl,o+ivec2(k,j),0).xyz;r+=p*wx[k];d+=p*dx[k];}S+=r*wy[j];U+=d*wy[j];V+=r*dy[j];}
vec3 N=cross(U,V);N*=uClS/max(length(N),1e-7);clP=S+U*clo.x+V*clo.y+N*clo.z;clN=normalize(cross(V,N)*cln.x+cross(N,U)*cln.y+cross(U,V)*cln.z);}
`;
export const CLOTH_NORMAL =
  'clRun();if(clW>0.)objectNormal=normalize(mix(normalize(objectNormal),normalize((bindMatrixInverse*vec4(clN,0.)).xyz),clW));\n';
export const CLOTH_POSITION =
  'if(clW>0.)transformed=mix(transformed,(bindMatrixInverse*vec4(clP,1.)).xyz,clW);\n';

/** material de profundidad: la sombra de la tela es la de la tela que se ve */
export function clothDepthMaterial(uniforms) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });

  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + CLOTH_PARS)
      .replace(
        '#include <skinning_vertex>',
        '#include <skinning_vertex>\nclRun();' + CLOTH_POSITION,
      );
  };

  m.customProgramCacheKey = () => 'tela1';
  return m;
}

// ------------------------------------------------------------ superficie
/** filas y columnas con un nudo de más a cada lado, para que la curva llegue justo hasta el borde */
function pad(src, at, g, out, row) {
  const { cols: n, rows: m, closed } = g;
  const w = closed ? n + 3 : n + 2;

  const put = (x, y, a, b, c) => {
    const o = ((row + y) * COLS + x) * 4;
    out[o] = a;
    out[o + 1] = b;
    out[o + 2] = c;
  };

  for (let j = 0; j < m; j++) {
    const r = at + j * n * 3;

    for (let x = 0; x < w; x++) {
      let i = x - 1;

      if (closed) {
        i = (i + n) % n;
      } else if (i < 0 || i >= n) {
        const e = r + (i < 0 ? 0 : n - 1) * 3;
        const f = r + (i < 0 ? 1 : n - 2) * 3;
        put(
          x,
          j + 1,
          2 * src[e] - src[f],
          2 * src[e + 1] - src[f + 1],
          2 * src[e + 2] - src[f + 2],
        );
        continue;
      }

      put(x, j + 1, src[r + i * 3], src[r + i * 3 + 1], src[r + i * 3 + 2]);
    }
  }

  for (let x = 0; x < w; x++) {
    for (const [y, e, f] of [
      [0, 1, 2],
      [m + 1, m, m - 1],
    ]) {
      const a = ((row + e) * COLS + x) * 4;
      const b = ((row + f) * COLS + x) * 4;
      put(x, y, 2 * out[a] - out[b], 2 * out[a + 1] - out[b + 1], 2 * out[a + 2] - out[b + 2]);
    }
  }
}

const W = new Float64Array(16);

/** la misma superficie que evalúa el sombreador: posición y tangentes */
function evaluate(tex, row, segs, u, v, S, U, V) {
  const a = u * segs[0];
  const b = v * segs[1];
  const i = Math.min(Math.floor(a), segs[0] - 1);
  const j = Math.min(Math.floor(b), segs[1] - 1);

  for (const [k, f] of [
    [0, a - i],
    [8, b - j],
  ]) {
    const q = 1 - f;
    W[k] = (q * q * q) / 6;
    W[k + 1] = (3 * f * f * f - 6 * f * f + 4) / 6;
    W[k + 2] = (3 * q * q * q - 6 * q * q + 4) / 6;
    W[k + 3] = (f * f * f) / 6;
    W[k + 4] = -q * q * 0.5;
    W[k + 5] = (3 * f * f - 4 * f) * 0.5;
    W[k + 6] = (-3 * q * q + 4 * q) * 0.5;
    W[k + 7] = f * f * 0.5;
  }

  S.set(0, 0, 0);
  U.set(0, 0, 0);
  V.set(0, 0, 0);

  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const o = ((row + j + y) * COLS + i + x) * 4;
      const s = W[x] * W[8 + y];
      const du = W[4 + x] * W[8 + y];
      const dv = W[x] * W[12 + y];
      S.x += tex[o] * s;
      S.y += tex[o + 1] * s;
      S.z += tex[o + 2] * s;
      U.x += tex[o] * du;
      U.y += tex[o + 1] * du;
      U.z += tex[o + 2] * du;
      V.x += tex[o] * dv;
      V.y += tex[o + 1] * dv;
      V.z += tex[o + 2] * dv;
    }
  }
}

/** medidas de las rejillas de un modelo dentro de su textura */
function layout(telas) {
  let row = 0;
  return telas.map((t) => {
    const g = {
      cols: t.cols,
      rows: t.filas,
      closed: t.cierra,
      row,
      segs: [t.cierra ? t.cols : t.cols - 1, t.filas - 1],
    };
    row += t.filas + 2;
    return g;
  });
}

/**
 * Cada vértice de la prenda guarda dónde está respecto a la superficie en reposo (atributos `clo` y `cln`).
 * Se calcula una vez por modelo, al cargarlo.
 */
export function bindCloth(geometry, telas) {
  const { cl, position: p, normal: n } = geometry.attributes;
  const off = new Float32Array(p.count * 3);
  const nor = new Float32Array(p.count * 3);
  const L = layout(telas);
  const rows = L.reduce((s, g) => s + g.rows + 2, 0);
  const tex = new Float32Array(COLS * Math.max(1, rows) * 4);
  telas.forEach((t, i) => pad(t.pts, 0, L[i], tex, L[i].row));
  const S = new THREE.Vector3();
  const U = new THREE.Vector3();
  const V = new THREE.Vector3();
  const N = new THREE.Vector3();
  const d = new THREE.Vector3();
  const F = new THREE.Matrix3();

  for (let i = 0; i < p.count; i++) {
    const id = Math.round(cl.getZ(i) * 255) - 1;

    if (id < 0) {
      continue;
    }

    const g = L[id];
    evaluate(tex, g.row, g.segs, cl.getX(i), cl.getY(i), S, U, V);
    N.crossVectors(U, V).normalize();
    d.fromBufferAttribute(p, i).sub(S);
    F.set(U.x, V.x, N.x, U.y, V.y, N.y, U.z, V.z, N.z).invert();
    d.applyMatrix3(F);
    d.toArray(off, i * 3);
    d.fromBufferAttribute(n, i);
    nor[i * 3] = d.dot(U);
    nor[i * 3 + 1] = d.dot(V);
    nor[i * 3 + 2] = d.dot(N);
    // la normal se rehace con los cofactores del marco: basta con la dirección
    const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1;
    nor[i * 3] /= l;
    nor[i * 3 + 1] /= l;
    nor[i * 3 + 2] /= l;
  }

  geometry.setAttribute('clo', new THREE.BufferAttribute(off, 3));
  geometry.setAttribute('cln', new THREE.BufferAttribute(nor, 3));
}

// ------------------------------------------------------------ simulación
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const v0 = new THREE.Vector3();
const v1 = new THREE.Vector3();
const m0 = new THREE.Matrix4();

/** distancia de un punto a un segmento (a, ab en arreglos planos de 8: a, ab, r0, r1) */
function segment(c, q, x, y, z) {
  const bx = c[q + 3];
  const by = c[q + 4];
  const bz = c[q + 5];
  return clamp(
    ((x - c[q]) * bx + (y - c[q + 1]) * by + (z - c[q + 2]) * bz) /
      (bx * bx + by * by + bz * bz + 1e-9),
    0,
    1,
  );
}

/** el muslo se afina al llegar a la ingle: ahí la tela va ceñida */
const groin = (k, t) => (k < 2 ? 0.84 + 0.2 * Math.min(1, t * 3.2) : 1);

export class Fabric {
  constructor(rig, legs, back) {
    this.rig = rig;
    this.sc = rig.scale || 1;
    this.grids = [];
    this.active = [];
    this.models = new Map();
    this.t = 0;
    this.wind = new THREE.Vector3(0.5, 0, 0.35);
    this.first = true;
    const B = rig.B;
    this.caps = [
      ...LEGS.map(([a, b, i, j]) => [B[a], B[b], legs[i] * this.sc, legs[j] * this.sc]),
      ...TORSO.map(([a, b, i, j]) => [B[a], B[b], back[i] * this.sc, back[j] * this.sc]),
    ];
    const n = this.caps.length * 8;
    this.c0 = new Float32Array(n);
    this.c1 = new Float32Array(n);
    this.cp = new Float32Array(n);
    this.hips = new THREE.Vector3();
    this.yaw = 0;
  }

  /** da de alta las telas de un modelo; devuelve los uniformes que las pintan */
  add(model) {
    if (this.models.has(model)) {
      return this.models.get(model).uniforms;
    }

    const L = layout(model.fabrics);
    const rows = L.reduce((s, g) => s + g.rows + 2, 0);
    const data = new Float32Array(COLS * Math.max(1, rows) * 4);
    const tex = new THREE.DataTexture(
      data,
      COLS,
      Math.max(1, rows),
      THREE.RGBAFormat,
      THREE.FloatType,
    );
    const uniforms = {
      uCl: { value: tex },
      uClG: {
        value: Array.from({ length: GRIDS }, (_, i) =>
          L[i]
            ? new THREE.Vector4(L[i].row, L[i].segs[0], L[i].segs[1], 0)
            : new THREE.Vector4(0, 1, 1, 0),
        ),
      },
      uClS: { value: this.sc },
    };
    this.models.set(model, { uniforms, tex, data });
    model.fabrics.forEach((f, i) => this.grids.push(this.build(model, f, L[i], data)));
    return uniforms;
  }

  build(model, f, L, data) {
    const { rig, sc } = this;
    const { cols, rows, closed } = L;
    const n = cols * rows;
    const K = KINDS[f.kind] || KINDS.robe;
    const rest = Float32Array.from(f.pts);
    const J = rig.J[f.padre];
    const at = (a) => v0.set(rest[a * 3], rest[a * 3 + 1], rest[a * 3 + 2]);
    const dist = (a, b) => at(a).distanceTo(v1.set(rest[b * 3], rest[b * 3 + 1], rest[b * 3 + 2]));
    const E = [];
    const id = (i, j) => j * cols + (closed ? (i + cols) % cols : i);
    const has = (i) => closed || (i >= 0 && i < cols);

    // de arriba abajo: el peso se reparte en una sola pasada
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = id(i, j);

        // [a, b, largo, al estirar, al encoger]
        if (j > 0) {
          E.push([id(i, j - 1), a, 1, 0.8]);

          for (const s of [-1, 1]) {
            if (has(i + s)) {
              E.push([id(i + s, j - 1), a, 0.45, K.squash * 0.5]);
            }
          }
        }

        if (j > 0 && has(i + 1) && (closed || i < cols - 1)) {
          E.push([a, id(i + 1, j), 0.95, K.squash]);
        }

        if (j > 1) {
          E.push([id(i, j - 2), a, 0, K.bend]);
        }

        if (j > 0 && cols > 4 && has(i + 2) && (closed || i < cols - 2)) {
          E.push([a, id(i + 2, j), 0, K.bend * 0.6]);
        }
      }
    }

    const ea = Uint16Array.from(E, (e) => e[0]);
    const eb = Uint16Array.from(E, (e) => e[1]);
    const el = Float32Array.from(E, (e) => dist(e[0], e[1]) * sc);
    const es = Float32Array.from(E, (e) => e[2]);
    const ec = Float32Array.from(E, (e) => e[3]);

    // atadura al talle: nadie se aleja de su costura más que el largo de la tela
    const tether = new Float32Array(n);

    for (let j = 1; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        tether[id(i, j)] = tether[id(i, j - 1)] + dist(id(i, j - 1), id(i, j)) * sc;
      }
    }

    // capsulas: en reposo ninguna empuja, así la tela no se infla
    const caps = f.kind === 'cape' ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3];
    const fit = new Float32Array(n * caps.length);
    const c = new Float32Array(this.caps.length * 8);
    const bone = ([a, b, , ,], k) => {
      const A = rig.J[a];
      const D = rig.J[b];
      c.set([A.x, A.y, A.z, D.x - A.x, D.y - A.y, D.z - A.z], k * 8);
    };
    LEGS.forEach(bone);
    TORSO.forEach((t, k) => bone(t, k + LEGS.length));
    const lift = (f.nivel || 0) * 0.009;

    for (let a = 0; a < n; a++) {
      const p = at(a);
      caps.forEach((k, e) => {
        const t = segment(c, k * 8, p.x, p.y, p.z);
        const d = Math.hypot(
          p.x - c[k * 8] - c[k * 8 + 3] * t,
          p.y - c[k * 8 + 1] - c[k * 8 + 4] * t,
          p.z - c[k * 8 + 2] - c[k * 8 + 5] * t,
        );
        const [, , r0, r1] = this.caps[k];
        const R = ((r0 + (r1 - r0) * t) / sc) * groin(k, t) + SKIN + lift;
        fit[a * caps.length + e] = clamp((d - 0.002) / R, 0.62, 1);
      });
    }

    // hacia dónde mira cada punto de la tela: por ahí sale si una pierna la atraviesa
    const out = new Float32Array(n * 2);
    const hz = rig.J.hips.z;

    for (let a = 0; a < n; a++) {
      const p = at(a);
      const l = Math.hypot(p.x, p.z - hz) || 1;
      out[a * 2] = f.kind === 'cape' ? 0 : p.x / l;
      out[a * 2 + 1] = f.kind === 'cape' ? -1 : (p.z - hz) / l;
    }

    return {
      model,
      f,
      L,
      data,
      K,
      kind: f.kind,
      slot: f.hueco,
      level: f.nivel || 0,
      cols,
      rows,
      closed,
      n,
      rest,
      J,
      parent: rig.B[f.padre],
      ea,
      eb,
      el,
      es,
      ec,
      tether,
      caps,
      fit,
      lift: (SKIN + lift) * sc,
      out,
      P: new Float32Array(n * 3),
      Q: new Float32Array(n * 3),
      V: new Float32Array(n * 3),
      T: new Float32Array(n * 3),
      pin0: new Float32Array(cols * 3),
      over: null,
      phase: this.grids.length * 2.1,
    };
  }

  /** qué telas se simulan: test(modelo, hueco) */
  wear(test) {
    this.active = this.grids.filter((g) => test(g.model, g.slot)).sort((a, b) => a.level - b.level);
    this.active.forEach((g, i) => {
      g.over = this.active.slice(0, i).flatMap((h) => (h.level < g.level ? [this.lay(g, h)] : []));
    });
    this.first = true;
  }

  /** qué celda de la tela de dentro `h` tiene debajo cada nudo de la de fuera `g` */
  lay(g, h) {
    const list = [];
    const C = new THREE.Vector3();
    const cell = [0, 1, 2, 3].map(() => new THREE.Vector3());
    const A = new THREE.Vector3();
    const B = new THREE.Vector3();
    const segs = h.L.segs[0];

    for (let a = g.cols; a < g.n; a++) {
      const p = v0.fromArray(g.rest, a * 3);
      let best = 0.2;
      let hit = null;

      for (let j = 0; j < h.rows - 1; j++) {
        for (let i = 0; i < segs; i++) {
          const i1 = (i + 1) % h.cols;
          const ids = [
            j * h.cols + i,
            j * h.cols + i1,
            (j + 1) * h.cols + i,
            (j + 1) * h.cols + i1,
          ];
          ids.forEach((q, k) => cell[k].fromArray(h.rest, q * 3));
          C.copy(cell[0]).add(cell[1]).add(cell[2]).add(cell[3]).multiplyScalar(0.25);
          const d = C.distanceTo(p);

          if (d < best) {
            best = d;
            A.copy(cell[3]).sub(cell[0]);
            B.copy(cell[2]).sub(cell[1]);
            const N = A.cross(B).normalize();
            const gap = v1.copy(p).sub(C).dot(N);
            // la normal apunta hacia la tela de fuera
            hit = [a, ids, Math.sign(gap) || 1, Math.min(Math.abs(gap), 0.02) * this.sc];
          }
        }
      }

      if (hit) {
        list.push(hit);
      }
    }

    const m = list.length;
    const r = { h, m, a: new Uint16Array(m), q: new Uint16Array(m * 4), s: new Float32Array(m) };
    r.gap = new Float32Array(m);
    list.forEach(([a, ids, s, gap], i) => {
      r.a[i] = a;
      r.q.set(ids, i * 4);
      r.s[i] = s;
      r.gap[i] = gap;
    });
    return r;
  }

  reset() {
    this.first = true;
  }

  /** objetivo de cada nudo: la forma de reposo pegada a su hueso; el talle, cosido a la piel */
  pose(g) {
    const { T, rest, J } = g;
    const e = g.parent.matrixWorld.elements;

    for (let a = 0; a < g.n; a++) {
      const x = rest[a * 3] - J.x;
      const y = rest[a * 3 + 1] - J.y;
      const z = rest[a * 3 + 2] - J.z;
      T[a * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      T[a * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      T[a * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }

    const { bones, boneInverses } = this.rig.skeleton;

    for (let a = 0; a < g.cols; a++) {
      let X = 0;
      let Y = 0;
      let Z = 0;
      let s = 0;

      for (let k = 0; k < 4; k++) {
        const w = g.f.sw[a * 4 + k];

        if (!w) {
          continue;
        }

        const b = g.f.si[a * 4 + k];
        v0.fromArray(rest, a * 3)
          .applyMatrix4(m0.multiplyMatrices(bones[b].matrixWorld, boneInverses[b]))
          .multiplyScalar(w);
        X += v0.x;
        Y += v0.y;
        Z += v0.z;
        s += w;
      }

      T[a * 3] = X / s;
      T[a * 3 + 1] = Y / s;
      T[a * 3 + 2] = Z / s;
    }

    // de cada costura, la tela cuelga a plomo: al agacharse o girar el tronco no sale disparada hacia atrás
    const k = g.K.plumb * this.upright;

    if (k > 0.01) {
      const l = Math.hypot(e[8], e[10]) || 1;
      const s = e[8] / l;
      const c = e[10] / l;

      for (let a = g.cols; a < g.n; a++) {
        const o = (a % g.cols) * 3;
        const i = a * 3;
        const x = (rest[i] - rest[o]) * this.sc;
        const y = (rest[i + 1] - rest[o + 1]) * this.sc;
        const z = (rest[i + 2] - rest[o + 2]) * this.sc;
        T[i] += (T[o] + x * c + z * s - T[i]) * k;
        T[i + 1] += (T[o + 1] + y - T[i + 1]) * k;
        T[i + 2] += (T[o + 2] + z * c - x * s - T[i + 2]) * k;
      }
    }
  }

  update(dt) {
    const act = this.active;

    if (!act.length) {
      return;
    }

    const { c0, c1, caps } = this;
    c0.set(c1);

    for (let k = 0; k < caps.length; k++) {
      const [A, B, r0, r1] = caps[k];
      const e = A.matrixWorld.elements;
      const f = B.matrixWorld.elements;
      const q = k * 8;
      c1[q] = e[12];
      c1[q + 1] = e[13];
      c1[q + 2] = e[14];
      c1[q + 3] = f[12] - e[12];
      c1[q + 4] = f[13] - e[13];
      c1[q + 5] = f[14] - e[14];
      c1[q + 6] = r0;
      c1[q + 7] = r1;
    }

    const H = this.rig.B.hips.matrixWorld.elements;
    const yaw = Math.atan2(H[8], H[10]);
    const mx = H[12] - this.hips.x;
    const my = H[13] - this.hips.y;
    const mz = H[14] - this.hips.z;
    const px = this.hips.x;
    const pz = this.hips.z;
    let turn = yaw - this.yaw;
    turn -= Math.PI * 2 * Math.round(turn / (Math.PI * 2));
    this.hips.set(H[12], H[13], H[14]);
    this.yaw = yaw;

    if (Math.hypot(mx, my, mz) > 1.6) {
      this.first = true;
    }

    // de pie la forma de reposo ayuda a caer bien; tumbado manda el peso
    const l = Math.hypot(H[4], H[5], H[6]) || 1;
    this.upright = clamp((H[5] / l - 0.35) / 0.45, 0, 1);

    for (const g of act) {
      this.pose(g);

      if (this.first) {
        g.P.set(g.T);
        g.V.fill(0);
      } else {
        // parte del avance y del giro del cuerpo la lleva puesta: sin esto cada esquive la reventaría
        const k = g.K.carry;
        const co = Math.cos(turn * k);
        const si = Math.sin(turn * k);

        for (let i = 0; i < g.n * 3; i += 3) {
          const x = g.P[i] - px;
          const z = g.P[i + 2] - pz;
          g.P[i] = px + x * co + z * si + mx * k;
          g.P[i + 1] += my * k;
          g.P[i + 2] = pz + z * co - x * si + mz * k;
          const vx = g.V[i];
          g.V[i] = vx * co + g.V[i + 2] * si;
          g.V[i + 2] = g.V[i + 2] * co - vx * si;
        }
      }

      g.pin0.set(g.P.subarray(0, g.cols * 3));
    }

    if (this.first) {
      c0.set(c1);
    }

    const steps = this.first ? 24 : dt > 1e-6 ? clamp(Math.ceil(dt * 200 - 1e-6), 1, 7) : 0;
    const h = this.first ? 1 / 120 : Math.min(dt, 0.05) / steps;

    for (let i = 1; i <= steps; i++) {
      const f = this.first ? 1 : i / steps;

      for (let k = 0; k < c1.length; k++) {
        this.cp[k] = c0[k] + (c1[k] - c0[k]) * f;
      }

      this.t += h;

      for (const g of act) {
        this.step(g, h, f);
      }
    }

    this.first = false;

    for (const g of act) {
      pad(g.P, 0, g.L, g.data, g.L.row);
      this.models.get(g.model).tex.needsUpdate = true;
    }
  }

  step(g, h, f) {
    const { P, Q, V, T, K, n, cols, ea, eb, el, es, ec } = g;
    const { cp, t, wind } = this;
    const gust = 0.55 + 0.45 * Math.sin(t * 0.63) * Math.sin(t * 1.37 + 1);
    const wx = K.wind * (wind.x * gust + 0.45 * Math.sin(t * 1.7 + g.phase));
    const wz = K.wind * (wind.z * gust + 0.45 * Math.sin(t * 1.3 + g.phase * 1.4));
    const damp = Math.exp(-h * K.damp);
    const drag = 1 - Math.exp(-h * K.drag);
    const pull = K.shape * this.upright * h;

    for (let i = 0; i < cols * 3; i++) {
      P[i] = g.pin0[i] + (T[i] - g.pin0[i]) * f;
    }

    for (let a = cols; a < n; a++) {
      const i = a * 3;
      const low = a / n;
      const s = pull * (1.5 - low);
      const flap = Math.sin(t * 3.1 + low * 5 - (a % cols) * 0.7) * 0.6 * K.wind * low;
      let x = V[i] * damp;
      let y = V[i + 1] * damp - 9.8 * h;
      let z = V[i + 2] * damp;
      x += (wx + flap * 0.5 - x) * drag + (T[i] - P[i]) * s;
      y += -y * drag * 0.5 + (T[i + 1] - P[i + 1] + 9.8 / Math.max(K.shape, 1)) * s;
      z += (wz + flap - z) * drag + (T[i + 2] - P[i + 2]) * s;
      const m = Math.hypot(x, y, z);
      const c = m > 5.5 ? 5.5 / m : 1;
      Q[i] = P[i];
      Q[i + 1] = P[i + 1];
      Q[i + 2] = P[i + 2];
      P[i] += x * c * h;
      P[i + 1] += y * c * h;
      P[i + 2] += z * c * h;
    }

    for (let e = 0; e < ea.length; e++) {
      const a = ea[e] * 3;
      const b = eb[e] * 3;
      const dx = P[b] - P[a];
      const dy = P[b + 1] - P[a + 1];
      const dz = P[b + 2] - P[a + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      const k = ((d - el[e]) / d) * (d > el[e] ? es[e] : ec[e]);

      if (!k) {
        continue;
      }

      // el de arriba manda: así el peso no estira la tela
      const wa = ea[e] < cols ? 0 : b - a >= cols * 3 - 3 ? 0.35 : 0.5;
      const A = k * wa;
      const B = k * (1 - wa);
      P[a] += dx * A;
      P[a + 1] += dy * A;
      P[a + 2] += dz * A;
      P[b] -= dx * B;
      P[b + 1] -= dy * B;
      P[b + 2] -= dz * B;
    }

    this.collide(g, cp);

    for (const o of g.over) {
      this.layer(g, o);
    }

    // una zancada no estira la tela como goma: pasado el tope cede el vuelo y la pierna asoma, como por una abertura
    for (let e = 0; e < ea.length; e++) {
      const a = ea[e] * 3;
      const b = eb[e] * 3;

      if (ea[e] < cols) {
        continue;
      }

      const dx = P[b] - P[a];
      const dy = P[b + 1] - P[a + 1];
      const dz = P[b + 2] - P[a + 2];
      const most = el[e] * 1.4;
      const d2 = dx * dx + dy * dy + dz * dz;

      if (d2 > most * most) {
        const k = 0.5 - (0.5 * most) / Math.sqrt(d2);
        P[a] += dx * k;
        P[a + 1] += dy * k;
        P[a + 2] += dz * k;
        P[b] -= dx * k;
        P[b + 1] -= dy * k;
        P[b + 2] -= dz * k;
      }
    }

    const inv = 1 / h;

    for (let a = cols; a < n; a++) {
      const i = a * 3;
      const s = (a % cols) * 3;
      const dx = P[i] - P[s];
      const dy = P[i + 1] - P[s + 1];
      const dz = P[i + 2] - P[s + 2];
      const d2 = dx * dx + dy * dy + dz * dz;
      const L = g.tether[a] * 1.015;

      if (d2 > L * L) {
        const k = L / Math.sqrt(d2);
        P[i] = P[s] + dx * k;
        P[i + 1] = P[s + 1] + dy * k;
        P[i + 2] = P[s + 2] + dz * k;
      }

      if (this.upright > 0.5) {
        // de pie no se levanta por encima de su costura, ni se aleja sin límite de su caída
        const top = P[s + 1] - g.tether[a] * (g.kind === 'cape' ? 0.42 : 0.12) + 0.02;

        if (P[i + 1] > top) {
          P[i + 1] += (top - P[i + 1]) * 0.6;
        }
      }

      if (P[i + 1] < 0.03) {
        P[i + 1] = 0.03;
        Q[i] += (P[i] - Q[i]) * 0.5;
        Q[i + 2] += (P[i + 2] - Q[i + 2]) * 0.5;
      }

      V[i] = (P[i] - Q[i]) * inv;
      V[i + 1] = (P[i + 1] - Q[i + 1]) * inv;
      V[i + 2] = (P[i + 2] - Q[i + 2]) * inv;
    }
  }

  collide(g, cp) {
    const { P, Q, n, cols, caps, fit, out, lift } = g;
    const m = caps.length;
    const e = g.parent.matrixWorld.elements;
    const l = Math.hypot(e[8], e[10]) || 1;
    const fx = e[8] / l;
    const fz = e[10] / l;

    for (let a = cols; a < n; a++) {
      const i = a * 3;

      for (let k = 0; k < m; k++) {
        const c = caps[k];
        const q = c * 8;
        const t = segment(cp, q, P[i], P[i + 1], P[i + 2]);
        let ex = P[i] - cp[q] - cp[q + 3] * t;
        let ey = P[i + 1] - cp[q + 1] - cp[q + 4] * t;
        let ez = P[i + 2] - cp[q + 2] - cp[q + 5] * t;
        const R = ((cp[q + 6] + (cp[q + 7] - cp[q + 6]) * t) * groin(c, t) + lift) * fit[a * m + k];
        const d2 = ex * ex + ey * ey + ez * ez;

        if (d2 >= R * R) {
          continue;
        }

        const d = Math.sqrt(d2) || 1e-6;
        const nx = out[a * 2] * fz + out[a * 2 + 1] * fx;
        const nz = out[a * 2 + 1] * fz - out[a * 2] * fx;
        ex /= d;
        ey /= d;
        ez /= d;
        // cuanto más hondo, más manda el lado del que cuelga
        const deep = 1 - d / R;
        const s = deep * (ex * nx + ez * nz < 0 ? 2.4 : 0.8);
        ex += nx * s;
        ez += nz * s;
        const u = 1 / (Math.sqrt(ex * ex + ey * ey + ez * ez) || 1);
        const push = (R - d) * u;
        P[i] += ex * push;
        P[i + 1] += ey * push;
        P[i + 2] += ez * push;
        // roce: arrastra un poco de tela
        Q[i] += (P[i] - Q[i]) * 0.25;
        Q[i + 1] += (P[i + 1] - Q[i + 1]) * 0.25;
        Q[i + 2] += (P[i + 2] - Q[i + 2]) * 0.25;
      }
    }
  }

  /** la tela de fuera no se mete en la de dentro */
  layer(g, o) {
    const { P } = g;
    const H = o.h.P;

    for (let i = 0; i < o.m; i++) {
      const a = o.a[i] * 3;
      const q = i * 4;
      const A = o.q[q] * 3;
      const B = o.q[q + 1] * 3;
      const C = o.q[q + 2] * 3;
      const D = o.q[q + 3] * 3;
      const ax = H[D] - H[A];
      const ay = H[D + 1] - H[A + 1];
      const az = H[D + 2] - H[A + 2];
      const bx = H[C] - H[B];
      const by = H[C + 1] - H[B + 1];
      const bz = H[C + 2] - H[B + 2];
      let nx = ay * bz - az * by;
      let ny = az * bx - ax * bz;
      let nz = ax * by - ay * bx;
      const l = o.s[i] / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      nx *= l;
      ny *= l;
      nz *= l;
      const x = P[a] - (H[A] + H[B] + H[C] + H[D]) * 0.25;
      const y = P[a + 1] - (H[A + 1] + H[B + 1] + H[C + 1] + H[D + 1]) * 0.25;
      const z = P[a + 2] - (H[A + 2] + H[B + 2] + H[C + 2] + H[D + 2]) * 0.25;
      const d = x * nx + y * ny + z * nz;
      const s = x * x + y * y + z * z - d * d;

      // solo si sigue enfrente: una capa que se ha ido volando no se corrige
      if (d < o.gap[i] && d > -0.22 && s < 0.03) {
        const k = o.gap[i] - d;
        P[a] += nx * k;
        P[a + 1] += ny * k;
        P[a + 2] += nz * k;
      }
    }
  }

  dispose() {
    for (const m of this.models.values()) {
      m.tex.dispose();
    }
  }
}
