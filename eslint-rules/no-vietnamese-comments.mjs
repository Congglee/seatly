const VIETNAMESE = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i

export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Require comments to be written in English',
    },
    schema: [],
    messages: {
      vietnamese: 'Comments must be written in English',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode()
    return {
      Program() {
        for (const comment of sourceCode.getAllComments()) {
          if (VIETNAMESE.test(comment.value)) {
            context.report({ loc: comment.loc, messageId: 'vietnamese' })
          }
        }
      },
    }
  },
}
