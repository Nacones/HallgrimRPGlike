// Postura: lo que aguanta el héroe de pie. Un golpe fuerte la parte por la mitad; el segundo lo tumba.
/** postura entera */
export const POSTURE = 100;
/** lo que quita un golpe fuerte, y lo que quita algo que cae del cielo */
export const POSTURE_HIT = { heavy: 55, sky: 22 };
/** segundos sin golpes hasta que empieza a volver, y cuánto vuelve por segundo */
const REST = 2.6;
const BACK = 24;

/** descuenta un golpe. Devuelve true si el héroe cae */
export function hitPosture(p, sky) {
  p.posture = Math.max(0, p.posture - (sky ? POSTURE_HIT.sky : POSTURE_HIT.heavy));
  p.postureT = REST;
  return p.posture <= 0;
}

/** al levantarse vuelve entera; de pie, se recupera sola */
export function stepPosture(p, dt) {
  if (p.act?.name === 'knock') {
    p.posture = POSTURE;
    p.postureT = 0;
    return;
  }

  p.postureT = Math.max(0, p.postureT - dt);

  if (!p.postureT) {
    p.posture = Math.min(POSTURE, p.posture + BACK * dt);
  }
}
