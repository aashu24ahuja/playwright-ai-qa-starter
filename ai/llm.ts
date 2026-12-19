/**
 * One small function to talk to an LLM, with no SDK dependency.
 *
 * Provider is picked from env vars:
 *   ANTHROPIC_API_KEY  -> Anthropic Messages API (default model: AI_MODEL or claude-sonnet-5-5)
 *   OPENAI_API_KEY     -> OpenAI Chat Completions (default model: AI_MODEL or gpt-4.1-mini)
 *   neither            -> dry run: returns null so callers fall back to offline logic
 *
 * Keeping this tiny makes it easy for a team to swap in their company's approved gateway.
 */
export type LlmProvider = 'anthropic' | 'openai' | 'none';

export function activeProvider(): LlmProvider {
  if (process.env.ANTHROPIC_API_KEY) return 'anthropic';
  if (process.env.OPENAI_API_KEY) return 'openai';
  return 'none';
}

export async function askLlm(system: string, user: string, maxTokens = 4000): Promise<string | null> {
  const provider = activeProvider();
  if (provider === 'none') return null;

  if (provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: process.env.AI_MODEL ?? 'claude-sonnet-5-5',
        max_tokens: maxTokens,
        system,
        messages: [{ role: 'user', content: user }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API ${res.status}: ${await res.text()}`);
    const body = (await res.json()) as { content: { type: string; text?: string }[] };
    return body.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  }

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: process.env.AI_MODEL ?? 'gpt-4.1-mini',
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI API ${res.status}: ${await res.text()}`);
  const body = (await res.json()) as { choices: { message: { content: string } }[] };
  return body.choices[0]?.message.content ?? '';
}

/** Pull the first fenced code block of a given language out of a model reply. */
export function extractBlock(reply: string, lang: string): string | undefined {
  const match = reply.match(new RegExp('```' + lang + '\\s*\\n([\\s\\S]*?)```'));
  return match?.[1];
}
