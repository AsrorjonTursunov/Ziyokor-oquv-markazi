import readline from 'node:readline'

/**
 * Question/answer helper for command-line scripts.
 * In a terminal, hidden questions (passwords) are not echoed.
 * With piped input (automation, tests), answers are read line by line.
 */
export function createPrompter({ input = process.stdin, output = process.stdout } = {}) {
  const interactive = Boolean(input.isTTY)
  const rl = readline.createInterface({ input, output, terminal: interactive })
  let muted = false
  if (interactive) {
    // readline echoes typed characters through this method; silence it for passwords.
    rl._writeToOutput = (text) => {
      if (!muted) rl.output.write(text)
    }
  }
  const lines = interactive ? null : rl[Symbol.asyncIterator]()

  async function ask(question, { hidden = false } = {}) {
    output.write(question)
    if (!interactive) {
      const { value, done } = await lines.next()
      if (done) throw new Error('Kiritish kutilgandan oldin tugadi.')
      output.write('\n')
      return value
    }
    muted = hidden
    const answer = await new Promise((resolve) => rl.question('', resolve))
    muted = false
    if (hidden) output.write('\n')
    return answer
  }

  return { ask, interactive, close: () => rl.close() }
}
