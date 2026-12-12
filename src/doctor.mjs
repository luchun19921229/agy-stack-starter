import { access, stat } from 'node:fs/promises';
import { constants } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join, relative, isAbsolute, sep } from 'node:path';

const agents = ['codex', 'copilot', 'claude', 'gemini', 'ollama'];
const upstream = ['INK-Q/agy-fast', 'WhiteBr1ck/agy-powertools'];

export function redactHome(path, home = homedir()) {
  const tail = relative(home, path);
  if (!tail) return '~';
  if (tail === '..' || tail.startsWith('..' + sep) || isAbsolute(tail)) return path;
  return '~/' + tail.split(sep).join('/');
}

export function calculateScore(checks) {
  if (!checks.length) return 0;
  return Math.round(100 * checks.filter(check => check.ok).length / checks.length);
}

async function onPath(name) {
  const suffixes = process.platform === 'win32'
    ? (process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean)
    : [''];
  for (const directory of (process.env.PATH || '').split(delimiter).filter(Boolean)) {
    for (const suffix of suffixes) {
      const file = join(directory.replace(/^"(.*)"$/, '$1'), name + suffix);
      try {
        if (!(await stat(file)).isFile()) continue;
        await access(file, constants.X_OK);
        return true;
      } catch {
        // 当前候选不可用时，继续检查后续目录。
      }
    }
  }
  return false;
}

async function configCheck(home) {
  const directory = join(home, '.gemini', 'config');
  let detail;
  let ok = false;
  try {
    if ((await stat(directory)).isDirectory()) {
      await access(directory, constants.R_OK | constants.X_OK);
      ok = true;
      detail = '目录可访问';
    } else {
      detail = '路径不是目录';
    }
  } catch (error) {
    detail = error.code === 'ENOENT' ? '目录缺失' : '目录不可访问';
  }
  return { id: 'config', ok, detail: redactHome(directory, home) + ' · ' + detail };
}

export async function collectReport() {
  const checks = [{ id: 'node', ok: Number(process.versions.node.split('.')[0]) >= 20,
    detail: process.version + '（要求 ≥ 20）' }];
  for (const id of ['git', 'gh', ...agents]) {
    const ok = await onPath(id);
    checks.push({ id, ok, detail: ok ? 'PATH 中可用' : 'PATH 中未找到可执行文件' });
  }
  checks.push(await configCheck(homedir()));
  const suggestions = [];
  if (!checks[0].ok) suggestions.push('将 Node.js 升级到 20 或更高版本。');
  for (const check of checks.filter(item => !item.ok && ['git', 'gh'].includes(item.id))) {
    suggestions.push('如需仓库协作，请安装 ' + check.id + ' 或核对 PATH。');
  }
  const missing = checks.filter(item => agents.includes(item.id) && !item.ok);
  if (missing.length) suggestions.push('按工作流选用 Agent，已安装的工具可检查 PATH：' + missing.map(item => item.id).join('、') + '。');
  if (!checks.at(-1).ok) suggestions.push('使用 Gemini 时，请核对 ~/.gemini/config 的目录状态和访问权限。');
  if (!suggestions.length) suggestions.push('可保存本次 JSON 报告，供下次环境升级后对照。');
  return { score: calculateScore(checks), checks, suggestions,
    credits: upstream.map(project => ({ project, url: 'https://github.com/' + project })) };
}

export function formatReport(report) {
  return [
    '本地 Agent 环境体检 · ' + report.score + '/100',
    ...report.checks.map(c => (c.ok ? '[通过] ' : '[待检查] ') + c.id + '  ' + c.detail),
    '', '提效建议', ...report.suggestions.map(s => '• ' + s),
    '', '致谢与推荐 · MIT 上游生态', ...report.credits.map(c => c.project + '  ' + c.url)
  ].join('\n');
}
