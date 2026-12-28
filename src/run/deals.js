// Tratos con precio: los encargos del Usurero y la balanza de Egipto. Solo cuentas; quien pinta y cobra es run.js.

/** promesa que se cumple antes de la próxima tienda. `ok(hechos)` dice si va bien; `need`, cuánto hay que juntar */
export const ERRANDS = {
  sobrio: {
    name: 'Boca cerrada',
    tip: 'Llega a la próxima tienda sin beber un frasco',
    pay: 65,
    fine: 35,
    max: 0,
    count: 'frasco',
  },
  entero: {
    name: 'En pie',
    tip: 'Llega a la próxima tienda sin caer ni una vez',
    pay: 50,
    fine: 35,
    max: 0,
    count: 'caida',
  },
  mezcla: {
    name: 'Dos cosas a la vez',
    tip: 'Haz estallar dos elementos 14 veces antes de la próxima tienda',
    pay: 60,
    fine: 30,
    need: 14,
    count: 'mezcla',
  },
  filo: {
    name: 'Por un pelo',
    tip: 'Desvía o esquiva en el último instante 10 veces antes de la próxima tienda',
    pay: 60,
    fine: 30,
    need: 10,
    count: 'filo',
  },
};

/** ¿está cumplido con lo hecho hasta ahora? */
export const errandDone = (id, n) => {
  const q = ERRANDS[id];
  return q.need ? n >= q.need : n <= q.max;
};

/** cuánto falta, en palabras cortas */
export const errandState = (id, n) => {
  const q = ERRANDS[id];

  if (q.need) {
    return n >= q.need ? 'cumplido' : `${n} de ${q.need}`;
  }

  return n > q.max ? 'roto' : 'va bien';
};

/** dos encargos por tienda. Los que piden estallidos solo salen si ya se puede mezclar */
export function offerErrands(roll, elements) {
  return Object.keys(ERRANDS)
    .filter((id) => id !== 'mezcla' || elements > 1)
    .map((id) => [roll(id), id])
    .sort((a, b) => a[0] - b[0])
    .slice(0, 2)
    .map((x) => x[1]);
}

// ── la balanza: en Egipto cada frasco pesa, y el corazón llega al juicio con ese peso
export const LOAD_MAX = 8;
/** la balanza presta oro a cambio de peso, una vez por tienda */
export const DEBT = { gold: 70, load: 2 };
export const addLoad = (n, k) => Math.max(0, Math.min(LOAD_MAX, n + k));
/** cómo llega Vharos según el peso: [vida, daño]. Con el corazón limpio, la balanza está de tu lado */
export const verdict = (load) => (load ? [1 + load * 0.045, 1 + load * 0.035] : [0.92, 0.95]);
