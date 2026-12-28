// Reglas de las cinco barras: cómo se llenan y qué se compra. Sin escena, para poder probarlas.
import { game, player } from '../core/state.js';

export const ULT_COST = 240;

export const ULTS = {
  guerrero: {
    name: 'El Muro de Escudos',
    bar: 'Furia',
    how: 'Pega sin parar; si te alejas, se enfría',
    desc: 'Ocho escudos de luz se alzan a tu lado y avanzan empujando todo a su paso. Al final estallan. Te da 70 de escudo.',
    el: 'luz',
    color: 0xffd98c,
    clip: 'sk_luz',
  },
  cazador: {
    name: 'La Última Flecha',
    bar: 'Rastro',
    how: 'Hiere a enemigos distintos',
    desc: 'Marca hasta doce enemigos y una sola flecha los cruza en orden. Si son pocos, vuelve sobre ellos.',
    el: 'luz',
    color: 0xffe9a8,
    clip: 'sk_luz',
  },
  brujo: {
    name: 'Cobro',
    bar: 'Deuda',
    how: 'Paga con sangre y usa tus habilidades',
    desc: 'Toda la vida que pagaste vuelve como un estallido a tu alrededor, y una parte te cura.',
    el: 'sombra',
    color: 0xc02840,
    clip: 'sk_sombra',
  },
  picaro: {
    name: 'Nadie Estuvo Aquí',
    bar: 'Olvido',
    how: 'Envenena y esquiva en el último instante',
    desc: 'Seis latidos sin que te vean. Al volver, cada enemigo que heriste en ese tiempo recibe de golpe otro tajo certero.',
    el: 'sombra',
    color: 0x9a5cff,
    clip: 'sk_sombra',
  },
  mago: {
    name: 'La Que Faltaba',
    bar: 'Constelación',
    how: 'Enciende runas y gástalas',
    desc: 'Cae una estrella donde apuntas y se queda latiendo cinco latidos: cada pulso hiere y frena.',
    el: 'luz',
    color: 0x9fdcff,
    clip: 'sk_luz',
  },
};

/** por muy rápido que se pegue, la barra tarda al menos unos cuarenta latidos de pelea en llenarse */
const FLOW = 2.5;
const BURST = 14;
let room = BURST;

export function feed(n) {
  if (!ULTS[game.heroId] || (game.run?.active && !game.run.definitiva)) {
    return 0;
  }

  const k = Math.min(n, room, 100 - (player.alma || 0));

  if (k > 0) {
    room -= k;
    player.alma = (player.alma || 0) + k;
  }

  return Math.max(0, k);
}

/** pasa el tiempo; `near`: hay alguien cerca con quien pelear */
export function coolSoul(dt, near) {
  room = Math.min(BURST, room + FLOW * dt);

  if (game.heroId === 'guerrero' && !near && player.alma > 0 && player.alma < 100) {
    player.alma = Math.max(0, player.alma - 2.5 * dt);
  }
}

/** un golpe del campeón acaba de herir */
export function soulHit(e, o) {
  const id = game.heroId;

  if (o.dot || o.shared) {
    return;
  }

  if (id === 'guerrero') {
    feed(o.heavy ? 3.4 : 2.4);
  } else if (id === 'cazador') {
    // solo cuenta entero quien no llevaba rastro
    feed(e._rastro > game.time ? 1.4 : 6);
    e._rastro = game.time + 4;
  } else if (id === 'picaro') {
    feed(e._pt > game.time ? 2 : 3);
  } else if (id === 'brujo') {
    feed(0.9);
  } else if (id === 'mago') {
    feed(0.5);
  }
}

/** el brujo pagó con su vida */
export function soulPaid(n) {
  if (game.heroId === 'brujo') {
    player.deuda = Math.min(260, (player.deuda || 0) + n);
    feed(n * 0.7);
  }
}

export const soulRune = (n) => game.heroId === 'mago' && feed(n * 4.5);
export const soulCast = () => game.heroId === 'brujo' && feed(6);
export const soulDodge = () => game.heroId === 'picaro' && feed(12);
