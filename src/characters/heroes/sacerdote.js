// OSVALD, el sacerdote: corpulento y solemne; la maza pesa y el cuerpo la acompaña hasta que se frena.
// Todas sus animaciones están hechas en Blender (tools/blender/animacion/sacerdote.py → public/campeones/sacerdote_anim.glb).
import { HAND } from '../../data/sacerdote-data.js';

// El cetro del anj viene de Blender (armaR).
const weapon = () => ({ blade: [0.46, 0.8] });

export default {
  id: 'sacerdote',
  /** color del párpado */
  lid: 0x4a2a18,
  label: 'Osvald',
  title: 'Martillo de los santos mudos',
  scale: 1.03,
  mass: 118,
  hand: HAND,
  hands: { R: 'puno', L: 'relajada' },
  idle: {},
  clips: {},
  halt: true,
  weapon,
  emissive: 0xffb84a,
};
