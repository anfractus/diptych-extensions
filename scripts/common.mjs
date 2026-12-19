// What the scripts share: reading arguments, Diptych's own rules for
// extensions and catalogs, and index.json as it is kept.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
export const indexFile = path.join(root, 'index.json');

/** `--name value` and `--flag` options, and the arguments around them. */
export function readArgs(argv, flags = []) {
  const opts = {};
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) rest.push(a);
    else if (flags.includes(a.slice(2))) opts[a.slice(2)] = true;
    else if (i + 1 < argv.length) opts[a.slice(2)] = argv[++i];
    else throw new Error(`${a} needs a value.`);
  }
  return { opts, rest };
}

/**
 * Diptych's rules, from a checkout of Anfractus/diptych whose protocol package
 * is built (`npx tsc -b packages/protocol`). The catalog is checked with the
 * same code Diptych reads it with.
 */
export async function diptychRules(checkout = 'diptych') {
  const file = path.resolve(checkout, 'packages', 'protocol', 'dist', 'extension.js');
  if (!fs.existsSync(file)) throw new Error(`${file} is missing: check out Anfractus/diptych there and run npx tsc -b packages/protocol.`);
  return import(pathToFileURL(file).href);
}

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

export const readIndex = () => JSON.parse(fs.readFileSync(indexFile, 'utf8'));

/** index.json as it is kept: two spaces, one line at the end, so changes read well. */
export const formatIndex = (index) => `${JSON.stringify(index, null, 2)}\n`;

/** The fields of an entry that come from the extension's own manifest. */
export function fromManifest(m) {
  return {
    id: m.id,
    name: m.name,
    publisher: m.publisher,
    description: m.description,
    version: m.version,
    license: m.license,
    mark: m.provider.mark,
    billing: m.provider.billing,
    auth: m.provider.auth.type,
    protocol: m.protocol,
  };
}

/** A file's bytes, over https only, and no more than `max` bytes of them. */
export async function download(url, max) {
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000), headers: { 'user-agent': 'diptych-extensions-check' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (!res.url.startsWith('https://')) throw new Error(`it came from ${res.url}, not over https`);
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body ?? []) {
    size += chunk.byteLength;
    if (size > max) {
      await res.body.cancel().catch(() => undefined);
      throw new Error('it is larger than the catalog says');
    }
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export const LICENSE_FILE = /^(?:LICEN[CS]E|COPYING)(?:\.(?:md|txt))?$/i;
