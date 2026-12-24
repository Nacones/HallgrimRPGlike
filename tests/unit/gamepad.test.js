import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BUTTONS,
  SETUP_STEPS,
  createSetup,
  defaultProfile,
  padIds,
  padName,
  readPad,
} from '../../src/core/gamepad.js';

const make = (id, buttons, axes, mapping = '') => ({
  id,
  mapping,
  axes: [...axes],
  buttons: Array.from({ length: buttons }, () => ({ pressed: false, value: 0 })),
});

const NEUTRAL = 9 / 7; // valor de la cruceta en reposo
const GENERIC = 'USB Gamepad (Vendor: 0079 Product: 0006)';
const generic = () => make(GENERIC, 12, [0, 0, 0, 0, 0, 0, 0, 0, 0, NEUTRAL]);
const press = (pad, i, on = true) => {
  pad.buttons[i] = { pressed: on, value: on ? 1 : 0 };
};
const down = (read) => BUTTONS.filter((_, i) => read.b[i]);

test('reconoce fabricante y nombre en Chrome y en Firefox', () => {
  assert.deepEqual(padIds(GENERIC), ['0079', '0006']);
  assert.deepEqual(padIds('810-1-Twin USB Joystick'), ['0810', '0001']);
  assert.equal(padName(GENERIC), 'USB Gamepad');
  assert.equal(padName('810-1-Twin USB Joystick'), 'Twin USB Joystick');
});

test('un control reconocido por el navegador se lee tal cual', () => {
  const pad = make('Xbox 360 Controller', 17, [0.9, -0.9, 0, 0], 'standard');
  press(pad, 0);
  press(pad, 12);
  const read = readPad(pad, defaultProfile(pad));

  assert.deepEqual(down(read), ['A', 'UP']);
  assert.ok(read.lx > 0.6 && read.ly > 0.6, 'el eje vertical va hacia arriba');
});

test('un control en reposo no da señales, ni con la cruceta sin informar', () => {
  const pad = generic();
  assert.equal(readPad(pad, defaultProfile(pad)).active, false);
  pad.axes[9] = 0;
  assert.equal(readPad(pad, defaultProfile(pad)).active, false);
  pad.axes[0] = 0.12;
  assert.equal(readPad(pad, defaultProfile(pad)).active, false);
});

test('la cruceta de los controles genéricos da las ocho direcciones', () => {
  const pad = generic();
  const profile = defaultProfile(pad);
  const expected = [
    ['UP'],
    ['UP', 'RIGHT'],
    ['RIGHT'],
    ['DOWN', 'RIGHT'],
    ['DOWN'],
    ['DOWN', 'LEFT'],
    ['LEFT'],
    ['UP', 'LEFT'],
  ];

  expected.forEach((names, k) => {
    pad.axes[9] = (k * 2) / 7 - 1;
    assert.deepEqual(down(readPad(pad, profile)), names);
  });
});

/** Un control raro: botones en otro orden, gatillos en ejes que descansan en −1 y cruceta en un eje. */
test('el asistente aprende un control con los botones cambiados', () => {
  const pad = make('Raro', 12, [0, 0, 0, -1, -1, 0, NEUTRAL]);
  const setup = createSetup();
  const rest = [...pad.axes];
  const actions = {
    A: () => press(pad, 7),
    B: () => press(pad, 3),
    X: () => press(pad, 5),
    Y: () => press(pad, 0),
    LB: () => press(pad, 1),
    RB: () => press(pad, 2),
    LT: () => (pad.axes[3] = 1),
    RT: () => (pad.axes[4] = 1),
    SEL: () => press(pad, 10),
    START: () => press(pad, 11),
    UP: () => (pad.axes[6] = -1),
    DOWN: () => (pad.axes[6] = 1 / 7),
    LEFT: () => (pad.axes[6] = 5 / 7),
    RIGHT: () => (pad.axes[6] = -3 / 7),
    lx: () => (pad.axes[1] = 1),
    ly: () => (pad.axes[0] = -1), // eje invertido
    rx: () => (pad.axes[5] = 1),
    ry: () => (pad.axes[2] = 1),
  };
  const release = () => {
    pad.buttons.forEach((_, i) => press(pad, i, false));
    pad.axes.splice(0, 7, ...rest);
  };
  const run = (seconds) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      setup.step(pad, 1 / 60);
    }
  };

  for (const [id] of SETUP_STEPS) {
    run(0.4);
    actions[id]?.();
    run(0.3);
    release();
  }

  run(13); // R3 no existe: se salta solo
  assert.ok(setup.done);
  assert.equal(setup.profile.b[BUTTONS.indexOf('R3')], null);

  for (const id of BUTTONS.filter((n) => actions[n])) {
    actions[id]();
    assert.deepEqual(down(readPad(pad, setup.profile)), [id]);
    release();
  }

  actions.lx();
  actions.ly();
  const read = readPad(pad, setup.profile);
  assert.ok(read.lx > 0.6 && read.ly < -0.6);
});
