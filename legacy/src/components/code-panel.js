/**
 * code-panel.js —— 右栏：源码视图 + 选中元素行高亮 + 改动闪烁
 */
(function (global) {
  const VPA = (global.VPA = global.VPA || {});

  VPA.CodePanel = {
    name: 'CodePanel',
    props: {
      code: { type: String, default: '' },
      selectionLines: { type: Object, default: null },
      flash: { type: Object, default: null } // { startLine, endLine, token }
    },
    data() {
      return { activeFlash: null };
    },
    computed: {
      lines() {
        return this.code ? this.code.split('\n') : [];
      },
      hasCode() {
        return this.lines.length > 0;
      }
    },
    watch: {
      selectionLines: {
        deep: true,
        handler() {
          this.$nextTick(() => this.scrollToSelection());
        }
      },
      flash: {
        deep: true,
        handler(val) {
          if (!val || !val.token) return;
          this.activeFlash = { startLine: val.startLine, endLine: val.endLine };
          clearTimeout(this._flashTimer);
          this._flashTimer = setTimeout(() => {
            this.activeFlash = null;
          }, 1700);
          this.$nextTick(() => this.scrollToRange(val));
        }
      }
    },
    mounted() {
      this.scrollToSelection();
    },
    beforeUnmount() {
      clearTimeout(this._flashTimer);
    },
    methods: {
      isSelected(i) {
        const s = this.selectionLines;
        return !!s && i >= s.startLine && i <= s.endLine;
      },
      isFlashing(i) {
        const f = this.activeFlash;
        return !!f && i >= f.startLine && i <= f.endLine;
      },
      scrollToSelection() {
        if (this.selectionLines) this.scrollToRange(this.selectionLines);
      },
      scrollToRange(range) {
        const box = this.$refs.body;
        if (!box || !range) return;
        const row = box.querySelector('[data-line="' + range.startLine + '"]');
        if (!row) return;
        const top = row.offsetTop - box.clientHeight / 2 + row.clientHeight * 2;
        box.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    },
    template: `
      <section class="panel code">
        <header class="panel-head">
          <span class="panel-title">代码</span>
          <span class="tag">index.html</span>
          <span class="spacer"></span>
          <span class="tag accent" v-if="selectionLines">
            已定位 L{{ selectionLines.startLine }}–L{{ selectionLines.endLine }}
          </span>
          <span class="tag" v-else-if="hasCode">{{ lines.length }} 行</span>
        </header>

        <div class="code-body" ref="body">
          <div class="code-empty" v-if="!hasCode">还没有代码</div>
          <div
            v-for="(line, idx) in lines"
            :key="idx"
            class="code-line"
            :class="{ sel: isSelected(idx + 1), flash: isFlashing(idx + 1) }"
            :data-line="idx + 1"
          >
            <span class="ln">{{ idx + 1 }}</span>
            <span class="src">{{ line }}</span>
          </div>
        </div>
      </section>
    `
  };
})(window);
