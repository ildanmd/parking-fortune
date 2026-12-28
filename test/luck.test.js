import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, ELEMENTS, DIRECTIONS, dayPillar, directionOf, luckyDigit, luckyNumbers, readBirthday, parseDate, todayInKorea, weekdayOf } from '../src/luck.js';

const D = (y, m, d) => ({ y, m, d });

test('기획서의 25칸 표와 같다', () => {
  const table = { // 간지 차례를 5로 나눈 나머지가 0, 1, 2, 3, 4일 때
    목: ['동', '북', '서', '가운데', '남'],
    화: ['가운데', '남', '동', '북', '서'],
    토: ['북', '서', '가운데', '남', '동'],
    금: ['남', '동', '북', '서', '가운데'],
    수: ['서', '가운데', '남', '동', '북'],
  };
  ELEMENTS.forEach((e, me) => {
    assert.deepEqual([0, 1, 2, 3, 4].map((today) => DIRECTIONS[directionOf(today, me)].short), table[e.name], e.name);
  });
});

test('방향은 날마다 바뀐다', () => {
  for (let i = 0; i < 70; i++) for (let me = 0; me < 5; me++) {
    const a = addDays(D(2026, 12, 28), i), b = addDays(a, 1);
    assert.notEqual(directionOf(dayPillar(a).order, me), directionOf(dayPillar(b).order, me));
  }
  assert.deepEqual(addDays(D(2026, 12, 31), 1), D(2027, 1, 1));
});

test('같은 날 다섯 기운은 모두 다른 방향으로 갈린다', () => {
  for (let t = 0; t < 5; t++) assert.equal(new Set([0, 1, 2, 3, 4].map((m) => directionOf(t, m))).size, 5);
});

test('2026-12-28은 병자일, 화의 날, 끝자리 1, 월요일', () => {
  const p = dayPillar(D(2026, 12, 28));
  assert.equal(p.name, '병자');
  assert.equal(ELEMENTS[p.element].name, '화');
  assert.equal(luckyDigit(D(2026, 12, 28)), 1);
  assert.equal(weekdayOf(D(2026, 12, 28)), '월');
});

test('간지는 하루에 하나씩 넘어가고 60일마다 돌아온다', () => {
  assert.equal(dayPillar(D(1992, 10, 24)).name, '계유');
  assert.equal(dayPillar(D(2026, 12, 29)).name, '정축');
  assert.equal(dayPillar(D(2027, 2, 26)).name, '병자');
});

test('행운 번호는 끝자리가 같은 칸 셋이다', () => {
  assert.deepEqual(luckyNumbers(D(2026, 12, 28)), [1, 11, 21]);
  for (let d = 1; d <= 31; d++) for (const n of luckyNumbers(D(2027, 1, d))) assert.equal(n % 10, luckyDigit(D(2027, 1, d)));
});

test('생일로 기운을 찾고 틀린 날을 가려낸다', () => {
  const today = D(2026, 12, 28);
  assert.deepEqual(readBirthday('1990. 03. 04.', today), { status: 'ok', element: 2 });
  assert.deepEqual(readBirthday('1990-03-10', today), { status: 'ok', element: 0 });
  assert.equal(readBirthday('1990. 02. 30.', today).status, 'invalid');
  assert.equal(readBirthday('1990. 13. 01.', today).status, 'invalid');
  assert.equal(readBirthday('2026. 12. 29.', today).status, 'future');
  assert.equal(readBirthday('1990', today).status, 'typing');
  assert.equal(readBirthday('', today).status, 'empty');
  assert.equal(parseDate('20230229'), null);
});

test('오늘은 한국 시간으로 정한다', () => {
  assert.deepEqual(todayInKorea(new Date('2026-12-27T15:00:00Z')), D(2026, 12, 28));
  assert.deepEqual(todayInKorea(new Date('2026-12-27T14:59:59Z')), D(2026, 12, 27));
});
