# Visual Agent Studio

一个「可视化编程 Agent」的最小可用框架：左边对话，中间实时预览，右边源码。
核心不是生成代码，而是**把预览里的元素和源码里的行对应起来**，让 AI 的修改范围可控、可回滚。

> 用 Vue 3 + Vite 实现，无后端依赖，内置 Mock Agent 开箱即可跑通完整链路。

## 它能做什么

| 步骤 | 操作 | 系统行为 |
| --- | --- | --- |
| 1 | 在左侧输入「做一个用户卡片，有头像、名字、关注按钮」 | Agent 生成完整 HTML，中间即时渲染 |
| 2 | 直接用鼠标点预览里的「关注」按钮 | 右侧代码自动滚动并高亮该按钮对应的行；左侧出现「已选中 `button.follow-btn` L53」上下文 |
| 3 | 再输入「改成大一点、蓝色」 | Agent 只重写被选中节点的那几行，其余代码不动；改动行短暂闪烁 |
| 4 | 觉得改坏了，点「↺ 回滚」 | 退回上一个版本，对话里留下回滚记录 |

## 快速开始

```bash
npm install

# 终端 1：本地模型代理（读 .env 里的 key，并把 /api 转发给模型服务）
cp .env.example .env    # Windows: copy .env.example .env
# 编辑 .env，填入 OPENAI_API_KEY
npm run server

# 终端 2：前端开发服务（/api 已代理到 8787）
npm run dev             # http://localhost:5173
```

只跑 `npm run dev` 也能打开页面，但会用内置的 MockAgent（详见下一节）。

生产模式：

```bash
npm run build   # 产物在 dist/
npm start       # 同一个进程既托管 dist/ 又提供 /api，访问 http://localhost:8787
```

需要 Node 18+（`fetch`、`ReadableStream`）。

## 接入真实模型

前端启动时会 `GET /api/health` 探测本地代理：

- 代理在跑且配置了 API Key → 使用真实模型，边生成边流式显示
- 否则 → 自动回退内置 `MockAgent`，右上角状态胶囊会写明原因（`未启动模型服务` / `未配置 API Key`）

配置写在 `.env`（已加入 `.gitignore`，不会进仓库）：

```ini
OPENAI_BASE_URL=https://api.deepseek.com/v1
OPENAI_API_KEY=sk-xxxx
OPENAI_MODEL=deepseek-chat
TEMPERATURE=0.4
```

只要兼容 OpenAI 的 `/chat/completions` 协议就能用：

| 服务 | OPENAI_BASE_URL | OPENAI_MODEL 示例 |
| --- | --- | --- |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| 硅基流动 | `https://api.siliconflow.cn/v1` | `Qwen/Qwen2.5-72B-Instruct` |
| Ollama（本地） | `http://localhost:11434/v1` | `qwen2.5-coder:14b` |

提示词在 [server/prompts.js](server/prompts.js)，两个关键约束：

- 生成时强制每个可点元素带 `data-agent`，否则「点预览定位源码」会失效
- 修改时把选中节点的行区间 + 完整源码一起给模型，要求只改该节点相关行

> 内置 `MockAgent` 只认「大一点 / 小一点 / 颜色 / 圆角 / 改文案」这类指令，用于没有 key 时也能体验完整交互链路。

## 工作原理

### 1. 元素 ↔ 代码的映射约定

Agent 产出的 HTML 中，**每一个可被点选的元素都带 `data-agent="唯一 id"`**：

```html
<button class="follow-btn" data-agent="follow-btn" style="padding: 6px 16px;">关注</button>
```

`src/lib/code-map.js` 负责把 `data-agent` 解析成源码行区间：

- 从 `data-agent="id"` 反向找到所在的开标签
- 按同名标签做嵌套配平，定位到配对的结束标签（支持自闭合标签、void 标签）
- 换算成 `{ startLine, endLine }`
- 也支持用注释区块精确框定范围：`<!-- vpa:start:follow-btn --> … <!-- vpa:end:follow-btn -->`

### 2. 预览与父页面的通信

`src/lib/preview-bridge.js` 把 HTML 写入 iframe 的 `srcdoc`，并注入一段桥接脚本：

- 悬停：给 `[data-agent]` 元素描边
- 点击：`preventDefault` + `postMessage({ type: 'select', agentId, tag, cls, text })` 回父页
- 父页 → 子页：`postMessage({ type: 'highlight', agentId })` 给选中元素加描边

iframe 使用 `sandbox="allow-scripts"`（不给 `allow-same-origin`），生成代码无法反向操作编辑器页面。

### 3. 版本与回滚

`src/components/app.js` 维护一个版本栈：每次代码发生变化就入栈一版，回滚即出栈并恢复上一版源码，同时重新计算选中节点的行区间。

## 接入你自己的 Agent

编辑器只依赖两个方法，替换 `src/main.js` 里的注册即可（`onProgress` 可选，用于流式显示）：

```js
import agentApi from './agent/agent.js';

agentApi.setAgent({
  name: 'MyAgent',

  async generate({ prompt, history, onProgress }) {
    return { code: '<!DOCTYPE html>…', message: '已生成…' };
  },

  async edit({ prompt, code, selection, history, onProgress }) {
    // selection = { agentId, tag, cls, text, lines: { startLine, endLine } }
    return {
      code,                                 // 修改后的完整源码（必填）
      message: '已把按钮改大…',               // 展示在对话里
      changedAgentIds: [selection.agentId]  // 用于右侧高亮改动的行
    };
  }
});
```

自带的 HTTP 实现在 [src/agent/http-agent.js](src/agent/http-agent.js)：POST `/api/generate`、`/api/edit`，响应是 SSE 流：

```text
data: {"type":"delta","text":"<!DOCTYPE html>…"}
data: {"type":"done","code":"完整 HTML"}
data: {"type":"error","message":"说明"}
```

`server/index.js` 已经实现了这套接口，所以换模型只需要改 `.env`，前端一行都不用动。

## 目录结构

```
.
├── index.html                  # 唯一入口，只加载 /src/main.js
├── vite.config.js              # base: './'、/api 代理、vue 指向带编译器的构建
├── .env.example                # 模型服务配置模板（复制为 .env）
├── server
│   ├── index.js                # 本地代理：鉴权、SSE 转发、托管 dist/
│   └── prompts.js              # 生成/局部修改的系统提示词
├── src
│   ├── main.js                 # 启动探测 + 挂载
│   ├── styles.css              # 莫兰迪配色与三栏布局
│   ├── agent
│   │   ├── agent.js            # Agent 契约、MockAgent、注册表
│   │   └── http-agent.js       # 调本地代理，解析 SSE
│   ├── lib
│   │   ├── code-map.js         # data-agent ↔ 源码行区间（核心）
│   │   └── preview-bridge.js   # iframe srcdoc + 点选/高亮通信
│   └── components
│       ├── app.js              # 状态机：生成 / 点选 / 修改 / 回滚 / 流式
│       ├── chat-panel.js       # 左：对话、选中上下文、回滚
│       ├── preview-panel.js    # 中：实时预览、元素点选
│       └── code-panel.js       # 右：源码、行高亮、改动闪烁
├── .github/workflows/deploy.yml # 推 main 自动发 GitHub Pages
└── legacy/                     # 零构建版本（双击 index.html 即可运行，仅留档）
```

## 部署到 GitHub Pages

仓库已带 `/.github/workflows/deploy.yml`：推到 `main` 分支后自动构建并发布。
首次使用需在仓库 **Settings → Pages → Build and deployment** 里把 Source 选为 **GitHub Actions**。

因为 `vite.config.js` 中设置了 `base: './'`，项目放在 `https://<user>.github.io/<repo>/` 这类子路径下也能正常加载资源。

> Pages 是纯静态托管，没有 `server/` 代理，线上会自动回退到 MockAgent。
> 想让线上也用真实模型，把 `/api` 反代到你自己的后端即可（或填一个远端 Agent 地址）。

## 已知边界

- 当前是单文件 HTML 视图；多文件 / 组件级映射需要给 `code-map` 增加文件维度
- 回滚只能回上一版，没有版本列表与分支历史
- 元素映射依赖 Agent 输出 `data-agent`，未标注的元素点不到源码行
- 每次修改都是整页重发（模型返回完整 HTML），大页面会费 token；后续可改成只返回片段
- `legacy/` 是早期零构建版本，不参与构建，后续可以删除
