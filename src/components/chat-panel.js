/**
 * chat-panel.js —— 左栏：对话 + 选中上下文 + 历史回滚
 */
const ChatPanel = (function () {
  return {
    name: 'ChatPanel',
    props: {
      messages: { type: Array, default: () => [] },
      selected: { type: Object, default: null },
      busy: { type: Boolean, default: false },
      version: { type: Number, default: 0 },
      totalVersions: { type: Number, default: 0 }
    },
    emits: ['send', 'clear-selection', 'rollback'],
    data() {
      return { draft: '' };
    },
    computed: {
      suggestions() {
        if (this.selected) {
          return ['改大一点', '改成蓝色', '小一点，灰色', '圆角大一点'];
        }
        return ['做一个用户卡片，有头像、名字、关注按钮'];
      },
      selectedLabel() {
        if (!this.selected) return '';
        const s = this.selected;
        return s.tag + (s.cls || '');
      },
      selectedLines() {
        const s = this.selected;
        if (!s || !s.lines) return '';
        return 'L' + s.lines.startLine + '–L' + s.lines.endLine;
      },
      canRollback() {
        return this.totalVersions > 1 && !this.busy;
      },
      hasStreaming() {
        return this.messages.some((m) => m.streaming);
      }
    },
    watch: {
      messages: {
        deep: true,
        handler() { this.scrollToEnd(); }
      },
      busy() { this.scrollToEnd(); }
    },
    mounted() {
      this.scrollToEnd();
    },
    methods: {
      scrollToEnd() {
        this.$nextTick(() => {
          const el = this.$refs.body;
          if (el) el.scrollTop = el.scrollHeight;
        });
      },
      submit() {
        const text = this.draft.trim();
        if (!text || this.busy) return;
        this.draft = '';
        this.$emit('send', text);
        this.$nextTick(() => this.autoGrow());
      },
      useSuggestion(text) {
        if (this.busy) return;
        this.draft = text;
        this.$nextTick(() => {
          const ta = this.$refs.input;
          if (ta) ta.focus();
        });
      },
      onKeydown(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.submit();
        }
      },
      autoGrow() {
        const ta = this.$refs.input;
        if (!ta) return;
        ta.style.height = 'auto';
        ta.style.height = Math.min(ta.scrollHeight, 108) + 'px';
      }
    },
    template: `
      <section class="panel chat">
        <header class="panel-head">
          <span class="panel-title">对话</span>
          <span class="tag" v-if="totalVersions">v{{ totalVersions }}</span>
          <span class="spacer"></span>
          <button class="btn" :disabled="!canRollback" title="回到上一个版本" @click="$emit('rollback')">
            ↺ 回滚
          </button>
        </header>

        <div class="chat-body" ref="body">
          <div v-for="m in messages" :key="m.id" class="msg" :class="m.role">
            <div class="msg-role">
              {{ m.role === 'user' ? '你' : (m.role === 'system' ? '系统' : 'Agent') }}
            </div>
            <div class="bubble" :class="{ streaming: m.streaming }">
              <template v-if="m.text">{{ m.text }}</template>
              <span v-else class="typing"><i></i><i></i><i></i></span>
            </div>
            <div class="diff-card" v-if="m.meta && m.meta.changedIds && m.meta.changedIds.length">
              <span class="k">改动</span>
              {{ m.meta.changedIds.join(', ') }} ·
              第 {{ m.meta.startLine }}–{{ m.meta.endLine }} 行
            </div>
          </div>

          <div class="msg agent" v-if="busy && !hasStreaming">
            <div class="msg-role">Agent</div>
            <div class="bubble typing"><i></i><i></i><i></i></div>
          </div>
        </div>

        <div class="context-chip" v-if="selected">
          <span class="ctx-label">已选中</span>
          <code>{{ selectedLabel }}</code>
          <span class="ctx-label">{{ selectedLines }}</span>
          <button class="x" title="取消选中" @click="$emit('clear-selection')">✕</button>
        </div>

        <div class="suggest-row">
          <button class="suggest" v-for="s in suggestions" :key="s" :disabled="busy" @click="useSuggestion(s)">
            {{ s }}
          </button>
        </div>

        <div class="composer">
          <div class="composer-box">
            <textarea
              ref="input"
              v-model="draft"
              rows="1"
              :placeholder="selected ? '描述要怎么改这个元素…' : '描述你想做的界面…'"
              @input="autoGrow"
              @keydown="onKeydown"
            ></textarea>
            <button class="send" :disabled="busy || !draft.trim()" @click="submit">发送</button>
          </div>
          <div class="hint">Enter 发送 · Shift + Enter 换行 · 点预览区元素可精确指定改动范围</div>
        </div>
      </section>
    `
  };
})();

export default ChatPanel;
