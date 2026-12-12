#!/usr/bin/env node
import {
  collectReport,
  formatMarkdownReport,
  formatReport,
} from '../src/doctor.mjs';

const args = process.argv.slice(2);

function printHelp() {
  console.log(`agy-stack-starter — Antigravity 五维本地多 Agent 环境只读体检 CLI

用法:
  agy-stack-starter                 输出中文终端体检报告
  agy-stack-starter --json          输出结构化 JSON（便于脚本与自动化读取）
  agy-stack-starter --markdown|-m   输出可直接粘贴到 GitHub Issue 的 Markdown 报告
  agy-stack-starter --help|-h       显示帮助信息`);
}

if (args.includes('--help') || args.includes('-h')) {
  printHelp();
} else if (args.length > 1 || (args.length === 1 && !['--json', '--markdown', '-m'].includes(args[0]))) {
  console.error('用法：agy-stack-doctor [--json | --markdown | --help]');
  process.exitCode = 2;
} else {
  try {
    const report = await collectReport();
    if (args[0] === '--json') {
      console.log(JSON.stringify(report, null, 2));
    } else if (args[0] === '--markdown' || args[0] === '-m') {
      console.log(formatMarkdownReport(report));
    } else {
      console.log(formatReport(report));
    }
  } catch {
    console.error('体检未能完成，请检查本地环境后重试。');
    process.exitCode = 1;
  }
}
