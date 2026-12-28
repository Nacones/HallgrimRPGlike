// Iconos de la tienda y del equipo: de un vistazo se sabe qué clase de objeto es.

const trazos = {
  // ropa por hueco
  cabeza:
    '<path d="M10 40c0-20 8-30 22-30s22 10 22 30l-6 4V34H16v10z"/><path d="M32 10v24M16 34h32M32 34v14"/>',
  torso:
    '<path d="M20 10l-12 8 5 12 6-3v27h26V27l6 3 5-12-12-8c-2 5-6 7-12 7s-10-2-12-7z"/><path d="M32 17v37M22 34h20M22 44h20"/>',
  manos:
    '<path d="M20 54V38l-7-9c-2-4 3-7 6-4l5 5V14c0-5 6-5 6 0v-3c0-5 6-5 6 0v4c0-5 6-4 6 0v4c0-4 6-4 6 1v18c0 6-3 9-5 11v5z"/><path d="M19 47h26M30 14v14M36 15v13M42 19v10"/>',
  cintura:
    '<path d="M8 14h48v10H8z"/><path d="M12 24l-4 30h48l-4-30"/><circle cx="32" cy="19" r="7"/><path d="M22 26l-3 28M32 26v28M42 26l3 28"/>',
  pies: '<path d="M20 8h17v26l16 9c3 2 3 5 3 9H18V38z"/><path d="M20 16h17M20 24h17M18 52h38"/>',
  manto:
    '<path d="M22 10c3 5 17 5 20 0l8 8 6 38c-8-4-12 2-18-1-4-3-8-3-12 0-6 3-10-3-18 1l6-38z"/><path d="M24 22l-4 30M32 20v34M40 22l4 30"/>',
  // mejoras
  filo: '<path d="M10 54l6-14L46 8l8 2-2 8-30 32z"/><path d="M16 40l8 8M50 14L26 40"/><path d="M34 54l20-8v8z"/>',
  malla:
    '<path d="M32 6l22 8v16c0 14-9 23-22 28C19 53 10 44 10 30V14z"/><circle cx="24" cy="24" r="6"/><circle cx="40" cy="24" r="6"/><circle cx="32" cy="36" r="6"/>',
  frasco:
    '<path d="M25 8h14M27 8v13L14 44c-3 7 1 12 8 12h20c7 0 11-5 8-12L37 21V8"/><path class="r" d="M19 40h26l4 7c1 4-2 7-7 7H22c-5 0-8-3-7-7z"/>',
  // reliquias
  colmillo:
    '<path d="M18 8h28c2 18-4 38-14 48C22 46 16 26 18 8z"/><path d="M18 18h28M36 26l-6 8 5 6"/>',
  hambre:
    '<path d="M8 30C14 16 24 10 32 10s18 6 24 20c-6 16-16 24-24 24S14 46 8 30z"/><path d="M8 30l8 6 6-7 6 8 5-8 6 8 6-7 5 6 6-6"/>',
  quieta:
    '<path d="M16 8h32M16 56h32M20 8c0 14 12 16 12 24S20 42 20 56M44 8c0 14-12 16-12 24s12 10 12 24"/><path class="r" d="M24 52c2-6 14-6 16 0z"/>',
  espejo:
    '<ellipse cx="32" cy="24" rx="17" ry="19"/><path d="M32 43v14M24 57h16M24 18l8-6M22 28l16-14"/>',
  ligera:
    '<path d="M10 40c10-2 12-12 14-20h12c0 12 6 16 18 18v8H10z"/><path d="M34 20c8-10 16-10 22-8-4 4-6 8-16 12M10 52h44"/>',
  gota: '<path d="M32 6c10 16 17 24 17 34a17 17 0 01-34 0C15 30 22 22 32 6z"/><path d="M24 40c0 5 3 9 8 9"/>',
  avaro:
    '<path d="M14 14c6-6 12-2 18-2s12-4 18 2c5 7 0 16-2 24-2 9-3 18-8 18-4 0-3-14-8-14s-4 14-8 14c-5 0-6-9-8-18-2-8-7-17-2-24z"/>',
  trenza:
    '<path d="M20 6c0 12 24 12 24 24S20 42 20 56M44 6c0 12-24 12-24 24s24 12 24 26M32 6v8M32 24v10M32 46v10"/>',
  cuerda: '<path d="M18 6c26 14 26 38 0 52"/><path d="M18 6l8 26-8 26M26 32h30M48 26l8 6-8 6"/>',
  raiz: '<path d="M32 6v20M32 26c-4 10-16 8-20 28M32 26c4 10 16 8 20 28M32 26v32M22 40l-10-2M42 40l10-2"/>',
  brasa:
    '<path d="M32 6c4 10 16 16 16 32a16 16 0 01-32 0c0-8 5-11 7-18 4 3 5 6 5 9 4-6 5-14 4-23z"/><path class="r" d="M32 34c5 5 7 8 7 12a7 7 0 01-14 0c0-4 3-7 7-12z"/>',
  vela: '<path d="M22 58h20M25 58V34h14v24M25 40c4 3 4 8 0 10"/><path class="r" d="M32 28c-6-5-4-11 0-18 4 7 6 13 0 18z"/>',
  costura: '<path d="M10 44c14 8 30-20 44-24M16 34l8 14M26 30l7 14M36 22l7 13M45 16l6 11"/>',
  clavo: '<path d="M20 8h24l-4 8H24zM27 16l5 42 5-42M29 30h6M30 40h4"/>',
  sorbo:
    '<path d="M12 22h40c0 18-8 26-20 26S12 40 12 22zM24 56h16M32 48v8"/><path class="r" d="M20 28h24c-2 9-6 12-12 12s-10-3-12-12z"/>',
  diezmo:
    '<path d="M14 14l36 36M50 14L14 50M32 6v10M32 48v10"/><path class="r" d="M32 24l8 8-8 8-8-8z"/>',
  obolo:
    '<path d="M32 8a24 24 0 100 48 24 24 0 000-48zM32 16a16 16 0 100 32 16 16 0 000-32z"/><path class="r" d="M22 34c6 6 14 6 20 0M32 34V22l7 9"/>',
  piedras:
    '<path d="M8 52l6-10h12l5 10zM33 52l5-12h12l6 12zM20 38l5-10h13l5 10zM27 24l4-8h6l4 8z"/>',
};

/** nombre de la clase de objeto, para quien no distinga el dibujo */
export const itemIcon = (id, clase = '') =>
  `<svg class="ico ${clase}" viewBox="0 0 64 64" aria-hidden="true">${trazos[id] ?? trazos.piedras}</svg>`;
