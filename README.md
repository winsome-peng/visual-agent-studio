# Visual Agent Studio

可视化编程 Agent：左侧对话、中间实时预览、右侧源码。目标是让用户直接点选预览元素，定位对应源码，再让模型进行可控的局部修改。

当前仓库正在从 Vue 原型迁移到 **React + TypeScript**。原完整交互原型保留在 `prototype-vue` 分支。

## 当前进度：阶段四

已完成：

- Vite + React + TypeScript 工程与三栏 Flex 布局
- Monaco 与 Zustand 双向绑定，保存当前代码与历史版本栈
- Babel AST 插件为原生 JSX 注入 `data-source`，点选预览元素即定位源码范围
- `esbuild-wasm` 编译 TSX，iframe 使用本地 React 运行时实时渲染
- 输入框下方模型选择器：国内 / 国外 / 更多（自定义接口），每家 Key 独立保存
- 选中元素后提示词携带完整文件 + 选中区间原文，要求模型返回 `{action, target, newCode}` 结构
- patch 校验失败自动重试一次，仍失败降级为整文件重写
- 应用前按区间校验 `oldCode`，不一致时退回全文唯一匹配，对不上则拒绝修改
- 每次 AI 修改前保存版本快照，为回滚做准备

尚未接入：回滚界面与 diff 展示、流式输出、编译防抖、多文件支持。

## 模型配置

点聊天输入框下方的模型按钮，按需选择：

- **国内**：DeepSeek、通义千问、智谱 GLM、Kimi，选中后只需填该厂商的 API Key
- **国外**：OpenAI、Claude、Gemini，需要能访问对应服务的网络环境
- **更多 → 自定义接口**：自己填接口地址、模型名称和 Key，适配私有部署或其它 OpenAI 兼容服务

要点：

- 每家厂商的 Key 分开保存，来回切换不会丢失；厂商名旁的圆点绿色表示已配置
- Key 只写入本机浏览器 localStorage，不会上传到除该模型服务之外的地方
- 浏览器直连受跨域策略限制，若被拦截，把接口地址换成自己的转发服务

## 运行

```bash
npm install
npm run dev
```

访问 http://localhost:5173。

```bash
npm run build    # TypeScript 类型检查 + 生产构建
npm run preview  # 预览 dist/
```

## 目录

```text
src/
├── components/
│   ├── ChatPanel.tsx       # 左栏聊天骨架
│   ├── PreviewPanel.tsx    # 中栏 iframe 预览
│   └── CodePanel.tsx       # 右栏 Monaco 编辑器
├── constants/default-component.ts # 默认可编辑 React 卡片
├── preview/                # esbuild-wasm 编译与 iframe 文档
├── store/studio.ts         # Zustand 代码与版本状态
├── App.tsx                 # 三栏布局
├── main.tsx                # React 入口
└── styles.css              # 莫兰迪色系样式
```

## 后续阶段

1. 阶段二：Zustand 管理代码与历史，Monaco 编辑联动 iframe，接入浏览器内 JSX 编译
2. 阶段三：Babel 注入 `data-source`，实现预览 DOM 到 Monaco 源码的双向映射
3. 阶段四：接入 OpenAI 兼容模型，结构化局部 patch、校验和降级
4. 阶段五：版本快照、diff 和回滚
5. 阶段六：流式状态、错误处理、防抖及导出等体验优化
