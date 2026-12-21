/**
 * What the resource validators (validate-specs, validate-instructs and
 * validate-snippets) share: the repository root, the installed SDK version,
 * the TypeScript fence parser, and the coverage/ report location.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The repository root (res/, node_modules/, coverage/): this file is in scripts/lib/. */
export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * The version of the installed `@servicenow/sdk`, read from its package.json.
 * The file is read directly: the package's `exports` map does not expose it.
 */
export function installedSdkVersion(projectRoot = PROJECT_ROOT) {
  return JSON.parse(fs.readFileSync(
    path.join(projectRoot, 'node_modules', '@servicenow', 'sdk', 'package.json'), 'utf8'
  )).version;
}

/** An opening fence whose info string is `typescript` or `ts` (not `tsx`), at the start of a line. */
const TYPESCRIPT_FENCE = /^```(?:typescript|ts)(?:\s|$)/;
/** A closing fence: three backticks, then nothing but whitespace. */
const CLOSING_FENCE = /^```\s*$/;

/**
 * The code of every TypeScript fence in a markdown document, in order, joined
 * by one blank line. LF and CRLF line endings are both accepted; prose and
 * fences in other languages are left out.
 */
export function extractTypescript(markdown) {
  const lines = [];
  let capture = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (!capture && TYPESCRIPT_FENCE.test(line)) {
      capture = true;
    } else if (CLOSING_FENCE.test(line)) {
      if (capture) lines.push('');
      capture = false;
    } else if (capture) {
      lines.push(line);
    }
  }
  return lines.join('\n').trimEnd();
}

/** Writes a validator report to coverage/<name> and returns its repository-relative path. */
export function writeCoverageReport(projectRoot, name, text) {
  const file = path.join(projectRoot, 'coverage', name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return path.relative(projectRoot, file);
}
