// 전국주차장정보표준데이터 CSV에서 식당 둘레 주차장만 추린다. 키가 필요 없다.
// 사용법: npm run parking -- 파일경로.csv
import { readFile, writeFile } from 'node:fs/promises';
import { measure, isUsable, RADIUS_M } from '../src/parking.js';

const root = new URL('../', import.meta.url);
const file = process.argv[2] || new URL('data/raw/parking.csv', root);

function parseCsv(text) {
  const rows = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
    else cell += c;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  const [head, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}

const bytes = await readFile(file);
const isUtf8 = bytes[0] === 0xef && bytes[1] === 0xbb;
const rows = parseCsv(new TextDecoder(isUtf8 ? 'utf-8' : 'euc-kr').decode(bytes));
const num = (s) => (s === '' || Number.isNaN(Number(s)) ? null : Number(s));

const places = JSON.parse(await readFile(new URL('data/matches.json', root), 'utf8')).places.filter((p) => p.lat !== null);
const lots = [];
/** 요일별 운영 시간. 자료에 0시부터 0시로 적힌 날은 시간을 모르는 것으로 둔다 */
const hours = (r) => Object.fromEntries([['평일', '평일'], ['토요일', '토요일'], ['공휴일', '공휴일']].flatMap(([key, col]) => {
  const from = r[`${col}운영시작시각`], to = r[`${col}운영종료시각`];
  if (!r['운영요일'].includes(key) || !/^\d\d:\d\d$/.test(from) || !/^\d\d:\d\d$/.test(to) || from === to) return [];
  return [[key, from === '00:00' && /^(23:59|24:00)$/.test(to) ? '하루 종일' : `${from}~${to === '23:59' ? '24:00' : to}`]];
}));
for (const r of rows) {
  const lat = num(r['위도']), lon = num(r['경도']);
  if (!(lat > 33 && lat < 39 && lon > 124 && lon < 132)) continue;
  const lot = {
    id: r['주차장관리번호'], name: r['주차장명'], address: r['소재지도로명주소'] || r['소재지지번주소'],
    spots: num(r['주차구획수']) || 0, days: r['운영요일'], hours: hours(r), pay: r['요금정보'],
    baseMin: num(r['주차기본시간']), baseWon: num(r['주차기본요금']), addMin: num(r['추가단위시간']), addWon: num(r['추가단위요금']),
    dayWon: num(r['1일주차권요금']), memo: r['특기사항'], phone: r['전화번호'], lat, lon, asOf: r['데이터기준일자'],
  };
  if (isUsable(lot) && places.some((p) => measure(p, lot).meters <= RADIUS_M)) lots.push(lot);
}
await writeFile(new URL('data/parking.json', root), JSON.stringify({ source: '전국주차장정보표준데이터', rows: rows.length, lots }, null, 1) + '\n');
console.log(`전국 ${rows.length}곳에서 식당 둘레 주차장 ${lots.length}곳을 추렸어요.`);
