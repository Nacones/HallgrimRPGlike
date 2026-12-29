// Los moradores de la arena pesan lo suyo: se descargan aparte, antes de que hagan falta. Cada guardián, una sala antes.
import { registerFoe } from './enemy.js';
import { registerBoss } from './spawner.js';
import { setPieces } from '../world/egypt-pieces.js';
import { loadDecor } from '../world/decor/pieces.js';

/** los que se pueden invocar en el campo de pruebas */
export const EGYPT_TYPES = ['neit', 'ra', 'osiris', 'thot', 'bastet', 'anubis', 'hijo', 'faraon'];

let loading = null;

export function loadEgypt() {
  loading ??= Promise.all([
    import('./foes/duat.js'),
    import('../data/egipto-piezas.js'),
    loadDecor('arena'),
  ]).then(([m, p]) => {
    setPieces(p.PIEZAS);

    for (const foe of m.EGYPT_FOES) {
      registerFoe(foe);
    }
  });
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

const GODS = {
  jepri: () =>
    Promise.all([
      import('./gods/jepri.js'),
      import('./gods/scarab.js').then(async (s) => {
        await s.loadScarab();
        registerBoss('escarabajo', s.createScarab);
      }),
    ]).then(([m]) => m),
  sobek: () => import('./gods/sobek.js'),
  serket: () => import('./gods/serket.js'),
  apofis: () => import('./gods/apofis.js'),
  vharos: () => import('./gods/vharos.js'),
};
const gods = {};
const ready = {};

/** descarga un guardián con su cuerpo y sus texturas */
export function loadGod(id) {
  gods[id] ??= loadEgypt()
    .then(GODS[id])
    .then(async (m) => {
      await m.load();
      registerBoss(id, m.create);
      ready[id] = true;
    });
  gods[id].catch(() => {
    delete gods[id];
  });
  return gods[id];
}

export const godReady = (id) => !id || !!ready[id];
