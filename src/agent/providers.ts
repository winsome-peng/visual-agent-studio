import type { LlmSettings } from './types';

export type ProviderGroup = '国内' | '国外';

export interface ProviderPreset {
  id: string;
  label: string;
  group: ProviderGroup;
  baseUrl: string;
  models: string[];
  keyHint: string;
}

/** 预置厂商都用 OpenAI 兼容协议，只需用户自己的 Key。 */
export const PROVIDERS: ProviderPreset[] = [
  {
    id: 'deepseek',
    label: 'DeepSeek',
    group: '国内',
    baseUrl: 'https://api.deepseek.com/v1',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    keyHint: '在 platform.deepseek.com 创建，形如 sk-...'
  },
  {
    id: 'qwen',
    label: '通义千问',
    group: '国内',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: ['qwen-plus', 'qwen-max', 'qwen-turbo'],
    keyHint: '在阿里云百炼控制台创建'
  },
  {
    id: 'zhipu',
    label: '智谱 GLM',
    group: '国内',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    models: ['glm-4-plus', 'glm-4-air', 'glm-4-flash'],
    keyHint: '在 bigmodel.cn 创建'
  },
  {
    id: 'moonshot',
    label: 'Kimi',
    group: '国内',
    baseUrl: 'https://api.moonshot.cn/v1',
    models: ['moonshot-v1-8k', 'moonshot-v1-32k'],
    keyHint: '在 platform.moonshot.cn 创建'
  },
  {
    id: 'openai',
    label: 'OpenAI',
    group: '国外',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4o-mini', 'gpt-4o'],
    keyHint: '在 platform.openai.com 创建，需要能访问的网络环境'
  },
  {
    id: 'anthropic',
    label: 'Claude',
    group: '国外',
    baseUrl: 'https://api.anthropic.com/v1',
    models: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
    keyHint: '使用 Anthropic 的 OpenAI 兼容层，在 console.anthropic.com 创建'
  },
  {
    id: 'gemini',
    label: 'Gemini',
    group: '国外',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    models: ['gemini-2.0-flash', 'gemini-1.5-pro'],
    keyHint: '在 Google AI Studio 创建，需要能访问的网络环境'
  }
];

export const CUSTOM_PROVIDER_ID = 'custom';

export interface ModelConfig {
  providerId: string;
  model: string;
  /** 每个厂商单独存 Key，切换模型不会丢失。 */
  keys: Record<string, string>;
  customBaseUrl: string;
  customModel: string;
}

export const DEFAULT_CONFIG: ModelConfig = {
  providerId: 'deepseek',
  model: 'deepseek-chat',
  keys: {},
  customBaseUrl: '',
  customModel: ''
};

const STORAGE_KEY = 'vas.model.config';

export function loadConfig(): ModelConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ModelConfig>;
    return {
      providerId: typeof parsed.providerId === 'string' ? parsed.providerId : DEFAULT_CONFIG.providerId,
      model: typeof parsed.model === 'string' ? parsed.model : DEFAULT_CONFIG.model,
      keys: parsed.keys && typeof parsed.keys === 'object' ? parsed.keys : {},
      customBaseUrl: typeof parsed.customBaseUrl === 'string' ? parsed.customBaseUrl : '',
      customModel: typeof parsed.customModel === 'string' ? parsed.customModel : ''
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(config: ModelConfig) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export function isCustomProvider(config: ModelConfig) {
  return config.providerId === CUSTOM_PROVIDER_ID;
}

export function findProvider(config: ModelConfig) {
  return PROVIDERS.find((provider) => provider.id === config.providerId) ?? null;
}

export function providerLabel(config: ModelConfig) {
  if (isCustomProvider(config)) return '自定义';
  return findProvider(config)?.label ?? '未选择';
}

/** 当前选择对应的请求参数。 */
export function resolveSettings(config: ModelConfig): LlmSettings {
  if (isCustomProvider(config)) {
    return {
      baseUrl: config.customBaseUrl,
      model: config.customModel,
      apiKey: config.keys[CUSTOM_PROVIDER_ID] ?? ''
    };
  }
  const preset = findProvider(config) ?? PROVIDERS[0];
  return {
    baseUrl: preset.baseUrl,
    model: config.model || preset.models[0],
    apiKey: config.keys[preset.id] ?? ''
  };
}

export function isReady(config: ModelConfig) {
  const settings = resolveSettings(config);
  return Boolean(settings.baseUrl.trim() && settings.model.trim() && settings.apiKey.trim());
}

/** 当前厂商缺少 Key 时返回厂商 id，用于弹出填写框。 */
export function missingKeyProvider(config: ModelConfig): string | null {
  return config.keys[config.providerId]?.trim() ? null : config.providerId;
}
