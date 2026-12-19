/**
 * Shift-left test design: user story in, prioritised test cases + a Playwright spec skeleton out.
 *
 *   npm run ai:generate -- examples/user-stories/checkout-coupon.md
 *
 * Output goes to ai/output/ for a human to review. Nothing generated is run or committed automatically:
 * the AI drafts, the engineer decides.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { activeProvider, askLlm, extractBlock } from './llm';

const storyPath = process.argv[2];
if (!storyPath) {
  console.error('Usage: npm run ai:generate -- <path to user story .md>');
  process.exit(1);
}

const root = join(import.meta.dirname, '..');
const story = await readFile(storyPath, 'utf8');
const system = await readFile(join(root, 'ai/prompts/generate-tests.md'), 'utf8');

// Give the model the real page-object API so the spec it writes compiles against this repo.
const pageObjects = await Promise.all(
  ['BasePage', 'LoginPage', 'ProductsPage', 'CartPage', 'CheckoutPage'].map(async (name) => {
    const source = await readFile(join(root, `src/pages/${name}.ts`), 'utf8');
    return `// src/pages/${name}.ts\n${source}`;
  }),
);
const user = `## User story\n\n${story}\n\n## Page objects available\n\n\`\`\`ts\n${pageObjects.join('\n')}\n\`\`\``;

const name = basename(storyPath, '.md');
const outDir = join(root, 'ai/output');
await mkdir(outDir, { recursive: true });

if (activeProvider() === 'none') {
  console.log('No ANTHROPIC_API_KEY or OPENAI_API_KEY set: dry run.');
  console.log(`Prompt that would be sent: ${system.length + user.length} characters, ${pageObjects.length} page objects as context.`);
  console.log('See examples/generated/checkout-coupon.example.md for an example of the output.');
  await writeFile(join(outDir, `${name}.prompt.md`), `# System\n\n${system}\n\n# User\n\n${user}`);
  console.log(`Saved the full prompt to ai/output/${name}.prompt.md`);
  process.exit(0);
}

console.log(`Designing tests for "${name}" with ${activeProvider()}…`);
const reply = (await askLlm(system, user, 6000)) ?? '';
await writeFile(join(outDir, `${name}.design.md`), reply);
const spec = extractBlock(reply, 'ts') ?? extractBlock(reply, 'typescript');
if (spec) await writeFile(join(outDir, `${name}.spec.ts`), spec);

console.log(`Test design: ai/output/${name}.design.md`);
console.log(spec ? `Spec draft:  ai/output/${name}.spec.ts (review, then move into tests/)` : 'No spec block found in the reply.');
