export interface LlmSettings {
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface ChatTurn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export type ChatRole = 'user' | 'agent' | 'system';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  tone?: 'normal' | 'error' | 'success';
  createdAt: number;
}
