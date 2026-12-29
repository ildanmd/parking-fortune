// Cloudflare Worker. 주소마다 오늘 날짜로 화면을 만들어 첫 HTML에 담는다.
// 자료는 저장소 main의 data/live.json을 10분마다 다시 읽는다. 못 읽거나 이상하면 배포할 때 넣은 자료를 쓴다.
import { respond, newer } from './site.js';
import { css, js, og, version, bundled } from '../build/generated.js';

const LIVE = 'https://raw.githubusercontent.com/ildanmd/parking-fortune/main/data/live.json';
const TEN_MIN = 600000;
const HOUR = 3600000;
let kept = { at: 0, ok: 0, live: bundled };

async function current() {
  if (Date.now() - kept.at < TEN_MIN) return kept;
  try {
    const res = await fetch(LIVE, { signal: AbortSignal.timeout(2500), cf: { cacheTtl: 600, cacheEverything: true } });
    if (!res.ok) throw new Error(String(res.status));
    kept = { at: Date.now(), ok: Date.now(), live: newer(await res.json(), bundled) };
  } catch {
    kept = { ...kept, at: Date.now() - TEN_MIN + 60000 }; // 1분 뒤에 다시 해 본다
  }
  return kept;
}
// 한 시간 넘게 새 자료를 못 읽었으면 화면에 알린다
const stateNow = ({ ok }) => (Date.now() - ok > HOUR ? 'kept' : '');

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('GET만 받아요.', { status: 405, headers: { allow: 'GET, HEAD' } });
    const data = await current();
    const answer = respond(url, data.live, { css, js, og, version, state: stateNow(data) });
    if (answer) return answer;
    const file = await env.ASSETS.fetch(request);
    if (file.status < 400) return file;
    const failed = new Response(file.body, file); // 실패한 답이 브라우저에 남으면 다음 배포까지 고장 난 채로 보인다
    failed.headers.set('cache-control', 'no-store');
    return failed;
  },
};
