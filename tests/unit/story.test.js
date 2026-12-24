import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { HISTORIA } from '../../src/story/verses.js';

test('cada verso hablado tiene su audio', () => {
  for (const [room, verses] of Object.entries(HISTORIA)) {
    for (const verse of Object.keys(verses)) {
      const file = new URL(`../../src/assets/voices/${room}/${verse}.mp3`, import.meta.url);

      assert.ok(existsSync(file), `${room}/${verse}`);
    }
  }
});

test('los versos de una escena van en orden y no se pisan', () => {
  for (const [room, verses] of Object.entries(HISTORIA)) {
    for (const [key, scene] of Object.entries(verses)) {
      scene.v.reduce((end, line) => {
        assert.ok(line.i >= end, `${room}/${key}: ${line.t}`);

        return line.i + line.d;
      }, 0);
    }
  }
});
