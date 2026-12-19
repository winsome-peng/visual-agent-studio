import { createApp } from 'vue';
import App from './components/app.js';
import agentApi from './agent/agent.js';
import { createHttpAgent, probeBackend } from './agent/http-agent.js';

/**
 * 启动时先探测本地模型代理（server/index.js）：
 *   · 代理在跑、且 .env 里配了 API Key → 用真实模型，流式输出
 *   · 否则回退内置 MockAgent，界面依然可玩（此时只认「大一点 / 蓝色 / 圆角 / 改文案」）
 *
 * 想换成自己的 Agent，把下面的分支改成：
 *   agentApi.setAgent({ name, generate, edit });
 * 契约见 src/agent/agent.js 顶部注释。
 */
async function bootstrap() {
  const health = await probeBackend();

  if (health && health.configured) {
    agentApi.setAgent(createHttpAgent({ name: 'LLM · ' + health.model }));
  } else {
    const reason = health ? '未配置 API Key' : '未启动模型服务';
    agentApi.setAgent(Object.assign({}, agentApi.MockAgent, { name: 'MockAgent（' + reason + '）' }));
  }

  createApp(App).mount('#app');
}

bootstrap();
