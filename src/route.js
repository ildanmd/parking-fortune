// 주소를 읽어 화면과 그 화면에 넣을 자료를 정한다. 서버와 브라우저가 같이 쓴다.
import { ELEMENTS, parseDate, toKey } from './luck.js';
import { REGIONS, regionOf } from './regions.js';
import { placeKey } from './view.js';

const SCREENS = { '': 'home', regions: 'regions', pick: 'pick', birthday: 'birthday', p: 'place', duel: 'duel', g: 'gift', r: 'region', red: 'red', found: 'found', method: 'method', help: 'help' };
export const elementIndex = (slug) => { const i = ELEMENTS.findIndex((e) => e.slug === slug); return i < 0 ? null : i; };

/** memory: { region, place, log } 브라우저에 남긴 것. 서버에서는 비어 있다 */
export function resolve(url, live, today, memory = {}, ui = {}) {
  const q = url.searchParams;
  const seg = url.pathname.replace(/index\.html$/, '').split('/').filter(Boolean);
  let screen = seg.length > 2 ? 'missing' : SCREENS[seg[0] || ''] || 'missing';
  const key = seg[0] === 'p' ? seg[1] : q.get('p');
  const regionId = seg[0] === 'r' ? seg[1] : key ? key.split('-')[0] : q.get('r');
  const asked = regionOf(regionId);
  const region = asked || regionOf(memory.region) || REGIONS[0];
  const { places, lots } = live.regions[region.id];
  const place = key ? places.find((p) => placeKey(p) === key) : (region.id === memory.region && places.find((p) => placeKey(p) === memory.place)) || places[0];
  const picked = ui.element ?? elementIndex(q.get('pick')); // 고르기만 하고 아직 안 뽑은 기운. 스크립트가 없으면 주소에 남긴다
  const base = { live, today, todayKey: toKey(today), date: today, dateKey: toKey(today), region, places, lots, ui, log: memory.log || [], picked, me: picked };
  if ((regionId && !asked) || !place || (['p', 'r'].includes(seg[0]) && !seg[1]) || (seg.length > 1 && !['p', 'r'].includes(seg[0]))) {
    return { screen: 'missing', ctx: { ...base, place: places[0], placeKey: placeKey(places[0]) } };
  }
  const e = elementIndex(q.get('e'));
  const shared = parseDate(q.get('d') || '');
  const date = shared || today;
  const ctx = {
    ...base, place, placeKey: placeKey(place), date, dateKey: toKey(date), shared: Boolean(shared),
    explicit: e !== null, chosen: Boolean(regionId), ai: q.get('ai'), a: elementIndex(q.get('a')), b: elementIndex(q.get('b')),
    pa: ui.a ?? elementIndex(q.get('pa')) ?? elementIndex(q.get('a')), pb: ui.b ?? elementIndex(q.get('pb')) ?? elementIndex(q.get('b')),
  };
  if (screen === 'gift' && e === null) screen = 'missing';
  if (e !== null && (screen === 'gift' || screen === 'place')) ctx.me = e;
  return { screen, ctx };
}
