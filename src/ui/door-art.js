// Dibujos de los premios de las puertas.
const svg = (d) => `<svg viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`;

export const PRIZE_ART = {
  oro: svg('<circle cx="13" cy="19" r="8"/><path d="M17 8a8 8 0 1 1 6 14M13 15v8M10 19h6"/>'),
  descanso: svg(
    '<path d="M16 27C6 20 4 14 7 10c3-4 7-2 9 1 2-3 6-5 9-1 3 4 1 10-9 17zM16 14v7M12.5 17.5h7"/>',
  ),
  favor: svg('<path d="M4 17l6-6 6 3 6-3 6 6-9 9c-2 2-4 2-6 0zM16 14l-4 5c2 2 4 1 5-1l5 5"/>'),
  don: svg('<path d="M16 3l3.5 9.5L29 16l-9.5 3.5L16 29l-3.5-9.5L3 16l9.5-3.5z"/>'),
  reliquia: svg(
    '<path d="M10 4h12l5 8-11 16L5 12zM5 12h22M12 12l4 16 4-16M10 4l2 8 4-8 4 8 2-8"/>',
  ),
  cofre: svg(
    '<path d="M4 14c0-6 3-8 7-8h10c4 0 7 2 7 8v12H4zM4 15h24M14 13h4v6h-4zM9 6v20M23 6v20"/>',
  ),
};
