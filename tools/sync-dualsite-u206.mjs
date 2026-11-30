// Offline only. Generated files must be refreshed from the pinned F1 exporter.
import {execFileSync} from 'node:child_process';
import {mkdtemp, mkdir, readFile, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('..', import.meta.url));
const sourceCommit = 'c9bff6b9f741e6a7957d52b06513e3773f7bd367';
const baselineCommit = 'a38519a30a15e774046b73b2641290dbfdeced6d';
const manifestPath = 'shared/activities/u2-06/generated.json';
const args = process.argv.slice(2);
const check = args.at(-1) === '--check';
if (check) args.pop();
if (args.length !== 2 || args[0] !== '--source') {
  throw Error('usage: node tools/sync-dualsite-u206.mjs --source F1_DIRECTORY [--check]');
}
const source = resolve(args[1]);
const git = (...argv) => execFileSync('git', ['-C', source, ...argv], {encoding:'utf8'}).trim();
assert.equal(git('rev-parse', 'HEAD'), sourceCommit, 'F1 source commit must match');
assert.equal(git('status', '--porcelain', '--untracked-files=no'), '', 'F1 tracked source must be clean');
const {exportDualsite, sha} = await import(pathToFileURL(join(source, 'tools/export-dualsite.mjs')));
const parent = await mkdtemp(join(tmpdir(), 'oldo1-export-'));
const output = join(parent, 'overlay');
const exported = await exportDualsite({output, oldRepo:root});
const files = Object.fromEntries(Object.entries(exported.generated)
  .filter(([path]) => path.startsWith('old/'))
  .map(([path, digest]) => [path.slice(4), digest]));
const manifest = {
  generated: 'DO NOT EDIT: regenerate with tools/sync-dualsite-u206.mjs',
  schema: 1,
  sourceRepository: 'ybslab-edu/ybslab-edu.github.io',
  sourceCommit,
  exporter: 'tools/export-dualsite.mjs',
  baselineCommit,
  canonicalDigest: exported.canonicalDigest,
  files
};
// Verify every byte before writing any file. No hand edits or embedded banners.
const contents = await Promise.all(Object.entries(files).map(async ([path, digest]) => {
  const bytes = await readFile(join(output, 'old', path));
  assert.equal(sha(bytes), digest, 'export digest: ' + path);
  if (check) assert.equal(sha(await readFile(join(root, path))), digest, 'installed digest: ' + path);
  return [path, bytes];
}));
const manifestBytes = JSON.stringify(manifest, null, 2) + '\n';
if (check) {
  assert.equal(await readFile(join(root, manifestPath), 'utf8'), manifestBytes, 'provenance must match');
} else {
  for (const [path, bytes] of [...contents, [manifestPath, manifestBytes]]) {
    await mkdir(dirname(join(root, path)), {recursive:true});
    await writeFile(join(root, path), bytes);
  }
}
console.log(JSON.stringify({status:'passed', mode:check?'check':'sync', sourceCommit,
  canonicalDigest:exported.canonicalDigest, files:contents.length, output}));
