export default {
  meta: {
    type: 'layout',
    docs: {
      description: 'Disallow blank lines between properties of an object literal',
    },
    fixable: 'whitespace',
    schema: [],
    messages: {
      unexpected: 'Unexpected blank line inside object literal',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode()
    return {
      ObjectExpression(node) {
        for (let i = 0; i < node.properties.length - 1; i++) {
          const current = node.properties[i]
          const next = node.properties[i + 1]
          const between = sourceCode.text.slice(current.range[1], next.range[0])

          // Keep comments and their surrounding blank lines untouched
          if (between.includes('//') || between.includes('/*')) continue

          const blankLinePattern = /(?:[ \t]*\r?\n){2,}([ \t]*)$/
          if (!blankLinePattern.test(between)) continue

          context.report({
            node: next,
            messageId: 'unexpected',
            fix(fixer) {
              const eol = between.includes('\r\n') ? '\r\n' : '\n'
              const indentation = between.match(/[ \t]*$/)[0]
              return fixer.replaceTextRange([current.range[1], next.range[0]], `,${eol}${indentation}`)
            },
          })
        }
      },
    }
  },
}
