// Une la vida de cada sala: animales, restos con física, hojas que caen, arena que se cuela por el techo y piezas colgadas.
import * as THREE from 'three';
import { LU } from '../baked-light.js';
import { hung, pushHung, swingHung } from './dressing.js';
import { createBreakables } from './breakables.js';
import { createDebris } from './debris.js';
import { createWildlife } from './wildlife.js';

const FALL = {
  // cuántas, color a, color b, caída, vaivén, tamaño
  norte: { n: 46, a: [0.34, 0.31, 0.28], b: [0.5, 0.46, 0.4], v: 0.3, s: 0.5, z: 0.022 },
  arena: { n: 0 },
  annwn: { n: 64, a: [0.16, 0.2, 0.05], b: [0.36, 0.25, 0.06], v: 0.5, s: 1, z: 0.05 },
};

/** hojas y pavesas: caen, giran y vuelven a empezar arriba; todo ocurre en la tarjeta gráfica */
function createFall(scene, uT) {
  const N = 64;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, 0, -1, 0.55, 0.12, 0, 0, 0, 1, 0, 0, -1, 0, 0, 1, -0.55, 0.12, 0],
      3,
    ),
  );
  const a = new Float32Array(N * 4);

  for (let i = 0; i < N * 4; i++) {
    a[i] = Math.random();
  }

  g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4));
  const u = {
    uT,
    tLA: LU.tLA,
    uLE: LU.uLE,
    uA: { value: new THREE.Vector3() },
    uB: { value: new THREE.Vector3() },
    uH: { value: new THREE.Vector3() },
    uV: { value: new THREE.Vector3() },
  };
  const m = new THREE.ShaderMaterial({
    name: 'caida',
    uniforms: u,
    side: 2,
    vertexShader: `attribute vec4 aR;uniform float uT,uLE;uniform sampler2D tLA;uniform vec3 uA,uB,uH,uV;varying vec3 c;
    void main(){float T=uH.y/(uV.x*(.7+.6*aR.w)),t=mod(uT+aR.z*T*3.,T)/T;vec3 o=vec3((aR.x*2.-1.)*uH.x,uH.y*(1.-t),(aR.y*2.-1.)*uH.z);
     float s=uT*(1.1+aR.w)+aR.z*40.;o.x+=sin(s)*.45*uV.y;o.z+=cos(s*.8)*.4*uV.y;float land=smoothstep(.035,.0,o.y);
     vec3 p=position*uV.z*(.7+.7*aR.w);float a=s*.9,b=sin(s)*1.1*(1.-land);
     p.xy=mat2(cos(b),sin(b),-sin(b),cos(b))*p.xy;p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
     vec3 w=o+p;vec3 l=texture2D(tLA,w.xz/uLE+.5).rgb;c=mix(uA,uB,aR.w)*(.22+l*.85);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}',
  });
  const o = new THREE.Mesh(g, m);
  o.name = 'hojas';
  o.frustumCulled = false;
  o.visible = false;
  scene.add(o);
  return {
    enter(land, d) {
      const f = FALL[land];
      o.visible = !!f?.n;

      if (o.visible) {
        g.instanceCount = f.n;
        u.uA.value.set(...f.a);
        u.uB.value.set(...f.b);
        u.uH.value.set(d.hx, 5.5, d.hz);
        u.uV.value.set(f.v, f.s, f.z);
      }
    },
  };
}

/** hilos de arena que caen por las grietas del techo, con su nubecilla al pie */
function createTrickles(scene, S) {
  const N = 5;
  const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const u = { uT: S.uT, tN: S.tN };
  const m = new THREE.ShaderMaterial({
    name: 'hilos',
    uniforms: u,
    transparent: true,
    depthWrite: false,
    side: 2,
    vertexShader: `varying vec2 v;varying float k;void main(){v=uv;vec4 o=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);k=o.x*.37+o.z*.61;
     vec3 r=normalize(vec3(cameraPosition.z-o.z,0.,o.x-cameraPosition.x));vec3 w=o.xyz-r*position.x*(.10+.16*pow(1.-uv.y,9.))+vec3(0.,position.y*5.4,0.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `uniform float uT;uniform sampler2D tN;varying vec2 v;varying float k;void main(){float x=abs(v.x-.5)*2.;float on=smoothstep(.25,.6,sin(uT*.23+k*9.)*.5+.5);
     float n=texture2D(tN,vec2(v.x*.21+k,v.y*.55+uT*.62)).r*texture2D(tN,vec2(v.x*.5-k,v.y*1.4+uT*1.1)).g*3.4;float pie=smoothstep(.16,0.,v.y);
     float a=smoothstep(1.,.15,x)*mix(smoothstep(.12,.85,n),n*.5,pie)*on;gl_FragColor=vec4(vec3(.72,.50,.27)*(.55+.5*n),a*.34);}`,
  });
  const im = new THREE.InstancedMesh(g, m, N);
  im.name = 'hilos';
  im.frustumCulled = false;
  im.renderOrder = 5;
  im.visible = false;
  scene.add(im);
  const M = new THREE.Matrix4();
  return {
    enter(land, d) {
      im.visible = land === 'arena';

      if (im.visible) {
        for (let i = 0; i < N; i++) {
          const n = i % 2;
          im.setMatrixAt(
            i,
            M.makeTranslation(
              n ? (i / N - 0.45) * 1.8 * d.hx : -d.hx + 0.6 + Math.random(),
              0,
              n ? -d.hz + 0.6 + Math.random() : (i / N - 0.4) * 1.7 * d.hz,
            ),
          );
        }

        im.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

export function createAmbience(scene, S, tex) {
  const wildlife = createWildlife(scene);
  const debris = createDebris(scene);
  const breakables = createBreakables(scene, tex);
  let gust = 0;

  /** ráfaga: hojas, telas y cadenas se apartan del golpe */
  function blow(x, z, f) {
    const b = S.uBl.value;
    b[gust++ % b.length].set(x, z, S.uT.value, Math.min(1.4, f * 0.16));
    pushHung(x, z, f);
  }

  const fall = createFall(scene, S.uT);
  const trickles = createTrickles(scene, S);
  const old = new Map();
  const bodies = [];
  /** quién puede patear restos: lo pone el juego al arrancar */
  let who = () => [];
  /** el jugador puede apagar la vida de las salas en Opciones */
  let alive = true;
  let last = null;

  return {
    set who(f) {
      who = f;
    },
    set sfx(f) {
      debris.sfx = f;
      breakables.sfx = f;
    },
    breakables,
    enter(d, lamps, colliders, fragile) {
      last = d && [d, lamps, colliders, fragile];
      breakables.enter(d, fragile, colliders);

      if (!alive) {
        d = null;
      }

      const land =
        d && !d.open && !d.vacio ? { 1: 'norte', 2: 'arena', 3: 'annwn' }[d.act ?? 1] : null;
      wildlife.enter(d, lamps);
      debris.enter(d, colliders);
      fall.enter(land, d);
      trickles.enter(land, d);
      old.clear();

      if (!last) {
        hung.length = 0;
      }
    },
    setAlive(v) {
      if (v !== alive) {
        alive = v;

        if (last) {
          wildlife.enter(v ? last[0] : null, last[1]);
          debris.enter(v ? last[0] : null, last[2]);
        }
      }
    },
    blast(x, z, r, f) {
      debris.blast(x, z, r, f);

      if (f >= 3) {
        breakables.strike(x, z, r * 0.8, f);
        blow(x, z, f);
      }

      wildlife.scare(x, z, r * 3);
    },
    /** todo a la vista un momento, para que la gráfica lo compile en la carga */
    show(v) {
      scene.traverse((o) => {
        if (/^(fauna_|restos_|hojas|hilos)/.test(o.name)) {
          o.visible = v;
        }
      });
    },
    get restless() {
      return debris.awake;
    },
    update(t, dt, hero) {
      bodies.length = 0;

      if (dt > 0) {
        for (const e of who()) {
          const o = old.get(e) || { x: e.pos.x, z: e.pos.z };
          const vx = (e.pos.x - o.x) / dt;
          const vz = (e.pos.z - o.z) / dt;
          const v = Math.hypot(vx, vz);

          if (v < 40) {
            bodies.push({ x: e.pos.x, z: e.pos.z, r: e.radius || 0.42, vx, vz, v });
          }

          o.x = e.pos.x;
          o.z = e.pos.z;
          old.set(e, o);
        }

        debris.update(dt, bodies);
        breakables.update(dt, bodies);
      }

      wildlife.update(t, dt, hero);
      swingHung(t, dt, bodies);
    },
  };
}
