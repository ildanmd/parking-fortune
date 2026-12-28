// 지역별 숫자. 2026년 12월 27일 주 "{지역} 맛집 추천해 줘" 답에서 셌고, test/data.test.js가 받은 자료와 견준다.
const Q = 'https://www.genrank.com/ko-kr/q/places-dining--';
export const MEASURED = '2026년 12월 27일';
export const REGIONS = [
  { id: 'jeonju', name: '전주', lat: 35.8175, lon: 127.1480, source: Q + 'jeonju', answers: 6, names: 46, withParking: [] },
  { id: 'daegu', name: '대구', lat: 35.8690, lon: 128.5970, source: Q + 'daegu', answers: 6, names: 48, withParking: ['왕거미식당'] },
  { id: 'cheongju', name: '청주', lat: 36.6370, lon: 127.4880, source: Q + 'cheongju', answers: 6, names: 43, withParking: ['찬코스'] },
];
export const CHECKING = ['제주', '대전', '부산'];
export const LACKING = ['마포', '성수', '서면'];
export const regionOf = (id) => REGIONS.find((r) => r.id === id);
export const TOTAL = REGIONS.reduce(
  (t, r) => ({ answers: t.answers + r.answers, names: t.names + r.names, withParking: t.withParking + r.withParking.length }),
  { answers: 0, names: 0, withParking: 0 },
);
