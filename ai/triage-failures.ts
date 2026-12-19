/**
 * AI failure triage: turns a red CI run into "what broke, why, and what to do next".
 *
 *   npx playwright test            # writes test-results/results.json
 *   npm run ai:triage              # writes test-results/triage.md
 *
 * Works offline too: without an API key it falls back to rule-based triage, so CI never
 * depends on an LLM being available.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { activeProvider, askLlm } from './llm';

type Failure = {
  title: string;
  file: string;
  project: string;
  retries: number;
  passedOnRetry: boolean;
  error: string;
};

type Category = 'PRODUCT BUG' | 'TEST BUG' | 'FLAKY' | 'ENVIRONMENT';

// Minimal shape of Playwright's JSON reporter output.
type PwResult = { status: string; retry: number; errors?: { message?: string }[]; error?: { message?: string } };
type PwTest = { projectName: string; results: PwResult[]; status: string };
type PwSpec = { title: string; file: string; tests: PwTest[] };
type PwSuite = { title: string; specs?: PwSpec[]; suites?: PwSuite[] };

const root = join(import.meta.dirname, '..');
const resultsPath = process.argv[2] ?? join(root, 'test-results/results.json');
const outPath = join(root, 'test-results/triage.md');

const stripAnsi = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, '');

function collect(suite: PwSuite, path: string[] = [], out: Failure[] = []): Failure[] {
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests) {
      // "unexpected" = failed every attempt, "flaky" = failed then passed on retry.
      if (t.status !== 'unexpected' && t.status !== 'flaky') continue;
      const failed = t.results.find((r) => r.status !== 'passed' && r.status !== 'skipped');
      const message = failed?.error?.message ?? failed?.errors?.[0]?.message ?? 'No error message';
      out.push({
        title: [...path, spec.title].filter(Boolean).join(' › '),
        file: spec.file,
        project: t.projectName,
        retries: t.results.length - 1,
        passedOnRetry: t.status === 'flaky',
        error: stripAnsi(message).slice(0, 1500),
      });
    }
  }
  for (const child of suite.suites ?? []) collect(child, [...path, child.title], out);
  return out;
}

/** Offline rules of thumb. Good enough to route a failure; an LLM adds the "why". */
export function heuristic(f: Failure): { category: Category; confidence: string; next: string } {
  const e = f.error;
  if (f.passedOnRetry)
    return { category: 'FLAKY', confidence: 'High', next: 'Passed on retry. Find the race: missing await, shared data, or an animation.' };
  if (/net::ERR|ECONNREFUSED|ENOTFOUND|socket hang up|browserType\.launch|Target .* closed/i.test(e))
    return { category: 'ENVIRONMENT', confidence: 'High', next: 'Check the app server, network and CI runner before touching code.' };
  if (/strict mode violation/i.test(e))
    return { category: 'TEST BUG', confidence: 'High', next: 'Locator matches several elements. Make it more specific (role + name, or scope it).' };
  // The element was never found: usually a changed label or test id, sometimes a missing feature.
  if (/element\(s\) not found/.test(e) || (/TimeoutError: locator\.\w+/.test(e) && !/locator resolved to/.test(e)))
    return { category: 'TEST BUG', confidence: 'Medium', next: 'Locator no longer matches the UI. Compare the trace snapshot with the locator.' };
  // The element was found but held the wrong value: the app disagrees with the expectation.
  if (/Expected[\s\S]*Received/.test(e))
    return { category: 'PRODUCT BUG', confidence: 'Medium', next: 'Assertion failed on real data. Reproduce manually and raise a bug if confirmed.' };
  if (/Timeout|timed out/i.test(e))
    return { category: 'FLAKY', confidence: 'Low', next: 'Open the trace: is the app slow, or is the test waiting for the wrong thing?' };
  return { category: 'TEST BUG', confidence: 'Low', next: 'Unclear. Read the trace and the error in full.' };
}

const firstLine = (s: string) => s.split('\n').find((l) => l.trim())?.trim().slice(0, 140) ?? '';
const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

const report = JSON.parse(await readFile(resultsPath, 'utf8')) as { suites: PwSuite[]; stats?: { expected: number; unexpected: number; flaky: number; skipped: number } };
const failures = report.suites.flatMap((s) => collect(s));
const stats = report.stats;
const header = `# Test failure triage\n\n${stats ? `Passed: ${stats.expected} · Failed: ${stats.unexpected} · Flaky: ${stats.flaky} · Skipped: ${stats.skipped}\n\n` : ''}`;

let body: string;
if (failures.length === 0) {
  body = 'All tests passed. Nothing to triage.\n';
} else if (activeProvider() !== 'none') {
  const system = await readFile(join(root, 'ai/prompts/triage-failures.md'), 'utf8');
  console.log(`Triaging ${failures.length} failure(s) with ${activeProvider()}…`);
  body = (await askLlm(system, JSON.stringify(failures, null, 2))) ?? '';
} else {
  console.log(`No API key set: rule-based triage of ${failures.length} failure(s).`);
  const rows = failures.map((f) => {
    const h = heuristic(f);
    return `| ${cell(f.title)} (${f.project}) | ${h.category} | ${h.confidence} | ${cell(firstLine(f.error))} | ${h.next} |`;
  });
  const counts = failures.reduce<Record<string, number>>((acc, f) => {
    const c = heuristic(f).category;
    acc[c] = (acc[c] ?? 0) + 1;
    return acc;
  }, {});
  const verdict = counts['PRODUCT BUG'] ? 'Possible product bug: investigate before merging.' : 'No clear product bug: likely test or environment issues.';
  body = [
    `**Verdict:** ${verdict}`,
    '',
    `By category: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' · ')}`,
    '',
    '| Test | Category | Confidence | Evidence | Next step |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
    '_Rule-based triage. Set ANTHROPIC_API_KEY or OPENAI_API_KEY for an AI explanation of each failure._',
    '',
  ].join('\n');
}

await writeFile(outPath, header + body);
console.log(header + body);
console.log(`Saved to ${outPath}`);
