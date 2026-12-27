// Campeones hechos en Blender: geometría (public/campeones/<id>.bin) y texturas PBR, con una sola copia en memoria.
import * as THREE from 'three';

const BASE = `${import.meta.env?.BASE_URL ?? './'}campeones/`;
const VERSION = '16';
/** objetos con malla y texturas propias, comunes a los tres conjuntos de un campeón */
const EXTRA = { cazador: 'arco' };

/** campeones con las animaciones hechas en Blender */
const ANIMATED = new Set(['sacerdote']);

/** Huecos de equipo. El orden es el de los bits de la máscara que oculta la piel tapada. */
export const SLOTS = ['cabeza', 'torso', 'manos', 'cintura', 'pies', 'manto'];

async function unzip(response) {
  const buffer = await response.arrayBuffer();
  const magic = new Uint8Array(buffer, 0, 2);

  // Algunos servidores ya entregan el archivo descomprimido.
  if (magic[0] !== 0x1f || magic[1] !== 0x8b) {
    return buffer;
  }

  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

function parseMesh(buffer, start, m) {
  const g = new THREE.BufferGeometry();
  const attr = (Type, offset, size, normalized, use = size) => {
    const a = new Type(buffer, start + offset, m.n * size);

    if (use === size) {
      return new THREE.BufferAttribute(a, size, normalized);
    }

    return new THREE.InterleavedBufferAttribute(
      new THREE.InterleavedBuffer(a, size),
      use,
      0,
      normalized,
    );
  };

  // Posiciones a metros: sombras, trapo y estelas leen el atributo tal cual.
  const q = new Uint16Array(buffer, start + m.p, m.n * 4);
  const p = new Float32Array(m.n * 3);

  for (let i = 0; i < m.n; i++) {
    for (let k = 0; k < 3; k++) {
      p[i * 3 + k] = m.lo[k] + (q[i * 4 + k] / 65535) * (m.hi[k] - m.lo[k]);
    }
  }

  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', attr(Int8Array, m.nor, 4, true));
  g.setAttribute('uv', attr(Uint16Array, m.uv, 2, true));
  g.setAttribute('skinIndex', attr(Uint8Array, m.si, 4, false));
  g.setAttribute('skinWeight', attr(Uint8Array, m.sw, 4, true));
  g.setAttribute('sup', attr(Uint8Array, m.ex, 4, false));
  const Index = m.w ? Uint32Array : Uint16Array;
  g.setIndex(new THREE.BufferAttribute(new Index(buffer, start + m.i, m.t * 3), 1));
  const mask = m.m < 0 ? null : new Uint8Array(buffer, start + m.m, m.t);
  return { geometry: g, mask };
}

/** une las prendas en una sola malla; cada triángulo recuerda su hueco */
function mergeGear(meshes) {
  const list = SLOTS.map((s, i) => [meshes[s], i]).filter(([m]) => m);
  const total = list.reduce((s, [m]) => s + m.geometry.attributes.position.count, 0);
  const tris = list.reduce((s, [m]) => s + m.geometry.index.count / 3, 0);
  const g = new THREE.BufferGeometry();

  for (const name of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight', 'sup']) {
    const a0 = list[0][0].geometry.attributes[name];
    const out = new a0.array.constructor(total * a0.itemSize);
    let o = 0;

    for (const [m] of list) {
      out.set(m.geometry.attributes[name].array, o);
      o += m.geometry.attributes[name].array.length;
    }

    g.setAttribute(name, new THREE.BufferAttribute(out, a0.itemSize, a0.normalized));
  }

  const index = total > 65535 ? new Uint32Array(tris * 3) : new Uint16Array(tris * 3);
  const mask = new Uint8Array(tris);
  let v = 0;
  let t = 0;

  for (const [m, slot] of list) {
    const src = m.geometry.index.array;

    for (let i = 0; i < src.length; i++) {
      index[t * 3 + i] = src[i] + v;
    }

    mask.fill(1 << slot, t, t + src.length / 3);
    v += m.geometry.attributes.position.count;
    t += src.length / 3;
  }

  g.setIndex(new THREE.BufferAttribute(index, 1));
  return { geometry: g, mask };
}

const champions = {};

/** baja un .bin y devuelve su cabecera y sus mallas */
async function readMeshes(name) {
  const r = await fetch(`${BASE}${name}.bin?v=${VERSION}`);

  if (!r.ok) {
    throw new Error(`No se pudo cargar ${name} (${r.status})`);
  }

  const buffer = await unzip(r);
  const size = new DataView(buffer).getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, size)));
  const meshes = {};

  for (const n in head.meshes) {
    meshes[n] = parseMesh(buffer, 8 + size, head.meshes[n]);
  }

  return { head, meshes };
}

const extras = {};
const motions = {};

/** animaciones en glTF, tal como salen de Blender */
async function readMotion(skin) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const r = await fetch(`${BASE}${skin}_anim.glb?v=${VERSION}`);

  if (!r.ok) {
    throw new Error(`No se pudieron cargar las animaciones de ${skin} (${r.status})`);
  }

  return new GLTFLoader().parseAsync(await r.arrayBuffer(), '');
}

/** Descarga y prepara la geometría de un campeón. Los peleadores que lo comparten usan los mismos búferes. */
export function loadChampion(id) {
  champions[id] ??= (async () => {
    const skin = id.split('_')[0];
    const kind = EXTRA[skin];

    if (kind) {
      extras[skin] ??= readMeshes(`${skin}_${kind}`);
    }

    if (ANIMATED.has(skin)) {
      motions[skin] ??= readMotion(skin);
    }

    const [{ head, meshes }, extra, anim] = await Promise.all([
      readMeshes(id),
      extras[skin],
      motions[skin],
    ]);
    const { cuerpo, armaR, armaL, escudo } = meshes;
    return {
      id,
      skin,
      anim,
      extra: extra && { kind, meshes: extra.meshes },
      rest: head.rest,
      chains: head.chains,
      legs: head.patas,
      back: head.espalda,
      body: cuerpo,
      gear: mergeGear(meshes),
      armaR,
      armaL,
      escudo,
    };
  })();
  return champions[id];
}

/** índice con los triángulos que se ven; test(máscara) decide */
export function filterIndex(source, mask, test) {
  const n = mask.length;
  const out = new source.constructor(source.length);
  let k = 0;

  for (let i = 0; i < n; i++) {
    if (test(mask[i])) {
      out[k++] = source[i * 3];
      out[k++] = source[i * 3 + 1];
      out[k++] = source[i * 3 + 2];
    }
  }

  return { array: out, count: k };
}

// ---- texturas
const pixel = (r, g, b) => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};

export const BLANK = {
  color: pixel(120, 105, 95),
  normal: pixel(128, 128, 255),
  orm: pixel(255, 170, 0),
};
BLANK.color.colorSpace = THREE.SRGBColorSpace;

let maxSize = 2048;
const textures = new Map();

/** tamaño máximo de textura según la calidad elegida */
export function setChampionTextureSize(n) {
  maxSize = n;
}

export const championTextureSize = () => maxSize;

async function loadTexture(name, size, srgb) {
  const r = await fetch(`${BASE}${name}.webp?v=${VERSION}`);

  if (!r.ok) {
    throw new Error(`Falta la textura ${name}`);
  }

  const blob = await r.blob();
  const options = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };

  if (size < 2048) {
    Object.assign(options, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' });
  }

  const t = new THREE.Texture(await createImageBitmap(blob, options));
  t.flipY = false;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;

  if (srgb) {
    t.colorSpace = THREE.SRGBColorSpace;
  }

  t.needsUpdate = true;
  return t;
}

/** Juego de texturas de `piel` o `ropa`, compartido y con cuenta de usos. */
export function acquireTextures(id, kind, size = maxSize) {
  const key = `${id}_${kind}@${size}`;
  let e = textures.get(key);

  if (!e) {
    e = {
      users: 0,
      ready: Promise.all([
        loadTexture(`${id}_${kind}_c`, size, true),
        loadTexture(`${id}_${kind}_n`, size, false),
        loadTexture(`${id}_${kind}_o`, size / 2, false),
      ]).then(([color, normal, orm]) => ({ color, normal, orm })),
    };
    // si falla, la próxima petición lo intenta de nuevo
    e.ready.catch(() => textures.delete(key));
    textures.set(key, e);
  }

  e.users++;
  return {
    ready: e.ready,
    release() {
      if (--e.users === 0) {
        textures.delete(key);
        // con margen: un cuadro a medio dibujar todavía puede estar usándolas
        e.ready.then((s) =>
          setTimeout(() => {
            for (const t of Object.values(s)) {
              t.dispose();
              t.image?.close?.();
            }
          }, 1500),
        );
      }
    },
  };
}
