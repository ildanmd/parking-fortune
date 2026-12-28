// "{지역} 맛집 추천해 줘"의 답을 받아, 쓰는 것만 추려 data/genrank/{주}/에 저장한다.
// 주를 정해 다시 받으려면: npm run fetch:genrank -- 2026-12-27
import { mkdir, writeFile } from 'node:fs/promises';
import { genrank } from './lib/api.mjs';
import { REGIONS } from '../src/regions.js';

const root = new URL('../', import.meta.url);
export const slugOf = (region) => `places-dining--${region}`;

/** results: 답과 언급 수, history: 질문 페이지와 같은 순서의 상위 식당 */
export function trim(r, history) {
  const entity = new Map(r.entities.map((e) => [e.id, e]));
  const models = new Map(r.models.map((m) => [m.model_id, m.name]));
  const count = new Map();
  let trials = 0;
  for (const c of r.cells_4w.cells) {
    const name = entity.get(c.entity_id)?.name;
    if (!name || !c.mentions) continue;
    count.set(name, (count.get(name) || 0) + c.mentions);
  }
  const first = r.cells_4w.cells[0]?.entity_id;
  for (const c of r.cells_4w.cells) if (c.entity_id === first) trials += c.trials;
  const top = history.entities.slice(0, 10).map((e) => ({ name: e.name, slug: e.slug }));
  return {
    source: 'GenRank.com', question: r.question.text, slug: r.question.slug, week: r.week_start, methodology: r.methodology_version, top,
    answers: r.responses.map((x) => ({ ai: models.get(x.model_id) || x.model_id, status: x.status, names: x.entities.map((e) => e.name), text: x.response_text })),
    mentions4w: { from: r.cells_4w.from_week, to: r.cells_4w.to_week, trials, counts: Object.fromEntries([...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))) },
  };
}

export async function fetchRegion(region, week) {
  const params = week ? { week } : {};
  const results = await genrank(`/questions/${slugOf(region)}/results`, params);
  const history = await genrank(`/questions/${slugOf(region)}/history`, { weeks: 4 });
  return trim(results, history);
}
export async function save(region, r) {
  const dir = new URL(`data/genrank/${r.week}/`, root);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL(`${slugOf(region)}.json`, dir), JSON.stringify(r, null, 1) + '\n');
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file://').href) {
  for (const { id } of REGIONS) {
    const r = await fetchRegion(id, process.argv[2]);
    await save(id, r);
    console.log(`${r.slug}: ${r.week} 주, 답 ${r.answers.length}개, 상위 ${r.top.map((t) => t.name).join(', ')}`);
  }
}
