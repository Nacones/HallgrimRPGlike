// Reglas de los dones: seis ramas (una por habilidad) y el oficio del campeón. Aquí se dice qué cuesta, qué pide y qué da cada uno.
// run/run.js guarda los puntos, skill-commands.js aplica los de las ramas y ui/gifts.js los dibuja.

export const RANGO = { p: 3, r: 3, v: 3, b: 3, a: 3, c: 3 };
/** lo que suma cada rango */
export const PASO = { p: 0.08, r: 0.06, v: 0.04, b: 0.05, a: 0.05 };
/** daño de más por conocer las dos variantes de una habilidad */
export const MAESTRIA = 0.1;
/** el tercer rango de cualquier don espera a la segunda tierra */
export const NIVEL_TERCERO = 8;

/** remate de cada rama: se activa al usar esa habilidad */
export const REMATE = {
  fuego: ['Rescoldo', 'Después de usarla pegas un 15 % más durante 4 latidos.'],
  hielo: ['Escarcha', 'Al usarla te cubre un escudo del 10 % de tu vida.'],
  rayo: ['Compás', 'Al usarla, tus otras recargas bajan 1 latido.'],
  tierra: ['Raíz honda', 'Al usarla recuperas el 6 % de tu vida.'],
  sombra: ['Hueco', 'Al usarla desapareces durante 1 latido.'],
  luz: ['Tregua', 'Al usarla recuperas todo el aliento y el 5 % de tu vida.'],
};

/** clave de la rama del oficio */
export const OFICIO = 'of';
const pct = (x) => Math.round(x * 100);

/** lo que cambia en cada campeón: su pasiva (`c`, por rango) y el remate de su oficio (`m`) */
export const OFICIOS = {
  guerrero: {
    c: [
      'Piel curtida',
      (n) => `Con la Furia llena recibes un ${25 - n * 5} % más de daño, en vez de un 25 %.`,
    ],
    m: ['Rabia larga', 'La Furia tarda 7 latidos en enfriarse, en vez de 4.'],
  },
  cazador: {
    c: ['Ojo de halcón', (n) => `Tienes un ${n * 3} % más de golpe certero.`],
    m: ['Sexta flecha', 'En tu carcaj cabe una flecha más.'],
  },
  sacerdote: {
    c: ['Fe honda', (n) => `Tus golpes te dan un ${25 + n * 3} % del daño como escudo.`],
    m: ['Vela guardada', 'La esquiva perfecta enciende una vela más.'],
  },
  brujo: {
    c: ['Sed honda', (n) => `Tus golpes de cerca te curan un ${15 + n * 2} % del daño.`],
    m: ['Sangre barata', 'Pagar un don con sangre te cuesta una cuarta parte menos.'],
  },
  picaro: {
    c: ['Veneno espeso', (n) => `Tu veneno hace un ${n * 8} % más de daño.`],
    m: ['Diez gotas', 'Tu veneno se acumula hasta 10 veces, en vez de 8.'],
  },
  mago: {
    c: ['Runa viva', (n) => `Con tres runas, tu habilidad hace un ${n * 6} % más de daño.`],
    m: ['Runa terca', 'Los golpes que recibes ya no apagan tus runas.'],
  },
};

const COMUNES = {
  v: ['Cuerpo', (n) => `Tienes un ${pct(PASO.v * n)} % más de vida.`],
  b: ['Brazo', (n) => `Tus golpes básicos hacen un ${pct(PASO.b * n)} % más de daño.`],
  a: ['Aliento', (n) => `Esquivar cuesta un ${pct(PASO.a * n)} % menos de aliento.`],
};

/** [nombre, texto(rango)] de un don del oficio */
export const oficioDe = (hero, k) => {
  const [name, text] = COMUNES[k] || OFICIOS[hero][k];
  return [name, typeof text === 'function' ? text : () => text];
};

export const nudos = ['1', '2', 'p', 'el', 'r', 'm'];
export const nudosOficio = ['v', 'b', 'a', 'c', 'm'];
export const nudosDe = (s) => (s === OFICIO ? nudosOficio : nudos);

/** dones que hay que llevar puestos antes en la misma rama */
export const pide = { 1: 0, 2: 0, p: 1, el: 0, r: 1, m: 5 };
const pideOficio = { v: 0, b: 0, a: 1, c: 1, m: 6 };
export const pideDe = (s, k) => (s === OFICIO ? pideOficio : pide)[k];

export const topeDe = (k) => RANGO[k] || 1;
export const gastado = (u, s) => nudosDe(s).reduce((a, k) => a + (+u[s + k] || 0), 0);
/** dones que caben en una rama */
export const cabenEn = (s) => nudosDe(s).reduce((a, k) => a + topeDe(k), 0);

/** qué impide aprender el siguiente rango: '' si nada, 'tope', 'rama' o 'nivel' */
export function traba(u, s, k, lvl = Infinity) {
  const n = +u[s + k] || 0;

  if (n >= topeDe(k)) {
    return 'tope';
  }

  if (gastado(u, s) < pideDe(s, k)) {
    return 'rama';
  }

  return n >= 2 && lvl < NIVEL_TERCERO ? 'nivel' : '';
}

/** los dones que abren cada rama: sin uno de ellos no se sostienen los de debajo */
const abren = (s) => (s === OFICIO ? ['v', 'b'] : ['1', '2', 'el']);

/** ¿siguen cumpliéndose los requisitos de la rama? (para devolver un don suelto) */
export const valida = (u, s) => {
  const n = (k) => +u[s + k] || 0;
  const base = abren(s).reduce((a, k) => a + n(k), 0);
  const medio = nudosDe(s).some((k) => pideDe(s, k) === 1 && n(k));
  return !(medio && !base) && !(n('m') && gastado(u, s) - 1 < pideDe(s, 'm'));
};
