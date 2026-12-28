// Escenas breves: la primera noche, la caída de cada jefe, el fragmento que te traga y la llegada a la arena. Todas se saltan con Espacio.
import * as THREE from 'three';
import { borrowLamp } from '../world/lamps.js';

const PI = Math.PI;
const UP = new THREE.Vector3(0, 1, 0);
const clamp = THREE.MathUtils.clamp;
const soft = (k) => {
  k = clamp(k, 0, 1);
  return k * k * (3 - 2 * k);
};
const span = (t, a, b) => soft((t - a) / (b - a));

const NOISE = `float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n1(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

/** el fragmento: piedra partida con luz dentro, esquirlas en órbita y una boca que se abre detrás */
function createShard() {
  const g = new THREE.Group();
  g.visible = false;
  g.name = 'fragmento';
  const u = {
    uT: { value: 0 },
    uK: { value: 0 },
    uA: { value: new THREE.Color(0.6, 0.3, 1.5) },
    uB: { value: new THREE.Color(2.1, 1.15, 0.38) },
  };
  const geo = new THREE.IcosahedronGeometry(0.52, 2);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();

  // planos de rotura: el mismo corte para los vértices repetidos
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let r = 1;

    for (let k = 0; k < 9; k++) {
      const a = k * 2.4;
      const y = 1 - (2 * (k + 0.5)) / 9;
      const s = Math.sqrt(1 - y * y);
      const d = (v.x * Math.cos(a) * s + v.y * y + v.z * Math.sin(a) * s) / 0.52;
      r = Math.min(r, (0.72 + 0.16 * Math.sin(k * 5.1)) / Math.max(d, 0.4));
    }

    p.setXYZ(i, v.x * r * 0.8, v.y * r * 1.5, v.z * r * 0.72);
  }

  geo.computeVertexNormals();
  const rock = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec3 p,n,w;void main(){p=position;vec4 l=vec4(position,1.);vec3 m=normal;
#ifdef USE_INSTANCING
l=instanceMatrix*l;m=mat3(instanceMatrix)*m;p=l.xyz;
#endif
n=normalMatrix*m;vec4 q=modelViewMatrix*l;w=q.xyz;gl_Position=projectionMatrix*q;}`,
    fragmentShader: `varying vec3 p,n,w;uniform float uT,uK;uniform vec3 uA,uB;${NOISE}void main(){
vec3 N=normalize(cross(dFdx(w),dFdy(w))),W=p+.09*(vec3(n1(p*9.),n1(p*9.+5.),n1(p*9.+9.))-.5);float g=n1(p*38.)*.6+n1(p*90.)*.4,a=n1(W*5.),b=n1(p*17.+3.),c=n1(p*5.+vec3(0.,-uT*.5,0.));float vein=pow(1.-abs(a*2.-1.),30.)+.35*pow(1.-abs(b*2.-1.),26.);
float fr=pow(1.-abs(dot(N,normalize(-w))),2.5);vec3 col=vec3(.05,.046,.06)*(.35+1.1*g)*(.35+1.3*max(0.,N.y)+.5*max(0.,N.x));
col+=mix(uA,uB,smoothstep(.35,.7,c))*vein*(1.3+uK*3.4)+uA*fr*(.12+uK*.7);gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`,
  });
  const core = new THREE.Mesh(geo, rock);
  g.add(core);
  const N = 46;
  const bits = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.1, 0), rock, N);
  bits.frustumCulled = false;
  g.add(bits);
  const seed = Array.from({ length: N }, (_, i) => ({
    a: i * 2.399,
    r: 0.9 + ((i * 7) % 11) * 0.13,
    y: (((i * 13) % 17) / 17 - 0.5) * 2.4,
    s: 0.4 + ((i * 5) % 9) * 0.14,
  }));
  const mouth = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      side: 2,
      vertexShader:
        'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform float uT,uK;uniform vec3 uA,uB;${NOISE}void main(){
float r=length(v),a=atan(v.y,v.x);if(r>1.)discard;float sw=a+3.2/(r+.18)-uT*2.2;float s=n1(vec3(cos(sw)*2.4,sin(sw)*2.4,r*6.-uT*1.6)),q=n1(vec3(cos(sw*2.)*3.,sin(sw*2.)*3.,r*14.));
float hole=smoothstep(.16,.24,r),ring=exp(-abs(r-.27)*20.);vec3 c=(uA*pow(s,1.6)*2.2+uB*pow(q,4.)*2.4)*pow(1.-r,.9)*hole+(uB*.8+uA)*ring*hole*1.3;
gl_FragColor=vec4(c*uK,max((1.-hole)*uK,smoothstep(1.,.5,r)*(.3+.6*s)*uK));
#include <colorspace_fragment>
}`,
    }),
  );
  mouth.renderOrder = 4;
  g.add(mouth);
  const light = borrowLamp(0xb080ff, 0, 16, 1.6, g);
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const S = new THREE.Vector3();
  return {
    g,
    /** `k`: cuánto se ha abierto (0 dormido, 1 hambriento); `open`: diámetro de la boca */
    update(dt, k, open, camera, pull = 0) {
      const t = (u.uT.value += dt);
      u.uK.value = k;
      core.rotation.set(Math.sin(t * 0.7) * 0.2, t * (0.6 + k * 3), Math.cos(t * 0.5) * 0.18);
      core.scale.setScalar(1 + 0.05 * Math.sin(t * 5) * k);
      mouth.quaternion.copy(camera.quaternion);
      mouth.scale.setScalar(Math.max(0.001, open));
      mouth.visible = open > 0.01;
      light.intensity = 14 + k * 90;

      for (let i = 0; i < N; i++) {
        const s = seed[i];
        const a = s.a + t * (0.5 + k * 2.6) * (1.4 / s.r);
        const r = s.r * (1 + k * 0.7) * (1 - pull);
        v.set(
          Math.cos(a) * r,
          s.y * (1 - pull * 0.8) + 0.12 * Math.sin(t * 1.3 + i),
          Math.sin(a) * r,
        );
        M.compose(v, Q.setFromEuler(E.set(a * 2, t + i, a)), S.setScalar(s.s));
        bits.setMatrixAt(i, M);
      }

      bits.instanceMatrix.needsUpdate = true;
    },
  };
}

export function createScenes(X) {
  const { P, CAM, ui, fx, sfx, shake, V, getHero, scene, camera, ctx } = X;
  let cur = null;
  let shard = null;
  const bars = (v) => {
    ui.cine.bars(v);
    ui.cine.skip(v);
  };
  const shot = (p, l, fov, cut, inn = 0.8) => {
    CAM.cine = { p, l, fov, cut, in: inn };
  };

  const finish = () => {
    const c = cur;

    if (!c) {
      return;
    }

    cur = null;
    bars(false);
    CAM.cine = null;
    P.cine = null;
    getHero().setDissolve(0);
    getHero().setAlpha?.(1);
    P.iframes = 1;
    c.end?.();
    c.done?.();
  };

  const start = (s) => {
    if (cur) {
      finish();
    }

    P.act = null;
    P.blocking = false;
    s.t = 0;
    s.seen = {};
    s.once = (k, t, fn) => {
      if (!s.seen[k] && s.t >= t) {
        s.seen[k] = true;
        fn();
      }
    };
    cur = s;
    bars(true);
    s.step(0);
  };

  const api = {
    get on() {
      return !!cur;
    },
    skip() {
      if (cur && cur.t > 0.6) {
        finish();
      }
    },
    /** corta sin pasar a lo siguiente */
    cancel() {
      if (cur) {
        cur.done = null;
        finish();
      }

      if (shard) {
        shard.g.visible = false;
      }
    },
    update(dt) {
      if (!cur) {
        return;
      }

      cur.t += dt;
      cur.step(dt);

      if (cur && cur.t >= cur.dur) {
        finish();
      }
    },
    /** la primera vez que pisas la mazmorra */
    opening(name, done) {
      const a = P.pos.clone();
      const h = getHero();
      start({
        dur: 7.6,
        done,
        step() {
          const { t } = this;
          const k = soft(t / 6.4);
          // baja desde la bóveda hasta los ojos
          const ang = PI * 0.25 - 0.9 + k * 1.15;
          const r = 15 - k * 11.4;
          shot(
            V(a.x + Math.sin(ang) * r, 9.5 - k * 7.9, a.z + Math.cos(ang) * r),
            V(a.x, 0.4 + k * 0.95, a.z),
            44 - k * 8,
            true,
          );
          P.cine = { p: a, ry: P.ry, run: 0 };
          this.once('a', 0.7, () => {
            ui.cine.title(
              'HALLGRIM',
              'Nadie recuerda quién cerró esta puerta. Nadie recuerda abrirla',
            );
            sfx('quake', a, { vol: 0.5, pitch: 0.7 });
          });
          this.once('b', 4.6, () => ui.cine.title(name, 'Baja quien ya no tiene a dónde volver'));
          this.once('c', 5, () => {
            h.play(h.anim.clips.intro ? 'intro' : 'heavy_charge', { fade: 0.2 });
            fx.ring(a.clone().setY(0.05), { color: 0xffd090, r0: 0.4, r1: 3, dur: 0.9 });
          });
        },
        end() {
          h.stop(0.25);
        },
      });
    },
    /** último golpe a un jefe: todo se frena y la cámara gira a su alrededor */
    fall(e, name, line, done) {
      const c = e.pos.clone().setY(0);
      const h = e.height || 2;
      const b = Math.atan2(P.pos.x - c.x, P.pos.z - c.z);
      const p = P.pos.clone();
      ctx.slowmo(1.1);
      start({
        dur: 4.4,
        done,
        step() {
          const { t } = this;
          const k = soft(t / 4.2);
          const a = b + 0.75 - k * 0.9;
          const r = (3.4 + h * 1.5) * (1 + k * 0.22);
          shot(
            V(c.x + Math.sin(a) * r, h * (0.35 + 0.65 * k), c.z + Math.cos(a) * r),
            V(c.x, h * (0.5 - 0.3 * k), c.z),
            38,
            true,
          );
          P.cine = { p, ry: b + PI, run: 0 };
          this.once('a', 0.9, () => ui.cine.title(name, line));
          this.once('b', 1.1, () => {
            fx.burst('dust', c.clone().setY(0.2), UP, 1.8);
            shake(0.25);
          });
        },
      });
    },
    /** el fragmento de la Anomalía se despierta y te traga */
    absorption(done) {
      shard ??= createShard();
      const { g } = shard;

      if (!g.parent) {
        scene.add(g);
      }

      const hero = getHero();
      const a = P.pos.clone().setY(0);
      // hacia el fondo, donde cayó el coloso
      const F = V(-Math.SQRT1_2, 0, -Math.SQRT1_2);
      const S = V(F.z, 0, -F.x);
      const far = a.clone().addScaledVector(F, 9).setY(0.7);
      const near = a.clone().addScaledVector(F, 2.6).setY(1.75);
      const c = g.position;
      const ry = Math.atan2(F.x, F.z);
      c.copy(far);
      g.visible = true;
      const me = a.clone();
      start({
        dur: 10.6,
        done,
        step(dt) {
          const { t } = this;
          const rise = span(t, 0.6, 2.4);
          const come = span(t, 2.2, 4.6);
          const wake = span(t, 4.4, 6.4);
          const eat = span(t, 6.8, 9.8);
          c.lerpVectors(far, near, come);
          c.y += rise * 0.9 * (1 - come) + 0.08 * Math.sin(t * 2.1);
          shard.update(dt, 0.12 + wake * 0.88, wake * 3 + eat * 4.2, camera, eat * 0.85);
          // te levanta del suelo y te arrastra
          const lift = span(t, 6, 7.6);
          me.lerpVectors(a, c, eat * eat * 0.92);
          me.y = lift * 0.75 + eat * eat * 0.5;
          P.cine = { p: me, ry: ry + eat * eat * 5, run: 0 };
          hero.setDissolve(span(t, 8, 9.9));

          if (t < 2.3) {
            // de cerca: algo se mueve entre los escombros
            const k = soft(t / 2.3);
            shot(
              c
                .clone()
                .addScaledVector(S, 2.6 - k * 0.7)
                .addScaledVector(F, -2.3)
                .setY(1.1 + k * 0.4),
              c.clone(),
              34,
              true,
            );
          } else if (t < 4.7) {
            // por encima del hombro: viene hacia ti
            const k = soft((t - 2.3) / 2.4);
            shot(
              a
                .clone()
                .addScaledVector(F, -3.1 + k * 0.4)
                .addScaledVector(S, 1.15)
                .setY(2.1),
              a.clone().addScaledVector(F, 4).setY(1.5),
              40,
              true,
            );
          } else if (t < 6.7) {
            // tu cara, iluminada
            const k = soft((t - 4.7) / 2);
            shot(
              a
                .clone()
                .addScaledVector(F, 2.3 - k * 0.3)
                .addScaledVector(S, -0.95)
                .setY(1.65),
              a.clone().setY(1.45 + lift * 0.6),
              32,
              true,
            );
          } else {
            const k = soft((t - 6.7) / 3.9);
            shot(
              a
                .clone()
                .addScaledVector(F, -1 + k * 0.9)
                .addScaledVector(S, 6.6 - k * 4.4)
                .setY(2 + k * 0.1),
              c
                .clone()
                .lerp(me, 0.35 * (1 - k))
                .setY(1.75),
              42 + k * 12,
              true,
            );
          }

          this.once('a', 0.5, () => sfx('rocks', far));
          this.once('b', 1, () => {
            fx.burst('dust', far.clone().setY(0.1), UP, 1.5);
            sfx('rune', far, { pitch: 0.45 });
          });
          this.once('c', 2.4, () =>
            ui.cine.title('Un fragmento', 'Lo último que quedó de ella todavía tiene hambre'),
          );
          this.once('d', 4.5, () => sfx('blackhole', c, { pitch: 0.7 }));
          this.once('e', 6, () => {
            hero.play('hurt', { speed: 0.22 });
            shake(0.25);
          });

          if (t > 6.6 && t < 9.8 && (this.sp = (this.sp || 0) - dt) < 0) {
            this.sp = 0.11;
            const q = Math.random() * PI * 2;
            fx.burst(
              'sparks',
              c.clone().add(V(Math.cos(q) * 2, Math.sin(q) * 1.4, 0)),
              V(-Math.cos(q), -Math.sin(q), 0),
              0.6,
            );
          }

          this.once('f', 9.7, () => {
            X.flash?.(1);
            sfx('explosion', c, { pitch: 0.5 });
            shake(0.5);
          });

          if (t > 9.9) {
            X.panels.fade(Math.min(1, (t - 9.9) / 0.5));
          }
        },
        end() {
          g.visible = false;
          hero.stop(0.1);
          X.panels.fade(1);
        },
      });
    },
    /** caes sobre la arena, al otro lado */
    arrival(done, o = {}) {
      const hero = getHero();
      const a = P.pos.clone().setY(0);
      const me = a.clone();
      start({
        dur: 7.4,
        done,
        step() {
          const { t } = this;
          X.panels.fade(Math.max(0, 1 - t / 0.9));
          hero.setDissolve(0);
          const f = clamp((t - 0.7) / 0.75, 0, 1);
          me.y = 11 * (1 - f * f);
          P.cine = { p: me, ry: P.ry, run: 0 };

          if (t < 3) {
            // desde fuera o, si hay algo delante, desde dentro de la sala
            const g = o.mud ? -1.25 : 1;
            shot(
              V(a.x + 3.1 * g, o.mud ? 1.3 : 0.75, a.z + 3.4 * g),
              V(a.x, 0.8 + (1 - f) * 3, a.z),
              40,
              true,
            );
          } else {
            // se abre la sala
            const q = soft((t - 3) / 4.2);
            shot(
              V(a.x + 3.2 + q * 5.4, 1.6 + q * 7, a.z + 4.4 + q * 6),
              V(a.x * (1 - q * 0.8), 1.2, a.z * (1 - q * 0.8) - q * 2),
              40,
              t < 3.05,
            );
          }

          this.once('a', 0.1, () => hero.play('hurt', { speed: 0.3 }));
          this.once('b', 1.45, () => {
            sfx('body_fall', a);
            sfx('slam_huge', a, { vol: 0.6 });
            fx.burst(o.mud ? 'stone' : 'dust', a.clone().setY(0.1), UP, 2.6);

            if (o.mud) {
              fx.geyser?.(a, { element: 'tierra', scale: 1.1 });
              sfx('wave', a, { pitch: 0.7, vol: 0.6 });
            }

            fx.ring(a.clone().setY(0.05), { color: o.color || 0xffc070, r0: 0.4, r1: 5, dur: 0.8 });
            shake(0.45);
            hero.play(hero.anim.clips.land ? 'land' : 'hurt', { speed: 0.5 });
          });
          this.once('c', 3.2, () =>
            ui.cine.title(
              o.name || 'Kemet, la arena sin relojes',
              o.line || 'Aquí también se partió el tiempo. Aquí lo enterraron',
            ),
          );
        },
        end() {
          X.panels.fade(0);
          hero.stop(0.3);
        },
      });
    },
    warm(draw, camera) {
      shard ??= createShard();

      if (!shard.g.parent) {
        scene.add(shard.g);
      }

      shard.g.visible = true;
      shard.update(0.016, 1, 2, camera);
      draw();
      shard.g.visible = false;
    },
  };
  return api;
}
