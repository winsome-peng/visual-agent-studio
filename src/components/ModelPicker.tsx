import { useEffect, useRef, useState } from 'react';
import {
  PROVIDERS,
  CUSTOM_PROVIDER_ID,
  isCustomProvider,
  providerLabel,
  type ModelConfig
} from '../agent/providers';

interface ModelPickerProps {
  config: ModelConfig;
  onChange: (next: ModelConfig) => void;
  onNeedKey: (providerId: string) => void;
}

export default function ModelPicker({ config, onChange, onNeedKey }: ModelPickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onEscape);
    };
  }, [open]);

  const currentModel = isCustomProvider(config)
    ? config.customModel || '未填写'
    : config.model || '未选择';

  function pick(providerId: string, model: string) {
    onChange({ ...config, providerId, model });
    setOpen(false);
    if (!config.keys[providerId]?.trim()) onNeedKey(providerId);
  }

  function renderGroup(group: '国内' | '国外') {
    return (
      <div className="model-group" key={group}>
        <span className="model-group-title">{group}</span>
        {PROVIDERS.filter((provider) => provider.group === group).map((provider) => (
          <div className="model-provider" key={provider.id}>
            <span className="model-provider-name">
              {provider.label}
              {config.keys[provider.id]?.trim() ? (
                <i className="key-dot is-ready" title="已配置 Key" />
              ) : (
                <i className="key-dot" title="需要填写 Key" />
              )}
            </span>
            <div className="model-chips">
              {provider.models.map((model) => (
                <button
                  key={model}
                  type="button"
                  className={
                    config.providerId === provider.id && config.model === model ? 'model-chip is-active' : 'model-chip'
                  }
                  onClick={() => pick(provider.id, model)}
                >
                  {model}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="model-picker" ref={rootRef}>
      <button type="button" className="model-trigger" onClick={() => setOpen((value) => !value)}>
        <i className={`key-dot ${config.keys[config.providerId]?.trim() ? 'is-ready' : ''}`} />
        <span className="model-trigger-text">
          {providerLabel(config)} · {currentModel}
        </span>
        <span className="model-trigger-caret">⌄</span>
      </button>

      {open && (
        <div className="model-menu" role="menu">
          {renderGroup('国内')}
          {renderGroup('国外')}
          <div className="model-group">
            <span className="model-group-title">更多</span>
            <button
              type="button"
              className={isCustomProvider(config) ? 'custom-entry is-active' : 'custom-entry'}
              onClick={() => {
                setOpen(false);
                onNeedKey(CUSTOM_PROVIDER_ID);
              }}
            >
              自定义接口（自己填地址、模型和 Key）
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
