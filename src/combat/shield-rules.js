// Escudos elementales: quien lleva uno aguanta mejor los golpes hasta que se le rompe. Todo lo desgasta; su elemento, mucho más.

/** habilidades que no sirven para romper un escudo: protegen, curan o tardan en golpear */
const TOO_SOFT = {
  guerrero: ['hielo', 'luz'],
  sacerdote: ['tierra', 'sombra'],
  picaro: ['sombra'],
};

/** lo que aguanta el escudo de cada rango de enemigo */
export const shieldOf = (tier) => 45 + Math.min(4, tier) * 15;

/**
 * Elemento del escudo. Siempre uno que el campeón pueda romper: si tiene el del enemigo, ese; si no, otro de los suyos.
 * `owned`: { elemento: true } · `roll`: 0..1
 */
export function shieldElement(hero, owned, native, roll = Math.random()) {
  const soft = TOO_SOFT[hero] || [];
  const usable = Object.keys(owned || {}).filter((e) => owned[e] && !soft.includes(e));

  if (!usable.length) {
    return native;
  }

  return usable.includes(native) ? native : usable[Math.floor(roll * usable.length)];
}

/** parte del daño que pasa mientras el escudo aguanta, si el golpe no es de su elemento */
const THROUGH = 0.8;

/**
 * Qué le hace un golpe a quien lleva escudo: { chip: lo que le quita al escudo, dmg: parte del daño que pasa }.
 * Cualquier golpe lo desgasta. Los básicos, a buen ritmo; su mismo elemento, mucho más rápido y sin rebaja;
 * los demás elementos hacen un 20 % menos.
 */
export function throughShield(shield, { el, heavy, dot, shared }) {
  if (el === shield) {
    return { chip: dot ? 6 : 34, dmg: 1 };
  }

  if (dot || shared) {
    return { chip: 0, dmg: THROUGH };
  }

  return { chip: el ? 11 : heavy ? 14 : 6, dmg: THROUGH };
}

/** estallido al romperlo con su elemento: radio y parte de la vida máxima que quita a quien lo llevaba */
export const SHIELD_BLAST = { r: 3.4, self: 0.08, near: 46 };
