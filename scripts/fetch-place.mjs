// 상가(상권)정보에서 추천 식당과 이름이 맞는 가게를 찾아 후보로 적는다.
// 사용법: node scripts/fetch-place.mjs [jeonju|daegu|cheongju] [address]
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
const GU = { 43111: '상당구', 43112: '서원구', 43113: '흥덕구', 43114: '청원구', 52111: '완산구', 52113: '덕진구', 27110: '중구', 27140: '동구', 27170: '서구', 27200: '남구', 27230: '북구', 27260: '수성구', 27290: '달서구', 27710: '달성군' };
const plain = (s) => String(s || '').normalize('NFC').replace(/[\s()·.,&-]/g, '').toLowerCase();
// "696-8"과 "696길 8"처럼 적는 법이 갈리는 주소를 같게 본다
const sameRoad = (s) => String(s || '').replace(/번?길 ?/g, '-').replace(/\s/g, '');
const { places } = JSON.parse(await readFile(new URL('data/matches.json', root), 'utf8'));
const only = process.argv[2];
const byAddress = process.argv[3] === 'address'; // 주소로 찾는 것만 다시 한다
await mkdir(new URL('data/place-candidates/', root), { recursive: true });
for (const [region, codes] of Object.entries(DISTRICTS)) {
  if (only && only !== region) continue;
  const out = {};
  const file = new URL(`data/place-candidates/${region}.json`, root);
  const lists = [];
  if (byAddress) Object.assign(out, JSON.parse(await readFile(file, 'utf8')));
  else for (const code of codes) {
    const s = await storesInDistrict(code, { indsLclsCd: 'I2' });
    console.log(`${region} ${code}: 음식점 ${s.length}곳`);
    lists.push(...s);
  }
  for (const p of byAddress ? [] : places.filter((x) => x.region === region)) {
    // "현대옥 전주본점"처럼 지점이 붙은 이름은 앞부분으로 넓게 찾는다
    const keys = [plain(p.name), plain(p.short), plain(p.name.split(' ')[0])];
    out[`${region}-${p.id}`] = lists
      .filter((s) => keys.some((k) => plain(s.bizesNm).includes(k) || plain(s.bizesNm + s.brchNm).includes(k)))
      .map((s) => ({ bizesId: s.bizesId, name: s.bizesNm, branch: s.brchNm, kind: s.indsSclsNm, address: s.rdnmAdr || s.lnoAdr, lat: Number(s.lat), lon: Number(s.lon) }))
      .slice(0, 40);
    console.log(`  ${p.name}: 후보 ${out[`${region}-${p.id}`].length}곳`);
  }
  // 이름으로 못 찾은 곳은 확인한 주소에 등록된 다른 가게의 좌표를 쓴다
  for (const p of places.filter((x) => x.region === region && x.address && x.lat === null)) {
    const code = codes.find((c) => p.address.includes(GU[c]));
    const all = code ? await storesInDistrict(code) : [];
    const exact = all.filter((s) => sameRoad(s.rdnmAdr) === sameRoad(p.address));
    // 같은 건물에 등록된 가게가 없으면 같은 본번에 딸린 옆 건물들을 적어 둔다
    const main = sameRoad(p.address).replace(/-\d+$/, '-');
    out[`${region}-${p.id}@address`] = (exact.length ? exact : all.filter((s) => sameRoad(s.rdnmAdr).startsWith(main)))
      .map((s) => ({ bizesId: s.bizesId, name: s.bizesNm, branch: s.brchNm, kind: s.indsSclsNm, address: s.rdnmAdr, lat: Number(s.lat), lon: Number(s.lon) }));
    console.log(`  ${p.name}, ${p.address}: 같은 주소 ${out[`${region}-${p.id}@address`].length}곳`);
  }
  await writeFile(file, JSON.stringify(out, null, 1) + '\n');
}
