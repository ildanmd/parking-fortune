import { createHash } from 'node:crypto';

/** 새 주의 상위 10곳에 지금까지 확인한 위치를 붙인다. 처음 보는 식당은 위치를 비워 두고 짐작하지 않는다 */
export function nextWeek(matches, fetched) {
  const known = new Map([...(matches.past || []), ...matches.places].map((p) => [p.slug, p]));
  const places = [], added = [];
  for (const [region, r] of Object.entries(fetched)) {
    r.top.forEach((t, i) => {
      const mentions = r.mentions4w.counts[t.name] || 0;
      const old = known.get(t.slug);
      if (old && old.region === region) { places.push({ ...old, rank: i + 1, mentions }); return; }
      const name = t.name.replace(/[()]/g, '').replace(/\s+/g, ' ').trim();
      places.push({ region, rank: i + 1, id: 'n' + createHash('sha256').update(t.slug).digest('hex').slice(0, 8), slug: t.slug, name, short: name, mentions, status: '확인 중', lat: null, lon: null, note: '새로 들어온 식당이라 위치를 확인하고 있음' });
      added.push({ region, rank: i + 1, name });
    });
  }
  const now = new Set(places.map((p) => p.slug));
  const past = [...known.values()].filter((p) => !now.has(p.slug));
  return { matches: { ...matches, week: Object.values(fetched)[0].week, places, past }, added };
}
