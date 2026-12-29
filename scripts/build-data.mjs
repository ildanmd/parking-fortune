// 화면이 읽는 자료 하나로 모은다: data/live.json
import { readFile, writeFile } from 'node:fs/promises';
import { REGIONS } from '../src/regions.js';
import { measure, RADIUS_M } from '../src/parking.js';
import { isLive } from '../src/site.js';
import { quoteOf } from './lib/quote.mjs';

const root = new URL('../', import.meta.url);
const json = async (f) => JSON.parse(await readFile(new URL(f, root), 'utf8'));

export async function buildLive() {
  const { week, places } = await json('data/matches.json');
  const { lots } = await json('data/parking.json');
  const said = await json('data/parking-said.json');
  const found = await json('data/found.json');
  const regions = {};
  for (const { id } of REGIONS) {
    const r = await json(`data/genrank/${week}/places-dining--${id}.json`);
    const ok = r.answers.filter((a) => a.status === 'ok');
    const mine = places.filter((p) => p.region === id).sort((a, b) => a.rank - b.rank);
    regions[id] = {
      answers: ok.length, names: new Set(ok.flatMap((a) => a.names)).size, ais: ok.map((a) => a.ai),
      // 답 어디든 주차라는 말이 나온 AI. 이 답에는 "주차 이야기가 없다"고 적지 않는다
      talks: ok.filter((a) => /주차|발렛|파킹/.test(a.text || '')).map((a) => a.ai),
      places: mine.map((p) => {
        const name = r.top[p.rank - 1].name;
        // 읽고 확인한 주는 확인한 것만, 아직인 주는 가게 이름과 "주차"가 한 줄에 나온 것을 확인 전으로 적는다
        const talk = said.week === week ? said.said.filter((s) => s.region === id && s.name === p.name).map(({ ai, quote }) => ({ ai, quote }))
          : ok.flatMap((a) => (a.text || '').split('\n').filter((l) => /주차|발렛|파킹/.test(l) && l.includes(p.short)).slice(0, 1).map(() => ({ ai: a.ai, raw: true })));
        // 화면에 싣는 것은 그 식당을 말한 한 줄뿐이다. 답 전체는 GenRank 링크로 보낸다
        const from = ok.filter((a) => a.names.includes(name));
        const quotes = from.map((a) => ({ ai: a.ai, ...(quoteOf(a.text || '', p.short) || { text: '' }) })).map(({ cut, ...q }) => (cut ? { ...q, cut } : q));
        return { region: id, rank: p.rank, id: p.id, slug: p.slug, name: p.name, short: p.short, lat: p.lat, lon: p.lon, mentions: r.mentions4w.counts[name] || 0, trials: r.mentions4w.trials, ais: from.map((a) => a.ai), quotes, ...(talk.length ? { parkingSaid: talk } : {}) };
      }),
      lots: lots.filter((l) => mine.some((p) => p.lat !== null && measure(p, l).meters <= RADIUS_M)).map(({ address, asOf, ...l }) => l),
    };
  }
  const live = { week, regions, found };
  if (!isLive(live)) throw new Error('자료 모양이 맞지 않아요. live.json을 쓰지 않았어요.');
  return live;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file://').href) {
  const live = await buildLive();
  await writeFile(new URL('data/live.json', root), JSON.stringify(live) + '\n');
  console.log(`${live.week} 주 자료를 data/live.json에 모았어요.`);
}
