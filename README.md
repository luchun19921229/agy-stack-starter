# agy-stack-starter

为本地多 Agent 工作台提供中文环境体检。需要 Node.js 20 或更高版本，使用原生 ESM，零第三方依赖。体检离线运行，只查询文件元数据与访问权限，配置目录统一显示为 `~/.gemini/config`。

## 快速开始

在项目根目录运行，无需安装依赖。

```sh
npm run doctor
npm test
```

包提供 `agy-stack-doctor` 命令。在仓库内可通过以下命令调用本地入口：

```sh
npm exec --offline -- agy-stack-doctor
```

## JSON 输出

```sh
node bin/agy-stack-doctor.mjs --json
# 通过 npm 获取纯 JSON
npm run --silent doctor -- --json
```

例如，读取分数与配置目录状态：

```sh
node bin/agy-stack-doctor.mjs --json | node --input-type=module -e 'import { text } from "node:stream/consumers"; const r = JSON.parse(await text(process.stdin)); console.log(JSON.stringify({score:r.score, config:r.checks.at(-1)}, null, 2))'
```

示例结果：

```json
{
  "score": 67,
  "config": { "id": "config", "ok": true, "detail": "~/.gemini/config · 目录可访问" }
}
```

完整报告含 `score`、`checks`、`suggestions` 和 `credits`。九项检查等权计分，通过项数除以九、乘以 100 后四舍五入。Node.js 检查主版本，Git、gh、codex、copilot、claude、gemini 和 ollama 检查 PATH 中的可执行文件，最后检查 Gemini 配置目录。分数表示工具覆盖率，按需选装 Agent 即可。工具的登录状态和模型服务连通性不在评分范围内。体检完成返回 0，运行错误返回 1，参数错误返回 2。

## Antigravity 开源生态致谢

- 感谢 INK-Q 提供 MCP 加速插件，面向 Antigravity 的 CLI、桌面与 IDE 工作流。[INK-Q/agy-fast](https://github.com/INK-Q/agy-fast)
- 感谢 WhiteBr1ck 提供原生界面增强、上下文监控与本地用量面板。[WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools)

两个项目均采用 MIT 协议，由原作者独立维护。

## AI 一人公司 / 本地多 Agent 中枢部署服务

| 方案 | 价格 | 内容 |
| --- | --- | --- |
| 开源体检版 | ¥0 | 自行运行 CLI，获取环境报告与提效建议 |
| 纯自助一键安装包 | ¥199 | 获取安装包，按说明自助部署 |
| 1v1 远程定制搭建 | ¥699+ | 按本机环境和工作流约定搭建范围与报价 |

安装包及远程搭建通过项目 Issue 咨询，公开仓库提供免费体检工具。[咨询部署服务](https://github.com/luchun19921229/agy-stack-starter/issues/new)

## 静态页面与协议

直接打开 `docs/index.html` 即可预览。在 GitHub Pages 设置中选择从分支的 `/docs` 目录发布即可上线。

Copyright © 2026 luchun19921229。本项目使用 [MIT License](LICENSE)。
