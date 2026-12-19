/**
 * app.js —— 根组件：串起「对话 → 生成 → 点选 → 局部修改 → 回滚」的状态机
 */
(function (global) {
  const VPA = (global.VPA = global.VPA || {});

  const WELCOME = [
    '这里是一个可视化编程 Agent 的最小框架。',
    '',
    '1. 左侧说需求，例如「做一个用户卡片，有头像、名字、关注按钮」',
    '2. 中间预览出现结果',
    '3. 直接点预览里的元素 —— 右侧代码会自动定位并高亮它的行',
    '4. 再说「改大一点、蓝色」，Agent 只改那几行',
    '5. 不满意就点「回滚」回到上一版'
  ].join('\n');

  VPA.App = {
    name: 'App',
    components: {
      ChatPanel: VPA.ChatPanel,
      PreviewPanel: VPA.PreviewPanel,
      CodePanel: VPA.CodePanel
    },
    data() {
      return {
        code: '',
        busy: false,
        selected: null, // { agentId, tag, cls, text, lines }
        selectionLines: null,
        flash: null, // { startLine, endLine, token }
        msgSeq: 0,
        flashSeq: 0,
        versions: [], // [{ v, code, label }]
        messages: [
          { id: 1, role: 'agent', text: WELCOME }
        ]
      };
    },
    computed: {
      agentName() {
        return VPA.agent.getAgent().name || 'Agent';
      },
      versionLabel() {
        return this.versions.length ? 'v' + this.versions.length : '未生成';
      },
      agentHistory() {
        return this.messages
          .filter((m) => m.role !== 'system')
          .map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }));
      }
    },
    methods: {
      pushMessage(role, text, meta) {
        this.messages.push({ id: ++this.msgSeq + 10, role, text, meta: meta || null });
      },

      /* ---------------- 发送（生成 / 修改） ---------------- */
      async send(text) {
        if (this.busy) return;
        this.pushMessage('user', text);
        this.busy = true;

        const agent = VPA.agent.getAgent();
        const usingSelection = !!this.selected;

        try {
          let result;
          if (usingSelection) {
            result = await agent.edit({
              prompt: text,
              code: this.code,
              selection: {
                agentId: this.selected.agentId,
                tag: this.selected.tag,
                cls: this.selected.cls,
                text: this.selected.text,
                lines: this.selected.lines
              },
              history: this.agentHistory
            });
          } else {
            result = await agent.generate({ prompt: text, history: this.agentHistory });
          }

          const nextCode = result && typeof result.code === 'string' ? result.code : this.code;
          const changedIds = (result && result.changedAgentIds) || [];

          if (nextCode !== this.code) {
            this.code = nextCode;
            this.versions.push({
              v: this.versions.length + 1,
              code: nextCode,
              label: usingSelection ? '修改 ' + this.selected.agentId : '生成'
            });
            this.refreshSelectionLines();
          }

          let lines = null;
          if (changedIds.length) {
            const l = VPA.codeMap.linesOfAgent(this.code, changedIds[0]);
            if (l) {
              lines = l;
              this.flash = { startLine: l.startLine, endLine: l.endLine, token: ++this.flashSeq };
            }
          }

          this.pushMessage(
            'agent',
            (result && result.message) || '已完成。',
            changedIds.length ? { changedIds, startLine: lines ? lines.startLine : 0, endLine: lines ? lines.endLine : 0 } : null
          );
        } catch (err) {
          this.pushMessage('agent', 'Agent 调用失败：' + (err && err.message ? err.message : err));
        } finally {
          this.busy = false;
        }
      },

      /* ---------------- 预览选中 ---------------- */
      onSelect(info) {
        if (!this.code) return;
        const lines = VPA.codeMap.linesOfAgent(this.code, info.agentId);
        this.selected = {
          agentId: info.agentId,
          tag: info.tag,
          cls: info.cls,
          text: info.text,
          lines
        };
        this.selectionLines = lines;
      },

      onBlank() {
        this.clearSelection();
      },

      clearSelection() {
        this.selected = null;
        this.selectionLines = null;
      },

      refreshSelectionLines() {
        if (!this.selected) {
          this.selectionLines = null;
          return;
        }
        const lines = VPA.codeMap.linesOfAgent(this.code, this.selected.agentId);
        if (!lines) {
          // 节点在新版本中已不存在
          this.clearSelection();
          return;
        }
        this.selected.lines = lines;
        this.selectionLines = lines;
      },

      /* ---------------- 回滚 ---------------- */
      rollback() {
        if (this.busy) return;

        if (this.versions.length <= 1) {
          this.pushMessage('system', '已经是第一个版本了，没有可回滚的内容。');
          return;
        }

        const removed = this.versions.pop();
        const prev = this.versions[this.versions.length - 1];
        this.code = prev.code;
        this.flash = null;
        this.refreshSelectionLines();

        this.pushMessage(
          'system',
          '已回滚：撤销了 v' + removed.v + '（' + removed.label + '），当前为 v' + prev.v + '。'
        );
      },

      reset() {
        if (this.busy) return;
        this.code = '';
        this.versions = [];
        this.selected = null;
        this.selectionLines = null;
        this.flash = null;
        this.pushMessage('system', '已清空工作区，可以重新开始。');
      }
    },
    template: `
      <div class="studio">
        <header class="topbar">
          <div class="brand">
            <span class="brand-mark"></span>
            Visual Agent Studio
            <span class="brand-sub">可选元素 · 局部改码 · 版本回滚</span>
          </div>
          <span class="spacer topbar-spacer"></span>
          <span class="pill"><span class="dot"></span>{{ agentName }}</span>
          <span class="pill">{{ versionLabel }}</span>
          <button class="btn" :disabled="!code || busy" @click="reset">清空</button>
        </header>

        <div class="columns">
          <chat-panel
            :messages="messages"
            :selected="selected"
            :busy="busy"
            :version="versions.length"
            :total-versions="versions.length"
            @send="send"
            @clear-selection="clearSelection"
            @rollback="rollback"
          ></chat-panel>

          <preview-panel
            :code="code"
            :selected="selected"
            @select="onSelect"
            @blank="onBlank"
          ></preview-panel>

          <code-panel
            :code="code"
            :selection-lines="selectionLines"
            :flash="flash"
          ></code-panel>
        </div>
      </div>
    `
  };
})(window);
