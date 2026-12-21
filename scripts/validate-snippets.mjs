#!/usr/bin/env node
/**
 * validate-snippets.mjs — compile every res/snippet/*.md through the SDK's own
 * `Project` + `Orchestrator.build()` API (what `now-sdk build` runs), each as one
 * standalone `.now.ts` in a fresh project, global scope unless a
 * `// App scope: <scope>` line names one.
 *
 * Each project is built twice. The second build runs in the same directory, with
 * the keys file the first build generated, as a developer's next `now-sdk build`
 * would. A snippet fails when either build fails, when its output contains an
 * unresolved `Symbol(...)` value, or when the two builds' dist/ output differs:
 * a value the build regenerates every time is a dead reference (a coalesce
 * `Now.ref` to a record outside the project gets a new random sys_id on every
 * build), and some mistakes only fail once keys.ts types the key
 * (`team.members: [Now.ID['agent']]` is TS2322 on the second build).
 *
 * Usage:
 *   npm run validate:snippets                 # every snippet
 *   node scripts/validate-snippets.mjs flow   # snippets whose file name starts with fluent_snippet_flow
 *   node scripts/validate-snippets.mjs --changed --jobs 4
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { format, parseArgs, stripVTControlCharacters } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

import { extractTypescript, installedSdkVersion, PROJECT_ROOT, writeCoverageReport } from './lib/validation.mjs';

const DEFAULT_JOBS = Math.min(2, os.availableParallelism());

export function parseOptions(args) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { changed: { type: 'boolean' }, jobs: { type: 'string' } },
  });
  if (positionals.length > 1 || (values.changed && positionals.length)) {
    throw new Error('Supply one snippet filter or --changed, not both.');
  }
  const jobs = values.jobs === undefined ? DEFAULT_JOBS : Number(values.jobs);
  if (!Number.isSafeInteger(jobs) || jobs < 1 || (values.jobs && !/^\d+$/.test(values.jobs))) {
    throw new Error('--jobs must be a positive integer.');
  }
  return { filter: positionals[0] ?? '', changed: values.changed ?? false, jobs };
}

export function collectSnippets(projectRoot, { filter = '', changed = false } = {}) {
  const snippetDir = path.join(projectRoot, 'res', 'snippet');
  let files;
  if (changed) {
    const gitPaths = (args) => execFileSync('git', args, {
      cwd: projectRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    }).split('\0').filter(Boolean);
    files = [...new Set([
      ...gitPaths(['diff', '--name-only', '-z', 'HEAD', '--', 'res/snippet/*.md']),
      ...gitPaths(['ls-files', '--others', '--exclude-standard', '-z', '--', 'res/snippet/*.md']),
    ])].map((file) => path.resolve(projectRoot, file));
  } else {
    files = fs.readdirSync(snippetDir, { recursive: true })
      .map((file) => path.join(snippetDir, file));
  }
  return files
    .filter((file) => path.basename(file).startsWith(`fluent_snippet_${filter}`) &&
      file.endsWith('.md') && fs.existsSync(file) && fs.statSync(file).isFile())
    .sort()
    .map((file) => ({ name: path.basename(file), code: extractTypescript(fs.readFileSync(file, 'utf8')) }));
}

/** Every file the build wrote under dist/, keyed by its project-relative path, in name order. */
function readOutput(workDir) {
  const distDir = path.join(workDir, 'dist');
  return new Map(fs.readdirSync(distDir, { recursive: true }).sort()
    .map((file) => path.join(distDir, file))
    .filter((file) => fs.statSync(file).isFile())
    .map((file) => [path.relative(workDir, file), fs.readFileSync(file)]));
}

const showLine = (line) => (line === undefined ? 'end of file'
  : JSON.stringify(line.length > 200 ? `${line.slice(0, 200)}…` : line));

/**
 * The one value proven to change between two builds of an unchanged project
 * without being a defect: a Table's `super_class` when `extends` names a
 * platform table (`extends: 'task'`, the SDK's only form for that). The table
 * plugin writes it as a coalesce reference on `name`, and sdk-api
 * `context/factory.js` `createReference` gives a reference whose key matches no
 * project record a new random fallback sys_id on every build. The element
 * carries the key as an attribute, `<super_class name="task">…</super_class>`,
 * the shape in which sdk-api `context/parser.js` reads instance XML: coalesce
 * keys for the lookup, the sys_id only as a fallback. Only that sys_id is
 * masked; the key, and every other value, must be identical.
 */
const SUPER_CLASS_FALLBACK_ID = /(<super_class name="[^"]+">)[0-9a-f]{32}(<\/super_class>)/g;
const comparable = (content) => (content.includes('<super_class name=')
  ? Buffer.from(content.toString('utf8').replace(SUPER_CLASS_FALLBACK_ID, '$1<fallback sys_id>$2'))
  : content);

/**
 * How the second build's output differs from the first: the files only one of
 * them wrote, else the first differing file and line. Empty when every file is
 * identical (after masking SUPER_CLASS_FALLBACK_ID).
 */
export function outputDrift(first, second) {
  const onlyIn = (a, b) => [...a.keys()].filter((file) => !b.has(file));
  const firstOnly = onlyIn(first, second);
  const secondOnly = onlyIn(second, first);
  if (firstOnly.length || secondOnly.length) {
    return [
      firstOnly.length ? `only the first build wrote ${firstOnly.join(', ')}` : '',
      secondOnly.length ? `only the second build wrote ${secondOnly.join(', ')}` : '',
    ].filter(Boolean).join('; ');
  }
  const changed = [...first.keys()].filter((file) => !comparable(first.get(file)).equals(comparable(second.get(file))));
  if (!changed.length) return '';
  const [a, b] = [first, second].map((output) => comparable(output.get(changed[0])).toString('utf8').split('\n'));
  const index = a.findIndex((line, i) => line !== b[i]);
  const line = index === -1 ? a.length : index;
  const more = changed.length > 1 ? ` (${changed.length - 1} more file${changed.length > 2 ? 's' : ''} differ)` : '';
  return line < Math.max(a.length, b.length)
    ? `${changed[0]} line ${line + 1}: ${showLine(a[line])} became ${showLine(b[line])}${more}`
    : `${changed[0]} differs${more}`;
}

async function buildSnippet(snippet, { projectRoot, sdkVersion, workRoot }) {
  if (!snippet.code.trim()) {
    return { name: snippet.name, status: 'skipped', error: 'no typescript block' };
  }
  const { Project, Orchestrator } = await import('@servicenow/sdk/api');
  const workDir = fs.mkdtempSync(path.join(workRoot, 'snippet-'));
  const errors = [];
  const logger = {
    info() {},
    debug() {},
    warn() {},
    error: (...args) => errors.push(stripVTControlCharacters(format(...args))),
  };
  const failed = (error) => ({ name: snippet.name, status: 'failed', error });
  const diagnostics = () => errors.join('\n') || 'SDK build failed without a diagnostic.';
  // A new Project per build, as every `now-sdk build` run starts one: the second
  // build reads the keys file the first one saved.
  const build = async () => {
    errors.length = 0;
    const result = await new Orchestrator(new Project({ rootDir: workDir, fileSystem: fs, logger })).build();
    return result.success ? readOutput(workDir) : undefined;
  };
  try {
    const scope = snippet.code.match(/^\/\/ App scope: ([a-z0-9_]+)/m)?.[1] ?? 'global';
    fs.mkdirSync(path.join(workDir, 'src', 'fluent'), { recursive: true });
    fs.symlinkSync(path.join(projectRoot, 'node_modules'), path.join(workDir, 'node_modules'), 'junction');
    fs.writeFileSync(path.join(workDir, 'now.config.json'), JSON.stringify({
      scope,
      scopeId: scope === 'global' ? 'global' : '0123456789abcdef0123456789abcdef',
      fluentDir: 'src/fluent',
      clientDir: '',
    }));
    fs.writeFileSync(path.join(workDir, 'package.json'), JSON.stringify({
      name: 'snippet-test', version: '1.0.0', private: true,
      dependencies: { '@servicenow/sdk': sdkVersion },
    }));
    fs.writeFileSync(path.join(workDir, 'src', 'fluent', 'snippet.now.ts'), snippet.code);
    const first = await build();
    if (!first) return failed(diagnostics());
    const unresolved = [...first].find(([, content]) => content.includes('Symbol('))?.[0];
    if (unresolved) return failed(`build wrote an unresolved Symbol(...) value into ${unresolved}`);
    const second = await build();
    if (!second) return failed(`second build, with the keys the first one generated, failed: ${diagnostics()}`);
    const drift = outputDrift(first, second);
    return drift
      ? failed(`output changed between two builds of the same project (a dead reference): ${drift}`)
      : { name: snippet.name, status: 'passed', error: '' };
  } catch (error) {
    return failed(stripVTControlCharacters(String(error)));
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

export async function validateSnippets(snippets, {
  projectRoot = PROJECT_ROOT, sdkVersion = '', jobs = DEFAULT_JOBS, onResult = () => {},
  signal = new AbortController().signal,
} = {}) {
  if (!snippets.length) return [];
  const workRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'fluent-snippet-validate-'));
  const workers = [];
  const results = new Array(snippets.length);
  let next = 0;
  let completed = 0;
  let abort;
  try {
    await new Promise((resolve, reject) => {
      abort = () => reject(signal.reason);
      if (signal.aborted) return abort();
      signal.addEventListener('abort', abort, { once: true });
      const dispatch = (worker) => {
        if (next < snippets.length) {
          const index = next++;
          worker.postMessage({ index, snippet: snippets[index] });
        }
      };
      for (let i = 0; i < Math.min(jobs, snippets.length); i++) {
        const worker = new Worker(new URL(import.meta.url), {
          workerData: { snippetValidator: true, projectRoot, sdkVersion, workRoot },
          resourceLimits: { maxOldGenerationSizeMb: 512 },
        });
        workers.push(worker);
        worker.once('error', reject);
        worker.once('exit', (code) => {
          if (completed < snippets.length) reject(new Error(`Snippet worker exited early (code ${code}).`));
        });
        worker.on('message', ({ index, result }) => {
          results[index] = result;
          completed++;
          try {
            onResult(result);
          } catch (error) {
            reject(error);
            return;
          }
          if (completed === snippets.length) resolve();
          else dispatch(worker);
        });
        dispatch(worker);
      }
    });
    return results;
  } finally {
    signal.removeEventListener('abort', abort);
    await Promise.all(workers.map((worker) => worker.terminate()));
    fs.rmSync(workRoot, { recursive: true, force: true });
  }
}

export function renderReport(results, sdkVersion, elapsedSeconds) {
  const byStatus = (status) => results.filter((result) => result.status === status);
  const passed = byStatus('passed');
  const failed = byStatus('failed');
  const skipped = byStatus('skipped');
  return [
    '# Snippet Validation Report', '',
    `Generated by \`scripts/validate-snippets.mjs\` against \`@servicenow/sdk@${sdkVersion}\` on ${new Date().toISOString()}.`,
    '', `Duration: ${elapsedSeconds.toFixed(2)}s.`, '',
    '## Summary', '', '| Status | Count |', '|--------|-------|',
    `| Passed | ${passed.length} |`, `| Failed | ${failed.length} |`,
    `| Skipped (no typescript block) | ${skipped.length} |`, `| **Total** | **${results.length}** |`, '',
    ...(failed.length ? ['## Failures', '', ...failed.map((r) =>
      `- **${r.name}** — ${r.error.split('\n')[0]}`), ''] : []),
    `## Passed (${passed.length})`, '', ...passed.map((r) => `- ${r.name}`), '',
    `## Skipped (${skipped.length})`, '', ...skipped.map((r) => `- ${r.name} — ${r.error}`), '',
  ].join('\n');
}

async function main() {
  const options = parseOptions(process.argv.slice(2));
  const sdkVersion = installedSdkVersion();
  const snippets = collectSnippets(PROJECT_ROOT, options);
  if (!snippets.length) {
    console.log(`No snippets found matching filter: ${options.filter || (options.changed ? '--changed' : 'all')}`);
    return;
  }
  const started = performance.now();
  console.log(`Validating ${snippets.length} snippets against SDK ${sdkVersion} (${Math.min(options.jobs, snippets.length)} workers)...`);
  const controller = new AbortController();
  const stop = (signal) => controller.abort(new Error(`Snippet validation interrupted by ${signal}.`));
  const handlers = ['SIGINT', 'SIGTERM', 'SIGHUP'].map((signal) => {
    const handler = () => stop(signal);
    process.once(signal, handler);
    return [signal, handler];
  });
  try {
    const results = await validateSnippets(snippets, {
      ...options, sdkVersion, signal: controller.signal,
      onResult: (result) => {
        console.log(`  [${{ passed: 'PASS', failed: 'FAIL', skipped: 'SKIP' }[result.status]}] ${result.name}`);
        if (result.status === 'failed') console.log(`         ${result.error.replaceAll('\n', '\n         ')}`);
      },
    });
    const elapsed = (performance.now() - started) / 1000;
    const count = (status) => results.filter((result) => result.status === status).length;
    console.log(`\nResults: ${count('passed')} passed, ${count('failed')} failed, ${count('skipped')} skipped, ${results.length} total (${elapsed.toFixed(2)}s)`);
    if (!options.filter) {
      const reportFile = writeCoverageReport(PROJECT_ROOT, 'snippet-validation.md', renderReport(results, sdkVersion, elapsed));
      console.log(`Report written: ${reportFile}`);
    }
    if (count('failed')) process.exitCode = 1;
  } finally {
    for (const [signal, handler] of handlers) process.off(signal, handler);
  }
}

if (!isMainThread && workerData?.snippetValidator) {
  parentPort.on('message', async ({ index, snippet }) => {
    const result = await buildSnippet(snippet, workerData);
    parentPort.postMessage({ index, result });
  });
} else if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
