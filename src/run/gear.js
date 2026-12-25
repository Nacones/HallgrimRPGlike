// Ítems de equipo: cada campeón empieza sin ropa y va reuniendo las piezas de su mitología. Cada pieza cambia su aspecto y sus números.

/** orden en que aparecen */
export const GEAR_ORDER = ['cintura', 'pies', 'torso', 'manos', 'manto', 'cabeza'];

/** lo que da cada hueco, igual para todos los campeones */
export const GEAR_EFFECT = {
  cabeza: { text: '+7 % de daño', pow: 0.07 },
  torso: { text: '−8 % de daño recibido', armor: 0.08 },
  manos: { text: '+5 % de daño', pow: 0.05 },
  cintura: { text: '+20 de vida', hp: 20 },
  pies: { text: '+12 de aliento', sta: 12 },
  manto: { text: '+14 de vida y −3 % de daño recibido', hp: 14, armor: 0.03 },
};

export const GEAR_SLOT = {
  cabeza: 'Cabeza',
  torso: 'Torso',
  manos: 'Manos',
  cintura: 'Cintura',
  pies: 'Pies',
  manto: 'Manto',
};

export const GEAR = {
  guerrero: {
    cabeza: 'Yelmo de Vendel',
    torso: 'Cota de escamas de Jotun',
    manos: 'Brazales y aros de juramento',
    cintura: 'Faldón y cinto de Megingjörð',
    pies: 'Botas de piel de lobo',
    manto: 'Piel de Fenrir',
  },
  cazador: {
    cabeza: 'Astas de Cernunnos',
    torso: 'Corpiño del triskel',
    manos: 'Espirales de bronce',
    cintura: 'Faldellín de hojas de roble',
    pies: 'Botas de la Cacería Salvaje',
    manto: 'Capa del bosque de Annwn',
  },
  sacerdote: {
    cabeza: 'Nemes del disco solar',
    torso: 'Collar usej de Ra',
    manos: 'Brazaletes de lapislázuli',
    cintura: 'Shenti del escarabajo',
    pies: 'Sandalias del Amenti',
    manto: 'Alas de Horus',
  },
  brujo: {
    cabeza: 'Máscara de Tezcatlipoca y penacho',
    torso: 'Pectoral de obsidiana',
    manos: 'Pulseras de quetzal',
    cintura: 'Maxtlatl de las calaveras',
    pies: 'Grebas de turquesa',
    manto: 'Tilma de plumas',
  },
  picaro: {
    cabeza: 'Máscara de kitsune',
    torso: 'Dō lacado de la luna',
    manos: 'Kote de sombra',
    cintura: 'Faldar y soga shimenawa',
    pies: 'Suneate del zorro',
    manto: 'Sode y pañuelo rojo',
  },
  mago: {
    cabeza: 'Laurel de las tres lunas',
    torso: 'Quitón de la gorgona',
    manos: 'Brazaletes de Selene',
    cintura: 'Peplo de la encrucijada',
    pies: 'Sandalias de Hermes',
    manto: 'Himatión de la noche',
  },
};

/** suma de lo que dan las piezas halladas */
export function gearBonus(found) {
  const b = { hp: 0, sta: 0, pow: 0, armor: 0 };

  for (const slot of found) {
    const e = GEAR_EFFECT[slot];

    for (const k in b) {
      b[k] += e?.[k] ?? 0;
    }
  }

  return b;
}

/** la siguiente pieza que falta, o null */
export const nextGear = (found) => GEAR_ORDER.find((s) => !found.includes(s)) ?? null;

/** precio en la tienda: sube con lo que ya se lleva */
export const gearPrice = (found) => 95 + found.length * 30;
