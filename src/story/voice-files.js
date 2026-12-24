// Audios de los ecos: assets/voices/<sala>/<verso>.mp3. Vite resuelve la ruta final de cada archivo.
const FILES = import.meta.glob("../assets/voices/*/*.mp3", {
  query: "?url",
  import: "default",
  eager: true,
});

/** @returns {Record<string, string>} verso -> URL del audio de una sala */
export function voicesOf(roomId) {
  const prefix = `../assets/voices/${roomId}/`;

  return Object.fromEntries(
    Object.entries(FILES)
      .filter(([path]) => path.startsWith(prefix))
      .map(([path, url]) => [path.slice(prefix.length, -".mp3".length), url]),
  );
}

/** Descarga un audio. Acepta también los que el empaquetado de un solo archivo deja incrustados. */
export async function fetchVoice(url) {
  if (url.startsWith("data:")) {
    return Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0))
      .buffer;
  }

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`No se pudo cargar la voz ${url} (${response.status})`);
  }

  return response.arrayBuffer();
}
