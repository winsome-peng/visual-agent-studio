import { useEffect, useRef, useState } from 'react';
import { useStudioStore } from '../store/studio';
import { requestCompletion } from '../agent/client';
import {
  buildEditMessages,
  buildRetryMessages,
  buildRewriteMessages,
  extractCodeBlock
} from '../agent/prompts';
import { applyPatch, parsePatch, type EditPatch } from '../agent/patch';
import {
  isCustomProvider,
  isReady,
  loadConfig,
  providerLabel,
  resolveSettings,
  saveConfig,
  type ModelConfig
} from '../agent/providers';
import type { ChatMessage, ChatRole } from '../agent/types';
import ModelPicker from './ModelPicker';
import ProviderDialog from './ProviderDialog';

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome',
    role: 'agent',
    text: '你好，我是这个工作区的 Agent。先在下方选择模型并填入你的 Key，然后在预览里选中元素提出修改要求。',
    createdAt: Date.now()
  }
];

let messageSeed = 0;
function createMessage(role: ChatRole, text: string, tone: ChatMessage['tone'] = 'normal'): ChatMessage {
  messageSeed += 1;
  return { id: `${Date.now()}-${messageSeed}`, role, text, tone, createdAt: Date.now() };
}

const ROLE_LABEL: Record<ChatRole, string> = { user: '你', agent: 'Agent', system: '提示' };

export default function ChatPanel() {
  const [config, setConfig] = useState<ModelConfig>(loadConfig);
  const [dialogProviderId, setDialogProviderId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [instruction, setInstruction] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const selection = useStudioStore((state) => state.selection);
  const setSelection = useStudioStore((state) => state.setSelection);
  const settings = resolveSettings(config);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, sending]);

  function updateConfig(next: ModelConfig) {
    setConfig(next);
    saveConfig(next);
  }

  function commitPatch(patch: EditPatch) {
    const result = applyPatch(useStudioStore.getState().code, patch);
    if ('error' in result) {
      setMessages((prev) => [...prev, createMessage('system', `修改未应用：${result.error}`, 'error')]);
      return;
    }
    if (!result.changed) {
      setMessages((prev) => [...prev, createMessage('agent', patch.message || result.detail)]);
      return;
    }

    const store = useStudioStore.getState();
    // 先存快照，保证这次 AI 修改之后可以回滚。
    store.saveVersion('AI 修改前');
    store.setCode(result.code);
    // 行数可能变化，清除选中避免指向错误的行。
    store.setSelection(null);
    setMessages((prev) => [
      ...prev,
      createMessage('agent', `${patch.message || '已完成修改'}（${result.detail}）`, 'success')
    ]);
  }

  async function handleSend() {
    const text = instruction.trim();
    if (!text || sending) return;

    if (!isReady(config)) {
      setMessages((prev) => [
        ...prev,
        createMessage('system', `当前模型（${providerLabel(config)}）还没有填写 API Key。`, 'error')
      ]);
      setDialogProviderId(config.providerId);
      return;
    }

    const { code, selection: currentSelection } = useStudioStore.getState();
    setInstruction('');
    setMessages((prev) => [...prev, createMessage('user', text)]);
    setSending(true);

    try {
      // 没有选中元素时按整体需求重写文件。
      if (!currentSelection) {
        const raw = await requestCompletion(settings, buildRewriteMessages({ code, instruction: text }));
        commitPatch({ action: 'replace-file', newCode: extractCodeBlock(raw), message: '已按整体要求重写文件' });
        return;
      }

      const turns = buildEditMessages({ code, selection: currentSelection, instruction: text });
      let raw = await requestCompletion(settings, turns);
      let parsed = parsePatch(raw);

      if ('error' in parsed) {
        raw = await requestCompletion(settings, buildRetryMessages(turns, raw, parsed.error));
        parsed = parsePatch(raw);
      }

      if ('error' in parsed) {
        // 两次都拿不到合法结构，降级为整文件重写。
        const fallback = await requestCompletion(
          settings,
          buildRewriteMessages({ code, instruction: text, selection: currentSelection })
        );
        commitPatch({
          action: 'replace-file',
          newCode: extractCodeBlock(fallback),
          message: '结构化输出失败，已改为整文件重写'
        });
        return;
      }

      commitPatch(parsed.patch);
    } catch (error) {
      setMessages((prev) => [...prev, createMessage('system', (error as Error).message, 'error')]);
    } finally {
      setSending(false);
    }
  }

  const modelText = isCustomProvider(config)
    ? config.customModel || '未填写模型'
    : config.model || '未选择模型';

  return (
    <section className="panel chat-panel" aria-label="聊天区">
      <header className="panel-header">
        <div>
          <span className="panel-kicker">CHAT</span>
          <h2>对话</h2>
        </div>
        <span className={isReady(config) ? 'panel-tag' : 'panel-tag needs-key'}>
          {isReady(config) ? `${providerLabel(config)} · ${modelText}` : '未配置 Key'}
        </span>
      </header>

      <div className="message-list" ref={listRef}>
        {messages.map((message) => (
          <article
            key={message.id}
            className={[
              'message',
              message.role === 'user' ? 'user-message' : message.role === 'agent' ? 'agent-message' : 'system-message',
              message.tone === 'error' ? 'is-error' : '',
              message.tone === 'success' ? 'is-success' : ''
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span className="message-role">{ROLE_LABEL[message.role]}</span>
            <p>{message.text}</p>
          </article>
        ))}
        {sending && (
          <article className="message agent-message is-pending">
            <span className="message-role">Agent</span>
            <p>正在请求模型…</p>
          </article>
        )}
      </div>

      <div className="composer">
        {selection && (
          <div className="selection-chip">
            <span>
              已选中 <code>{selection.tag || '元素'}</code> · L{selection.startLine}–L{selection.endLine}
            </span>
            <button type="button" aria-label="取消选中" onClick={() => setSelection(null)}>
              ×
            </button>
          </div>
        )}

        <textarea
          id="prompt"
          rows={3}
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void handleSend();
            }
          }}
          placeholder={
            selection ? '例如：改成大一点、蓝色' : '例如：做一个用户卡片，有头像、名字和关注按钮'
          }
          disabled={sending}
        />

        <div className="composer-footer">
          <ModelPicker config={config} onChange={updateConfig} onNeedKey={setDialogProviderId} />
          <button
            type="button"
            className="send-button"
            onClick={() => void handleSend()}
            disabled={sending || !instruction.trim()}
            aria-label="发送"
          >
            {sending ? '…' : '发送'}
          </button>
        </div>
      </div>

      <ProviderDialog
        providerId={dialogProviderId}
        config={config}
        onClose={() => setDialogProviderId(null)}
        onSave={updateConfig}
      />
    </section>
  );
}
