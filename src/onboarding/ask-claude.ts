import type Anthropic from '@anthropic-ai/sdk';

export interface ClaudeAnswer {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

export async function askClaude(client: Anthropic, instructions: string, question: string): Promise<ClaudeAnswer> {
  const response = await client.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    system: instructions,
    messages: [{ role: 'user', content: question }],
  });

  let text = '';
  for (const block of response.content) {
    if (block.type === 'text') {
      text = text + block.text;
    }
  }
  return {
    text: text,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  };
}
