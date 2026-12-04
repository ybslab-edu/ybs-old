// Offline only. Generated files must be refreshed from the pinned F1 exporter.
import {execFileSync} from 'node:child_process';
import {mkdtemp, mkdir, readFile, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('..', import.meta.url));
const sourceCommit = '18f63397135b713a6f4442db1454239656328a92';
const baselineCommit = 'a38519a30a15e774046b73b2641290dbfdeced6d';
const legacyShellCommit = 'a0445ecc6b2c7583ae30b1ad13be610e30707b1b';
const legacyShellDigest = 'ed72005f9f3c442d78a0c79e50042586aea97823f8c6c96da023653405bc3ff1';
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
// F1 owns teaching code; the installed legacy main owns XP and synchronization.
// Reconcile these in the generator so no generated file needs a manual edit.
const legacyShell = await readFile(join(root, 'assets/shell.js'), 'utf8');
assert.equal(sha(legacyShell), legacyShellDigest, 'legacy shell must match the reviewed main');
const originalShell = execFileSync('git', ['-C', root, 'show', baselineCommit + ':assets/shell.js'], {encoding:'utf8'});
const sections = [
  ['const shellCreateXP =', '// 管理關卡切換、題目重抽與作答狀態。'],
  ['const shellCreateSync =', '// 常用小工具：亂數挑選']
];
function section(text, start, end) {
  const from = text.indexOf(start), to = text.indexOf(end, from);
  assert.ok(from >= 0 && to > from, 'legacy section boundaries must exist');
  return text.slice(from, to);
}
let unchangedOriginal = originalShell, unchangedMain = legacyShell;
let shell = await readFile(join(output, 'old/assets/dualsite-u206-shell.mjs'), 'utf8');
for (const [start, end] of sections) {
  const original = section(originalShell, start, end), current = section(legacyShell, start, end);
  assert.equal(section(shell, start, end), original, 'F1 must preserve the legacy section');
  shell = shell.replace(original, current);
  unchangedOriginal = unchangedOriginal.replace(original, '');
  unchangedMain = unchangedMain.replace(current, '');
}
assert.equal(unchangedMain, unchangedOriginal, 'main changes outside XP/sync require explicit integration');
// u2-06 專用登入卡片；不變更固定的共用教學來源或其他活動。
shell = shell.replace('<section class="gate" id="gate">', '<section class="gate" id="gate">\n  <a href="../../" class="linkbtn" style="align-self:flex-start">← YBS Lab</a>')
  .replace('home.hidden = active;', 'home.hidden = true;')
  .replace('登入不了？改填班級座號', '訪客登入');
// 舊站作答草稿（重新整理可續作）；u2-07 由此外框再產生，一併套用。
shell = shell.replace("from '../shared/activity-flow.mjs';\n", "from '../shared/activity-flow.mjs';\nimport {shellAttachDraft} from './dualsite-draft.mjs';\n")
  .replace('shellCreateLogin(s), shellCreateSync(s));\n', 'shellCreateLogin(s), shellCreateSync(s));\n  shellAttachDraft(s);\n');
assert.equal((shell.match(/shellAttachDraft/g) || []).length, 2, 'draft hook must be installed once');
// 草稿模組以內容版本載入（import map），改版時不會沿用舊快取。
const draftVersion = 'draft-' + sha(await readFile(join(root, 'assets/dualsite-draft.mjs'))).slice(0, 12);
const draftImportMap = '<script type="importmap">' + JSON.stringify({imports:{'../../assets/dualsite-draft.mjs':'../../assets/dualsite-draft.mjs?v=' + draftVersion}}) + '</script>\n';
const htmlPath = '115-g9/u2-06/index.html';
let html = await readFile(join(output, 'old', htmlPath), 'utf8');
html = html.replace('</head>', draftImportMap + '</head>').replace('login.js?v=20261121pr8', 'login.js?v=20261130hidden1')
  .replace('dualsite-u206-shell.mjs"', 'dualsite-u206-shell.mjs?v=20261204draft1&u206=20261127sheet2"');
for (const [path, bytes] of [['assets/dualsite-u206-shell.mjs', shell], [htmlPath, html]]) {
  await writeFile(join(output, 'old', path), bytes);
  exported.generated['old/' + path] = sha(bytes);
}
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
  legacyShellCommit,
  legacyShellDigest,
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
