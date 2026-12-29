// 주차장 고르는 규칙과 점괘 등급. 값을 모르면 null로 두고 0원으로 보지 않는다.
import { DIRECTIONS, dayNumber, dayPillar, directionOf, weekdayOf } from './luck.js';

export const RADIUS_M = 700;
export const MIN_SPOTS = 10;
const PARK_MIN = 120;
const M_PER_DEGREE = 111195;

export function measure(from, to) {
  const dy = (to.lat - from.lat) * M_PER_DEGREE;
  const dx = (to.lon - from.lon) * M_PER_DEGREE * Math.cos((from.lat * Math.PI) / 180);
  return { meters: Math.hypot(dx, dy), angle: ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360 };
}

/** 직선거리에 1.3을 곱하고 1분에 67m로 잡은 어림값 */
export const walkMinutes = (meters) => Math.round((meters * 1.3) / 67);

/** 2시간 요금(원). 계산할 수 없으면 null */
export function feeForTwoHours(lot) {
  if (lot.pay === '무료') return 0;
  const { baseMin, baseWon, addMin, addWon, dayWon } = lot;
  if (baseWon === null || baseMin === null) return null;
  let won = baseWon;
  if (baseMin < PARK_MIN) {
    if (!addMin || addWon === null) return null;
    won += Math.ceil((PARK_MIN - baseMin) / addMin) * addWon;
  }
  if (dayWon) won = Math.min(won, dayWon);
  return won > 0 ? won : null;
}

// 날짜가 정해진 공휴일만 안다. 설날, 추석, 부처님오신날과 대체공휴일은 모른다.
const FIXED_HOLIDAYS = ['0101', '0301', '0505', '0606', '0815', '1003', '1009', '1225'];
export function dayType(date) {
  const md = String(date.m).padStart(2, '0') + String(date.d).padStart(2, '0');
  const w = weekdayOf(date);
  if (w === '일' || FIXED_HOLIDAYS.includes(md)) return '공휴일';
  return w === '토' ? '토요일' : '평일';
}

export const isUsable = (lot) => lot.spots >= MIN_SPOTS && !/거주자/.test(lot.name + (lot.memo || ''));

/** 식당에서 700m 안, 그날 여는 주차장을 가까운 순서로 */
export function lotsNear(place, lots, date) {
  if (place.lat === null) return [];
  const type = date && dayType(date);
  const seen = new Set();
  const out = [];
  for (const lot of lots) {
    if (!isUsable(lot) || (type && !lot.days.includes(type))) continue;
    const { meters, angle } = measure(place, lot);
    if (meters > RADIUS_M) continue;
    const spot = lot.lat.toFixed(5) + ',' + lot.lon.toFixed(5);
    if (seen.has(spot)) continue;
    seen.add(spot);
    out.push({ lot, meters, angle, minutes: walkMinutes(meters), won: feeForTwoHours(lot) });
  }
  return out.sort((a, b) => a.meters - b.meters);
}

export const FREE_MIN = 10;
// 평일, 토요일, 공휴일 하나씩. 셋 다 여는 무료 주차장만 "무료 주차장이 있다"고 한다
const THREE_DAYS = [{ y: 2026, m: 12, d: 28 }, { y: 2027, m: 1, d: 2 }, { y: 2027, m: 1, d: 3 }];
/** 걸어서 10분 안에 언제나 무료인 제일 가까운 주차장. 없으면 null */
export function freeNear(place, lots) {
  const free = THREE_DAYS.map((d) => lotsNear(place, lots, d).filter((x) => x.won === 0 && x.minutes <= FREE_MIN));
  return free[0].find((y) => free.every((day) => day.some((z) => z.lot.id === y.lot.id))) || null;
}

const turn = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/** 방향에 맞는 가장 가까운 주차장. 없으면 각도가 제일 가까운 곳으로 옮긴다 */
export function pickByDirection(near, direction) {
  if (!near.length) return { spot: null, moved: false };
  const { angle } = DIRECTIONS[direction];
  if (angle === null) return { spot: near[0], moved: false };
  const inside = near.find((x) => turn(x.angle, angle) <= 45);
  if (inside) return { spot: inside, moved: false };
  return { spot: near.reduce((a, b) => (turn(b.angle, angle) < turn(a.angle, angle) ? b : a)), moved: true };
}

/** 점괘 등급. 운이 아니라 실제 자료로 정하고, 위에서부터 먼저 맞는 것을 쓴다 */
export function gradeOf(spot, nearest) {
  if (!spot) return { grade: '빈 점괘', why: 'no-lot' };
  if (spot.won === null || nearest.won === null) return { grade: '빈 점괘', why: 'no-fee' };
  const minutes = spot.minutes - nearest.minutes;
  const won = spot.won - nearest.won;
  if (spot === nearest) return { grade: '길', why: 'nearest', minutes: 0, won: 0 };
  if (won < 0) return { grade: minutes <= 5 ? '대길' : '길', why: 'save', minutes, won };
  if (won === 0) return { grade: '평', why: 'same', minutes, won };
  return { grade: '흉', why: 'more', minutes, won };
}

/** 뽑힌 곳이 꽉 찼을 때 갈 곳: 뽑힌 곳을 뺀 제일 가까운 주차장 */
export const backupOf = (near, spot) => (spot ? near.find((x) => x !== spot) || null : null);
export const hoursOn = (lot, date) => lot.hours?.[dayType(date)] || null;

/** 식당, 내 기운, 날짜로 점괘 한 장을 만든다 */
export function drawFortune(place, lots, me, date) {
  const today = dayPillar(date);
  const direction = directionOf(today.order, me);
  if (place.lat === null) return { me, date, today, direction, spot: null, nearest: null, backup: null, moved: false, grade: '빈 점괘', why: 'no-place' };
  const near = lotsNear(place, lots, date);
  const { spot, moved } = pickByDirection(near, direction);
  return { me, date, today, direction, spot, nearest: near[0] || null, backup: backupOf(near, spot), moved, ...gradeOf(spot, near[0]) };
}

/** 돈이 덜 드는 쪽, 같으면 덜 걷는 쪽. -1 앞사람, 1 뒷사람, 0 비김, null 못 겨룸 */
export function duel(a, b) {
  if (!a.spot || !b.spot || a.spot.won === null || b.spot.won === null) return null;
  return Math.sign(a.spot.won - b.spot.won || a.spot.minutes - b.spot.minutes);
}

/** 첫 화면의 본보기: 오늘 실제로 나오는 대길 가운데 하나. 날마다 다음 것으로 넘어간다 */
export function sampleOf(regions, date) {
  const all = [];
  for (const { places, lots } of regions) for (const place of places) for (let me = 0; me < 5; me++) all.push({ place, f: drawFortune(place, lots, me, date) });
  const good = [all.filter((x) => x.f.grade === '대길' && !x.f.moved), all.filter((x) => x.f.grade === '대길'), all.filter((x) => x.f.why === 'save'), all.filter((x) => x.f.spot)].find((x) => x.length);
  if (!good) return null;
  // 같은 식당이 이틀 이어지지 않게 식당부터 고른다
  const names = [...new Set(good.map((x) => x.place))];
  const place = names[dayNumber(date) % names.length];
  return good.filter((x) => x.place === place).sort((a, b) => a.f.won - b.f.won)[0];
}
