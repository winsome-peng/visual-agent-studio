/**
 * preview-bridge.js
 * ---------------------------------------------------------------
 * 把 Agent 产出的 HTML 渲染进 iframe，并向其中注入一小段「桥接脚本」：
 *   · 鼠标悬停：给可选中元素描边
 *   · 点击元素：拦截默认行为，postMessage 回父窗口（选中事件）
 *   · 父窗口可反向通知 iframe 高亮某个 data-agent 节点
 *
 * 注意：桥接脚本不依赖预览代码本身，Agent 换实现也照常工作。
 */
(function (global) {
  const VPA = (global.VPA = global.VPA || {});

  const BRIDGE_STYLE = [
    'html.vpa-picking [data-agent]{cursor:crosshair!important;}',
    'html.vpa-picking [data-agent]:hover{outline:2px dashed #7C9CBF!important;outline-offset:2px;background-color:rgba(124,156,191,.06)!important;}',
    '[data-agent].vpa-selected{outline:2px solid #7C9CBF!important;outline-offset:3px;box-shadow:0 0 0 6px rgba(124,156,191,.14)!important;}'
  ].join('\n');

  /* 注入到 iframe 里的脚本源码（纯字符串，避免被父页面解析） */
  const BRIDGE_SCRIPT = [
    '(function(){',
    '  var doc = document;',
    '  doc.documentElement.classList.add("vpa-picking");',
    '  var hovered = null;',
    '  function host(el){',
    '    while (el && el.nodeType === 1) {',
    '      if (el.getAttribute && el.getAttribute("data-agent")) return el;',
    '      el = el.parentElement;',
    '    }',
    '    return null;',
    '  }',
    '  function describe(el){',
    '    var list = (el.getAttribute("class") || "").trim().split(/\\s+/).filter(function(c){ return c && c.indexOf("vpa-") !== 0; });',
    '    var cls = list.length ? "." + list.join(".") : "";',
    '    var txt = (el.textContent || "").replace(/\\s+/g, " ").trim();',
    '    if (txt.length > 18) txt = txt.slice(0, 18) + "…";',
    '    return { tag: el.tagName.toLowerCase(), cls: cls, text: txt };',
    '  }',
    '  doc.addEventListener("mouseover", function(e){',
    '    var el = host(e.target);',
    '    if (el === hovered) return;',
    '    if (hovered) hovered.classList.remove("vpa-hover");',
    '    hovered = el;',
    '    if (hovered) hovered.classList.add("vpa-hover");',
    '  }, true);',
    '  doc.addEventListener("mouseleave", function(){',
    '    if (hovered) hovered.classList.remove("vpa-hover");',
    '    hovered = null;',
    '  }, true);',
    '  doc.addEventListener("click", function(e){',
    '    e.preventDefault();',
    '    e.stopPropagation();',
    '    var el = host(e.target);',
    '    if (!el) {',
    '      parent.postMessage({ source: "vpa-preview", type: "blank" }, "*");',
    '      return;',
    '    }',
    '    var info = describe(el);',
    '    parent.postMessage({',
    '      source: "vpa-preview",',
    '      type: "select",',
    '      agentId: el.getAttribute("data-agent"),',
    '      tag: info.tag,',
    '      cls: info.cls,',
    '      text: info.text',
    '    }, "*");',
    '  }, true);',
    '  doc.addEventListener("submit", function(e){ e.preventDefault(); }, true);',
    '  doc.addEventListener("keydown", function(e){',
    '    if (e.key === "Enter" && e.target && e.target.tagName === "INPUT") e.preventDefault();',
    '  }, true);',
    '  window.addEventListener("message", function(e){',
    '    var d = e.data || {};',
    '    if (d.source !== "vpa-parent") return;',
    '    var nodes = doc.querySelectorAll("[data-agent].vpa-selected");',
    '    for (var i = 0; i < nodes.length; i++) nodes[i].classList.remove("vpa-selected");',
    '    if (d.type === "highlight" && d.agentId) {',
    '      var target = doc.querySelector(\'[data-agent="\' + d.agentId + \'"]\');',
    '      if (target) target.classList.add("vpa-selected");',
    '    }',
    '  });',
    '})();'
  ].join('\n');

  /** 生成 iframe 的 srcdoc */
  function buildDoc(code) {
    if (!code) return '';
    const inject =
      '<style data-vpa="bridge">\n' + BRIDGE_STYLE + '\n</style>\n' +
      '<script data-vpa="bridge">\n' + BRIDGE_SCRIPT + '\n<\/script>\n';

    if (/<\/body>/i.test(code)) {
      return code.replace(/<\/body>/i, inject + '</body>');
    }
    if (/<\/html>/i.test(code)) {
      return code.replace(/<\/html>/i, inject + '</html>');
    }
    return code + '\n' + inject;
  }

  /** 父窗口 → iframe：高亮/取消高亮 */
  function highlight(iframe, agentId) {
    if (!iframe || !iframe.contentWindow) return;
    iframe.contentWindow.postMessage(
      { source: 'vpa-parent', type: 'highlight', agentId: agentId },
      '*'
    );
  }

  /** 从 message 事件里提取选中信息 */
  function parseMessage(event) {
    const d = event.data;
    if (!d || typeof d !== 'object' || d.source !== 'vpa-preview') return null;
    return d;
  }

  VPA.previewBridge = { buildDoc, highlight, parseMessage };
})(window);
