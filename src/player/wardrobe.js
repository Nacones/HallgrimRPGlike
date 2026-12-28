// Conjuntos de equipo: cada uno es otro modelo del mismo campeón, con la misma piel, animaciones y armas a juego.
import { game } from '../core/state.js';
import { fighters, scene } from '../core/engine.js';
import { wireHero } from '../combat/actions.js';
import { loadChampion } from '../characters/champion-assets.js';
import { createFighter } from '../characters/fighter.js';
import { HEROES } from '../characters/heroes/index.js';
import { setHero } from './hero-switch.js';

/** campeón → conjunto → peleador ya montado */
const made = Object.fromEntries(Object.entries(fighters).map(([id, f]) => [id, [f]]));
let request = 0;

function change(id, f) {
  if (fighters[id] === f) {
    return;
  }

  const old = fighters[id];
  fighters[id] = f;

  if (game.heroId === id) {
    const { x, y, z } = old.root.position;
    setHero(id);
    game.hero.root.position.set(x, y, z);
    old.shrinkTextures?.();
  } else {
    f.setVisible(old.root.visible);
    old.setVisible(false);
  }
}

/** viste al campeón con su conjunto `n` (0, 1 o 2). Mientras se descarga sigue con el que lleva. */
export async function wearSet(id, n, done) {
  const mine = ++request;

  if (made[id][n]) {
    change(id, made[id][n]);
    done?.();
    return;
  }

  try {
    const f = createFighter(scene, HEROES[id], await loadChampion(`${id}_${n + 1}`));
    f.setVisible(false);
    await f.loadTextures();
    wireHero(f);
    made[id][n] = f;

    if (mine === request) {
      change(id, f);
      done?.();
    }
  } catch (e) {
    console.warn('conjunto', id, n, e.message);
  }
}

let mix = 0;

/**
 * Viste al campeón pieza a pieza: `worn` dice de qué traje sale cada hueco. Lo del traje principal se ve ya;
 * lo prestado de otro aparece en cuanto se descarga.
 */
export function wearMixed(id, slots, worn, conj) {
  const mine = ++mix;
  const f = fighters[id];
  const lent = slots.filter((s) => (worn[s] ?? conj) !== conj);

  if (!lent.length) {
    f.setOutfit(slots);
    return;
  }

  const name = (n) => (n ? `${id}_${n + 1}` : id);
  Promise.all(lent.map((s) => loadChampion(name(worn[s])))).then(
    (L) => {
      if (mine === mix && fighters[id] === f) {
        f.setOutfit(slots, Object.fromEntries(lent.map((s, i) => [s, L[i]])));
      }
    },
    (e) => console.warn('mezcla', id, e.message),
  );
}

/** descarga con calma los conjuntos que se pueden conseguir pronto, para que cambiar sea inmediato */
export function preloadSet(id, n) {
  loadChampion(`${id}_${n + 1}`).catch(() => {});
}
