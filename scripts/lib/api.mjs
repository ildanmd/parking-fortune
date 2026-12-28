// 두 API를 부르는 곳. 오류에 주소나 키를 싣지 않는다(공개 저장소라 실행 기록도 공개된다).
const GENRANK = 'https://www.genrank.com/api/v2';
const STORES = 'https://apis.data.go.kr/B553077/api/open/sdsc2';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function need(name) {
  const v = (process.env[name] || '').trim();
  if (!v) throw new Error(`${name}가 비어 있어요. 저장소 Secrets나 .env에 넣어 주세요.`);
  return v;
}

async function getJson(name, url, headers = {}) {
  for (let i = 0; ; i++) {
    let res;
    try {
      res = await fetch(url, { headers: { accept: 'application/json', ...headers }, signal: AbortSignal.timeout(20000) });
    } catch (e) {
      if (i < 4) { await sleep(3000 * (i + 1)); continue; }
      throw new Error(`${name}: 접속하지 못했어요 (${e.cause?.code || e.name})`);
    }
    if (res.status === 429 && i < 2) { await sleep(1000 * (Number(res.headers.get('retry-after')) || 30)); continue; }
    if (res.status >= 500 && i < 2) { await sleep(3000 * (i + 1)); continue; }
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { /* 공공데이터포털은 키 오류를 XML로 준다 */ }
    if (!res.ok || !body) {
      const reason = body?.code || /<(?:returnAuthMsg|returnReasonCode|errMsg)>([^<]{1,80})</.exec(text)?.[1] || '알 수 없는 응답';
      throw new Error(`${name}: ${res.status} ${reason}`);
    }
    return body;
  }
}

// GenRank는 분당 10건을 넘기지 않는다
let lastCall = 0;
export async function genrank(path, params = {}) {
  const key = need('GENRANK_API_KEY');
  await sleep(Math.max(0, lastCall + (Number(process.env.GAP_MS) || 6500) - Date.now()));
  lastCall = Date.now();
  return getJson('GenRank', `${GENRANK}${path}?${new URLSearchParams({ language: 'ko', ...params })}`, { authorization: `Bearer ${key}` });
}

async function stores(operation, params) {
  const raw = need('DATA_GO_KR_KEY');
  const key = raw.includes('%') ? decodeURIComponent(raw) : raw;
  const out = [];
  for (let pageNo = 1; pageNo <= 60; pageNo++) {
    const q = new URLSearchParams({ serviceKey: key, type: 'json', numOfRows: '1000', pageNo: String(pageNo), ...params });
    const { header, body } = await getJson('상가정보', `${STORES}/${operation}?${q}`);
    if (header?.resultCode === '03') return out; // 자료 없음
    if (header?.resultCode !== '00') throw new Error(`상가정보: ${header?.resultCode} ${header?.resultMsg}`);
    const items = body?.items || [];
    out.push(...items);
    if (!items.length || out.length >= Number(body.totalCount)) break;
  }
  return out;
}
/** 한 점 둘레의 가게 */
export const storesNear = ({ lat, lon }, radius, params = {}) => stores('storeListInRadius', { radius: String(radius), cx: String(lon), cy: String(lat), ...params });
/** 시군구 하나의 가게 */
export const storesInDistrict = (code, params = {}) => stores('storeListInDong', { divId: 'signguCd', key: code, ...params });
