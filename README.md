# agy-stack-starter (v1.0.0)

> **Antigravity 一人公司 · 五维本地多 Agent 开发环境只读体检 CLI 与提效启动包**

在线交互式落地页（含省时 ROI 计算器与就绪度自检表）：**[https://luchun19921229.github.io/agy-stack-starter/](https://luchun19921229.github.io/agy-stack-starter/)**

原生 Node.js ≥ 20 ESM 构建，**零第三方依赖**，纯只读检测，不修改任何项目代码或全局配置，所有本机家目录路径自动脱敏为 `~`。

---

## 一行命令零安装体检

无需克隆仓库，直接通过 `npx` 运行：

```sh
# 1. 输出中文终端五维体检报告
npx github:luchun19921229/agy-stack-starter

# 2. 生成可直接粘贴到 GitHub Issue 的脱敏 Markdown 诊断卡
npx github:luchun19921229/agy-stack-starter --markdown

# 3. 输出结构化 JSON（供自动化巡检脚本调用）
npx github:luchun19921229/agy-stack-starter --json
```

若已克隆本仓库到本地：

```sh
npm run doctor
npm run doctor:md
npm run doctor:json
npm test
```

---

## 五维深度检查矩阵

1. **基础运行时与 GitHub 鉴权**：检查 Node.js ≥ 20、`git`、`gh` 可执行文件及 `gh auth status` 登录就绪态（仅核验退出码，绝不读取或回显任何 Token）。
2. **多 Agent CLI 舰队覆盖**：扫描 PATH 中的 `codex`、`copilot`、`claude`、`gemini`、`hermes`、`opencode`、`aider`。
3. **跨模型防自审就绪度**：检验本机是否至少拥有 `>= 2` 个独立模型引擎，避免“写代码的模型自己审自己”。
4. **本地零成本推理端口探测**：350ms 极速 TCP 只读探测 `127.0.0.1:11434`（Ollama）、`127.0.0.1:1234`（LM Studio）、`127.0.0.1:19002`（oMLX）。
5. **Antigravity 中枢与重复 Skill 冲突审计**：统计 `~/.gemini/config` 下的插件与自动化（sidecars）数量，并交叉比对 `~/.gemini/config/skills` 与 `~/.agents/skills` 是否存在**同名重复 Skill 冲突**（防止上下文膨胀与规则打架）。

---

## 致谢与推荐 · Antigravity 热门 MIT 开源生态

本项目特此致谢并推荐以下两个优秀的 MIT 协议上游开源项目（均由原作者独立维护）：

- **[INK-Q/agy-fast](https://github.com/INK-Q/agy-fast)**（MIT）：面向 Google Antigravity（CLI / Desktop / IDE）的非侵入式 MCP 加速插件，显著降低交互轮次与 Token 消耗。
- **[WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools)**（MIT）：Antigravity 2.0 原生界面增强插件，提供界面汉化、类 Codex 紧凑排版、上下文监控与本地用量面板。

---

## AI 一人公司 / 本地多 Agent 中枢部署服务

| 服务层级 | 定价 | 交付内容 | 售后边界与入口 |
| :--- | :---: | :--- | :--- |
| **开源五维体检版** | **¥0** | MIT 开源 CLI、零安装 `npx` 体检、`--markdown` / `--json` 导出 | 社区开源共享 |
| **纯自助一键安装包** | **¥199** | 多 Agent 角色路由中枢（CEO/CTO/Reviewer/Copywriter 自动降级链）、跨模型防自审门禁、一键安装与自检脚本 | **纯自助交付，零 1v1 售后负担** → [提交体检卡获取](https://github.com/luchun19921229/agy-stack-starter/issues/new?template=purchase-self-serve.yml) |
| **1v1 远程定制搭建** | **¥699+** | 按本机环境 1v1 远程调通多 Agent 协同、Notion 记忆中枢、定时自动化与手机通知控台 | 按定制范围报价 → [预约定制评估](https://github.com/luchun19921229/agy-stack-starter/issues/new?template=custom-setup.yml) |

---

## 开源许可

Copyright © 2026 luchun19921229。本项目采用 [MIT License](LICENSE) 开源发布。

<!-- AUTO-GUIDES-START -->
## 开源避坑与选型专栏（自动持续更新）

> 完整检索目录：[开源避坑专栏](https://luchun19921229.github.io/agy-stack-starter/guides/) ｜ [三大赛道专题对比矩阵](https://luchun19921229.github.io/agy-stack-starter/guides/topics.html) ｜ [RSS 订阅](https://luchun19921229.github.io/agy-stack-starter/feed.xml)

- [erkamyaman/rust-anything · 免费中文排查与选型清单](https://luchun19921229.github.io/agy-stack-starter/guides/erkamyaman-rust-anything.html)（MIT · 16465★）
- [wasp-lang/open-saas · 免费中文排查与选型清单](https://luchun19921229.github.io/agy-stack-starter/guides/wasp-lang-open-saas.html)（MIT · 16583★）
<!-- AUTO-GUIDES-END -->
