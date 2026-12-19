// Adds an extension to index.json, or a newer version of one listed already.
// It reads the extension's built folder, checks its manifest with Diptych's
// own rules, and lists every file with the address it will be downloaded from
// and its SHA-256.
//
//   node scripts/publish.mjs <folder> --base <address the files are kept at>
//       [--source <address of its source>] [--verified] [--diptych <checkout>]
//
// --base       the https address each file's path is added to, such as a
//              release's download address ending in /
// --source     where its source can be read; shown as its homepage
// --verified   its publisher's identity has been confirmed
// --diptych    a checkout of Anfractus/diptych with its protocol built
//              (default: ./diptych)
import fs from 'node:fs';
import path from 'node:path';
import { LICENSE_FILE, diptychRules, formatIndex, fromManifest, indexFile, readArgs, readIndex, sha256 } from './common.mjs';

// A problem is said in a line, without a stack.
process.on('uncaughtException', (err) => {
  console.error(err.message);
  process.exit(1);
});

const { opts, rest } = readArgs(process.argv.slice(2), ['verified']);
if (rest.length !== 1 || !opts.base) {
  console.error('Usage: node scripts/publish.mjs <folder> --base <https address> [--source <https address>] [--verified] [--diptych <checkout>]');
  process.exit(2);
}
const folder = path.resolve(rest[0]);
const rules = await diptychRules(opts.diptych);

const base = new URL(opts.base.endsWith('/') ? opts.base : `${opts.base}/`);
if (base.protocol !== 'https:') throw new Error('--base must be an https address.');

const manifest = rules.checkManifest(JSON.parse(fs.readFileSync(path.join(folder, 'extension.json'), 'utf8')));

/** Every file in the folder, as paths separated by /. */
function filesIn(dir, prefix = '') {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .flatMap((d) => {
      const rel = prefix ? `${prefix}/${d.name}` : d.name;
      if (d.isDirectory()) return filesIn(path.join(dir, d.name), rel);
      if (!d.isFile()) throw new Error(`${rel} is neither a file nor a folder.`);
      return [rel];
    });
}

const names = filesIn(folder);
if (!names.includes(manifest.main)) throw new Error(`${manifest.main}, the file extension.json names as main, is not in the folder.`);
if (!names.some((n) => LICENSE_FILE.test(n))) throw new Error('The folder has no LICENSE file.');

const files = names.map((p) => {
  const bytes = fs.readFileSync(path.join(folder, ...p.split('/')));
  const url = new URL(p.split('/').map(encodeURIComponent).join('/'), base).href;
  return { path: p, url, sha256: sha256(bytes), size: bytes.length };
});

const entry = { ...fromManifest(manifest), verified: opts.verified === true, files };
if (opts.source) entry.homepage = opts.source;

const index = readIndex();
const before = rules.checkCatalog(index);
if (before.skipped.length) throw new Error(`index.json has entries Diptych would leave out; fix them first:\n${before.skipped.join('\n')}`);

const at = index.extensions.findIndex((e) => e.id === manifest.id);
if (at >= 0 && rules.compareVersions(manifest.version, index.extensions[at].version) <= 0) {
  throw new Error(`index.json lists ${manifest.id} ${index.extensions[at].version} already. Raise the version in extension.json to publish it again.`);
}
// The order of the fields Diptych shows, then what installing takes.
const ordered = {
  id: entry.id,
  name: entry.name,
  publisher: entry.publisher,
  verified: entry.verified,
  description: entry.description,
  version: entry.version,
  license: entry.license,
  mark: entry.mark,
  billing: entry.billing,
  auth: entry.auth,
  ...(entry.homepage ? { homepage: entry.homepage } : {}),
  protocol: entry.protocol,
  files: entry.files,
};
if (at >= 0) index.extensions[at] = ordered;
else index.extensions.push(ordered);

const after = rules.checkCatalog(index);
if (after.skipped.length) throw new Error(`Diptych would leave this entry out:\n${after.skipped.join('\n')}`);

fs.writeFileSync(indexFile, formatIndex(index));
console.log(`${at >= 0 ? 'Updated' : 'Added'} ${manifest.name} ${manifest.version} (${manifest.id}), ${files.length} files.`);
