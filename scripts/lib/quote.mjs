// AI 답에서 그 식당을 말한 한 줄만 뽑는다. 말은 바꾸지 않고 꾸밈 기호, 링크, 각주 번호만 뺀다.
const PARK = /주차|발렛|파킹/;
export const MAX = 86;

/** 꾸밈 기호와 링크를 뺀 글자. 말의 순서와 글자는 그대로다 */
export const plain = (line) => line
  .replace(/\s*\(\[[^\]]*\]\([^)]*(?:\([^)]*\)[^)]*)*\)\)/g, '') // ([출처](주소))
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // [이름](주소)
  .replace(/\s*\[\d+(?:,\s*\d+)*\]/g, '') // [1, 2]
  .replace(/\*\*/g, '').replace(/^[\s>#|*-]+/, '').replace(/[\s|]+$/, '').replace(/\s*\|\s*/g, ' | ').replace(/\s+/g, ' ').trim();
const tight = (s) => s.replace(/\s/g, '');

/** 길면 문장 끝에서, 문장이 길면 낱말 사이에서 자른다. 주차를 말한 줄은 그 말까지 남긴다 */
function cut(t) {
  const max = Math.min(108, Math.max(MAX, PARK.test(t) ? t.search(PARK) + 12 : 0));
  if (t.length <= max) return { text: t, cut: false };
  const end = Math.max(...['. ', '! ', '? ', ') '].map((x) => t.lastIndexOf(x, max - 1)));
  const at = end > 40 ? end + 1 : t.lastIndexOf(' ', max);
  return { text: t.slice(0, at).trim(), cut: true };
}

/** 식당 이름이 나온 줄. 이름만 있는 제목 줄이면 바로 아래 설명을 쓴다. 못 찾으면 null */
export function quoteOf(answer, short) {
  const words = short.split(/\s+/);
  const lines = answer.split('\n');
  const has = (l) => words.every((w) => tight(l).includes(tight(w)));
  const hits = lines.map((l, i) => ({ i, raw: l, t: plain(l) })).filter((x) => has(x.t));
  const lead = (x) => tight(x.t).slice(0, 40).includes(tight(words.at(-1)));
  const row = (x) => /^\s*\|/.test(x.raw) || / \| /.test(x.t);
  const linkOnly = (l) => /^\s*[-*]?\s*\[[^\]]*\]\([^)]*\)\s*$/.test(l);
  const say = (x) => !row(x) && lead(x) && /^\s*[-*]/.test(x.raw) && x.t.length > tight(short).length + 14 && !linkOnly(x.raw);
  const under = (x) => (!row(x) && lead(x) && x.t.length < 44 ? lines.slice(x.i + 1, x.i + 7).find((l) => plain(l).length > 14 && !linkOnly(l) && !/^#/.test(l)) : null);
  // 이름만 있는 제목 줄이면 그 아래 설명, 아니면 설명이 붙은 줄. 답에 먼저 나온 쪽을 쓴다
  for (const x of hits) {
    const next = under(x);
    if (next && !say(x)) return cut(plain(next).replace(/^특징: /, ''));
    if (say(x)) return cut(x.t);
  }
  const any = hits.find((x) => !row(x) && x.t.length < 200) || hits.find(row) || hits[0];
  return any ? cut(any.t) : null;
}
