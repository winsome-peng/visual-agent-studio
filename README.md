# Visual Agent Studio

可视化编程 Agent：左侧对话、中间实时预览、右侧源码。目标是让用户直接点选预览元素，定位对应源码，再让模型进行可控的局部修改。

当前仓库正在从 Vue 原型迁移到 **React + TypeScript**。原完整交互原型保留在 `prototype-vue` 分支。

## 当前进度：阶段一

已完成：

- Vite + React + TypeScript 工程
- Monaco Editor、Zustand 依赖
- `vite-plugin-monaco-editor` 配置与 Node 新版本兼容补丁
- 左侧聊天区 / 中间预览区 / 右侧代码区的三栏 Flex 布局
- iframe 通过 `srcDoc` 渲染静态用户卡片
- Monaco 显示同一份 HTML 源码

尚未接入：代码编辑同步、JSX 浏览器编译、DOM 点选映射、LLM、版本回滚。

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
├── constants/preview.ts    # 阶段一共用的静态 HTML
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
