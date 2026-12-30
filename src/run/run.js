// Partida de mazmorra: mapa, encuentros, niveles, oro, talentos, tienda, puntos de control y mecánicas de los jefes con la sala.
import { game } from '../core/state.js';
import { giveShell, shieldEl } from '../combat/pulse.js';
import { resetBond } from '../combat/summons.js';
import { FRIENDS, landOf, waiting } from '../combat/friend-rules.js';
import { ECOS, slotsOf } from '../core/config.js';
import { MARKS, markEnemy } from '../enemies/marked.js';
import { godReady, loadEgypt, loadGod } from '../enemies/egypt.js';
import { guardianReady, loadAnnwn, loadGuardian } from '../enemies/annwn.js';
import { mud, mudPower } from './mud.js';
import { createScenes } from './scenes.js';
import { LEMA } from '../ui/broken-clock.js';
import { OFICIO, PASO, gastado, nudos, traba, valida } from '../combat/talent-tree.js';
import { ROOMS } from '../world/dungeon-rooms.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Bag, block, xf, horn, setSeed } from '../world/room-geometry.js';
import { EL, ELS } from '../combat/elements.js';
import { createPruebas } from './trials.js';
import { HISTORIA, CANTO, PARTES } from '../story/verses.js';
import { createEcos } from './echoes.js';
import { CUERPO, PAREJA, REL } from '../combat/resources.js';
import { VIGIL, inHisWords, keepsVigil } from '../combat/vigil.js';
import {
  FORGE_MAX,
  forgeOf,
  GEAR_ORDER,
  SETS,
  PERK,
  gearBonus,
  nextGear,
  nextOf,
  wornSlots,
} from './gear.js';
import { ULTS, ULT_COST } from '../combat/ultimate-rules.js';
import { dropStillness } from '../combat/stillness.js';
import { FOUR } from '../combat/set-skills.js';
import { createFallen, fallenReady, forgetFallen, loadFallen } from '../enemies/fallen.js';
import { registerBoss } from '../enemies/spawner.js';
import {
  CROSSING_GIFT,
  GUARDIAN_GIFT,
  KING_GIFT,
  SPANS,
  STAGES,
  advanceByClear,
  advanceByKill,
  foeValue,
  giftsAt,
  roomValue,
  stageOf,
  throneGift,
  vigorOf,
} from './progress.js';
import {
  LEG,
  PURSE,
  START_GOLD,
  goldByClear,
  goldByKill,
  piecePrice,
  pieceWorth,
  relicPrice,
  renewPrice,
  RELIC_WORTH,
  DYE_PRICE,
  forgePrice,
} from './economy.js';
import { DEBT, ERRANDS, addLoad, errandDone, errandState, offerErrands, verdict } from './deals.js';
import { powerFor, powerOf } from './power.js';
import { createChest } from './chest.js';
import { createDoors } from './doors.js';
import { createTable } from './table.js';
import { FAVOR, PRIZES, dice, doorsFor } from './paths.js';
import { WORTH, createMemories, fallSpot, fallsHere, relicPool } from './memories.js';
import { PLENTY, createWorkshop, depthOf, loadout } from './workshop.js';
import { ENEMY_TYPES } from '../enemies/enemy.js';
import { preloadSet, wearMixed, wearSet } from '../player/wardrobe.js';
import { createFuego } from './campfire.js';
import { createLeccion, aprendido } from './tutorial.js';
import { RECUERDO } from '../enemies/nameless.js';
import { SN } from '../story/dialogues.js';
import { guide } from '../enemies/shared/guide.js';
import { MARGEN, PASO_JEFE, ADIOS } from '../story/lore.js';

/** quién acude en ayuda de cada jefe */
const REF = {
  coloso: ['melee', 'melee', 'melee', 'huskarl'],
  reina: ['melee', 'archer', 'melee', 'archer'],
  heraldo: ['melee', 'melee', 'archer', 'huskarl'],
  legendario: ['melee', 'melee', 'archer'],
  anomalia: ['melee', 'melee', 'archer'],
  // los dioses, entre mecánica y mecánica, desde su segunda fase
  jepri: ['bastet', 'neit'],
  sobek: ['neit', 'bastet'],
  serket: ['bastet', 'osiris'],
  dullahan: ['sabueso', 'ahogado'],
  uisge: ['ahogado', 'gorro'],
  crom: ['gorro', 'ahogado'],
  cernunnos: ['sabueso', 'gorro'],
  balor: ['gorro', 'sabueso'],
};
const FRASCOS = ['cripta', 'reloj', 'lecho', 'capilla', 'vacio'];
const HEROES = ['guerrero', 'cazador', 'sacerdote', 'brujo', 'picaro', 'mago'];
const NUEVO = () => ({
  /** traje puesto, y las piezas compradas de cada uno */
  conj: 0,
  armario: [[], [], []],
  /** oro que ya soltó cada sala */
  pagado: {},
  /** cofres de guardián sin abrir: cada uno, tres cosas para elegir */
  cofres: [],
  /** mostrador: reliquia guardada para la próxima tienda y veces que se renovó cada una */
  apartada: null,
  tiradas: {},
  estante: {},
  /** piezas pasadas por el yunque: { traje+hueco: { t, el } } */
  temple: {},
  /** pieza elegida a mano para un hueco: hueco → traje */
  pone: {},
  /** pieza que se quedó en el lodo: { slot, n }. Vuelve al vencer o al empezar de nuevo la sala */
  hundida: null,
  /** encargo aceptado: { id, de, n }, y tiendas donde ya se trató */
  encargo: null,
  tratos: {},
  /** peso del corazón en Egipto, y tiendas donde ya prestó la balanza */
  carga: 0,
  deudas: {},
  /** ¿compró la definitiva? La de Osvald va con sus dones */
  definitiva: false,
  oculta: [],
  rel: {},
  bebi: [],
  vinc: [],
  /** con quién se habló por última vez junto al fuego, y tierras donde ya se le llamó */
  amigo: null,
  llamadas: {},
  piedras: {},
  huella: null,
  /** guardianes vencidos y fase alcanzada con el gigante */
  dioses: [],
  gPhase: 0,
  penas: {},
  frascos: {},
  devueltas: false,
  nueve: false,
  /** de aquí sale el reparto de las puertas */
  semilla: (Math.random() * 2 ** 31) | 0,
  /** la puerta elegida: { prize, to, risk, n }. Se borra al cobrarla */
  paso: null,
  /** veces que se cambiaron los premios de cada sala, y tierras donde ya se hizo */
  cambios: {},
  manos: {},
  favor: false,
  /** juramentos de esta partida, recuerdos ganados y salas que ya los dieron */
  jura: [],
  recuerdos: 0,
  recordado: {},
  /** tierras donde Mala hierba ya salvó una vez */
  aguante: {},
  sn: Math.random() < 0.5 ? 'guerrero' : 'picaro',
});
const FRIEND_IDS = Object.keys(FRIENDS);
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------------- MAPA. next: {puerta: sala}. n = muro del fondo, w = muro izquierdo
export { ROOMS };
export const BOSS_ORDER = ['coloso', 'reina', 'heraldo', 'legendario'];

const BINFO = {
  coloso: {
    el: 'tierra',
    t: 'Vörnir, el Coloso de Basalto',
    h: 'Su armadura lo hace inmune. Provoca su embate junto a un pilar agrietado para que se estrelle.',
  },
  reina: {
    el: 'hielo',
    t: 'Ysolde, Reina del Invierno',
    h: 'Toma la Brasa Eterna y enciende los tres braseros. Lejos del fuego, el frío te mata.',
  },
  heraldo: {
    el: 'sombra',
    t: 'Ósk, el Astrónomo Ciego',
    h: 'Pisa los sellos en el orden que marcan las estrellas sobre su cabeza.',
  },
  legendario: {
    el: 'sombra',
    t: 'El Sin Nombre',
    h: 'Su escudo cambia de elemento: rómpelo con ese mismo. Cuando se le abra el pecho, huye del centro.',
  },
  jepri: {
    el: 'fuego',
    t: 'Jepri, el que Empuja el Sol',
    h: 'Golpea el sol que te lanza y se lo devolverás. Patas arriba no tiene coraza.',
  },
  sobek: {
    el: 'hielo',
    t: 'Sobek, Señor del Agua que Sube',
    h: 'No pises el agua. Cuando falla la mordida, sus dientes quedan en la piedra.',
  },
  serket: {
    el: 'sombra',
    t: 'Serket, la que Cierra las Gargantas',
    h: 'Ocho marcas de veneno te matan. Rompe los quistes del borde y limpia la herida en su charco.',
  },
  apofis: {
    el: 'sombra',
    t: 'Apofis, la Hora sin Sol',
    h: 'Pelea dentro de la luz. Golpea la lámpara para avivarla y castiga la cabeza cuando se clava.',
  },
  vharos: { el: 'tierra', t: 'Vharos, el Perro de las Mil Ciegas', h: '' },
  dullahan: {
    el: 'sombra',
    t: 'Dullahan, el que Dice tu Nombre',
    h: 'Su cabeza mira por él. Aléjate de donde rebote y no te quedes en su línea cuando galope.',
  },
  uisge: {
    el: 'hielo',
    t: 'Each-Uisge, el Caballo del Lago',
    h: 'Embiste y desaparece en las pozas. Mira de qué agua va a salir y no te pongas detrás de sus patas.',
  },
  crom: {
    el: 'luz',
    t: 'Crom Cruach, el Encorvado',
    h: 'No se mueve: pelean sus manos y sus doce piedras. Gira con sus miradas, nunca contra ellas.',
  },
  cernunnos: {
    el: 'tierra',
    t: 'Cernunnos, el Astado',
    h: 'El suelo es suyo. Sal del cerco de raíces por el hueco y aparta el cuerpo cuando baje las astas.',
  },
  morrigan: {
    el: 'rayo',
    t: 'La Morrígan, la que Elige',
    h: 'Pelea desde el aire. Haz que clave la lanza en el suelo: mientras tira de ella, es tuya.',
  },
  balor: {
    el: 'fuego',
    t: 'Balor, el Ojo',
    h: 'Rompe los cuatro tornos para que se le cierre el ojo. Hundido en el barro, su mirada no te mueve.',
  },
  morghat: {
    el: 'tierra',
    t: 'Mórghat, Señor del Lodo',
    h: 'Estás en su espalda. Agárrate a una lanza cuando se sacuda.',
  },
};

export const UPG = {
  filo: {
    name: 'Piedra de afilar',
    desc: 'Pegas más fuerte con todo.',
    now: (n) => (n ? `+${n * 8} % de daño` : 'Sin afilar'),
    max: 5,
    cost: (n) => 90 + n * 55,
  },
  malla: {
    name: 'Malla de eslabón doble',
    desc: 'Aguantas más golpes.',
    now: (n) => (n ? `−${n * 4} % de daño recibido, +${n * 14} de vida` : 'Sin reforzar'),
    max: 5,
    cost: (n) => 80 + n * 50,
  },
  frasco: {
    name: 'Un frasco más',
    desc: 'Sitio para otra poción.',
    now: (n) => `${2 + n} pociones`,
    max: 2,
    cost: (n) => 110 + n * 90,
  },
};

export function createRun(X) {
  const {
    P,
    G,
    ctx,
    CFG,
    stage,
    room,
    fx,
    ui,
    panels,
    audio,
    sfx,
    enemies,
    spawnAt,
    clearAll,
    shake,
    TAL,
    SKILLS,
    scene,
    camP,
    V,
    toScreen,
    getHero,
    getCls,
  } = X;
  const scenes = createScenes({ ...X, scene });
  const sig = (c) => slotsOf(c).find((e) => SKILLS[c][e].sig);
  const t1 = V();
  const R = {
    /** huecos del cuerpo cubiertos, sea con el traje que sea */
    get ropa() {
      return GEAR_ORDER.filter((k) => R.armario.some((L) => L.includes(k)));
    },
    /** hueco → traje que lo cubre */
    get puesto() {
      return wornSlots(R.conj, R.armario, R.pone);
    },
    active: false,
    safe: false,
    id: null,
    lvl: 1,
    // nivel con decimales: 3.4 es el nivel 3 y cuatro décimas del siguiente
    progress: 1,
    gold: 0,
    pts: 0,
    owned: {},
    vup: {},
    upg: {},
    pot: 2,
    potMax: 2,
    kills: 0,
    time: 0,
    deaths: 0,
    bossI: 0,
    visited: [],
    oido: {},
    cleared: false,
    ...NUEVO(),
  };
  let ent = null;
  /** Hora corta: latidos que quedan en la acometida y refuerzos que ya vinieron */
  const HORA = 50;
  let prisa = HORA;
  let tarde = 0;
  /** la primera poción de la sala sigue sin beberse */
  let sorbo = true;
  let cola = [];
  let gota = 0;
  let addT = 3;
  let refu = false;
  let wave = -1;
  let pend = 0;
  let fade = null;
  let hazT = 4;
  let nearShop = false;
  let wait = 0;
  let foe = null;
  let shopPos = null;
  let snapHint = 0;
  // ---------------- objetos de mecánicas: se crean una vez al cargar
  const mg = new THREE.Group();
  mg.name = 'mecanicas';
  mg.visible = false;
  scene.add(mg);

  const add = (g, o) => {
    g.add(o);
    return o;
  };

  const glowM = (c, k = 1) =>
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(c).multiplyScalar(k),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: 2,
    });
  const dyn = (g) =>
    g.traverse((o) => {
      if (o.isMesh) {
        o.layers.disable(5);
        o.castShadow = o.receiveShadow = true;
        o.userData.keep = true;
      }
    });
  // pilares agrietados
  setSeed(77);
  const PIL = [
    [-8, -7],
    [8, -7],
    [-8, 8],
    [8, 8],
  ].map(([x, z]) => {
    const b = Bag();
    const g = new THREE.Group();
    b.add('wall', block(2.2, 0.5, 2.2, { b: 0.1, amp: 0.05 }), xf(x, 0.2, z), {
      tint: 1,
    });
    let y = 0.45;

    for (let i = 0; i < 4; i++) {
      b.add(
        'wall',
        block(1.5 - i * 0.06, 1.12, 1.5 - i * 0.06, { b: 0.16, amp: 0.09 }),
        xf(x + (i % 2 ? 0.06 : -0.05), y + 0.56, z, i * 0.13, 0, i % 2 ? 0.04 : -0.03),
        { tint: 1.1 },
      );
      y += 1.1;
    }

    for (let k = 0; k < 7; k++) {
      const a = k * 0.9;
      b.add(
        'glow',
        new THREE.BoxGeometry(0.05, 0.5 + (k % 3) * 0.2, 0.05),
        xf(
          x + Math.cos(a) * 0.77,
          0.9 + k * 0.5,
          z + Math.sin(a) * 0.77,
          -a,
          0,
          k % 2 ? 0.5 : -0.45,
        ),
        { tint: [0.55, 0.2, 0.03], grime: false },
      );
    }

    b.build(g, room.mats);
    dyn(g);
    mg.add(g);
    return { g, x, z, r: 1.05, up: false, t: 0, c: { x, z, r: 1.05 } };
  });

  // braseros apagados y brasa
  const flameGeo = (x, z) => {
    const L = [];

    for (const [ox, oz, w, h, ph] of [
      [0, 0, 1.5, 2.1, 0],
      [0.2, 0.1, 0.9, 1.4, 3.1],
      [-0.2, -0.08, 0.85, 1.2, 5.7],
    ]) {
      const g = new THREE.PlaneGeometry(1, 1);
      g.translate(0, 0.5, 0);
      const c = [];
      const s = [];

      for (let k = 0; k < 4; k++) {
        c.push(x + ox, 1.15, z + oz);
        s.push(w, h, ph + x);
      }

      g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 3));
      g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 3));
      L.push(g);
    }

    return mergeGeometries(L);
  };

  const BRA = [
    [-10.5, 2],
    [10.5, 2],
    [0, -11],
  ].map(([x, z], i) => {
    const b = Bag();
    const g = new THREE.Group();
    const pts = [
      [0.16, 0.7],
      [0.4, 0.8],
      [0.75, 1.0],
      [0.9, 1.28],
      [0.98, 1.34],
      [0.9, 1.36],
      [0.72, 1.2],
      [0, 1.1],
    ].map((p) => new THREE.Vector2(...p));
    b.add('iron', new THREE.LatheGeometry(pts, 11), xf(x, 0, z), {
      tint: 1.2,
      grime: false,
    });
    b.add('wall', block(1.9, 0.4, 1.9, { b: 0.1, amp: 0.04 }), xf(x, 0.12, z, 0.4), {});

    for (let k = 0; k < 4; k++) {
      const a = k * 1.571 + 0.4;
      const c = Math.cos(a);
      const s = Math.sin(a);
      b.add(
        'iron',
        horn(
          [
            [c * 0.7, 0.2, s * 0.7],
            [c * 0.35, 0.6, s * 0.35],
            [c * 0.5, 1, s * 0.5],
            [c * 0.95, 1.75, s * 0.95],
          ],
          0.09,
          0.03,
          5,
          8,
        ),
        xf(x, 0, z),
        { grime: false },
      );
    }

    b.build(g, room.mats);
    dyn(g);
    mg.add(g);
    const f = add(mg, new THREE.Mesh(flameGeo(x, z), room.flameMat));
    f.frustumCulled = false;
    f.renderOrder = 6;
    f.visible = false;
    const ring = add(
      mg,
      new THREE.Mesh(
        new THREE.RingGeometry(1.45, 1.62, 40).rotateX(-Math.PI / 2),
        glowM(0xff7a2a, 0.8),
      ),
    );
    ring.position.set(x, 0.05, z);
    return { g, f, ring, x, z, lit: false, c: { x, z, r: 0.95 } };
  });
  const ember = add(mg, new THREE.Group());
  const eb = add(
    ember,
    new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), glowM(0xff8a2a, 2.4)),
  );
  const eh = add(
    ember,
    new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.66, 32).rotateX(-Math.PI / 2),
      glowM(0xffa040, 1),
    ),
  );
  eh.position.y = -0.95;
  // sellos del astrónomo
  const sym = ['luna', 'estrella', 'ojo', 'cuerno'];
  const SC = [0xb48cff, 0xffd866, 0x66e0ff, 0xff7a6a];
  const symTex = sym.map((n, i) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.translate(64, 64);
    g.fillStyle = g.strokeStyle = '#fff';
    g.lineWidth = 7;
    g.beginPath();

    if (i === 0) {
      g.arc(0, 0, 40, 0.75, 5.5);
      g.arc(17, 0, 29, 5.25, 1.0, true);
      g.fill();
    } else if (i === 1) {
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5 - Math.PI / 2;
        const r = k % 2 ? 17 : 45;
        g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
      }

      g.fill();
    } else if (i === 2) {
      g.ellipse(0, 0, 45, 25, 0, 0, TAU);
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 14, 0, TAU);
      g.fill();
    } else {
      g.moveTo(-34, 38);
      g.quadraticCurveTo(-40, -30, 26, -42);
      g.quadraticCurveTo(-8, -10, 14, 38);
      g.closePath();
      g.fill();
    }

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  const symMat = (i) =>
    new THREE.MeshBasicMaterial({
      map: symTex[i],
      color: new THREE.Color(SC[i]).multiplyScalar(1.4),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: 2,
    });
  const PLA = [
    [-9, -6.5],
    [9, -6.5],
    [-9, 8],
    [9, 8],
  ].map(([x, z], i) => {
    const g = add(mg, new THREE.Group());
    g.position.set(x, 0.05, z);
    const a = add(
      g,
      new THREE.Mesh(
        new THREE.RingGeometry(1.5, 1.68, 48).rotateX(-Math.PI / 2),
        glowM(SC[i], 0.7),
      ),
    );
    const f = add(
      g,
      new THREE.Mesh(new THREE.CircleGeometry(1.5, 40).rotateX(-Math.PI / 2), glowM(SC[i], 0.1)),
    );
    const s = add(
      g,
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2).rotateY(Math.PI / 4),
        symMat(i),
      ),
    );
    s.position.y = 0.02;
    return { g, a, f, s, x, z, i, k: 0, on: false };
  });
  const SKY = Array.from({ length: 4 }, () => {
    const m = add(mg, new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), symMat(0)));
    m.visible = false;
    m.renderOrder = 8;
    return m;
  });

  const show = (a, b, c) => {
    mg.visible = a || b || c;

    for (const p of PIL) {
      p.g.visible = a && p.up;
    }

    for (const p of BRA) {
      p.g.visible = p.ring.visible = b;
      p.f.visible = b && p.lit;
    }

    ember.visible = b;

    for (const p of PLA) {
      p.g.visible = c;
    }

    if (!c) {
      for (const s of SKY) {
        s.visible = false;
      }
    }
  };

  const colAdd = (c) => {
    if (!room.colliders.includes(c)) {
      room.colliders.push(c);
    }
  };

  const colDel = (c) => {
    const i = room.colliders.indexOf(c);

    if (i >= 0) {
      room.colliders.splice(i, 1);
    }
  };

  // ---------------- pruebas de sala y ecos
  const FU = createFuego(X, R);
  const LEC = createLeccion(X, R);
  const PR = createPruebas(X, { glowM, dyn, colAdd, colDel });
  const narr = X.narr;
  let prueba = null;
  let ecoOn = false;
  let promptOn = false;
  let epi = 0;

  const cuenta = (k, o = {}) => {
    const id = R.id;
    const h = HISTORIA[id]?.[k];

    if (!ECOS || !h || R.trialOn || !narr) {
      return 0;
    }

    if (R.oido[id + k] && !o.otra) {
      return 0;
    }

    R.oido[id + k] = true;

    if (k !== 'v1' && !/^f/.test(k)) {
      leido(id);
    }

    if (id === 'vacio') {
      X.after(1, () => audio.nana?.(false, 0.35));
    }

    return narr.say(id, k, o);
  };

  const ecos = createEcos(scene);
  ecos.P = P.pos;

  narr.onTurno = (q, c) => {
    if (c && ecoOn && c.k === 'e') {
      if (q) {
        ecos.turno(q);
      } else {
        ecos.reposo();
      }
    }
  };

  const cantoDe = (id) => (CANTO[id] ? `Canto ${CANTO[id][0]}. ${CANTO[id][1]}` : '');

  const chest = createChest(X, R, {
    gain,
    upgrade(id) {
      R.upg[id] = (R.upg[id] || 0) + 1;
      stats(0);
    },
    cards: (ops) => panels.botin(ops),
    pool: () => reliquias(),
  });

  // ---------------- recuerdos: lo que queda para la próxima partida
  const memo = createMemories();
  /** la mesa solo cuenta en las partidas de verdad */
  const lleno = (id) => R.active && !R.dev && !R.trialOn && memo.has(id);
  const jura = (id) => R.active && R.jura.includes(id);
  const reliquias = () =>
    relicPool(Object.keys(REL), R.rel, R.dev ? ['reliquias1', 'reliquias2'] : memo.bowls);

  /** `que` se recuerda una sola vez por partida */
  function recuerda(que, n) {
    if (R.dev || R.trialOn || R.recordado[que]) {
      return;
    }

    R.recordado[que] = 1;
    const k = memo.earn(n, R.jura);
    R.recuerdos += k;

    if (n > 1) {
      X.after(3.2, () => R.active && ui.toast(`+${Math.round(k)} recuerdos para La mesa larga`));
    }
  }

  const mesaL = createTable(X, { open: () => panels.mesa(), bowls: () => memo.bowls });

  // ---------------- las tres puertas
  const premiosDe = (id) =>
    doorsFor(R.semilla, id, { swap: R.cambios[id] || 0, relics: reliquias().length > 0 });
  const masAlla = (to) => (lleno('vista') ? premiosDe(to).map((q) => q.prize) : null);
  const puertas = createDoors(X, {
    layer: X.ui.cine.layer,
    stage: () => stage.cur,
    cross(o) {
      sfx('swap');
      R.paso = { prize: o.prize, to: o.to, risk: o.risk, n: o.n };
      go(() => enter(o.to, o.side));
    },
  });

  /** abre la salida: las tres rejas si lo de delante se elige, la única si no */
  function salida() {
    const d = ROOMS[R.id];
    const L = premiosDe(R.id);

    if (L.length) {
      puertas.rise(L, masAlla);
      return true;
    }

    for (const s of d.exits) {
      stage.openGate(s);
    }

    return false;
  }

  const tierra = () => ROOMS[R.id]?.act ?? 1;
  const puedeCambiar = () => puertas.on && lleno('cambio') && !R.manos[tierra()];

  function cambiaPremios() {
    R.manos[tierra()] = 1;
    R.cambios[R.id] = (R.cambios[R.id] || 0) + 1;
    puertas.swap(premiosDe(R.id));
    save();
  }

  /** lo que se cobra al cruzar, y el riesgo que se aceptó */
  function cruza() {
    const o = R.paso;

    if (!o || o.to !== R.id || o.visto) {
      return;
    }

    o.visto = true;

    if (o.prize === 'descanso') {
      X.after(0.9, () => R.active && G.heal(P.maxHp * 0.5));
    } else if (o.prize === 'favor') {
      R.favor = true;
      ui.toast('El usurero te debe un favor');
    }

    if (o.risk === 'sed') {
      R.pot = Math.max(0, R.pot - 1);
      ui.toast('Un frasco se queda en la puerta');
    }

    if (PRIZES[o.prize].ya) {
      R.paso = null;
    }
  }

  /** lo prometido por la puerta, al dejar la sala en paz */
  function cobra() {
    const o = R.paso;

    if (!o || o.to !== R.id) {
      return;
    }

    R.paso = null;

    if (o.prize === 'oro') {
      gain(o.n);
      ui.toast(`+${o.n} de oro, lo que prometía la puerta`);
    } else if (o.prize === 'don') {
      R.pts++;
      ui.cine.note('Un don', 'Lo que prometía la puerta');
    } else if (o.prize === 'cofre') {
      X.after(1.2, () => R.active && chest.drop());
    } else if (o.prize === 'reliquia') {
      const L = reliquias();
      const id = L[(dice(R.semilla, `rel${R.id}`) * L.length) | 0];

      if (id) {
        R.rel[id] = 1;
        ui.cine.note(REL[id][0], inHisWords(REL[id][1]));
        fx.pillar?.(P.pos.clone().setY(0.03), { color: 0x7de8d4, h: 5, dur: 1 });
      }
    }

    sfx('level_up', P.pos, { vol: 0.6 });
  }

  /** precio de hoy: lo que se juró y lo que el usurero debe */
  const precio = (n) => Math.round(n * (jura('precio') ? 4 / 3 : 1) * (R.favor ? 1 - FAVOR : 1));

  /** los ecos aparecen y dicen su canto en cuanto la sala queda en paz; después se pueden volver a oír */
  const ecoListo = (t = 1.1) => {
    const id = R.id;

    if (!ECOS || R.trialOn || !HISTORIA[id]?.e) {
      return;
    }

    const nuevo = !R.oido[id + 'e'];
    ecoOn = ecos.pon(id, nuevo);
    fx.ring(ecos.pos.clone().setY(0.06), {
      color: 0xb79bff,
      r0: 0.3,
      r1: 2.6,
      dur: 0.9,
    });

    if (nuevo) {
      X.after(t, () => {
        if (R.active && R.id === id && !R.oido[id + 'e']) {
          cuenta('e', { cola: true });
          gain(15);
          save();
        }
      });
    }
  };

  /** el fragmento de la Anomalía te traga y te deja en la segunda mazmorra */
  const alOtroLado = () => {
    narr.stop();
    X.cancelAct();
    traeEgipto();
    scenes.absorption(() => {
      if (!R.active) {
        return;
      }

      R.pot = R.potMax;
      P.hp = P.maxHp;
      R.pts += CROSSING_GIFT;
      R.act2 = true;
      enter('orilla');

      if (R.id === 'orilla' && !espera) {
        scenes.arrival(() => ui.toast('Un don más. Lo ganaste al cruzar'));
      }
    });
  };

  const finCanto = () => {
    if (!epi || epi === 2) {
      return;
    }

    epi = 2;
    ecos.fuera();
    audio.nana?.(true, 0.7);
    X.after(1.6, () => {
      ecoOn = false;
      panels.victory(R);

      try {
        localStorage.removeItem(KEY);
      } catch {}
    });
  };

  narr.onFin = (c) => {
    if (epi === 1 && c?.id === 'final') {
      finCanto();
    }
  };

  const leido = (id) => {
    try {
      const q = JSON.parse(localStorage.getItem('hallgrim_libro') || '{}');

      if (!q[id]) {
        q[id] = 1;
        localStorage.setItem('hallgrim_libro', JSON.stringify(q));
      }
    } catch {}
  };

  const st = {
    get cleared() {
      return R.cleared;
    },
    get wave() {
      return wave;
    },
    dur: 0,
    voz: (k) => {
      const h = HISTORIA[R.id]?.[k];
      st.dur = ECOS ? h?.d || 0 : 0;

      if (ECOS && !R.trialOn) {
        R.oido[R.id + k] = true;
        leido(R.id);
        narr?.say(R.id, k);
      }
    },
    /** se llegó al otro lado del corredor */
    paso: () => {
      if (!R.cleared) {
        despeja();
      }
    },
    /** el enemigo legendario sale al paso */
    rey: (p) => reySinNombre(p),
    fin: () => {
      if (!fade) {
        go(() => enter('herida'));
      }
    },
  };

  const cerca = () => {
    if (!P.alive || fade) {
      return null;
    }

    const bell = foe?.bellNear?.(P.pos);

    if (bell) {
      return {
        p: t1.set(bell.x, 2.6, bell.z),
        l: 'Tocar la campana',
        f: () => foe.ring(bell),
      };
    }

    const v = !R.cleared && prueba?.cerca?.();

    if (v) {
      return {
        p: prueba.punto(v),
        l: prueba.etiqueta,
        f: () => prueba.usa(v, st),
      };
    }

    {
      const q = !nearShop && (chest.near() || FU.cerca() || mesaL.near());

      if (q) {
        return q;
      }
    }

    if (epi === 1 && ecoOn) {
      return {
        p: t1.copy(ecos.pos).setY(3.3),
        l: 'Dejarlos ir',
        f: () => {
          narr.stop();
          finCanto();
        },
      };
    }

    if (
      ecoOn &&
      !narr.on &&
      R.oido[R.id + 'e'] &&
      Math.hypot(P.pos.x - ecos.pos.x, P.pos.z - ecos.pos.z) < 2.9
    ) {
      return {
        p: t1.copy(ecos.pos).setY(3.1),
        l: 'Volver a oír el canto',
        f: () => {
          cuenta('e', { otra: true });
          sfx('rune', P.pos, { pitch: 0.7 });
        },
      };
    }

    if (!nearShop && puertas.close() && puedeCambiar()) {
      return { p: t1.copy(P.pos).setY(2.6), l: 'Cambiar los premios', f: cambiaPremios };
    }

    return null;
  };

  const despeja = () => {
    const d = ROOMS[R.id];
    R.cleared = true;
    const elige = salida();
    sfx('parry', P.pos, { vol: 0.6, pitch: 0.6 });
    G.heal(P.maxHp * (R.rel.costura ? 0.41 : 0.16));
    R.pot = Math.min(R.potMax, R.pot + 1);

    {
      const i = FRASCOS.indexOf(R.id);

      if (i >= 0 && !R.frascos[R.id] && !R.trialOn) {
        const h = HEROES.filter((q) => q !== getCls())[i];
        const L = reliquias();
        X.after(0.7, () => R.active && FU.pon({ h, rel: L[(Math.random() * L.length) | 0] }));
      }
    }

    avanza();
    cobra();
    recuerda(R.id, WORTH.sala);
    ecoListo();
    save();
    panels.banner(
      cantoDe(R.id) || (elige ? 'Se abren las tres' : 'La reja se abre'),
      elige
        ? 'Cada una enseña lo que paga. Cruza una'
        : d.exits.length > 1
          ? d.exits
              .map(
                (s) =>
                  (s === 'n' ? 'Al fondo' : 'A la izquierda') +
                  ': ' +
                  ROOMS[d.next[s]].name +
                  (ROOMS[d.next[s]].tag ? '. ' + ROOMS[d.next[s]].tag : ''),
              )
              .join('\n')
          : 'La reja se ha abierto',
    );
  };

  function dropWard(e, t, msg) {
    e.ward = false;
    e.cancelCast?.();
    e.endAttack?.();
    e.poise = 0;
    e.exposed = t;
    e.set?.('recover', t);
    e.v?.anim.play('recover', { fade: 0.15 });
    sfx('guard_break', e.pos);
    sfx('boss_phase', e.pos, { vol: 0.6 });
    fx.phase?.(e.pos.clone(), { element: e.element });
    shake(1);
    ctx.slowmo(0.5);
    panels.banner(msg, 'Está expuesto: ¡golpea con todo!');
  }

  /** la orden fija de los jefes de la primera mazmorra: qué hacer y dónde, en cada momento */
  const PUNTOS = ['mec_a', 'mec_b'];

  function orienta() {
    const g = !ent && foe && !foe.dead && P.alive ? mech?.guia?.() : null;

    if (!g) {
      if (orienta.on) {
        orienta.on = false;
        guide.clear();
      }

      return;
    }

    orienta.on = true;
    const open = !foe.ward && foe.exposed > 0;
    guide.mission(
      open
        ? { id: 'mec', title: g.title, todo: 'Está expuesto: ¡golpéalo con todo!', tone: 'bien' }
        : { id: 'mec', ...g },
    );
    PUNTOS.forEach((id, i) => {
      const q = open ? null : g.at?.[i];

      if (q) {
        guide.point(id, q.p, q);
      } else {
        guide.unpoint(id);
      }
    });
  }

  const MECH = {
    coloso(e) {
      const rise = (p, q) => {
        p.up = true;
        p.t = q ? 1 : 0;
        p.g.position.y = q ? 0 : -5;
        p.g.visible = true;
        mg.visible = true;
        colAdd(p.c);

        if (!q) {
          sfx('icewall', V(p.x, 0, p.z), { vol: 0.6 });
          fx.burst('stone', V(p.x, 0.1, p.z), null, 1.6);
        }
      };

      for (const p of PIL) {
        rise(p, true);
      }

      show(true, false, false);
      return {
        guia() {
          if (!e.ward) {
            return { title: 'Coloso', todo: 'Sin armadura: golpéalo', step: '' };
          }

          // detrás del pilar más cercano, en línea con él
          let best = null;
          let bd = Infinity;

          for (const p of PIL) {
            const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z);

            if (p.up && d < bd) {
              bd = d;
              best = p;
            }
          }

          const todo = 'Ponte detrás de un pilar y deja que embista contra él';
          const step = `Armadura: ${e.pieces} ${e.pieces === 1 ? 'pieza' : 'piezas'}`;

          if (!best) {
            return { title: 'Rompe su armadura', todo: 'Espera a que se alce otro pilar', step };
          }

          const d = V(best.x - e.pos.x, 0, best.z - e.pos.z).normalize();
          const at = V(best.x, 0, best.z).addScaledVector(d, best.r + 1.7);
          at.x = Math.max(-12.5, Math.min(12.5, at.x));
          at.z = Math.max(-12.5, Math.min(12.5, at.z));
          const here = Math.hypot(at.x - P.pos.x, at.z - P.pos.z) < 1.8;
          return {
            title: 'Rompe su armadura',
            todo: here ? 'Bien: quédate aquí y esquiva cuando embista' : todo,
            step,
            tone: here ? 'bien' : '',
            at: [{ p: at, kind: 'ir', r: 1.3, label: 'Ponte aquí' }],
          };
        },
        hud: () =>
          e.ward ? 'Armadura ' + '◆'.repeat(e.pieces) + '◇'.repeat(3 - e.pieces) : 'Sin armadura',
        pillarAt(pos, d, r) {
          for (const p of PIL) {
            if (!p.up || p.t < 1) {
              continue;
            }

            const x = p.x - pos.x;
            const z = p.z - pos.z;
            const l = Math.hypot(x, z);

            if (l < r + p.r + 0.75 && (x * d.x + z * d.z) / l > 0.35) {
              return p;
            }
          }

          return null;
        },
        crash(e, p) {
          p.up = false;
          p.g.visible = false;
          colDel(p.c);
          p.back = 13;
          const q = V(p.x, 0.1, p.z);

          for (let i = 0; i < 4; i++) {
            fx.burst('stone', q.clone().setY(0.4 + i * 0.9), null, 2);
          }

          fx.decal('crack', q, 4);
          sfx('explosion', q);
          sfx('slam_huge', q);
          shake(1);

          if (!e.ward) {
            return;
          }

          e.pieces--;
          e.setVar(3 - e.pieces);
          fx.burst('stone', e.pos.clone().setY(2.2), null, 2.4);

          if (e.pieces <= 0) {
            dropWard(e, 7, 'Armadura destrozada');
          } else {
            panels.banner(
              '¡Armadura rota! Quedan ' + e.pieces,
              'Vuelve a llevarlo contra un pilar',
            );
          }
        },
        phase(e, n) {
          {
            e.ward = true;
            e.pieces = 1;
            e.setVar(2);
            e.nCh = 1;

            for (const p of PIL) {
              if (!p.up) {
                rise(p);
              }
            }

            panels.banner('El basalto lo cubre de nuevo', 'Haz que se estrelle otra vez');
          }
        },
        update(dt) {
          const vx = (e.pos.x - (e._ux ?? e.pos.x)) / Math.max(dt, 0.004);
          const vz = (e.pos.z - (e._uz ?? e.pos.z)) / Math.max(dt, 0.004);
          e._ux = e.pos.x;
          e._uz = e.pos.z;

          if (Math.hypot(vx, vz) > 9) {
            for (const o of enemies) {
              if (o.add && !o.dead && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 2.3) {
                X.hurt(o, 900, {
                  el: null,
                  noReact: true,
                  heavy: true,
                  dir: V(vx, 0, vz).normalize(),
                  push: 6,
                });
              }
            }
          }

          for (const p of PIL) {
            if (p.up && p.t < 1) {
              p.t = Math.min(1, p.t + dt / 1.1);
              p.g.position.y = -5 * (1 - p.t) ** 2;
            } else if (!p.up && e.ward && (p.back -= dt) <= 0) {
              rise(p);
            }
          }
        },
        end() {
          for (const p of PIL) {
            p.up = false;
            colDel(p.c);
          }
        },
      };
    },
    reina(e) {
      let carry = 0;
      let cold = 0;
      let h0 = P.hp;
      const home = [0, 6];

      const put = (x, z) => {
        ember.position.set(x, 1, z);
        carry = 0;
        ember.visible = true;
      };

      const off = () => {
        BRA.forEach((b, i) => {
          b.lit = false;
          b.f.visible = false;
          room.sites[i + 3].set(0, -60, 200);
        });
      };

      off();
      e.ward = true;

      for (const b of BRA) {
        colAdd(b.c);
      }

      show(false, true, false);
      put(...home);
      return {
        guia() {
          if (!e.ward) {
            return { title: 'Reina', todo: 'Égida rota: golpéala', step: '' };
          }

          const lit = BRA.filter((b) => b.lit).length;
          const step = `Braseros: ${lit} de 3`;

          if (carry <= 0) {
            return {
              title: 'Derrite su égida',
              todo: 'Recoge la brasa del centro',
              step,
              at: [{ p: ember.position, kind: 'toma', r: 1.3, label: 'Brasa' }],
            };
          }

          const [b] = BRA.filter((q) => !q.lit).sort(
            (m, n) =>
              Math.hypot(m.x - P.pos.x, m.z - P.pos.z) - Math.hypot(n.x - P.pos.x, n.z - P.pos.z),
          );
          return {
            title: 'Derrite su égida',
            todo: 'Lleva la brasa a un brasero apagado',
            step: `${step} · se apaga en ${Math.ceil(carry)} latidos`,
            at: b ? [{ p: V(b.x, 0, b.z), kind: 'ir', r: 2, h: 3.4, label: 'Enciéndelo' }] : [],
          };
        },
        hud: () =>
          e.ward
            ? 'Égida ' +
              BRA.map((b) => (b.lit ? '◇' : '◆')).join('') +
              (carry > 0 ? ` · Brasa ${Math.ceil(carry)} latidos` : ' · Recoge la brasa')
            : 'Égida rota',
        phase(e) {
          off();
          e.ward = true;
          e.setVar(0);
          put(...home);
          panels.banner('El invierno vuelve', 'Los braseros se han apagado: enciéndelos otra vez');
        },
        update(dt, t) {
          eb.rotation.y += dt * 2;
          eb.scale.setScalar(1 + 0.12 * Math.sin(t * 9));
          eh.visible = carry <= 0;

          if (!e.ward) {
            ember.visible = false;

            for (const b of BRA) {
              b.ring.visible = false;
            }

            return;
          }

          for (const b of BRA) {
            b.ring.visible = !b.lit;
          }

          ember.visible = true;

          if (carry > 0 && P.hp < h0 - 9) {
            carry -= 3;
            ui.toast('El golpe casi apaga la brasa');
          }

          h0 = P.hp;

          if (carry > 0) {
            carry -= dt;
            ember.position.set(
              P.pos.x + Math.sin(t * 3) * 0.5,
              2.35 + 0.08 * Math.sin(t * 5),
              P.pos.z + Math.cos(t * 3) * 0.5,
            );

            if (Math.random() < dt * 14) {
              fx.burst('sparks', ember.position, null, 0.15);
            }

            for (let i = 0; i < 3; i++) {
              const b = BRA[i];

              if (!b.lit && Math.hypot(P.pos.x - b.x, P.pos.z - b.z) < 2.1) {
                b.lit = true;
                b.f.visible = true;
                room.sites[i + 3].set(b.x, 2.4, b.z);
                fx.nova(V(b.x, 0.05, b.z), {
                  element: 'fuego',
                  r: 3,
                  dur: 0.4,
                });
                sfx('cast_fuego', V(b.x, 0, b.z));
                shake(0.4);
                G.heal(12);
                carry = 0;
                put(...home);

                if (BRA.every((q) => q.lit)) {
                  e.setVar(1);
                  fx.burst('ice', e.pos.clone().setY(1.6), null, 3);
                  sfx('shatter', e.pos);
                  dropWard(e, 7, 'La égida se derrite');
                } else {
                  ui.toast('Brasero encendido');
                }

                return;
              }
            }

            if (carry <= 0) {
              put(...home);
              ui.toast('La brasa se ha apagado');
              sfx('ui_click');
            }
          } else if (
            P.alive &&
            Math.hypot(P.pos.x - ember.position.x, P.pos.z - ember.position.z) < 1.3
          ) {
            carry = 12;
            sfx('cast_fuego', P.pos, { vol: 0.7 });
            ui.toast('Llevas la Brasa Eterna: 12 latidos');
          }

          const warm =
            carry > 0 ||
            BRA.some((b) => b.lit && Math.hypot(P.pos.x - b.x, P.pos.z - b.z) < 5.5) ||
            Math.hypot(P.pos.x - ember.position.x, P.pos.z - ember.position.z) < 4;
          cold = warm ? Math.max(0, cold - dt * 2) : cold + dt;

          if (cold > 3.5) {
            cold = 2.5;
            P.hp = Math.max(1, P.hp - 7);
            fx.burst('ice', P.pos.clone().setY(1), null, 0.4);
          }
        },
        end() {
          off();

          for (const b of BRA) {
            colDel(b.c);
          }
        },
      };
    },
    heraldo(e) {
      let seq = [];
      let k = 0;
      let lock = 0;
      let h0 = P.hp;

      const fresh = (n) => {
        const p = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
        seq = p.slice(0, n);
        k = 0;
        e.ward = true;

        for (const q of PLA) {
          q.k = 0;
          q.on = false;
        }
      };

      fresh(3);
      show(false, false, true);
      return {
        guia() {
          if (!e.ward) {
            return { title: 'Heraldo', todo: 'Velo roto: golpéalo', step: '' };
          }

          const q = PLA.find((z) => z.i === seq[k]);
          return {
            title: 'Rompe su velo',
            todo: 'Pisa los sellos en el orden que flota sobre su cabeza',
            step: `Ahora: ${sym[seq[k]]} (${k + 1} de ${seq.length}). Quédate encima hasta que se encienda`,
            at: q ? [{ p: V(q.x, 0, q.z), kind: 'ir', r: 1.5, label: `Pisa: ${sym[q.i]}` }] : [],
          };
        },
        hud: () =>
          e.ward
            ? 'Orden: ' + seq.map((s, i) => (i < k ? '✓' : i === k ? '▶' : '') + sym[s]).join(' · ')
            : 'Velo roto',
        get seq() {
          return seq;
        },
        get k() {
          return k;
        },
        phase(e, n) {
          fresh(n + 2);
          panels.banner(
            'Las estrellas cambian',
            'Otro orden: ' + seq.map((s) => sym[s]).join(', '),
          );
        },
        update(dt, t) {
          lock -= dt;
          const golpe = P.hp < h0 - 6;
          h0 = P.hp;
          const cam = ctx.camera;
          SKY.forEach((m, i) => {
            const on = e.ward && i < seq.length && !e.dead;
            m.visible = on;

            if (!on) {
              return;
            }

            m.material.map = symTex[seq[i]];
            m.material.color
              .set(SC[seq[i]])
              .multiplyScalar(i < k ? 0.25 : i === k ? 1.9 + 0.5 * Math.sin(t * 8) : 0.9);
            t1.set(1, 0, 0).applyQuaternion(cam.quaternion);
            m.position
              .copy(e.pos)
              .setY(4.5 + 0.06 * Math.sin(t * 2 + i))
              .addScaledVector(t1, (i - (seq.length - 1) / 2) * 1.05);
            m.quaternion.copy(cam.quaternion);
            m.scale.setScalar(i === k ? 1.35 : 1);
          });

          for (const q of PLA) {
            const on = Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < 1.55;

            if (!on) {
              q.bad = false;
            }

            const inn = e.ward && P.alive && lock <= 0 && on && !q.bad;
            q.k = q.on ? 1 : inn ? (golpe ? 0 : q.k + dt / 0.85) : Math.max(0, q.k - dt * 3);
            q.f.material.opacity = q.on ? 5 : 1 + q.k * 4;
            q.a.scale.setScalar(1 + 0.05 * Math.sin(t * 3 + q.i));
            q.s.material.opacity = e.ward ? 1 : 0.25;

            if (inn && !q.on && q.k >= 1) {
              const p = V(q.x, 0.05, q.z);

              if (seq[k] === q.i) {
                q.on = true;
                k++;
                fx.pillar?.(p, { color: SC[q.i], h: 5, dur: 0.8 });
                sfx('rune', p, { pitch: 0.8 + k * 0.2 });

                if (k >= seq.length) {
                  for (const z of PLA) {
                    if (z.on) {
                      fx.lightning?.(V(z.x, 1, z.z), e.pos.clone().setY(2.2), {
                        element: 'luz',
                        width: 2,
                        dur: 0.5,
                      });
                    }
                  }

                  fx.strike(e.pos.clone().setY(0), {
                    element: 'luz',
                    scale: 1.6,
                  });
                  dropWard(e, 7.5, 'El velo estelar se desgarra');
                }
              } else {
                k = 0;
                lock = 1.2;
                q.bad = true;

                for (const z of PLA) {
                  z.on = false;
                  z.k = 0;
                }

                fx.nova(p, { element: 'sombra', r: 3, dur: 0.35 });
                sfx('explosion', p);
                ctx.areaHit({
                  shape: 'circle',
                  pos: p,
                  r: 2.6,
                  dmg: 30,
                  heavy: true,
                  unblockable: true,
                });
                ui.toast('Sello equivocado: las estrellas vuelven a empezar');
              }
            }
          }
        },
        end() {
          for (const m of SKY) {
            m.visible = false;
          }
        },
      };
    },
    legendario(e) {
      const O = ['fuego', 'hielo', 'rayo', 'tierra', 'sombra', 'luz'];
      let i = (Math.random() * 6) | 0;
      let T = 0;

      const pon = () => {
        i = (i + 1 + ((Math.random() * 4) | 0)) % 6;
        e.element = O[i];
        giveShell(e, 100);
        e.element = e.shieldEl;
        sfx('barrier_gain', e.pos, { pitch: 0.6 });
        fx.ring(e.pos.clone().setY(0.06), {
          color: EL[O[i]].color,
          r0: 3,
          r1: 0.6,
          dur: 0.5,
        });
      };

      pon();
      return {
        guia: () => ({
          title: e.costra > 0 ? `Escudo de ${EL[shieldEl(e)].label}` : 'Sin escudo',
          todo:
            e.costra > 0
              ? `Rómpele el escudo: con ${EL[shieldEl(e)].label} cae antes y estalla`
              : 'Ahora sí le duele: ¡golpéalo!',
          step: '',
          tone: e.costra > 0 ? '' : 'bien',
        }),
        hud: () =>
          (e.costra > 0
            ? `Escudo de ${EL[shieldEl(e)].label}: su elemento lo rompe antes`
            : 'Sin escudo: ¡golpea!') + (foe?.potion ? ' · Le queda un frasco' : ''),
        update(dt) {
          if (e.costra > 0) {
            T = 0;
          } else if ((T += dt) > 9.5 - e.phase) {
            pon();
          }
        },
        phase() {
          pon();
        },
        end() {},
      };
    },
  };
  let mech = null;

  // ---------------- progreso
  const stats = (heal) => {
    const old = P.maxHp;
    const vigor = vigorOf(R.lvl);
    const gb = gearBonus(getCls(), R.conj, R.armario, R.temple, R.pone);
    P.gear = gb;
    P.maxHp =
      Math.round(
        (185 + (vigor - 1) * 9 + (R.upg.malla || 0) * 14) *
          CUERPO[getCls()].hp *
          (1 + PASO.v * (+R.vup[OFICIO + 'v'] || 0)),
      ) +
      (R.devueltas ? Object.keys(R.piedras).length * 6 : 0) +
      gb.hp +
      (lleno('vida') ? 10 : 0);
    P.pulsoMax = keepsVigil(getCls()) ? VIGIL.max : (R.nueve ? 125 : 100) + gb.pulse;
    P.staMax = CUERPO[getCls()].sta + gb.sta;
    P.pow = (1 + (vigor - 1) * 0.04) * (1 + (R.upg.filo || 0) * 0.08) * (1 + gb.pow);
    P.armor = (1 - (R.upg.malla || 0) * 0.04) * (1 - gb.armor);

    if (heal) {
      P.hp = Math.min(P.maxHp, P.hp + (P.maxHp - old) + P.maxHp * heal);
    }
  };

  /** lo que se ve puesto: lo hallado menos lo que el jugador prefiere ocultar */
  const viste = () =>
    wearMixed(
      getCls(),
      R.ropa.filter((s) => !R.oculta.includes(s)),
      R.puesto,
      R.conj,
    );

  /** cambia de conjunto entre los que ya son suyos */
  function cambiaConjunto(n) {
    if (n === R.conj || !SETS[getCls()][n]) {
      return;
    }

    R.conj = n;
    // el traje principal manda: lo que él tenga vuelve a su sitio
    for (const k in R.pone) {
      if (R.armario[n].includes(k)) {
        delete R.pone[k];
      }
    }

    stats();
    P.hp = Math.min(P.hp, P.maxHp);
    save();
    wearSet(getCls(), n, () => {
      viste();
      fx.pillar?.(P.pos.clone().setY(0.03), { color: 0xffd9a0, h: 4, dur: 0.9 });
      fx.ring(P.pos.clone().setY(0.05), { color: 0xffd9a0, r0: 0.3, r1: 2.6, dur: 0.6 });
      getHero().flash(0xffd9a0, 0.8);
      sfx('barrier_gain');
    });
  }

  /** pone reliquias en el mostrador: primero la apartada en otra tienda. Al volver a entrar siguen las mismas */
  function mostrador(id, otras) {
    const old = R.estante[id];
    let L = reliquias().sort(() => Math.random() - 0.5);

    if (old && !otras) {
      L = old;
    } else if (otras) {
      // primero las que no estaban
      L.sort((a, b) => old.includes(a) - old.includes(b));
    } else if (L.includes(R.apartada)) {
      L = [R.apartada, ...L.filter((r) => r !== R.apartada)];
      R.apartada = null;
    }

    R.oferta = R.estante[id] = L.slice(0, lleno('mostrador') ? 3 : 2);
  }

  /** compra la pieza que sigue de un traje. Se lo pone si ya no pierde piezas con el cambio */
  function estrena(n) {
    const slot = nextOf(n, R.armario);
    const antes = P.gear.four?.includes(n);

    if (!slot) {
      return;
    }

    R.armario[n].push(slot);
    const s = SETS[getCls()][n];

    if (n !== R.conj && R.armario[n].length >= R.armario[R.conj].length) {
      cambiaConjunto(n);
    }

    if (R.armario[n].length) {
      viste();
      stats(0.1);
      fx.pillar?.(P.pos.clone().setY(0.03), {
        color: EL[s.el].color,
        h: 3.2,
        dur: 0.8,
      });
      getHero().flash(EL[s.el].color, 0.7);
    }

    sfx('barrier_gain');

    if (!antes && P.gear.four?.includes(n)) {
      ui.cine.note(`${s.name}, cuatro piezas`, inHisWords(FOUR[getCls()][n].text));
    }

    if (R.armario[n].length === GEAR_ORDER.length) {
      sfx('fury_max');
      ui.cine.note(`${s.name}, completo`, `${PERK[s.el][0]}. ${inHisWords(PERK[s.el][1])}`);
    }
  }

  function gain(g) {
    R.gold += Math.round(g * (R.rel.avaro && g > 0 && g < 200 ? 1.5 : 1));
    paint();
  }

  /** paga el oro de una sala, una sola vez por moneda */
  function paga(g) {
    if (g > 0 && !R.trialOn) {
      R.pagado[R.id] = (R.pagado[R.id] || 0) + g;
      gain(g);
    }

    return g;
  }

  /** sala en paz, o fase vencida: nivel y el resto de la bolsa */
  function avanza(part = 1) {
    advance(advanceByClear(R.progress, R.id, part));
    const g = R.trialOn ? 0 : paga(goldByClear(R.id, R.pagado[R.id] || 0, part));

    if (g > 0) {
      X.after(0.9, () => R.active && ui.toast(`+${g} de oro`));
    }
  }

  /** el nivel avanza hasta donde diga el camino; cada nivel entero trae sus dones */
  function advance(to) {
    if (R.trialOn || to <= R.progress) {
      return;
    }

    R.progress = to;
    let gifts = 0;

    while (R.lvl < Math.floor(R.progress + 1e-6)) {
      R.lvl++;
      gifts += giftsAt(R.lvl);
    }

    if (gifts) {
      R.pts += gifts;
      stats(0.3);
      fx.pillar?.(P.pos.clone().setY(0.03), {
        color: 0xffd27a,
        h: 4,
        dur: 0.9,
      });
      sfx('fury_max');
      ui.levelUp?.(R.lvl, gifts);
    }

    paint();
  }

  const tierOf = (type) => ENEMY_TYPES[type]?.tier;

  /** el retrato lleva el tocado que tiene puesto */
  const face = () =>
    game.double || (R.ropa.includes('cabeza') && !R.oculta.includes('cabeza')) ? R.conj : 'b';

  function paint() {
    ui.plate?.(
      R.active
        ? {
            lvl: R.lvl,
            xp: Math.max(0, Math.min(1, R.progress - R.lvl)),
            stage: ROOMS[R.id]?.arena ? STAGES[R.lvl < STAGES[0].to ? 0 : 1] : stageOf(R.id),
            face: face(),
          }
        : null,
    );
    panels.hud(
      R.active
        ? {
            gold: R.gold,
            pts: R.dev?.kind === 'campo' ? 0 : R.pts,
            pot: R.pot,
            carga: enEgipto() ? R.carga : null,
            inst: P.instantes,
            barro: mud.on ? mud.lvl : null,
            amigo: R.espera && FRIENDS[R.espera].name,
            encargo: R.encargo && [
              ERRANDS[R.encargo.id].name,
              errandState(R.encargo.id, R.encargo.n),
            ],
            dev: R.dev?.kind,
            potMax: R.potMax,
            room: ROOMS[R.id]?.name,
            goal: goal(),
          }
        : null,
    );
  }

  function goal() {
    const d = ROOMS[R.id];

    if (!d) {
      return '';
    }

    if (prueba && !R.cleared && !d.waves) {
      return prueba.hud();
    }

    if (d.arena) {
      return R.dev?.solo ? '' : 'Tab: invocar · Y: taller · X: usurero';
    }

    if (d.titan) {
      return foe && !foe.dead ? 'Golpea sus manos cuando queden clavadas' : 'La Herida se cierra';
    }

    if (d.dios && !R.cleared) {
      return !foe || foe.dead
        ? 'Algo respira en la sala'
        : foe.exposed > 0
          ? 'Está abierto: golpea ahora'
          : d.gigante
            ? d.dios === 'morghat'
              ? 'Estás en su espalda. Agárrate a una lanza cuando se sacuda'
              : 'Sin ruido no te encuentra. Las campanas lo engañan'
            : BINFO[d.dios].h;
    }

    if (d.dios) {
      return d.remate ? 'El pantano se queda quieto' : 'Cruza la puerta';
    }

    if (d.boss && R.bossI >= 4) {
      return 'Cruza la puerta tras el trono';
    }

    if (d.boss) {
      return foe && !foe.dead
        ? mech?.hud() || ''
        : R.bossI >= 4
          ? 'Has vencido'
          : `Se acerca: ${BINFO[BOSS_ORDER[R.bossI]].t}`;
    }

    if (d.waves && !R.cleared) {
      const n = enemies.filter((e) => !e.dead).length + cola.length;
      const o = `Acometida ${Math.max(1, wave + 1)} de ${d.waves.length} · ${n} en pie`;
      return prueba ? `${o}. ${prueba.hud()}` : o;
    }

    if (LEC.on) {
      return 'Una lección. Cruza la reja para dejarla';
    }

    if (FU.frasco) {
      return 'Hay un frasco en el suelo';
    }

    if (nearShop) {
      return 'X: tratar con el usurero';
    }

    if (epi) {
      return 'La cuenta se cierra';
    }

    if (ecoOn && narr.on) {
      return 'Los ecos hablan';
    }

    if (puertas.on) {
      return puedeCambiar()
        ? 'Cruza una puerta, o cambia los premios'
        : 'Cruza una de las tres puertas';
    }

    return d.hint || (d.exits.length > 1 ? 'Elige una puerta' : 'La reja está abierta');
  }

  // ---------------- mercader: puesto de piedra y figura encapuchada
  const shopG = new THREE.Group();

  {
    const b = Bag();
    setSeed(5);
    b.add('wall', block(3, 0.95, 1.1, { b: 0.08, amp: 0.04 }), xf(0, 0.47, 0.9), {});
    b.add('wood', block(3.3, 0.12, 1.35, { b: 0.03, amp: 0.02 }), xf(0, 1.0, 0.9), {});

    for (const [x, h, c] of [
      [-1.1, 0.34, [0.5, 0.1, 0.1]],
      [-0.75, 0.26, [0.1, 0.3, 0.55]],
      [0.3, 0.3, [0.35, 0.12, 0.5]],
      [1.1, 0.4, [0.5, 0.35, 0.1]],
    ]) {
      b.add('wood', new THREE.CylinderGeometry(0.09, 0.12, h, 9), xf(x, 1.06 + h / 2, 0.85), {
        tint: c.map((v) => v * 6),
        grime: false,
      });
    }

    for (const x of [-1.75, 1.75]) {
      b.add('wood', new THREE.CylinderGeometry(0.07, 0.09, 3, 7), xf(x, 1.5, 0.3), {});
    }

    b.add('wood', block(4.2, 0.1, 2.4, { b: 0.03, amp: 0.05 }), xf(0, 3.0, 0.5, 0, 0.16), {
      tint: 0.7,
    });
    b.add(
      'wood',
      new THREE.LatheGeometry(
        [
          [0.52, 0],
          [0.5, 0.3],
          [0.4, 0.9],
          [0.36, 1.2],
          [0.4, 1.4],
          [0.3, 1.55],
          [0.2, 1.62],
          [0.235, 1.75],
          [0.22, 1.93],
          [0.1, 2.05],
          [0, 2.08],
        ].map((p) => new THREE.Vector2(...p)),
        14,
      ),
      xf(0, 0, -0.25),
      { tint: [1.1, 0.55, 0.5], smooth: true, grime: false },
    );
    b.add('iron', new THREE.SphereGeometry(0.15, 10, 8), xf(0, 1.8, -0.08), {
      tint: 0.05,
      grime: false,
    });

    for (const x of [-0.055, 0.055]) {
      b.add('glow', new THREE.SphereGeometry(0.022, 6, 5), xf(x, 1.82, 0.07), {
        tint: [2.4, 1.2, 0.2],
        grime: false,
      });
    }

    for (const x of [-1.5, 1.5]) {
      b.add('glow', new THREE.BoxGeometry(0.16, 0.24, 0.16), xf(x, 2.45, 1.45), {
        tint: [1.8, 0.8, 0.15],
        grime: false,
      });
    }

    b.build(shopG, room.mats);
    dyn(shopG);
    shopG.visible = false;
    scene.add(shopG);
  }

  // ---------------- salas
  /** la segunda mazmorra se descarga aparte: si aún no llegó, se espera con la pantalla en negro */
  let egipto = false;
  let espera = false;
  const traeEgipto = (dios) =>
    loadEgypt()
      .then(() => {
        egipto = true;
        return dios && loadGod(dios);
      })
      .catch(() => {});

  /** los de Annwn llegan igual: aparte, y su guardián una sala antes */
  let annwn = false;
  const traeAnnwn = (dios) =>
    loadAnnwn()
      .then(() => {
        annwn = true;
        return dios && loadGuardian(dios);
      })
      .catch(() => {});

  /** lo que se dejó en el fondo vuelve a su sitio */
  function recupera() {
    const q = R.hundida;

    if (!q) {
      return false;
    }

    R.hundida = null;

    if (!R.armario[q.n].includes(q.slot)) {
      R.armario[q.n].push(q.slot);
    }

    stats();
    viste();
    return true;
  }

  function enter(id, from) {
    const d = ROOMS[id];

    if (d.act === 3 && (!annwn || !guardianReady(d.dios))) {
      R.id = id;
      espera = true;
      panels.fade(1);
      traeAnnwn(d.dios).then(() => {
        espera = false;

        if (!R.active || R.id !== id) {
          return;
        }

        if (annwn && guardianReady(d.dios)) {
          enter(id, from);
          panels.fade(0);
        } else {
          ui.toast('No se pudo cargar la sala. Se vuelve a intentar');
          X.after(3, () => R.active && enter(id, from));
        }
      });
      return;
    }

    recupera();

    if (d.act === 2 && (!egipto || !godReady(d.dios))) {
      R.id = id;
      espera = true;
      panels.fade(1);
      traeEgipto(d.dios).then(() => {
        espera = false;

        if (!R.active || R.id !== id) {
          return;
        }

        if (egipto && godReady(d.dios)) {
          enter(id, from);
          panels.fade(0);
        } else {
          ui.toast('No se pudo cargar la sala. Se vuelve a intentar');
          X.after(3, () => R.active && enter(id, from));
        }
      });
      return;
    }

    scenes.cancel();
    ctx.dim(1);

    if (narr?.id === id || id === 'mesa') {
      narr?.stop();
    }

    epi = 0;
    cola = [];

    if (LEC.on) {
      LEC.acaba(false);
    }

    quitaEntrada();
    dropStillness();
    clearAll();
    puertas.clear();
    PR.usar(null);
    prueba = null;
    ecoOn = false;
    ecos.quita();
    X.ui.cine.prompt(null);
    promptOn = false;
    X.titan.fondo?.(false);
    mech?.end();
    mech = null;
    ctx.mech = null;
    orienta();
    foe = null;
    show(false, false, false);
    R.id = id;
    copia = 0;

    // se monta con calma mientras se pelea la primera acometida
    if (esperaAqui()) {
      X.after(2, () => esperaAqui() && loadFallen(scene, memo.fall).catch(() => {}));
    }

    const nueva = !R.visited.length;

    if (nueva && memo.fall && !R.dev && !R.trialOn) {
      X.after(
        9,
        () =>
          R.active &&
          memo.fall &&
          ui.toast(`Alguien con tu cara te espera en ${ROOMS[memo.fall.id]?.name || 'el camino'}`),
      );
    }

    if (!R.visited.includes(id)) {
      R.visited.push(id);
    }

    if (id === 'herida' || d.act === 2) {
      // el guardián de la sala siguiente se descarga mientras juegas esta
      traeEgipto(Object.values(d.next).map((q) => ROOMS[q].dios)[0]);
    }

    if (d.act === 3 || id === 'juicio') {
      traeAnnwn(Object.values(d.next).map((q) => ROOMS[q].dios)[0]);
    }

    if (d.arena) {
      stage.toArena();
    } else {
      stage.show(d);
    }

    mud.enter(d);

    R.cleared = (!d.waves && !d.boss && !d.prueba) || R.dioses.includes(d.dios);
    wave = -1;
    pend = 0.9;
    hazT = 5;
    wait = d.boss ? 2.5 : 0;

    if (d.titan) {
      R.cleared = false;
    }

    X.resetHero();
    P.hp = Math.min(P.maxHp, P.hp);
    addT = 6;
    ctx.maxAttackers = d.boss
      ? 3
      : d.arena
        ? 5
        : Math.min(7, 3 + Math.round((d.nivel ?? d.at[1]) / 3.2));
    audio.zona?.(id);
    P.pos.set(from === 'w' ? d.hx - 1.6 : 0, 0, from === 'w' || d.arena ? 0 : d.hz - 1.6);
    P.ry = from === 'w' ? -Math.PI / 2 : Math.PI;

    if (d.open) {
      P.pos.set(5.6, 0, 5.6);
      P.ry = Math.PI * 1.25;
    }

    const h = getHero();
    h.root.position.copy(P.pos);
    h.root.rotation.y = P.ry;
    h.reset?.();
    camP.copy(P.pos);

    for (const f of [h]) {
      f.env.bounds = CFG.bounds;
    }

    shopG.visible = !!d.shop;
    shopPos = null;

    if (d.shop) {
      shopG.position.set(d.hx - 2.6, 0, -d.hz + 2.0);
      shopG.traverse((o) => {
        if (o.isMesh) {
          o.matrixAutoUpdate = true;
        }
      });
      shopPos = V(d.hx - 2.6, 0, -d.hz + 3.6);

      for (const x of [-1.2, 0, 1.2]) {
        room.colliders.push({ x: shopPos.x + x, z: -d.hz + 2.7, r: 0.75 });
      }

      R.pot = R.potMax;
    }

    if (d.shop) {
      cierraEncargo(id);
    }

    if (d.shop || d.arena) {
      mostrador(id);
      R.precioRel = relicPrice(LEG[id] ?? 0);
    }

    FU.entra(id, d);
    chest.enters(id);
    mesaL.enters(id === 'umbral' && !R.trialOn && !R.dev);
    cruza();
    sorbo = true;
    prisa = HORA;
    tarde = 0;

    if (R.rel.vela) {
      P.pulso = Math.max(P.pulso || 0, P.pulsoMax * 0.5);
    }

    if (d.prueba) {
      prueba = PR.usar(d.prueba);
    }

    if (mud.on) {
      ctx.zonaDmg = mudPower;
    }

    if (d.calma) {
      P.pos.set(8.2, 0, 8.2);
      P.ry = Math.PI * 1.25;
      getHero().root.position.copy(P.pos);
      getHero().root.rotation.y = P.ry;
      camP.copy(P.pos);
    }

    if (d.next) {
      for (const q of Object.values(d.next)) {
        if (ECOS && HISTORIA[q]) {
          narr?.load(q);
        }
      }
    }

    if (ECOS && HISTORIA[id] && !R.trialOn) {
      narr?.load(id);
    }

    if (R.cleared && !d.titan) {
      const leccion = id === 'umbral' && !aprendido() && !R.trialOn && !R.dev && !R.oido.umbrale;
      const sigue = () => (leccion ? LEC.empieza(() => ecoListo(0.8)) : ecoListo(1.8));

      if (id === 'umbral' && nueva && !R.trialOn) {
        scenes.opening(d.name, sigue);
      } else {
        sigue();
      }
    }

    if (R.cleared) {
      salida();
    }

    if (d.titan) {
      foe = X.titan.spawn(ctx, { phase: R.tPhase, short: R.tSeen });
      API.onSpawn(foe);
      R.tSeen = true;
    } else if (!scenes.on) {
      panels.banner(
        d.name,
        [
          PARTES[R.id] ? PARTES[R.id].join('. ') : '',
          MARGEN[getCls()]?.[R.id]
            ? '«' + MARGEN[getCls()][R.id] + '»'
            : (ROOMS[R.id].lema ?? LEMA[R.id]),
          d.tag ||
            (d.boss && !d.dios
              ? 'No hay salida hasta que caigan los cuatro'
              : d.shop
                ? 'Aquí nadie te busca'
                : ''),
        ]
          .filter(Boolean)
          .join('\n'),
        'sala',
      );
    }

    if (!d.titan) {
      audio.setBoss?.(false);
    }

    // el rey no tiene sala propia: se le espera en el campo
    if (d.arena && R.dev?.solo) {
      const mia = R.dev;
      traeEgipto().then(() =>
        X.after(1.2, () => {
          if (R.active && R.dev === mia && !foe) {
            foe = spawnAt(mia.solo, 0, -8, 'luz');
            foe.aware = true;
            audio.setBoss?.(true);
          }
        }),
      );
    }

    save();
    paint();
    X.paintSlots();

    if (id === 'antesala' && !R.oido.frasco && !R.trialOn) {
      R.oido.frasco = true;
      X.after(
        4.4,
        () =>
          R.id === 'antesala' &&
          ui.toast('El usurero te pone un frasco en la mano. Dentro no parece haber nada'),
      );
    }
  }

  /** enemigo legendario de los corredores: cierra el paso hasta caer */
  function reySinNombre(p) {
    ui.cine.title('El Rey sin Nombre', 'Le borraron el cartucho. Sigue cobrando el paso');
    audio.setBoss?.(true);
    sfx('boss_intro', p);
    fx.pillar?.(p.clone().setY(0.03), { color: 0xffb850, h: 8, dur: 1.6 });
    fx.ring(p.clone().setY(0.05), { color: 0xffb850, r0: 0.4, r1: 6, dur: 1.1 });
    shake(0.6);
    X.after(0.7, () => {
      if (!R.active) {
        return;
      }

      const e = spawnAt('faraon', p.x, p.z, 'luz');

      if (e) {
        e.aware = true;
      }
    });
  }

  // ---------------- encargos y balanza
  /** cuenta algo para el encargo en curso */
  function apunta(que) {
    const q = R.encargo;

    if (!q || ERRANDS[q.id].count !== que || R.trialOn) {
      return;
    }

    const antes = errandState(q.id, q.n);
    q.n++;
    const s = errandState(q.id, q.n);

    if (s !== antes && /cumplido|roto/.test(s)) {
      ui.toast(
        s === 'roto'
          ? `Rompiste el encargo «${ERRANDS[q.id].name}»`
          : `Encargo «${ERRANDS[q.id].name}» cumplido: cóbralo en la próxima tienda`,
      );
    }
  }

  /** al llegar a otra tienda se cierra la cuenta */
  function cierraEncargo(id) {
    const q = R.encargo;

    if (!q || q.de === id) {
      return;
    }

    const E = ERRANDS[q.id];
    const ok = errandDone(q.id, q.n);
    const o = ok ? E.pay : Math.min(R.gold, E.fine);
    R.gold += ok ? o : -o;
    R.encargo = null;
    X.after(2.6, () => {
      if (R.active) {
        ui.cine.note(
          ok ? 'Encargo cumplido' : 'Encargo roto',
          ok ? `${E.name}: +${o} de oro` : `${E.name}: el usurero se cobra ${o} de oro`,
        );
        sfx(ok ? 'barrier_gain' : 'guard_break');
      }
    });
  }

  const enEgipto = () => R.active && ROOMS[R.id].act === 2 && !R.dev && !R.trialOn;

  /** suma o quita peso al corazón, solo en Egipto */
  function pesa(k, por) {
    if (!enEgipto()) {
      return;
    }

    const n = addLoad(R.carga, k);

    if (n === R.carga) {
      return;
    }

    R.carga = n;
    ui.toast(
      k > 0
        ? `${por}. Tu corazón pesa ${n}`
        : n
          ? `Una pluma: tu corazón pesa ${n}`
          : 'Una pluma: tu corazón ya no pesa',
    );
    sfx(k > 0 ? 'rune' : 'barrier_gain', P.pos, { vol: 0.5 });
  }

  // ---------------- tu propia caída
  registerBoss('caido', createFallen);
  /** 0: no ha salido en esta sala · 1: pelea · 2: vencida */
  let copia = 0;
  const esperaAqui = () =>
    !R.dev && !R.trialOn && copia === 0 && fallsHere(memo.fall, ROOMS[R.id]) && !R.recordado.caida;

  /** la sala quedó en silencio: quien cayó aquí sale con tu cara. Devuelve true si hay que esperar por el duelo */
  function saleCopia() {
    if (copia === 1) {
      return true;
    }

    if (!esperaAqui()) {
      return false;
    }

    const f = memo.fall;

    if (!fallenReady()) {
      loadFallen(scene, f).catch(() => (copia = 2));
      return true;
    }

    copia = 1;
    const p = V(0, 0, 0);
    p.copy(P.pos).multiplyScalar(-0.5).setY(0);

    if (p.distanceTo(P.pos) < 5) {
      p.copy(P.pos).add(V(P.pos.x > 0 ? -6 : 6, 0, 0));
    }

    ui.cine.title('Tu última caída', `El Sin Nombre lleva tu cara y ${Math.round(f.n)} recuerdos`);
    audio.setBoss?.(true);
    sfx('boss_intro', p);
    fx.pillar?.(p.clone().setY(0.03), { color: 0x9a5cff, h: 7, dur: 1.6 });
    fx.ring(p.clone().setY(0.05), { color: 0x9a5cff, r0: 0.4, r1: 5, dur: 1.1 });
    shake(0.5);
    X.after(0.7, () => {
      if (R.active && copia === 1) {
        spawnAt('caido', p.x, p.z, 'sombra', { fuerza: f.fuerza });
      }
    });
    return true;
  }

  function venceCopia() {
    copia = 2;
    R.recordado.caida = 1;
    audio.setBoss?.(false);
    const n = memo.recover();
    R.recuerdos += n;
    save();
    ui.cine.note(
      'Recuperaste lo tuyo',
      `${Math.round(n)} recuerdos vuelven a La mesa larga. La cara vuelve a ser solo tuya`,
    );
    X.after(8, forgetFallen);
  }

  /** se apagó la tercera vela: la partida termina y la mitad de los recuerdos se queda con quien cayó */
  function ultimaVela() {
    ui.hideDeath();
    R.quedan = memo.drop(
      {
        cls: getCls(),
        id: R.id,
        ...fallSpot(ROOMS, R.id),
        conj: R.conj,
        ropa: R.ropa,
        owned: Object.keys(R.owned).filter((k) => R.owned[k]),
        fuerza: 1 + ((R.upg.filo || 0) + (R.upg.malla || 0)) * 0.05 + R.ropa.length * 0.04,
      },
      R.recuerdos,
    );

    try {
      localStorage.removeItem(KEY);
    } catch {}

    panels.victory(R, true);
  }

  /** jefe suelto del modo desarrollo: cae, se despide y termina */
  function finSolo(e) {
    R.cleared = true;

    for (const q of enemies) {
      if (!q.dead && q !== e && !q.limb) {
        X.hurt(q, 9999, { el: null, noReact: true, dot: true });
      }
    }

    audio.setBoss?.(false);
    ctx.dim(1);
    ctx.slowmo(1);
    shake(0.9);
    const a = ADIOS[e.type];
    X.after(0.25, () => R.active && a && P.alive && scenes.fall(e, a[0], a[1]));
    X.after(5, () => R.active && panels.victory(R));
  }

  /** cayó Mórghat: diez latidos de silencio y termina la tercera tierra */
  function finAnnwn(e) {
    audio.setBoss?.(false);
    ctx.dim(1);
    ctx.slowmo(1);
    shake(1);
    R.cleared = true;
    avanza();
    R.dioses = [...new Set([...R.dioses, e.type])];
    recuerda(e.type, WORTH.morghat);
    const vuelve = recupera();
    save();
    X.after(0.25, () => R.active && P.alive && scenes.fall(e, ...ADIOS[e.type]));

    if (vuelve) {
      X.after(
        5.5,
        () => R.active && ui.cine.note('El lodo se abre', 'Tu pieza vuelve a la superficie'),
      );
    }

    X.after(10, () => {
      if (R.active && ROOMS[R.id].remate) {
        epi = 1;
        finCanto();
      }
    });
  }

  /** cayó un guardián: premio, despedida y la reja que se abre */
  function caeDios(e) {
    for (const q of enemies) {
      if (!q.dead && q !== e && !q.limb) {
        X.hurt(q, 9999, { el: null, noReact: true, dot: true });
      }
    }

    if (ROOMS[R.id].remate) {
      finAnnwn(e);
      return;
    }

    audio.setBoss?.(false);
    ctx.dim(1);
    ctx.slowmo(1);
    shake(0.9);
    R.pts += GUARDIAN_GIFT;
    R.pot = Math.min(R.potMax, R.pot + 1);
    G.heal(P.maxHp * 0.4);
    R.cleared = true;
    avanza();
    R.dioses = [...new Set([...R.dioses, e.type])];
    recuerda(e.type, WORTH.dios);
    save();

    X.after(4.6, () => R.active && chest.drop());

    X.after(0.25, () => {
      const a = ADIOS[e.type];

      if (R.active && P.alive) {
        const sala = R.id;
        let abierta = false;
        const abre = () => {
          if (abierta || !R.active || R.id !== sala) {
            return;
          }

          abierta = true;

          sfx('quake', P.pos);
          ui.toast(salida() ? 'Las tres rejas suben' : 'La reja está abierta');
        };
        scenes.fall(e, a[0], a[1], abre);
        // si algo corta la escena, la reja se abre igual
        X.after(9, abre);
      }
    });
  }

  const go = (fn) => {
    if (fade) {
      return;
    }

    fade = { t: 0, fn, done: false };
  };

  let marcados = 0;
  /** cada marca se explica la primera vez que aparece */
  const marcasVistas = new Set();

  function nextWave() {
    const d = ROOMS[R.id];
    wave++;
    marcados = 0;
    prisa = HORA;
    tarde = 0;

    if (wave >= d.waves.length) {
      if (saleCopia()) {
        return;
      }

      despeja();
      return;
    }

    cola = [];

    for (const [t, n] of d.waves[wave]) {
      for (let i = 0; i < n; i++) {
        cola.push(t);
      }
    }

    cola.sort((a, b) => (a === 'melee' ? 0 : 1) - (b === 'melee' ? 0 : 1) || Math.random() - 0.5);

    for (let i = 0; i < Math.min(3, cola.length);) {
      sale(cola.shift());
      i++;
    }

    if (cola.length > 1) {
      cola.sort(() => Math.random() - 0.5);
    }

    gota = 1.6;
  }

  const tope = () => ROOMS[R.id].tope ?? 4 + Math.ceil(ROOMS[R.id].at[1] / 3);

  const vivos = () => {
    let n = 0;

    for (const e of enemies) {
      if (!e.dead && !e.limb && !e.titan) {
        n++;
      }
    }

    return n;
  };

  /** entra uno por el borde, lejos de ti */
  function sale(t, add) {
    const d = ROOMS[R.id];
    let x;
    let z;
    let k = 0;

    do {
      x = rnd(-d.hx + 1.5, d.hx - 1.5);
      z = rnd(-d.hz + 1.5, d.hz - 1.5);
    } while (
      ++k < 50 &&
      (Math.hypot(x - P.pos.x, z - P.pos.z) < (add ? 6.5 : 5) ||
        room.colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1) ||
        enemies.some((e) => Math.hypot(e.pos.x - x, e.pos.z - z) < 1.3))
    );

    refu = !!add;
    const e = spawnAt(t, x, z);
    refu = false;

    if (e) {
      e.aware = true;
    }

    return e;
  }

  /** lo deshace del todo, lleve escudo o protección */
  const acaba = (e) => {
    e.hp = 1;
    e.costra = 0;
    X.hurt(e, 99, { el: null, noReact: true, dot: true, pierceWard: true });
  };

  const barre = () => {
    for (const e of enemies) {
      if (e.add && !e.dead) {
        acaba(e);
      }
    }
  };

  /** los jefes no pelean solos: mientras aguanta su protección los refuerzos no paran; expuesto, aflojan */
  function refuerzos(dt, tipo, tope, cada) {
    if ((addT -= dt) > 0) {
      return;
    }

    let n = 0;

    for (const e of enemies) {
      if (e.add && !e.dead) {
        n++;
      }
    }

    if (n >= tope) {
      addT = 1;
      return;
    }

    addT = cada * rnd(0.85, 1.15);
    const L = REF[tipo];
    sale(L[(Math.random() * L.length) | 0], true);
  }

  // ---------------- entrada de los jefes: tres latidos para mirarlo y saber quién fue
  function quitaEntrada() {
    if (!ent) {
      return;
    }

    ent = null;
    P.cine = null;
    X.CAM.cine = null;
    ui.cine.bars(false);
    ui.cine.skip(false);
  }

  function entrada(dt) {
    const a = ent.t;
    ent.t += dt;
    const t = ent.t;
    const k = Math.min(1, t / 3.8);
    const e = foe;

    if (!e || e.dead) {
      return quitaEntrada();
    }

    const h = e.height || 2;
    const dx = P.pos.x - e.pos.x;
    const dz = P.pos.z - e.pos.z;
    const b = Math.atan2(dx, dz) + 0.36 + k * 0.36;
    // el retrato sigue a la cara de verdad, esté donde esté: alzada, agachada o fuera de su sitio
    const cara = e.B?.head?.getWorldPosition(V()) ?? V(e.pos.x, h * 0.8, e.pos.z);
    ent.cara = ent.cara ? ent.cara.lerp(cara, 1 - Math.exp(-dt * 5)) : cara;
    const top = Math.max(h, ent.cara.y + 0.7);
    const D = Math.max(3.6 + h * 1.25, top * 1.3 + 4.4 + (e.big ? 3 : 0)) * (1.12 - k * 0.16);
    const mx = e.pos.x + (ent.cara.x - e.pos.x) * 0.75;
    const mz = e.pos.z + (ent.cara.z - e.pos.z) * 0.75;
    X.CAM.cine = {
      p: V(mx + Math.sin(b) * D, Math.max(0.7, top * (0.5 + k * 0.22)), mz + Math.cos(b) * D),
      l: V(mx, top * 0.68, mz),
      cut: a === 0 || t < 0.1,
      fov: 36,
      in: 0.5,
    };
    P.cine = { p: P.pos.clone(), ry: Math.atan2(-dx, -dz), run: 0 };

    if ('vis' in e) {
      e.vis = true;
    }

    if (a < 0.7 && t >= 0.7) {
      ui.cine.title(ent.b.t, ent.id === 'legendario' ? SN[R.sn] : PASO_JEFE[ent.id]);
      sfx('boss_phase', e.pos, { vol: 0.8, pitch: 0.7 });
      shake(0.35);
    }

    if (t > 4.3) {
      const q = ent.b;
      quitaEntrada();
      ui.cine.hint(q.h);
      addT = 4.5;

      if (e.cool !== undefined) {
        e.cool = 1.2;
      }
    }
  }

  function startBoss() {
    const { dios, gigante } = ROOMS[R.id];
    const id = dios || BOSS_ORDER[R.bossI];
    const b = BINFO[id];
    clearAll();
    RECUERDO.cls = R.sn;
    show(false, false, false);
    mech?.end();
    foe = spawnAt(
      id,
      0,
      -7,
      b.el,
      gigante ? { phase: R.desde ? R.desde - 1 : R.trialOn ? 0 : R.gPhase } : undefined,
    );
    foe.aware = true;
    X.prepareBoss(foe);

    // el gigante trae su propia entrada
    if (gigante) {
      panels.sinBanner();
      audio.zona?.(id);
      audio.setBoss?.(true);
      paint();
      return;
    }

    if (foe.cool !== undefined) {
      foe.cool = 1.5;
    }

    mech = MECH[id]?.(foe) ?? null;
    ctx.mech = mech;
    ent = { t: 0, b, id };
    panels.sinBanner();
    ui.cine.bars(true);
    ui.cine.skip(true);
    audio.zona?.(id);

    if (id === 'legendario') {
      X.after(3, () => audio.nana?.(false, 0.5));
    }

    audio.setBoss?.(true);
    paint();
  }

  function hazard(dt) {
    const h = ROOMS[R.id].hazard;

    if (!h || R.cleared || !P.alive || (hazT -= dt) > 0) {
      return;
    }

    const hit = (o, d, f) => {
      fx.telegraph?.(o.shape, o.pos, {
        ...o,
        dur: d,
        unblockable: true,
        element: 'fuego',
      });
      X.after(d, () => {
        ctx.areaHit({ ...o, dmg: 21, heavy: false, unblockable: true });

        for (const e of enemies) {
          if (!e.dead) {
            const x = e.pos.x - o.pos.x;
            const z = e.pos.z - o.pos.z;

            if (
              o.shape === 'circle'
                ? Math.hypot(x, z) < o.r
                : Math.abs(x * o.dir.z - z * o.dir.x) < o.w / 2
            ) {
              X.hurt(e, 60, { el: null, noReact: true, stagger: 0.5 });
            }
          }
        }

        f();
      });
    };

    if (h === 'geiser') {
      hazT = 3.1;

      for (let i = 0; i < 3; i++) {
        const p = i
          ? V(rnd(-11, 11), 0.03, rnd(-10, 10))
          : P.pos
              .clone()
              .add(V(rnd(-1, 1), 0, rnd(-1, 1)))
              .setY(0.03);
        hit({ shape: 'circle', pos: p, r: 1.7 }, 1.1, () => {
          fx.geyser?.(p, { element: 'fuego', scale: 1.2 });
          sfx('geyser', p, { vol: 0.5 });
        });
      }
    } else {
      hazT = 3.9;
      const z = Math.round(P.pos.z / 2.4) * 2.4;
      const d = V(1, 0, 0);

      for (const o of [0, rnd(0, 1) < 0.5 ? 4.8 : -4.8]) {
        if (Math.abs(z + o) > ROOMS[R.id].hz) {
          continue;
        }

        const p = V(-ROOMS[R.id].hx, 0.03, z + o);
        hit({ shape: 'line', pos: p, dir: d, len: ROOMS[R.id].hx * 2, w: 1.7 }, 1.15, () => {
          fx.spikes?.(p, d, { element: 'tierra', len: ROOMS[R.id].hx * 2 });
          sfx('jaws', p, { vol: 0.5 });
        });
      }
    }
  }

  // ---------------- guardado
  const KEY = 'hallgrim_run';

  const save = () => {
    if (R.trialOn || R.dev) {
      return;
    }

    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          cls: getCls(),
          doble: game.double || undefined,
          id: R.id,
          lvl: R.lvl,
          progress: R.progress,
          gold: R.gold,
          pts: R.pts,
          owned: R.owned,
          vup: R.vup,
          upg: R.upg,
          potMax: R.potMax,
          kills: R.kills,
          time: R.time,
          deaths: R.deaths,
          bossI: R.bossI,
          visited: R.visited,
          oido: R.oido,
          ...Object.fromEntries(Object.keys(NUEVO()).map((k) => [k, R[k]])),
          tPhase: R.tPhase,
          trialOn: R.trialOn,
          tal: TAL[getCls()],
        }),
      );
    } catch {}
  };

  const SB = {};
  /** el oficio cambia la vida: se vuelve a contar, sin curar de regalo */
  const cuerpo = (s) => {
    if (s === OFICIO && R.active) {
      const share = P.hp / P.maxHp;
      stats();
      P.hp = Math.max(1, Math.round(P.maxHp * share));
    }
  };
  const taller = createWorkshop(R, {
    hero: getCls,
    enter: (id) => go(() => enter(id)),
    // se anota ya a oscuras: el jefe que se va no debe quedarse con el encargo
    restart: (n) =>
      go(() => {
        const { titan } = ROOMS[R.id];
        R.tPhase = titan ? n : 1;
        R.desde = titan ? 0 : n;
        enter(R.id);
      }),
    learn: (s, k) => API.aprender(getCls(), s, k),
    wear: () => viste(),
    refresh(heal) {
      stats(0);

      P.hp = heal ? P.maxHp : Math.min(P.hp, P.maxHp);
      X.paintSlots();
      paint();
    },
  });
  const API = {
    sig,
    saved() {
      try {
        return JSON.parse(localStorage.getItem(KEY));
      } catch {
        return null;
      }
    },
    begin(c, s) {
      clearAll();
      resetBond();

      for (const e of ELS) {
        TAL[c][e] = { v: 0, el: e };
      }

      Object.assign(R, NUEVO(), {
        active: true,
        lvl: 1,
        progress: 1,
        gold: START_GOLD,
        pts: 0,
        owned: { [sig(c)]: true, [PAREJA[c]]: true },
        vup: {},
        upg: {},
        pot: 2,
        potMax: 2,
        kills: 0,
        time: 0,
        deaths: 0,
        bossI: 0,
        visited: [],
        oido: {},
        cleared: false,
        tPhase: 1,
        desde: 0,
        tSeen: false,
        trialOn: !!s?.trialOn,
        /** partida de desarrollo: { kind: 'campo' | 'fase' | 'jefe', room, solo } */
        dev: s?.dev || null,
      });

      if (!s && !R.dev && !R.trialOn) {
        R.jura = memo.oaths;

        if (memo.has('frasco')) {
          R.pot = ++R.potMax;
        }
      }

      if (s) {
        if (s.tPhase) {
          R.tPhase = s.tPhase;
        }

        for (const k of [
          'gold',
          'pts',
          'owned',
          'vup',
          'upg',
          'potMax',
          'kills',
          'time',
          'deaths',
          'bossI',
          'visited',
        ]) {
          R[k] = s[k];
        }

        // las partidas de antes contaban la experiencia de otra forma: su nivel sale de la sala en la que van
        R.progress = s.progress ?? SPANS[s.id]?.[0] ?? 1;
        R.lvl = Math.max(1, Math.floor(R.progress + 1e-6));
        R.oido = s.oido || {};

        for (const k of Object.keys(NUEVO())) {
          if (s[k] != null) {
            R[k] = s[k];
          }
        }

        for (const e of ELS) {
          if (s.tal?.[e]) {
            TAL[c][e] = s.tal[e];
          }
        }

        // el Osvald de antes tenía seis dones: lo aprendido en el que perdió vuelve a la bolsa
        for (const e of ELS) {
          if (!slotsOf(c).includes(e)) {
            R.pts += gastado(R.vup, e);

            // y lo que pagó por él vuelve en oro
            if (R.owned[e]) {
              R.gold += 120;
              delete R.owned[e];
            }

            for (const k of nudos) {
              delete R.vup[e + k];
            }
          } else if (SKILLS[c][e].ult) {
            TAL[c][e].el = e;
          }
        }

        R.pot = R.potMax;

        // partidas guardadas antes de que hubiera ítems
        if (!s.armario) {
          R.armario[R.conj] =
            s.ropa ||
            (s.trialOn ? [...GEAR_ORDER] : GEAR_ORDER.slice(0, (s.visited?.length || 1) - 1));

          // y lo que ya habían pagado las salas cruzadas
          for (const q of s.visited || []) {
            R.pagado[q] = PURSE[q] || 0;
          }
        }
      }

      wearSet(c, R.conj, viste);
      viste();
      stats();
      P.hp = P.maxHp;
      [1, 2].filter((n) => n !== R.conj).forEach((n) => X.after(20 * n, () => preloadSet(c, n)));
      enter(s?.id && ROOMS[s.id] ? s.id : 'umbral');
    },
    leave() {
      if (!R.active) {
        return;
      }

      if (LEC.on) {
        LEC.acaba(false);
      }

      mud.leave();
      quitaEntrada();
      scenes.cancel();
      ctx.dim(1);
      panels.fade(0);
      espera = false;
      FU.entra('', {});
      puertas.clear();
      mesaL.enters(false);
      cola = [];
      audio.zona?.('');
      R.active = false;
      R.dev = null;
      narr?.stop();
      epi = 0;
      PR.usar(null);
      prueba = null;
      ecoOn = false;
      ecos.quita();
      X.ui.cine.prompt(null);
      X.titan.fondo?.(false);
      clearAll();
      mech?.end();
      mech = null;
      ctx.mech = null;
      orienta();
      foe = null;
      show(false, false, false);
      shopG.visible = false;
      stage.toArena();
      P.maxHp = CFG.hp;
      P.pulsoMax = keepsVigil(getCls()) ? VIGIL.max : 100;
      P.pow = P.armor = 1;
      P.hp = P.maxHp;

      for (const e of ELS) {
        TAL[getCls()][e] = { v: 0, el: e };
      }

      X.resetHero();
      wearSet(getCls(), 0);
      getHero().setOutfit(GEAR_ORDER);
      P.gear = gearBonus(getCls(), 0, [[], [], []]);
      P.pos.set(0, 0, 0);
      getHero().env.bounds = 19.3;
      panels.hud(null);
      X.paintSlots();
      audio.setBoss?.(false);
    },
    /** partida de desarrollo: campo de pruebas, una sala cualquiera o un jefe suelto. No se guarda */
    develop(c, dev) {
      const room = dev.kind === 'campo' ? 'campo' : dev.room;
      const field = dev.kind === 'campo';
      const q = loadout(c, field ? 'umbral' : dev.like || room, dev.level);
      const solo = BOSS_ORDER.indexOf(dev.solo);
      API.begin(c, {
        dev,
        trialOn: dev.kind !== 'fase',
        id: room,
        progress: q.progress,
        gold: field ? PLENTY.gold : dev.kind === 'fase' ? START_GOLD : 0,
        pts: field ? PLENTY.pts : q.pts,
        owned: Object.fromEntries(
          (field ? slotsOf(c) : [...new Set([sig(c), PAREJA[c], ...q.skills])]).map((e) => [
            e,
            true,
          ]),
        ),
        vup: {},
        upg: q.upg,
        armario: q.armario,
        definitiva: field || q.definitiva,
        potMax: 2 + (q.upg.frasco || 0),
        kills: 0,
        time: 0,
        deaths: 0,
        bossI: Math.max(0, solo),
        visited: room === 'umbral' || field ? [] : ['umbral'],
      });

      // para pelear al momento, los dones llegan repartidos; en el campo los pone quien prueba
      if (!field) {
        taller.spread();
      }
    },
    get taller() {
      return taller;
    },
    /** desafío directo: héroe ya formado contra Anomalía */
    trial(c) {
      API.begin(c, {
        progress: 8,
        gold: 0,
        pts: 11,
        owned: Object.fromEntries(ELS.map((e) => [e, true])),
        vup: {},
        upg: { filo: 3, malla: 3, frasco: 2 },
        potMax: 4,
        kills: 0,
        time: 0,
        deaths: 0,
        bossI: 4,
        visited: ['herida'],
        id: 'herida',
        tal: null,
        trialOn: true,
        definitiva: true,
      });
    },
    titanPhase(n) {
      if (!R.active) {
        return;
      }

      avanza((n - 1) / 3);

      if (ROOMS[R.id].gigante) {
        R.gPhase = n;
        save();
        return;
      }

      R.tPhase = n;
      save();
      X.after(3.4, () => R.active && foe && !foe.dead && cuenta('f' + n));
    },
    /** Vharos se deshizo: termina la segunda mazmorra */
    giantDown() {
      R.kills++;
      R.gPhase = 0;
      foe = null;
      R.cleared = true;

      if (R.dev?.kind === 'jefe') {
        audio.setBoss?.(false);
        ctx.dim(1);
        getHero().setDissolve(0);
        P.cine = null;
        X.after(1.5, () => R.active && panels.victory(R));
        return;
      }

      avanza();
      recuerda('vharos', WORTH.vharos);
      audio.setBoss?.(false);
      ctx.dim(1);

      if (R.trialOn) {
        ui.cine.title('Vharos', ADIOS.vharos[1]);
        X.after(5, () => {
          if (R.active) {
            epi = 1;
            finCanto();
          }
        });
        return;
      }

      // no hay pantalla de victoria: el hueco da directamente a la tercera tierra
      save();
      go(() => {
        audio.nana?.(false, 0);
        R.pot = R.potMax;
        P.hp = P.maxHp;
        R.pts += CROSSING_GIFT;
        enter('escudos');
        const llega = () =>
          scenes.arrival(() => ui.toast('Un don más. Lo ganaste al cruzar'), {
            name: 'Annwn, el fondo sin orilla',
            line: ADIOS.vharos[1],
            color: 0x9fd08a,
            mud: true,
          });

        if (R.id === 'escudos' && !espera) {
          llega();
        } else {
          getHero().setDissolve(0);
          P.cine = null;
        }
      });
    },
    titanDown() {
      barre();
      R.kills++;
      audio.setBoss?.(false);

      // invocada en el campo: se deshace y se vuelve a la explanada
      if (R.dev?.kind === 'campo') {
        X.after(4, () => R.active && clearAll());
        return;
      }

      avanza();
      recuerda('anomalia', WORTH.anomalia);

      if (R.trialOn) {
        X.after(1.4, () => panels.victory(R));
        return;
      }

      if (ECOS) {
        narr.load('final');
      }

      narr.stop();
      epi = 1;
      X.after(3.4, () => {
        if (!R.active || !epi) {
          return;
        }

        if (!ECOS) {
          epi = 0;
          alOtroLado();
          return;
        }

        ecoOn = ecos.pon('final', true);
        panels.banner(cantoDe('final'));
        X.after(1.8, () => {
          if (R.active && epi === 1) {
            R.oido.finale = true;
            leido('herida');
            leido('final');
            audio.nana?.(false, 0.5);
            narr.say('final', 'e');
          }
        });
      });
    },
    respawn() {
      if (jura('velas') && R.deaths >= 2) {
        R.deaths = 3;
        ultimaVela();
        return;
      }

      R.deaths++;
      apunta('caida');
      R.penas[R.id] = (R.penas[R.id] || 0) + 1;

      if (!R.trialOn) {
        const o = Math.round(R.gold * 0.4);
        R.gold -= o;
        R.huella = o > 0 ? { id: R.id, x: P.pos.x, z: P.pos.z, oro: o } : null;

        if (o) {
          X.after(
            2.2,
            () =>
              R.active &&
              ui.toast(`Dejaste ${o} de oro donde caíste. Vuelve por él antes de caer otra vez`),
          );
        }
      }

      ui.hideDeath();
      P.hp = P.maxHp;
      R.pot = Math.max(R.pot, Math.min(2, R.potMax));
      go(() => {
        P.hp = P.maxHp;
        enter(R.id);
      });
    },
    /** vuelve a sumar nivel, mejoras y prendas */
    recalc: () => stats(),
    locked: (c, s) => R.active && !R.owned[s],
    onSpawn(e) {
      if (!R.active || e.limb) {
        return;
      }

      if (e.titan) {
        e._dk = R.trialOn ? 1.35 : 1.5;
        return;
      }

      const i = ROOMS[R.id].arena
        ? depthOf(R.lvl)
        : (ROOMS[R.id].nivel ?? (ROOMS[R.id].at?.[1] || 0));
      const b = e.tier >= 5;
      const T = e.tier || 1;
      const pena = Math.max(0.88, 1 - 0.06 * Math.max(0, (R.penas[R.id] || 0) - 1));
      e.add = refu;
      // la segunda mazmorra ya trae enemigos más duros de cuna: su curva es más tendida
      const dos = i >= 14;
      // `ritmo`: afina cada sala para que la dificultad suba sin saltos
      const ritmo = Math.sqrt(ROOMS[R.id].ritmo || 1);
      // con el oro justo se llega a cada jefe con menos: su vida crece a la par
      e.maxHp *= b
        ? e.god
          ? 0.88 + (i - 14) * 0.065
          : 0.88 + R.bossI * 0.04
        : ritmo * (dos ? 1.5 + (i - 14) * 0.13 : 0.92 + i * 0.125) * (refu ? 0.55 : 1);
      e.hp = e.maxHp;
      e._dk =
        (b
          ? e.type === 'legendario'
            ? 1.05
            : e.god
              ? 1.2 + (i - 14) * 0.07
              : 1.25 + R.bossI * 0.1
          : ritmo * (dos ? 1.2 + (i - 14) * 0.08 : 0.8 + i * 0.082)) * pena;
      if (e.type === 'vharos' && enEgipto()) {
        const [vida, dano] = verdict(R.carga);
        e.maxHp *= vida;
        e.hp = e.maxHp;
        e._dk *= dano;
        X.after(9, () => {
          if (R.active && !e.dead) {
            ui.cine.note(
              R.carga ? `Tu corazón pesa ${R.carga}` : 'Tu corazón no pesa',
              R.carga
                ? 'La balanza se inclina hacia él: aguanta más y pega más fuerte'
                : 'La balanza está de tu lado: él llega más débil',
            );
          }
        });
      }

      if (b && jura('dioses')) {
        e.maxHp *= 1.2;
        e.hp = e.maxHp;
        e._dk *= 1.25;
      }

      // al fondo de la mazmorra reaccionan antes y atacan más a la vez
      ctx.hurry = Math.min(1, i / 11);

      // la copia ya trae lo suyo, y las bestias de Annwn no lo necesitan: ni escudo ni marcas
      if (e.type === 'caido' || e.beast) {
        return;
      }

      if (!b && !refu && T >= 2 && i >= 3 && e.element) {
        giveShell(e);
      }

      // desde el tercer escalón, uno por oleada lleva una marca; al fondo, dos
      const riesgo = R.paso?.to === R.id && R.paso.risk === 'marcas';

      if (!b && !refu && !e.leccion && wave >= 0 && (riesgo || (i >= 3 && !ROOMS[R.id].prueba))) {
        const cupo = (i >= 9 && wave > 0 ? 2 : 1) + (riesgo && i >= 5 ? 1 : 0);

        if (marcados < cupo && Math.random() < (riesgo ? 0.9 : marcados ? 0.3 : 0.6)) {
          marcados++;
          const M = markEnemy(e, null, Math.min(1.7, 1.2 + i * 0.05));

          if (jura('marcas')) {
            const N = markEnemy(e, null, 1.15);
            e.markName = `${M.name} y ${N.name.replace('Marca ', '')}`;
          }

          if (!marcasVistas.has(e.marked)) {
            marcasVistas.add(e.marked);
            ui.cine.note(MARKS[e.marked].name, MARKS[e.marked].tip);
          }
        }
      }
    },
    onKill(e) {
      if (!R.active) {
        return;
      }

      R.kills++;

      if (P.gear.kill && !e.add) {
        G.heal(P.maxHp * P.gear.kill);
      }

      if (prueba?.muere && !R.cleared) {
        prueba.muere(e);

        if (!prueba.premio()) {
          return;
        }
      }

      if (e.leccion) {
        return;
      }

      if (e.type === 'caido') {
        venceCopia();
        return;
      }

      if (e.type === 'faraon') {
        audio.setBoss?.(false);
        R.pts += KING_GIFT;
        recuerda('faraon', WORTH.rey);
        ui.cine.note('El Rey sin Nombre ha caído', 'Te deja un don');
      }

      if (e.marked) {
        pesa(-1);
      }

      X.pulso(e.add ? 4 : 6);

      if (R.rel.diezmo && e.marked) {
        G.heal(P.maxHp * 0.15);
      }

      if (R.rel.hambre) {
        X.regalaPulso(10);
      }

      // las marcas valen más, pero la bolsa de la sala es la que es
      const worth =
        (foeValue(e.tier || 1, e.add) * (e.marked ? 2 : 1)) / roomValue(ROOMS[R.id], tierOf);
      const g = R.cleared ? 0 : paga(goldByKill(R.id, R.pagado[R.id] || 0, worth));

      if (!R.cleared) {
        advance(advanceByKill(R.progress, R.id, e, tierOf));
      }

      if (g > 0) {
        const s = toScreen(t1.copy(e.pos).setY(2.4));
        ui.damage(s.x, s.y, `+${g} oro`, 'oro');
      }

      if (e === foe) {
        X.after(0.3, barre);
        audio.zona?.('trono');
        mech?.end();
        show(false, false, false);
        mech = null;
        ctx.mech = null;
        orienta();

        if (R.dev?.kind === 'jefe') {
          finSolo(e);
          return;
        }

        if (e.god) {
          caeDios(e);
          return;
        }

        R.bossI++;
        recuerda(e.type, WORTH.jefe);

        if (R.bossI >= 4) {
          X.after(2.6, () => R.active && chest.drop());
        }

        wait = 7;
        ctx.slowmo(1);
        shake(1);
        G.heal(P.maxHp * 0.35);
        R.pot = Math.min(R.potMax, R.pot + 1);
        R.pts += throneGift(R.bossI);
        audio.setBoss?.(false);
        save();

        if (R.bossI >= 4) {
          R.cleared = true;
          avanza();
          X.after(2.2, () => {
            stage.openGate('n');
            sfx('quake', P.pos);
            shake(0.6);
            ecoListo(5);
          });
        }

        X.after(0.2, () => {
          const a = ADIOS[e.type];

          if (R.active && a && P.alive) {
            scenes.fall(e, a[0], a[2]?.[getCls()] || a[1]);
          }
        });
      }
    },
    potion() {
      if (!R.active || R.pot <= 0 || !P.alive || P.hp >= P.maxHp || (P.act && P.act.lock)) {
        return;
      }

      if (!(R.rel.sorbo && sorbo)) {
        R.pot--;
        pesa(1, 'El frasco pesa en la balanza');
      }

      apunta('frasco');

      sorbo = false;
      G.heal(P.maxHp * (jura('sinpan') ? 0.18 : 0.36));

      if (R.rel.brasa) {
        X.regalaPulso(keepsVigil(getCls()) ? 50 : 100);
      }

      sfx('heal');
      paint();
    },
    /** muestra u oculta una pieza sin perder lo que da */
    wearSet: cambiaConjunto,
    /** salta a una sala (consola y pruebas) */
    irA: (id) => enter(id),
    /** deja la sala en paz sin pelear (consola y pruebas) */
    pacifica() {
      if (!R.cleared) {
        clearAll();
        cola = [];
        despeja();
      }
    },
    /** pone en un hueco la pieza de un traje; repetir sobre la puesta la muestra u oculta */
    ponePieza(slot, n) {
      if (!R.armario[n].includes(slot)) {
        return;
      }

      if (R.puesto[slot] === n) {
        return API.toggleGear(slot);
      }

      R.pone[slot] = n;
      R.oculta = R.oculta.filter((s) => s !== slot);
      stats();
      P.hp = Math.min(P.hp, P.maxHp);
      viste();
      sfx('barrier_gain');
      save();
      paint();
    },
    toggleGear(slot) {
      R.oculta = R.oculta.includes(slot) ? R.oculta.filter((s) => s !== slot) : [...R.oculta, slot];
      viste();
      save();
    },
    /** cambia las reliquias del mostrador */
    get precioRenovar() {
      return renewPrice(R.tiradas[R.id] || 0);
    },
    renueva() {
      const cost = API.precioRenovar;

      if (R.gold < cost || reliquias().length <= R.oferta.length) {
        return false;
      }

      R.gold -= cost;
      R.tiradas[R.id] = (R.tiradas[R.id] || 0) + 1;
      mostrador(R.id, true);
      sfx('ui_click');
      save();
      paint();
      return true;
    },
    /** guarda una reliquia para la próxima tienda; volver a tocarla la suelta */
    aparta(id) {
      R.apartada = R.apartada === id ? null : id;
      sfx('ui_click');
      save();
    },
    apunta,
    // ---- yunque
    templeDe: (n, k) => forgeOf(R.temple, n, k),
    precioForja: (n, k) => forgePrice(forgeOf(R.temple, n, k).t),
    /** ¿esta tienda cambia elementos? */
    get tinta() {
      return ROOMS[R.id].act === 2 || !!ROOMS[R.id].arena;
    },
    forja(n, k, el) {
      const q = forgeOf(R.temple, n, k);
      const cost = precio(el ? DYE_PRICE : forgePrice(q.t));

      if (R.gold < cost || !R.armario[n].includes(k) || (el ? !API.tinta : q.t >= FORGE_MAX)) {
        return false;
      }

      R.gold -= cost;
      R.favor = false;
      R.temple[n + k] = el ? { ...q, el } : { ...q, t: q.t + 1 };
      stats(0);
      sfx('parry', P.pos, { pitch: 0.7, vol: 0.7 });
      save();
      paint();
      return true;
    },
    // ---- encargos
    /** los dos de esta tienda; ninguno si ya se trató aquí o si no queda otra tienda por delante */
    get ofrece() {
      if (R.encargo || R.tratos[R.id] || !/^(umbral|mercado|orilla|barca)$/.test(R.id)) {
        return [];
      }

      const els = new Set(Object.keys(R.owned).map((k) => TAL[getCls()][k]?.el)).size;
      return offerErrands((id) => dice(R.semilla, R.id + id), els);
    },
    estadoEncargo: () => R.encargo && errandState(R.encargo.id, R.encargo.n),
    acepta(id) {
      if (!API.ofrece.includes(id)) {
        return false;
      }

      R.encargo = { id, de: R.id, n: 0 };
      R.tratos[R.id] = 1;
      sfx('barrier_gain');
      save();
      return true;
    },
    // ---- balanza
    get presta() {
      return enEgipto() && !!ROOMS[R.id].shop && !R.deudas[R.id];
    },
    pideOro() {
      if (!API.presta) {
        return false;
      }

      R.deudas[R.id] = 1;
      R.gold += DEBT.gold;
      pesa(DEBT.load, 'La balanza te prestó');
      save();
      paint();
      return true;
    },
    /** vende lo que sobra: la última pieza de un traje o una reliquia */
    vende(kind, id) {
      if (kind === 'ropa') {
        const L = R.armario[id];

        if (!L.length) {
          return false;
        }

        // antes lo que otro traje ya tapa
        const w = wornSlots(R.conj, R.armario, R.pone);
        const k = L.findLast((x) => w[x] !== id) ?? L[L.length - 1];
        R.gold += pieceWorth(L.length);
        L.splice(L.indexOf(k), 1);
        delete R.temple[id + k];

        if (R.pone[k] === id) {
          delete R.pone[k];
        }

        viste();
      } else {
        if (!R.rel[id]) {
          return false;
        }

        delete R.rel[id];
        R.gold += RELIC_WORTH;
      }

      stats();
      P.hp = Math.min(P.hp, P.maxHp);
      sfx('ui_click');
      save();
      paint();
      return true;
    },
    buy(kind, id) {
      const c = getCls();

      if (R.dev?.kind === 'campo') {
        // lo que se compra en el campo se repone al salir de aquí
        queueMicrotask(() => {
          R.gold = PLENTY.gold;
          paint();
        });
      }

      if (kind === 'ult') {
        if (R.definitiva || !ULTS[c] || R.gold < precio(ULT_COST)) {
          return false;
        }

        R.gold -= precio(ULT_COST);
        R.definitiva = true;
        P.alma = 0;
      } else if (kind === 'skill') {
        const s = SKILLS[c][id];

        if (R.owned[id] || R.gold < precio(s.cost)) {
          return false;
        }

        R.gold -= precio(s.cost);
        R.owned[id] = true;
      } else if (kind === 'ropa') {
        // id: el traje. Siempre se compra la pieza que sigue
        const cost = precio(piecePrice(R.armario[id].length));

        if (!nextGear(R.armario[id]) || R.gold < cost) {
          return false;
        }

        R.gold -= cost;
        estrena(id);
      } else if (kind === 'rel') {
        if (R.rel[id] || R.gold < precio(R.precioRel)) {
          return false;
        }

        R.gold -= precio(R.precioRel);
        R.rel[id] = 1;
      } else {
        const u = UPG[id];
        const n = R.upg[id] || 0;

        if (n >= u.max || R.gold < precio(u.cost(n))) {
          return false;
        }

        R.gold -= precio(u.cost(n));
        R.upg[id] = n + 1;

        if (id === 'frasco') {
          R.potMax++;
          R.pot++;
        }

        stats(0);
      }

      R.favor = false;
      sfx('barrier_gain');
      save();
      paint();
      X.paintSlots();
      return true;
    },
    /** beber el recuerdo de un compañero o guardárselo */
    elige(b) {
      const q = FU.frasco;

      if (!q) {
        return;
      }

      R.frascos[R.id] = 1;
      FU.quitaFrasco();

      if (b) {
        R.rel[q.rel] = 1;
        R.bebi.push(q.h);
        fx.pillar?.(P.pos.clone().setY(0.03), {
          color: 0x9a5cff,
          h: 5,
          dur: 1,
        });
        sfx('heal', P.pos, { pitch: 0.6 });
        ui.cine.note(REL[q.rel][0], inHisWords(REL[q.rel][1]));
      } else {
        R.vinc.push(q.h);
        sfx('barrier_gain');
        ui.cine.note('Guardado', 'Te recuerda: tu vínculo golpea más fuerte');
      }

      stats(0);
      save();
      paint();
    },
    devuelvePiedras() {
      const n = Object.keys(R.piedras).length;

      if (!n || R.devueltas) {
        return;
      }

      R.devueltas = true;

      if (n >= 9) {
        R.nueve = true;
        R.potMax++;
        R.pot++;
      }

      stats(0);
      G.heal(P.maxHp * 0.3);
      sfx('fury_max');
      ui.toast(
        n >= 9
          ? 'Nueve. Están todas. A Ebbe se le cierran los ojos un momento'
          : `Cuenta ${n}. Le faltan ${9 - n}, y siempre le faltan`,
      );
      save();
      paint();
    },
    /** tras vencer a Vharos se puede seguir: la misma partida cruza al pantano */
    aAnnwn() {
      audio.nana?.(false, 0);
      R.pot = R.potMax;
      P.hp = P.maxHp;
      R.pts += CROSSING_GIFT;
      go(() => enter('escudos'));
    },
    limpiaBarro: () => mud.load?.(-2),
    /** hasta tres piezas puestas que se pueden dejar en el lodo */
    sueltas: () =>
      GEAR_ORDER.filter((s) => R.puesto[s] !== undefined)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map((slot) => ({ slot, name: SETS[getCls()][R.puesto[slot]].pieces[slot] })),
    suelta(slot) {
      const n = R.puesto[slot];

      if (n === undefined) {
        return;
      }

      R.hundida = { slot, n };
      R.armario[n] = R.armario[n].filter((s) => s !== slot);
      stats();
      P.hp = Math.min(P.hp, P.maxHp);
      viste();
      save();
      paint();
    },
    /** quién espera la llamada en esta tierra */
    get espera() {
      if (R.dev) {
        return FRIEND_IDS.find((h) => h === R.amigo) || FRIEND_IDS.find((h) => h !== getCls());
      }

      return R.active && !R.trialOn
        ? waiting({ espera: R.amigo, llamadas: R.llamadas, bebi: R.bebi }, landOf(ROOMS[R.id]))
        : null;
    },
    /** por qué no acude nadie */
    get sinEspera() {
      return R.llamadas[landOf(ROOMS[R.id])]
        ? 'Ya acudió una vez en esta tierra'
        : R.amigo && R.bebi.includes(R.amigo)
          ? `${FRIENDS[R.amigo].name} ya no te recuerda`
          : 'Habla con alguien junto al fuego y acudirá cuando lo llames';
    },
    gastaLlamada() {
      if (R.dev) {
        const i = FRIEND_IDS.indexOf(API.espera);
        R.amigo =
          FRIEND_IDS[(i + 1) % FRIEND_IDS.length] === getCls()
            ? FRIEND_IDS[(i + 2) % FRIEND_IDS.length]
            : FRIEND_IDS[(i + 1) % FRIEND_IDS.length];
        return;
      }

      R.llamadas[landOf(ROOMS[R.id])] = 1;
      save();
      paint();
    },
    /** recuerdos guardados: hacen más fuerte y más frecuente el vínculo */
    get bonds() {
      return R.active ? R.vinc.length : 0;
    },
    puertas,
    memo,
    precio,
    cambiaPremios,
    /** velas que quedan, si se juró */
    get velas() {
      return jura('velas') ? 3 - R.deaths : 0;
    },
    /** llena un cuenco de La mesa larga; lo del cuerpo se nota en el acto */
    llena(id) {
      if (!memo.fill(id)) {
        return false;
      }

      if (id === 'frasco') {
        R.potMax++;
        R.pot++;
      }

      stats(0);
      P.hp = P.maxHp;
      sfx('fury_max');
      save();
      paint();
      return true;
    },
    /** jurar o desdecirse, solo antes de salir de La Víspera */
    jurar(id) {
      if (R.id !== 'umbral' || !memo.swear(id)) {
        return false;
      }

      R.jura = memo.oaths;
      sfx('rune', P.pos, { pitch: 0.8 });
      save();
      return true;
    },
    /** Mala hierba: una vez por tierra, el golpe mortal no lo es */
    resiste() {
      if (!lleno('aguante') || R.aguante[tierra()]) {
        return false;
      }

      R.aguante[tierra()] = 1;
      fx.pillar?.(P.pos.clone().setY(0.03), { color: 0x9ccf6a, h: 5, dur: 0.9 });
      sfx('guard_break', P.pos);
      ui.cine.note('Mala hierba', 'Te levantas. En esta tierra no habrá otra');
      save();
      return true;
    },
    /** fuerza del campeón, la que usan daño y aliados */
    abreCofre: (i) => chest.take(i),
    /** cifra que resume lo que lleva; `extra` cambia algo para comparar una compra */
    poder(extra = {}) {
      const c = getCls();
      const n = extra.conj ?? R.conj;
      const closet = R.armario.map((L, i) => (i === n && extra.piezas ? extra.piezas : L));
      let dones = 0;

      for (const k in R.vup) {
        dones += +R.vup[k] || 0;
      }

      return powerOf({
        lvl: R.lvl,
        filo: (R.upg.filo || 0) + (extra.filo || 0),
        malla: (R.upg.malla || 0) + (extra.malla || 0),
        b: gearBonus(
          c,
          n,
          closet,
          extra.forja ? { ...R.temple, ...extra.forja } : R.temple,
          n === R.conj ? R.pone : {},
        ),
        sk: Object.keys(R.owned).length + (R.definitiva ? 1 : 0) + (extra.sk || 0),
        dones,
        rel: Object.keys(R.rel).length + (extra.rel || 0),
      });
    },
    /** poder con el que esta sala se pelea de igual a igual */
    get pide() {
      // el campo no pide nada
      return ROOMS[R.id]?.arena ? 0 : powerFor(R.id);
    },
    /** qué retrato le toca: con lo que lleva en la cabeza, o sin nada */
    get cara() {
      return face();
    },
    get vigor() {
      return R.active ? vigorOf(R.lvl) : 6;
    },
    get outfit() {
      return R.active ? R.ropa.filter((s) => !R.oculta.includes(s)) : null;
    },
    get entrada() {
      return !!ent || scenes.on;
    },
    escena: scenes,
    saltaEntrada() {
      if (scenes.on) {
        scenes.skip();
        return;
      }

      if (ent && ent.t > 0.5) {
        ent.t = 9;
      }
    },
    leccion: LEC,
    FU,
    get cola() {
      return cola;
    },
    /** árbol: puntos por nodo. En la sala de pruebas hay un juego aparte por clase y no se gastan */
    puntos: (c) => (R.active ? R.vup : (SB[c] ||= {})),
    rango: (c, s, k) => +API.puntos(c)[s + k] || 0,
    guardar() {
      save();
      paint();
      X.paintSlots();
    },
    aprender(c, s, k) {
      const u = API.puntos(c);
      const n = +u[s + k] || 0;

      if (
        (s !== OFICIO && API.locked(c, s)) ||
        traba(u, s, k, R.active ? R.lvl : undefined) ||
        (R.active && R.pts <= 0)
      ) {
        return false;
      }

      if (R.active) {
        R.pts--;
      }

      u[s + k] = n + 1;
      cuerpo(s);
      return true;
    },
    devolver(c, s, k) {
      const u = API.puntos(c);
      const n = +u[s + k] || 0;

      if (!n) {
        return false;
      }

      const q = { ...u, [s + k]: n - 1 };

      if (!valida(q, s)) {
        return false;
      }

      if (n > 1) {
        u[s + k] = n - 1;
      } else {
        delete u[s + k];
      }

      if (R.active) {
        R.pts++;
      }

      cuerpo(s);
      return true;
    },
    reiniciar(c) {
      const u = API.puntos(c);

      for (const s of [...ELS, OFICIO]) {
        if (R.active) {
          R.pts += gastado(u, s);
        }
      }

      for (const k in u) {
        delete u[k];
      }

      cuerpo(OFICIO);
    },
    interactuar() {
      if (!R.active || ent) {
        return false;
      }

      if (prueba?.cine) {
        prueba.saltar(st);
        return true;
      }

      const q = cerca();

      if (!q) {
        return false;
      }

      q.f();
      return true;
    },
    saltar() {
      if (R.active && prueba?.cine) {
        prueba.saltar(st);
        return true;
      }

      return false;
    },
    get prueba() {
      return prueba;
    },
    PR,
    ecos,
    inCombat: () => R.active && enemies.some((e) => !e.dead),
    canShop: () => R.active && (nearShop || R.dev?.kind === 'campo'),
    get foe() {
      return foe;
    },
    get mech() {
      return mech;
    },
    get wave() {
      return wave;
    },
    enter,
    startBoss,
    gain,
    go,
    get shopPos() {
      return shopPos;
    },
    warm(draw) {
      stage.show(ROOMS.umbral);

      for (const p of PIL) {
        p.g.visible = p.up = true;
      }

      show(true, true, true);
      PR.ver(true);
      ecos.ver(true);
      FU.ver(true);

      for (const p of [...BRA]) {
        p.f.visible = p.g.visible = p.ring.visible = true;
      }

      for (const p of PLA) {
        p.g.visible = true;
      }

      for (const p of PIL) {
        p.g.visible = true;
      }

      for (const s of SKY) {
        s.visible = true;
      }

      puertas.ver(true);
      mesaL.ver(true);
      ember.visible = shopG.visible = true;
      stage.warm(draw);
      scenes.warm(draw, X.camera);
      draw();
      PR.ver(false);
      ecos.ver(false);
      FU.ver(false);
      puertas.ver(false);
      mesaL.ver(false);

      for (const p of PIL) {
        p.up = false;
      }

      show(false, false, false);
      shopG.visible = false;
      stage.toArena();
    },
    update(dt, rdt) {
      stage.update(performance.now() / 1000, rdt);

      if (fade) {
        fade.t += rdt;

        if (!fade.done && fade.t > 0.38) {
          fade.done = true;
          fade.fn();
        }

        panels.fade(
          fade.done ? Math.max(0, 1 - (fade.t - 0.5) / 0.45) : Math.min(1, fade.t / 0.34),
        );

        if (fade.t > 0.95) {
          fade = null;
        }
      }

      if (!R.active || espera) {
        return;
      }

      ctx.dimStep(rdt);
      const d = ROOMS[R.id];

      if (scenes.on) {
        panels.noise(null);
        scenes.update(rdt);
        return;
      }

      panels.noise(foe?.ear && foe.mode === 'combate' && !foe.dead && !ent ? foe : null);

      if (prueba) {
        prueba.update(dt, performance.now() / 1000, st);
      }

      mud.update(dt);

      if (!P.alive) {
        if (promptOn) {
          X.ui.cine.prompt(null);
          promptOn = false;
        }

        return;
      }

      R.time += rdt;

      if (ent) {
        entrada(rdt);
        return;
      }

      puertas.update(rdt, performance.now() / 1000, !!fade);
      mesaL.update(performance.now() / 1000);
      FU.update(rdt, performance.now() / 1000);
      chest.update(performance.now() / 1000);
      LEC.update(dt);
      ecos.update(rdt, performance.now() / 1000);

      {
        const q = cerca();

        if (q) {
          const s = toScreen(q.p);
          X.ui.cine.prompt({ key: 'X', label: q.l, x: s.x, y: s.y, on: true });
          promptOn = true;
        } else if (promptOn) {
          X.ui.cine.prompt(null);
          promptOn = false;
        }
      }

      nearShop = !!shopPos && Math.hypot(P.pos.x - shopPos.x, P.pos.z - shopPos.z) < 3;

      if (R.id === 'fosa' && !R.cleared && !fade) {
        if (prueba.lleno()) {
          for (const e of enemies) {
            if (!e.dead) {
              acaba(e);
            }
          }

          despeja();
        } else if ((pend -= dt) <= 0) {
          pend = 1.9;
          const n = enemies.filter((e) => !e.dead).length;

          if (n < 4) {
            const T = ['melee', 'melee', 'melee', 'melee', 'archer', 'huskarl'];
            const t = T[(Math.random() * 6) | 0];
            const s = Math.random() < 0.5 ? -1 : 1;
            const e = spawnAt(t, s * rnd(4, 11), rnd(-8, 8));

            if (e) {
              e.aware = true;
            }
          }
        }
      }

      if (d.waves && !R.cleared && !fade) {
        if (cola.length) {
          if ((gota -= dt) <= 0 && vivos() < tope()) {
            gota = 1.1;
            sale(cola.shift());
          }
        } else if (!enemies.some((e) => !e.dead) && (pend -= dt) <= 0) {
          pend = 1.3;
          nextWave();
        }
      }

      // Hora corta: quien se demora pelea contra más
      if (
        jura('hora') &&
        d.waves &&
        wave >= 0 &&
        !R.cleared &&
        !fade &&
        (prisa -= dt) <= 0 &&
        tarde < 4
      ) {
        prisa = 9;
        tarde++;
        ui.toast('Se acabó la hora: llegan refuerzos');
        sale('melee', true);
        sale('archer', true);
      }

      if (d.titan && foe && !foe.dead) {
        if (foe.mode !== 'combate') {
          barre();
          addT = 7;
        } else if ((R.tPhase || 1) >= 2) {
          refuerzos(dt, 'anomalia', R.tPhase - 1, 9);
        }
      }

      // el taller pidió empezar en una mecánica: se la salta hasta ese umbral en cuanto se puede pelear
      if (R.desde && foe?.mode === 'combate') {
        const { gates } = foe.D;
        const n = R.desde;
        R.desde = 0;
        foe.gate = Math.min(n - 1, gates.length);
        foe.phase = foe.gate + 1;
        foe.hp = foe.maxHp * (gates[n - 1] ?? 0.04);
        foe.pendGate = n <= gates.length;
      }

      if (d.dios && !R.cleared && !foe && !fade && (wait -= dt) <= 0) {
        startBoss();
      }

      if (d.boss && !d.dios && R.bossI < 4 && !(R.dev?.kind === 'jefe' && R.cleared)) {
        if (!foe || foe.dead) {
          if (R.bossI < 4 && !fade && (wait -= dt) <= 0) {
            startBoss();
          }
        }

        mech?.update(dt, performance.now() / 1000);
        orienta();

        if (foe && !foe.dead && !fade && !ent) {
          const w = foe.ward;
          const f = foe.phase || 1;
          const L = foe.type === 'legendario';
          refuerzos(dt, foe.type, L ? 1 + (f > 1) : w ? 2 + f : 2, L ? 9 : w ? 5.2 - f * 0.4 : 8);
        }
      }

      // un dios que ya mostró su primera mecánica no vuelve a pelear solo
      if (d.dios && REF[d.dios] && foe && (foe.dead || foe.mode === 'mecanica')) {
        // al abrir una mecánica, o al caer el dios, se van: la sala queda limpia para leerla
        for (const e of enemies) {
          if (e.add && !e.guardian && !e.dead) {
            acaba(e);
          }
        }

        addT = 5;
      }

      if (d.dios && REF[d.dios] && foe && !foe.dead && !fade && !ent && foe.mode === 'combate') {
        const f = foe.phase || 1;

        if (f > 1) {
          refuerzos(dt, d.dios, Math.min(2, f - 1), 15 - f * 1.5);
        }
      }

      hazard(dt);

      if (R.cleared && !fade) {
        for (const s of d.exits) {
          const g = stage.cur.gates[s];

          if (
            g?.open &&
            g.k > 0.6 &&
            Math.hypot(P.pos.x - g.pos.x, P.pos.z - g.pos.z) < 1.35 &&
            d.next[s]
          ) {
            sfx('swap');
            const n = d.next[s];
            go(() => enter(n, s));
            break;
          }
        }
      }

      if ((snapHint -= rdt) < 0) {
        snapHint = 0.25;
        paint();
      }
    },
  };
  Object.defineProperties(R, Object.getOwnPropertyDescriptors(API));
  return R;
}
