// 새 측정 주가 나왔는지 보고, 나왔으면 순위와 답을 받아 data/를 고친다. GitHub Actions가 날마다 돌린다.
// 확인하지 않은 것은 공개 자료에 지어내지 않는다: 새 식당은 빈 점괘로, 발견 숫자는 확인한 주 그대로 둔다.
import { readFile, writeFile } from 'node:fs/promises';
import { REGIONS } from '../src/regions.js';
import { fetchRegion, save } from './fetch-genrank.mjs';
import { nextWeek } from './lib/next-week.mjs';

const root = new URL('../', import.meta.url);
const file = (f) => new URL(f, root);
const matches = JSON.parse(await readFile(file('data/matches.json'), 'utf8'));
const fetched = {};
for (const { id } of REGIONS) {
  const r = await fetchRegion(id);
  if (r.week <= matches.week) { console.log(`새 주가 아직 없어요. 지금 자료는 ${matches.week} 주예요.`); process.exit(0); }
  if (r.top.length !== 10 || !r.answers.length) throw new Error(`${id}: 순위나 답이 모자라요.`);
  fetched[id] = r;
}
if (new Set(Object.values(fetched).map((r) => r.week)).size > 1) { console.log('지역마다 주가 달라요. 다음에 다시 볼게요.'); process.exit(0); }
for (const [id, r] of Object.entries(fetched)) await save(id, r);
const { matches: next, added } = nextWeek(matches, fetched);
const lines = Object.entries(fetched).flatMap(([region, r]) => r.answers.flatMap((a) => (a.text || '').split('\n').filter((l) => /주차|발렛|파킹/.test(l)).map((line) => ({ region, ai: a.ai, line: line.trim() }))));
await writeFile(file('data/matches.json'), JSON.stringify(next, null, 1) + '\n');
await writeFile(file('data/review.json'), JSON.stringify({ week: next.week, note: '사람이 볼 것. 새 식당의 위치와, 주차를 말한 줄.', newPlaces: added, parkingLines: lines }, null, 1) + '\n');
console.log(`${next.week} 주를 받았어요. 새 식당 ${added.length}곳, 주차가 나온 줄 ${lines.length}개는 data/review.json에 적었어요.`);
