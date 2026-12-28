// site/에 정적 파일을, build/에 Worker가 쓸 값을 만든다. 화면 HTML은 Worker가 주소마다 만든다.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { buildLive } from './build-data.mjs';

const root = new URL('../', import.meta.url);
const MODULES = ['luck', 'parking', 'regions', 'view', 'route', 'card', 'app'];
export async function build() {
  const css = (await readFile(new URL('src/style.css', root), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*\n/g, '\n').trim() + '\n';
  const code = await Promise.all(MODULES.map((m) => readFile(new URL(`src/${m}.js`, root), 'utf8')));
  const version = createHash('sha256').update(code.join('')).digest('hex').slice(0, 10);
  const og = (await readdir(new URL('static/og/', root)).catch(() => [])).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4));
  const live = JSON.parse(await readFile(new URL('data/live.json', root), 'utf8'));
  for (const d of ['site/', 'build/']) await rm(new URL(d, root), { recursive: true, force: true });
  await mkdir(new URL(`site/assets/${version}/`, root), { recursive: true });
  await mkdir(new URL('build/', root), { recursive: true });
  await cp(new URL('static/', root), new URL('site/', root), { recursive: true });
  await Promise.all(MODULES.map((m, i) => writeFile(new URL(`site/assets/${version}/${m}.js`, root), code[i])));
  await writeFile(new URL('site/_headers', root), '/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/og/*\n  Cache-Control: public, max-age=86400\n');
  const values = { css, og, version, bundled: live };
  await writeFile(new URL('build/generated.js', root), Object.entries(values).map(([k, v]) => `export const ${k} = ${JSON.stringify(v)};\n`).join(''));
  return values;
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file://').href) {
  const fresh = JSON.stringify(await buildLive());
  if (fresh !== (await readFile(new URL('data/live.json', root), 'utf8')).trim()) throw new Error('data/live.json이 자료와 달라요. npm run data를 먼저 돌려 주세요.');
  const { version, og, bundled } = await build();
  console.log(`${bundled.week} 주 자료, 공유 그림 ${og.length}개, 판 ${version}`);
}
