import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { SETS } from '../../src/world/decor/dressing.js';

const read = (land) => {
  const b = gunzipSync(readFileSync(new URL(`../../public/decorado/${land}.bin`, import.meta.url)));
  const n = b.readUInt32LE(0);
  return { size: b.length, start: 4 + n, head: JSON.parse(b.subarray(4, 4 + n).toString()) };
};

for (const land in SETS) {
  test(`decorado de ${land}: todas las piezas que pide la sala existen y son ligeras`, () => {
    const { head, size, start } = read(land);
    const S = SETS[land];
    const ids = [...S.bay, ...S.over].flatMap(([id, o]) => [id, o.base, o.sobre]);

    for (const id of [...ids, ...S.small, ...S.front, ...S.corner].filter(Boolean)) {
      assert.ok(head[id], id);
    }

    for (const id in head) {
      const tris = head[id].p.reduce((a, p) => a + p.i / 3, 0);
      assert.ok(tris < 12000, `${id}: ${tris} triángulos`);

      for (const p of head[id].p) {
        assert.ok(['wall', 'wood', 'iron', 'glow', 'hoja'].includes(p.m), p.m);
        assert.ok(start + p.o + p.i * 2 <= size, `${id} se sale del archivo`);
      }
    }

    assert.ok(
      statSync(new URL(`../../public/decorado/${land}.bin`, import.meta.url)).size < 700 * 1024,
    );
  });
}

test('cada pieza cabe en el ancho de tramo que declara', () => {
  for (const land in SETS) {
    const { head } = read(land);

    for (const [id, o] of SETS[land].bay) {
      assert.ok(head[id].hi[0] - head[id].lo[0] < o.w + 1.3, id);
    }
  }
});
