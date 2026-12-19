/**
 * preview-panel.js —— 中栏：iframe 实时预览 + 元素点选
 */
import previewBridge from '../lib/preview-bridge.js';

const PreviewPanel = (function () {
  return {
    name: 'PreviewPanel',
    props: {
      code: { type: String, default: '' },
      selected: { type: Object, default: null }
    },
    emits: ['select', 'blank'],
    data() {
      return { reloadKey: 0 };
    },
    computed: {
      doc() {
        return previewBridge.buildDoc(this.code);
      },
      hasCode() {
        return !!(this.code && this.code.trim());
      }
    },
    watch: {
      doc() {
        this.$nextTick(() => this.syncHighlight());
      },
      selected() {
        this.syncHighlight();
      }
    },
    mounted() {
      this._onMessage = this.handleMessage.bind(this);
      window.addEventListener('message', this._onMessage);
    },
    beforeUnmount() {
      window.removeEventListener('message', this._onMessage);
    },
    methods: {
      handleMessage(event) {
        const frame = this.$refs.frame;
        if (!frame || event.source !== frame.contentWindow) return;

        const data = previewBridge.parseMessage(event);
        if (!data) return;

        if (data.type === 'select') {
          this.$emit('select', {
            agentId: data.agentId,
            tag: data.tag,
            cls: data.cls,
            text: data.text
          });
        } else if (data.type === 'blank') {
          this.$emit('blank');
        }
      },
      syncHighlight() {
        const frame = this.$refs.frame;
        if (!frame) return;
        previewBridge.highlight(frame, this.selected ? this.selected.agentId : null);
      },
      onLoad() {
        this.syncHighlight();
      },
      reload() {
        this.reloadKey++;
        this.$nextTick(() => this.syncHighlight());
      }
    },
    template: `
      <section class="panel preview">
        <header class="panel-head">
          <span class="panel-title">实时预览</span>
          <span class="tag" v-if="selected">
            {{ selected.tag }}{{ selected.cls || '' }} · {{ selected.agentId }}
          </span>
          <span class="spacer"></span>
          <button class="btn" :disabled="!hasCode" @click="reload">刷新</button>
        </header>

        <div class="preview-body">
          <div class="preview-frame" v-if="hasCode">
            <iframe
              :key="reloadKey"
              ref="frame"
              :srcdoc="doc"
              sandbox="allow-scripts"
              @load="onLoad"
            ></iframe>
            <div class="select-hint">点击任意元素，即可定位它的代码</div>
          </div>

          <div class="preview-empty" v-else>
            <div class="big">◻</div>
            <div><strong>预览区还是空的</strong></div>
            <div>在左侧说出你想做的界面，例如：<br />“做一个用户卡片，有头像、名字、关注按钮”</div>
          </div>
        </div>
      </section>
    `
  };
})();

export default PreviewPanel;
