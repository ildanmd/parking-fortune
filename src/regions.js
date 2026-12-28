// 여는 지역과 GenRank 주소. 주마다 바뀌는 숫자는 data/live.json에 있다.
const GENRANK = 'https://www.genrank.com/ko-kr';
export const questionUrl = (region) => `${GENRANK}/q/places-dining--${region}`;
export const entityUrl = (slug) => `${GENRANK}/e/${encodeURIComponent(slug)}`;
export const METHOD_URL = 'https://www.genrank.com/methodology';
export const REGIONS = [
  { id: 'jeonju', name: '전주', lat: 35.8175, lon: 127.1480 },
  { id: 'daegu', name: '대구', lat: 35.8690, lon: 128.5970 },
  { id: 'cheongju', name: '청주', lat: 36.6370, lon: 127.4880 },
];
export const CHECKING = ['제주', '대전', '부산'];
export const LACKING = ['마포', '성수', '서면'];
export const regionOf = (id) => REGIONS.find((r) => r.id === id);
