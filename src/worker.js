// Cloudflare Worker. 주소마다 오늘 날짜로 화면을 만들어 첫 HTML에 담는다.
// 자료는 저장소 main의 data/live.json을 10분마다 다시 읽는다. 못 읽거나 이상하면 배포할 때 넣은 자료를 쓴다.
import { respond, newer } from './site.js';
import { css, og, version, bundled } from '../build/generated.js';

const LIVE = 'https://raw.githubusercontent.com/ildanmd/parking-fortune/main/data/live.json';
const TEN_MIN = 600000;
let kept = { at: 0, live: bundled };

async function current() {
  if (Date.now() - kept.at < TEN_MIN) return kept.live;
  try {
    const res = await fetch(LIVE, { signal: AbortSignal.timeout(2500), cf: { cacheTtl: 600, cacheEverything: true } });
    if (!res.ok) throw new Error(String(res.status));
    kept = { at: Date.now(), live: newer(await res.json(), bundled) };
  } catch {
    kept = { at: Date.now() - TEN_MIN + 60000, live: kept.live }; // 1분 뒤에 다시 해 본다
  }
  return kept.live;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('GET만 받아요.', { status: 405, headers: { allow: 'GET, HEAD' } });
    return respond(url, await current(), { css, og, version }) || env.ASSETS.fetch(request);
  },
};
