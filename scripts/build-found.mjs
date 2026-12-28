// 화면의 "발견" 숫자를 data/found.json에 적는다. 그 주의 답을 읽고 data/parking-said.json과 parking-lines.json을 고친 뒤에만 돌린다.
// 새 주 자료를 받아도 이 파일은 저절로 바뀌지 않는다.
import { readFile, writeFile } from 'node:fs/promises';
import { REGIONS } from '../src/regions.js';
import { lotsNear } from '../src/parking.js';

const root = new URL('../', import.meta.url);
const json = async (f) => JSON.parse(await readFile(new URL(f, root), 'utf8'));
export const NEAR_MIN = 10;
// 평일, 토요일, 공휴일 하나씩. 셋 다 여는 무료 주차장만 센다
const DAYS = [{ y: 2026, m: 12, d: 28 }, { y: 2027, m: 1, d: 2 }, { y: 2027, m: 1, d: 3 }];

export async function countFound() {
  const said = await json('data/parking-said.json');
  const { week } = said;
  const answers = await Promise.all(REGIONS.map((r) => json(`data/genrank/${week}/places-dining--${r.id}.json`)));
  const L = await json(`data/genrank/${week}/parking-lines.json`);
  const m = await json('data/matches.json');
  // 순위가 바뀐 뒤에도 그 주의 상위 10곳으로 센다
  const known = new Map([...(m.past || []), ...m.places].map((p) => [p.slug, p]));
  const places = answers.flatMap((a) => a.top.map((t) => known.get(t.slug)).filter(Boolean));
  const { lots } = await json('data/parking.json');
  const located = places.filter((p) => p.lat !== null);
  const freeList = located.flatMap((p) => {
    const free = DAYS.map((d) => lotsNear(p, lots, d).filter((x) => x.won === 0 && x.minutes <= NEAR_MIN));
    const x = free[0].find((y) => free.every((day) => day.some((z) => z.lot.id === y.lot.id)));
    return x ? [{ p: `${p.region}-${p.id}`, name: p.short, lot: x.lot.name, minutes: x.minutes }] : [];
  }).sort((a, b) => a.minutes - b.minutes);
  const byRegion = L.regions.map((r) => ({ ...r, said: new Set(L.lines.filter((x) => x.region === r.slug).flatMap((x) => x.yes || [])).size }))
    .sort((a, b) => b.said - a.said || a.name.localeCompare(b.name, 'ko'));
  const sum = (k) => byRegion.reduce((t, r) => t + r[k], 0);
  return {
    week,
    here: { answers: answers.reduce((t, a) => t + a.answers.length, 0), names: answers.reduce((t, a) => t + new Set(a.answers.flatMap((x) => x.names)).size, 0), said: said.said, located: located.length, free: freeList.length, freeList },
    korea: { regions: byRegion.length, answers: sum('answers'), names: sum('names'), said: sum('said'), lines: L.lines.length, won: said.won, byRegion: byRegion.map(({ slug, name, names, said: n }) => ({ slug, name, names, said: n })) },
  };
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file://').href) {
  const f = await countFound();
  await writeFile(new URL('data/found.json', root), JSON.stringify(f, null, 1) + '\n');
  console.log(`${f.here.located}곳 중 무료 ${f.here.free}곳, 전국 ${f.korea.names}곳 중 ${f.korea.said}곳`);
}
