import { mkdir, writeFile } from 'node:fs/promises';
import { genrank } from '../scripts/lib/api.mjs';
await mkdir('probe/out', { recursive: true });
const save = (n, x) => writeFile(`probe/out/${n}.json`, JSON.stringify(x, null, 1));
const t = async (n, p, q) => { try { const r = await genrank(p, q); await save(n, r); console.log(n, 'ok'); return r; } catch (e) { console.log(n, e.message); } };
const reg = await t('regions', '/regions');
await t('cat', '/categories/places-dining');
await t('runs', '/runs', { scope: 'regional' });
await t('models', '/models', { scope: 'regional' });
const r = await t('jeonju', '/questions/places-dining--jeonju/results');
const e = r?.entities?.[0];
if (e) { await t('entity', `/entities/${e.id}`); await t('overview', `/entities/${e.id}/overview`); }
await t('history', '/questions/places-dining--jeonju/history', { weeks: 26 });
await t('q', '/categories/places-dining/questions', { limit: 200 });
const rid = reg?.regions?.find((x) => x.slug === 'jeonju')?.id;
if (rid) { await t('rank-region', '/categories/places-dining/rankings', { region_id: rid }); await t('q-region', '/categories/places-dining/questions', { region_id: rid }); await t('overview-region', `/entities/${e.id}/overview`, { region_id: rid }); }
