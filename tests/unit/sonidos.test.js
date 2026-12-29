// Todo sonido que pide el juego existe: un nombre mal escrito no avisa, solo se queda mudo.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { ALIAS, R } from '../../src/audio/sound-bank.js';

const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory()
      ? f.name === 'data' || f.name === 'assets'
        ? []
        : files(join(dir, f.name))
      : f.name.endsWith('.js')
        ? [join(dir, f.name)]
        : [],
  );

test('cada sonido pedido está en el catálogo', () => {
  const missing = new Set();

  for (const f of files('src')) {
    for (const [, name] of readFileSync(f, 'utf8').matchAll(
      /\bsfx\??\.?\(\s*'([a-z_0-9]+)'\s*[,)]/g,
    )) {
      if (!R[ALIAS[name] ?? name]) {
        missing.add(`${name} (${f})`);
      }
    }
  }

  assert.deepEqual([...missing], []);
});

test('los alias llevan a un sonido de verdad', () => {
  for (const k in ALIAS) {
    assert.ok(R[ALIAS[k]], k);
  }
});
