import { execFile } from 'node:child_process';
import { constants } from 'node:fs';
import { access, readdir, stat } from 'node:fs/promises';
import net from 'node:net';
import { homedir } from 'node:os';
import { delimiter, isAbsolute, join, relative, sep } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** 纳入多 Agent 舰队探测的本地命令行引擎 */
const AGENT_CLIS = ['codex', 'copilot', 'claude', 'gemini', 'hermes', 'opencode', 'aider'];

/** 本地零成本推理服务端口清单 */
const LOCAL_INFERENCE_PORTS = [
  { id: 'ollama', name: 'Ollama', port: 11434 },
  { id: 'lmstudio', name: 'LM Studio', port: 1234 },
  { id: 'omlx', name: 'oMLX', port: 19002 },
];

/** MIT 上游致谢项目 */
const UPSTREAM_PROJECTS = ['INK-Q/agy-fast', 'WhiteBr1ck/agy-powertools'];

/**
 * 将绝对路径中的用户家目录脱敏替换为 ~，保留同名前缀的兄弟目录
 * @param {string} targetPath
 * @param {string} home
 * @returns {string}
 */
export function redactHome(targetPath, home = homedir()) {
  if (!targetPath) return '';
  const tail = relative(home, targetPath);
  if (!tail) return '~';
  if (tail === '..' || tail.startsWith('..' + sep) || isAbsolute(tail)) return targetPath;
  return '~/' + tail.split(sep).join('/');
}

/**
 * 五维体检标准维度顺序与名称（严格与 README 及评分口径一致）
 */
export const FIVE_DIMENSIONS = [
  '1. 基础运行时与GitHub鉴权',
  '2. 多Agent舰队',
  '3. 跨模型互审就绪度',
  '4. 本地零成本推理',
  '5. 中枢与Skill冲突审计',
];

/**
 * 按五维等权（或扁平无 dimension 字段时按检查项等权）计算 0-100 健康分
 * @param {Array<{ ok: boolean, dimension?: string }>} checks
 * @returns {number}
 */
export function calculateScore(checks) {
  if (!Array.isArray(checks) || !checks.length) return 0;
  const hasDimensions = checks.every((c) => typeof c?.dimension === 'string' && c.dimension);
  if (!hasDimensions) {
    return Math.round((100 * checks.filter((c) => Boolean(c?.ok)).length) / checks.length);
  }
  const groups = new Map();
  for (const c of checks) {
    if (!groups.has(c.dimension)) groups.set(c.dimension, []);
    groups.get(c.dimension).push(Boolean(c.ok));
  }
  let sum = 0;
  for (const list of groups.values()) {
    const passed = list.filter(Boolean).length;
    sum += (100 / groups.size) * (passed / list.length);
  }
  return Math.round(sum);
}

/**
 * 检查 PATH 中是否存在可执行命令（不执行该命令）
 * @param {string} name
 * @returns {Promise<boolean>}
 */
async function onPath(name) {
  const suffixes =
    process.platform === 'win32'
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
        // 当前候选不可执行时继续向后查找
      }
    }
  }
  return false;
}

/**
 * 只读检查目录是否存在且可读，返回一级子目录名称列表（忽略隐藏目录）
 * @param {string} dirPath
 * @returns {Promise<{ exists: boolean, readable: boolean, subdirs: string[] }>}
 */
async function inspectDir(dirPath) {
  try {
    const info = await stat(dirPath);
    if (!info.isDirectory()) return { exists: false, readable: false, subdirs: [] };
    await access(dirPath, constants.R_OK | constants.X_OK);
    const entries = await readdir(dirPath, { withFileTypes: true });
    const subdirs = entries
      .filter((e) => (e.isDirectory() || e.isSymbolicLink()) && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    return { exists: true, readable: true, subdirs };
  } catch {
    return { exists: false, readable: false, subdirs: [] };
  }
}

/**
 * 对比两个 Skill 根目录，检测同名重复 Skill 冲突（绝不读取文件正文）
 * @param {string} dirA
 * @param {string} dirB
 * @returns {Promise<{ countA: number, countB: number, duplicates: string[] }>}
 */
export async function detectDuplicateSkills(dirA, dirB) {
  const [resA, resB] = await Promise.all([inspectDir(dirA), inspectDir(dirB)]);
  const setA = new Set(resA.subdirs);
  const duplicates = resB.subdirs.filter((name) => setA.has(name));
  return {
    countA: resA.subdirs.length,
    countB: resB.subdirs.length,
    duplicates,
  };
}

/**
 * 使用原生 TCP Socket 纯只读探测本地端口是否处于监听状态（默认超时 350ms）
 * @param {number} port
 * @param {string} host
 * @param {number} timeoutMs
 * @returns {Promise<boolean>}
 */
export function probeLocalPort(port, host = '127.0.0.1', timeoutMs = 350) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, host);
  });
}

/**
 * 仅通过退出码检查 gh CLI 是否已登录，区分未登录与超时/命令异常（绝不打印凭据原文）
 * @returns {Promise<'authed'|'unauthenticated'|'error'>}
 */
async function checkGhAuthStatus() {
  try {
    await execFileAsync('gh', ['auth', 'status'], { timeout: 5000 });
    return 'authed';
  } catch (err) {
    if (err?.killed || err?.code === 'ETIMEDOUT') return 'error';
    const text = `${err?.stderr || ''}\n${err?.message || ''}`;
    if (/not logged|no oauth|gh auth login|You are not logged/i.test(text) || err?.code === 1) {
      return 'unauthenticated';
    }
    return 'error';
  }
}

/**
 * 采集五维环境只读体检报告
 * @param {{ homeDir?: string }} options
 * @returns {Promise<object>}
 */
export async function collectReport({ homeDir = homedir() } = {}) {
  // 维度 1：基础运行时与 GitHub 鉴权
  const nodeOk = Number(process.versions.node.split('.')[0]) >= 20;
  const [gitOk, ghOk] = await Promise.all([onPath('git'), onPath('gh')]);
  const ghAuthState = ghOk ? await checkGhAuthStatus() : 'missing';

  // 维度 2：多 Agent CLI 舰队与跨模型互审就绪度
  const agentResults = await Promise.all(
    AGENT_CLIS.map(async (id) => ({ id, ok: await onPath(id) }))
  );
  const availableAgents = agentResults.filter((a) => a.ok).map((a) => a.id);
  const crossReviewReady = availableAgents.length >= 2;

  // 维度 3：本地零成本推理端口探测
  const portResults = await Promise.all(
    LOCAL_INFERENCE_PORTS.map(async (item) => ({
      ...item,
      online: await probeLocalPort(item.port),
    }))
  );
  const onlineLocalNodes = portResults.filter((p) => p.online);

  // 维度 4：Antigravity 配置、自动化与重复 Skill 冲突审计
  const agyConfigDir = join(homeDir, '.gemini', 'config');
  const pluginsDir = join(agyConfigDir, 'plugins');
  const sidecarsDir = join(agyConfigDir, 'sidecars');
  const configSkillsDir = join(agyConfigDir, 'skills');
  const agentsSkillsDir = join(homeDir, '.agents', 'skills');

  const [configState, pluginsState, sidecarsState, dupSkills] = await Promise.all([
    inspectDir(agyConfigDir),
    inspectDir(pluginsDir),
    inspectDir(sidecarsDir),
    detectDuplicateSkills(configSkillsDir, agentsSkillsDir),
  ]);

  const checks = [
    {
      id: 'runtime.node',
      dimension: FIVE_DIMENSIONS[0],
      ok: nodeOk,
      detail: `${process.version}（要求 ≥ 20）`,
    },
    {
      id: 'runtime.git',
      dimension: FIVE_DIMENSIONS[0],
      ok: gitOk,
      detail: gitOk ? 'git PATH 中可用' : '未检测到 git',
    },
    {
      id: 'runtime.gh_auth',
      dimension: FIVE_DIMENSIONS[0],
      ok: ghOk && ghAuthState === 'authed',
      detail: !ghOk
        ? '未安装 gh CLI'
        : ghAuthState === 'authed'
          ? 'gh 已安装且已通过登录校验'
          : ghAuthState === 'unauthenticated'
            ? 'gh 已安装但尚未登录（运行 gh auth login）'
            : 'gh 登录态校验超时或命令执行异常（请手动运行 gh auth status 复核）',
    },
    {
      id: 'agents.fleet',
      dimension: FIVE_DIMENSIONS[1],
      ok: availableAgents.length >= 1,
      detail: availableAgents.length
        ? `可用 ${availableAgents.length}/${AGENT_CLIS.length}：${availableAgents.join(', ')}`
        : 'PATH 中未检测到主流 Agent CLI',
    },
    {
      id: 'agents.cross_review',
      dimension: FIVE_DIMENSIONS[2],
      ok: crossReviewReady,
      detail: crossReviewReady
        ? `已具备产研 + 独立互审双引擎基础（${availableAgents.length} 个引擎在线）`
        : '不足 2 个可用引擎，无法执行跨模型防自审门禁',
    },
    {
      id: 'local.inference',
      dimension: FIVE_DIMENSIONS[3],
      ok: onlineLocalNodes.length > 0,
      detail: onlineLocalNodes.length
        ? `在线节点：${onlineLocalNodes.map((n) => `${n.name}(:${n.port})`).join(', ')}`
        : '11434/1234/19002 均未监听（按需开启 Ollama/LM Studio/oMLX 可降本）',
    },
    {
      id: 'agy.config',
      dimension: FIVE_DIMENSIONS[4],
      ok: configState.readable,
      detail: `${redactHome(agyConfigDir, homeDir)} · ${
        configState.readable
          ? `可读（插件 ${pluginsState.subdirs.length} ｜ 自动化 ${sidecarsState.subdirs.length}）`
          : '目录缺失或不可访问'
      }`,
    },
    {
      id: 'agy.skill_conflicts',
      dimension: FIVE_DIMENSIONS[4],
      ok: dupSkills.duplicates.length === 0,
      detail:
        dupSkills.duplicates.length === 0
          ? `无同名重复 Skill 冲突（config:${dupSkills.countA} / agents:${dupSkills.countB}）`
          : `发现 ${dupSkills.duplicates.length} 个同名重复 Skill：${dupSkills.duplicates.slice(0, 5).join(', ')}`,
    },
  ];

  const score = calculateScore(checks);
  const suggestions = [];
  if (!nodeOk) suggestions.push('升级 Node.js 至 20+（推荐 22 LTS 或更高）。');
  if (!ghOk || ghAuthState === 'unauthenticated') {
    suggestions.push('安装并登录 GitHub CLI（`gh auth login`），用于自动化建仓与发版。');
  } else if (ghAuthState === 'error') {
    suggestions.push('gh 登录态检测超时或执行异常，请终端核实 `gh auth status`。');
  }
  if (!crossReviewReady) {
    suggestions.push('至少配置 2 个不同厂商 Agent CLI（如 codex + copilot/claude），开启跨模型防自审。');
  }
  if (onlineLocalNodes.length === 0) {
    suggestions.push('可选开启本地 oMLX/Ollama/LM Studio，分担零边际成本清洗与初稿任务。');
  }
  if (dupSkills.duplicates.length > 0) {
    suggestions.push(
      `清理 ~/.gemini/config/skills 与 ~/.agents/skills 下的 ${dupSkills.duplicates.length} 个同名重复 Skill，避免上下文膨胀。`
    );
  }
  if (suggestions.length === 0) {
    suggestions.push('环境 5 维全部健康！建议结合 agy-fast 降低 MCP 交互轮次，并保存 JSON 作为基线。');
  }

  return {
    version: '1.0.0',
    score,
    grade: score >= 90 ? 'A · 实战就绪' : score >= 70 ? 'B · 基本可用' : 'C · 需补齐配置',
    dimensions: 5,
    checks,
    summary: {
      availableAgents,
      onlineLocalNodes: onlineLocalNodes.map((n) => ({ name: n.name, port: n.port })),
      pluginsCount: pluginsState.subdirs.length,
      automationsCount: sidecarsState.subdirs.length,
      duplicateSkillsCount: dupSkills.duplicates.length,
    },
    suggestions,
    credits: UPSTREAM_PROJECTS.map((project) => ({
      project,
      url: `https://github.com/${project}`,
    })),
  };
}

/**
 * 格式化中文终端体检报告
 * @param {object} report
 * @returns {string}
 */
export function formatReport(report) {
  return [
    `Antigravity 五维本地 Agent 环境体检 v${report.version || '1.0.0'} · ${report.score}/100（${report.grade}）`,
    ...report.checks.map(
      (c) => `${c.ok ? '[通过]' : '[待改进]'} [${c.dimension}] ${c.id} — ${c.detail}`
    ),
    '',
    '提效建议',
    ...report.suggestions.map((s) => `• ${s}`),
    '',
    '致谢与推荐 · MIT 上游生态',
    ...report.credits.map((c) => `${c.project}  ${c.url}`),
  ].join('\n');
}

/**
 * 生成可直接粘贴到 GitHub Issue 的脱敏 Markdown 体检报告
 * @param {object} report
 * @returns {string}
 */
export function formatMarkdownReport(report) {
  const rows = report.checks.map(
    (c) => `| ${c.ok ? '✅ 通过' : '⚠️ 待改进'} | ${c.dimension} | \`${c.id}\` | ${c.detail} |`
  );
  return [
    `### Antigravity 五维环境体检报告（得分：**${report.score}/100** · ${report.grade}）`,
    '',
    '| 状态 | 维度 | 检查项 | 诊断详情 |',
    '| :--- | :--- | :--- | :--- |',
    ...rows,
    '',
    '**提效建议：**',
    ...report.suggestions.map((s) => `- ${s}`),
    '',
    `> 由 \`npx github:luchun19921229/agy-stack-starter --markdown\` 生成（家目录已自动脱敏为 \`~\`）`,
  ].join('\n');
}
