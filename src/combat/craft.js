// El oficio del campeón en juego: qué rango lleva en cada uno de sus dones.
import { game } from '../core/state.js';
import { OFICIO } from './talent-tree.js';

export const oficio = (k) => game.run?.rango?.(game.heroId, OFICIO, k) || 0;
