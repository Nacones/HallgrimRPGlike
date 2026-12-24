// Los dos ecos: Chronos (oro viejo, encapuchado, con la rueda rota a la espalda) y Kālī (violeta, cuatro brazos y hoz de luna). Aparecen en la sala y dicen su canto.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const L2 = Math.SQRT1_2;
/** cómo están el uno con el otro en cada canto. d: distancia, g: 0 de frente entre sí · 1 hacia quien mira · -1 de espaldas, r: de rodillas */
const POSE = {
  umbral: { p: [-3.4, -1.2], d: 2.5, g: 0.7 },
  cripta: { p: [6.6, 2.4], d: 1.9, g: 0.15 },
  osario: { p: [5.4, 3.4], d: 2.7, g: 0.55 },
  cisterna: { p: [0, 1.2], d: 1.9, g: 0.1 },
  reloj: { p: [-4, -4], d: 2.8, g: 0.45 },
  mercado: { p: [-2.6, -1.6], d: 1.45, g: 0 },
  fragua: { p: [0, -2], d: 2.7, g: -0.75 },
  galeria: { p: [0, 0], d: 2.6, g: -0.7 },
  lecho: { p: [-2, -2], d: 1.25, g: 0 },
  caida: { p: [2.4, 1], d: 2.3, g: 0.85 },
  capilla: { p: [0, -3], d: 2.1, g: 0.7 },
  fosa: { p: [0, -4.5], d: 1.6, g: 0.5, r: 1 },
  vacio: { p: [0, 0], d: 2.1, g: 0.8 },
  antesala: { p: [-3, -0.6], d: 2.0, g: 0.1 },
  trono: { p: [0, -3], d: 2.0, g: 0.75, r: 1 },
  final: { p: [2.2, 2.2], d: 1.35, g: 0, se: 1 },
};
const mat = (c) =>
  new THREE.ShaderMaterial({
    name: 'eco',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uC: { value: new THREE.Color(c) },
      uK: { value: 0 },
      uH: { value: 0 },
      uT: { value: 0 },
    },
    vertexShader: `attribute float aE;varying vec3 vN,vV,vP;varying float vE;uniform float uT;void main(){vec4 w=modelMatrix*vec4(position,1.);w.x+=sin(w.y*3.+uT*1.3)*.018*w.y;vP=w.xyz;vec4 q=viewMatrix*w;vN=normalize(mat3(viewMatrix)*mat3(modelMatrix)*normal);vV=-normalize(q.xyz);vE=aE;gl_Position=projectionMatrix*q;}`,
    fragmentShader: `uniform vec3 uC;uniform float uK,uH,uT;varying vec3 vN,vV,vP;varying float vE;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float r=pow(1.-clamp(dot(normalize(vN),normalize(vV)),0.,1.),1.7),m=n(vec2((vP.x+vP.z)*5.,vP.y*3.-uT*.55)),up=clamp(uK*1.45-vP.y/3.1*.45-m*.35,0.,1.);
float a=(.10+r*.95)*(.62+.55*m)*smoothstep(-.1,.75,vP.y+.1)*smoothstep(0.,.3,up);vec3 c=uC*a*(.75+uH*.95)+mix(uC,vec3(1.),.45)*vE*(1.1+uH*1.5)*smoothstep(0.,.3,up)+uC*3.*smoothstep(.0,.12,up)*smoothstep(.26,.12,up)*step(uK,.98);gl_FragColor=vec4(c,1.);}`,
  });

export function createEcos(scene) {
  const G = new THREE.Group();
  G.name = 'eco';
  G.visible = false;
  scene.add(G);

  const pon = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, e = 0, s = 1) => {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s),
      ),
    );
    g.deleteAttribute('uv');
    g.setAttribute(
      'aE',
      new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(e), 1),
    );
    return g;
  };

  const lat = (P, n = 26, fold = 0, k = 9) => {
    const g = new THREE.LatheGeometry(
      P.map((p) => new THREE.Vector2(...p)),
      n,
    );
    const a = g.attributes.position;
    const H = P[P.length - 1][1];

    for (let i = 0; i < a.count && fold; i++) {
      const x = a.getX(i);
      const z = a.getZ(i);
      const y = a.getY(i);
      const q = 1 + fold * Math.sin(Math.atan2(z, x) * k + y * 1.2) * Math.max(0, 1 - y / H);
      a.setX(i, x * q);
      a.setZ(i, z * q);
    }

    g.computeVertexNormals();
    return g;
  };

  const cil = (a, b, h, n = 9) => new THREE.CylinderGeometry(a, b, h, n, 1, true);
  const esf = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b);
  const brazo = (l, a, e = []) =>
    mergeGeometries([
      pon(cil(0.05 + a, 0.05, l * 0.52), 0, -l * 0.24, 0),
      pon(cil(0.055 + a * 1.5, 0.06 + a * 2.6, l * 0.5), 0, -l * 0.62, l * 0.13, -0.5),
      pon(esf(0.062, 8, 6), 0, -l * 0.86, l * 0.26, 0, 0, 0, 0, [0.8, 1.25, 0.6]),
      ...e,
    ]);

  function figura(c, alto) {
    const m = mat(c);
    const g = new THREE.Group();
    const cu = new THREE.Group();
    const A = [];
    G.add(g);
    g.add(cu);

    const ma = (geo, p = cu) => {
      const o = new THREE.Mesh(geo, m);
      o.frustumCulled = false;
      o.renderOrder = 7;
      p.add(o);
      return o;
    };

    const br = (x, y, l, a, e, rz, up) => {
      const o = ma(brazo(l, a, e));
      o.position.set(x, y, 0);
      A.push({ o, x: Math.sign(x), rz, up });
    };

    return { m, g, cu, ma, br, A, alto, h: 0, r: 0 };
  }

  const K = figura(0xe8bd6c, 2.7);
  const S = figura(0xa77cff, 2.5);

  {
    const e = [];
    e.push(
      pon(
        lat(
          [
            [0.66, 0],
            [0.58, 0.35],
            [0.45, 0.95],
            [0.36, 1.45],
            [0.41, 1.85],
            [0.38, 2.02],
            [0.2, 2.16],
          ],
          34,
          0.1,
          11,
        ),
      ),
      pon(
        lat(
          [
            [0.44, 1.62],
            [0.47, 1.82],
            [0.4, 2.04],
            [0.18, 2.2],
          ],
          26,
          0.02,
          7,
        ),
      ),
      pon(esf(0.15), 0, 2.34, 0.05),
      pon(
        new THREE.SphereGeometry(0.25, 16, 12, 0.9, TAU - 1.8, 0, 2.3),
        0,
        2.36,
        -0.02,
        -0.12,
        -Math.PI / 2,
        0,
        0,
        [1, 1.12, 1.08],
      ),
      pon(
        new THREE.ConeGeometry(0.13, 0.74, 9, 3, true),
        0,
        1.98,
        0.19,
        Math.PI + 0.16,
        0,
        0,
        0,
        [1, 1, 0.6],
      ),
    );

    for (const x of [-0.05, 0.05]) {
      e.push(pon(esf(0.017, 6, 5), x, 2.36, 0.19, 0, 0, 0, 1.6));
    }

    e.push(pon(new THREE.TorusGeometry(0.74, 0.018, 5, 46, 4.9), 0, 2.2, -0.34, 0, 0, 2.2, 0.55));

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.1;

      if (i > 6 && i < 9) {
        continue;
      }

      e.push(
        pon(
          new THREE.BoxGeometry(0.022, i % 3 ? 0.1 : 0.2, 0.02),
          Math.cos(a) * 0.84,
          2.2 + Math.sin(a) * 0.84,
          -0.34,
          0,
          0,
          a - Math.PI / 2,
          0.6,
        ),
      );
    }

    K.ma(mergeGeometries(e));
    const vara = [
      pon(cil(0.022, 0.028, 2.7, 7), 0, -0.42, 0.34, 0),
      pon(new THREE.TorusGeometry(0.15, 0.016, 5, 20), 0, 1.05, 0.34, 0, 0, 0, 0.8),
      pon(cil(0.012, 0.012, 0.28, 5), 0, 1.05, 0.34, 0, 0, 0.7, 0.8),
    ];
    K.br(-0.4, 1.98, 0.98, 0.035, vara, -0.1, 0.05);
    K.br(0.4, 1.98, 0.98, 0.035, [], 0.14, 1.25);
  }

  {
    const e = [];
    e.push(
      pon(
        lat(
          [
            [0.56, 0],
            [0.44, 0.35],
            [0.33, 0.85],
            [0.205, 1.24],
            [0.27, 1.58],
            [0.25, 1.8],
            [0.085, 1.93],
            [0.07, 2.05],
          ],
          32,
          0.13,
          9,
        ),
      ),
      pon(esf(0.135), 0, 2.16, 0.02, 0, 0, 0, 0, [0.92, 1.16, 1]),
      pon(
        lat(
          [
            [0.34, 0],
            [0.3, 0.5],
            [0.22, 1.0],
            [0.19, 1.2],
            [0.06, 1.32],
          ],
          20,
          0.16,
          8,
        ),
        0,
        1.0,
        -0.13,
        -0.05,
      ),
      pon(new THREE.TorusGeometry(0.21, 0.02, 5, 26), 0, 1.76, 0.05, 1.2, 0, 0, 0.4),
    );

    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.3;
      e.push(
        pon(
          new THREE.ConeGeometry(0.022, 0.22 + (4 - Math.abs(i - 4)) * 0.05, 5),
          Math.sin(a) * 0.17,
          2.3 + Math.cos(a) * 0.09,
          -0.02,
          0,
          0,
          -a * 0.9,
          0.7,
        ),
      );
    }

    for (const x of [-0.045, 0.045]) {
      e.push(pon(esf(0.015, 6, 5), x, 2.17, 0.145, 0, 0, 0, 1.7));
    }

    e.push(pon(esf(0.013, 6, 5), 0, 2.235, 0.135, 0, 0, 0, 2));
    S.ma(mergeGeometries(e));
    const hoz = new THREE.TorusGeometry(0.42, 0.03, 5, 26, 3.5);
    const p = hoz.attributes.position;

    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getY(i), p.getX(i));
      void a;
      p.setZ(i, p.getZ(i) * 0.4);
    }

    S.br(
      0.29,
      1.78,
      0.84,
      0,
      [
        pon(hoz, 0, -0.95, 0.34, 0.2, 1.5, 0.5, 0.75),
        pon(cil(0.018, 0.018, 0.4, 6), 0, -0.72, 0.24, 0.3),
      ],
      0.16,
      0.1,
    );
    S.br(-0.29, 1.78, 0.84, 0, [], -0.22, 1.1);
    S.br(0.27, 1.66, 0.78, 0, [], 0.85, 1.75);
    S.br(-0.27, 1.66, 0.78, 0, [], -0.85, 1.75);
  }

  // la esfera del suelo: avanza una marca con cada verso
  const sm = mat(0xc9a6ff);
  const di = new THREE.Group();
  G.add(di);

  {
    const e = [
      pon(new THREE.RingGeometry(1.94, 1.97, 64), 0, 0.05, 0, -Math.PI / 2, 0, 0, 0.55),
      pon(new THREE.RingGeometry(1.52, 1.54, 64), 0, 0.05, 0, -Math.PI / 2, 0, 0, 0.35),
    ];

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      e.push(
        pon(
          new THREE.PlaneGeometry(0.03, i % 3 ? 0.16 : 0.34),
          Math.sin(a) * 1.74,
          0.05,
          Math.cos(a) * 1.74,
          -Math.PI / 2,
          0,
          a,
          0.6,
        ),
      );
    }

    const o = new THREE.Mesh(mergeGeometries(e), sm);
    o.frustumCulled = false;
    o.renderOrder = 5;
    di.add(o);
    const hd = new THREE.Mesh(
      pon(new THREE.PlaneGeometry(0.045, 1.5), 0, 0.055, 0.75, -Math.PI / 2, 0, 0, 0.8),
      sm,
    );
    hd.frustumCulled = false;
    hd.renderOrder = 5;
    di.add(hd);
    di.userData.h = hd;
  }

  let k = 0;
  let meta = 0;
  let w = 0;
  let po = null;
  let habla = null;
  let marca = 0;
  let sep = 0;
  const pos = new THREE.Vector3();
  const api = {
    G,
    pos,
    get on() {
      return meta > 0;
    },
    get k() {
      return k;
    },
    get w() {
      return w;
    },
    P: null,
    sitio: (id) =>
      POSE[id]?.p /** aparecen. viva: van a hablar; si no, quedan tenues, como un rescoldo */,
    pon(id, viva) {
      const q = POSE[id];

      if (!q) {
        return false;
      }

      po = q;

      {
        const p = api.P;
        const L = p ? Math.hypot(p.x, p.z) : 0;

        if (p) {
          const a = L > 0.5 ? 1 / L : 0;
          const r = Math.min(4.4, Math.max(2.6, L));
          pos.set(p.x - p.x * a * r, 0, p.z - p.z * a * r);

          if (L < 2.6) {
            pos.set(p.x - 2.7, 0, p.z - 2.7);
          }
        } else {
          pos.set(q.p[0], 0, q.p[1]);
        }
      }

      G.position.copy(pos);
      k = 0;
      marca = 0;
      sep = 0;
      habla = null;
      meta = viva ? 1 : 0.55;
      G.visible = true;

      for (const f of [K, S]) {
        f.h = 0;
        f.r = q.r ? 1 : 0;
      }

      return true;
    },
    turno(q) {
      habla = q;

      if (q) {
        marca++;
        meta = 1;
      }
    },
    reposo() {
      habla = null;

      if (meta) {
        meta = 0.55;
      }
    },
    fuera() {
      meta = 0;
      habla = null;
    },
    quita() {
      meta = k = 0;
      G.visible = false;
      habla = null;
    },
    ver(v) {
      G.visible = v;
    },
    update(dt, t) {
      {
        const d = api.P ? Math.hypot(api.P.x - pos.x, api.P.z - pos.z) : 99;
        const q = meta === 1 && G.visible && d < 11 ? 1 - Math.max(0, d - 6) / 5 : 0;
        w += (q - w) * Math.min(1, dt * 1.6);
      }

      if (!G.visible) {
        return;
      }

      k += Math.sign(meta - k) * Math.min(Math.abs(meta - k), dt * (meta > k ? 0.55 : 0.8));

      if (!meta && k <= 0) {
        G.visible = false;
        return;
      }

      if (!po) {
        return;
      }

      if (po.se && marca > 6) {
        sep = Math.min(1, sep + dt * 0.11);
      }

      const d = po.d / 2 + sep * 2.2;
      sm.uniforms.uT.value = t;
      sm.uniforms.uK.value = Math.min(1, k * 1.2) * (1 - sep * 0.5);
      di.userData.h.rotation.y +=
        ((marca * TAU) / 12 - di.userData.h.rotation.y) * Math.min(1, dt * 5);

      for (const [f, s, n] of [
        [K, -1, 'Chronos'],
        [S, 1, 'Kālī'],
      ]) {
        const yo = habla === n;
        f.h += ((yo ? 1 : habla ? -0.12 : 0) - f.h) * Math.min(1, dt * 2.6);
        f.m.uniforms.uT.value = t + s;
        f.m.uniforms.uK.value = po.se && s < 0 ? k * (1 - sep * 0.75) : k;
        f.m.uniforms.uH.value = f.h;
        f.g.position.set(s * d * L2, Math.sin(t * 0.9 + s) * 0.03 + 0.04 - f.r * 0.62, -s * d * L2);
        const cara = Math.atan2(-s * L2, s * L2);
        const mira = Math.PI / 4;
        const esp = Math.atan2(s * L2, -s * L2);
        const a = po.g >= 0 ? cara : esp;
        const b = po.g >= 0 ? mira : mira;
        const w = po.g >= 0 ? po.g : 1 + po.g;
        const da = Math.atan2(Math.sin(b - a), Math.cos(b - a));
        f.g.rotation.y = a + da * w + Math.sin(t * 0.5 + s) * 0.05;
        f.cu.rotation.x = 0.04 + f.h * 0.07 + f.r * 0.1;
        f.cu.rotation.z = Math.sin(t * 0.7 + s * 2) * 0.015;

        for (const q of f.A) {
          const u = Math.max(0, f.h) * (0.8 + 0.2 * Math.sin(t * 1.7 + q.x));
          q.o.rotation.z = q.rz + q.x * (0.03 * Math.sin(t * 1.1 + q.rz * 5) + u * 0.22 * q.up);
          q.o.rotation.x = -0.12 - u * q.up * 0.95 + Math.sin(t * 0.8 + q.rz) * 0.04;
        }
      }
    },
  };
  return api;
}
