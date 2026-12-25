// Los moradores de la arena pesan lo suyo: se descargan aparte, antes de que hagan falta.
import { registerFoe } from './enemy.js';
import { registerBoss } from './spawner.js';
import { setPieces } from '../world/egypt-pieces.js';

let loading = null;

export function loadEgypt() {
  loading ??= Promise.all([
    import('./foes/egipto.js'),
    import('../data/egipto-piezas.js'),
    import('./foes/vharos.js').then(async (v) => {
      await v.loadVharos();
      registerBoss('vharos', v.createVharos);
    }),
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
