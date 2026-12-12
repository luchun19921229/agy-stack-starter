#!/usr/bin/env node
import { collectReport, formatReport } from '../src/doctor.mjs';

const args = process.argv.slice(2);
if (args.length > 1 || (args.length && args[0] !== '--json')) {
  console.error('用法：agy-stack-doctor [--json]');
  process.exitCode = 2;
} else {
  try {
    const report = await collectReport();
    console.log(args.length ? JSON.stringify(report, null, 2) : formatReport(report));
  } catch {
    console.error('体检未能完成，请检查本地环境后重试。');
    process.exitCode = 1;
  }
}
