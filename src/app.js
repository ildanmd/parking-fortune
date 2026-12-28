// 주소를 읽어 화면을 고르고, 누른 것에 답한다.
import { ELEMENTS, readBirthday, todayInKorea, toKey, parseDate } from './luck.js';
import { REGIONS, regionOf } from './regions.js';
import { measure } from './parking.js';
import { render, paths, placeKey } from './view.js';

const HASH = Boolean(globalThis.__PREVIEW__); // 파일 하나로 여는 미리보기는 주소 뒤 #을 쓴다
const app = document.getElementById('app');
const cache = { ...(globalThis.__DATA__ || {}) };
const ui = { q: '', food: '', birthday: '', geo: '', pressed: false, element: null };

const store = {
  get(k) { try { return localStorage.getItem('parkfortune.' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('parkfortune.' + k, v); } catch { /* 저장이 막힌 브라우저 */ } },
};
const memory = { region: store.get('region'), place: store.get('place'), me: store.get('me') };
const remember = (k, v) => { memory[k] = v; store.set(k, v); };
ui.birthday = store.get('birthday') || '';

const href = (path) => (HASH ? '#' + path : path);
const current = () => (HASH ? location.hash.slice(1) || '/' : location.pathname + location.search);
const elementIndex = (slug) => { const i = ELEMENTS.findIndex((e) => e.slug === slug); return i < 0 ? null : i; };

function route() {
  const url = new URL(current(), 'https://x.invalid');
  const q = url.searchParams;
  const seg = url.pathname.replace(/index\.html$/, '').split('/').filter(Boolean);
  const key = seg[0] === 'p' ? seg[1] : q.get('p');
  const regionId = seg[0] === 'r' ? seg[1] : key ? key.split('-')[0] : q.get('r');
  const screen = { undefined: 'home', regions: 'regions', pick: 'pick', birthday: 'birthday', p: 'place', duel: 'duel', g: 'gift', r: 'region', method: 'method', help: 'help' }[seg[0]] || 'missing';
  return { screen, key, regionId, q };
}

async function loadRegion(id) {
  if (cache[id]) return cache[id];
  const res = await fetch(`/data/${id}.json`);
  if (!res.ok) throw new Error('data ' + res.status);
  return (cache[id] = await res.json());
}

let turn = 0;
async function show({ focus = false } = {}) {
  if (focus) ui.element = null; // 화면을 옮기면 고르던 기운을 지운다
  const mine = ++turn;
  const r = route();
  const today = todayInKorea();
  const region = regionOf(r.regionId) || regionOf(memory.region) || REGIONS[0];
  const base = { href, today, todayKey: toKey(today), region, ui, me: ui.element ?? elementIndex(memory.me) };
  if (r.regionId && !regionOf(r.regionId)) return paint('missing', { ...base, placeKey: 'jeonju-hankookjip' }, focus);
  const wait = cache[region.id] ? 0 : setTimeout(() => mine === turn && paint('loading', { ...base, placeKey: '' }, false), 250);
  let data;
  try {
    data = await loadRegion(region.id);
  } catch {
    clearTimeout(wait);
    if (mine === turn) paint('failed', { ...base, placeKey: '' }, focus);
    return;
  }
  clearTimeout(wait);
  if (mine !== turn) return;
  const find = (k) => data.places.find((p) => placeKey(p) === k);
  const place = r.key ? find(r.key) : find(memory.place) || data.places[0];
  if (!place) return paint('missing', { ...base, placeKey: '' }, focus);
  const e = elementIndex(r.q.get('e'));
  const shared = parseDate(r.q.get('d') || '');
  const date = shared || today;
  const ctx = {
    ...base, places: data.places, lots: data.lots, place, placeKey: placeKey(place),
    date, dateKey: toKey(date), shared: Boolean(shared), explicit: e !== null,
    a: elementIndex(r.q.get('a')), b: elementIndex(r.q.get('b')),
  };
  let { screen } = r;
  if (screen === 'gift') {
    if (e === null) screen = 'missing'; else ctx.me = e;
  } else {
    remember('region', region.id);
    remember('place', placeKey(place));
    if (screen === 'place' && e !== null) { ctx.me = e; remember('me', ELEMENTS[e].slug); }
  }
  paint(screen, ctx, focus);
}

let last = null;
function paint(screen, ctx, focus) {
  last = { screen, ctx };
  const page = render(screen, ctx);
  document.title = page.title;
  app.innerHTML = page.html;
  if (focus) {
    scrollTo(0, 0);
    app.querySelector('h1')?.focus({ preventScroll: true });
  }
}
/** 글자를 넣는 동안에는 입력칸을 그대로 두고 결과 자리만 바꾼다 */
function patch(ids) {
  const box = document.createElement('div');
  box.innerHTML = render(last.screen, last.ctx).html;
  for (const id of ids) {
    const from = box.querySelector('#' + id), to = document.getElementById(id);
    if (from && to) to.innerHTML = from.innerHTML;
  }
}
function go(path) {
  if (HASH) { if (current() === path) show({ focus: true }); else location.hash = path; return; }
  // 겨루기에서 기운만 바꿀 때는 맨 위로 튀지 않는다
  const stay = path.startsWith('/duel/') && location.pathname === '/duel/' && last?.screen === 'duel';
  history.pushState(null, '', path);
  if (stay) show().then(() => app.querySelector(`#main a[href="${path}"]`)?.focus({ preventScroll: true }));
  else show({ focus: true });
}

let toastTimer;
function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
}
async function share(path, text) {
  const url = new URL(href(path), location.href).href;
  if (navigator.share) {
    try { await navigator.share({ title: '오늘의 주차운', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('링크를 복사했어요. 붙여넣어 보내 주세요.'); }
  catch { prompt('이 링크를 복사해 보내 주세요.', url); }
}

function locate() {
  const denied = () => { ui.geo = 'denied'; show(); };
  if (!navigator.geolocation) { denied(); return; }
  ui.geo = 'asking';
  show();
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    const me = { lat: coords.latitude, lon: coords.longitude };
    const [best] = REGIONS.map((r) => ({ r, km: measure(me, r).meters / 1000 })).sort((a, b) => a.km - b.km);
    ui.geo = '';
    chooseRegion(best.r.id);
    go(paths.home());
    toast(best.km > 30 ? `열린 지역 중 제일 가까운 ${best.r.name}로 골랐어요.` : `${best.r.name}로 골랐어요.`);
  }, denied, { timeout: 10000, maximumAge: 600000 });
}
function chooseRegion(id) {
  turn++; // 앞서 그리던 화면이 지역을 되돌리지 않게 한다
  if (memory.region !== id) remember('place', '');
  remember('region', id);
}

const acts = {
  region(el) {
    chooseRegion(el.dataset.id);
    if (el.dataset.go) { ui.q = ''; go(paths.home()); } else show().then(() => app.querySelector(`[data-act="region"][data-id="${el.dataset.id}"]`)?.focus());
  },
  food(el) { ui.food = ''; remember('place', el.dataset.id); remember('region', el.dataset.id.split('-')[0]); go(paths.home()); },
  element(el) {
    ui.element = Number(el.dataset.id);
    if (!last.ctx.explicit) last.ctx.me = ui.element;
    patch(['picker', 'picked', 'picks']);
    document.querySelector(`#picker [data-id="${ui.element}"]`)?.focus();
  },
  'need-element'() { document.querySelector('#picker button.cell').focus(); toast('위 칸에서 기운을 하나 골라 주세요.'); },
  'need-birthday'() { ui.pressed = true; patch(['bmsg']); document.getElementById('birthday').focus(); },
  'share-gift'() { const { ctx: c } = last; share(paths.gift(c.placeKey, c.me, c.todayKey), `${c.region.name} ${c.place.short} 갈 때 어디에 주차할지 오늘의 운으로 뽑았어요.`); },
  'share-duel'() { const { ctx: c } = last; share(paths.duel(c.placeKey, c.a, c.b, c.dateKey), `${c.place.short} 갈 때 누구 운으로 주차할까?`); },
  locate,
  reload() { show({ focus: true }); },
};

document.addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]');
  if (act) { acts[act.dataset.act]?.(act); return; }
  const a = e.target.closest('a[href]');
  if (HASH || !a || a.target || a.origin !== location.origin || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  go(a.pathname + a.search);
});
document.addEventListener('input', (e) => {
  const key = e.target.dataset.ui;
  if (!key) return;
  if (key === 'birthday') {
    const n = e.target.value.replace(/\D/g, '').slice(0, 8);
    const erasing = e.inputType?.startsWith('delete');
    if (!erasing) e.target.value = [n.slice(0, 4), n.slice(4, 6), n.slice(6)].filter(Boolean).join('. ') + (n.length === 8 ? '.' : '');
    ui.pressed = false;
    ui.birthday = e.target.value;
    const { status } = readBirthday(ui.birthday);
    if (status === 'ok') store.set('birthday', ui.birthday);
    e.target.toggleAttribute('aria-invalid', status === 'invalid' || status === 'future');
    patch(['bmsg', 'bgo', 'bticket']);
    return;
  }
  ui[key] = e.target.value;
  patch(key === 'q' ? ['open'] : ['foods']);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'birthday') document.querySelector('#bgo > *')?.click();
});
addEventListener(HASH ? 'hashchange' : 'popstate', () => show({ focus: true }));
show();
