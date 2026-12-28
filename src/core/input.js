// Teclado, mouse y control. Traduce la entrada a órdenes.
import { CFG, HERO_IDS, options, slotByCode } from './config.js';
import { aim, aimPoint, game, keys, menuState, mouse, player } from './state.js';
import { vec3 } from './math.js';
import { ndc, plane, ray, tmpS } from './scratch.js';
import { audio, camera, canvas } from './engine.js';
import {
  createSetup,
  gamepad,
  hasProfile,
  isPlayStation,
  padName,
  profileOf,
  readPad,
  saveProfile,
} from './gamepad.js';
import { endTrails } from '../combat/actions.js';
import { requestCommand } from '../combat/commands.js';
import { nearestToAim } from '../combat/targeting.js';
import { restartGame } from './session.js';
import { clearAll, pick, spawnGroup } from '../enemies/spawner.js';
import { switchHero } from '../player/hero-switch.js';
import { ui } from '../ui/interface.js';

const synth = (code) => {
  const T = document.body;
  T.dispatchEvent(
    new KeyboardEvent('keydown', {
      code,
      key: code,
      bubbles: true,
      cancelable: true,
    }),
  );
  T.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true }));
};

/** El control que se está usando: sigue siendo el mismo hasta que otro dé señales. */
function activePad(dead) {
  let pads = [];

  try {
    pads = navigator.getGamepads?.() || [];
  } catch {
    /* la página que contiene el juego no deja usar controles */
  }

  let same = null;
  let other = null;
  let first = null;

  for (const pad of pads) {
    if (!pad?.connected || pad.buttons.length < 4) {
      continue;
    }

    const found = { pad, read: readPad(pad, profileOf(pad), dead) };
    first ??= found;

    if (pad.index === gamepad.current?.index) {
      same = found;
    } else if (found.read.active) {
      other ??= found;
    }
  }

  return same && (same.read.active || !other) ? same : other || first;
}

/** Suelta lo que el control tenga apretado: al abrir un menú o al desconectarse. */
function releaseHeld() {
  if (gamepad.rb) {
    mouse.l = gamepad.rb = false;
  }

  if (gamepad.rt) {
    mouse.r = gamepad.rt = false;
  }

  if (gamepad.lb) {
    keys.ShiftLeft = gamepad.lb = false;
  }
}

function paintPadStyle() {
  const v = options.padIconos;
  document.documentElement.classList.toggle(
    'ps',
    v === 'playstation' || (v === 'auto' && !!gamepad.current && isPlayStation(gamepad.current.id)),
  );
}

let setup = null;
let setupPad = null;

function pollSetup(pad, rdt) {
  if (setupPad !== pad.id) {
    return;
  }

  setup.step(pad, rdt);

  if (setup.done) {
    saveProfile(setupPad, setup.profile);
    setup = null;
    gamepad.b = Array(16).fill(true); // que el último botón no elija nada en el menú
    ui.menu.back();
    ui.toast('Botones guardados', 2600);
    return;
  }

  ui.menu.paintSetup(setup, padName(pad.id));
}

gamepad.setup = (action) => {
  if (action === 'estilo') {
    return paintPadStyle();
  }

  if (action === 'saltar') {
    return setup?.skip();
  }

  if (action === 'cancelar') {
    setup = null;
    return;
  }

  const pad = gamepad.current;

  if (!pad) {
    return ui.toast('Conecta el control y pulsa cualquiera de sus botones', 3200);
  }

  if (action === 'fabrica') {
    saveProfile(pad.id, null);
    return ui.toast('Botones de fábrica', 2200);
  }

  setup = createSetup();
  setupPad = pad.id;
  ui.menu.show('mapear');
  ui.menu.paintSetup(setup, padName(pad.id));
};

export function pollGamepad(rdt) {
  const found = activePad(0.08 + options.padZona * 0.4);

  if (!found) {
    gamepad.x = gamepad.y = gamepad.ax = gamepad.ay = 0;
    return;
  }

  if (found.pad.id !== gamepad.current?.id) {
    gamepad.b = [];
    gamepad.current = found.pad;
    paintPadStyle();
  }

  gamepad.current = found.pad;

  if (setup) {
    return pollSetup(found.pad, rdt);
  }

  const { b: B, lx, ly, rx, ry, active } = found.read;
  gamepad.ax = rx;
  gamepad.ay = ry;
  const pr = (i) => B[i] && !gamepad.b[i];

  if (active && !ui.menu.pad) {
    ui.menu.setPad(true);
    unlockAudioLater();
  }

  const M = ui.menu;

  if (M.open || ui.guideOpen || game.panels?.open) {
    releaseHeld();
    gamepad.x = gamepad.y = 0;
    const d = pr(12) ? 'up' : pr(13) ? 'down' : pr(14) ? 'left' : pr(15) ? 'right' : 0;
    const st =
      Math.abs(ly) > 0.5
        ? ly > 0
          ? 'up'
          : 'down'
        : Math.abs(lx) > 0.5
          ? lx > 0
            ? 'right'
            : 'left'
          : 0;
    // la cruceta y el stick repiten si se dejan apretados
    const held = st || (B[12] ? 'up' : B[13] ? 'down' : B[14] ? 'left' : B[15] ? 'right' : 0);
    gamepad.rep -= rdt;
    const mv = d || (held && gamepad.rep <= 0 ? held : 0);

    if (mv) {
      gamepad.rep = !d && gamepad.st === held ? 0.13 : 0.34;
    }

    if (!held) {
      gamepad.rep = 0;
    }

    gamepad.st = held;

    if (M.open && !ui.guideOpen) {
      if (mv) {
        M.nav(mv);
      }

      if (pr(0)) {
        M.nav('ok');
      }

      if (pr(1)) {
        M.nav('back');
      }

      if (pr(4)) {
        M.nav('prev');
      }

      if (pr(5)) {
        M.nav('next');
      }

      if (pr(9)) {
        if (M.id === 'pausa') {
          M.resume();
        } else {
          M.nav('ok');
        }
      }
    } else {
      if (pr(1) || pr(9)) {
        synth('Escape');
      }

      if (pr(4)) {
        synth('KeyQ');
      }

      if (pr(5)) {
        synth('KeyE');
      }

      if (ui.guideOpen) {
        const v = ry || ly || (B[12] ? 1 : B[13] ? -1 : 0);

        if (v) {
          ui.scrollGuide(-v * rdt * 1100);
        }
      } else if (game.panels?.open) {
        if (mv) {
          game.panels.nav(mv);
        }

        if (pr(0)) {
          game.panels.nav('ok');
        }

        if (pr(2)) {
          game.panels.nav('alt');
        }

        if (ry) {
          game.panels.scroll(-ry * rdt * 1100);
        }
      }
    }

    gamepad.b = B;
    return;
  }

  gamepad.x = lx;
  gamepad.y = ly;

  if (!game.started) {
    gamepad.b = B;
    return;
  }

  if (pr(5)) {
    if (!game.titan?.click(0)) {
      mouse.l = true;
      gamepad.rb = true;
      requestCommand('light');
    }
  }

  if (!B[5] && gamepad.rb) {
    mouse.l = gamepad.rb = false;
  }

  if (pr(7) && !game.titan?.click(2)) {
    mouse.r = true;
    gamepad.rt = true;
    requestCommand('heavyStart');
  }

  if (!B[7] && gamepad.rt) {
    mouse.r = gamepad.rt = false;
  }

  if (pr(4)) {
    keys.ShiftLeft = true;
    gamepad.lb = true;

    if (!player.cine) {
      guard();
    }
  }

  if (!B[4] && gamepad.lb) {
    keys.ShiftLeft = gamepad.lb = false;
  }

  const L = B[6];

  // en una prueba de reflejos vale cualquiera de los cuatro botones
  if (game.duel?.reflejos) {
    ['KeyS', 'KeyD', 'KeyA', 'KeyW'].forEach((code, i) => {
      if (pr(i)) {
        game.duel.key({ code });
      }
    });
    gamepad.b = B;
    return;
  }

  if (game.titan?.reflejos) {
    if (pr(0) || pr(1) || pr(2) || pr(3)) {
      game.titan.key({ code: 'Pad' });
    }

    gamepad.b = B;
    return;
  }

  if (!player.cine) {
    if (pr(2)) {
      requestCommand(slotByCode(game.heroId, L ? 'KeyF' : 'KeyQ'));
    }

    if (pr(3)) {
      requestCommand(slotByCode(game.heroId, L ? 'KeyC' : 'KeyE'));
    }

    if (pr(1)) {
      requestCommand(slotByCode(game.heroId, L ? 'KeyV' : 'KeyR'));
    }

    if (pr(10)) {
      requestCommand(L ? 'instante' : 'ult');
    }
  }

  if (pr(0)) {
    synth('Space');
  }

  if (L && game.duel) {
    for (const [i, code] of [
      [14, 'Digit2'],
      [12, 'Digit3'],
      [15, 'Digit4'],
    ]) {
      if (pr(i)) {
        game.duel.key({ code });
        gamepad.b = B;
        return;
      }
    }
  }

  if (pr(12)) {
    synth(L ? 'KeyN' : 'KeyX');
  }

  if (pr(13)) {
    synth('Digit1');
  }

  if (pr(14)) {
    synth('KeyT');
  }

  if (pr(15)) {
    synth(L ? 'KeyI' : 'KeyM');
  }

  if (pr(8)) {
    synth(game.run?.leccion?.on ? 'KeyL' : 'KeyG');
  }

  if (pr(11)) {
    synth('KeyH');
  }

  if (pr(9)) {
    synth('Escape');
  }

  gamepad.b = B;
}

const padAim = vec3(0, 0, 1);

/** Los navegadores no dejan sonar nada hasta que hay un clic o una tecla: el control no cuenta. */
let audioAsked = false;

function unlockAudioLater() {
  if (audioAsked || navigator.userActivation?.hasBeenActive !== false) {
    return;
  }

  audioAsked = true;
  ui.toast('Haz un clic en el juego para activar el sonido', 5000);
  const unlock = () => {
    audio.unlock();
    removeEventListener('pointerdown', unlock, true);
    removeEventListener('keydown', unlock, true);
  };
  addEventListener('pointerdown', unlock, true);
  addEventListener('keydown', unlock, true);
}

addEventListener('gamepadconnected', (e) => {
  const pad = e.gamepad;

  if (pad.buttons.length < 4) {
    return;
  }

  ui.toast(
    hasProfile(pad)
      ? `${padName(pad.id)} conectado`
      : 'Control USB conectado. Si algún botón no cuadra: Opciones, Control, Configurar botones',
    hasProfile(pad) ? 2600 : 6000,
  );
});

addEventListener('gamepaddisconnected', (e) => {
  if (e.gamepad.index !== gamepad.current?.index) {
    return;
  }

  const using = ui.menu.pad;
  gamepad.current = null;
  gamepad.b = [];
  releaseHeld();

  if (setup) {
    ui.menu.back();
  }

  if (using) {
    ui.menu.setPad(false);

    if (game.started && !game.panels?.open && !ui.guideOpen) {
      ui.pause();
    }

    ui.toast('Se desconectó el control', 3500);
  }
});

export function updateAim() {
  if (ui.menu.pad) {
    const own = gamepad.ax || gamepad.ay; // el stick derecho manda sobre el movimiento
    const x = own ? gamepad.ax : gamepad.x;
    const y = own ? gamepad.ay : gamepad.y;

    if (x || y) {
      padAim.set(x - y, 0, -x - y).normalize();
    }

    aim.copy(padAim);
    // Sin mouse no hay puntería fina: se fija al enemigo que quede hacia donde apuntas.
    const cone = own ? 0.35 : x || y ? 0.8 : Math.PI;
    const foe = options.padAyuda ? nearestToAim(own ? 17 : 12, cone, padAim) : null;

    if (foe) {
      aimPoint.set(foe.pos.x, 0, foe.pos.z);
      tmpS.set(aimPoint.x - player.pos.x, 0, aimPoint.z - player.pos.z);

      if (tmpS.lengthSq() > 0.04) {
        aim.copy(tmpS.normalize());
      }
    } else {
      aimPoint.copy(player.pos).addScaledVector(aim, 6.5);
    }

    return;
  }

  ndc.set((mouse.x / innerWidth) * 2 - 1, -(mouse.y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);

  if (ray.ray.intersectPlane(plane, aimPoint)) {
    tmpS.set(aimPoint.x - player.pos.x, 0, aimPoint.z - player.pos.z);

    if (tmpS.lengthSq() > 0.04) {
      aim.copy(tmpS.normalize());
    }
  }
}

addEventListener('keydown', (e) => {
  // `synth` imita teclas con el control: solo una tecla de verdad cambia las indicaciones
  if (e.isTrusted) {
    ui.menu.setPad(false);
  }

  if (e.target.matches?.('input,select,textarea') && e.code !== 'Tab') {
    return;
  }

  if (e.code === 'Tab') {
    e.preventDefault();
    return;
  }

  if (/^(Space|Arrow)/.test(e.code)) {
    e.preventDefault();
  }

  if (e.repeat || e.ctrlKey || e.metaKey) {
    return;
  }

  keys[e.code] = true;

  if (!game.started) {
    if (menuState.libro) {
      game.panels.key(e);
    }

    return;
  }

  if (game.duel?.key(e) || game.titan?.key(e)) {
    return;
  }

  if (game.panels?.key(e)) {
    return;
  }

  const slot = slotByCode(game.heroId, e.code);

  if (slot) {
    if (e.code === 'KeyR' && !player.alive) {
      if (game.deathDelay <= 0) {
        restartGame();
      }

      return;
    }

    return requestCommand(slot);
  }

  const d = /^Digit(\d)$/.exec(e.code)?.[1];

  const field = game.run?.dev?.kind === 'campo';

  // en el campo de pruebas los números invocan, pero 1 sigue siendo la poción
  if (d && game.run?.active && !(field && !(d >= 1 && d <= 6))) {
    return;
  }

  if (d >= 1 && d <= 6) {
    return switchHero(HERO_IDS[d - 1]);
  }

  if (d === '7') {
    return spawnGroup(pick(['melee', 'melee', 'archer', 'huskarl']), 1, ui.spawnElement);
  }

  if (d === '8') {
    return spawnGroup(pick(['berserker', 'brute', 'nigromante']), 1, ui.spawnElement);
  }

  if (d === '9') {
    return spawnGroup(
      pick(['jarl', 'coloso', 'reina', 'heraldo', 'legendario', 'anomalia']),
      1,
      ui.spawnElement,
    );
  }

  if (d === '0') {
    return clearAll();
  }

  if (e.code === 'KeyB') {
    return requestCommand('instante');
  }

  if (e.code === 'KeyN') {
    return requestCommand('llamada');
  }

  if (e.code === 'KeyZ') {
    return requestCommand('ult');
  }

  if (e.code === 'Space') {
    return requestCommand('dash');
  }

  if (e.code.startsWith('Shift')) {
    guard();
  }
});

function guard() {
  if ((game.heroId === 'guerrero' && !player.shield) || !player.alive) {
    return;
  }

  {
    const a = player.act;

    if (
      !a ||
      a.name === 'parry' ||
      (!a.lock && !a.rush && a.name !== 'dash' && (a.fired || a.t < a.ht * 0.6 || a.charge))
    ) {
      if (a && a.name !== 'parry') {
        game.hero.stop(0.05);
        player.act = null;
        endTrails();
      }

      if (game.time - game.lastParryAt > 0.32) {
        player.parryT = CFG.parryWindow;
        game.lastParryAt = game.time;
        const h = game.hero;
        h.setShieldGlow?.(1);
        setTimeout(() => {
          if (!player.act?.rush) {
            h.setShieldGlow?.(0);
          }
        }, 180);
      }
    }
  }
}

addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

addEventListener('blur', () => {
  for (const k in keys) {
    keys[k] = false;
  }

  mouse.l = mouse.r = false;
});

addEventListener('pointermove', (e) => {
  if (ui.menu.pad && Math.abs(e.movementX) + Math.abs(e.movementY) > 5) {
    ui.menu.setPad(false);
  }

  mouse.x = e.clientX;
  mouse.y = e.clientY;
});

addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('mousedown', (e) => {
  e.preventDefault();
  canvas.focus();

  if (game.titan?.click(e.button)) {
    return;
  }

  if (e.button === 0) {
    mouse.l = true;
    requestCommand('light');
  }

  if (e.button === 2) {
    mouse.r = true;
    requestCommand('heavyStart');
  }
});

addEventListener('mouseup', (e) => {
  if (e.button === 0) {
    mouse.l = false;
  }

  if (e.button === 2) {
    mouse.r = false;
  }
});

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();

    if (game.started && Math.abs(e.deltaY) > 4) {
      switchHero(HERO_IDS[(HERO_IDS.indexOf(game.heroId) + (e.deltaY > 0 ? 1 : 5)) % 6]);
    }
  },
  { passive: false },
);
