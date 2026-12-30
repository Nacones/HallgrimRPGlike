// Crea la interfaz y conecta sus botones con el juego.
import { DOUBLES, HERO_IDS, HERO_LABELS, options, slotKey, slotsOf } from '../core/config.js';
import { faceId, game, menuState } from '../core/state.js';
import { audio } from '../core/engine.js';
import { REACTIONS } from '../combat/elements.js';
import { BASIC, PARRY, PASSIVE, SKILLS } from '../combat/skills.js';
import { ULTS } from '../combat/ultimate-rules.js';
import { applyOption } from '../core/quality.js';
import { restartGame, returnToMenu, startGame } from '../core/session.js';
import { loadFoes } from '../enemies/visitors.js';
import { clearAll, spawnGroup } from '../enemies/spawner.js';
import { setHero, switchHero } from '../player/hero-switch.js';
import { gamepad } from '../core/gamepad.js';
import { createUI } from './hud.js';

export const ui = createUI(options, {
  onSpawn: (t, n, el) =>
    game.run?.active && game.run.dev?.kind !== 'campo'
      ? ui.toast('Aquí abajo no puedes invocar a nadie')
      : loadFoes(t).then(() => spawnGroup(t, n, el)),
  onClear: () => (game.run?.active && game.run.dev?.kind !== 'campo') || clearAll(),
  onRestart: restartGame,
  onStart: (id, m) => startGame(id, m),
  onClass: switchHero,
  onResume() {},
  onOption(k, v) {
    options[k] = v;
    applyOption(k, v);
  },
  onMenu: (id) => {
    menuState.v = id;
  },
  onPreview(id) {
    if (menuState.on && id !== faceId()) {
      setHero(id);

      if (game.hero.anim.clips.swap) {
        game.hero.play('swap');
      }
    }
  },
  onUnlock() {
    audio.unlock();
    audio.ambient(true);
  },
  onLibro() {
    menuState.libro = true;
    game.panels.libro(() => {
      menuState.libro = false;
      ui.menu.show('principal');
    });
  },
  onControl: (a) => gamepad.setup?.(a),
  onPanel: (k) =>
    ({
      t: game.panels.talents,
      i: game.panels.equipment,
      m: game.panels.map,
      y: game.panels.workshop,
    })[k](),
  onNextPhase: () => game.run.taller.nextPhase(),
  onQuit: () => returnToMenu(),
});

ui.onMove = () => audio.play('ui_click', { vol: 0.35, pitch: 1.5 });

ui.onClick = () => audio.play('ui_click');

/** ficha de un campeón para los menús */
const sheet = (id, face = id, label = HERO_LABELS[id], arma = BASIC[id].arma) => ({
  id: face,
  rules: id,
  label: label[0],
  title: label[1],
  hero: label[1],
  passive: PASSIVE[id],
  arma,
  stat: BASIC[id].stat,
  skills: slotsOf(id)
    .map((e) => ({
      id: e,
      element: e,
      key: slotKey(id, e),
      name: SKILLS[id][e].name,
      desc: SKILLS[id][e].desc,
      cd: SKILLS[id][e].cd,
      tag: SKILLS[id][e].ult
        ? 'Definitiva'
        : SKILLS[id][e].vigil
          ? `${SKILLS[id][e].vigil / 10} velas`
          : '',
    }))
    .concat(
      ULTS[id]
        ? [
            {
              id: 'ult',
              element: ULTS[id].el,
              key: 'Z',
              name: ULTS[id].name,
              desc: ULTS[id].desc,
              cd: 0,
              tag: `Definitiva · ${ULTS[id].bar}`,
            },
          ]
        : [],
    ),
});

ui.defineClasses([
  ...HERO_IDS.map((id) => sheet(id)),
  ...Object.entries(DOUBLES).map(([id, d]) => sheet(d.of, id, d.label, d.weapon)),
]);

ui.setGuide({
  parry: PARRY,
  chart: [
    'Cada elemento hace ×1.6 al siguiente: Fuego → Hielo → Tierra → Rayo → Fuego.',
    'Sombra y Luz se hacen ×1.6 entre sí.',
    'Al revés, o contra su mismo elemento, hacen ×0.6.',
  ],
  reactions: REACTIONS,
});

ui.setClass(faceId());
