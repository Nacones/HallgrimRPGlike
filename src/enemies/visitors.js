// Los moradores de otras tierras se descargan la primera vez que se invocan en el campo de pruebas.
import { ANNWN_TYPES, loadAnnwn } from './annwn.js';
import { EGYPT_TYPES, loadEgypt } from './egypt.js';

export const loadFoes = (type) =>
  EGYPT_TYPES.includes(type)
    ? loadEgypt()
    : ANNWN_TYPES.includes(type)
      ? loadAnnwn()
      : Promise.resolve();
