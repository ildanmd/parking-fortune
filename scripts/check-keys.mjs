// 두 키로 API를 한 번씩만 불러 접속이 되는지 본다. 키 값은 출력하지 않는다.
import { genrank, storesNear } from './lib/api.mjs';

let failed = false;
const check = async (name, run) => {
  try { console.log(`${name}: 됨. ${await run()}`); } catch (e) { failed = true; console.log(`${name}: 안 됨. ${e.message}`); }
};
await check('GENRANK_API_KEY', async () => {
  const r = await genrank('/questions/places-dining--jeonju/results');
  return `${r.week_start} 주, 답 ${r.responses?.length}개, 필드 ${Object.keys(r).join(' ')}`;
});
await check('DATA_GO_KR_KEY', async () => {
  const s = await storesNear({ lat: 35.8165, lon: 127.1482 }, 300);
  const hit = s.filter((x) => /한국집/.test(x.bizesNm)).map((x) => `${x.bizesNm} ${x.rdnmAdr}`);
  return `둘레 가게 ${s.length}곳, 한국집 ${hit.length}곳 ${hit.join(' / ')}, 필드 ${Object.keys(s[0] || {}).join(' ')}`;
});
process.exitCode = failed ? 1 : 0;
