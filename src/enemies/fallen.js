// Tu propia caída: tras perder una partida, El Sin Nombre se pone tu cara, tu atuendo y tus habilidades y espera donde caíste.
import { HEROES } from '../characters/heroes/index.js';
import { createFighter } from '../characters/fighter.js';
import { loadChampion } from '../characters/champion-assets.js';
import { NPC, toughness } from '../core/config.js';
import { Legend } from './nameless.js';

const VIO = 0x9a5cff;
const near = {
  ring: 2.8,
  reach: 2.5,
  arc: 2.4,
  heavy: { dmg: 58, range: 3.1, arc: 2.3, v: 9 },
};
const far = {
  ring: 6.5,
  reach: 7.5,
  arc: 2,
  heavy: { dmg: 52, range: 3, arc: 2.6, v: -4 },
};
/** cómo pelea cada oficio cuando no eres tú. `bolt`: sus golpes ligeros vuelan */
const KITS = {
  guerrero: { ...near, speed: 5.2 },
  picaro: { ...near, speed: 6.5, reach: 2.2 },
  sacerdote: { ...near, speed: 4.8 },
  cazador: { ...far, speed: 6, bolt: ['arrow', 19, 17] },
  brujo: { ...far, speed: 4.6, bolt: ['bolt', 10, 20] },
  mago: { ...far, speed: 4.8, bolt: ['bolt', 12, 19] },
};
const CHAIN = [
  [0.72, 20],
  [0.98, 20],
  [0.9, 30],
];
/** habilidad del jugador → lo que hace la copia, con el gesto de la original */
const TWIN = {
  guerrero: { fuego: 'tajo', hielo: 'sismo', rayo: 'dagas', tierra: 'sismo', sombra: 'carga' },
  cazador: { fuego: 'bombas', hielo: 'sismo', rayo: 'dagas', tierra: 'tajo', sombra: 'sombra' },
  sacerdote: { rayo: 'bombas', tierra: 'sismo', hielo: 'sismo', luz: 'sismo', sombra: 'sima' },
  brujo: { fuego: 'bombas', hielo: 'dagas', rayo: 'dagas', tierra: 'bombas', sombra: 'sima' },
  picaro: { fuego: 'bombas', hielo: 'dagas', rayo: 'carga', tierra: 'bombas', sombra: 'sombra' },
  mago: { fuego: 'bombas', hielo: 'dagas', rayo: 'dagas', tierra: 'sismo', sombra: 'sombra' },
};

let ready = null;

/** gestos: { ataque de la copia: clip del jugador } */
export function twinSkills(cls, owned) {
  const clips = {};

  for (const el of owned) {
    const n = TWIN[cls][el];

    if (n) {
      clips[n] ??= `sk_${el}`;
    }
  }

  return clips;
}

/** monta la copia con el traje que llevaba. Se llama con calma, salas antes de encontrarla */
export async function loadFallen(scene, rec) {
  const key = `${rec.cls}${rec.conj}${rec.ropa}`;

  if (ready?.key === key) {
    return;
  }

  const def = HEROES[rec.cls];
  const f = createFighter(
    scene,
    { ...def, scale: (def.scale || 1) * 1.08, emissive: VIO },
    await loadChampion(rec.conj ? `${rec.cls}_${rec.conj + 1}` : rec.cls),
  );
  f.setVisible(false);
  f.setOutfit(rec.ropa);
  await f.loadTextures(1024);

  for (const m of f.mats) {
    m.color.setRGB(0.74, 0.64, 0.92);
    m.userData.u.uRimC.value.set(VIO);
    m.userData.u.uRim.value = 2.6;
  }

  f.alert = true;
  f.anomalia = { abre: 0, up() {} };
  const clips = twinSkills(rec.cls, rec.owned);
  ready = { key, f, cls: rec.cls, clips, kit: { ...KITS[rec.cls], chain: CHAIN } };
  ready.kit.skills = Object.keys(clips);
}

export const fallenReady = () => !!ready;

export class Fallen extends Legend {
  constructor(scene, type, o = {}) {
    super(scene, type, o);
    const hp = 1050 * NPC.hp * toughness()[0] * (o.fuerza || 1);
    Object.assign(this, {
      type: 'caido',
      label: 'Tu última caída',
      tier: 4,
      hp,
      maxHp: hp,
      poiseMax: 190,
      height: 2,
    });
  }
  get C() {
    return ready.kit;
  }
  use() {
    this.cls = ready.cls;
    this.f = ready.f;
    this.f.reset();
    this.f.setVisible(true);
    this.f.setAlpha(1);
    this.f.setDissolve(0);
    this.f.root.position.copy(this.pos);
    this.f.root.rotation.y = this.ry;
  }
  skill(n) {
    this.clip = ready.clips[n];
    super.skill(n);

    // el cuerpo hace el gesto del jugador, aunque el ataque por dentro sea el del Sin Nombre
    if (this.clip && n !== 'carga' && n !== 'sima') {
      this.f.play(this.clip, { speed: 0.9 });
    }
  }
  swing(i) {
    const b = this.C.bolt;

    if (!b || this.dist < 2.4) {
      return super.swing(i);
    }

    const [kind, speed, dmg] = b;
    const clip = 'light' + (i + 1);
    const [sp] = CHAIN[i];
    const c = this.f.anim.clips[clip];
    const at = c.events.find((q) => q.name === 'hit').t / sp;
    this.set('attack', (c.events.find((q) => q.name === 'end')?.t ?? c.dur * 0.8) / sp + 0.02);
    this.act = clip;
    this.attacking = true;
    this.f.play(clip, { speed: sp });
    this.sfx('telegraph_parry');
    this.at(at, () => {
      const p = this.look;
      const a = Math.atan2(p.x - this.pos.x, p.z - this.pos.z);

      for (const o of i === 2 ? [-0.16, 0, 0.16] : [0]) {
        this.shot(kind, a + o, speed, dmg, false);
      }

      this.sfx(kind === 'arrow' ? 'bow' : 'bolt');
    });
    this.combo = i + 1;
  }
}

export const createFallen = (scene, type, o) => new Fallen(scene, type, o);
/** suelta las texturas cuando ya no hará falta */
export function forgetFallen() {
  ready?.f.shrinkTextures?.();
  ready = null;
}
