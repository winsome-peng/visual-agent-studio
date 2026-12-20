export const INSPECTOR_STYLES = `
  [data-source].vas-hovered {
    outline: 2px dashed #7c9cbf !important;
    outline-offset: 3px;
    cursor: crosshair !important;
  }
  [data-source].vas-selected {
    outline: 2px solid #5c7c99 !important;
    outline-offset: 3px;
    box-shadow: 0 0 0 5px rgba(124, 156, 191, 0.16) !important;
  }
`;

/** 在预览内捕获点击，并通过 postMessage 把原始源码位置发给父页面。 */
export const INSPECTOR_SCRIPT = `(function () {
  var hovered = null;
  var selected = null;

  function findSource(node) {
    if (!node || node.nodeType !== 1) return null;
    return node.closest('[data-source]');
  }

  function post(type, element) {
    parent.postMessage({
      source: 'vas-preview',
      type: type,
      dataSource: element ? element.getAttribute('data-source') : null,
      dataSourceEnd: element ? element.getAttribute('data-source-end') : null,
      tag: element ? element.tagName.toLowerCase() : '',
      text: element ? (element.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 60) : ''
    }, '*');
  }

  document.addEventListener('mouseover', function (event) {
    var next = findSource(event.target);
    if (next === hovered) return;
    if (hovered) hovered.classList.remove('vas-hovered');
    hovered = next;
    if (hovered) hovered.classList.add('vas-hovered');
  }, true);

  document.addEventListener('mouseleave', function () {
    if (hovered) hovered.classList.remove('vas-hovered');
    hovered = null;
  }, true);

  document.addEventListener('click', function (event) {
    var target = findSource(event.target);
    if (!target) {
      post('blank', null);
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    if (selected) selected.classList.remove('vas-selected');
    selected = target;
    selected.classList.add('vas-selected');
    post('select', selected);
  }, true);
})();`;
