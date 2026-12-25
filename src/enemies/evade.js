// Reflejos: los enemigos ven venir un proyectil, un golpe pesado o una habilidad y se apartan. Cuanto más alto su rango, antes reaccionan.

/** chance: probabilidad por amenaza · see: con cuánta antelación la ve (s) · wait: descanso entre esquivas · speed y time: el salto · cancel: puede cortar su propio ataque para esquivar */
export const REFLEXES = {
  melee: { chance: 0.2, see: 0.26, wait: 5, speed: 7.5, time: 0.28 },
  archer: { chance: 0.38, see: 0.3, wait: 4, speed: 8.5, time: 0.3 },
  huskarl: { chance: 0.5, see: 0.34, wait: 3, speed: 8.5, time: 0.28 },
  berserker: { chance: 0.72, see: 0.42, wait: 2, speed: 11, time: 0.28, cancel: true },
  brute: { chance: 0.4, see: 0.45, wait: 3.4, speed: 7, time: 0.36 },
  nigromante: { chance: 0.72, see: 0.45, wait: 2.2, speed: 10, time: 0.3, cancel: true },
  jarl: { chance: 0.75, see: 0.46, wait: 1.9, speed: 11, time: 0.3, cancel: true },
  reina: { chance: 0.6, see: 0.45, wait: 2.4, speed: 10, time: 0.3 },
  heraldo: { chance: 0.6, see: 0.45, wait: 2.4, speed: 10, time: 0.3 },
};

const out = { x: 0, z: 0, soon: 0 };

/** la amenaza más cercana que este enemigo aún no ha juzgado; devuelve hacia dónde salir */
function findThreat(e, r, ctx) {
  const { x, z } = e.pos;

  for (const s of ctx.shots ?? []) {
    if (s.owner !== 'hero' || s.dead || e.judged.has(s)) {
      continue;
    }

    const dx = x - s.pos.x;
    const dz = z - s.pos.z;
    const along = dx * s.dir.x + dz * s.dir.z;
    const side = dx * s.dir.z - dz * s.dir.x;

    if (along > 0 && along < s.speed * r.see && Math.abs(side) < (s.r ?? 0.4) + e.radius + 0.35) {
      const g = side >= 0 ? 1 : -1;
      out.x = s.dir.z * g;
      out.z = -s.dir.x * g;
      return s;
    }
  }

  const p = ctx.player;
  const a = p.act;

  if (a && !e.judged.has(a) && /^(heavy|sk_)/.test(a.name || '')) {
    const left = (a.ht ?? 0) - a.t;
    const dx = x - p.pos.x;
    const dz = z - p.pos.z;
    const d = Math.hypot(dx, dz) || 1;

    if (left > 0.03 && left < r.see && d < 5) {
      const fx = Math.sin(p.ry ?? 0);
      const fz = Math.cos(p.ry ?? 0);

      if ((dx * fx + dz * fz) / d > 0.35) {
        const g = dx * fz - dz * fx >= 0 ? 1 : -1;
        out.x = fz * g * 0.75 + (dx / d) * 0.66;
        out.z = -fx * g * 0.75 + (dz / d) * 0.66;
        return a;
      }
    }
  }

  for (const zn of ctx.zones ?? []) {
    if (zn.foe || !zn.r || e.judged.has(zn)) {
      continue;
    }

    const dx = x - zn.pos.x;
    const dz = z - zn.pos.z;
    const d = Math.hypot(dx, dz);

    if (d < zn.r + e.radius) {
      out.x = d > 0.1 ? dx / d : Math.sin(e.id);
      out.z = d > 0.1 ? dz / d : Math.cos(e.id);
      return zn;
    }
  }

  return null;
}

/** Decide si se aparta. Devuelve la dirección del salto o null. `hurry` (0..1) acelera la reacción en las salas profundas. */
export function wantsToEvade(e, ctx, hurry = 0) {
  const r = REFLEXES[e.type];

  if (!r || e.evadeCd > 0 || e.status.root > 0 || e.status.freeze > 0 || e.status.blind > 0) {
    return null;
  }

  const threat = findThreat(e, r, ctx);

  if (!threat) {
    return null;
  }

  e.judged.add(threat);

  if (Math.random() > r.chance + hurry * 0.15) {
    return null;
  }

  e.evadeCd = r.wait * (1 - hurry * 0.35);
  return out;
}
