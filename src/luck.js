// 운 규칙. 재미로 새로 정한 규칙이고 전통 택일법이 아니다.
// 기운 번호: 목 0, 화 1, 토 2, 금 3, 수 4
export const ELEMENTS = [
  { slug: 'mok', name: '목', thing: '나무' },
  { slug: 'hwa', name: '화', thing: '불' },
  { slug: 'to', name: '토', thing: '흙' },
  { slug: 'geum', name: '금', thing: '쇠' },
  { slug: 'su', name: '수', thing: '물' },
];

// 오행의 방위. angle은 북쪽을 0도로 시계 방향, 가운데는 null
export const DIRECTIONS = [
  { name: '동쪽', short: '동', arrow: '→', angle: 90 },
  { name: '남쪽', short: '남', arrow: '↓', angle: 180 },
  { name: '가운데', short: '가운데', arrow: '●', angle: null },
  { name: '서쪽', short: '서', arrow: '←', angle: 270 },
  { name: '북쪽', short: '북', arrow: '↑', angle: 0 },
];

const STEMS = '갑을병정무기경신임계';
const BRANCHES = '자축인묘진사오미신유술해';
// 자축인묘진사오미신유술해의 오행 번호
const BRANCH_ELEMENT = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
// 기운별 숫자 [양의 날, 음의 날]
const DIGITS = [[3, 8], [7, 2], [5, 0], [9, 4], [1, 6]];
const WEEKDAYS = '일월화수목금토';
const DAY_MS = 86400000;
const mod = (n, m) => ((n % m) + m) % m;

const utc = ({ y, m, d }) => Date.UTC(y, m - 1, d);

/** 날의 간지. 기준은 1992-10-24 계유일(60갑자 9번) */
export function dayPillar(date) {
  const n = mod(Math.round((utc(date) - Date.UTC(1992, 9, 24)) / DAY_MS) + 9, 60);
  const stem = n % 10;
  const branch = n % 12;
  return { name: STEMS[stem] + BRANCHES[branch], stem, branch, element: Math.floor(stem / 2) };
}

/** 오늘 기운과 내 기운을 견주어 갈 방향 번호를 얻는다 */
export const directionOf = (today, me) => mod(2 * me - today, 5);

const MOODS = [
  '내 구역인 날',
  '받은 만큼 흘려보내는 날',
  '눌린 만큼 밀어내는 날',
  '이긴 만큼 낮추는 날',
  '쓴 만큼 채우는 날',
];
export const moodOf = (today, me) => MOODS[mod(me - today, 5)];

/** 행운의 칸 끝자리 */
export function luckyDigit(date) {
  const p = dayPillar(date);
  return DIGITS[BRANCH_ELEMENT[p.branch]][p.stem % 2];
}

export const weekdayOf = (date) => WEEKDAYS[new Date(utc(date)).getUTCDay()];

/** 한국 시간의 오늘 */
export function todayInKorea(now = new Date()) {
  const k = new Date(now.getTime() + 9 * 3600000);
  return { y: k.getUTCFullYear(), m: k.getUTCMonth() + 1, d: k.getUTCDate() };
}

const two = (n) => String(n).padStart(2, '0');
export const toKey = ({ y, m, d }) => `${y}${two(m)}${two(d)}`;

/** 숫자 여덟 자리를 날짜로. 달력에 없는 날이면 null */
export function parseDate(text) {
  const s = String(text).replace(/\D/g, '');
  if (s.length !== 8) return null;
  const date = { y: +s.slice(0, 4), m: +s.slice(4, 6), d: +s.slice(6) };
  const t = new Date(utc(date));
  const real = t.getUTCFullYear() === date.y && t.getUTCMonth() + 1 === date.m && t.getUTCDate() === date.d;
  return real ? date : null;
}

/** 생일 입력을 확인한다. { status: 'empty' | 'typing' | 'invalid' | 'future' | 'ok', element } */
export function readBirthday(text, today = todayInKorea()) {
  const s = String(text).replace(/\D/g, '');
  if (!s) return { status: 'empty' };
  if (s.length < 8) return { status: 'typing' };
  const date = parseDate(s);
  if (!date || date.y < 1900) return { status: 'invalid' };
  if (utc(date) > utc(today)) return { status: 'future' };
  return { status: 'ok', element: dayPillar(date).element };
}
