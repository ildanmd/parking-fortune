// "{지역} 맛집 추천해 줘"의 최신 답을 받아 data/genrank/{주}/에 저장한다.
import { mkdir, writeFile } from 'node:fs/promises';
import { genrank } from './lib/api.mjs';

const root = new URL('../', import.meta.url);
for (const region of ['jeonju', 'daegu', 'cheongju']) {
  const slug = `places-dining--${region}`;
  const r = await genrank(`/questions/${slug}/results`);
  const dir = new URL(`data/genrank/${r.week_start}/`, root);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL(`${slug}.json`, dir), JSON.stringify(r, null, 1) + '\n');
  console.log(`${slug}: ${r.week_start} 주, 답 ${r.responses.length}개, 이름 ${r.entities.length}개`);
}
