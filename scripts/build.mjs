// site/에 정적 파일을, build/에 Worker가 쓸 값을 만든다. 화면 HTML은 Worker가 주소마다 만든다.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { buildLive } from './build-data.mjs';
import { bundle } from './lib/bundle.mjs';

const root = new URL('../', import.meta.url);
export async function build() {
  // /*! 로 시작하는 짧은 설명은 첫 HTML에도 남긴다: 색, 글자 크기, 너비 기준
  const css = (await readFile(new URL('src/style.css', root), 'utf8')).replace(/\/\*(?!!)[\s\S]*?\*\//g, '').replace(/\n\s*\n/g, '\n').trim() + '\n';
  const js = await bundle();
  const version = createHash('sha256').update(js).digest('hex').slice(0, 10);
  const og = (await readdir(new URL('static/og/', root)).catch(() => [])).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4));
  const live = JSON.parse(await readFile(new URL('data/live.json', root), 'utf8'));
  for (const d of ['site/', 'build/']) await rm(new URL(d, root), { recursive: true, force: true });
  await mkdir(new URL('build/', root), { recursive: true });
  await cp(new URL('static/', root), new URL('site/', root), { recursive: true });
  await writeFile(new URL('site/_headers', root), '/og/*\n  Cache-Control: public, max-age=86400\n');
  // 스크립트도 Worker가 화면과 함께 내보낸다. 그래야 배포가 바뀌는 순간에도 둘의 판이 어긋나지 않는다
  const values = { css, js, og, version, bundled: live };
  await writeFile(new URL('build/generated.js', root), Object.entries(values).map(([k, v]) => `export const ${k} = ${JSON.stringify(v)};\n`).join(''));
  return values;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file://').href) {
  const fresh = JSON.stringify(await buildLive());
  if (fresh !== (await readFile(new URL('data/live.json', root), 'utf8')).trim()) throw new Error('data/live.json이 자료와 달라요. npm run data를 먼저 돌려 주세요.');
  const { version, og, bundled } = await build();
  console.log(`${bundled.week} 주 자료, 공유 그림 ${og.length}개, 판 ${version}`);
}
