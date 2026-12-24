// Teclado, ratón y mando. Traduce la entrada a órdenes.
import { CFG, HERO_IDS, SLOT_BY_CODE } from './config.js';
import { aim, aimPoint, game, keys, menuState, mouse, player } from './state.js';
import { ndc, plane, ray, tmpS } from './scratch.js';
import { camera, canvas } from './engine.js';
import { endTrails } from '../combat/actions.js';
import { requestCommand } from '../combat/commands.js';
import { restartGame } from './session.js';
import { clearAll, pick, spawnGroup } from '../enemies/spawner.js';
import { switchHero } from '../player/hero-switch.js';
import { ui } from '../ui/interface.js';

export const gamepad = {
  x: 0,
  y: 0,
  ax: 0,
  ay: 0,
  b: [],
  rep: 0,
  rt: false,
  rb: false,
};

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

export function pollGamepad(rdt) {
  let g = null;

  try {
    g = [...(navigator.getGamepads?.() || [])].find(
      (q) => q && q.connected && q.buttons.length >= 12,
    );
  } catch {}

  if (!g) {
    gamepad.x = gamepad.y = gamepad.ax = gamepad.ay = 0;
    return;
  }

  const dz = (x, y) => {
    const l = Math.hypot(x, y);

    if (l < 0.24) {
      return [0, 0];
    }

    const k = Math.min(1, (l - 0.24) / 0.7) / l;
    return [x * k, y * k];
  };

  const [lx, ly] = dz(g.axes[0] || 0, -(g.axes[1] || 0));
  [gamepad.ax, gamepad.ay] = dz(g.axes[2] || 0, -(g.axes[3] || 0));
  const B = g.buttons.map((b) => b.pressed || b.value > 0.5);
  const pr = (i) => B[i] && !gamepad.b[i];

  if (B.some(Boolean) || lx || ly || gamepad.ax || gamepad.ay) {
    ui.menu.setPad(true);
  }

  const M = ui.menu;

  if (M.open || ui.guideOpen || game.panels?.open) {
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
    gamepad.rep -= rdt;
    const mv = d || (st && gamepad.rep <= 0 ? st : 0);

    if (st && gamepad.rep <= 0) {
      gamepad.rep = gamepad.st === st ? 0.13 : 0.34;
    }

    if (!st) {
      gamepad.rep = 0;
    }

    gamepad.st = st;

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

      if (mv && game.panels?.open) {
        game.panels.nav?.(mv);
      }

      if (pr(0) && game.panels?.open) {
        game.panels.nav?.('ok');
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

  if (!player.cine) {
    if (pr(2)) {
      requestCommand(L ? 'tierra' : 'fuego');
    }

    if (pr(3)) {
      requestCommand(L ? 'sombra' : 'hielo');
    }

    if (pr(1)) {
      requestCommand(L ? 'luz' : 'rayo');
    }
  }

  if (pr(0)) {
    synth('Space');
  }

  if (pr(12)) {
    synth('KeyX');
  }

  if (pr(13)) {
    synth('Digit1');
  }

  if (pr(14)) {
    synth('KeyT');
  }

  if (pr(15)) {
    synth('KeyM');
  }

  if (pr(8)) {
    synth('KeyG');
  }

  if (pr(9)) {
    synth('Escape');
  }

  gamepad.b = B;
}

export function updateAim() {
  if (ui.menu.pad) {
    const x = gamepad.ax || gamepad.x;
    const y = gamepad.ay || gamepad.y;

    if (x || y) {
      aim.set(x - y, 0, -x - y).normalize();
    }

    aimPoint.copy(player.pos).addScaledVector(aim, 6.5);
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

  if (game.titan?.key(e)) {
    return;
  }

  if (game.panels?.key(e)) {
    return;
  }

  if (SLOT_BY_CODE[e.code]) {
    if (e.code === 'KeyR' && !player.alive) {
      if (game.deathDelay <= 0) {
        restartGame();
      }

      return;
    }

    return requestCommand(SLOT_BY_CODE[e.code]);
  }

  const d = /^Digit(\d)$/.exec(e.code)?.[1];

  if (d && game.run?.active) {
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
