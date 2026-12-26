import { createHash } from 'node:crypto';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, symlinkSync } from 'node:fs';
import { delimiter, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { inspectArchive, integrityOf, stageArchive, verifyInstalled } from './cli-archive.mjs';
import { exerciseInstalled } from './cli-exercise.mjs';
import { outputTail, report, resultsOf, run } from './results.mjs';

export const PACKAGE = 'ohippo';
export const POSTINSTALL_WARNING = '[ohippo] postinstall warning';
export const POSTINSTALL_COMMAND = 'node scripts/postinstall.mjs';

const REPO = resolve(import.meta.dirname, '../..');
const APP = join(REPO, 'apps', 'ohippo-code');
const SMOKE = join(APP, 'scripts', 'smoke.mjs');
const USAGE = 'Usage: node scripts/release-smoke/cli.mjs --work <dir outside the repository> [--tarball <file> --expected-version <version> --integrity <sha512-SRI>] [--exercise] [--global] [--previous <npm spec>] [--export-entry] [--results <file>]\n--export-entry writes TESTKIT_CLI_ENTRY to $GITHUB_ENV once the installed package passes the bundle smoke, even if a later check fails.';

export function installedPackageDir(prefix, layout, platform = process.platform) {
  const modules = layout === 'global' && platform !== 'win32' ? join(prefix, 'lib', 'node_modules') : join(prefix, 'node_modules');
  return join(modules, ...PACKAGE.split('/'));
}

export function installedBin(prefix, layout, platform = process.platform) {
  const name = platform === 'win32' ? 'ohippo.cmd' : 'ohippo';
  if (layout === 'local') return join(prefix, 'node_modules', '.bin', name);
  return platform === 'win32' ? join(prefix, name) : join(prefix, 'bin', name);
}

export function globalBinDir(prefix, platform = process.platform) {
  return platform === 'win32' ? prefix : join(prefix, 'bin');
}

export function isOutside(root, path) {
  const fromRoot = relative(realpathSync(root), realpathSync(path));
  return fromRoot === '..' || fromRoot.startsWith(`..${sep}`) || isAbsolute(fromRoot);
}

export function withPathFirst(env, dir) {
  const key = Object.keys(env).find((name) => name.toUpperCase() === 'PATH') ?? 'PATH';
  return { ...env, [key]: `${dir}${delimiter}${env[key] ?? ''}` };
}

function onlyTarball(dir) {
  const tarballs = readdirSync(dir).filter((name) => name.endsWith('.tgz'));
  if (tarballs.length !== 1) throw new Error(`Expected one .tgz in ${dir}, found ${tarballs.length}: ${tarballs.join(', ')}`);
  return join(dir, tarballs[0]);
}

function digestOf(file) {
  return existsSync(file) ? createHash('sha256').update(readFileSync(file)).digest('hex') : undefined;
}

function isolatedHome(work) {
  const home = join(work, 'home');
  mkdirSync(home, { recursive: true });
  return { HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: join(home, '.config'), XDG_DATA_HOME: join(home, '.local', 'share') };
}

function versionCheck(title, command, args, expected, options) {
  const result = run(command, args, options);
  if (!result.ok) return { title, passed: false, note: result.note };
  const passed = result.output.includes(expected);
  return { title, passed, note: passed ? '' : `printed ${JSON.stringify(outputTail(result.output, 5))} instead of version ${expected}` };
}

function npmPaths(prefix) {
  const from = realpathSync(join(prefix, 'bin'));
  const node = join(from, 'node');
  if (!existsSync(node)) throw new Error(`Could not find ${node}`);
  const npm = join(realpathSync(join(prefix, 'lib', 'node_modules', 'npm')), 'bin', 'npm-cli.js');
  if (!existsSync(npm)) throw new Error(`Could not find ${npm}`);
  return { node, npm };
}

export function installTools(work) {
  const tools = join(work, 'tools');
  const requested = process.env.RELEASE_SMOKE_NODE_VERSION;
  mkdirSync(tools, { recursive: true });
  const home = isolatedHome(work);
  if (!requested) {
    const node = process.execPath;
    const name = process.platform === 'win32' ? 'node.exe' : 'node';
    const link = join(tools, name);
    if (!existsSync(link)) {
      try { symlinkSync(node, link); } catch { copyFileSync(node, link); }
    }
    return { npm: 'npm', env: { ...process.env, NODE_PATH: '', ...home, PATH: tools, npm_config_userconfig: join(work, 'home', '.npmrc') } };
  }
  const version = requested.replace(/^v/, '');
  const wanted = JSON.stringify({ node: version, npm: process.env.npm_package_manager ?? '' });
  const stamp = join(tools, 'node-version.json');
  const prefix = join(tools, 'node');
  const ready = existsSync(stamp) && readFileSync(stamp, 'utf8') === wanted;
  if (!ready) {
    if (existsSync(prefix)) throw new Error(`${prefix} already exists; clean the work directory instead of reusing a different Node install`);
    const installed = run('pnpm', ['env', 'use', '-g', version], { env: { ...process.env, PNPM_HOME: tools } });
    if (!installed.ok) throw new Error(installed.note);
    const built = run(realpathSync(join(tools, 'node')), [join(tools, 'pnpm', 'bin', 'pnpm.cjs'), 'add', '-g', '--allow-build=pnpm', 'pnpm'], { env: { ...process.env, PNPM_HOME: tools } });
    if (!built.ok) throw new Error(built.note);
    appendFileSync(stamp, wanted);
  }
  const { node, npm } = npmPaths(prefix);
  const bin = join(tools, 'bin');
  mkdirSync(bin, { recursive: true });
  const shim = process.platform === 'win32'
    ? `@echo off\r\n"${node}" "${npm}" %*\r\n`
    : `#!/bin/sh\nexec "${node}" "${npm}" "$@"\n`;
  const npmShim = join(bin, process.platform === 'win32' ? 'npm.cmd' : 'npm');
  if (!existsSync(npmShim)) appendFileSync(npmShim, shim, { mode: 0o755 });
  return { npm: npmShim, env: withPathFirst({ ...process.env, NODE_PATH: '', ...home, npm_config_userconfig: join(work, 'home', '.npmrc') }, bin) };
}

export function globalInstallProblem(result) {
  if (!result.ok) return result.note;
  if (result.output.includes(POSTINSTALL_WARNING)) return `postinstall warned:\n${outputTail(result.output)}`;
  const ran = result.output.split(/\r?\n/).some(line =>
    line.trim() === `> ${POSTINSTALL_COMMAND}` || line.trim() === `npm notice run ${POSTINSTALL_COMMAND}`);
  if (!ran) return `npm did not run the postinstall:\n${outputTail(result.output)}`;
  return '';
}

function globalInstallChecks({ work, tarball, version, localEntry, previous, tools }) {
  const prefix = join(work, 'global');
  mkdirSync(prefix, { recursive: true });
  const env = withPathFirst(tools.env, globalBinDir(prefix));
  const installs = previous === undefined ? [] : [{ title: `global install of ${previous}`, spec: previous }];
  installs.push({ title: previous === undefined ? 'global install' : `global install over ${previous}`, spec: tarball });
  const checks = [];
  for (const install of installs) {
    const result = run(tools.npm, ['install', '-g', '--prefix', prefix, '--no-audit', '--no-fund', '--foreground-scripts', '--dangerously-allow-all-scripts', install.spec], { cwd: work, env });
    const note = globalInstallProblem(result);
    checks.push({ title: install.title, passed: note === '', note });
    if (!result.ok) return checks;
  }
  const globalEntry = join(installedPackageDir(prefix, 'global'), 'dist', 'main.mjs');
  const same = digestOf(globalEntry) !== undefined && digestOf(globalEntry) === digestOf(localEntry);
  checks.push({ title: 'global install holds the packed dist/main.mjs', passed: same, note: same ? '' : `${globalEntry} is missing or differs from the packed one` });
  checks.push(versionCheck('global ohippo command prints the packed version', join(globalBinDir(prefix), process.platform === 'win32' ? 'ohippo.cmd' : 'ohippo'), ['--version'], version, { cwd: work, env }));
  return checks;
}

function packAndInstall({ work, global, previous, tarball: source, integrity, exercise, 'expected-version': expected }) {
  const checks = [];
  let tarball;
  const version = expected ?? JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8')).version;
  if (source !== undefined) {
    tarball = stageArchive(resolve(source), work, integrity);
  } else {
    const packDir = join(work, 'pack');
    mkdirSync(packDir, { recursive: true });
    const packed = run('pnpm', ['pack', '--pack-destination', packDir], { cwd: APP });
    checks.push({ title: 'pnpm pack', passed: packed.ok, note: packed.note });
    if (!packed.ok) return { checks };
    tarball = onlyTarball(packDir);
  }
  const tools = installTools(work);
  const inspected = inspectArchive(tarball, PACKAGE, version);
  checks.push({ title: 'tarball contains the published package layout', passed: true, note: '' });
  checks.push({ title: 'packaged README matches the minimum supported Node version', passed: inspected.node.agreement === true, note: inspected.node.agreement === true ? '' : `engines.node=${inspected.node.engines ?? '<missing>'}, README minimum=${inspected.node.readmeMinimum ?? '<missing>'}` });
  checks.push({ title: 'tarball web index points to packaged local assets', passed: inspected.missingIcons.length === 0, note: inspected.missingIcons.length === 0 ? '' : `icon links are missing: ${inspected.missingIcons.join(', ')}` });
  const localPrefix = join(work, 'local');
  mkdirSync(localPrefix, { recursive: true });
  const installed = run(tools.npm, ['install', '--prefix', localPrefix, '--no-audit', '--no-fund', tarball], { cwd: work, env: tools.env });
  checks.push({ title: 'npm install of the packed tarball', passed: installed.ok, note: installed.note });
  if (!installed.ok) return { checks, tarball, version, inspected };
  const entry = join(installedPackageDir(localPrefix, 'local'), 'dist', 'main.mjs');
  if (!existsSync(entry)) {
    checks.push({ title: 'installed package has dist/main.mjs', passed: false, note: `${entry} is missing` });
    return { checks, tarball, version, inspected };
  }
  const smoke = run(process.execPath, [SMOKE, '--entry', entry], { cwd: work });
  checks.push({ title: 'installed package passes the bundle smoke (--version, --help, export --help, web --help)', passed: smoke.ok, note: smoke.note });
  checks.push(versionCheck('installed bin shim prints the packed version', installedBin(localPrefix, 'local'), ['--version'], version, { cwd: work, env: tools.env }));
  try {
    verifyInstalled(installedPackageDir(localPrefix, 'local'), inspected.required);
    checks.push({ title: 'installed package files match the tarball contents', passed: true, note: '' });
  } catch (error) {
    checks.push({ title: 'installed package files match the tarball contents', passed: false, note: error.message });
  }
  if (global) checks.push(...globalInstallChecks({ work, tarball, version, localEntry: entry, previous, tools }));
  if (exercise) checks.push(...exerciseInstalled(work, entry));
  return { checks, tarball, entry: smoke.ok ? entry : undefined, version, inspected };
}

async function main() {
  const { values } = parseArgs({
    options: {
      work: { type: 'string' },
      results: { type: 'string' },
      global: { type: 'boolean', default: false },
      previous: { type: 'string' },
      'export-entry': { type: 'boolean', default: false },
      tarball: { type: 'string' },
      'expected-version': { type: 'string' },
      integrity: { type: 'string' },
      exercise: { type: 'boolean', default: false },
    },
  });
  const argv = process.argv.slice(2);
  const source = values.tarball !== undefined;
  if (values.work === undefined) throw new Error(USAGE);
  if (argv.includes('--global')) values.global = true;
  if (argv.includes('--export-entry')) values['export-entry'] = true;
  if (argv.includes('--exercise')) values.exercise = true;
  if (source && (values['expected-version'] === undefined || values.integrity === undefined)) throw new Error(USAGE);
  if (!source && (values['expected-version'] !== undefined || values.integrity !== undefined)) throw new Error(USAGE);
  const work = resolve(values.work);
  mkdirSync(work, { recursive: true });
  if (!isOutside(REPO, work)) throw new Error(`${work} is inside the repository; Node would find the workspace node_modules from there`);
  const errors = [];
  let outcome = { checks: [] };
  try {
    outcome = packAndInstall({ work, global: values.global, previous: values.previous, tarball: values.tarball, integrity: values.integrity, exercise: values.exercise, 'expected-version': values['expected-version'] });
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
  }
  for (const check of outcome.checks.filter((entry) => entry.passed)) console.log(`PASS ${check.title}`);
  const artifact = { kind: 'cli', version: outcome.version ?? null, file: outcome.tarball === undefined ? null : relative(work, outcome.tarball) };
  const results = resultsOf({ project: 'cli-package', platform: process.platform, artifact, errors, checks: outcome.checks });
  report(results, values.results);
  if (values['export-entry'] && outcome.entry !== undefined && process.env.GITHUB_ENV) appendFileSync(process.env.GITHUB_ENV, `TESTKIT_CLI_ENTRY=${outcome.entry}\n`);
  console.log(`${results.status === 'passed' ? 'Verified' : 'Could not verify'} ${PACKAGE}@${outcome.version ?? '?'} packed as ${outcome.tarball ?? 'nothing'}${outcome.entry === undefined ? '' : `, installed at ${outcome.entry}`}`);
  process.exitCode = results.status === 'passed' ? 0 : 1;
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) await main();
