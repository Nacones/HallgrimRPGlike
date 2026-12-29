// Favores: la ayuda de tres dioses que ya no pueden pelear. Se cargan parando golpes y resolviendo mecánicas; se gasta uno cada vez.
import { game, player } from '../core/state.js';
import { fx } from '../core/engine.js';
import { sfx, shake } from '../core/feedback.js';
import { ui } from '../ui/interface.js';
import { heal } from './areas.js';
import { ROOMS } from '../world/dungeon-rooms.js';

const EGYPT = [
  {
    id: 'isis',
    key: 'Digit2',
    k: '2',
    name: 'Isis',
    desc: 'Santuario: 10 latidos sin marcas y con la mitad del daño',
  },
  {
    id: 'ra',
    key: 'Digit3',
    k: '3',
    name: 'Ojo de Ra',
    desc: 'Rayo que rompe lo que hay en la sala y abre al enemigo 7 latidos',
  },
  {
    id: 'ptah',
    key: 'Digit4',
    k: '4',
    name: 'Martillo de Ptah',
    desc: 'Tres golpes que hunden su postura',
  },
];

/** en Annwn escuchan otros: los Tuatha Dé que se quedaron debajo del agua */
const TUATHA = [
  {
    ...EGYPT[0],
    name: 'Caldero del Dagda',
    desc: 'Te llena casi media vida, te quita el barro y te cubre 10 latidos',
  },
  {
    ...EGYPT[1],
    name: 'Lanza de Lug',
    desc: 'Nunca falla: abre al enemigo 7 latidos y barre a los suyos',
  },
  {
    ...EGYPT[2],
    name: 'Fragua de Brígida',
    desc: 'Tres martillazos que hunden su postura',
  },
];

let god = null;
let holy = 0;
let open = 0;

/** los colosos no están en el suelo de la sala: el favor cae donde sí se ve */
const spot = () => (god.titan ? player.pos.clone().multiplyScalar(0.4) : god.pos);
const celtic = () => !!god && ROOMS[game.run?.id]?.act === 3;

export const favors = {
  charge: 0,
  get list() {
    return celtic() ? TUATHA : EGYPT;
  },
  get on() {
    return !!god && !god.dead;
  },
  reset(g) {
    god = g;
    holy = open = 0;
    favors.charge = Math.max(favors.charge, 35);
  },
  hide() {
    god = null;
    ui.encounter?.favor?.(null);
  },
  add(n) {
    if (!favors.on || favors.charge >= 100) {
      return;
    }

    favors.charge = Math.min(100, favors.charge + n);

    if (favors.charge >= 100) {
      sfx('level_up', player.pos, { vol: 0.7 });
      ui.cine.note('Un dios te escucha', 'Elige un favor');
    }
  },
  /** cuánto daño de sala pasa */
  guard: () => (holy > 0 ? 0.5 : 1),
  /** nada puede marcarte */
  pure: () => holy > 0,
  /** cuánto más duele al enemigo */
  wound: () => (open > 0 ? 1.35 : 1),
  update(dt) {
    favors.charge = Math.min(100, favors.charge + dt * 0.55);
    open = Math.max(0, open - dt);

    if (holy > 0) {
      holy = Math.max(0, holy - dt);
    }
  },
  key(code) {
    const f = favors.list.find((q) => q.key === code);

    if (!f || !favors.on) {
      return false;
    }

    if (
      favors.charge < 100 ||
      !player.alive ||
      player.cine ||
      (god.mode !== 'combate' && god.mode !== 'mecanica')
    ) {
      sfx('resist', player.pos, { vol: 0.4 });
      return true;
    }

    favors.charge = 0;
    ui.cine.note(f.name, f.desc);
    USE[f.id]();
    return true;
  },
};

const USE = {
  isis() {
    holy = 10;
    god.cleanMarks?.(99);
    heal(player.maxHp * (celtic() ? 0.45 : 0.25));
    game.run?.limpiaBarro?.();
    fx.zone('sanctuary', player.pos.clone().setY(0.03), { r: 3.2, dur: 10, element: 'luz' });
    fx.pillar(player.pos.clone().setY(0.03), { color: 0xffe0a0, h: 8, dur: 1 });
    sfx('barrier_gain', player.pos);
  },
  ra() {
    open = 7;
    const p = spot();
    god.dismiss?.();
    fx.pillar(p.clone().setY(0.03), { color: 0xffb040, h: 16, dur: 1.4, w: 3 });
    fx.nova(p.clone().setY(0.05), { element: 'fuego', r: 9, dur: 0.7 });
    sfx('explosion', p);
    shake(0.8);
    god.onRa?.();
    god.hit({ dmg: god.maxHp * 0.02, heavy: true });
  },
  ptah() {
    for (let i = 0; i < 3; i++) {
      setTimeout(
        () => {
          if (!god || god.dead) {
            return;
          }

          const p = spot();
          fx.nova(p.clone().setY(0.05), { element: 'tierra', r: 4 + i, dur: 0.35 });
          fx.burst('stone', p.clone().setY(1.5), null, 1.8);
          sfx('slam_huge', p, { pitch: 0.8 + i * 0.12 });
          shake(0.7);

          if (god.brk) {
            god.brk.hp -= god.brk.max * 0.24;
          } else {
            god.addPoise?.(god.poiseMax * 0.24);
          }
        },
        260 + i * 380,
      );
    }
  },
};

/** para las pruebas */
export const favorState = () => ({ holy, open, god: god?.type, active: !!game.duel });
