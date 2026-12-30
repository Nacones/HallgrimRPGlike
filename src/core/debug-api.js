// Acceso global para la consola y las pruebas.
import { mud } from '../run/mud.js';
import { updateDressingRoom } from './dressing-room.js';
import { favors } from '../combat/favors.js';
import { vec3 } from './math.js';
import { CFG, options, CHOICES } from './config.js';
import { applyOption, setQuality } from './quality.js';
import {
  aimPoint,
  cooldowns,
  enemies,
  game,
  keys,
  menuState,
  mouse,
  player,
  projectiles,
  talents,
  tasks,
  timers,
  zones,
} from './state.js';
import { audio, camera, fighters, fx, post, renderer, room, scene } from './engine.js';
import { abilityKit } from '../combat/ability-kit.js';
import { commands, requestCommand } from '../combat/commands.js';
import { damageEnemy } from '../combat/damage.js';
import { parryEffects, perfectDodge, receiveHit } from '../combat/defense.js';
import { REACTIONS } from '../combat/elements.js';
import { addRune } from '../combat/passives.js';
import { addPulse, damageShell, pulseCost } from '../combat/pulse.js';
import { triggerReaction } from '../combat/reactions.js';
import { danceOfShadows } from '../combat/clones.js';
import { chargeBond } from '../combat/summons.js';
import { BASIC, SKILLS } from '../combat/skills.js';
import { setMark } from '../combat/statuses.js';
import { cameraDirector } from './camera.js';
import { guide } from '../enemies/shared/guide.js';
import { gamepad } from './gamepad.js';
import { step } from './loop.js';
import { restartGame, returnToMenu, startGame } from './session.js';
import { loadEgypt } from '../enemies/egypt.js';
import { enemyContext } from '../enemies/enemy-context.js';
import { clearAll, spawnAt, spawnGroup } from '../enemies/spawner.js';
import { switchHero } from '../player/hero-switch.js';
import { wearSet } from '../player/wardrobe.js';
import { ui } from '../ui/interface.js';
import { ROOMS } from '../world/dungeon-rooms.js';

/** API de depuración: la usan la consola del navegador y las pruebas de tests/e2e. */
export function exposeDebugApi() {
  window.__game = {
    mud,
    loadEgypt,
    bondTest: chargeBond,
    favors,
    clonesTest: danceOfShadows,
    RUN_coste: (sl) => pulseCost(sl, talents[game.heroId][sl].el),
    CAM: cameraDirector,
    guide,
    ROOMS,
    narr: game.narrator,
    ctxAudio: audio,
    V: vec3,
    get titan() {
      return game.titan;
    },
    get RUN() {
      return game.run;
    },
    get panels() {
      return game.panels;
    },
    get stage() {
      return game.stage;
    },
    TAL: talents,
    SKILLS,
    BASIC,
    CFG,
    PARRYFX: parryEffects,
    perfect: perfectDodge,
    rune: addRune,
    P: player,
    G: abilityKit,
    enemies,
    shots: projectiles,
    zones,
    tasks,
    timers,
    opts: options,
    CHOICES,
    applyOption,
    setQuality,
    step,
    post,
    renderer,
    scene,
    camera,
    fighters,
    get hero() {
      return game.hero;
    },
    get cls() {
      return game.heroId;
    },
    CMD: commands,
    want: requestCommand,
    swap: switchHero,
    wear: wearSet,
    keys,
    mouse,
    PAD: gamepad,
    MENU: menuState,
    toMenu: returnToMenu,
    aimPt: aimPoint,
    spawnAt,
    spawnN: spawnGroup,
    start: startGame,
    restart: restartGame,
    clearAll,
    cds: cooldowns,
    ui,
    fx,
    room,
    ctx: enemyContext,
    hurt: damageEnemy,
    setMark,
    react: triggerReaction,
    REACTIONS,
    incoming: receiveHit,
    parryNow() {
      player.parryT = CFG.parryWindow;
    },
    rompe: damageShell,
    pulso: addPulse,
    costeDe: pulseCost,
    resetSwap() {
      game.swapCooldown = 0;
    },
    sim(n, dt = 1 / 60) {
      for (let i = 0; i < n; i++) {
        step(dt);
      }
    },
    draw() {
      updateDressingRoom(1 / 60);
      post.openSky(!!game.titan?.rift.g.visible);
      post.render(1 / 60);
    },
  };
}
