import * as Babel from '@babel/standalone';
import * as types from '@babel/types';

type BabelPluginFactory = Parameters<typeof Babel.registerPlugin>[1];

/** 给原生 JSX 元素写入原始源码位置；列号统一转换为 1 起始。 */
export const injectSourceAttributes: BabelPluginFactory = () => ({
  name: 'inject-source-attributes',
  visitor: {
    JSXElement(path) {
      const { openingElement } = path.node;
      const name = openingElement.name;

      // 自定义组件不一定把属性传给 DOM，Fragment 也不会生成 DOM。
      if (!types.isJSXIdentifier(name) || !/^[a-z]/.test(name.name)) return;
      if (!path.node.loc) return;

      const alreadyMapped = openingElement.attributes.some(
        (attribute) => types.isJSXAttribute(attribute) && attribute.name.name === 'data-source'
      );
      if (alreadyMapped) return;

      const { start, end } = path.node.loc;
      openingElement.attributes.push(
        types.jsxAttribute(
          types.jsxIdentifier('data-source'),
          types.stringLiteral(`App.tsx:${start.line}:${start.column + 1}`)
        ),
        types.jsxAttribute(
          types.jsxIdentifier('data-source-end'),
          types.stringLiteral(`${end.line}:${end.column + 1}`)
        )
      );
    }
  }
});
