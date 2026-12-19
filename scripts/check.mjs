// Checks index.json the way Diptych reads it, then downloads every file it
// lists, checks each against its size and SHA-256, and checks each
// extension's manifest against its entry.
//
//   node scripts/check.mjs [--diptych <checkout>] [--offline]
//
// --diptych   a checkout of Anfractus/diptych with its protocol built
//             (default: ./diptych)
// --offline   check index.json only, without downloading
import fs from 'node:fs';
import { LICENSE_FILE, diptychRules, download, formatIndex, fromManifest, indexFile, readArgs, sha256 } from './common.mjs';

// A problem is said in a line, without a stack.
process.on('uncaughtException', (err) => {
  console.error(err.message);
  process.exit(1);
});

const { opts } = readArgs(process.argv.slice(2), ['offline']);
const rules = await diptychRules(opts.diptych);
const problems = [];

const text = fs.readFileSync(indexFile, 'utf8');
const index = JSON.parse(text);
if (text !== formatIndex(index)) problems.push('index.json: keep it as scripts/publish.mjs writes it (two spaces, one line at the end).');

const { skipped } = rules.checkCatalog(index);
for (const s of skipped) problems.push(`Diptych would leave this out: ${s}`);

if (!opts.offline && skipped.length === 0) {
  for (const entry of index.extensions) {
    const label = `${entry.id} ${entry.version}`;
    const got = new Map();
    for (const file of entry.files) {
      try {
        const bytes = await download(file.url, file.size);
        if (bytes.length !== file.size) throw new Error(`it is ${bytes.length} bytes, not ${file.size}`);
        if (sha256(bytes) !== file.sha256) throw new Error('its SHA-256 is not the one listed');
        got.set(file.path, bytes);
      } catch (err) {
        problems.push(`${label}: ${file.path} from ${file.url}: ${err.message}`);
      }
    }
    const raw = got.get('extension.json');
    if (!raw) continue;
    let manifest;
    try {
      manifest = rules.checkManifest(JSON.parse(raw.toString('utf8')));
    } catch (err) {
      problems.push(`${label}: its extension.json cannot be used: ${err.message}`);
      continue;
    }
    const want = fromManifest(manifest);
    for (const [k, v] of Object.entries(want)) {
      if (entry[k] !== v) problems.push(`${label}: its entry says ${k} is ${JSON.stringify(entry[k])}, its extension.json says ${JSON.stringify(v)}.`);
    }
    const paths = entry.files.map((f) => f.path);
    if (!paths.includes(manifest.main)) problems.push(`${label}: ${manifest.main}, its main file, is not listed.`);
    if (!paths.some((p) => LICENSE_FILE.test(p))) problems.push(`${label}: it lists no LICENSE file.`);
    console.log(`${label}: ${entry.files.length} files checked`);
  }
}

if (problems.length) {
  console.error(problems.map((p) => `- ${p}`).join('\n'));
  process.exit(1);
}
console.log(`The catalog is fine: ${index.extensions.length} extensions${opts.offline ? ' (files not downloaded)' : ''}.`);
