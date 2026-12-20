# Visual Agent Studio

可视化编程 Agent：左侧对话、中间实时预览、右侧源码。目标是让用户直接点选预览元素，定位对应源码，再让模型进行可控的局部修改。

当前仓库正在从 Vue 原型迁移到 **React + TypeScript**。原完整交互原型保留在 `prototype-vue` 分支。

## 当前进度：阶段三

已完成：

- Vite + React + TypeScript 工程与三栏 Flex 布局
- Monaco 与 Zustand 双向绑定，保存当前代码与历史版本栈
- Babel AST 插件为原生 JSX 注入 `data-source="file:line:column"` 和结束位置
- `esbuild-wasm` 编译 TSX，iframe 使用本地 React 运行时实时渲染
- 预览元素 hover 描边、点击选中与 postMessage 通信
- 无标记子节点通过最近带 `data-source` 的祖先回退定位
- Monaco 按源码范围高亮并自动滚动到选中元素

尚未接入：LLM 局部 patch、版本回滚界面、体验优化。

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
