// Escudos elementales: quien lleva uno solo recibe daño de su mismo elemento hasta que se le rompe.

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

/**
 * Qué le hace un golpe a quien lleva escudo: { chip: lo que le quita al escudo, dmg: parte del daño que pasa }.
 * Los golpes básicos lo desgastan despacio, así nadie se queda sin salida mientras se recarga la habilidad.
 */
export function throughShield(shield, { el, basic, heavy, dot, shared, rx }) {
  if (el) {
    return el === shield ? { chip: dot ? 6 : 34, dmg: 0.5 } : { chip: 0, dmg: 0 };
  }

  if (dot || shared || rx || !(basic || heavy)) {
    return { chip: 0, dmg: 0 };
  }

  return { chip: heavy ? 9 : 3.5, dmg: 0.2 };
}
