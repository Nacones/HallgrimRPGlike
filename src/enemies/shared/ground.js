// Golpes al suelo: de cada ataque, uno solo castiga. Lo demás es eco: se ve tenue, casi no duele y no derriba.

/** parte del daño que conserva un eco */
export const ECO = 0.18;
/** hasta cuándo, en segundos, lo que sigue a un golpe fuerte cuenta como eco suyo */
const COLA = 2.2;

/** apunta que este enemigo acaba de dar su golpe fuerte */
export const strongBlow = (e, now) => {
  e._fuerte = now;
};

/** ¿esta onda es la fuerte del ataque? Solo si no hubo otro golpe fuerte hace un momento */
const isStrongWave = (e, now) => {
  const since = now - (e._fuerte ?? -99);
  return since < 0 || since >= COLA;
};

/** ajusta una onda según le toque ser la fuerte o un eco. `fuerte` (sí o no) lo decide a mano */
export function tuneWave(e, o, now) {
  const strong = o.fuerte ?? isStrongWave(e, now);

  strongBlow(e, now);

  if (!strong) {
    return { ...o, soft: true, dmg: Math.max(3, o.dmg * ECO), heavy: false, marks: 0 };
  }

  // la fuerte sale un poco más lenta y con huecos más anchos: hay que verla venir
  return {
    ...o,
    soft: false,
    speed: o.r1 > o.r0 ? o.speed * 0.85 : o.speed,
    gaps: o.gaps.map(([a, w]) => [a, w * 1.2]),
  };
}

/** golpe de una serie: solo el que toca castiga, los demás marcan el ritmo */
export const only = (strong, dmg) => ({ dmg: strong ? dmg : dmg * ECO, heavy: strong });

/** un impacto ancho y pesado es el golpe fuerte del ataque */
export const marksBlow = (o) =>
  o.shape === 'circle' && !o.onda && o.heavy !== false && (o.r || 0) >= 1.8;
