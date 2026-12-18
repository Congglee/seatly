export default {
  meta: {
    type: 'layout',
    docs: {
      description: 'Require object literals with 3 or more properties to span multiple lines',
    },
    fixable: 'whitespace',
    schema: [],
    messages: {
      multiline: 'Objects with 3 or more properties must be multiline',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode()
    return {
      ObjectExpression(node) {
        if (node.properties.length < 3) return
        if (node.loc.start.line !== node.loc.end.line) return

        const text = sourceCode.text
        const eol = text.includes('\r\n') ? '\r\n' : '\n'
        const lineStart = text.lastIndexOf('\n', node.range[0]) + 1
        const lineIndentation = text.slice(lineStart).match(/^[ \t]*/)[0]
        const propertyIndentation = `${lineIndentation}  `
        const hasComments = sourceCode.getCommentsInside(node).length > 0

        context.report({
          node,
          messageId: 'multiline',
          fix: hasComments
            ? null
            : (fixer) => {
                const properties = node.properties.map(
                  (property) =>
                    propertyIndentation +
                    sourceCode.getText(property).replace(/\r?\n/g, `${eol}${propertyIndentation}`),
                )
                return fixer.replaceText(node, `{${eol}${properties.join(`,${eol}`)},${eol}${lineIndentation}}`)
              },
        })
      },
    }
  },
}
