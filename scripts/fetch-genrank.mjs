// "{지역} 맛집 추천해 줘"의 최신 답을 받아, 쓰는 것만 추려 data/genrank/{주}/에 저장한다.
import { mkdir, writeFile } from 'node:fs/promises';
import { genrank } from './lib/api.mjs';

const root = new URL('../', import.meta.url);
export function trim(r) {
  const names = new Map(r.entities.map((e) => [e.id, e.name]));
  const models = new Map(r.models.map((m) => [m.model_id, m.name]));
  const count = new Map();
  for (const c of r.cells_4w.cells) {
    const name = names.get(c.entity_id);
    if (!name || !c.mentions) continue;
    count.set(name, (count.get(name) || 0) + c.mentions);
  }
  return {
    source: 'GenRank.com', question: r.question.text, slug: r.question.slug, week: r.week_start, methodology: r.methodology_version,
    answers: r.responses.map((x) => ({ ai: models.get(x.model_id) || x.model_id, status: x.status, names: x.entities.map((e) => e.name), text: x.response_text })),
    mentions4w: { from: r.cells_4w.from_week, to: r.cells_4w.to_week, counts: Object.fromEntries([...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))) },
  };
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file://').href) {
  for (const region of ['jeonju', 'daegu', 'cheongju']) {
    const slug = `places-dining--${region}`;
    const r = trim(await genrank(`/questions/${slug}/results`));
    const dir = new URL(`data/genrank/${r.week}/`, root);
    await mkdir(dir, { recursive: true });
    await writeFile(new URL(`${slug}.json`, dir), JSON.stringify(r, null, 1) + '\n');
    console.log(`${slug}: ${r.week} 주, 답 ${r.answers.length}개, 이번 주 이름 ${new Set(r.answers.flatMap((a) => a.names)).size}개`);
  }
}
