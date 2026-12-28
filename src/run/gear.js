// Ítems de equipo: cada campeón empieza sin ropa y va reuniendo las piezas de su mitología. Cada pieza cambia su aspecto y sus números.

/** orden en que aparecen */
export const GEAR_ORDER = ['cintura', 'pies', 'torso', 'manos', 'manto', 'cabeza'];

const EFFECTS = {
  /** repartido: el conjunto con el que se empieza */
  temple: {
    cabeza: { pow: 0.07 },
    torso: { armor: 0.08 },
    manos: { pow: 0.05 },
    cintura: { hp: 20 },
    pies: { sta: 12 },
    manto: { hp: 14, armor: 0.03 },
  },
  /** todo al golpe, poca defensa */
  furia: {
    cabeza: { pow: 0.09, crit: 0.03 },
    torso: { pow: 0.05, armor: 0.02 },
    manos: { pow: 0.08 },
    cintura: { hp: 8, crit: 0.03 },
    pies: { sta: 14 },
    manto: { pow: 0.04, crit: 0.04 },
  },
  /** aguante */
  muro: {
    cabeza: { hp: 24, armor: 0.03 },
    torso: { armor: 0.12 },
    manos: { pow: 0.03, armor: 0.03 },
    cintura: { hp: 36 },
    pies: { sta: 10, armor: 0.02 },
    manto: { hp: 20, armor: 0.04 },
  },
  /** recargas cortas y mucho aliento */
  presteza: {
    cabeza: { cd: 0.06, pow: 0.03 },
    torso: { armor: 0.05, cd: 0.03 },
    manos: { cd: 0.05, pow: 0.03 },
    cintura: { hp: 14, sta: 6 },
    pies: { sta: 24 },
    manto: { cd: 0.05, armor: 0.02 },
  },
};

const pct = (x) => String(Math.round(x * 1000) / 10).replace('.', ',');
const TEXT = {
  pow: (x) => `+${pct(x)} % de daño`,
  armor: (x) => `−${pct(x)} % de daño recibido`,
  hp: (x) => `+${x} de vida`,
  sta: (x) => `+${x} de aliento`,
  crit: (x) => `+${pct(x)} % de golpe certero`,
  cd: (x) => `recargas ${pct(x)} % más cortas`,
  kill: (x) => `cada muerte te cura un ${pct(x)} %`,
  pulse: (x) => `+${x} de pulso máximo`,
  dash: (x) => `esquivar cuesta un ${pct(x)} % menos`,
};

export const describe = (e) =>
  Object.entries(e)
    .map(([k, x]) => TEXT[k](x))
    .join(' y ');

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

/** Los tres conjuntos de cada campeón. El primero es GEAR. Se compran pieza a pieza y cada uno guarda las suyas. */
const set = (name, style, full, pieces) => ({ name, style, full, pieces });
const P = (cabeza, torso, manos, cintura, pies, manto) => ({
  cabeza,
  torso,
  manos,
  cintura,
  pies,
  manto,
});

export const SETS = {
  guerrero: [
    set('Señor del lobo', 'temple', { kill: 0.05 }, GEAR.guerrero),
    set(
      'Einherjar',
      'muro',
      { armor: 0.08 },
      P(
        'Yelmo alado de valquiria',
        'Loriga de Asgard',
        'Brazales de Gungnir',
        'Faldón del Valhalla',
        'Grebas del Bifröst',
        'Manto de los elegidos',
      ),
    ),
    set(
      'Ulfhednar',
      'furia',
      { crit: 0.12 },
      P(
        'Cabeza de Hati',
        'Correas del trance',
        'Vendas de sangre',
        'Faldellín de guerra',
        'Pieles de la jauría',
        'Lomo de Sköll',
      ),
    ),
  ],
  cazador: [
    set('Cacería Salvaje', 'temple', { dash: 0.2 }, GEAR.cazador),
    set(
      'Morrigan',
      'furia',
      { crit: 0.12 },
      P(
        'Corona de cuervos',
        'Corsé de la reina fantasma',
        'Guantes de Badb',
        'Falda de la batalla',
        'Botas de Macha',
        'Plumaje de Nemain',
      ),
    ),
    set(
      'Tuatha Dé Danann',
      'presteza',
      { pulse: 25 },
      P(
        'Astas de la cierva blanca',
        'Coraza de Nuada',
        'Brazales de plata viva',
        'Falda del lago',
        'Grebas de Lugh',
        'Capa de Manannán',
      ),
    ),
  ],
  sacerdote: [
    set('Heraldo de Ra', 'temple', { pulse: 20 }, GEAR.sacerdote),
    set(
      'Anubis',
      'muro',
      { kill: 0.06 },
      P(
        'Máscara del chacal',
        'Coraza del embalsamador',
        'Brazales del juicio',
        'Shenti de la Duat',
        'Grebas de la balanza',
        'Hombreras y manto del ocaso',
      ),
    ),
    set(
      'Sekhmet',
      'furia',
      { pow: 0.1 },
      P(
        'Nemes de la leona',
        'Escamas del sol airado',
        'Brazaletes de sangre',
        'Faldón del desierto rojo',
        'Sandalias de la plaga',
        'Plumas de fuego',
      ),
    ),
  ],
  brujo: [
    set('Espejo humeante', 'temple', { kill: 0.05 }, GEAR.brujo),
    set(
      'Guerrero jaguar',
      'furia',
      { crit: 0.12 },
      P(
        'Fauces del ocelotl',
        'Piel de Tepeyóllotl',
        'Garras de la noche',
        'Maxtlatl del monte',
        'Grebas del sol nocturno',
        'Lomo del jaguar',
      ),
    ),
    set(
      'Señor del Mictlán',
      'presteza',
      { cd: 0.1 },
      P(
        'Cráneo de Mictlantecuhtli',
        'Costillar de los muertos',
        'Huesos del antebrazo',
        'Faldón del noveno piso',
        'Tibias talladas',
        'Tilma de los búhos',
      ),
    ),
  ],
  picaro: [
    set('Kitsune', 'temple', { dash: 0.2 }, GEAR.picaro),
    set(
      'Oni',
      'muro',
      { pow: 0.1 },
      P(
        'Máscara de Shuten-dōji',
        'Dō de laca roja',
        'Kote del ogro',
        'Kusazuri de Rashōmon',
        'Suneate carmesí',
        'Melena y sode del oni',
      ),
    ),
    set(
      'Tengu',
      'presteza',
      { dash: 0.3 },
      P(
        'Máscara de Sōjōbō',
        'Suikan del monte Kurama',
        'Mangas del viento',
        'Hakama del yamabushi',
        'Geta de la cumbre',
        'Alas del tengu',
      ),
    ),
  ],
  mago: [
    set('Hécate', 'temple', { cd: 0.08 }, GEAR.mago),
    set(
      'Oráculo de Apolo',
      'furia',
      { pulse: 25 },
      P(
        'Corona de rayos',
        'Coraza de Delfos',
        'Brazaletes de la lira',
        'Quitón del oráculo',
        'Sandalias de Pitón',
        'Clámide carmesí',
      ),
    ),
    set(
      'Corte de Hades',
      'muro',
      { kill: 0.06 },
      P(
        'Corona de Dis',
        'Coraza de la Estigia',
        'Brazales de Caronte',
        'Peplo de Perséfone',
        'Grebas del Tártaro',
        'Manto de las sombras',
      ),
    ),
  ],
};

/** el elemento al que sirve cada traje */
const ELEMENTO = {
  guerrero: ['sombra', 'rayo', 'fuego'],
  cazador: ['hielo', 'sombra', 'luz'],
  sacerdote: ['luz', 'tierra', 'rayo'],
  brujo: ['sombra', 'tierra', 'hielo'],
  picaro: ['fuego', 'sombra', 'rayo'],
  mago: ['rayo', 'luz', 'hielo'],
};

for (const hero in SETS) {
  SETS[hero].forEach((s, n) => {
    s.el = ELEMENTO[hero][n];
  });
}

/** para quién es cada corte, en pocas palabras */
export const CORTE = {
  temple: 'Equilibrado',
  furia: 'Pegar más fuerte',
  muro: 'Aguantar',
  presteza: 'Recargar antes',
};

/** daño de su elemento que suma cada pieza, y lo que añade llevar dos */
export const ELEM_PIECE = 0.04;
export const ELEM_TWO = 0.08;

/** lo que despierta el traje completo, según su elemento */
export const PERK = {
  fuego: ['Pira', 'Quien muere por tu fuego estalla y quema a los que tenga cerca.'],
  hielo: ['Segunda piel', 'Cada habilidad de hielo te cubre con un escudo del 8 % de tu vida.'],
  rayo: ['Cadena', 'Tus golpes de rayo saltan a otro enemigo con el 35 % del daño.'],
  tierra: ['Arraigo', 'Tras usar tierra recibes un 20 % menos de daño durante 4 latidos.'],
  sombra: ['Cosecha', 'Quien muere por tu sombra te devuelve el 5 % de la vida.'],
  luz: ['Amanecer', 'Cada habilidad de luz te devuelve 10 de pulso.'],
};

/** lo que da una pieza de un traje, aparte del elemento */
export const pieceEffect = (hero, n, slot, forged = 0) => {
  const e = EFFECTS[SETS[hero][n].style][slot];

  if (!forged) {
    return e;
  }

  const o = {};

  for (const k in e) {
    const x = e[k] * (1 + forged * FORGE_STEP);
    o[k] = /hp|sta|pulse/.test(k) ? Math.round(x) : Math.round(x * 1000) / 1000;
  }

  return o;
};

/** el yunque: cada golpe sube lo que da la pieza. Tres como mucho */
export const FORGE_MAX = 3;
const FORGE_STEP = 0.2;
/** forja de una pieza: { t: golpes, el: elemento que se le puso } */
export const forgeOf = (forge, n, slot) => forge?.[n + slot] || { t: 0 };

const ZERO = {
  hp: 0,
  sta: 0,
  pow: 0,
  armor: 0,
  crit: 0,
  cd: 0,
  kill: 0,
  pulse: 0,
  dash: 0,
  elem: 0,
};

/**
 * Qué traje cubre cada hueco del cuerpo: primero el principal, y los otros dos rellenan lo que le falta,
 * empezando por el que tenga más piezas.
 * `pick`: lo que el jugador eligió a mano para un hueco.
 */
export function wornSlots(conj, closet, pick = {}) {
  const rest = [0, 1, 2]
    .filter((n) => n !== conj)
    .sort((a, b) => closet[b].length - closet[a].length || a - b);
  const w = {};

  for (const k in pick) {
    if (closet[pick[k]]?.includes(k)) {
      w[k] = pick[k];
    }
  }

  for (const n of [conj, ...rest]) {
    for (const k of closet[n]) {
      w[k] ??= n;
    }
  }

  return w;
}

/** suma de todo lo puesto. `elems`: daño de cada elemento; `four`: trajes con premio de cuatro; `perk`: elemento del traje completo */
export function gearBonus(hero, conj, closet, forge, pick) {
  const w = wornSlots(conj, closet, pick);
  const b = { ...ZERO, elems: {}, four: [], perk: null, worn: w };
  const add = (e) => {
    for (const k in e) {
      b[k] += e[k];
    }
  };

  SETS[hero].forEach((s, n) => {
    const found = GEAR_ORDER.filter((k) => w[k] === n);

    if (!found.length) {
      return;
    }

    for (const k of found) {
      const q = forgeOf(forge, n, k);
      const el = q.el || s.el;
      add(pieceEffect(hero, n, k, q.t));
      b.elems[el] = (b.elems[el] || 0) + ELEM_PIECE + q.t * 0.01;
    }

    if (found.length >= 2) {
      b.elems[s.el] = (b.elems[s.el] || 0) + ELEM_TWO;
    }

    if (found.length >= 4) {
      b.four.push(n);
    }

    if (found.length === GEAR_ORDER.length) {
      b.perk = s.el;
      add(s.full);
    }
  });

  // por mucho yunque que haya, algo del golpe siempre llega
  b.armor = Math.min(0.45, b.armor);
  b.elem = Object.values(b.elems).reduce((a, x) => a + x, 0);
  return b;
}

/** la siguiente pieza que falta, o null. Prefiere un hueco que ningún otro traje cubra */
export const nextGear = (found, taken = []) =>
  GEAR_ORDER.find((s) => !found.includes(s) && !taken.includes(s)) ??
  GEAR_ORDER.find((s) => !found.includes(s)) ??
  null;

/** pieza que toca comprar de un traje, contando lo que ya cubren los otros */
export const nextOf = (n, closet) =>
  nextGear(
    closet[n],
    closet.flatMap((L, i) => (i === n ? [] : L)),
  );
