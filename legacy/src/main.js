/**
 * main.js —— 挂载应用
 *
 * 想接入自己的 Agent（LLM / 后端），在挂载前替换即可：
 *
 *   VPA.setAgent({
 *     name: 'MyAgent',
 *     async generate({ prompt, history }) { ... return { code, message } },
 *     async edit({ prompt, code, selection, history }) { ... return { code, message, changedAgentIds } }
 *   });
 *
 * 或者走 HTTP：
 *   VPA.setAgent(VPA.agent.createHttpAgent({ endpoint: 'http://localhost:8787/agent' }));
 */
(function (global) {
  const VPA = global.VPA;

  // 如需换成自己的 Agent，取消下面任意一段注释即可
  //
  // VPA.agent.setAgent(VPA.agent.createHttpAgent({ endpoint: 'http://localhost:8787/agent' }));
  //
  // VPA.agent.setAgent({
  //   name: 'MyAgent',
  //   async generate({ prompt }) { /* ... */ return { code: '', message: '' }; },
  //   async edit({ prompt, code, selection }) { /* ... */ return { code, message: '', changedAgentIds: [selection.agentId] }; }
  // });

  const app = Vue.createApp(VPA.App);
  app.mount('#app');
  global.__VPA_APP__ = app;
})(window);
