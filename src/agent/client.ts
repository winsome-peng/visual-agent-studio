import type { ChatTurn, LlmSettings } from './types';

/** 调用 OpenAI 兼容的 /chat/completions，返回纯文本内容。 */
export async function requestCompletion(
  settings: LlmSettings,
  messages: ChatTurn[]
): Promise<string> {
  const endpoint = `${settings.baseUrl.trim().replace(/\/+$/, '')}/chat/completions`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey.trim()}`
      },
      body: JSON.stringify({
        model: settings.model.trim(),
        messages,
        temperature: 0.2,
        stream: false
      })
    });
  } catch (error) {
    // 浏览器直连最常见的就是跨域被拦截，这里给出可操作的提示。
    throw new Error(
      `请求失败：${(error as Error).message}。如果是跨域错误，请把接口地址换成你自己的代理（需返回同样的 chat/completions 格式）。`
    );
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`模型接口返回 ${response.status}：${detail.slice(0, 300) || response.statusText}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('模型返回内容为空');
  }
  return content;
}
