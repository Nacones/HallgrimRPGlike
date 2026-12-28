// Una barra y una definitiva por campeón. Cada barra se llena con lo que mejor hace cada uno; la de Osvald es su Vigilia (vigil.js).
import * as THREE from 'three';
import { options } from '../core/config.js';
import { enemies, game, player, projectiles, tasks } from '../core/state.js';
import { fx, scene } from '../core/engine.js';
import { sfx, shake } from '../core/feedback.js';
import { ui } from '../ui/interface.js';
import { abilityKit as G } from './ability-kit.js';
import { denyCommand, startAction } from './actions.js';
import { heal } from './areas.js';
import { commands } from './commands.js';
import { bodyCenter } from '../core/feedback.js';
import { stopWorld } from './stillness.js';
import { ULTS } from './ultimate-rules.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const dirOf = (a) => V(Math.sin(a), 0, Math.cos(a));
const REST = { noReact: true, shared: true };

/** desde dónde sale: el campeón, o el compañero que acude */
const ME = {
  pos: () => G.pos(),
  fwd: () => G.fwd(),
  hand: () => G.hand(),
  aim: () => G.aimPoint(13),
};

/** lo que hace cada una al soltarse */
export const DO = {
  /** El Muro de Escudos: ocho escudos de luz se alzan a su lado y avanzan empujando todo */
  guerrero(who = ME) {
    const d = who.fwd();
    const s = V(d.z, 0, -d.x);
    const from = who.pos().addScaledVector(d, 0.6).setY(0);
    const wall = shieldWall(from, d, s);
    const L = 13;
    const seen = new Set();
    let t = 0;
    G.barrier(70);
    fx.nova(G.pos().setY(0.05), { element: 'luz', r: 4, dur: 0.5 });
    sfx('icewall', from);
    shake(0.6);
    tasks.push({
      up(dt) {
        t += dt;
        // medio latido alzándose, uno y medio de marcha
        const k = Math.max(0, Math.min(1, (t - 0.35) / 1.25));
        const at = from.clone().addScaledVector(d, k * k * (3 - 2 * k) * L);
        wall.place(at, t);

        for (const e of enemies) {
          if (e.dead) {
            continue;
          }

          const x = e.pos.x - at.x;
          const z = e.pos.z - at.z;
          const f = x * d.x + z * d.z;

          if (Math.abs(x * s.x + z * s.z) < 4.6 && Math.abs(f) < 1.2 + (e.radius || 0.5)) {
            if (!seen.has(e)) {
              seen.add(e);
              G.hurt(e, 190, {
                el: 'luz',
                dir: d.clone(),
                knock: 9,
                stagger: 1,
                heavy: true,
                ...REST,
              });
              G.status(e, 'stun', 1.2);
              shake(0.2);
            } else if ((e.tier || 1) < 4) {
              e.pos.addScaledVector(d, (L / 1.25) * dt * 0.8);
            }
          }
        }

        for (const q of projectiles) {
          if (
            q.owner !== 'hero' &&
            !q.dead &&
            Math.abs((q.pos.x - at.x) * d.x + (q.pos.z - at.z) * d.z) < 0.9
          ) {
            q.dead = true;
          }
        }

        if (k >= 1) {
          wall.end();
          fx.nova(at.setY(0.05), { element: 'luz', r: 5, dur: 0.5 });
          G.area({ pos: at, r: 4.8, dmg: 130, el: 'luz', heavy: true, launch: 7, ...REST });
          sfx('slam_huge', at);
          shake(0.9);
          return false;
        }

        return true;
      },
      end: () => wall.end(),
    });
  },

  /** La Última Flecha: marca hasta doce blancos y una sola flecha los cruza en orden */
  cazador(who = ME) {
    const L = [];
    let p = who.pos();

    // siempre al más cercano de los que faltan: la línea nunca se cruza sin motivo
    while (L.length < 12) {
      const e = G.near(p, L.length ? 11 : 18, L)[0];

      if (!e) {
        break;
      }

      L.push(e);
      p = e.pos;
    }

    if (!L.length) {
      player.alma = 60;
      ui.toast('No hay a quién marcar');
      return;
    }

    // si son pocos, vuelve sobre ellos: seis cruces como poco
    const order = [...L];

    while (order.length < 6) {
      order.push(L[order.length % L.length]);
    }

    order.forEach((e, i) =>
      G.after(i * 0.05, () => {
        if (!e.dead) {
          fx.ring(e.pos.clone().setY(0.06), { color: 0xffe9a8, r0: 1.7, r1: 0.7, dur: 0.6 });
          sfx('rune', e.pos, { vol: 0.4, pitch: 1 + i * 0.06 });
        }
      }),
    );
    const from = who.hand();
    G.after(0.65, () => {
      sfx('bow_heavy', from);
      shake(0.4);
      flyArrow(from, order, (e, i, dir) => {
        G.hurt(e, 150 + i * 6, { el: 'luz', dir, knock: 3, stagger: 1, heavy: true, ...REST });
        fx.burst('parry', bodyCenter(e, V()), dir, 1.1);
        sfx('arrow_hit', e.pos);
        shake(0.15);
      });
    });
  },

  /** Cobro: la vida que pagó vuelve como un estallido */
  brujo(who = ME) {
    const debt = Math.min(260, who.debt ?? (player.deuda || 0));
    const p = who.pos().setY(0.05);
    const r = 5.5 + debt * 0.008;
    if (who === ME) {
      player.deuda = 0;
    }

    G.zone('blackhole', p, { r, dur: 0.6, el: 'sombra', dps: 0, pull: 18 });
    sfx('blackhole', p);
    G.after(0.6, () => {
      const q = who.pos().setY(0.05);
      fx.nova(q, { element: 'sombra', r, dur: 0.6 });

      for (let i = 0; i < 9; i++) {
        const a = i * 0.698;
        const o = q.clone().addScaledVector(dirOf(a), r * (i % 2 ? 0.75 : 0.4));
        G.after(i * 0.03, () => fx.strike(o, { element: 'sombra', scale: 1 }));
      }

      for (let i = 0; i < 6; i++) {
        fx.burst('bloodBig', q.clone().setY(1), dirOf(i * 1.05), 1.4);
      }

      G.area({ pos: q, r, dmg: 230 + debt * 1.1, el: 'sombra', heavy: true, launch: 8, ...REST });
      heal(player.maxHp * 0.15 + debt * 0.35);
      sfx('execution', q);
      shake(1);
    });
  },

  /** Nadie Estuvo Aquí: seis latidos sin que la vean; al volver, todo cae a la vez */
  picaro() {
    G.stealth(6);
    fx.burst('ash', G.pos().setY(1), null, 2);
    sfx('teleport_dark', G.pos());
    const bill = new Map();
    game.nadie = (e, dmg) => bill.set(e, (bill.get(e) || 0) + dmg);
    G.after(6, () => {
      game.nadie = null;
      player.stealth = Math.min(player.stealth, 0);
      let i = 0;

      for (const [e, d] of bill) {
        if (e.dead) {
          continue;
        }

        G.after(i++ * 0.04, () => {
          const c = bodyCenter(e, V());
          fx.strike(e.pos.clone().setY(0), { element: 'sombra', scale: 0.8 });
          fx.burst('blood', c, dirOf(i), 1.6);
          G.hurt(e, 130 + Math.min(260, d * 0.7), {
            el: 'sombra',
            crit: true,
            heavy: true,
            stagger: 1,
            ...REST,
          });
        });
      }

      if (i) {
        sfx('execution', G.pos());
        shake(0.7);
      }
    });
  },

  /** La Que Faltaba: cae una estrella donde apunta y se queda latiendo */
  mago(who = ME) {
    const p = who.aim().setY(0.03);
    fx.ring(p.clone().setY(0.05), { color: 0xffe9a8, r0: 5.5, r1: 0.6, dur: 0.75 });
    sfx('cast_luz', p, { pitch: 0.7 });
    const heart = starHeart(p, 0.75);
    G.after(0.75, () => {
      fx.nova(p, { element: 'luz', r: 6, dur: 0.6 });
      fx.strike(p, { element: 'luz', scale: 2 });
      G.area({ pos: p, r: 5.4, dmg: 210, el: 'luz', heavy: true, launch: 8, ...REST });
      sfx('explosion', p);
      shake(1);

      for (let i = 1; i <= 6; i++) {
        G.after(i * 0.9, () => {
          heart.beat();
          fx.nova(p, { element: i % 2 ? 'rayo' : 'luz', r: 4.4, dur: 0.45 });
          G.area({ pos: p, r: 4.4, dmg: 38, el: 'luz', knock: -2, status: ['slow', 1], ...REST });
          sfx('rune', p, { pitch: 0.7 + i * 0.05 });
        });
      }

      G.after(5.9, heart.end);
    });
  },
};

// ---------------- cuerpos de luz: se montan una vez y se reusan
const light = (c, k) =>
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(c).multiplyScalar(k),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
let wallMesh = null;

function shieldWall(from, d, s) {
  const N = 8;
  const M = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d);
  const one = V(1, 1, 1);
  wallMesh ??= [
    new THREE.InstancedMesh(new THREE.CircleGeometry(0.66, 28), light(0xffc873, 0.22), N),
    new THREE.InstancedMesh(new THREE.TorusGeometry(0.66, 0.05, 6, 32), light(0xffd98c, 0.85), N),
    new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 12, 8), light(0xffe2a6, 0.9), N),
  ];

  for (const m of wallMesh) {
    m.frustumCulled = false;
    m.visible = true;
    scene.add(m);
  }

  return {
    place(at, t) {
      for (let i = 0; i < N; i++) {
        const o = (i - (N - 1) / 2) * 1.12;
        const up = Math.max(0, Math.min(1, t * 5 - Math.abs(i - 3.5) * 0.25));
        const p = V(at.x + s.x * o, -0.7 + up * 1.65 + Math.sin(t * 9 + i) * 0.03, at.z + s.z * o);
        M.compose(p, q, one);
        wallMesh.forEach((m) => m.setMatrixAt(i, M));
      }

      wallMesh.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    },
    end() {
      wallMesh.forEach((m) => (m.visible = false));
    },
  };
}

let arrowMesh = null;

function flyArrow(from, order, onHit) {
  arrowMesh ??= new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 1.5, 6).rotateX(Math.PI / 2),
    light(0xfff1cf, 2.4),
  );
  scene.add(arrowMesh);
  arrowMesh.visible = true;
  const at = from.clone();
  let i = 0;
  tasks.push({
    up(dt) {
      let left = 46 * dt;

      while (left > 0 && i < order.length) {
        const e = order[i];
        const to = e.dead ? null : bodyCenter(e, V());

        if (!to) {
          i++;
          continue;
        }

        const v = to.sub(at);
        const L = v.length();
        // el mismo blanco dos veces seguidas: pasa de largo y vuelve
        const step = Math.min(left, L);

        if (L > 0.001) {
          v.divideScalar(L);
          arrowMesh.quaternion.setFromUnitVectors(V(0, 0, 1), v);
          at.addScaledVector(v, step);
        }

        left -= step;

        if (L - step < 0.05) {
          fx.bolt?.(from, at.clone(), 'luz');
          G.bolt(from.clone(), at.clone(), 'luz');
          from = at.clone();
          onHit(e, i, v.setY(0).lengthSq() > 0.01 ? v.normalize().clone() : dirOf(i));
          i++;

          if (order[i] === e) {
            at.addScaledVector(dirOf(i * 2.4), 3).setY(1.6);
          }
        }
      }

      arrowMesh.position.copy(at);

      if (i >= order.length || !player.alive) {
        arrowMesh.visible = false;
        return false;
      }

      return true;
    },
    end: () => (arrowMesh.visible = false),
  });
}

let star = null;

/** baja del cielo en `fall` latidos y se queda flotando */
function starHeart(p, fall) {
  if (!star) {
    star = new THREE.Group();
    const a = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.5, 0).scale(0.6, 1.5, 0.6),
      light(0xffe9b8, 0.75),
    );
    const b = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.5, 0).scale(1.5, 0.45, 0.45),
      light(0x7fc4ff, 0.7),
    );
    const c = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.5, 0).scale(0.45, 0.45, 1.5),
      light(0x7fc4ff, 0.7),
    );
    star.add(a, b, c);
  }

  scene.add(star);
  star.visible = true;
  star.position.copy(p).setY(1.4);
  let k = 0;
  let t = 0;
  let on = true;
  tasks.push({
    up(dt) {
      k = Math.max(0, k - dt * 2.2);
      star.rotation.y += dt * (0.8 + k * 3);
      t += dt;
      const u = Math.min(1, t / fall);
      star.position.y = 1.7 + (1 - u * u) * 15 + Math.sin(game.time * 2) * 0.12;
      star.scale.setScalar(1.1 + (u < 1 ? 0.8 : k * 0.8));

      if (!on || !player.alive) {
        star.visible = false;
        return false;
      }

      return true;
    },
    end: () => (star.visible = false),
  });
  return { beat: () => (k = 1), end: () => (on = false) };
}

commands.instante = stopWorld;

commands.ult = () => {
  const id = game.heroId;
  const u = ULTS[id];

  // la de Osvald vive en su barra
  if (!u) {
    return commands.sombra();
  }

  if (game.run?.active && !game.run.definitiva) {
    ui.toast(`Aún no conoces ${u.name}. La guarda el usurero`);
    return denyCommand('ult');
  }

  if (player.mute > 0) {
    ui.toast('Te quitaron la palabra');
    return denyCommand('ult');
  }

  if ((player.alma || 0) < 100 && !options.noCooldown) {
    if (!(player._av > game.realTime)) {
      player._av = game.realTime + 2.5;
      ui.toast(`${u.bar}: ${Math.floor(player.alma || 0)} de 100. ${u.how}`);
    }

    return denyCommand('ult');
  }

  player.alma = 0;
  G.iframes(1);
  game.heat = 1;
  ui.flashSkill('ult');
  sfx('cast_' + u.el);
  sfx('fury_max');
  game.hero.setSwordGlow(1);
  fx.pillar?.(player.pos.clone().setY(0.03), { color: u.color, h: 5, dur: 0.8 });
  let done = false;
  startAction(u.clip, {
    lock: true,
    skill: u.el,
    trail: 0,
    hit() {
      if (!done) {
        done = true;
        DO[id]();
      }
    },
  });
};
