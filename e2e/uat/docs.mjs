// Writes docs/uat from the results of the last run. A step only counts as passed when it has evidence.
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

import { adminDir, resultsDir } from '../lib/env.mjs';
import { intro } from './intro.mjs';

const out = `${adminDir}docs/uat/`;
const records = readdirSync(`${resultsDir}uat`).filter((name) => /^\d\d-.*\.json$/.test(name)).sort()
  .map((name) => JSON.parse(readFileSync(`${resultsDir}uat/${name}`)));
const cell = (text) => text.replace(/\|/g, '\\|');
const date = (iso) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short' }).format(new Date(iso));
const passed = (record) => Object.keys(record.steps).filter((number) => record.results[number]).length;

for (const name of readdirSync(out)) if (/^\d\d-.*\.md$/.test(name)) rmSync(out + name);
records.forEach((record, index) => {
  const numbers = Object.keys(record.steps);
  const link = (other, text) => (other ? `[${text} ${other.id}: ${other.title}](${other.file}.md)` : '');
  const lines = [
    `# ${record.id}: ${record.title}`, '',
    `[Mục lục UAT](README.md)`, '',
    record.goal, '',
    `**Vai trò:** ${record.roles.join(', ')}  `,
    `**Kết quả:** ${passed(record)}/${numbers.length} bước đạt, chạy ngày ${date(record.at)}`, '',
    '## Luồng', '', '```mermaid', record.diagram, '```', '',
    'Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.', '',
    '## Kết quả từng bước', '',
    '| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |', '|:-:|---|---|---|:-:|',
    ...numbers.map((number) => {
      const { do: action, expect } = record.steps[number];
      const result = record.results[number];
      return `| ${number} | ${cell(action)} | ${cell(expect)} | ${result ? cell(result.saw) : 'Chưa có bằng chứng'} | ${result ? `[Đạt](#bước-${number})` : '**Chưa đạt**'} |`;
    }), '',
    '## Quy tắc', '', ...record.rules.map((rule) => `- ${rule}`), '',
    '## Bằng chứng', '',
    ...numbers.filter((number) => record.results[number]).flatMap((number) => [
      `### Bước ${number}`, '', `${record.steps[number].do}.`, '',
      record.results[number].phone
        ? `<img src="images/${record.file}/${record.results[number].image}" width="320" alt="${record.id} bước ${number}">`
        : `![${record.id} bước ${number}](images/${record.file}/${record.results[number].image})`, '',
    ]),
    '---', '', [link(records[index - 1], '←'), link(records[index + 1], '→')].filter(Boolean).join(' · '), '',
  ];
  writeFileSync(`${out}${record.file}.md`, lines.join('\n'));
});

const total = records.reduce((sum, record) => sum + Object.keys(record.steps).length, 0);
const good = records.reduce((sum, record) => sum + passed(record), 0);
const table = [
  '| Mã | Tính năng | Vai trò | Kết quả |', '|---|---|---|:-:|',
  ...records.map((record) => `| ${record.id} | [${record.title}](${record.file}.md) | ${record.roles.join(', ')} | ${passed(record)}/${Object.keys(record.steps).length} |`),
  `| | **Tổng** | | **${good}/${total}** |`,
].join('\n');
writeFileSync(`${out}README.md`, intro({ table, features: records.length, total, good, date: date(records.at(-1).at) }));
console.log(`docs/uat: ${records.length} features, ${good}/${total} steps passed`);
if (good < total) process.exitCode = 1;
