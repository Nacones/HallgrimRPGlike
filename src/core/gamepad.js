// Controles USB y Bluetooth: lectura, perfiles por modelo, asistente de botones y vibración. No depende del resto del juego.

/** Orden de botones del estándar web. Todo el juego habla con estos nombres. */
export const BUTTONS = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'SEL',
  'START',
  'L3',
  'R3',
  'UP',
  'DOWN',
  'LEFT',
  'RIGHT',
];

/** Estado que lee el juego. `current` es el control en uso y `setup` abre su configuración (lo pone input.js). */
export const gamepad = {
  x: 0,
  y: 0,
  ax: 0,
  ay: 0,
  b: [],
  rep: 0,
  st: 0,
  rt: false,
  rb: false,
  lb: false,
  current: null,
  setup: null,
};

const button = (i) => ({ t: 'b', i });
const axis = (i, s = 1) => ({ t: 'a', i, s });
const hat = (i, d) => ({ t: 'h', i, d });

const STANDARD = {
  b: BUTTONS.map((_, i) => button(i)),
  lx: axis(0),
  ly: axis(1),
  rx: axis(2),
  ry: axis(3),
};

/** Fabricante y producto: Chrome escribe «(Vendor: 0810 Product: 0001)» y Firefox «0810-0001-Nombre». */
export function padIds(id) {
  const m =
    /vendor:\s*([0-9a-f]{4}).*product:\s*([0-9a-f]{4})/i.exec(id) ||
    /^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i.exec(id);
  return m ? [m[1], m[2]].map((v) => v.toLowerCase().padStart(4, '0')) : ['', ''];
}

export const isPlayStation = (id) =>
  padIds(id)[0] === '054c' || /playstation|dual ?shock|dual ?sense|\bps[2345]\b/i.test(id);

/** Nombre corto para enseñar en pantalla. */
export const padName = (id) =>
  id
    .replace(/\(.*$/, '')
    .replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, '')
    .trim() || 'Control USB';

/**
 * Perfil de partida. Si el navegador reconoce el control, es el estándar. Si no, el reparto más común de los
 * controles genéricos; lo que no coincida se corrige con el asistente.
 */
export function defaultProfile(pad) {
  if (pad.mapping === 'standard') {
    return STANDARD;
  }

  const [vendor] = padIds(pad.id);
  const n = pad.axes.length;
  const sonyOrder = isPlayStation(pad.id) || vendor === '046d'; // □ ✕ ○ △
  const [a, b, x, y] = sonyOrder ? [1, 2, 0, 3] : [2, 1, 3, 0]; // △ ○ ✕ □
  const [lb, rb, lt, rt] = vendor === '0810' ? [6, 7, 4, 5] : [4, 5, 6, 7];
  const cross =
    n >= 10
      ? [hat(9, 0), hat(9, 4), hat(9, 6), hat(9, 2)]
      : pad.buttons.length >= 16
        ? [12, 13, 14, 15].map(button)
        : n >= 8
          ? [axis(7, -1), axis(7), axis(6, -1), axis(6)]
          : [null, null, null, null];

  return {
    b: [...[a, b, x, y, lb, rb, lt, rt, 8, 9, 10, 11].map(button), ...cross],
    lx: axis(0),
    ly: axis(1),
    rx: n >= 4 ? axis(2) : null,
    ry: n >= 6 ? axis(5) : n >= 4 ? axis(3) : null,
  };
}

/** Cruceta comprimida en un eje: ocho posiciones de −1 a 1 y, en reposo, un valor fuera de rango. */
function hatPosition(v) {
  const k = (v + 1) * 3.5;
  const r = Math.round(k);
  return r >= 0 && r <= 7 && Math.abs(k - r) < 0.12 ? r : -1;
}

function pressed(pad, q) {
  if (!q) {
    return false;
  }

  if (q.t === 'b') {
    const b = pad.buttons[q.i];
    return !!b && (b.pressed || b.value > 0.5);
  }

  const v = pad.axes[q.i] ?? 0;

  if (q.t === 'a') {
    return v * q.s > 0.5;
  }

  const p = hatPosition(v);
  return p >= 0 && Math.min((p - q.d + 8) % 8, (q.d - p + 8) % 8) <= 1;
}

const along = (pad, q) => {
  const v = q ? (pad.axes[q.i] ?? 0) * q.s : 0;
  return Math.abs(v) > 1.01 ? 0 : v;
};

/** Zona muerta circular: por debajo de `dead` no hay movimiento y desde ahí crece sin saltos. */
export function applyDeadZone(x, y, dead) {
  const l = Math.hypot(x, y);

  if (l < dead) {
    return [0, 0];
  }

  const k = Math.min(1, (l - dead) / (0.94 - dead)) / l;
  return [x * k, y * k];
}

/** Traduce el control a botones estándar y dos sticks con el eje vertical hacia arriba. */
export function readPad(pad, profile, dead = 0.2) {
  const [lx, ly] = applyDeadZone(along(pad, profile.lx), -along(pad, profile.ly), dead);
  const [rx, ry] = applyDeadZone(along(pad, profile.rx), -along(pad, profile.ry), dead);
  const b = profile.b.map((q) => pressed(pad, q));
  return { b, lx, ly, rx, ry, active: b.includes(true) || !!(lx || ly || rx || ry) };
}

// ───── asistente: pide cada botón y anota qué señal llega

/** [qué se guarda, qué se pide, tipo de señal] */
export const SETUP_STEPS = [
  ['A', 'Pulsa el botón de abajo', 'b'],
  ['B', 'Pulsa el botón de la derecha', 'b'],
  ['X', 'Pulsa el botón de la izquierda', 'b'],
  ['Y', 'Pulsa el botón de arriba', 'b'],
  ['LB', 'Pulsa el botón superior izquierdo', 'b'],
  ['RB', 'Pulsa el botón superior derecho', 'b'],
  ['LT', 'Aprieta el gatillo izquierdo', 'b'],
  ['RT', 'Aprieta el gatillo derecho', 'b'],
  ['SEL', 'Pulsa Select', 'b'],
  ['START', 'Pulsa Start', 'b'],
  ['UP', 'Cruceta hacia arriba', 'b'],
  ['DOWN', 'Cruceta hacia abajo', 'b'],
  ['LEFT', 'Cruceta hacia la izquierda', 'b'],
  ['RIGHT', 'Cruceta hacia la derecha', 'b'],
  ['lx', 'Mueve el stick izquierdo a la derecha', 'a'],
  ['ly', 'Mueve el stick izquierdo hacia abajo', 'a'],
  ['rx', 'Mueve el stick derecho a la derecha', 'a'],
  ['ry', 'Mueve el stick derecho hacia abajo', 'a'],
  ['R3', 'Hunde el stick derecho', 'b'],
];

const SETUP_WAIT = 12; // segundos antes de pasar al siguiente
const SETTLE = 0.15;

export function createSetup() {
  const profile = { b: BUTTONS.map(() => null), lx: null, ly: null, rx: null, ry: null };
  let i = 0;
  let rest = null;
  let calm = 0;
  let t = 0;
  let held = 0;

  const next = (signal) => {
    const [id] = SETUP_STEPS[i];

    if (id in profile) {
      profile[id] = signal;
    } else {
      profile.b[BUTTONS.indexOf(id)] = signal;
    }

    i++;
    rest = null;
    calm = t = held = 0;
  };

  const movedAxis = (pad, hats) => {
    let best = null;
    let most = 0.5;
    pad.axes.forEach((v, k) => {
      const from = rest[k] ?? 0;

      if (Math.abs(from) > 1.01) {
        const p = hatPosition(v);

        if (hats && p >= 0) {
          best = hat(k, p);
          most = 9;
        }
      } else if (Math.abs(v - from) > most && Math.abs(v) <= 1.01) {
        most = Math.abs(v - from);
        best = axis(k, Math.sign(v - from));
      }
    });
    return best;
  };

  return {
    profile,
    get index() {
      return i;
    },
    get done() {
      return i >= SETUP_STEPS.length;
    },
    /** cuánto falta para saltar este paso, de 1 a 0 */
    get left() {
      return 1 - t / SETUP_WAIT;
    },
    skip: () => i < SETUP_STEPS.length && next(null),
    step(pad, dt) {
      if (i >= SETUP_STEPS.length) {
        return;
      }

      const b = pad.buttons.findIndex((q) => q.pressed || q.value > 0.5);

      // antes de pedir nada, todo suelto y quieto: esa es la posición de reposo
      if (!rest) {
        const quiet =
          b < 0 && (!this.last || pad.axes.every((v, k) => Math.abs(v - this.last[k]) < 0.06));
        calm = quiet ? calm + dt : 0;
        this.last = [...pad.axes];

        if (calm > SETTLE) {
          rest = this.last;
        }

        return;
      }

      t += dt;

      if (SETUP_STEPS[i][2] === 'b' && b >= 0) {
        return next(button(b));
      }

      const a = movedAxis(pad, SETUP_STEPS[i][2] === 'b');
      held = a ? held + dt : 0;

      // algunos gatillos mandan botón y eje: se espera un instante por si llega el botón
      if (a && held > SETTLE) {
        return next(a);
      }

      if (t > SETUP_WAIT) {
        next(null);
      }
    },
  };
}

// ───── perfiles guardados

const STORE = 'hallgrim_control';
let saved = null;

function profiles() {
  if (!saved) {
    try {
      saved = JSON.parse(localStorage.getItem(STORE)) || {};
    } catch {
      saved = {};
    }
  }

  return saved;
}

const defaults = new Map();

export function profileOf(pad) {
  const own = profiles()[pad.id];

  if (own?.b?.length === BUTTONS.length) {
    return own;
  }

  const key = pad.id + pad.mapping;

  if (!defaults.has(key)) {
    defaults.set(key, defaultProfile(pad));
  }

  return defaults.get(key);
}

export const hasProfile = (pad) => pad.mapping === 'standard' || !!profiles()[pad.id];

/** Guarda el reparto de botones de un modelo; sin perfil, vuelve al de fábrica. */
export function saveProfile(id, profile) {
  if (profile) {
    profiles()[id] = profile;
  } else {
    delete profiles()[id];
  }

  try {
    localStorage.setItem(STORE, JSON.stringify(saved));
  } catch {
    /* modo privado: vale para esta sesión */
  }
}

// ───── vibración

let rumbleEnd = 0;
let rumbleForce = 0;

/** Vibra con fuerza de 0 a 1. Un golpe flojo no corta a uno fuerte que sigue sonando. */
export function rumble(force) {
  const motor = gamepad.current?.vibrationActuator;

  if (!motor?.playEffect || force < 0.05) {
    return;
  }

  const now = performance.now();

  if (now < rumbleEnd && force < rumbleForce * 1.25) {
    return;
  }

  const f = Math.min(1, force);
  const duration = 70 + f * 240;
  rumbleForce = f;
  rumbleEnd = now + duration * 0.7;
  motor
    .playEffect('dual-rumble', {
      duration,
      strongMagnitude: f * f,
      weakMagnitude: Math.min(1, f * 1.2),
    })
    ?.catch?.(() => {});
}
