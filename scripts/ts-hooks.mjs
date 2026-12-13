// Node ESM resolution hooks so the pSEO pipeline can run directly under Node's
// native TypeScript support: maps the Next "@/..." alias to the project root,
// appends ".ts" to extensionless relative imports, and loads JSON modules
// without requiring import attributes in type-stripped sources.
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const projectRoot = pathToFileURL(path.join(fileURLToPath(import.meta.url), '..', '..') + path.sep).href;

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    return resolveCandidates(projectRoot + specifier.slice(2), context, nextResolve);
  }
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\.[a-z0-9]+$/i.test(specifier)) {
    return resolveCandidates(specifier, context, nextResolve);
  }
  return nextResolve(specifier, context);
}

async function resolveCandidates(specifier, context, nextResolve) {
  for (const candidate of [specifier, `${specifier}.ts`, `${specifier}.tsx`, `${specifier}.json`]) {
    try {
      return await nextResolve(candidate, context);
    } catch {
      // try the next candidate
    }
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.endsWith('.json')) {
    return { format: 'json', source: await readFile(fileURLToPath(url), 'utf8'), shortCircuit: true };
  }
  return nextLoad(url, context);
}
