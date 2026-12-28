// Lo que queda entre partidas: los recuerdos, los nueve cuencos de La mesa larga y los juramentos.

const KEY = 'hallgrim_mesa';

/** tres hileras; en cada una se llena primero el cuenco de arriba */
export const BOWLS = [
  { id: 'vida', row: 'Cuerpo', cost: 20, name: 'Pan de ayer', tip: '+10 de vida' },
  { id: 'frasco', row: 'Cuerpo', cost: 45, name: 'Otra jarra', tip: 'Empiezas con un frasco más' },
  {
    id: 'aguante',
    row: 'Cuerpo',
    cost: 80,
    name: 'Mala hierba',
    tip: 'Una vez por tierra, el golpe que te mataría te deja en pie',
  },
  {
    id: 'vista',
    row: 'Suerte',
    cost: 15,
    name: 'Ojo prestado',
    tip: 'Cada puerta enseña también los premios que hay detrás de la siguiente',
  },
  {
    id: 'cambio',
    row: 'Suerte',
    cost: 40,
    name: 'Mano rápida',
    tip: 'Una vez por tierra cambias los premios de las puertas',
  },
  {
    id: 'mostrador',
    row: 'Suerte',
    cost: 60,
    name: 'Buen cliente',
    tip: 'El usurero enseña una reliquia más',
  },
  {
    id: 'reliquias1',
    row: 'Memoria',
    cost: 25,
    name: 'Cosas olvidadas',
    tip: 'Pueden aparecer tres reliquias nuevas',
  },
  {
    id: 'juramentos',
    row: 'Memoria',
    cost: 30,
    name: 'La palabra dada',
    tip: 'Puedes jurar antes de salir: partidas más duras, más recuerdos',
  },
  {
    id: 'reliquias2',
    row: 'Memoria',
    cost: 70,
    name: 'Cosas robadas',
    tip: 'Pueden aparecer otras tres reliquias',
  },
];

export const ROWS = ['Cuerpo', 'Suerte', 'Memoria'];

export const OATHS = {
  sinpan: { name: 'Sin pan', tip: 'Los frascos curan la mitad', more: 0.1 },
  marcas: { name: 'Dos marcas', tip: 'Los enemigos marcados llevan dos marcas', more: 0.15 },
  hora: {
    name: 'Hora corta',
    tip: 'Cada acometida cuenta los latidos: si tardas, llegan refuerzos',
    more: 0.15,
  },
  precio: { name: 'Precio injusto', tip: 'La tienda cobra un tercio más', more: 0.1 },
  dioses: {
    name: 'Dioses despiertos',
    tip: 'Los jefes aguantan un 20 % más y pegan un 25 % más',
    more: 0.25,
  },
  velas: {
    name: 'Tres velas',
    tip: 'A la tercera caída la partida termina y la mitad de tus recuerdos se queda allí. Podrás volver por ellos',
    more: 0.25,
  },
};

/** recuerdos que deja cada cosa vencida */
export const WORTH = { sala: 1, rey: 4, jefe: 4, dios: 5, anomalia: 15, vharos: 25, morghat: 25 };

/** reliquias que no salen hasta llenar su cuenco */
export const LOCKED = {
  vela: 'reliquias1',
  costura: 'reliquias1',
  clavo: 'reliquias1',
  sorbo: 'reliquias2',
  diezmo: 'reliquias2',
  obolo: 'reliquias2',
};

/** quién cayó la última vez, qué llevaba y cuánto guarda. Se descarta si algo no cuadra */
const cleanFall = (f) =>
  f && f.cls && f.n > 0 && Array.isArray(f.ropa) && Array.isArray(f.owned)
    ? {
        cls: String(f.cls),
        id: String(f.id),
        act: [2, 3].includes(f.act) ? f.act : 1,
        at: +f.at || 0,
        conj: [0, 1, 2].includes(f.conj) ? f.conj : 0,
        ropa: f.ropa,
        owned: f.owned,
        fuerza: Math.min(1.8, Math.max(1, +f.fuerza || 1)),
        n: +f.n,
      }
    : null;

const clean = (s) => ({
  n: Math.max(0, +s?.n || 0),
  total: Math.max(0, +s?.total || 0),
  bowls: (Array.isArray(s?.bowls) ? s.bowls : []).filter((id) => BOWLS.some((b) => b.id === id)),
  oaths: (Array.isArray(s?.oaths) ? s.oaths : []).filter((id) => OATHS[id]),
  fall: cleanFall(s?.fall),
});

export function createMemories(store = globalThis.localStorage) {
  let s;

  try {
    s = clean(JSON.parse(store.getItem(KEY)));
  } catch {
    s = clean(null);
  }

  const save = () => {
    try {
      store.setItem(KEY, JSON.stringify(s));
    } catch {}
  };

  const M = {
    /** los que se pueden gastar, enteros */
    get n() {
      return Math.floor(s.n + 1e-6);
    },
    get total() {
      return Math.floor(s.total + 1e-6);
    },
    get bowls() {
      return [...s.bowls];
    },
    get oaths() {
      return [...s.oaths];
    },
    has: (id) => s.bowls.includes(id),
    /** el siguiente cuenco vacío de una hilera */
    next: (row) => BOWLS.find((b) => b.row === row && !s.bowls.includes(b.id)) || null,
    canFill(id) {
      const b = BOWLS.find((q) => q.id === id);
      return !!b && M.next(b.row) === b && M.n >= b.cost;
    },
    fill(id) {
      if (!M.canFill(id)) {
        return false;
      }

      s.n -= BOWLS.find((q) => q.id === id).cost;
      s.bowls.push(id);
      save();
      return true;
    },
    swear(id) {
      if (!OATHS[id] || !M.has('juramentos')) {
        return false;
      }

      s.oaths = s.oaths.includes(id) ? s.oaths.filter((q) => q !== id) : [...s.oaths, id];
      save();
      return true;
    },
    /** guarda lo ganado; los juramentos lo aumentan. Devuelve lo que se sumó */
    earn(n, oaths = []) {
      const k = n * bonusOf(oaths);
      s.n += k;
      s.total += k;
      save();
      return k;
    },
    get fall() {
      return s.fall && { ...s.fall };
    },
    /** la partida se perdió: la mitad de lo ganado se queda allí. Una caída nueva borra la anterior */
    drop(rec, won) {
      const n = Math.min(s.n, won / 2);
      s.fall = cleanFall({ ...rec, n });

      if (s.fall) {
        s.n -= n;
      }

      save();
      return s.fall ? n : 0;
    },
    /** vencida la copia, vuelve lo que guardaba */
    recover() {
      const n = s.fall?.n || 0;
      s.n += n;
      s.fall = null;
      save();
      return n;
    },
  };
  return M;
}

export const bonusOf = (oaths) => oaths.reduce((a, id) => a + (OATHS[id]?.more || 0), 1);

/**
 * ¿La caída espera en esta sala? Vale la misma altura del camino, por si esta vez se toma la otra rama,
 * y la primera sala de pelea que venga después si cayó donde no hay sitio para otro duelo.
 */
export const fallsHere = (f, d) =>
  !!f && !!d.waves && (d.act ?? 1) === f.act && (d.at?.[1] ?? 0) >= f.at;

/** altura donde esperará: la de la sala, o la de la última sala de pelea antes de ella */
export function fallSpot(rooms, id) {
  const act = rooms[id].act ?? 1;
  const at = rooms[id].at?.[1] ?? 0;
  const L = Object.values(rooms)
    .filter((d) => d.waves && (d.act ?? 1) === act)
    .map((d) => d.at[1]);
  const before = L.filter((n) => n <= at);
  return { act, at: before.length ? Math.max(...before) : Math.min(...L) };
}

/** reliquias que todavía pueden salir en esta partida */
export const relicPool = (all, owned, bowls) =>
  all.filter((id) => !owned[id] && (!LOCKED[id] || bowls.includes(LOCKED[id])));
