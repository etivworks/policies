// 개인정보처리방침·지원 페이지 원본(md)을 언어별 HTML 페이지로 만든다.
//
//   node build.mjs <원본.md> <앱 폴더 이름> [페이지 종류: privacy(기본) | support]
//
// 결과: <앱 폴더>/<페이지 종류>/ko|ja|en/index.html
// 원본은 "## 한국어", "## 日本語", "## English" 세 부분으로 나뉘어 있어야 한다.
// 첫 "## " 앞의 내용(초안 메모)은 공개 페이지에 넣지 않는다.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LANGS = [
  { code: 'ko', name: '한국어' },
  { code: 'ja', name: '日本語' },
  { code: 'en', name: 'English' },
];

const [source, app, kind = 'privacy'] = process.argv.slice(2);
if (!source || !/^[a-z0-9-]+$/.test(app ?? '') || !['privacy', 'support'].includes(kind)) {
  console.error('사용법: node build.mjs <원본.md> <앱 폴더 이름(영문 소문자, 숫자, -)> [privacy | support]');
  process.exit(1);
}

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const inline = (s) =>
  escape(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/https?:\/\/[^\s<]+/g, '<a href="$&">$&</a>')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<a href="mailto:$&">$&</a>');

function toHtml(md) {
  const out = [];
  let para = [];
  let list = [];
  const flush = () => {
    if (para.length) out.push(`<p>${para.map(inline).join('<br>\n')}</p>`);
    if (list.length) out.push(`<ul>\n${list.map((t) => `<li>${inline(t)}</li>`).join('\n')}\n</ul>`);
    para = [];
    list = [];
  };
  for (const raw of md.split('\n')) {
    const line = raw.trim();
    const heading = line.match(/^(#{3,4}) (.+)$/);
    if (heading) {
      flush();
      const tag = heading[1].length === 3 ? 'h1' : 'h2';
      out.push(`<${tag}>${inline(heading[2])}</${tag}>`);
    } else if (line.startsWith('- ')) {
      if (para.length) flush();
      list.push(line.slice(2));
    } else if (line === '' || line === '---') {
      flush();
    } else {
      if (list.length) flush();
      para.push(line);
    }
  }
  flush();
  return out.join('\n');
}

const page = (lang, title, body) => `<!doctype html>
<html lang="${lang.code}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<style>
:root { color-scheme: light dark; --text: #222; --muted: #666; --bg: #fff; --line: #ddd; --link: #0a58ca; }
@media (prefers-color-scheme: dark) { :root { --text: #e6e6e6; --muted: #a0a0a0; --bg: #161616; --line: #3a3a3a; --link: #8ab4f8; } }
body { margin: 0 auto; max-width: 680px; padding: 20px 20px 64px; background: var(--bg); color: var(--text);
  font: 16px/1.75 system-ui, -apple-system, "Apple SD Gothic Neo", "Hiragino Sans", "Noto Sans KR", "Noto Sans JP", sans-serif;
  overflow-wrap: anywhere; -webkit-text-size-adjust: 100%; }
:lang(ko) { word-break: keep-all; }
nav { display: flex; gap: 4px; margin: 0 -10px 24px; padding-bottom: 8px; border-bottom: 1px solid var(--line); }
nav > * { padding: 8px 10px; }
nav [aria-current] { color: var(--muted); }
h1 { font-size: 1.5rem; line-height: 1.4; margin: 0 0 12px; }
h2 { font-size: 1.1rem; line-height: 1.5; margin: 32px 0 8px; }
p, ul { margin: 0 0 12px; }
ul { padding-left: 1.3em; }
li { margin: 4px 0; }
a { color: var(--link); }
</style>
</head>
<body>
<nav aria-label="Language">
${LANGS.map((l) =>
  l === lang
    ? `<span lang="${l.code}" aria-current="page">${l.name}</span>`
    : `<a lang="${l.code}" hreflang="${l.code}" href="../${l.code}/">${l.name}</a>`,
).join('\n')}
</nav>
<main>
${body}
</main>
</body>
</html>
`;

const md = readFileSync(source, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const sections = new Map(
  md
    .split(/^## /m)
    .slice(1)
    .map((s) => {
      const end = s.indexOf('\n');
      return [s.slice(0, end).trim(), s.slice(end + 1)];
    }),
);

// 세 언어가 모두 있는지 먼저 확인하고 나서 파일을 쓴다 (일부만 바뀌지 않게)
const pages = LANGS.map((lang) => {
  const section = sections.get(lang.name);
  const title = section?.match(/^### (.+)$/m)?.[1];
  if (!title) throw new Error(`원본에서 "## ${lang.name}" 부분이나 그 제목(###)을 찾지 못했어요`);
  return { lang, html: page(lang, title, toHtml(section)) };
});

const root = dirname(fileURLToPath(import.meta.url));
for (const { lang, html } of pages) {
  const dir = join(root, app, kind, lang.code);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
  console.log(`${app}/${kind}/${lang.code}/`);
}
