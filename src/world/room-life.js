// HALLGRIM — lo que hace que la cripta respire: velas, cuervos, ratas, hierba, goteras, humo, objetos rompibles y runas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3, rnd, R, setSeed, hull } from './room-geometry.js';

import { NR, ND, runeMaterial } from './room-material.js';

const paint = (g, c) => {
  if (g.index) {
    g = g.toNonIndexed();
  }

  g.deleteAttribute('uv');
  g.computeVertexNormals();
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);

  for (let i = 0; i < n; i++) {
    a[i * 3] = c[0];
    a[i * 3 + 1] = c[1];
    a[i * 3 + 2] = c[2];
  }

  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};

const mtx = new THREE.Matrix4();
const qt = new THREE.Quaternion();
const eu = new THREE.Euler(0, 0, 0, 'YXZ');
const vp = V3(0, 0, 0);
const vs = V3(1, 1, 1);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export function createLife({
  scene,
  S,
  tex,
  colliders,
  runes,
  seal,
  sites,
  candleSpots,
  urnSpots,
  skullSpots,
  perches,
  dens,
  drips,
  tufts,
  boneGeo,
}) {
  setSeed(31337);
  const std = (o) =>
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.8,
      ...o,
    });

  const inst = (g, m, n, shadow = true) => {
    const i = new THREE.InstancedMesh(g, m, n);
    i.castShadow = shadow;
    i.receiveShadow = true;
    i.frustumCulled = false;
    scene.add(i);
    return i;
  };

  const setM = (im, i, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => {
    im.setMatrixAt(
      i,
      mtx.compose(vp.set(x, y, z), qt.setFromEuler(eu.set(rx, ry, rz)), vs.set(sx, sy, sz)),
    );
  };

  // ── runas (sello + glifos sueltos) ──
  const flat = (x, z, w, a, y) =>
    new THREE.PlaneGeometry(w, w)
      .rotateX(-Math.PI / 2)
      .rotateY(a)
      .translate(x, y, z);

  const attrC = (g, x, z, k) => {
    g.setAttribute(
      'aC',
      new THREE.Float32BufferAttribute(
        [0, 1, 2, 3].flatMap(() => [x, z, k]),
        3,
      ),
    );
    return g;
  };

  const sm = new THREE.Mesh(attrC(flat(0, 0, 13, 0, 0.004), 0, 0, 0), runeMaterial(S, seal, 0.085));
  sm.renderOrder = 1;
  scene.add(sm);
  const rg = runes.map(([x, z, w, a], i) => {
    const g = attrC(flat(x, z, w, a, 0.005), x, z, 0.05 + rnd() * 0.9);
    const u = g.attributes.uv;
    const c = i % 16;

    for (let k = 0; k < 4; k++) {
      u.setXY(
        k,
        ((c % 4) + u.getX(k) * 0.98 + 0.01) / 4,
        1 - ((c >> 2) + 1 - (u.getY(k) * 0.98 + 0.01)) / 4,
      );
    }

    return g;
  });
  const rm = new THREE.Mesh(mergeGeometries(rg), runeMaterial(S, tex.runes, 0.11));
  rm.renderOrder = 1;
  scene.add(rm);
  const rs = Array.from({ length: NR }, () => ({ k: 0, d: 2 }));

  /** enciende las runas cercanas. color: THREE.Color */
  function light(x, z, color, k, r) {
    let b = 0;

    for (let i = 0; i < NR; i++) {
      const u = S.uRx.value[i];

      if (rs[i].k > 0.1 && Math.abs(u.x - x) < 1 && Math.abs(u.y - z) < 1) {
        b = i;
        break;
      }

      if (rs[i].k < rs[b].k) {
        b = i;
      }
    }

    rs[b].k = Math.min(2.6, Math.max(rs[b].k, k));
    S.uRx.value[b].set(x, z, r, rs[b].k);
    S.uRc.value[b].set(color.r, color.g, color.b);
  }

  // ── velas ──
  const NC = candleSpots.length;
  const cg = paint(
    new THREE.CylinderGeometry(0.034, 0.046, 1, 8, 1).translate(0, 0.5, 0),
    [0.8, 0.7, 0.52],
  );

  {
    const p = cg.attributes.position;
    const c = cg.attributes.color;

    for (let i = 0; i < p.count; i++) {
      const k = p.getY(i) > 0.9 ? 1 : 0.5;
      c.setXYZ(i, 0.8 * k, 0.68 * k, 0.5 * k);
    }
  }

  const candles = inst(
    cg,
    std({ roughness: 0.45, emissive: 0xff7a2a, emissiveIntensity: 0.1 }),
    NC,
  );
  const cf = [];
  const halo = [];
  candleSpots.forEach(([x, y, z, h], i) => {
    setM(candles, i, x, y, z, R(0, 6), R(0.8, 1.35), h, undefined);

    const mk = (w, t, H) => {
      const g = new THREE.PlaneGeometry(1, 1).translate(0, t, 0);
      g.setAttribute(
        'aC',
        new THREE.Float32BufferAttribute(
          [0, 1, 2, 3].flatMap(() => [x, y + h + 0.01, z]),
          3,
        ),
      );
      g.setAttribute(
        'aS',
        new THREE.Float32BufferAttribute(
          [0, 1, 2, 3].flatMap(() => [w, H, i * 1.37]),
          3,
        ),
      );
      return g;
    };

    cf.push(mk(0.11, 0.42, 0.2));
    const g = new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2).translate(x, y + 0.02, z);
    g.setAttribute(
      'aS',
      new THREE.Float32BufferAttribute(
        [0, 1, 2, 3].flatMap(() => [1, 0, i * 1.37]),
        3,
      ),
    );
    halo.push(g);
  });
  const add = {
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  };
  const cfM = new THREE.Mesh(
    mergeGeometries(cf),
    new THREE.ShaderMaterial({
      uniforms: S,
      ...add,
      vertexShader: `uniform float uT;uniform vec3 uHero;attribute vec3 aC,aS;varying vec2 v;varying float k;void main(){v=uv;vec3 d=cameraPosition-aC;vec3 r=normalize(vec3(d.z,0.,-d.x));k=.8+.2*sin(uT*13.+aS.z*9.)*sin(uT*7.3+aS.z*5.);
     vec2 e=aC.xz-uHero.xz;float wnd=exp(-dot(e,e)*.25)*.09;vec3 p=aC+r*(position.x*aS.x+(sin(uT*5.+aS.z*7.)*.012+wnd*sin(uT*17.+aS.z))*max(0.,position.y))+vec3(0.,position.y*aS.y*(.85+.25*k),0.)+normalize(d)*.05;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:
        'varying vec2 v;varying float k;void main(){vec2 p=v;float w=.36*sqrt(max(0.,p.y))*(1.-p.y)*2.2;float a=smoothstep(1.,.25,abs(p.x-.5)/max(w,.01))*smoothstep(0.,.1,p.y);vec3 c=mix(vec3(2.6,.75,.1),vec3(3.6,2.5,1.1),smoothstep(.75,.2,p.y));gl_FragColor=vec4(c*a*k,1.);}',
    }),
  );
  cfM.frustumCulled = false;
  cfM.renderOrder = 6;
  scene.add(cfM);
  const hlM = new THREE.Mesh(
    mergeGeometries(halo),
    new THREE.ShaderMaterial({
      uniforms: S,
      ...add,
      vertexShader:
        'uniform float uT;attribute vec3 aS;varying vec2 v;varying float k;void main(){v=uv-.5;k=aS.x*(.85+.15*sin(uT*13.+aS.z*9.)*sin(uT*7.3+aS.z*5.));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 v;varying float k;void main(){float d=max(0.,1.-length(v)*2.);gl_FragColor=vec4(vec3(.17,.066,.016)*d*d*k,1.);}',
    }),
  );
  hlM.renderOrder = 2;
  scene.add(hlM);

  // ── vasijas y cráneos sueltos ──
  const prof = [
    [0.02, 0],
    [0.15, 0],
    [0.19, 0.05],
    [0.25, 0.2],
    [0.26, 0.32],
    [0.2, 0.46],
    [0.12, 0.54],
    [0.11, 0.6],
    [0.155, 0.65],
    [0.14, 0.66],
    [0.09, 0.6],
    [0.07, 0.5],
  ].map((p) => new THREE.Vector2(p[0], p[1]));
  const ug = new THREE.LatheGeometry(prof, 12).toNonIndexed();

  {
    const p = ug.attributes.position;
    const c = new Float32Array(p.count * 3);

    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const b = y > 0.27 && y < 0.4 ? 0.55 : 1;
      const t = y > 0.62 ? 1.2 : 1;
      c.set([0.3 * b * t, 0.185 * b * t, 0.115 * b * t], i * 3);
    }

    ug.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }

  const urns = inst(
    ug,
    std({ normalMap: tex.stone.normalMap, roughness: 0.72, side: 2 }),
    urnSpots.length,
  );
  urnSpots.forEach(([x, z, s], i) =>
    setM(
      urns,
      i,
      x,
      0,
      z,
      R(0, 6),
      s * R(0.9, 1.1),
      s * R(0.9, 1.25),
      undefined,
      R(-0.04, 0.04),
      R(-0.04, 0.04),
    ),
  );
  const skulls = inst(boneGeo, std({ roughness: 0.75 }), skullSpots.length);
  skullSpots.forEach(([x, z], i) =>
    setM(skulls, i, x, 0.1, z, R(-1, 2.6), 1.12, undefined, undefined, R(-0.4, 0.3), R(-0.4, 0.4)),
  );
  const props = [];
  candleSpots.forEach(([x, y, z, h], i) => props.push({ k: 0, i, x, y, z, h, on: true }));
  urnSpots.forEach(([x, z, s], i) => props.push({ k: 1, i, x, y: 0, z, h: s * 0.6, on: true }));
  skullSpots.forEach(([x, z], i) => props.push({ k: 2, i, x, y: 0, z, h: 0.2, on: true }));
  const orig = [candles, urns, skulls].map((m) => m.instanceMatrix.array.slice());

  // ── trozos ──
  const NS = 220;
  const sg = paint(
    hull([
      [-0.5, -0.12, -0.4],
      [0.45, -0.1, -0.5],
      [0.5, -0.05, 0.35],
      [-0.35, -0.12, 0.5],
      [-0.3, 0.14, -0.25],
      [0.3, 0.16, 0.2],
    ]),
    [1, 1, 1],
  );
  const shards = inst(sg, std({ roughness: 0.8 }), NS, false);
  const sp = new Float32Array(NS * 13);
  const sLive = new Uint8Array(NS);
  let sHead = 0;
  let sN = 0;
  shards.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NS * 3).fill(0.3), 3);

  for (let i = 0; i < NS; i++) {
    shards.setMatrixAt(i, ZERO);
  }

  const COL = [
    [0.8, 0.68, 0.5],
    [0.3, 0.185, 0.115],
    [0.62, 0.53, 0.4],
  ];
  const cc = new THREE.Color();

  function shard(p, dir, pow) {
    const i = sHead;
    const j = i * 13;
    sHead = (sHead + 1) % NS;

    if (!sLive[i]) {
      sLive[i] = 1;
      sN++;
    }

    const a = Math.random() * 6.28;
    const v = 0.6 + Math.random() * 1.8;
    const s = p.k === 1 ? 0.05 + Math.random() * 0.09 : 0.025 + Math.random() * 0.05;
    sp[j] = p.x + Math.cos(a) * 0.1;
    sp[j + 1] = p.y + Math.random() * p.h + 0.05;
    sp[j + 2] = p.z + Math.sin(a) * 0.1;
    sp[j + 3] = Math.cos(a) * v + (dir ? dir.x * pow : 0);
    sp[j + 4] = 1.4 + Math.random() * 2.6;
    sp[j + 5] = Math.sin(a) * v + (dir ? dir.z * pow : 0);
    sp[j + 6] = a;
    sp[j + 7] = Math.random() * 6;
    sp[j + 8] = (Math.random() - 0.5) * 22;
    sp[j + 9] = (Math.random() - 0.5) * 22;
    sp[j + 10] = s;
    sp[j + 11] = p.k === 0 ? s * 2.4 : s * 0.6;
    sp[j + 12] = p.k === 0 ? s : s * (1 + Math.random());
    const c = COL[p.k];
    const b = 0.7 + Math.random() * 0.5;
    shards.setColorAt(i, cc.setRGB(c[0] * b, c[1] * b, c[2] * b));
    shards.instanceColor.needsUpdate = true;
  }

  const api = { onBreak: null };

  function kill(p, dir, pow) {
    p.on = false;
    const im = [candles, urns, skulls][p.k];
    im.setMatrixAt(p.i, ZERO);
    im.instanceMatrix.needsUpdate = true;

    if (p.k === 0) {
      const a = cfM.geometry.attributes.aS;
      const h = hlM.geometry.attributes.aS;

      for (let q = 0; q < 4; q++) {
        a.setX(p.i * 4 + q, 0);
        h.setX(p.i * 4 + q, 0);
      }

      a.needsUpdate = h.needsUpdate = true;
    }

    for (let n = p.k === 1 ? 12 : p.k === 2 ? 7 : 4; n--;) {
      shard(p, dir, pow);
    }

    api.onBreak?.(['vela', 'vasija', 'craneo'][p.k], p);
  }

  /** rompe lo que haya en el radio; devuelve cuántos */
  api.hitProps = (pos, r = 1.5, dir = null, pow = 3) => {
    let n = 0;

    for (let i = 0; i < props.length; i++) {
      const p = props[i];

      if (!p.on) {
        continue;
      }

      const dx = p.x - pos.x;
      const dz = p.z - pos.z;
      const rr = r + (p.k === 1 ? 0.25 : 0.08);

      if (dx * dx + dz * dz < rr * rr && p.y < (pos.y || 0) + 2.2) {
        kill(p, dir, pow);
        n++;
      }
    }

    return n;
  };

  api.resetProps = () => {
    [candles, urns, skulls].forEach((m, i) => {
      m.instanceMatrix.array.set(orig[i]);
      m.instanceMatrix.needsUpdate = true;
    });
    props.forEach((p) => {
      p.on = true;
    });
    const a = cfM.geometry.attributes.aS;
    const h = hlM.geometry.attributes.aS;

    for (let i = 0; i < NC * 4; i++) {
      a.setX(i, 0.11);
      h.setX(i, 1);
    }

    a.needsUpdate = h.needsUpdate = true;
  };

  function updShards(dt) {
    if (!sN) {
      return;
    }

    dt = Math.min(dt, 0.04);

    for (let i = 0; i < NS; i++) {
      if (!sLive[i]) {
        continue;
      }

      const j = i * 13;
      sp[j + 4] -= 13 * dt;

      for (let k = 0; k < 3; k++) {
        sp[j + k] += sp[j + 3 + k] * dt;
      }

      sp[j + 6] += sp[j + 8] * dt;
      sp[j + 7] += sp[j + 9] * dt;

      if (sp[j + 1] < 0.02 && sp[j + 4] < 0) {
        sp[j + 1] = 0.02;
        const b = -sp[j + 4] * 0.32;
        sp[j + 4] = b;
        sp[j + 3] *= 0.55;
        sp[j + 5] *= 0.55;
        sp[j + 8] *= 0.4;
        sp[j + 9] *= 0.4;

        if (b < 0.5) {
          sp[j + 7] = 0;
          sLive[i] = 0;
          sN--;
        }
      }

      shards.setMatrixAt(
        i,
        mtx.compose(
          vp.set(sp[j], sp[j + 1], sp[j + 2]),
          qt.setFromEuler(eu.set(sp[j + 7], sp[j + 6], 0)),
          vs.set(sp[j + 10], sp[j + 11], sp[j + 12]),
        ),
      );
    }

    shards.instanceMatrix.needsUpdate = true;
  }

  // ── hierba seca y brotes: se mecen y se apartan ──
  {
    const pos = [];
    const col = [];

    for (let b = 0; b < 6; b++) {
      const a = b * 1.05;
      const w = 0.022;
      const h = R(0.22, 0.5);
      const l = R(0.08, 0.24);
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const ox = cx * 0.05;
      const oz = cz * 0.05;
      const p = (s, y, o) => [ox + cx * o - cz * s, y, oz + cz * o + cx * s];
      const q = [
        p(-w, 0, 0),
        p(w, 0, 0),
        p(w * 0.7, h * 0.6, l * 0.35),
        p(-w * 0.7, h * 0.6, l * 0.35),
        p(0, h, l),
      ];

      for (const t of [
        [0, 1, 2],
        [0, 2, 3],
        [3, 2, 4],
      ]) {
        for (const k of t) {
          pos.push(...q[k]);
          const y = q[k][1] / 0.5;
          col.push(0.05 + 0.16 * y, 0.06 + 0.13 * y, 0.025 + 0.05 * y);
        }
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(
        pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    const m = std({ side: 2, roughness: 0.95 });
    m.customProgramCacheKey = () => 'sala_hierba';

    m.onBeforeCompile = (s) => {
      s.uniforms.uT = S.uT;
      s.uniforms.uHero = S.uHero;
      s.vertexShader =
        'uniform float uT;uniform vec3 uHero;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
      { vec3 o=instanceMatrix[3].xyz;float k=transformed.y*2.;transformed.xz+=vec2(sin(uT*1.6+o.x*2.+o.z),cos(uT*1.3+o.z*2.))*.05*k*k;vec2 d=o.xz-uHero.xz;float l=length(d);float p=smoothstep(1.1,.2,l)*k;
        transformed+=(vec4(d.x/(l+.01),0.,d.y/(l+.01),0.)*instanceMatrix).xyz*p*.28;transformed.y*=1.-.45*smoothstep(1.1,.2,l); }`,
        );
    };

    const im = inst(g, m, tufts.length, false);
    tufts.forEach(([x, z, s], i) => {
      setM(im, i, x, 0, z, R(0, 6.3), s, s * R(0.7, 1.3), undefined);
      im.setColorAt(i, cc.setRGB(R(0.7, 1.3), R(0.8, 1.2), R(0.6, 1)));
    });
  }

  // ── cuervos ──
  const NK = perches.length ? Math.min(8, perches.length) : 0;
  let crows = null;
  const kr = [];

  {
    const bk = [0.016, 0.017, 0.024];
    const parts = [
      new THREE.SphereGeometry(0.1, 8, 6).scale(0.85, 0.85, 1.7),
      new THREE.SphereGeometry(0.065, 7, 5).translate(0, 0.1, 0.17),
      new THREE.BoxGeometry(0.12, 0.015, 0.22).translate(0, 0.0, -0.25),
    ].map((g) => paint(g, bk));
    parts.push(
      paint(
        new THREE.ConeGeometry(0.024, 0.12, 5).rotateX(Math.PI / 2).translate(0, 0.095, 0.27),
        [0.05, 0.045, 0.04],
      ),
    );

    for (const s of [-1, 1]) {
      parts.push(
        paint(
          new THREE.CylinderGeometry(0.008, 0.008, 0.12, 3).translate(s * 0.035, -0.12, 0.02),
          [0.05, 0.04, 0.03],
        ),
      );
    }

    parts.forEach((g) =>
      g.setAttribute(
        'aW',
        new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1),
      ),
    );

    for (const s of [-1, 1]) {
      const q = [
        [0.06, 0.1],
        [0.3, 0.13],
        [0.62, 0.02],
        [0.5, -0.2],
        [0.28, -0.17],
        [0.06, -0.12],
      ].map(([x, z]) => [x * s, 0.04, z]);
      const pos = [];
      const w = [];

      for (let i = 1; i < 5; i++) {
        for (const k of [0, i, i + 1]) {
          pos.push(...q[k]);
          w.push((Math.abs(q[k][0]) - 0.06) * s);
        }
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const p2 = paint(g, bk);
      p2.setAttribute('aW', new THREE.Float32BufferAttribute(w, 1));
      parts.push(p2);
    }

    const g = mergeGeometries(parts);
    const fl = new THREE.InstancedBufferAttribute(
      new Float32Array(Math.max(1, NK) * 2),
      2,
    ).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aF', fl);
    const m = std({ side: 2, roughness: 0.42 });
    m.customProgramCacheKey = () => 'sala_cuervo';

    m.onBeforeCompile = (s) => {
      s.vertexShader =
        'attribute float aW;attribute vec2 aF;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
      { float a=abs(aW);if(a>0.){float an=sin(aF.x-a*1.3)*.95*aF.y;transformed.x=sign(aW)*(.06+a*mix(.12,cos(an),aF.y));transformed.y+=a*sin(an)-(1.-aF.y)*a*.12;transformed.z-=(1.-aF.y)*a*.42;} }`,
        );
    };

    crows = inst(g, m, Math.max(1, NK));
    crows.fl = fl;

    for (let i = 0; i < NK; i++) {
      kr.push({
        st: 0,
        at: i,
        x: perches[i][0],
        y: perches[i][1],
        z: perches[i][2],
        ry: R(0, 6),
        t: R(0, 5),
        vx: 0,
        vy: 0,
        vz: 0,
        f: 0,
        open: 0,
        sc: R(1.25, 1.6),
      });
    }
  }

  api.scare = (x, z, r) => {
    for (const k of kr) {
      if (k.st === 0 && (k.x - x) ** 2 + (k.z - z) ** 2 < r * r) {
        flee(k, x, z);
      }
    }
  };

  function flee(k, x, z) {
    const a = Math.atan2(k.x - x, k.z - z) + (Math.random() - 0.5);
    k.st = 1;
    k.t = 0;
    k.vx = Math.sin(a) * 4;
    k.vz = Math.cos(a) * 4;
    k.vy = 3.4;
    perches[k.at].u = 0;
    api.onCrow?.(k);
  }

  perches.forEach((p, i) => {
    p.u = i < NK ? 1 : 0;
  });

  function updCrows(t, dt, h) {
    for (let i = 0; i < NK; i++) {
      const k = kr[i];
      k.t += dt;
      let pitch = 0;

      if (k.st === 0) {
        if ((k.x - h.x) ** 2 + (k.z - h.z) ** 2 < (k.y > 2 ? 9 : 17)) {
          flee(k, h.x, h.z);
        }

        const c = (k.t + i * 1.7) % 6;

        if (c < 1.2) {
          pitch = Math.max(0, Math.sin(c * 10)) * 0.7;
        } else if (c > 4 && c < 4.2) {
          k.ry += dt * 6 * (i % 2 ? 1 : -1);
        }

        k.open += (0 - k.open) * Math.min(1, dt * 7);
      } else if (k.st === 1) {
        k.open += (1 - k.open) * Math.min(1, dt * 12);
        k.f += dt * 19;
        const a = Math.atan2(k.vx, k.vz) + dt * 0.7 * (i % 2 ? 1 : -1);
        const sp = Math.min(9, 4 + k.t * 3.5);
        k.vx = Math.sin(a) * sp;
        k.vz = Math.cos(a) * sp;
        k.vy = 3 - k.t * 0.3;
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.z += k.vz * dt;
        k.ry = a;
        pitch = -0.35;

        if (k.t > 4.5) {
          k.st = 2;
          k.t = -8 - Math.random() * 16;
          k.y = -99;
        }
      } else if (k.st === 2 && k.t > 0) {
        // busca percha libre lejos del héroe y vuelve
        let b = -1;

        for (let q = 0, o = (Math.random() * perches.length) | 0; q < perches.length; q++) {
          const c = (o + q) % perches.length;
          const p = perches[c];

          if (!p.u && (p[0] - h.x) ** 2 + (p[2] - h.z) ** 2 > 60) {
            b = c;
            break;
          }
        }

        if (b < 0) {
          k.t = -4;
        } else {
          perches[b].u = 1;
          k.at = b;
          k.st = 3;
          k.t = 0;
          const a = Math.random() * 6.28;
          k.sx = k.x = perches[b][0] + Math.sin(a) * 13;
          k.sz = k.z = perches[b][2] + Math.cos(a) * 13;
          k.y = perches[b][1] + 9;
          k.ry = a + Math.PI;
        }
      } else if (k.st === 3) {
        const p = perches[k.at];
        const u = Math.min(1, k.t / 2.4);
        const e = 1 - (1 - u) * (1 - u);
        k.x = k.sx + (p[0] - k.sx) * e;
        k.z = k.sz + (p[2] - k.sz) * e;
        k.y = p[1] + 9 * (1 - e) * (1 - u * 0.3);
        k.open = 1;
        k.f += dt * (u < 0.7 ? 7 : 20);
        pitch = u > 0.75 ? -0.5 : 0.15;

        if (u >= 1) {
          k.st = 0;
          k.t = 0;
        }
      }

      if (k.y > -50) {
        setM(crows, i, k.x, k.y + 0.17 * k.sc, k.z, k.ry, k.sc, undefined, undefined, pitch);
      } else {
        crows.setMatrixAt(i, ZERO);
      }

      crows.fl.array[i * 2] = k.f;
      crows.fl.array[i * 2 + 1] = k.open;
    }

    if (NK) {
      crows.instanceMatrix.needsUpdate = true;
      crows.fl.needsUpdate = true;
    }
  }

  // ── ratas ──
  const NT = Math.min(7, dens.length);
  const rats = [];
  let rat;

  {
    const c = [0.075, 0.062, 0.052];
    const g = mergeGeometries([
      paint(new THREE.SphereGeometry(0.07, 7, 5).scale(0.9, 0.8, 1.7).translate(0, 0.06, 0), c),
      paint(
        new THREE.ConeGeometry(0.042, 0.12, 6).rotateX(Math.PI / 2).translate(0, 0.06, 0.15),
        c,
      ),
      paint(
        new THREE.ConeGeometry(0.012, 0.3, 4).rotateX(-Math.PI / 2).translate(0, 0.035, -0.25),
        [0.16, 0.09, 0.075],
      ),
      ...[-1, 1].map((s) =>
        paint(
          new THREE.SphereGeometry(0.02, 5, 4).translate(s * 0.03, 0.105, 0.1),
          [0.14, 0.085, 0.07],
        ),
      ),
    ]);
    rat = inst(g, std({ roughness: 0.9 }), NT);

    for (let i = 0; i < NT; i++) {
      rats.push({
        at: i,
        to: -1,
        x: dens[i][0],
        z: dens[i][1],
        ry: R(0, 6),
        t: R(0, 4),
        sc: R(1.1, 1.6),
        v: 0,
      });
    }
  }

  function updRats(t, dt, h) {
    for (let i = 0; i < NT; i++) {
      const r = rats[i];
      r.t -= dt;
      let y = 0;
      const near = (r.x - h.x) ** 2 + (r.z - h.z) ** 2 < 12;

      if (r.to < 0) {
        if (near || r.t < 0) {
          const n = dens.length;
          let b = -1;
          let bd = 1e9;

          for (let c = 0; c < n; c++) {
            if (c === r.at) {
              continue;
            }

            const dx = dens[c][0] - r.x;
            const dz = dens[c][1] - r.z;
            const d = dx * dx + dz * dz;
            const dh = (dens[c][0] - h.x) ** 2 + (dens[c][1] - h.z) ** 2;
            const sc = d + (dh < 20 ? 900 : 0) + Math.random() * 40;

            if (sc < bd) {
              bd = sc;
              b = c;
            }
          }

          r.to = b;
          r.v = near ? 6.5 : 2.6;
        }

        y = 0;

        if ((t * 0.7 + i) % 3 < 0.8) {
          r.ry += Math.sin(t * 9 + i) * dt * 1.5;
        }
      } else {
        if (near) {
          r.v = 6.5;
        }

        const p = dens[r.to];
        let dx = p[0] - r.x;
        let dz = p[1] - r.z;
        const d = Math.hypot(dx, dz);

        if (d < 0.15) {
          r.at = r.to;
          r.to = -1;
          r.t = 3 + Math.random() * 9;
        } else {
          dx /= d;
          dz /= d;

          for (const c of colliders) {
            const ex = r.x - c.x;
            const ez = r.z - c.z;
            const e = Math.hypot(ex, ez);

            if (e < c.r + 0.35) {
              const s = ex * dz - ez * dx > 0 ? 1 : -1;
              dx += (ex / e) * 0.9 + (ez / e) * s * -0.9;
              dz += (ez / e) * 0.9 + (ex / e) * s * 0.9;
            }
          }

          const l = Math.hypot(dx, dz) || 1;
          const s = Math.min(r.v * dt, d);
          r.x += (dx / l) * s;
          r.z += (dz / l) * s;
          let da = Math.atan2(dx, dz) + Math.sin(t * 14 + i) * 0.18 - r.ry;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          r.ry += da * Math.min(1, dt * 14);
          y = Math.abs(Math.sin(t * 24 + i)) * 0.025;
        }
      }

      setM(rat, i, r.x, y, r.z, r.ry, r.sc);
    }

    if (NT) {
      rat.instanceMatrix.needsUpdate = true;
    }
  }

  // ── goteras (gota que cae + anillo en el agua, sincronizados en el shader) ──
  {
    drips.slice(0, ND).forEach(([x, z], i) => S.uDr.value[i].set(x, z, R(1.8, 3.6), rnd()));
    const g = new THREE.PlaneGeometry(1, 1);
    const n = Math.min(ND, drips.length);
    const im = new THREE.InstancedBufferGeometry();
    im.index = g.index;
    im.attributes.position = g.attributes.position;
    im.attributes.uv = g.attributes.uv;
    im.instanceCount = n;
    im.setAttribute(
      'aD',
      new THREE.InstancedBufferAttribute(
        new Float32Array(S.uDr.value.slice(0, n).flatMap((d) => d.toArray())),
        4,
      ),
    );
    const m = new THREE.Mesh(
      im,
      new THREE.ShaderMaterial({
        uniforms: S,
        ...add,
        vertexShader: `uniform float uT;attribute vec4 aD;varying vec2 v;void main(){v=uv;float t=fract(uT/aD.z+aD.w)*aD.z,k=aD.z-t;vec3 p=vec3(aD.x,4.9*k*k,aD.y);vec3 d=cameraPosition-p;vec3 r=normalize(vec3(d.z,0.,-d.x));float s=step(p.y,7.);
      gl_Position=projectionMatrix*viewMatrix*vec4(p+r*position.x*.028*s+vec3(0.,(position.y+.5)*.32*s,0.),1.);}`,
        fragmentShader:
          'varying vec2 v;void main(){float a=(1.-abs(v.x-.5)*2.)*smoothstep(1.,0.,v.y);gl_FragColor=vec4(vec3(.42,.55,.72)*a*.7,1.);}',
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 6;
    scene.add(m);
  }

  // ── humo de los fuegos ──
  {
    const gs = [];
    sites.forEach((s, i) => {
      for (let k = 0; k < 6; k++) {
        const g = new THREE.PlaneGeometry(1, 1);
        g.setAttribute(
          'aC',
          new THREE.Float32BufferAttribute(
            [0, 1, 2, 3].flatMap(() => [s.x, i === sites.length - 1 ? 0.6 : 2, s.z]),
            3,
          ),
        );
        g.setAttribute(
          'aS',
          new THREE.Float32BufferAttribute(
            [0, 1, 2, 3].flatMap(() => [
              k / 6 + i * 0.137,
              i === sites.length - 1 ? 2.2 : 0.5,
              i * 3.1 + k,
            ]),
            3,
          ),
        );
        gs.push(g);
      }
    });
    const m = new THREE.Mesh(
      mergeGeometries(gs),
      new THREE.ShaderMaterial({
        uniforms: S,
        transparent: true,
        depthWrite: false,
        vertexShader: `uniform float uT;attribute vec3 aC,aS;varying vec2 v;varying vec3 k;void main(){float t=fract(uT*.16+aS.x);v=uv;k=vec3(t,aS.z,0.);vec3 c=aC+vec3(sin(aS.z*4.)*aS.y+t*t*.9,t*3.6,cos(aS.z*7.)*aS.y*.5+sin(uT*.4+aS.z)*.25*t);
       vec3 d=normalize(cameraPosition-c);vec3 r=normalize(vec3(d.z,0.,-d.x)),u=cross(d,r);float s=.55+2.*t;gl_Position=projectionMatrix*viewMatrix*vec4(c+(r*position.x+u*position.y)*s+d*.3,1.);}`,
        fragmentShader: `uniform sampler2D tN;varying vec2 v;varying vec3 k;void main(){float d=length(v-.5)*2.;float n=texture2D(tN,v*.35+vec2(k.y*.37,-k.x*.5)).b;float a=smoothstep(1.,.2,d+(n-.5)*1.5)*smoothstep(0.,.15,k.x)*smoothstep(1.,.4,k.x)*.16;gl_FragColor=vec4(mix(vec3(.17,.075,.03),vec3(.045,.045,.05),smoothstep(0.,.35,k.x)),a);}`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 5;
    scene.add(m);
  }

  let trT = 0;
  let trI = 0;
  let lx = 0;
  let lz = 0;
  let spd = 0;
  api.light = light;

  api.update = (t, dt, h) => {
    const k = Math.exp(-dt * 1.9);

    for (let i = 0; i < NR; i++) {
      if (rs[i].k > 0) {
        rs[i].k = rs[i].k < 0.01 ? 0 : rs[i].k * k;
        S.uRx.value[i].w = rs[i].k;
      }
    }

    if (dt > 0) {
      const v = Math.hypot(h.x - lx, h.z - lz) / dt;
      spd += (v - spd) * Math.min(1, dt * 14);
      lx = h.x;
      lz = h.z;

      if (spd > 9 && spd < 60) {
        api.hitProps(h, 0.45, null, 0);
      }
    }

    const tr = S.uTr.value;

    for (let i = 0; i < 8; i++) {
      tr[i].w *= Math.exp(-dt * 0.85);
    }

    trT -= dt;

    if (trT <= 0 && spd > 0.6) {
      trT = 0.22;
      tr[trI].set(h.x, h.z, 1.5, 1);
      trI = (trI + 1) % 8;
    }

    updShards(dt);
    updCrows(t, dt, h);
    updRats(t, dt, h);
  };

  api.counts = {
    velas: NC,
    vasijas: urnSpots.length,
    craneos: skullSpots.length,
    cuervos: NK,
    ratas: NT,
  };
  return api;
}
