import { useEffect, useState } from 'react';
import {
  CUSTOM_PROVIDER_ID,
  PROVIDERS,
  isCustomProvider,
  type ModelConfig,
  type ProviderPreset
} from '../agent/providers';

interface ProviderDialogProps {
  /** null 表示关闭；具体 id 表示要填哪家的配置。 */
  providerId: string | null;
  config: ModelConfig;
  onClose: () => void;
  onSave: (next: ModelConfig) => void;
}

export default function ProviderDialog({ providerId, config, onClose, onSave }: ProviderDialogProps) {
  const [key, setKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');

  const isCustom = providerId === CUSTOM_PROVIDER_ID;
  const preset: ProviderPreset | null =
    providerId && !isCustom ? PROVIDERS.find((provider) => provider.id === providerId) ?? null : null;

  useEffect(() => {
    if (!providerId) return;
    setKey(config.keys[providerId] ?? '');
    setBaseUrl(config.customBaseUrl);
    setModel(config.customModel);
  }, [providerId, config]);

  if (!providerId) return null;

  const title = isCustom ? '自定义模型接口' : `配置 ${preset?.label ?? ''}`;

  function handleSave() {
    const nextKeys = { ...config.keys };
    if (key.trim()) nextKeys[providerId as string] = key.trim();
    else delete nextKeys[providerId as string];

    if (isCustom) {
      onSave({
        ...config,
        providerId: CUSTOM_PROVIDER_ID,
        keys: nextKeys,
        customBaseUrl: baseUrl.trim(),
        customModel: model.trim()
      });
    } else {
      onSave({ ...config, keys: nextKeys });
    }
    onClose();
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="provider-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="provider-title">{title}</h3>

        {isCustom ? (
          <>
            <p className="modal-hint">
              填任意 OpenAI 兼容接口。国外服务或私有部署都可以在这里接入，Key 只保存在本机浏览器。
            </p>
            <label htmlFor="custom-base-url">接口地址</label>
            <input
              id="custom-base-url"
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder="https://api.openai.com/v1"
              spellCheck={false}
            />
            <label htmlFor="custom-model">模型名称</label>
            <input
              id="custom-model"
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder="gpt-4o-mini"
              spellCheck={false}
            />
          </>
        ) : (
          <p className="modal-hint">
            {preset?.keyHint}
            <br />
            接口地址：{preset?.baseUrl}
          </p>
        )}

        <label htmlFor="provider-key">API Key</label>
        <input
          id="provider-key"
          type="password"
          value={key}
          onChange={(event) => setKey(event.target.value)}
          placeholder="sk-..."
          spellCheck={false}
        />

        <p className="modal-hint">Key 只写入 localStorage，不会上传到除该模型服务外的任何地方。</p>

        <div className="modal-actions">
          <button type="button" className="button-ghost" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="button-primary"
            onClick={handleSave}
            disabled={isCustom && (!baseUrl.trim() || !model.trim())}
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
