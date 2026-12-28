import { writeFile } from 'node:fs/promises';
import { genrank } from '../scripts/lib/api.mjs';
import { fetchRegion } from '../scripts/fetch-genrank.mjs';
for (const id of ['jeonju', 'daegu', 'cheongju']) { const r = await fetchRegion(id); await writeFile(`probe/out/new-${id}.json`, JSON.stringify(r, null, 1) + '\n'); console.log(id, r.top.length); }
const ctx = {};
for (const r of ['daejeon-dunsan', 'gg-gwangmyeong', 'gg-pyeongtaek', 'gg-siheung', 'gg-suwon', 'iksan', 'daegu-suseong', 'yeosu']) {
  const x = await genrank(`/questions/places-dining--${r}/results`);
  ctx[r] = x.responses.map((a) => ({ m: a.model_id, t: a.response_text }));
}
await writeFile('probe/out/ctx.json', JSON.stringify(ctx, null, 1));
