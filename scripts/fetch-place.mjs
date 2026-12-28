// 상가(상권)정보에서 추천 식당과 이름이 맞는 가게를 찾아 후보로 적는다.
// 사용법: node scripts/fetch-place.mjs [jeonju|daegu|cheongju]
// 고르는 일은 사람이 하고, 고른 결과는 data/matches.json에 적는다.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { storesInDistrict } from './lib/api.mjs';

const root = new URL('../', import.meta.url);
// 시군구 코드
const DISTRICTS = {
  jeonju: ['52111', '52113'],
  daegu: ['27110', '27140', '27170', '27200', '27230', '27260', '27290', '27710'],
  cheongju: ['43111', '43112', '43113', '43114'],
};
const plain = (s) => String(s || '').normalize('NFC').replace(/[\s()·.,&-]/g, '').toLowerCase();
const { places } = JSON.parse(await readFile(new URL('data/matches.json', root), 'utf8'));
const only = process.argv[2];
await mkdir(new URL('data/place-candidates/', root), { recursive: true });
for (const [region, codes] of Object.entries(DISTRICTS)) {
  if (only && only !== region) continue;
  const out = {};
  const lists = [];
  for (const code of codes) {
    const s = await storesInDistrict(code, { indsLclsCd: 'I2' });
    console.log(`${region} ${code}: 음식점 ${s.length}곳`);
    lists.push(...s);
  }
  for (const p of places.filter((x) => x.region === region)) {
    // "현대옥 전주본점"처럼 지점이 붙은 이름은 앞부분으로 넓게 찾는다
    const keys = [plain(p.name), plain(p.short), plain(p.name.split(' ')[0])];
    out[`${region}-${p.id}`] = lists
      .filter((s) => keys.some((k) => plain(s.bizesNm).includes(k) || plain(s.bizesNm + s.brchNm).includes(k)))
      .map((s) => ({ bizesId: s.bizesId, name: s.bizesNm, branch: s.brchNm, kind: s.indsSclsNm, address: s.rdnmAdr || s.lnoAdr, lat: Number(s.lat), lon: Number(s.lon) }))
      .slice(0, 40);
    console.log(`  ${p.name}: 후보 ${out[`${region}-${p.id}`].length}곳`);
  }
  await writeFile(new URL(`data/place-candidates/${region}.json`, root), JSON.stringify(out, null, 1) + '\n');
}
