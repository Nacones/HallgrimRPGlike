// Los moradores de Annwn se descargan aparte, antes de que hagan falta. Cada guardián, una sala antes.
import { registerFoe } from './enemy.js';
import { registerBoss } from './spawner.js';
import { loadDecor } from '../world/decor/pieces.js';

/** los que se pueden invocar en el campo de pruebas */
export const ANNWN_TYPES = ['ahogado', 'fatuo', 'druida', 'sabueso', 'gorro', 'banshee'];

let loading = null;

export function loadAnnwn() {
  loading ??= Promise.all([
    import('./foes/annwn.js'),
    import('./foes/annwn-beasts.js'),
    loadDecor('annwn'),
  ]).then(async ([m, b]) => {
    await b.loadBeasts();

    for (const foe of m.ANNWN_FOES) {
      registerFoe(foe);
    }

    registerBoss('fatuo', b.createWisp);
    registerBoss('sabueso', b.createHound);
  });
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

const GUARDIANS = {
  dullahan: () => import('./gods/dullahan.js'),
  uisge: () => import('./gods/uisge.js'),
  crom: () => import('./gods/crom.js'),
  cernunnos: () => import('./gods/cernunnos.js'),
  morrigan: () => import('./gods/morrigan.js'),
  balor: () => import('./gods/balor.js'),
  morghat: () => import('./gods/morghat.js'),
};
const loads = {};
const ready = {};

export function loadGuardian(id) {
  loads[id] ??= loadAnnwn()
    .then(GUARDIANS[id])
    .then(async (m) => {
      await m.load();
      registerBoss(id, m.create);
      ready[id] = true;
    });
  loads[id].catch(() => {
    delete loads[id];
  });
  return loads[id];
}

export const guardianReady = (id) => !id || !!ready[id];
