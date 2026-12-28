// La llamada: una vez por tierra, el compañero con quien se habló junto al fuego entra, usa su definitiva y se va.
import * as THREE from 'three';
import { game, player } from '../core/state.js';
import { fx } from '../core/engine.js';
import { sfx, shake } from '../core/feedback.js';
import { ui } from '../ui/interface.js';
import { abilityKit as G } from './ability-kit.js';
import { denyCommand } from './actions.js';
import { heal } from './areas.js';
import { commands } from './commands.js';
import { FRIENDS } from './friend-rules.js';
import { attending, callFriend } from './summons.js';
import { DO } from './ultimates.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** La Puerta Abierta de Osvald: la noche los arrastra y sale el alba */
function openTheDoor(who) {
  const d = who.fwd();
  const front = who.aim();
  const at = front.clone().addScaledVector(d, 2.2).setY(0);
  const door = G.door(at, Math.atan2(-d.x, -d.z), 1);
  sfx('slam_huge', at, { pitch: 0.7 });
  door.night();
  G.zone('curse', front, { r: 5, dur: 1.15, el: 'sombra', dps: 0 });
  G.tick(1.1, 0.18, () => {
    for (const e of G.near(front, 9)) {
      G.pull(e, front, 15);
      G.hurt(e, 18, { el: 'sombra', knock: 0, stagger: 0.25, noReact: true, shared: true });
    }
  });
  G.after(1.2, () => {
    door.dawn();
    fx.nova(front.clone().setY(0.05), { element: 'luz', r: 6, dur: 0.6 });
    G.area({
      pos: front,
      r: 6.5,
      dmg: 230,
      el: 'luz',
      heavy: true,
      launch: 7,
      noReact: true,
      shared: true,
    });
    heal(player.maxHp * 0.3);
    G.barrier(50);
    sfx('explosion', front, { pitch: 1.4 });
    shake(0.9);
  });
}

commands.llamada = () => {
  const R = game.run;
  const id = R?.espera;

  if (!id) {
    ui.toast(R?.sinEspera || 'Nadie espera tu llamada');
    return denyCommand('llamada');
  }

  const near = G.near(player.pos.clone(), 14);
  const e = near[0];

  if (!e || R.safe) {
    ui.toast('Aquí no hay contra quién pelear');
    return denyCommand('llamada');
  }

  if (attending(id)) {
    return denyCommand('llamada');
  }

  const q = FRIENDS[id];
  R.gastaLlamada();
  G.iframes(0.8);
  shake(0.4);
  callFriend({
    id,
    el: q.el,
    deed: q.deed,
    e,
    stay: q.stay,
    fire(f, c) {
      const from = f.root.position.clone().setY(0);
      const d = c.clone().sub(from).setY(0);

      if (d.lengthSq() < 0.01) {
        d.copy(G.fwd());
      }

      d.normalize();
      const who = {
        pos: () => from.clone(),
        fwd: () => d.clone(),
        hand: () => f.handPos('R', V()),
        aim: () => c.clone(),
        debt: 160,
      };
      (id === 'sacerdote' ? openTheDoor : DO[id])(who);
    },
  });
};
