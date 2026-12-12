import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import {
  calculateScore,
  detectDuplicateSkills,
  formatMarkdownReport,
  probeLocalPort,
  redactHome,
} from '../src/doctor.mjs';

const execFileAsync = promisify(execFile);
const CLI_PATH = path.resolve(process.cwd(), 'bin/agy-stack-doctor.mjs');

test('calculateScore(): 覆盖零分、部分通过、五维等权计分与满分', () => {
  assert.equal(calculateScore([]), 0);
  assert.equal(calculateScore([{ ok: false }, { ok: false }]), 0);
  assert.equal(calculateScore([{ ok: true }, { ok: true }, { ok: false }]), 67);
  assert.equal(calculateScore([{ ok: true }, { ok: true }]), 100);
  // 五维等权计分：维度1占20分（2项过1项=10分），维度2~5全过（80分），总计90分
  assert.equal(
    calculateScore([
      { dimension: 'D1', ok: true },
      { dimension: 'D1', ok: false },
      { dimension: 'D2', ok: true },
      { dimension: 'D3', ok: true },
      { dimension: 'D4', ok: true },
      { dimension: 'D5', ok: true },
    ]),
    90
  );
});

test('redactHome(): 精确替换家目录边界，保留同名前缀相邻目录', () => {
  const fakeHome = path.join(path.sep, 'Users', 'demo-user');
  assert.equal(redactHome(fakeHome, fakeHome), '~');
  assert.equal(redactHome(path.join(fakeHome, '.gemini', 'config'), fakeHome), '~/.gemini/config');
  const sibling = path.join(path.sep, 'Users', 'demo-user-backup', 'notes');
  assert.equal(redactHome(sibling, fakeHome), sibling);
});

test('detectDuplicateSkills(): 准确识别两个 Skill 目录中的同名重复项并忽略隐藏目录', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-dup-'));
  const dirA = path.join(tmp, 'a');
  const dirB = path.join(tmp, 'b');
  fs.mkdirSync(path.join(dirA, 'skill-one'), { recursive: true });
  fs.mkdirSync(path.join(dirA, 'skill-shared'), { recursive: true });
  fs.mkdirSync(path.join(dirA, '.hidden'), { recursive: true });
  fs.mkdirSync(path.join(dirB, 'skill-shared'), { recursive: true });
  fs.mkdirSync(path.join(dirB, 'skill-two'), { recursive: true });
  fs.mkdirSync(path.join(dirB, '.hidden'), { recursive: true });

  const res = await detectDuplicateSkills(dirA, dirB);
  assert.equal(res.countA, 2);
  assert.equal(res.countB, 2);
  assert.deepEqual(res.duplicates, ['skill-shared']);

  fs.rmSync(tmp, { recursive: true, force: true });
});

test('probeLocalPort(): 准确探测临时本地 TCP 监听端口通断', async () => {
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  assert.equal(await probeLocalPort(port, '127.0.0.1', 400), true);
  await new Promise((resolve) => server.close(resolve));
  assert.equal(await probeLocalPort(port, '127.0.0.1', 300), false);
});

test('formatMarkdownReport() 与 CLI --json/--markdown/--help: 结构完整且绝不泄露真实家目录', async () => {
  const realHome = os.homedir();
  const [{ stdout: jsonOut }, { stdout: mdOut }, { stdout: helpOut }] = await Promise.all([
    execFileAsync('node', [CLI_PATH, '--json']),
    execFileAsync('node', [CLI_PATH, '--markdown']),
    execFileAsync('node', [CLI_PATH, '--help']),
  ]);

  const parsed = JSON.parse(jsonOut);
  assert.equal(parsed.version, '1.0.0');
  assert.equal(parsed.dimensions, 5);
  assert.equal(new Set(parsed.checks.map((c) => c.dimension)).size, 5);
  assert.equal(parsed.checks.length, 8);
  assert.ok(Array.isArray(parsed.credits) && parsed.credits.length === 2);

  assert.match(mdOut, /Antigravity 五维环境体检报告/);
  assert.match(mdOut, /npx github:luchun19921229\/agy-stack-starter --markdown/);
  assert.match(helpOut, /--markdown/);

  // 严禁任何模式回显真实系统家目录绝对路径
  assert.equal(jsonOut.includes(realHome), false);
  assert.equal(mdOut.includes(realHome), false);

  const syntheticMd = formatMarkdownReport(parsed);
  assert.match(syntheticMd, /\| 状态 \| 维度 \|/);
});

test('CLI 非法参数应返回退出码 2 而不回显家目录', async () => {
  await assert.rejects(
    execFileAsync('node', [CLI_PATH, '--invalid-flag']),
    (err) => err.code === 2 && !String(err.stderr || '').includes(os.homedir())
  );
});
