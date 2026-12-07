// Apply schema.sql and seed the 114 surahs. Safe to run repeatedly.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { getDb } from '../server/lib/db.js';

const here = dirname(fileURLToPath(import.meta.url));

export async function migrate(dbArg) {
  const db = dbArg || (await getDb());
  const schema = await readFile(join(here, 'schema.sql'), 'utf8');
  await db.exec(schema);
  const surahs = JSON.parse(await readFile(join(here, 'surahs.json'), 'utf8'));
  const values = surahs.map((s) => [
    s.n, s.ar, s.en, s.ayat, s.from, s.to, s.place === 'madinah' ? 'madinah' : 'makkah', s.order, s.bismillah !== false,
  ]);
  const flat = values.flat();
  const placeholders = values
    .map((_, i) => `($${i * 9 + 1},$${i * 9 + 2},$${i * 9 + 3},$${i * 9 + 4},$${i * 9 + 5},$${i * 9 + 6},$${i * 9 + 7},$${i * 9 + 8},$${i * 9 + 9})`)
    .join(',');
  await db.query(
    `INSERT INTO surahs (n, name_ar, name_en, ayat, page_from, page_to, place, rev_order, bismillah)
     VALUES ${placeholders}
     ON CONFLICT (n) DO UPDATE SET
       name_ar = EXCLUDED.name_ar, name_en = EXCLUDED.name_en, ayat = EXCLUDED.ayat,
       page_from = EXCLUDED.page_from, page_to = EXCLUDED.page_to, place = EXCLUDED.place,
       rev_order = EXCLUDED.rev_order, bismillah = EXCLUDED.bismillah`,
    flat,
  );
  return { surahs: surahs.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const res = await migrate();
  console.log('migrated', res);
  const db = await getDb();
  await db.end();
}
