// Nombre de cada don según el elemento que lleva infundido: con el suyo conserva el original; con otro cambia de apellido.
const FORMAS = {
  guerrero: {
    fuego: ['Tajo', 'Falla Triple', 'Corazón'],
    hielo: ['Muralla', 'Bastión', 'Avalancha'],
    rayo: ['Escudo', 'Martillo'],
    tierra: ['Sismo', 'Corazón del Sismo', 'Réplicas'],
    sombra: ['Embestida', 'Toro', 'Arremetida'],
    luz: ['Grito', 'Égida'],
  },
  cazador: {
    fuego: ['Flecha', 'Racimo', 'Charco'],
    hielo: ['Trampa', 'Campo de Cepos', 'Cepo'],
    rayo: ['Asta', 'Doble Asta', 'Jaula'],
    tierra: ['Lazos', 'Maraña', 'Hilera'],
    sombra: ['Cuervos', 'Bandada'],
    luz: ['Gran Flecha', 'Tres Flechas', 'Saeta'],
  },
  sacerdote: {
    fuego: ['Incensario', 'Humo', 'Rueda'],
    hielo: ['Sagrario', 'Letargo', 'Estallido'],
    rayo: ['Martillo', 'Sentencia', 'Lluvia de Martillos'],
    tierra: ['Santuario', 'Suelo Maldito', 'Refugio'],
    sombra: ['Penitencia', 'Confesión', 'Flagelo'],
    luz: ['Himno', 'Coro', 'Castigo'],
  },
  brujo: {
    fuego: ['Pira', 'Pira Voraz', 'Cadáver'],
    hielo: ['Espectros', 'Legión', 'Alma Encadenada'],
    rayo: ['Vínculo', 'Un Solo Amo', 'Cadena Rota'],
    tierra: ['Mandíbula', 'Doble Mordida', 'Fauces'],
    sombra: ['Abismo', 'Sima Eterna', 'Derrumbe'],
    luz: ['Mirada', 'Ojo Insomne', 'Mirada Doble'],
  },
  picaro: {
    fuego: ['Frascos', 'Frasco Pesado', 'Reguero'],
    hielo: ['Dagas', 'Puño', 'Nova de Dagas'],
    rayo: ['Paso', 'Eco del Corte', 'Puñalada'],
    tierra: ['Abrojos', 'Púas', 'Zarzas'],
    sombra: ['Danza', 'Asesino', 'Teatro'],
    luz: ['Espejo', 'Destello', 'Espejo Vivo'],
  },
  mago: {
    fuego: ['Meteorito', 'Lluvia', 'Cometa'],
    hielo: ['Orbe', 'Tempestad', 'Nova'],
    rayo: ['Cadena', 'Arco', 'Descarga Dormida'],
    tierra: ['Monolitos', 'Prisión', 'Baluarte'],
    sombra: ['Salto', 'Grieta', 'Regreso'],
    luz: ['Rayo', 'Espectro', 'Foco'],
  },
};

/** apellidos: hay varios para que dos dones del mismo elemento no suenen igual */
const APELLIDO = {
  fuego: ['de Brasas', 'del Incendio', 'de Lava'],
  hielo: ['de Escarcha', 'del Invierno', 'de Hielo Negro'],
  rayo: ['del Trueno', 'de la Tormenta', 'del Relámpago'],
  tierra: ['de Basalto', 'de las Raíces', 'de la Montaña'],
  sombra: ['de la Noche', 'del Abismo', 'de Sombra'],
  luz: ['del Alba', 'del Sol', 'de Luz'],
};
const ORDEN = ['fuego', 'hielo', 'rayo', 'tierra', 'sombra', 'luz'];

/** `v`: 0 forma original, 1 o 2 variante. `el`: elemento infundido */
export function skillName(skills, hero, slot, v = 0, el = slot) {
  const s = skills[hero][slot];

  if (el === slot || !el) {
    return v ? s.v[v - 1][0] : s.name;
  }

  const base = FORMAS[hero][slot][v] ?? (v ? s.v[v - 1][0] : s.name);
  return `${base} ${APELLIDO[el][(ORDEN.indexOf(slot) + v) % 3]}`;
}

/** añade a la descripción el elemento con el que golpea ahora */
export const skillDesc = (skills, hero, slot, v, el, label) => {
  const s = skills[hero][slot];
  const d = v ? s.v[v - 1][1] : s.desc;
  return el && el !== slot ? `${d} Su daño ahora es de ${label.toLowerCase()}.` : d;
};
