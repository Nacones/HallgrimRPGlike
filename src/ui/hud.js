// HALLGRIM — interfaz. createUI(opts, cb) se monta sola en document.body.
// cb = { onSpawn(type,n,element|null), onClear(), onOption(key,val), onRestart(), onResume(),
//        onStart(classId), onClass(id) }
//   onSpawn(type,n,el): melee, archer, huskarl, berserker, brute, nigromante, jarl u 'oleada' (con jefe)
// v3: ui.boss({name,frac,poise,phase,element}|null) · ui.setBarrier(v,max) · ui.warn(texto,'dodge'|'parry')
//     ui.passive({label,frac,text}|null) · damage kinds 'veneno' y 'bloqueo'
//     enemyBars(list): {x,y,frac,visible,element,mark,tier:1..5,poise:0..1 (1 = rota, se ve en tier>=3),
//                       poison:0..8, exposed:bool}
// La UI gestiona Tab (main NO debe escucharla), G (guía), Esc (cerrar) y Enter. Las teclas 1-5,
// 6/7/8 y 0 son de main: al cambiar de clase, main llama a ui.setClass(id).

import { CHOICES } from '../core/config.js';
import { createCine } from './cinematic.js';
import { createEncounter } from './encounter.js';
import { keyLabel } from './glyphs.js';
import { createMenu } from './menu.js';
import { pintarGrietas } from './broken-clock.js';
import { createHeroPlate } from './hero-plate.js';
import { createVigil } from './vigil-hud.js';

const STORE = 'hallgrim.opciones';
const CLASS_STORE = 'hallgrim.clase';
const DEF = {
  parryReflect: true,
  parryStun: true,
  parrySlow: true,
  parryCounter: true,
  enemyAI: true,
  godMode: false,
  noCooldown: false,
  hitboxes: false,
  autoSpawn: false,
  gore: true,
  ragdoll: true,
  classSwapFree: true,
  shake: 0.7,
  volume: 0.7,
  musicVol: 0.5,
  quality: 'auto',
  escala: 'auto',
  texturas: 'auto',
  sombras: 'auto',
  bordes: 'auto',
  oclusion: 'auto',
  particulas: 'auto',
  vida: true,
  fpsMax: 'libre',
  verFps: false,
  spawnElement: 'random',
  camDin: true,
  destellos: false,
  brillo: 0.5,
  resplandor: 0.5,
  reflejos: true,
  niebla: true,
  hud: 0.5,
  vibra: 0.7,
  padZona: 0.3,
  padAyuda: true,
  padIconos: 'auto',
};

// ---------- elementos: color + silueta propia (se distinguen también sin color) ----------
const ELEMENTS = [
  {
    id: 'fuego',
    name: 'Fuego',
    key: 'Q',
    color: '#ff6a1f',
    d: 'M13 1c1 5-5 7-5 12 0 2 1 3 2 3-1-3 2-5 3-7 0 4 4 5 3 9 2-1 3-3 2-6 3 3 3 5 2 8-1 3-4 4-8 4s-8-3-8-8C4 9 12 8 13 1z',
  },
  {
    id: 'hielo',
    name: 'Hielo',
    key: 'E',
    color: '#7cc6ea',
    d: 'M10.8 1h2.4v22h-2.4zM3.07 18.54 1.87 16.46 20.93 5.46 22.13 7.54zM1.87 7.54 3.07 5.46 22.13 16.46 20.93 18.54zM7 3l5 3 5-3v3l-5 3-5-3zM7 21v-3l5-3 5 3v3l-5-3z',
  },
  {
    id: 'rayo',
    name: 'Rayo',
    key: 'R',
    color: '#f5cf62',
    d: 'M14 1 4 14h6l-2 9 12-14h-7l3-8z',
  },
  {
    id: 'tierra',
    name: 'Tierra',
    key: 'F',
    color: '#9aa35a',
    d: 'M1 22 8 9l4 7 3-4 8 10zM9 1h6l3 3-3 4H9L6 4z',
  },
  {
    id: 'sombra',
    name: 'Sombra',
    key: 'C',
    color: '#9d68e6',
    d: 'M15 2C8 3 3 7 3 13s5 10 11 10c3 0 6-2 7-5-5 2-11-1-11-7 0-4 2-7 5-9z',
  },
  {
    id: 'luz',
    name: 'Luz',
    key: 'V',
    color: '#ffe7b8',
    d: 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM12 0l2 5h-4zM12 24l-2-5h4zM0 12l5-2v4zM24 12l-5 2v-4zM3.500 3.500l5 2-3 3zM20.500 3.500l-2 5-3-3zM3.500 20.500l2-5 3 3zM20.500 20.500l-5-2 3-3z',
  },
];
const EL = Object.fromEntries(ELEMENTS.map((e) => [e.id, e]));
const elSvg = (id, cls = '') =>
  EL[id]
    ? `<svg class="hg-el ${cls}" viewBox="-1 -1 26 26" aria-label="${EL[id].name}" fill="${EL[id].color}"><path d="${EL[id].d}"/></svg>`
    : '';

const svg = (body) =>
  `<svg viewBox="0 0 48 48" aria-hidden="true" fill="currentColor">${body}</svg>`;
const DASH_ICON = svg(
  '<path d="M20 8h9l15 16-15 16h-9l14-16z"/><path d="M6 13h7l11 11-11 11H6l10-11z"/><path d="M2 22h8v4H2z"/>',
);
const ULT_ICON = svg(
  '<path d="M24 2l5 15 16-3-12 11 9 14-15-6-3 13-3-13-15 6 9-14L3 14l16 3z"/><circle cx="24" cy="24" r="4" fill="#0b0a0e"/>',
);
const EMBLEM = {
  // escudo redondo con espada cruzada detrás
  guerrero: svg(
    '<path d="M40 2l6-1-1 6-9 10-5-5zM12 31l5 5-5 5 1 3-3 3-9-9 3-3 3 1z"/><path fill-rule="evenodd" d="M24 7a17 17 0 1 1 0 34 17 17 0 0 1 0-34zm0 5a12 12 0 1 0 0 24 12 12 0 0 0 0-24z"/><path d="M24 16l8 8-8 8-8-8z"/>',
  ),
  // arco largo tensado con flecha
  cazador: svg(
    '<path d="M10 2c17 4 25 12 25 22S27 42 10 46l-1-4c14-4 21-10 21-18S23 10 9 6z"/><path d="M10 4 4 24l6 20 1.500-.500L7 24l4.500-19.500z"/><path d="M3 22.500h35v3H3zM36 17l11 7-11 7 3-7zM2 18l7 4.500H4zM2 30l7-4.500H4z"/>',
  ),
  // maza de aletas con aureola
  sacerdote: svg(
    '<path fill-rule="evenodd" d="M24 1c9 0 16 3 16 7s-7 7-16 7S8 12 8 8s7-7 16-7zm0 3c-6 0-11 2-11 4s5 4 11 4 11-2 11-4-5-4-11-4z"/><path d="M21 17h6l2 3 8-1-4 7 4 7-8-1-2 3h-6l-2-3-8 1 4-7-4-7 8 1z"/><path d="M22 34h4v13h-4zM19 44h10v3H19z"/>',
  ),
  // hoz ritual y ojo
  brujo: svg(
    '<path d="M14 46l4-4V24C5 20 6 6 22 2c11-2 20 3 23 12-6-6-13-8-20-6-9 3-9 10-1 13l-1 25-4 2z"/><path fill-rule="evenodd" d="M25 31c5-7 15-7 21 0-6 7-16 7-21 0zm10.500-4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/>',
  ),
  // dos dagas cruzadas
  // bastón con cristal y tres runas
  mago: svg(
    '<path d="M21 20h6v27h-6z"/><path d="M24 1l8 9-8 10-8-10z"/><path d="M10 8l3 3c-3 5-1 10 5 12v4C8 25 5 16 10 8zM38 8l-3 3c3 5 1 10-5 12v4c10-2 13-11 8-19z"/><path d="M7 30l4 5-4 5-4-5zM41 30l4 5-4 5-4-5z"/>',
  ),
  picaro: svg(
    '<path d="M3 2l11 5 18 20-5 5L9 13zM45 2l-11 5-18 20 5 5 18-19z"/><path d="M34 26l4 4-3 3 8 8-2 5-5 2-8-8-3 3-4-4zM14 26l-4 4 3 3-8 8 2 5 5 2 8-8 3 3 4-4z"/>',
  ),
};

const skills = (list) =>
  list.map(([name, desc, cd], i) => ({
    id: ELEMENTS[i].id,
    key: ELEMENTS[i].key,
    name,
    desc,
    cd,
  }));
const DEFAULT_CLASSES = [
  {
    id: 'guerrero',
    label: 'Guerrero',
    hero: 'Hallgrim',
    title: 'Espada y escudo. Aguanta y rompe.',
    passive: {
      name: 'Furia',
      desc: 'Cada golpe sube tu suerte de golpe certero. Los pesados lanzan una onda.',
    },
    skills: skills([
      ['Tajo Volcánico', 'Tajo que abre una fisura de fuego'],
      ['Juicio Glacial', 'Clava la espada: picos de hielo en línea'],
      ['Escudo Tormenta', 'Lanza el escudo, rebota con rayos'],
      ['Sismo', 'Golpe de escudo radial'],
      ['Embestida Umbral', 'Carga de sombra que arrastra'],
      ['Égida Solar', 'Cúpula que deshace saetas'],
    ]),
  },
  {
    id: 'cazador',
    label: 'Cazador',
    hero: 'Ylva',
    title: 'Arco de cuchillas. Dispara fuerte y gira de cerca.',
    passive: {
      name: 'Cinco flechas',
      desc: 'Solo vuelven hiriendo de cerca. La cargada es de sombra.',
    },
    skills: skills([
      ['Flecha de Brea Viva', 'Se clava; un tajo la revienta'],
      ['Molino de Escarcha', 'Tres vueltas que avanzan y congelan'],
      ['Arco del Trueno', 'Lanza el arco girando y vuelve'],
      ['Raíces Atadoras', 'Flecha que ata y junta'],
      ['Paso del Cuervo', 'Cruza cortando entre cuervos'],
      ['Flecha del Alba', 'Gasta todo el carcaj de un tiro'],
    ]),
  },
  {
    id: 'sacerdote',
    label: 'Sacerdote',
    hero: 'Osvald',
    title: 'Maza y relicario. Cura y condena.',
    passive: {
      name: 'Fe que protege',
      desc: 'Los ataques básicos te dan un escudo según el daño.',
    },
    skills: skills([
      ['', ''],
      ['Sagrario de Hielo', 'Encierro que cura y congela'],
      ['Martillo del Cielo', 'Rayo donde apuntas'],
      ['Santuario de Piedra', 'Círculo que cura y ralentiza'],
      ['La Puerta Abierta', 'Definitiva de sombra y luz'],
      ['Himno', 'Gasta el escudo en una nova de luz'],
    ]),
  },
  {
    id: 'brujo',
    label: 'Brujo',
    hero: 'Morvane',
    title: 'Hoz ritual. Domina el terreno.',
    passive: {
      name: 'Sed de sangre',
      desc: 'Los ataques básicos cuerpo a cuerpo te roban vida.',
    },
    skills: skills([
      ['Meteorito', 'Cae donde apuntas'],
      ['Orbe de Invierno', 'Orbe lento que suelta esquirlas'],
      ['Cadena de Rayos', 'Salta entre enemigos'],
      ['Colmillos de Tierra', 'Picos en línea'],
      ['Sima', 'Atrae a los enemigos'],
      ['Rayo Prisma', 'Haz canalizado'],
    ]),
  },
  {
    id: 'mago',
    label: 'Mago',
    hero: 'Eldrid',
    title: 'Bastón rúnico. Golpea para cargar.',
    passive: { name: 'Tres runas', desc: '' },
    skills: skills([
      ['Meteorito', ''],
      ['Orbe de Invierno', ''],
      ['Cadena de Rayos', ''],
      ['Monolitos', ''],
      ['Salto entre Horas', ''],
      ['Rayo Prisma', ''],
    ]),
  },
  {
    id: 'picaro',
    label: 'Pícaro',
    hero: 'Sigrun',
    title: 'Dos dagas. Entra, corta y desaparece.',
    passive: {
      name: 'Veneno',
      desc: 'Cada golpe deja una carga de veneno (hasta 8) que sigue dañando.',
    },
    skills: skills([
      ['Frascos de Brasa', 'Tres frascos en arco'],
      ['Dagas de Escarcha', 'Abanico de dagas'],
      ['Paso Relámpago', 'Cruza como el rayo'],
      ['Abrojos de Piedra', 'Zona de púas'],
      ['Danza de Sombras', 'Invisible, con dos sombras'],
      ['Destello', 'Ciega y deja expuesto'],
    ]),
  },
];

// ids de v1 que siguen funcionando
const ALIAS = {
  blades: 'fuego',
  judgement: 'hielo',
  throw: 'rayo',
  quake: 'tierra',
  charge: 'sombra',
};

const REACTIONS = [
  ['vapor', 'fuego', 'hielo', 'Vapor'],
  ['sobrecarga', 'fuego', 'rayo', 'Sobrecarga'],
  ['magma', 'fuego', 'tierra', 'Magma'],
  ['fuego_negro', 'fuego', 'sombra', 'Fuego negro'],
  ['nova_solar', 'fuego', 'luz', 'Nova solar'],
  ['superconductor', 'hielo', 'rayo', 'Superconductor'],
  ['permafrost', 'hielo', 'tierra', 'Permafrost'],
  ['noche_eterna', 'hielo', 'sombra', 'Noche eterna'],
  ['prisma', 'hielo', 'luz', 'Prisma'],
  ['magnetismo', 'rayo', 'tierra', 'Magnetismo'],
  ['tormenta_vacio', 'rayo', 'sombra', 'Tormenta del vacío'],
  ['juicio_celeste', 'rayo', 'luz', 'Juicio celeste'],
  ['tumba', 'tierra', 'sombra', 'Tumba'],
  ['floracion', 'tierra', 'luz', 'Floración'],
  ['eclipse', 'sombra', 'luz', 'Eclipse'],
].map(([id, a, b, name]) => ({ id, a, b, name, desc: '' }));

// enemigos por FUERZA (no por tamaño): [nombre del nivel, tecla, [tipo, nombre]...]
const TIERS = [
  [
    'Pequeños',
    '7',
    [
      ['melee', 'Draugr'],
      ['archer', 'Brujo arquero'],
    ],
  ],
  ['Medianos', '7', [['huskarl', 'Huskarl']]],
  ['Medianos plus', '8', [['berserker', 'Berserker']]],
  [
    'Grandes',
    '8',
    [
      ['brute', 'Coloso'],
      ['nigromante', 'Nigromante'],
    ],
  ],
  [
    'Muy grandes',
    '9',
    [
      ['jarl', 'Jarl del Túmulo'],
      ['coloso', 'Vörnir'],
      ['reina', 'Ysolde'],
      ['heraldo', 'Ósk'],
      ['legendario', 'El Sin Nombre'],
      ['anomalia', 'Anomalía'],
    ],
  ],
];
/** los de la segunda tierra: solo en el banco de pruebas */
const SUN_TIER = [
  ['neit', 'Arquera de Neit'],
  ['ra', 'Seguidor de Ra'],
  ['osiris', 'Guardián de Osiris'],
  ['thot', 'Estudiante de Thot'],
  ['bastet', 'Hija de Bastet'],
  ['anubis', 'Pesador de Anubis'],
  ['hijo', 'Hijo de Sobek'],
  ['faraon', 'El Rey sin Nombre'],
];
const ANNWN_TIER = [
  ['ahogado', 'Ahogado con escudo'],
  ['fatuo', 'Fuego fatuo'],
  ['druida', 'Druida de tejo'],
  ['sabueso', 'Sabueso de Arawn'],
  ['gorro', 'Gorro Rojo'],
  ['banshee', 'Banshee'],
];
// habilidades para la guía: [nombre, 'r' esquivar | 'o' para el golpe | '' aviso, cómo responder]
const FOE_GUIDE = {
  melee: ['Rápido y frágil', [['Hachazos', 'o', 'Para el golpe o un paso atrás.']]],
  archer: [
    'Castiga desde lejos',
    [['Orbe', 'o', 'Para el golpe y lo devuelves, o muévete de lado.']],
  ],
  huskarl: [
    'Escudo y lanza',
    [
      [
        'Muro de escudo',
        '',
        'Bloquea de frente los ligeros sin elemento: rodéalo o usa pesado o habilidad.',
      ],
      ['Estocada', 'o', 'Lanza recta: para el golpe o paso lateral.'],
      ['Embestida de escudo', 'o', 'Para el golpe, o apártate de su línea.'],
    ],
  ],
  berserker: [
    'Dos hachas, veloz',
    [
      ['Hachazos', 'o', 'Tres golpes, el último tarda: para el golpe o sal de su alcance.'],
      ['Tijera', 'o', 'Para el golpe al cerrar los brazos.'],
      [
        'Salto aniquilador',
        'r',
        'Esquiva fuera del círculo justo antes de que caiga. Con furia salta dos veces.',
      ],
      ['Torbellino', 'r', 'Corre en curva; al parar queda mareado.'],
      ['Furia', 'r', 'Bajo 40 %: aléjate del rugido.'],
    ],
  ],
  brute: [
    'Golpes que hunden el suelo',
    [
      ['Barrido', 'o', 'Media vuelta de maza: para el golpe o retrocede.'],
      ['Sísmico', 'r', 'Tres anillos con un hueco: cruza por él o con una esquiva.'],
      ['Carga', 'r', 'Sal de lado; al chocar queda expuesto.'],
      ['Lluvia de rocas', 'r', 'No te quedes quieto: sal de cada círculo.'],
    ],
  ],
  nigromante: [
    'Frágil pero letal',
    [
      ['Lanza de almas', '', 'Tres orbes: muévete de lado.'],
      ['Barrido de báculo', 'o', 'Para el golpe o retrocede.'],
      ['Cortina de almas', 'r', 'Sal del círculo a sus pies y cruza la espiral por los huecos.'],
      ['Prisión', 'r', 'Sal por la puerta del anillo o con una esquiva: luego estalla el centro.'],
      ['Desvanecerse', 'r', 'Aléjate de donde estaba: deja una explosión.'],
      ['Alzar muertos', '', 'Revive 2 draugr: aprovecha para pegarle.'],
    ],
  ],
  coloso: [
    'Jefe · armadura de basalto',
    [
      [
        'Embate',
        'r',
        'En la mazmorra, colócate con un pilar agrietado detrás y aparta en el último momento: al chocar pierde armadura.',
      ],
      [
        'Mazazo y barrido',
        'o',
        'Para el golpe, o sal de la zona. El mazazo lanza un anillo: crúzalo con una esquiva.',
      ],
      ['Pisotón', 'r', 'Castiga a quien se queda pegado.'],
      ['Lluvia de basalto', 'r', 'Sigue moviéndote.'],
    ],
  ],
  reina: [
    'Jefa · égida de escarcha',
    [
      ['Guja', 'o', 'Dos tajos: el segundo pega más.'],
      ['Lanzas de hielo', '', 'Abanico: pasa entre dos o para el golpe.'],
      ['Ventisca', 'r', 'Anillos con puertas: cruza por el hueco.'],
      ['Hileras de picos', 'r', 'Quédate entre dos líneas.'],
      ['Deslizarse', 'o', 'Aparece a tu lado y corta: para el golpe.'],
    ],
  ],
  heraldo: [
    'Jefe · velo estelar',
    [
      ['Orbes', '', 'Cambia de dirección entre disparos.'],
      ['Constelación', 'r', 'Una de cada cuatro estrellas cae donde vas a estar.'],
      ['Brazos de la Rueda', 'r', 'Gira con ellos o crúzalos con una esquiva.'],
      ['Vacío', 'r', 'Corre hacia fuera antes de que se cierre.'],
    ],
  ],
  legendario: [
    'Anomalía · un solo oficio cada vez',
    [
      [
        'El oficio',
        '',
        'Cada partida recuerda uno: el escudo del guerrero o las dagas de la ladrona. No lo cambia.',
      ],
      ['Costra viva', '', 'Cambia de elemento. Combina dos distintos para romperla.'],
      ['La sima', 'r', 'Se le abre el pecho y te arrastra: corre hacia fuera del círculo.'],
      ['Destello dorado', '', 'Va a parar tu golpe: no pegues ligero.'],
      ['Aliento', '', 'Cuando se queda sin él no puede esquivar: ese es tu momento.'],
      ['Frasco', '', 'Golpéalo mientras bebe y lo pierde.'],
    ],
  ],
  anomalia: [
    'Coloso · tres rostros',
    [
      [
        'Manos clavadas',
        '',
        'Tras cada golpe una mano queda en el suelo unos latidos: es tu momento de pegar.',
      ],
      [
        'Palma y puños',
        'r',
        'Sal del círculo. Desde el segundo rostro el golpe se repite como un eco.',
      ],
      ['Barrido', 'r', 'Cruza la mano con una esquiva o sal de su franja.'],
      ['Garra', 'r', 'Colócate entre los surcos de los dedos.'],
      ['Rayo del corazón', 'r', 'Rodea el haz y castiga las manos que lo sujetan.'],
      [
        'Agarre',
        'r',
        `Círculo de fuego: esquiva justo antes. Si te atrapa, pulsa <kbd>${keyLabel('X', 'A')}</kbd> muy rápido.`,
      ],
      ['Sima', 'r', 'Corre hacia fuera antes de que se cierre.'],
      [
        'Brazo quebrado',
        '',
        `Llena la barra fina, acércate y pulsa <kbd>${keyLabel('X')}</kbd>: trepas y golpeas el corazón cuando el anillo se vuelva dorado.`,
      ],
    ],
  ],
  jarl: [
    'Jefe de tres rostros',
    [
      ['Cadena de tres', 'o', 'El tercero espera: no te adelantes.'],
      ['Estocada', 'o', 'Para el golpe o paso lateral.'],
      ['Barrido giratorio', 'o', 'Para el golpe o sal del círculo.'],
      [
        'Ejecución',
        'r',
        'Línea larga: esquiva de lado. Desde el segundo rostro abre grietas a los lados: vuelve al centro.',
      ],
      ['Lunas', 'o', 'Dos: para el golpe o esquiva a través.'],
      ['Círculo de espadas', 'r', 'Muévete entre los círculos.'],
      ['Tumba', 'r', 'Tres anillos: entra en la zona que ya estalló.'],
      ['Cambio de rostro', 'r', 'Aléjate cinco pasos.'],
    ],
  ],
};
const pips = (n) =>
  `<span class="hg-pips" aria-label="fuerza ${n} de 5">${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(5 - n)}</span>`;
const PARRY = [
  ['parryReflect', 'Devolver saeta'],
  ['parryStun', 'Aturdir cercano'],
  ['parrySlow', 'Cámara lenta'],
  ['parryCounter', 'Contraataque cargado'],
];
const FLAGS = [
  ['enemyAI', 'IA enemiga'],
  ['godMode', 'Invencible'],
  ['noCooldown', 'Sin recargas'],
  ['classSwapFree', 'Cambio de clase sin espera'],
  ['hitboxes', 'Ver hitboxes'],
  ['autoSpawn', 'Aparición automática'],
  ['gore', 'Sangre y desmembramiento'],
  ['ragdoll', 'Físicas de trapo'],
];

// rueda de ventajas: el ciclo de cuatro y el par sombra/luz
function wheelSvg() {
  const node = (id, x, y) =>
    `<g transform="translate(${x} ${y})"><circle r="25" fill="#0d0f12" stroke="${EL[id].color}" stroke-width="2"/><path d="${EL[id].d}" fill="${EL[id].color}" transform="translate(-15 -19) scale(1.25)"/><text y="19" text-anchor="middle">${EL[id].name}</text></g>`;
  const arrow = (d) =>
    `<path d="${d}" fill="none" stroke="#d9cfb8" stroke-width="2.500" marker-end="url(#hg-tip)"/>`;
  return `<svg class="hg-wheel" viewBox="0 0 260 330" role="img" aria-label="Fuego vence a Hielo, Hielo a Tierra, Tierra a Rayo, Rayo a Fuego. Sombra y Luz se vencen entre sí.">
  <defs><marker id="hg-tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0l10 5-10 5z" fill="#d9cfb8"/></marker></defs>
  ${arrow('M158 38Q205 52 219 98')}${arrow('M219 152Q205 198 158 212')}${arrow('M102 212Q55 198 41 152')}${arrow('M41 98Q55 52 102 38')}
  <text x="130" y="121" text-anchor="middle" class="big">×1,6</text><text x="130" y="140" text-anchor="middle">la flecha vence</text>
  ${node('fuego', 130, 30)}${node('hielo', 220, 125)}${node('tierra', 130, 220)}${node('rayo', 40, 125)}
  <path d="M100 295h60" stroke="#d9cfb8" stroke-width="2.500" marker-end="url(#hg-tip)" marker-start="url(#hg-tip)"/>
  <text x="130" y="285" text-anchor="middle">×1,6</text>
  ${node('sombra', 60, 295)}${node('luz', 200, 295)}</svg>`;
}

// iconos para el canvas de barras: tipo = placa en rombo; marca = anillo con muescas
function makeSprite(el, mark) {
  const c = document.createElement('canvas');
  c.width = c.height = 48;
  const g = c.getContext('2d');
  const p = new Path2D(el.d);
  g.beginPath();

  if (mark) {
    g.arc(24, 24, 20, 0, Math.PI * 2);
  } else {
    g.moveTo(24, 1);
    g.lineTo(47, 24);
    g.lineTo(24, 47);
    g.lineTo(1, 24);
    g.closePath();
  }

  g.fillStyle = '#0a0b0ee8';
  g.fill();
  g.lineWidth = mark ? 5 : 3;
  g.strokeStyle = mark ? el.color : '#777c87';

  if (mark) {
    g.setLineDash([12, 3.7]);
  }

  g.stroke();
  const s = mark ? 1.15 : 1;
  g.translate(24 - 12 * s, 24 - 12 * s);
  g.scale(s, s);
  g.fillStyle = el.color;
  g.fill(p);
  return c;
}

// grano de hierro y trenza tallada: se pintan una vez (sin filtros SVG en tiempo de pintado)
function makeTextures() {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  c.width = c.height = 96;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const img = g.createImageData(96, 96);

  for (let i = 0; i < img.data.length; i += 4) {
    const v = rnd() < 0.5 ? 0 : 210;
    img.data[i] = v;
    img.data[i + 1] = v * 0.96;
    img.data[i + 2] = v * 0.9;
    img.data[i + 3] = rnd() * 22;
  }

  g.putImageData(img, 0, 0);
  g.lineCap = 'round';

  for (let i = 0; i < 26; i++) {
    // arañazos y picaduras
    const x = rnd() * 96;
    const y = rnd() * 96;
    g.strokeStyle = i % 2 ? '#ffffff14' : '#00000040';
    g.lineWidth = i % 5 ? 0.7 : 1.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rnd() * 9 - 4, y + rnd() * 3);
    g.stroke();
  }

  const grain = c.toDataURL();
  c.width = 32;
  c.height = 12;

  const strand = (phase, color, w) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();

    for (let x = -2; x <= 34; x++) {
      g[x === -2 ? 'moveTo' : 'lineTo'](x, 6 + Math.sin((x / 32) * Math.PI * 2 + phase) * 3.6);
    }

    g.stroke();
  };

  for (const p of [0, Math.PI]) {
    strand(p, '#000', 4.4);
    strand(p, '#8d836f', 2.2);
  }

  const css = document.documentElement.style;
  css.setProperty('--grano', `url(${grain})`);
  css.setProperty('--trenza', `url(${c.toDataURL()})`);
}

// marcos de barra por fuerza: cuanto más fuerte, más ancho, más metal y más remates
const BAR = [
  null,
  { w: 34, h: 3, metal: '#46434a' },
  { w: 46, h: 5, metal: '#6d6a72' },
  { w: 56, h: 6, metal: '#a39a88' },
  { w: 70, h: 7, metal: '#9c5b38' },
  { w: 88, h: 8, metal: '#b79bff' },
];
const PAD = 10;

function makeFrame(tier, dpr) {
  const { w, h: bh, metal } = BAR[tier];
  const c = document.createElement('canvas');
  const W = w + PAD * 2;
  const H = bh + PAD * 2;
  c.width = Math.ceil(W * dpr);
  c.height = Math.ceil(H * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const x = PAD;
  const y = PAD;
  const x2 = x + w;
  const ym = y + bh / 2;

  const poly = (pts, fill) => {
    g.beginPath();
    pts.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };

  g.fillStyle = '#050607';
  g.fillRect(x - 2, y - 2, w + 4, bh + 4);

  if (tier >= 2) {
    g.strokeStyle = metal;
    g.lineWidth = 1;
    g.strokeRect(x - 1.5, y - 1.5, w + 3, bh + 3);
  }

  g.fillStyle = '#2a1212';
  g.fillRect(x, y, w, bh);

  for (const [a, d] of [
    [x, -1],
    [x2, 1],
  ]) {
    if (tier === 1) {
      g.fillStyle = metal;
      g.fillRect(a + (d < 0 ? -2 : 0), y - 2, 2, bh + 4);
    }

    if (tier === 2) {
      poly(
        [
          [a, y - 3],
          [a + d * 4, y - 1],
          [a + d * 4, y + bh + 1],
          [a, y + bh + 3],
        ],
        metal,
      );
      g.fillStyle = '#0a0b0d';
      g.fillRect(a + d * 2 - 1, ym - 1, 2, 2);
    }

    if (tier === 3) {
      poly(
        [
          [a, y - 4],
          [a + d * 9, ym],
          [a, y + bh + 4],
          [a + d * 3, ym],
        ],
        metal,
      );
    }

    if (tier >= 4) {
      poly(
        [
          [a - d * 3, y - 2],
          [a + d * 4, y - 3],
          [a + d * 9, y - 8],
          [a + d * 7, ym],
          [a + d * 9, y + bh + 8],
          [a + d * 4, y + bh + 3],
          [a - d * 3, y + bh + 2],
          [a + d, ym],
        ],
        metal,
      );
      g.fillStyle = '#0a0b0d';
      g.fillRect(a + d * 3 - 1, ym - 1, 2, 2);
    }
  }

  if (tier === 5) {
    g.strokeStyle = '#7a4628';
    g.strokeRect(x - 3.5, y - 3.5, w + 7, bh + 7);
    const m = x + w / 2;
    poly(
      [
        [m, y - 10],
        [m + 7, y - 3],
        [m, y + 1],
        [m - 7, y - 3],
      ],
      metal,
    );
    poly(
      [
        [m, y - 7],
        [m + 3, y - 3],
        [m, y - 1],
        [m - 3, y - 3],
      ],
      '#8c1a14',
    );
  }

  return { c, W, H };
}

// gota de veneno con el número de cargas
function makePoison(n) {
  const c = document.createElement('canvas');
  c.width = 36;
  c.height = 36;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = '#4fbf3a';
  g.strokeStyle = '#051204';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(9, 1);
  g.bezierCurveTo(12, 6, 16, 9, 16, 12);
  g.arc(9, 11, 7, 0, Math.PI);
  g.bezierCurveTo(2, 9, 6, 6, 9, 1);
  g.closePath();
  g.stroke();
  g.fill();
  g.font = '900 10px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 3;
  g.strokeText(n, 9, 12);
  g.fillStyle = '#f0ffe8';
  g.fillText(n, 9, 12);
  return c;
}

function h(tag, cls, parent, html) {
  const e = document.createElement(tag);

  if (cls) {
    e.className = cls;
  }

  if (html != null) {
    e.innerHTML = html;
  }

  if (parent) {
    parent.appendChild(e);
  }

  return e;
}

// Lo que ocurre sobre la interfaz no llega al juego. Las "subidas" solo se
// frenan si la pulsación empezó dentro (así no se queda un botón "pegado").
function shield(el) {
  let inside = false;
  const stop = (e) => e.stopPropagation();

  for (const t of ['pointerdown', 'mousedown']) {
    el.addEventListener(t, (e) => {
      inside = true;
      e.stopPropagation();

      if (e.target.tagName !== 'INPUT') {
        e.preventDefault();
      }
    });
  }

  for (const t of ['pointerup', 'mouseup']) {
    el.addEventListener(t, (e) => {
      if (inside) {
        e.stopPropagation();
      }
    });
  }

  for (const t of ['click', 'dblclick', 'auxclick', 'wheel']) {
    el.addEventListener(t, stop, { passive: true });
  }

  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  addEventListener(
    'mouseup',
    () =>
      setTimeout(() => {
        inside = false;
      }, 0),
    true,
  );
}

export function createUI(opts = {}, cb = {}) {
  const call = (name, ...a) => {
    try {
      cb[name]?.(...a);
    } catch (e) {
      console.error(e);
    }
  };

  // ---------- opciones guardadas ----------
  const state = {};
  let saved = null;

  try {
    saved = JSON.parse(localStorage.getItem(STORE));
  } catch {
    /* sin almacenamiento o dato roto */
  }

  if (!saved || typeof saved !== 'object') {
    saved = {};
  }

  if (!saved._q4) {
    delete saved.quality;
  } // desde esta versión la calidad empieza en automática

  const valid = (k, v) =>
    typeof v === typeof DEF[k] &&
    (typeof v !== 'number' || (v >= 0 && v <= 1)) &&
    (!CHOICES[k] || CHOICES[k].includes(v)) &&
    (k !== 'spawnElement' || v === 'random' || !!EL[v]);
  const restored = [];

  for (const k in DEF) {
    const base = opts[k] ?? DEF[k];
    state[k] = valid(k, saved[k]) ? saved[k] : base;

    if (state[k] !== base) {
      restored.push(k);
    }

    opts[k] = state[k];
  }

  if (restored.length) {
    setTimeout(() => restored.forEach((k) => call('onOption', k, state[k])), 0);
  }

  function setOpt(k, v) {
    state[k] = opts[k] = v;

    if (k === 'hud') {
      hudScale(v);
    }

    try {
      localStorage.setItem(STORE, JSON.stringify({ ...state, _q4: 1 }));
    } catch {
      /* modo privado */
    }

    call('onOption', k, v);
  }

  const hudScale = (v) =>
    document.documentElement.style.setProperty('--ht', (0.78 + v * 0.56).toFixed(3));
  hudScale(state.hud ?? 0.5);
  makeTextures();
  pintarGrietas();
  let fpsEl = null;
  const root = h('div', 'hg', document.body);

  // ---------- barras de enemigos (un canvas, sprites precalculados, sin sombras) ----------
  const bars = h('canvas', 'hg-bars', root);
  const g = bars.getContext('2d');
  let dpr = 1;
  let frames = [];
  let sigN = 0;
  const sig = new Int32Array(1024);
  let dx0 = 1e9;
  let dy0 = 1e9;
  let dx1 = -1e9;
  let dy1 = -1e9; // zona pintada en el fotograma anterior

  function sizeBars() {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    bars.width = innerWidth * dpr;
    bars.height = innerHeight * dpr;
    frames = BAR.map((b, t) => b && makeFrame(t, dpr));
    sigN = 0;
    dx1 = -1e9;
  }

  sizeBars();
  addEventListener('resize', sizeBars);
  const sprites = {};

  for (const el of ELEMENTS) {
    sprites[el.id] = {
      type: makeSprite(el, false),
      mark: makeSprite(el, true),
    };
  }

  const drops = [1, 2, 3, 4, 5, 6, 7, 8].map(makePoison);
  const elIndex = Object.fromEntries(ELEMENTS.map((e, i) => [e.id, i + 1]));

  function enemyBars(list) {
    // firma entera de lo que se ve: si no cambia, no se repinta
    let n = 0;
    let same = true;
    let i;
    let b;
    const len = list ? Math.min(list.length, 140) : 0;
    const blink = (performance.now() / 140) & 1;

    for (i = 0; i < len; i++) {
      b = list[i];

      if (!b.visible) {
        continue;
      }

      const a = b.x | 0;
      const c = b.y | 0;
      const d = (b.frac * 200) | 0;
      const t = b.tier | 0;
      const p = ((b.poise || 0) * 50) | 0;
      const e =
        (elIndex[b.element] || 0) * 1000 +
        (elIndex[b.mark] || 0) * 100 +
        (b.poison | 0) * 4 +
        (b.exposed ? 1 + blink : 0) +
        ((b.costra * 40) | 0) * 10000 +
        (elIndex[b.shieldEl] || 0) * 1e6;

      if (
        sig[n] !== a ||
        sig[n + 1] !== c ||
        sig[n + 2] !== d ||
        sig[n + 3] !== t * 100 + p ||
        sig[n + 4] !== e
      ) {
        same = false;
        sig[n] = a;
        sig[n + 1] = c;
        sig[n + 2] = d;
        sig[n + 3] = t * 100 + p;
        sig[n + 4] = e;
      }

      n += 5;
    }

    if (same && n === sigN) {
      return;
    }

    sigN = n;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (dx1 > dx0) {
      g.clearRect(dx0, dy0, dx1 - dx0, dy1 - dy0);
    }

    dx0 = dy0 = 1e9;
    dx1 = dy1 = -1e9;

    for (i = 0; i < len; i++) {
      b = list[i];

      if (!b.visible) {
        continue;
      }

      const t = b.tier >= 1 && b.tier <= 5 ? b.tier | 0 : 1;
      const st = BAR[t];
      const fr = frames[t];
      const x = Math.round(b.x - st.w / 2);
      const y = Math.round(b.y);
      const f = b.frac > 1 ? 1 : b.frac > 0 ? b.frac : 0;
      g.drawImage(fr.c, x - PAD, y - PAD, fr.W, fr.H);
      g.fillStyle = '#b3201a';
      g.fillRect(x, y, st.w * f, st.h);
      g.fillStyle = '#e8654a';
      g.fillRect(x, y, st.w * f, 1);

      if (t >= 3 && b.poise != null) {
        const p = b.poise > 1 ? 1 : b.poise > 0 ? b.poise : 0;
        g.fillStyle = '#050607';
        g.fillRect(x + 3, y + st.h + 3, st.w - 6, 4);
        g.fillStyle = p >= 0.999 ? '#fff4dc' : '#e0a93c';
        g.fillRect(x + 4, y + st.h + 4, (st.w - 8) * p, 2);
      }

      if (b.costra > 0) {
        g.fillStyle = '#050607';
        g.fillRect(x - 1, y - 9, st.w + 2, 7);
        g.fillStyle = EL[b.shieldEl].color;
        g.fillRect(x, y - 8, st.w * b.costra, 5);
      }

      if (b.name) {
        g.font = '600 13px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillStyle = '#050607';
        g.fillText(b.name, b.x + 1, y - 9);
        g.fillStyle = '#ffd9a0';
        g.fillText(b.name, b.x, y - 10);
      }

      if (b.exposed) {
        // expuesto: barra dorada que parpadea
        g.fillStyle = blink ? '#fff1c0' : '#c8901e';
        g.fillRect(x, y - 6, st.w, 3);
      }

      // con escudo, el icono dice qué elemento lo rompe
      const type = sprites[b.costra > 0 ? b.shieldEl : b.element];
      const mark = sprites[b.mark];

      if (type) {
        g.drawImage(type.type, x - 27, y + st.h / 2 - 10, 20, 20);
      }

      if (mark) {
        g.drawImage(mark.mark, x + st.w - 12, y - 32, 23, 23);
      }

      if (b.poison > 0) {
        g.drawImage(drops[Math.min(8, b.poison | 0) - 1], x + st.w + 9, y + st.h / 2 - 10, 18, 18);
      }

      if (x - 62 < dx0) {
        dx0 = x - 62;
      }

      if (y - 34 < dy0) {
        dy0 = y - 34;
      }

      if (x + st.w + 62 > dx1) {
        dx1 = x + st.w + 62;
      }

      if (y + 24 > dy1) {
        dy1 = y + 24;
      }
    }
  }

  // vida y postura del héroe, sobre su cabeza
  const mini = h('div', 'hg-mini', root);
  mini.innerHTML = '<u><i></i></u><u><i></i></u>';
  const [miniHp, miniPos] = [...mini.children].map((e) => e.firstChild);
  const seen = { on: null, hp: -1, posture: -1, low: null };

  function heroBars(b) {
    if (seen.on !== b.on) {
      seen.on = b.on;
      mini.classList.toggle('on', b.on);
    }

    if (!b.on) {
      return;
    }

    mini.style.transform = `translate3d(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px,0)`;

    if (Math.abs(seen.hp - b.hp) > 0.004) {
      seen.hp = b.hp;
      miniHp.style.transform = `scaleX(${b.hp.toFixed(3)})`;
    }

    if (Math.abs(seen.posture - b.posture) > 0.008) {
      seen.posture = b.posture;
      miniPos.style.transform = `scaleX(${b.posture.toFixed(3)})`;
      mini.classList.toggle('rota', b.posture < 0.5);
    }

    if (seen.low !== b.low > 0) {
      seen.low = b.low > 0;
      mini.classList.toggle('baja', seen.low);
    }
  }

  const fx = h('div', 'hg-numbers', root);
  const low = h('div', 'hg-lowhp', root);

  // ---------- HUD ----------
  const hud = h('div', 'hg-hud', root);
  // clases
  const classes = DEFAULT_CLASSES.slice();
  let classId = 'guerrero';

  try {
    const c = localStorage.getItem(CLASS_STORE);

    if (classes.some((k) => k.id === c)) {
      classId = c;
    }
  } catch {
    /* sin almacenamiento */
  }

  const current = () => classes.find((c) => c.id === classId) || classes[0];

  const picker = h('div', 'hg-classes', hud);
  shield(picker);
  const plate = createHeroPlate(hud);
  const vit = plate.body;

  const meter = (cls, name) => {
    const w = h('div', 'hg-meter ' + cls, vit);
    h('span', 'hg-mname', w, name);
    const num = h('span', 'hg-mnum', w);
    const track = h('div', 'hg-track', w);
    const ghost = h('i', 'hg-ghost', track);
    const fill = h('i', 'hg-fill', track);
    let shown = -1;
    let numShown = null;
    let topShown = null;

    return (v, max) => {
      const f = max > 0 ? Math.max(0, Math.min(1, v / max)) : 0;
      const n = Math.ceil(Math.max(0, v));

      const top = Math.round(max);

      if (n !== numShown || top !== topShown) {
        numShown = n;
        topShown = top;
        num.innerHTML = `${n}<small> / ${top}</small>`;
      }

      if (Math.abs(f - shown) < 0.002) {
        return;
      }

      shown = f;
      fill.style.transform = ghost.style.transform = `translateX(${((f - 1) * 100).toFixed(2)}%)`;
    };
  };

  const hpSet = meter('hg-hp', 'Vida');
  const stSet = meter('hg-st', 'Aliento');
  const puSet = meter('hg-pu', 'Pulso');
  let lowV = 0;

  function setHP(v, max) {
    hpSet(v, max);
    const o =
      max > 0 && v > 0 && v / max < 0.3 ? Math.round((1 - (v / max / 0.3) * 0.6) * 20) / 20 : 0;

    if (o === lowV) {
      return;
    }

    lowV = o;
    low.style.opacity = o;
    low.style.visibility = o ? 'visible' : 'hidden';
  }

  // escudo: placa de luz sobre la vida
  const hpBox = vit.querySelector('.hg-hp');
  const shieldFill = h('i', 'hg-barrier', hpBox.querySelector('.hg-track'));
  const shieldNum = h('span', 'hg-bnum', hpBox);
  let barF = 0;
  let barN = 0;

  function setBarrier(v, max) {
    const f = v > 0 && max > 0 ? Math.min(1, Math.ceil((v / max) * 200) / 200) : 0;
    const n = v > 0 ? Math.ceil(v) : 0;

    if (n !== barN) {
      barN = n;
      shieldNum.textContent = n ? '+' + n : '';
    }

    if (f === barF) {
      return;
    }

    barF = f;
    shieldFill.style.transform = `scaleX(${f})`;
  }

  // medidor de la pasiva de clase
  const pasEl = h('div', 'hg-pas', vit);
  const pasName = h('span', '', pasEl);
  const pasFill = h('i', '', h('div', '', pasEl));
  const pasPips = h('em', 'hg-pips', pasEl);
  const pasText = h('b', '', pasEl);
  pasEl.hidden = true;
  const ps = { on: false, label: null, text: null, f: -1 };

  function passive(d) {
    if (!d) {
      if (ps.on) {
        ps.on = false;
        pasEl.hidden = true;
      }

      return;
    }

    if (!ps.on) {
      ps.on = true;
      pasEl.hidden = false;
    }

    if (d.label !== ps.label) {
      pasName.textContent = ps.label = d.label;
    }

    const text = d.text ?? '';

    if (text !== ps.text) {
      pasText.textContent = ps.text = text;
    }

    // las flechas se cuentan de un vistazo: una muesca por cada una
    const pip = d.pips ? d.pips.join('/') : '';

    if (pip !== ps.pip) {
      ps.pip = pip;
      pasEl.classList.toggle('pips', !!pip);
      pasPips.innerHTML = d.pips
        ? Array.from(
            { length: d.pips[1] },
            (_, i) => `<i${i < d.pips[0] ? ' class="on"' : ''}></i>`,
          ).join('')
        : '';
    }

    const f = Math.round(Math.max(0, Math.min(1, d.frac || 0)) * 100) / 100;

    if (f !== ps.f) {
      ps.f = f;
      pasFill.style.transform = `scaleX(${f})`;
      pasEl.classList.toggle('full', f >= 1);
    }
  }

  const bar = h('div', 'hg-skills', hud);
  const slots = {};

  const makeSlot = (id, key, name, icon) => {
    const s = h('div', 'hg-skill', bar);
    s.dataset.id = id;
    const face = h('div', 'hg-face', s);
    const art = h('span', 'hg-art', face, icon);
    const veil = h('i', 'hg-veil', face);
    const num = h('b', 'hg-secs', face);
    const flash = h('i', 'hg-flash', face);
    const kbd = h('kbd', '', s, keyLabel(key));
    const label = h('span', 'hg-sname', s, name);

    if (EL[id]) {
      s.style.setProperty('--el', EL[id].color);
    }

    slots[id] = { s, art, kbd, label, veil, num, flash, f: 0, t: '' };
  };

  for (const e of ELEMENTS) {
    makeSlot(e.id, e.key, e.name, elSvg(e.id));
  }

  makeSlot('dash', 'Espacio', 'Dash', DASH_ICON);
  makeSlot('ult', 'Z', 'Definitiva', ULT_ICON);

  /** la definitiva del campeón y si ya la compró; sin comprar, se ve cerrada */
  function ultState(u, mine) {
    const s = slots.ult;
    s.s.hidden = !u;

    if (u) {
      s.label.textContent = u.name;
      s.s.title = `${u.name}: ${u.desc}`;
      s.s.style.setProperty('--el', '#' + u.color.toString(16).padStart(6, '0'));
      s.s.classList.toggle('locked', !mine);
    }
  }

  // Osvald tiene su propia interfaz: el altar con las doce velas
  const vigil = createVigil(hud, {
    icon: elSvg,
    color: (id) => EL[id].color,
    dashIcon: DASH_ICON,
  });
  const altar = () => classId === 'sacerdote';

  // frac = parte de la recarga que FALTA (1 recién usada, 0 lista); secs = segundos restantes
  function setCooldown(id, frac, secs) {
    if (altar()) {
      return vigil.setCooldown(id, frac, secs);
    }

    const s = slots[ALIAS[id] || id];

    if (!s) {
      return;
    }

    let f = secs != null && secs <= 0 ? 0 : Math.max(0, Math.min(1, frac || 0));
    f = Math.round(f * 100) / 100;
    const t = f > 0 && secs > 0 ? (secs < 1 ? secs.toFixed(1) : String(Math.ceil(secs))) : '';

    if (f !== s.f) {
      if (f === 0 && s.f > 0) {
        flashSkill(id);
      }

      s.f = f;
      s.s.style.setProperty('--f', f);
      s.s.classList.toggle('cooling', f > 0);
    }

    if (t !== s.t) {
      s.num.textContent = s.t = t;
    }
  }

  /** enciende las teclas cuyo elemento rompe un escudo cercano. `set`: elementos */
  function calls(set) {
    for (const id in slots) {
      slots[id].s.classList.toggle('llama', set.has(slots[id].el || id));
    }

    vigil.calls?.(set);
  }

  /** pulso que pide la habilidad y si alcanza */
  function coste(id, n, ok) {
    if (altar()) {
      return vigil.cost(id, n, ok);
    }

    const s = slots[id];

    if (!s || (s.cst === n && s.ok === ok)) {
      return;
    }

    if (!s.ce) {
      s.ce = h('em', 'hg-cst', s.s);
    }

    if (s.cst !== n) {
      s.ce.textContent = s.cst = n;
    }

    s.ok = ok;
    s.s.classList.toggle('caro', !ok);
  }

  /** elemento actual, bloqueo y variante de una ranura */
  function slotState(id, d) {
    if (altar()) {
      return vigil.state(id, d);
    }

    const s = slots[id];

    if (!s) {
      return;
    }

    if (s.el !== d.el) {
      s.el = d.el;
      s.art.innerHTML = elSvg(d.el);
      s.s.style.setProperty('--el', EL[d.el].color);
    }

    s.s.classList.toggle('locked', !!d.locked);
    s.s.dataset.v = d.v || 0;
  }

  function flashSkill(id) {
    if (altar()) {
      return vigil.flash(id);
    }

    const s = slots[ALIAS[id] || id];
    s?.flash.animate([{ opacity: 0.95 }, { opacity: 0 }], {
      duration: 320,
      easing: 'ease-out',
    });
    s?.s.animate([{ transform: 'translateY(-6px)' }, { transform: 'none' }], {
      duration: 220,
      easing: 'ease-out',
    });
  }

  // estados temporales sobre la barra
  const buffBox = h('div', 'hg-buffs', root);
  const chips = [];

  function buffs(list) {
    const n = list ? Math.min(list.length, 8) : 0;

    for (let i = 0; i < n; i++) {
      let c = chips[i];

      if (!c) {
        const e = h('div', 'hg-buff', buffBox);
        c = chips[i] = {
          e,
          name: h('span', '', e),
          time: h('b', '', e),
          id: null,
          label: null,
          secs: null,
        };
      }

      const b = list[i];
      const secs = b.secs > 0 && b.secs < 1e4 ? Math.ceil(b.secs) : 0;

      if (c.id !== b.id) {
        c.id = b.id;
        c.e.hidden = false;
        c.e.style.setProperty('--el', EL[b.id]?.color || '#ffd27a');
      }

      if (c.label !== b.label) {
        c.name.textContent = c.label = b.label;
      }

      if (c.secs !== secs) {
        c.secs = secs;
        c.time.textContent = secs ? secs + ' s' : '';
      }
    }

    for (let i = n; i < chips.length; i++) {
      if (chips[i].id !== null) {
        chips[i].id = null;
        chips[i].e.hidden = true;
      }
    }
  }

  // ---------- combo y avisos ----------
  const comboEl = h('div', 'hg-combo', root);
  const comboN = h('b', '', comboEl);
  const comboL = h('span', '', comboEl, 'golpes seguidos');
  let comboV = 0;
  let comboTimer = 0;

  function combo(n) {
    if (n === comboV) {
      return;
    }

    comboV = n;
    clearTimeout(comboTimer);

    if (!n || n < 2) {
      comboEl.classList.remove('on');
      return;
    }

    comboN.textContent = n;
    comboL.textContent = n >= 30 ? 'carnicería' : n >= 15 ? 'furia' : 'golpes seguidos';
    comboEl.classList.add('on');
    comboN.animate([{ transform: 'scale(1.45)' }, { transform: 'scale(1)' }], {
      duration: 160,
      easing: 'ease-out',
    });
    comboTimer = setTimeout(() => {
      comboEl.classList.remove('on');
      comboV = 0;
    }, 3500);
  }

  const toastEl = h('div', 'hg-toast', root);
  let toastAnim = null;

  function toast(txt, ms = 1800) {
    toastEl.textContent = txt;
    toastAnim?.cancel();
    toastAnim = toastEl.animate(
      [
        { opacity: 0, transform: 'translate(-50%,-10px)' },
        { opacity: 1, transform: 'translate(-50%,0)', offset: 0.1 },
        { opacity: 1, transform: 'translate(-50%,0)', offset: 0.75 },
        { opacity: 0, transform: 'translate(-50%,0)' },
      ],
      { duration: ms },
    );
  }

  // ---------- barra de jefe ----------
  const bossEl = h('div', 'hg-boss', root);
  bossEl.hidden = true;
  const bossHead = h('div', 'hg-boss-head', bossEl);
  const bossIcon = h('i', '', bossHead);
  const bossName = h('b', '', bossHead);
  const bossPhase = h('span', '', bossHead);
  const bossFrame = h('div', 'hg-boss-frame', bossEl);
  const bossTrack = h('div', 'hg-boss-hp', bossFrame);
  const bossGhost = h('i', 'hg-ghost', bossTrack);
  const bossFill = h('i', 'hg-fill', bossTrack);
  const bossPoise = h('i', '', h('div', 'hg-boss-poise', bossEl));
  const bs = {
    on: false,
    name: null,
    element: null,
    phase: null,
    f: -1,
    p: -1,
  };

  function boss(d) {
    if (!d) {
      if (bs.on) {
        bs.on = false;
        bs.name = null;
        bossEl.hidden = true;
        root.classList.remove('hg-has-boss');
      }

      return;
    }

    if (!bs.on) {
      bs.on = true;
      bossEl.hidden = false;
      root.classList.add('hg-has-boss');
    }

    if (bs.name !== d.name) {
      bs.name = d.name;
      bossName.textContent = d.name;
      bs.f = bs.p = -1;
      bs.phase = null;
      bossTrack.querySelectorAll('em').forEach((e) => e.remove());

      // cortes de fase
      for (const g of d.gates || [0.66, 0.33]) {
        h('em', '', bossTrack).style.left = g * 100 + '%';
      }
    }

    bossEl.classList.toggle('titan', !!d.titan);

    if (bs.w !== !!d.ward) {
      bs.w = !!d.ward;
      bossEl.classList.toggle('ward', bs.w);
    }

    if (bs.element !== d.element) {
      bs.element = d.element;
      bossIcon.innerHTML = elSvg(d.element);
    }

    const ph = d.phase | 0;

    if (bs.phase !== ph) {
      const up = bs.phase !== null && ph > bs.phase;
      bs.phase = ph;
      bossEl.classList.toggle('phased', ph > 0);
      bossPhase.textContent = ph
        ? 'Fase ' + ['I', 'II', 'III', 'IV', 'V', 'VI'][Math.min(ph, 6) - 1]
        : '';

      if (up) {
        bossEl.animate(
          [
            { transform: 'translateX(-50%) scale(1.08)' },
            { transform: 'translateX(-50%) scale(1)' },
          ],
          { duration: 420, easing: 'ease-out' },
        );
      }
    }

    const f = Math.round(Math.max(0, Math.min(1, d.frac)) * 500) / 500;

    if (f !== bs.f) {
      bs.f = f;
      bossFill.style.transform =
        bossGhost.style.transform = `translateX(${((f - 1) * 100).toFixed(2)}%)`;
    }

    const p = Math.round(Math.max(0, Math.min(1, d.poise || 0)) * 100) / 100;

    if (p !== bs.p) {
      bs.p = p;
      bossPoise.style.transform = `scaleX(${p})`;
      bossEl.classList.toggle('broken', p >= 1);
    }
  }

  // aviso breve: 'dodge' (rojo, esquiva) o 'parry' (dorado)
  const warnEl = h('div', 'hg-warn', root);
  let warnAnim = null;
  let warnKey = '';
  let warnT = 0;

  function warn(text, kind = 'dodge') {
    const now = performance.now();
    const key = kind + text;

    if (key === warnKey && now - warnT < 700) {
      return;
    }

    warnT = now;

    if (key !== warnKey) {
      warnKey = key;
      warnEl.textContent = text;
      warnEl.className = 'hg-warn ' + kind;
    }

    warnAnim?.cancel();
    warnAnim = warnEl.animate(
      [
        { opacity: 0, transform: 'translate(-50%,0) scale(1.5)' },
        { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.15 },
        { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.75 },
        { opacity: 0, transform: 'translate(-50%,0) scale(.95)' },
      ],
      { duration: 850, easing: 'ease-out' },
    );
  }

  // ---------- números de daño (pool) ----------
  const pool = [];

  for (let i = 0; i < 48; i++) {
    pool.push({
      e: h('div', 'hg-num', fx),
      a: null,
      x: 0,
      y: 0,
      kind: '',
      val: NaN,
      t: -1e9,
    });
  }

  let next = 0;

  function damage(x, y, txt, kind = 'light', color) {
    const now = performance.now();
    const val = typeof txt === 'number' ? txt : /^\d+$/.test(txt) ? +txt : NaN;
    let n = null;

    if (!Number.isNaN(val)) {
      // golpes casi simultáneos en el mismo sitio se suman en un solo número
      for (const p of pool) {
        if (
          p.kind === kind &&
          p.color === color &&
          now - p.t < 110 &&
          !Number.isNaN(p.val) &&
          Math.abs(p.x - x) < 34 &&
          Math.abs(p.y - y) < 34
        ) {
          n = p;
          break;
        }
      }
    }

    const merged = !!n;

    if (!n) {
      n = pool[next];
      next = (next + 1) % pool.length;
    }

    n.val = merged ? n.val + val : val;

    if (kind === 'veneno' || kind === 'bloqueo') {
      color = undefined;
    } // color propio

    if (n.color !== color) {
      n.color = color;
      n.e.style.color =
        typeof color === 'number' ? '#' + color.toString(16).padStart(6, '0') : color || '';
    }

    if (n.kind !== kind) {
      n.e.className = 'hg-num ' + kind;
    }

    n.t = now;
    n.kind = kind;
    n.x = x;
    n.y = y;
    n.e.textContent = Number.isNaN(n.val) ? txt : Math.round(n.val);
    const dx = (Math.random() - 0.5) * 36;
    const big = kind === 'crit' || kind === 'heavy' || kind === 'parry' || kind === 'eficaz';
    const at = (ox, oy, s) =>
      `translate(${(x + ox).toFixed(0)}px,${(y + oy).toFixed(0)}px) translate(-50%,-50%) scale(${s})`;
    n.a?.cancel();
    n.a = n.e.animate(
      [
        { transform: at(0, 0, big ? 1.9 : 1.4), opacity: 1 },
        { transform: at(dx * 0.5, -22, 1), opacity: 1, offset: 0.18 },
        { transform: at(dx * 0.8, -36, 1), opacity: 1, offset: 0.65 },
        { transform: at(dx, -50, 0.85), opacity: 0 },
      ],
      { duration: big ? 950 : 700, easing: 'ease-out' },
    );
  }

  // ---------- reacciones ----------
  let reactions = REACTIONS;
  const rpool = [];

  for (let i = 0; i < 10; i++) {
    rpool.push({ e: h('div', 'hg-react', fx), a: null });
  }

  let rnext = 0;

  function reaction(x, y, nombre, elA, elB) {
    const r = reactions.find((q) => q.id === nombre || q.name === nombre);
    const n = rpool[rnext];
    rnext = (rnext + 1) % rpool.length;
    const a = elA || r?.a;
    const b = elB || r?.b;
    n.e.innerHTML = `${elSvg(a)}<b></b>${elSvg(b)}`;
    n.e.querySelector('b').textContent = r?.name || nombre;
    n.e.style.setProperty('--a', EL[a]?.color || '#d9cfb8');
    n.e.style.setProperty('--b', EL[b]?.color || '#d9cfb8');
    const at = (dy, s) =>
      `translate(${x.toFixed(0)}px,${(y + dy).toFixed(0)}px) translate(-50%,-50%) scale(${s})`;
    n.a?.cancel();
    n.a = n.e.animate(
      [
        { transform: at(-26, 1.7), opacity: 0 },
        { transform: at(-40, 1), opacity: 1, offset: 0.14 },
        { transform: at(-52, 1), opacity: 1, offset: 0.75 },
        { transform: at(-72, 0.92), opacity: 0 },
      ],
      { duration: 1300, easing: 'ease-out' },
    );
  }

  /** ayudas del banco (invencible, sin recargas…): una partida normal empieza siempre sin ellas */
  function resetCheats() {
    for (const k of [
      'enemyAI',
      'godMode',
      'noCooldown',
      'classSwapFree',
      'hitboxes',
      'autoSpawn',
    ]) {
      if (state[k] !== DEF[k]) {
        setOpt(k, DEF[k]);
      }
    }

    repaint.forEach((f) => f());
  }

  // ---------- controles y botones ----------
  const openBtn = h('button', 'hg-btn hg-open', root, 'Banco de pruebas <kbd>Tab</kbd>');
  openBtn.type = 'button';
  shield(openBtn);

  // ---------- menú de pruebas ----------
  const menu = h('aside', 'hg-menu', root);
  menu.setAttribute('aria-label', 'Menú de pruebas');
  shield(menu);
  const scroll = h('div', 'hg-scroll', menu);

  const btn = (parent, label, onClick, cls = '') => {
    const b = h('button', 'hg-btn ' + cls, parent, label);
    b.type = 'button';
    b.tabIndex = -1;
    b.addEventListener('click', onClick);
    return b;
  };

  const head = h('header', '', scroll, '<h2>Banco de pruebas</h2>');
  btn(head, 'Cerrar', () => toggleMenu(false), 'small');

  const stat = h('dl', 'hg-stats', scroll);
  const gpuLine = h('p', 'hg-gpu', scroll);
  gpuLine.style.cssText =
    'margin:6px 0 0;font-size:13px;line-height:1.35;opacity:.8;overflow-wrap:anywhere';
  const statEls = {};

  for (const [k, l] of [
    ['fps', 'FPS'],
    ['enemies', 'Enemigos'],
    ['projectiles', 'Proyectiles'],
    ['dps', 'DPS'],
  ]) {
    const d = h('div', '', stat);
    h('dt', '', d, l);
    statEls[k] = h('dd', '', d, '0');
  }

  const section = (title) => {
    const s = h('section', '', scroll);
    h('h3', '', s, title);
    return s;
  };

  const spawn = section('Invocar enemigos');
  const spawnElement = () => (state.spawnElement === 'random' ? null : state.spawnElement);
  const doSpawn = (type, n) => call('onSpawn', type, n, spawnElement());
  h('span', 'hg-label', spawn, 'Elemento: <b class="hg-elname"></b>');
  const elRow = h('div', 'hg-elpick', spawn);
  const elName = spawn.querySelector('.hg-elname');
  const elBtns = ['random', ...ELEMENTS.map((e) => e.id)].map((id) => {
    const b = btn(
      elRow,
      id === 'random' ? '?' : elSvg(id),
      () => {
        setOpt('spawnElement', id);
        paintEl();
      },
      'small',
    );
    b.dataset.el = id;
    b.title = EL[id]?.name || 'Aleatorio';
    b.setAttribute('aria-label', b.title);
    return b;
  });

  const paintEl = () => {
    for (const b of elBtns) {
      b.setAttribute('aria-pressed', String(b.dataset.el === state.spawnElement));
    }

    elName.textContent = EL[state.spawnElement]?.name || 'Aleatorio';
  };

  paintEl();
  [...TIERS, ['La tierra del sol', '', SUN_TIER], ['Annwn', '', ANNWN_TIER]].forEach(
    ([tier, key, list], i) => {
      h(
        'h4',
        't' + Math.min(5, i + 1),
        spawn,
        `${key ? pips(i + 1) : ''}<span>${tier}</span>${key ? `<kbd>${key}</kbd>` : ''}`,
      );

      for (const [type, name] of list) {
        const row = h('div', 'hg-row', spawn);
        h('span', '', row, name);

        for (const n of /jarl|coloso|reina|heraldo|legendario|anomalia|faraon/.test(type)
          ? [1]
          : [1, 5]) {
          btn(row, '+' + n, () => doSpawn(type, n), 'small spawn').dataset.spawn = type + ':' + n;
        }
      }
    },
  );
  const acts = h('div', 'hg-pair', spawn);
  btn(
    acts,
    'Horda mixta',
    () => {
      doSpawn('melee', 6);
      doSpawn('archer', 3);
      doSpawn('huskarl', 2);
    },
    'blood',
  );
  btn(acts, 'Oleada con jefe', () => doSpawn('oleada', 1), 'blood').dataset.spawn = 'oleada:1';
  btn(spawn, 'Limpiar todos <kbd>0</kbd>', () => call('onClear'), 'wide tight');

  const repaint = [];

  const toggle = (parent, key, label) => {
    const b = btn(
      parent,
      `<i></i>${label}`,
      () => {
        setOpt(key, !state[key]);
        paint();
      },
      'toggle',
    );

    const paint = () => {
      b.setAttribute('aria-pressed', String(state[key]));
    };

    b.dataset.opt = key;
    repaint.push(paint);
    paint();
  };

  const parry = section('Parry perfecto');

  for (const [k, l] of PARRY) {
    toggle(parry, k, l);
  }

  const flags = section('Simulación');

  for (const [k, l] of FLAGS) {
    toggle(flags, k, l);
  }

  const av = section('Imagen y sonido');

  for (const [key, label] of [
    ['shake', 'Sacudida de cámara'],
    ['volume', 'Volumen'],
    ['musicVol', 'Música'],
  ]) {
    const w = h('label', 'hg-slider', av);
    h('span', '', w, label);
    const out = h('output', '', w);
    const inp = h('input', '', w);
    inp.type = 'range';
    inp.min = 0;
    inp.max = 1;
    inp.step = 0.05;
    inp.value = state[key];
    inp.tabIndex = -1;

    const paint = () => {
      out.textContent = Math.round(inp.value * 100) + '%';
      inp.style.setProperty('--v', inp.value * 100 + '%');
    };

    inp.addEventListener('input', () => {
      setOpt(key, +inp.value);
      paint();
    });

    for (const t of ['change', 'pointerup']) {
      inp.addEventListener(t, () => inp.blur());
    }

    paint();
  }

  h('span', 'hg-label', av, 'Calidad gráfica');
  const q = h('div', 'hg-seg', av);
  const qb = ['auto', 'baja', 'media', 'alta', 'ultra'].map((v) => {
    const b = btn(
      q,
      v[0].toUpperCase() + v.slice(1),
      () => {
        setOpt('quality', v);
        paintQ();
      },
      'small',
    );
    b.dataset.q = v;
    return b;
  });
  const paintQ = () =>
    qb.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.q === state.quality)));
  paintQ();
  btn(scroll, 'Guía de combate <kbd>G</kbd>', () => toggleGuide(true), 'wide');
  btn(
    scroll,
    'Reiniciar combate',
    () => {
      hideDeath();
      call('onRestart');
    },
    'wide',
  );

  let menuOpen = false;

  function toggleMenu(b) {
    const v = b === undefined ? !menuOpen : !!b;

    if (v === menuOpen) {
      return;
    }

    menuOpen = v;
    root.classList.toggle('hg-menu-open', v);
    menu.inert = !v;

    if (!v) {
      call('onResume');
    }
  }

  menu.inert = true;
  openBtn.tabIndex = -1;
  openBtn.addEventListener('click', () => toggleMenu());

  let lastStats = 0;

  function stats(s) {
    const now = performance.now();

    if (!menuOpen || now - lastStats < 200) {
      return;
    }

    lastStats = now;

    for (const k in statEls) {
      if (s[k] != null) {
        const t = String(Math.round(s[k]));

        if (statEls[k].textContent !== t) {
          statEls[k].textContent = t;
        }
      }
    }
  }

  let pickEls = [];

  function buildClasses() {
    picker.textContent = '';
    pickEls = [];
    classes.forEach((c, i) => {
      const emblem = EMBLEM[c.rules ?? c.id] || EMBLEM.guerrero;
      const p = btn(
        picker,
        `${emblem}<kbd>${i + 1}</kbd>`,
        () => call('onClass', c.id),
        'hg-emblem',
      );
      p.title = c.passive ? `${c.label} — ${c.passive.name}: ${c.passive.desc}` : c.label;
      p.setAttribute('aria-label', c.label);
      p.dataset.cls = c.id;
      pickEls.push(p);
    });
  }

  function paintClass() {
    const c = current();
    document.documentElement.classList.toggle('es-altar', altar());
    vigil.show(altar());

    for (const b of pickEls) {
      b.setAttribute('aria-pressed', String(b.dataset.cls === c.id));
    }

    plate.hero(c);

    for (const e of ELEMENTS) {
      const sk = c.skills.find((s) => s.id === e.id);
      const slot = slots[e.id];
      const name = sk?.name || e.name;
      const key = sk?.key || e.key;
      slot.label.textContent = name;
      slot.kbd.innerHTML = keyLabel(key);
    }
  }

  function setClass(id) {
    if (!classes.some((c) => c.id === id)) {
      return;
    }

    const changed = id !== classId;
    classId = id;

    try {
      localStorage.setItem(CLASS_STORE, id);
    } catch {
      /* modo privado */
    }

    if (changed) {
      // las recargas son de cada clase: se vacían sin destello y main las vuelve a fijar
      for (const e of ELEMENTS) {
        const s = slots[e.id];
        s.f = 0;
        s.t = '';
        s.num.textContent = '';
        s.s.style.setProperty('--f', 0);
        s.s.classList.remove('cooling');
      }

      paintClass();
    }
  }

  /** nombre de cada habilidad con la variante y el elemento que lleva ahora */
  function nameSkills(id, names) {
    const c = classes.find((q) => q.id === id);

    if (!c) {
      return;
    }

    for (const k of c.skills) {
      k.name = names[k.id] ?? k.name;
    }

    paintClass();
  }

  function defineClasses(list) {
    if (!list?.length) {
      return;
    }

    const next = list.map((c) => {
      const old = DEFAULT_CLASSES.find((d) => d.id === (c.rules ?? c.id));
      return {
        ...old,
        ...c,
        skills: (c.skills || ELEMENTS).map((s) => ({
          ...old?.skills.find((q) => q.id === s.id),
          ...s,
        })),
      };
    });
    classes.length = 0;
    classes.push(...next);

    if (!classes.some((c) => c.id === classId)) {
      classId = classes[0].id;
    }

    buildClasses();
    paintClass();
    paintPassives?.();
  }

  let paintPassives = null;
  buildClasses();
  paintClass();

  // ---------- guía ----------
  const guide = h('div', 'hg-screen hg-guide', root);
  shield(guide);
  guide.hidden = true;
  const gp = h('div', 'hg-panel', guide);
  gp.setAttribute('role', 'dialog');
  gp.setAttribute('aria-label', 'Guía de combate');
  const gh = h('header', '', gp, '<h2>Guía de combate</h2>');
  const tabs = h('div', 'hg-seg hg-tabs', gh);
  btn(gh, `Cerrar <kbd>${keyLabel('Esc', 'B')}</kbd>`, () => toggleGuide(false), 'small');
  const cols = h('div', 'hg-cols', gp);
  const left = h('div', 'hg-rules', cols, wheelSvg());
  const chartEl = h('div', 'hg-chart', left);
  const right = h('div', 'hg-reacts', cols);
  const foePage = h('div', 'hg-foes', gp);
  h(
    'p',
    'hg-how',
    foePage,
    'Los enemigos se ordenan por <b>fuerza</b>, no por tamaño. El suelo avisa antes del golpe: <span class="hg-tag r">Rojo · esquiva</span> <span class="hg-tag o">Dorado · para el golpe</span>. Tras una habilidad grande quedan expuestos; romper su postura los aturde.',
  );
  TIERS.forEach(([tier, , list], i) => {
    const sec = h('section', 't' + (i + 1), foePage);
    h('h3', '', sec, `${pips(i + 1)}${tier}`);

    for (const [type, name] of list) {
      const [role, moves] = FOE_GUIDE[type];
      const card = h('article', '', sec, `<h4>${name}<small>${role}</small></h4>`);
      const ul = h('ul', '', card);

      for (const [move, k, how] of moves) {
        h(
          'li',
          '',
          ul,
          `<span class="hg-tag ${k}">${k === 'r' ? 'Esquiva' : k === 'o' ? 'Parry' : 'Ojo'}</span><p><b>${move}.</b> ${how}</p>`,
        );
      }
    }
  });
  const classPage = h('ul', 'hg-passives', gp);

  paintPassives = () => {
    classPage.textContent = '';

    for (const c of classes) {
      if (!c.passive) {
        continue;
      }

      const li = h(
        'li',
        '',
        classPage,
        `${EMBLEM[c.rules ?? c.id] || EMBLEM.guerrero}<div><h4></h4><b></b><p></p></div>`,
      );
      li.querySelector('h4').textContent = c.label;
      li.querySelector('b').textContent = c.passive.name;
      li.querySelector('p').textContent = c.passive.desc;
    }
  };

  paintPassives();
  const rec = h('dl', 'hg-rec', gp);

  for (const [t, d] of [
    [
      'Aliento, la barra gris',
      'Lo gastan la esquiva, el golpe fuerte y la guardia. Vuelve en cuanto descansas un momento. Si lo agotas, jadeas y te mueves despacio.',
    ],
    [
      'Pulso, la barra violeta',
      'Lo gastan los dones: el número de cada uno es lo que cuesta. En plena pelea casi no vuelve solo. Se gana golpeando, parando, esquivando en el último instante y, sobre todo, combinando dos elementos.',
    ],
    [
      'La Vigilia de Osvald',
      'El sacerdote no usa pulso. Lleva doce velas, y solo las encienden sus golpes y la esquiva perfecta. Martillo y Santuario no gastan ninguna; Sagrario quema cuatro, Himno tres. La Puerta Abierta pide las doce, o seis si aceptas que salga un 70 % más débil.',
    ],
    ['Repetir cansa', 'Usar dos veces seguidas el mismo elemento cuesta la mitad más. Alterna.'],
    [
      'El escudo elemental',
      'Los enemigos fuertes llevan esquirlas de un elemento alrededor. Mientras las tengan reciben un 20 % menos de daño. Todo lo desgasta: tus golpes básicos, parar los suyos y cualquier habilidad. La de ese mismo elemento lo rompe mucho más rápido, hace el daño entero y provoca un estallido: el icono junto a su barra dice cuál es, y su tecla se enciende. Al romperse quedan aturdidos y expuestos.',
    ],
    [
      'La postura',
      'La barra clara bajo tu vida, sobre tu cabeza. Un golpe fuerte la parte por la mitad; el segundo te tumba. Lo que cae del cielo quita mucho menos. Vuelve sola si pasas un momento sin recibir golpes.',
    ],
    [
      'Marca clara, marca roja',
      'Si la marca del suelo es clara, el golpe se puede parar o bloquear. Si es roja, no: solo queda esquivarlo.',
    ],
    [
      'Refuerzos',
      'Los jefes no pelean solos. Mientras su protección aguante seguirá llegando gente; cuando cae, aflojan.',
    ],
    [
      'Los frascos',
      'Cada frasco guarda lo que un compañero recuerda de ti. Beberlo te da una reliquia, y esa persona te olvida. Guardarlo hace que pelee a tu lado cuando combinas.',
    ],
    [
      'El que espera',
      'Habla con uno de los cinco junto al fuego y esperará tu llamada. Una vez en cada tierra, entra, usa su definitiva y se va. Si cambias de idea, habla con otro.',
    ],
    ['Caer', 'Al caer dejas parte del oro en el sitio. Vuelve por él antes de caer otra vez.'],
  ]) {
    h('div', '', rec, `<dt>${t}</dt><dd>${d}</dd>`);
  }

  const pages = {
    recursos: rec,
    elementos: cols,
    enemigos: foePage,
    clases: classPage,
  };
  const tabBtns = [
    ['recursos', 'Aliento'],
    ['elementos', 'Elementos'],
    ['enemigos', 'Enemigos'],
    ['clases', 'Clases'],
  ].map(([id, label]) => {
    const b = btn(tabs, label, () => showTab(id), 'small');
    b.dataset.tab = id;
    return b;
  });

  const tabGuide = (d) => {
    const k = Object.keys(pages);
    const i = k.findIndex((q) => !pages[q].hidden);
    showTab(k[(i + d + k.length) % k.length]);
  };

  function showTab(id) {
    if (!pages[id]) {
      return;
    }

    for (const k in pages) {
      pages[k].hidden = k !== id;
    }

    for (const b of tabBtns) {
      b.setAttribute('aria-pressed', String(b.dataset.tab === id));
    }

    gp.scrollTop = 0;
  }

  showTab('recursos');
  h(
    'p',
    'hg-how',
    right,
    'Un golpe elemental deja una <b>marca</b> de 6 latidos. Otro elemento distinto la consume y dispara una <b>reacción</b>.',
  );
  const rlist = h('ul', '', right);

  function setGuide(data = {}) {
    if (data.reactions?.length) {
      reactions = data.reactions.map((r) => ({
        ...REACTIONS.find((q) => q.id === r.id),
        ...r,
      }));
    }

    const chart = data.chart;
    const lines =
      chart == null
        ? [
            'Ventaja ×1,6 según la rueda.',
            'Resistencia ×0,6 en sentido contrario y contra su mismo elemento.',
          ]
        : (typeof chart === 'string' ? [chart] : Object.values(chart))
            .map((v) => (typeof v === 'string' ? v : v?.text || v?.desc))
            .filter(Boolean);
    chartEl.textContent = '';

    for (const l of lines) {
      h('p', '', chartEl).textContent = l;
    }

    rlist.textContent = '';

    for (const r of reactions) {
      const li = h('li', '', rlist, `<i>${elSvg(r.a)}${elSvg(r.b)}</i><b></b><span></span>`);
      li.querySelector('b').textContent = r.name || r.id;
      li.querySelector('span').textContent = r.desc || `${EL[r.a]?.name} + ${EL[r.b]?.name}`;
    }
  }

  setGuide();
  let guideOpen = false;

  function toggleGuide(b, tab) {
    if (tab) {
      showTab(tab);
    }

    const v = b === undefined ? !guideOpen : !!b;

    if (v === guideOpen) {
      return;
    }

    guideOpen = v;
    guide.hidden = !v;

    if (!v && !menuOpen) {
      call('onResume');
    }
  }

  // ---------- menús ----------
  const menuUI = createMenu(root, {
    cb: call,
    state,
    setOpt,
    get classes() {
      return classes;
    },
    getClass: () => classId,
    setClass: (id) => {
      setClass(id);
      call('onPreview', id);
    },
    elSvg,
    EMBLEM,
    guide: () => toggleGuide(true),
    click: () => api.onClick?.(),
    move: () => api.onMove?.(),
    info: () => api.info?.(),
  });

  function hideStart() {
    menuUI.hide();
    menuUI.playing = true;
  }

  function showDeath() {
    if (menuUI.id !== 'muerte') {
      menuUI.show('muerte');
    }
  }

  function hideDeath() {
    if (menuUI.id === 'muerte') {
      menuUI.hide();
    }
  }

  function pause() {
    if (menuUI.open || !menuUI.playing) {
      return;
    }

    toggleMenu(false);
    menuUI.show('pausa');
  }

  addEventListener(
    'keydown',
    (e) => {
      const eat = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };

      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key)) {
        return;
      }

      if (guideOpen) {
        eat();

        if (!e.repeat && ['Escape', 'KeyG', 'Enter', 'Backspace'].includes(e.code)) {
          toggleGuide(false);
        } else if (e.code === 'KeyQ' || e.code === 'KeyE') {
          tabGuide(e.code === 'KeyQ' ? -1 : 1);
        }

        return;
      }

      if (menuUI.open) {
        eat();
        menuUI.key(e);
        return;
      }

      if (api.busy?.()) {
        return;
      } // un panel de la mazmorra manda

      if (e.code === 'Tab') {
        eat();

        if (!e.repeat && !api.inRun?.()) {
          toggleMenu();
        }
      } else if (e.code === 'KeyG') {
        eat();

        if (!e.repeat) {
          toggleGuide();
        }
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        eat();

        if (menuOpen) {
          toggleMenu(false);
        } else if (!e.repeat) {
          pause();
        }
      }
    },
    true,
  );

  // clic metálico de la propia interfaz: main puede asignar ui.onClick = () => audio.play('ui_click')
  const api = {
    cine: createCine(root),
    encounter: createEncounter(root),
    root,
    onClick: null,
    menu: menuUI,
    pause,
    state,
    info: null,
    busy: null,
    inRun: null,
    resetCheats,
    cheat(k) {
      setOpt(k, !state[k]);
      repaint.forEach((f) => f());
      return state[k];
    },
    has: (k) => !!state[k],
    onMove: null,
    get paused() {
      return menuUI.open && menuUI.playing && menuUI.id !== 'muerte';
    },
    /** placa del héroe: { lvl, xp, stage, face } en una partida; null fuera de ella */
    plate: plate.update,
    levelUp: plate.levelUp,
    /** contador de imágenes por segundo; 0 lo quita */
    fps(n) {
      if (!n && !fpsEl) {
        return;
      }

      fpsEl ??= h('div', 'hg-fps', document.body);
      fpsEl.hidden = !n;
      fpsEl.textContent = Math.round(n);
    },
    setInfo(t) {
      if (gpuLine.textContent !== t) {
        gpuLine.textContent = t;
      }
    },
    setHP,
    setStamina: stSet,
    setPulso: puSet,
    coste,
    setCooldown,
    calls,
    damage,
    combo,
    toast,
    enemyBars,
    heroBars,
    stats,
    toggleMenu,
    get menuOpen() {
      return menuOpen;
    },
    showDeath,
    hideDeath,
    hideStart,
    flashSkill,
    ultState,
    slotState,
    defineClasses,
    nameSkills,
    setClass,
    setGuide,
    toggleGuide,
    scrollGuide: (d) => gp.scrollBy(0, d),
    buffs,
    reaction,
    boss,
    setBarrier,
    vigil,
    warn,
    passive,
    get classId() {
      return classId;
    },
    get guideOpen() {
      return guideOpen;
    },
    get spawnElement() {
      return spawnElement();
    },
  };
  root.addEventListener(
    'click',
    (e) => {
      if (e.target.closest('button')) {
        api.onClick?.();
      }
    },
    true,
  );
  setHP(100, 100);
  stSet(100, 100);
  return api;
}
