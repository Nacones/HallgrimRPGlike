// El barro de Annwn: charcas que se dibujan y se mueven, el peso que cargas y lo que cambia al cargarlo.
import * as THREE from 'three';
import { game, player } from '../core/state.js';
import { fx, scene } from '../core/engine.js';
import { sfx, shake } from '../core/feedback.js';
import { commands } from '../combat/commands.js';
import { denyCommand } from '../combat/actions.js';
import { abilityKit as kit } from '../combat/ability-kit.js';
import { ui } from '../ui/interface.js';
import { WADE, WEIGHT, inside, weigh } from './mud-rules.js';

const BROWN = 0x6a4a2a;
const flat = new THREE.CircleGeometry(1, 72, 0, Math.PI * 2).rotateX(-Math.PI / 2);
let mat = null;

/** barro vivo: brilla mojado, se riza hacia el centro y suelta burbujas; el borde es irregular */
function material() {
  if (mat) {
    return mat;
  }

  mat = new THREE.MeshStandardMaterial({
    color: 0x5e4124,
    roughness: 0.34,
    metalness: 0,
    transparent: true,
    alphaTest: 0.2,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  mat.name = 'barro';
  mat.uniforms = { uMt: { value: 0 } };
  mat.onBeforeCompile = (s) => {
    s.uniforms.uMt = mat.uniforms.uMt;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMu;varying vec3 vMw;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvMu=position.xz;vMw=(modelMatrix*vec4(position,1.)).xyz;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vMu;varying vec3 vMw;uniform float uMt;
float mh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float mn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mh(i),mh(i+vec2(1,0)),f.x),mix(mh(i+vec2(0,1)),mh(i+vec2(1,1)),f.x),f.y);}
float mudH(vec2 p){float a=mn(p*1.3+uMt*.05)*.6+mn(p*3.1-uMt*.07)*.28+mn(p*7.3)*.12;vec2 c=floor(p*1.7),q=fract(p*1.7)-.5;float r=mh(c+3.1),t=fract(uMt*(.22+r*.2)+r*7.);float b=r>.55?smoothstep(.30*t+.03,.30*t-.02,length(q-(vec2(mh(c),mh(c+9.))-.5)*.5))*(1.-smoothstep(.75,.8,t)):0.;return a+b*.55;}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float mr=length(vMu);float me=mr+(mn(vMw.xz*2.1)-.5)*.30+(mn(vMw.xz*5.7)-.5)*.10;
float mhh=mudH(vMw.xz);diffuseColor.rgb*=.55+.9*mhh;diffuseColor.a*=smoothstep(1.0,.80,me);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{float e0=.05;float dx=mudH(vMw.xz+vec2(e0,0.))-mhh,dz=mudH(vMw.xz+vec2(0.,e0))-mhh;
vec3 nW=normalize(vec3(-dx*3.2,1.,-dz*3.2));normal=normalize((viewMatrix*vec4(nW,0.)).xyz);}`,
      );
  };
  return mat;
}

/** pegotes que se quedan en las piernas del campeón, más cuanto más pesa */
let clods = null;

function dressLegs(lvl) {
  const f = game.hero;

  if (!clods) {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const p = g.attributes.position;

    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const n = 1 + 0.18 * Math.sin(x * 5 + y * 3) + 0.14 * Math.sin(z * 7 - y * 4);
      p.setXYZ(i, x * n, y * n, z * n);
    }

    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ color: 0x33220f, roughness: 0.42 });
    clods = Array.from({ length: 10 }, (_, i) => {
      const o = new THREE.Mesh(g, m);
      o.userData.keep = true;
      o.userData.i = i;
      return o;
    });
  }

  const legs = {};
  f.root.traverse((o) => {
    if (o.isBone && /^(ll|ft)[RL]$/.test(o.name)) {
      legs[o.name] = o;
    }
  });
  clods.forEach((o, i) => {
    const s = i % 2 ? 'L' : 'R';
    const b = legs[(i < 4 ? 'ft' : 'll') + s];
    const row = (i / 2) | 0;
    const on = lvl > 0 && b && (lvl > 1 || i < 6);
    o.visible = !!on;

    if (!on) {
      return;
    }

    b.add(o);
    const big = lvl > 1 ? 1.25 : 0.9;

    if (i < 4) {
      o.position.set(
        (row ? 0.02 : -0.02) * (i % 2 ? 1 : -1),
        row ? 0.02 : -0.03,
        row ? 0.1 : -0.01,
      );
      o.scale.set(0.075, 0.05, 0.095).multiplyScalar(big);
    } else {
      const q = i - 4;
      o.position.set(
        (q % 4 < 2 ? 0.02 : -0.03) * (i % 2 ? 1 : -1),
        -0.36 + 0.1 * ((q / 2) | 0),
        0.01,
      );
      o.scale.set(0.078 - 0.006 * ((q / 2) | 0), 0.085, 0.078).multiplyScalar(big);
    }
  });
}

/** esquivar pesa: cargado se llega menos lejos, hundido no se puede */
let dash = null;

const heavyDash = () => {
  const w = mud.on ? WEIGHT[mud.lvl] : WEIGHT[0];

  if (!w.dash) {
    if (!(mud.said > game.realTime)) {
      mud.said = game.realTime + 2.4;
      ui.toast('Hundido no puedes esquivar. Límpiate en el agua clara o sube a una losa');
    }

    return denyCommand('dash');
  }

  const before = player.act;
  dash();

  if (w.dash < 1 && player.act !== before && player.act?.dashDir) {
    player.act.dashDir.multiplyScalar(w.dash);
  }
};

export const mud = {
  on: false,
  lvl: 0,
  w: 0,
  said: 0,
  /** charcas: { x, z, rx, rz, mesh, to } */
  pits: [],
  clean: [],
  /** un jefe puede quitar o dar suelo */
  safe: null,
  /** cuentas pendientes de la sala: { t, f } */
  timers: [],
  enter(d) {
    this.leave();

    if (!d?.barro) {
      return;
    }

    this.on = true;

    if (!dash) {
      dash = commands.dash;
      commands.dash = heavyDash;
    }

    this.clean = [...(d.limpia || []), ...(d.altas || [])];

    for (const q of d.barro) {
      this.pit(...q);
    }
  },
  leave() {
    for (const q of this.pits) {
      q.mesh.removeFromParent();
    }

    this.pits.length = 0;
    this.timers.length = 0;
    this.clean = [];
    this.safe = null;

    if (this.lvl || this.w) {
      this.lvl = this.w = 0;
      dressLegs(0);
    }

    this.on = false;
    this.act = null;
  },
  /** abre una charca. `grow`: latidos que tarda en llenarse */
  pit(x, z, rx, rz, grow = 0) {
    const mesh = new THREE.Mesh(flat, material());
    mesh.userData.keep = true;
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    mesh.position.set(x, 0.075 + this.pits.length * 0.002, z);
    scene.add(mesh);
    const q = { x, z, rx, rz, mesh, k: grow ? 0 : 1, grow };
    this.pits.push(q);
    return q;
  },
  drain(q) {
    q.gone = true;
  },
  /** ¿este punto es barro? */
  muddy(p) {
    return this.pits.some((q) => !q.gone && inside([q.x, q.z, q.rx * q.k, q.rz * q.k], p, 0.92));
  },
  washed(p) {
    return this.clean.some((q) => inside(q, p));
  },
  /** cambia el peso a la fuerza: un agarre que hunde, un jefe que limpia */
  load(n) {
    const had = this.lvl;
    this.lvl = Math.max(0, Math.min(2, this.lvl + n));
    this.w = this.lvl;

    if (this.lvl !== had) {
      this.changed(this.lvl - had);
    }
  },
  changed(d) {
    dressLegs(this.lvl);
    const p = player.pos.clone().setY(0.08);

    if (d > 0) {
      fx.burst('dust', p, null, 1.4);
      fx.ring(p, { color: BROWN, r0: 1.3, r1: 0.4, dur: 0.35 });
      sfx('footstep_stone', p, { pitch: 0.4, vol: 0.9 });

      if (!this['vio' + this.lvl]) {
        this['vio' + this.lvl] = true;
        ui.toast(
          this.lvl === 1
            ? 'Cargado de barro: pegas más fuerte y tu golpe fuerte parte escudos, pero esquivas corto'
            : 'Hundido: tu golpe fuerte abre el suelo y tumba a todos, pero no puedes esquivar',
        );
      }
    } else {
      fx.ring(p, { color: 0x9fe8e0, r0: 0.4, r1: 1.6, dur: 0.4 });
      fx.burst('ice', p, null, 0.5);
      sfx('heal', p, { pitch: 1.5, vol: 0.35 });
    }
  },
  /** golpe fuerte estando cargado */
  heavy() {
    const p = player.pos.clone().addScaledVector(kit.fwd(), 1.3).setY(0.04);

    if (this.lvl > 1) {
      fx.burst('stone', p, null, 1.3);
      fx.decal('crack', p, 4.4);
      fx.nova(p, { element: 'tierra', r: 4.6, dur: 0.4 });
      sfx('slam_huge', p, { vol: 0.8 });
      shake(0.6);
      kit.area({
        pos: p,
        r: 4.4,
        dmg: 34,
        el: 'tierra',
        knock: 5,
        status: ['stun', 1.6],
        noReact: true,
      });
    }

    this.onHeavy?.(p, this.lvl);
  },
  update(dt) {
    if (!this.on) {
      return;
    }

    material().uniforms.uMt.value += dt;

    for (const q of this.timers.slice()) {
      if ((q.t -= dt) <= 0) {
        this.timers.splice(this.timers.indexOf(q), 1);
        q.f();
      }
    }

    for (const q of this.pits) {
      q.k = Math.max(0, Math.min(1, q.k + dt / (q.gone ? -0.8 : q.grow || 0.6)));
      q.mesh.position.x = q.x;
      q.mesh.position.z = q.z;
      q.mesh.scale.set(q.rx * 1.12 * q.k + 0.001, 1, q.rz * 1.12 * q.k + 0.001);
    }

    this.pits = this.pits.filter((q) => {
      if (q.gone && q.k <= 0) {
        q.mesh.removeFromParent();
        return false;
      }

      return true;
    });

    if (!player.alive) {
      return;
    }

    const clean = this.washed(player.pos) || !!this.safe?.(player.pos);
    const inMud = !clean && player.leapT <= 0 && this.muddy(player.pos);
    const c = weigh(this, inMud, clean, dt);

    if (c) {
      this.changed(c);
    }

    player.lodo = WEIGHT[this.lvl].speed * (inMud ? WADE : 1);

    if (inMud && player.vel.lengthSq() > 4 && (this.st = (this.st || 0) - dt) < 0) {
      this.st = 0.28;
      fx.burst('dust', player.pos.clone().setY(0.05), null, 0.5);
    }

    const a = player.act;

    if (a?.name === 'heavy' && a.fired && this.act !== a) {
      this.act = a;
      this.heavy();
    }
  },
};

/** lo que multiplica el golpe del campeón */
export const mudPower = () => (mud.on ? WEIGHT[mud.lvl].dmg : 1);
