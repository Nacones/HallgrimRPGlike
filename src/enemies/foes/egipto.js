// Moradores de la mazmorra de arena. Comparten armazón de animación con los de la cripta; cambian cuerpo, dureza y mañas.
import { EGIPTO } from '../../data/egipto-data.js';
import { archer, melee } from './base.js';
import huskarl from './huskarl.js';
import jarl from './jarl.js';
import nigromante from './nigromante.js';

const EMBER = 0xc9803a;

const make = (from, id, tier, type, extra = {}) => ({
  ...from,
  id,
  tier,
  data: EGIPTO[id],
  crk: 0,
  ...extra,
  type: { ...from.type, rimC: EMBER, ...type },
});

/** momia: se recompone una vez, salvo que la mate el fuego (lo resuelve run.js) */
const momia = make(
  melee,
  'momia',
  2,
  { label: 'Momia', hp: 185, speed: 4.5, mass: 1.5, poiseMax: 40, scale: 1.02, cool: [0.35, 0.9] },
  {
    variants: [
      {},
      { tint: { body: [0.82, 0.86, 0.9], gear: [0.8, 0.95, 1.1] } },
      { tint: { body: [1.15, 0.92, 0.72], gear: [1.1, 0.8, 0.6] } },
    ],
  },
);

const medjay = make(
  huskarl,
  'medjay',
  3,
  { label: 'Medjay de Anubis', hp: 330, speed: 3.6, scale: 1.14, poiseMax: 95, cool: [0.6, 1.4] },
  {
    variants: [{}, { tint: { gear: [1.1, 0.55, 0.45], shield: [1, 0.6, 0.5] } }],
  },
);

const ureo = make(
  archer,
  'ureo',
  2,
  { label: 'Hija de Uadyet', hp: 150, speed: 3.7, scale: 1.06, cool: [0.8, 1.6] },
  { variants: [{}, { tint: { gear: [1.5, 0.7, 0.5], head: [1.5, 0.7, 0.5] } }] },
);

const setita = make(
  nigromante,
  'setita',
  4,
  { label: 'Sacerdote de Set', hp: 880, speed: 3.3, scale: 1.14, poiseMax: 170, rimC: 0xe0402a },
  { variants: [{}], minion: 'momia' },
);

/** enemigo legendario: aparece a veces entre las trampas */
const faraon = make(
  jarl,
  'faraon',
  5,
  {
    label: 'El Rey sin Nombre',
    hp: 3600,
    speed: 4.1,
    scale: 1.3,
    poiseMax: 340,
    cool: [0.35, 0.8],
    rimC: 0xf0b050,
  },
  { variants: [{}] },
);

export const EGYPT_FOES = [momia, medjay, ureo, setita, faraon];
