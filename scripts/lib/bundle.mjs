// src의 모듈들을 스크립트 하나로 묶는다. 여러 파일 중 하나만 못 받아서 화면이 멈추는 일이 없게 한다.
// 우리 코드에서 쓰는 모양만 안다: import { a } from './x.js' 와 export function / async function / const
import { readFile } from 'node:fs/promises';

const root = new URL('../../src/', import.meta.url);
const IMPORT = /^import \{([^}]+)\} from '\.\/([\w-]+)\.js';$/gm;

export async function bundle(entry = 'app') {
  const done = new Map(), doing = new Set();
  async function add(name) {
    if (done.has(name)) return;
    if (doing.has(name)) throw new Error(`서로를 부르는 모듈이 있어요: ${name}`);
    doing.add(name);
    const code = await readFile(new URL(`${name}.js`, root), 'utf8');
    for (const [, , from] of code.matchAll(IMPORT)) await add(from);
    const names = [...code.matchAll(/^export (?:async function|function|const) (\w+)/gm)].map((m) => m[1]);
    const body = code.replace(IMPORT, (_, list, from) => `const {${list.replace(/ as /g, ': ')}} = ${from}_;`).replace(/^export /gm, '');
    if (/^(import|export)\b/m.test(body)) throw new Error(`묶을 줄 모르는 import나 export가 있어요: ${name}`);
    done.set(name, `const ${name}_ = (() => {\n${body}return { ${names.join(', ')} };\n})();\n`);
  }
  await add(entry);
  // 다시 받기로 두 번 와도 한 번만 돈다. 끝까지 돌았을 때만 돌았다고 적는다
  return `(() => {\n'use strict';\nif (document.documentElement.dataset.app) return;\n${[...done.values()].join('')}document.documentElement.dataset.app = 'on';\n})();\n`;
}
