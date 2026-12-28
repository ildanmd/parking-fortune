// 전국 식당 지역 질문 264개의 이번 주 답에서 "주차"가 나온 줄과 이름 수만 모은다
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { genrank } from '../scripts/lib/api.mjs';
await mkdir('probe/out', { recursive: true });
try { await writeFile('probe/out/methodology.json', JSON.stringify(await genrank('/methodology'), null, 1)); } catch (e) { console.log(e.message); }
const { regions } = JSON.parse(await readFile('probe/out/regions.json', 'utf8'));
const slugs = regions.flatMap((g) => g.leaves.filter((l) => l.key.startsWith('places-dining') && l.published).map((l) => ({ slug: `${l.key}--${g.slug}`, region: g.slug, name: g.name_ko, id: g.id })));
const out = [];
let n = 0;
for (const s of slugs) {
  try {
    const r = await genrank(`/questions/${s.slug}/results`);
    const ai = new Map(r.models.map((m) => [m.model_id, m.name]));
    out.push({ ...s, text: r.question.text, week: r.week_start, answers: r.responses.map((x) => ({ ai: ai.get(x.model_id), status: x.status, len: (x.response_text || '').length, names: x.entities.map((e) => e.name), lines: (x.response_text || '').split('\n').filter((l) => /주차|발렛|발레파킹|파킹/.test(l)) })) });
  } catch (e) { console.log(s.slug, e.message); }
  if (++n % 20 === 0) console.log(n);
}
await writeFile('probe/out/all-dining.json', JSON.stringify(out));
