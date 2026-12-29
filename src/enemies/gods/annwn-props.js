// Cosas que aparecen en los combates de Annwn: ciervos de luz, raíces, bellotas, hogueras, plumas y la bandada.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
const bark = mat({ color: 0x4a3520 });
const glow = (c, k = 1, o = {}) =>
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(c).multiplyScalar(k),
    ...o,
  });

/** tubo que se afina a lo largo de una curva */
function taper(points, r0, r1, seg = 18, side = 7) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, seg, 1, side);
  const p = g.attributes.position;
  const c = V();

  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c);
    const r = r0 + (r1 - r0) * (i / seg);

    for (let j = 0; j <= side; j++) {
      const k = i * (side + 1) + j;
      p.setXYZ(
        k,
        c.x + (p.getX(k) - c.x) * r,
        c.y + (p.getY(k) - c.y) * r,
        c.z + (p.getZ(k) - c.z) * r,
      );
    }
  }

  g.computeVertexNormals();
  return g;
}

function merge(list) {
  let n = 0;
  let m = 0;

  for (const g of list) {
    n += g.attributes.position.count;
    m += g.index.count;
  }

  const p = new Float32Array(n * 3);
  const q = new Float32Array(n * 3);
  const ix = new Uint32Array(m);
  let a = 0;
  let b = 0;

  for (const g of list) {
    p.set(g.attributes.position.array, a * 3);
    q.set(g.attributes.normal.array, a * 3);

    for (let i = 0; i < g.index.count; i++) {
      ix[b + i] = g.index.array[i] + a;
    }

    a += g.attributes.position.count;
    b += g.index.count;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(p, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(q, 3));
  out.setIndex(new THREE.BufferAttribute(ix, 1));
  return out;
}

// ─────────────── ciervo blanco: cuerpo de luz, patas que galopan

const spirit = (color) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 1 }, uT: { value: 0 } },
    vertexShader: `varying vec3 vN,vV;varying float vY;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-p.xyz;vY=position.y;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 vN,vV;varying float vY;uniform vec3 uC;uniform float uK,uT;
void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),1.6);gl_FragColor=vec4(uC*uK*(.16+1.1*f+.10*sin(vY*9.-uT*5.)),1.);}`,
  });

let stagGeo = null;

function stagParts() {
  if (stagGeo) {
    return stagGeo;
  }

  const body = [
    taper([V(0, 1.12, -0.62), V(0, 1.16, -0.2), V(0, 1.14, 0.3), V(0, 1.2, 0.56)], 0.24, 0.23),
    taper([V(0, 1.2, 0.5), V(0, 1.5, 0.74), V(0, 1.84, 0.88)], 0.18, 0.1),
    taper([V(0, 1.86, 0.82), V(0, 1.86, 1.0), V(0, 1.76, 1.24)], 0.115, 0.045),
    taper([V(0, 1.2, -0.62), V(0, 1.26, -0.78), V(0, 1.14, -0.86)], 0.07, 0.01),
  ];

  for (const s of [-1, 1]) {
    body.push(
      taper(
        [
          V(s * 0.05, 1.92, 0.84),
          V(s * 0.3, 2.2, 0.72),
          V(s * 0.46, 2.6, 0.78),
          V(s * 0.34, 2.92, 0.94),
        ],
        0.035,
        0.008,
      ),
      taper([V(s * 0.2, 2.1, 0.76), V(s * 0.26, 2.24, 0.98)], 0.024, 0.005, 6),
      taper([V(s * 0.4, 2.4, 0.75), V(s * 0.66, 2.56, 0.84)], 0.022, 0.005, 6),
      taper([V(s * 0.45, 2.62, 0.78), V(s * 0.66, 2.86, 0.72)], 0.02, 0.004, 6),
      taper([V(s * 0.08, 1.92, 0.8), V(s * 0.24, 1.98, 0.74)], 0.045, 0.008, 6),
    );
  }

  const leg = merge([
    taper([V(0, 0, 0), V(0, -0.5, 0.05)], 0.1, 0.05, 6),
    taper([V(0, -0.5, 0.05), V(0, -1.1, 0)], 0.05, 0.035, 6),
  ]);
  stagGeo = { body: merge(body), leg };
  return stagGeo;
}

export function whiteStag(color = 0xc8ffd8) {
  const g = new THREE.Group();
  const m = spirit(color);
  const { body, leg } = stagParts();
  const b = new THREE.Mesh(body, m);
  g.add(b);
  const legs = [
    [-0.13, 0.46, 0.4],
    [0.13, 0.46, 0.52],
    [-0.13, -0.5, 0],
    [0.13, -0.5, 0.1],
  ].map(([x, z, o]) => {
    const l = new THREE.Mesh(leg, m);
    l.position.set(x, 1.12, z);
    g.add(l);
    return { l, o };
  });
  g.userData.run = (t, speed = 1) => {
    m.uniforms.uT.value = t;

    for (const { l, o } of legs) {
      l.rotation.x = Math.sin((t * 1.9 + o) * TAU) * 0.75 * speed;
    }

    b.position.y = Math.sin(t * 1.9 * TAU) * 0.07 * speed;
    b.rotation.x = Math.sin((t * 1.9 + 0.2) * TAU) * 0.08 * speed;
  };
  g.userData.m = m;
  g.scale.setScalar(1.15);
  return g;
}

// ─────────────── raíces que brotan: haz de púas retorcidas

let thornGeo = null;

export function thorns(s = 1) {
  if (!thornGeo) {
    const list = [];

    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + (i % 2) * 0.4;
      const r = i ? 0.28 + 0.16 * (i % 3) : 0;
      const h = i ? 1 + 0.35 * (i % 3) : 2;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      list.push(
        taper(
          [
            V(x, -0.4, z),
            V(x * 1.4 + 0.08, h * 0.4, z * 1.4),
            V(x * 1.2 - 0.06, h * 0.75, z * 1.7),
            V(x * 2.1, h, z * 2.1),
          ],
          0.15,
          0.008,
          12,
          6,
        ),
      );
    }

    thornGeo = merge(list);
  }

  const m = new THREE.Mesh(thornGeo, bark);
  m.castShadow = true;
  m.scale.setScalar(s);
  m.rotation.y = Math.random() * TAU;
  return m;
}

/** bellota de oro */
export function acorn() {
  const g = new THREE.Group();
  const nut = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 20, 14).scale(1, 1.35, 1),
    mat({
      color: 0xe8b050,
      emissive: 0xa86a10,
      emissiveIntensity: 1.1,
      roughness: 0.3,
      metalness: 0.4,
    }),
  );
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 9, 0, TAU, 0, 1.35), bark);
  cap.position.y = 0.1;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.2, 7), bark);
  stem.position.y = 0.46;
  g.add(nut, cap, stem);
  return g;
}

/** hoyo donde plantar: anillo de tierra removida que da luz */
export function hole() {
  const g = new THREE.Group();
  const r = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.2, 7, 22).rotateX(Math.PI / 2),
    mat({ color: 0x3a2a18 }),
  );
  r.scale.y = 0.6;
  const c = new THREE.Mesh(new THREE.CircleGeometry(0.8, 26).rotateX(-Math.PI / 2), glow(0x0a0806));
  c.position.y = 0.05;
  g.add(r, c);
  return g;
}

/** brote que crece de golpe */
export function sapling() {
  const list = [
    taper([V(0, 0, 0), V(0.12, 0.9, 0.05), V(-0.06, 1.8, 0), V(0.05, 2.7, 0.06)], 0.2, 0.05),
  ];

  for (let i = 0; i < 6; i++) {
    const a = i * 1.1;
    const y = 1.3 + i * 0.22;
    list.push(
      taper(
        [
          V(0, y, 0),
          V(Math.sin(a) * 0.4, y + 0.32, Math.cos(a) * 0.4),
          V(Math.sin(a) * 0.75, y + 0.72, Math.cos(a) * 0.75),
        ],
        0.06,
        0.01,
        8,
        5,
      ),
    );
  }

  const g = new THREE.Group();
  const t = new THREE.Mesh(merge(list), bark);
  t.castShadow = true;
  const leaf = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.2).scale(1, 0.25, 0.6),
    mat({ color: 0x7ac040, emissive: 0x2a6010, emissiveIntensity: 0.9 }),
    46,
  );
  const o = new THREE.Object3D();

  for (let i = 0; i < 46; i++) {
    const a = i * 2.4;
    const r = 0.25 + 0.75 * Math.sqrt((i % 23) / 23);
    o.position.set(Math.sin(a) * r, 2 + ((i * 7) % 11) * 0.11, Math.cos(a) * r);
    o.rotation.set(i, a, i * 0.7);
    o.updateMatrix();
    leaf.setMatrixAt(i, o.matrix);
  }

  g.add(t, leaf);
  return g;
}

// ─────────────── hoguera

const flameMat = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uK: { value: 0 } },
    vertexShader: `varying vec2 vU;uniform float uT,uK;void main(){vU=uv;vec3 p=position;p.x+=sin(p.y*3.+uT*7.+position.z*4.)*.12*uv.y;p.y*=uK;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 vU;uniform float uT,uK;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 q=vU;float w=1.-abs(q.x-.5)*2.;float a=n(vec2(q.x*4.,q.y*3.-uT*2.4))*.6+n(vec2(q.x*9.,q.y*6.-uT*4.))*.4;
float f=smoothstep(q.y*1.05-.08,q.y*1.05+.35,w*(.55+a*.75))*(1.-q.y*.6);
vec3 c=mix(vec3(1.,.22,.03),vec3(1.,.82,.36),f*f);gl_FragColor=vec4(c*f*1.9*min(1.,uK),1.);}`,
  });

export function pyre() {
  const g = new THREE.Group();

  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.9, 7), bark);
    l.position.set(Math.sin(a) * 0.42, 0.62, Math.cos(a) * 0.42);
    l.rotation.set(Math.cos(a) * -0.5, 0, Math.sin(a) * 0.5);
    l.castShadow = true;
    g.add(l);
  }

  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mat({ color: 0x6a6656 }));
    s.position.set(Math.sin(a) * 1.02, 0.1, Math.cos(a) * 1.02);
    s.rotation.set(i, i * 2, i * 3);
    g.add(s);
  }

  const m = flameMat();

  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.9).translate(0, 1.55, 0), m);
    f.rotation.y = (i * Math.PI) / 3;
    f.renderOrder = 5;
    g.add(f);
  }

  g.userData.u = m.uniforms;
  return g;
}

/** pluma de obsidiana que vuela y se clava */
let featherGeo = null;

export function feather() {
  if (!featherGeo) {
    const s = new THREE.Shape();
    s.moveTo(0, -0.7);
    s.quadraticCurveTo(0.2, -0.1, 0.11, 0.45);
    s.lineTo(0, 0.85);
    s.lineTo(-0.11, 0.45);
    s.quadraticCurveTo(-0.2, -0.1, 0, -0.7);
    featherGeo = new THREE.ExtrudeGeometry(s, {
      depth: 0.02,
      bevelEnabled: true,
      bevelSize: 0.015,
      bevelThickness: 0.02,
      bevelSegments: 1,
    }).rotateX(Math.PI / 2);
  }

  const m = new THREE.Mesh(
    featherGeo,
    mat({
      color: 0x18182a,
      roughness: 0.25,
      metalness: 0.3,
      emissive: 0x7a1020,
      emissiveIntensity: 0.7,
    }),
  );
  m.castShadow = true;
  return m;
}

// ─────────────── bandada: cuervos en una sola malla que aletean por su cuenta

export class Flock {
  /** `at(i, t, out)`: dónde va cada cuervo */
  constructor(scene, n, at) {
    const p = [];
    // cuerpo en rombo, pico y dos alas de dos tramos
    const tri = (...q) => p.push(...q);
    tri(0, 0, 0.34, -0.07, 0.02, 0, 0.07, 0.02, 0, 0, 0, -0.34, 0.07, 0.02, 0, -0.07, 0.02, 0);
    tri(-0.11, 0, -0.42, 0.11, 0, -0.42, 0, 0.02, -0.12);

    for (const s of [-1, 1]) {
      tri(s * 0.05, 0.02, 0.13, s * 0.05, 0.02, -0.13, s * 0.36, 0.02, 0.09);
      tri(s * 0.36, 0.02, 0.09, s * 0.05, 0.02, -0.13, s * 0.36, 0.02, -0.17);
      tri(s * 0.36, 0.02, 0.09, s * 0.36, 0.02, -0.17, s * 0.74, 0.02, -0.12);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    const seed = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      seed[i] = Math.random();
    }

    g.setAttribute('aS', new THREE.InstancedBufferAttribute(seed, 1));
    const m = new THREE.MeshStandardMaterial({
      color: 0x14141e,
      roughness: 0.5,
      side: 2,
      emissive: 0x200818,
    });
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = this.uT;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aS;uniform float uT;')
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed=position;float fl=sin(uT*(15.+aS*6.)+aS*40.);float ax=abs(position.x);
transformed.y+=max(0.,ax-.05)*fl*.85+max(0.,ax-.36)*sin(uT*(15.+aS*6.)+aS*40.-.9)*.6;`,
        );
    };
    this.uT = { value: 0 };
    this.m = new THREE.InstancedMesh(g, m, n);
    this.m.frustumCulled = false;
    this.m.castShadow = true;
    this.n = n;
    this.at = at;
    this.t = 0;
    this.o = new THREE.Object3D();
    this.p = Array.from({ length: n }, () => null);
    this.scale = 1.25;
    scene.add(this.m);
  }
  update(dt) {
    this.t += dt;
    this.uT.value = this.t;
    const to = V();

    for (let i = 0; i < this.n; i++) {
      this.at(i, this.t, to);
      const q = (this.p[i] ??= to.clone());
      this.o.position.copy(q);
      q.lerp(to, 1 - Math.exp(-dt * 7));

      if (q.distanceToSquared(this.o.position) > 1e-5) {
        this.o.lookAt(q);
        // `lookAt` de un objeto suelto mira con −z: se le da la vuelta
        this.last ??= [];
        this.last[i] = this.o.quaternion.clone();
      } else if (this.last?.[i]) {
        this.o.quaternion.copy(this.last[i]);
      }

      this.o.position.copy(q);
      this.o.scale.setScalar(this.scale);
      this.o.updateMatrix();
      this.m.setMatrixAt(i, this.o.matrix);
    }

    this.m.instanceMatrix.needsUpdate = true;
  }
  end() {
    this.m.removeFromParent();
    this.m.geometry.dispose();
    this.m.material.dispose();
    this.m.dispose();
  }
}
