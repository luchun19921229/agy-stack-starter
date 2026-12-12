import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateScore, redactHome } from '../src/doctor.mjs';

const cli = fileURLToPath(new URL('../bin/agy-stack-doctor.mjs', import.meta.url));
const home = resolve('模拟 家目录[1]');
function run(args) {
  return spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home, PATH: '' }
  });
}

test('等权评分覆盖零分、满分与四舍五入', () => {
  assert.equal(calculateScore([]), 0);
  for (const [states, score] of [[[false], 0], [[true, false, false], 33], [[true, true], 100]]) {
    assert.equal(calculateScore(states.map(ok => ({ ok }))), score);
  }
});

test('精确替换家目录边界，保留同名前缀的相邻目录', () => {
  assert.equal(redactHome(home, home), '~');
  assert.equal(redactHome(join(home, '.gemini', 'config'), home), '~/.gemini/config');
  assert.equal(redactHome(home + '-other', home), home + '-other');
});

test('JSON 入口返回九项检查、健康分、建议和致谢', () => {
  const { status, stdout, stderr } = run(['--json']);
  assert.equal(status, 0);
  assert.equal(stderr, '');
  const report = JSON.parse(stdout);
  assert.deepEqual(report.checks.map(c => c.id), ['node','git','gh','codex','copilot','claude','gemini','ollama','config']);
  for (const c of report.checks) {
    assert.equal(typeof c.ok, 'boolean');
    assert.equal(typeof c.detail, 'string');
  }
  assert.equal(report.score, 11);
  assert.ok(report.suggestions.every(s => typeof s === 'string') && report.suggestions.length);
  assert.deepEqual(report.credits.map(c => c.url), ['https://github.com/INK-Q/agy-fast', 'https://github.com/WhiteBr1ck/agy-powertools']);
  assert.match(report.checks.at(-1).detail, /^~\//);
  assert.ok(!stdout.includes('模拟 家目录'));
});

test('文本报告及错误用法均不会回显用户路径', () => {
  const text = run([]);
  assert.equal(text.status, 0);
  assert.ok(text.stdout.includes('~/.gemini/config'));
  assert.ok(!text.stdout.includes('模拟 家目录'));
  const invalid = run([home]);
  assert.equal(invalid.status, 2);
  assert.ok(!(invalid.stdout + invalid.stderr).includes('模拟 家目录'));
});
