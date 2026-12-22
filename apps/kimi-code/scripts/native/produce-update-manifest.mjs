import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const [, , inputDir, tag] = process.argv;
if (!inputDir || !tag) {
  console.error('Usage: produce-update-manifest.mjs <input-dir> <release-tag>');
  process.exit(1);
}

const version = tag
  .replace(/^cli-v/, '')
  .replace(/^@moonshot-ai\/kimi-code@/, '')
  .replace(/^v/, '');

async function sha256File(path) {
  return await new Promise((resolveHash, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(path);
    stream.on('error', reject);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolveHash(hash.digest('hex')));
  });
}

async function requireTool(command, args) {
  try {
    await execFileAsync(command, args);
  } catch {
    throw new Error(`${command} is required on PATH to build the CLI update manifest`);
  }
}

await requireTool('unzip', ['-v']);
await requireTool('zstd', ['--version']);

const entries = await readdir(inputDir);
const zipFiles = entries.filter((entry) => /^ohippo-[a-z0-9-]+\.zip$/.test(entry));
if (zipFiles.length === 0) {
  throw new Error(`No ohippo-<target>.zip files found in ${resolve(inputDir)}`);
}

const platforms = {};
for (const zipFile of zipFiles.sort()) {
  const target = basename(zipFile, '.zip').replace(/^ohippo-/, '');
  const executableName = target.startsWith('win32') ? 'ohippo.exe' : 'ohippo';
  const binaryName = target.startsWith('win32') ? `ohippo-${target}.exe` : `ohippo-${target}`;
  const zstName = `ohippo-${target}.zst`;
  const workDir = await mkdtemp(join(tmpdir(), `ohippo-update-${target}-`));
  try {
    await execFileAsync('unzip', ['-o', resolve(inputDir, zipFile), '-d', workDir]);
    const exePath = join(workDir, executableName);
    try {
      await stat(exePath);
    } catch {
      throw new Error(`${zipFile} does not contain ${executableName}`);
    }

    const binaryChecksum = await sha256File(exePath);
    const zstPath = resolve(inputDir, zstName);
    await execFileAsync('zstd', ['-T0', '-12', '-q', '-f', '-o', zstPath, exePath]);
    const zstChecksum = await sha256File(zstPath);

    platforms[target] = {
      filename: binaryName,
      checksum: binaryChecksum,
      compressed: { filename: zstName, checksum: zstChecksum },
    };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

const manifest = { version, tag, platforms };
const manifestPath = resolve(inputDir, 'manifest.json');
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${manifestPath} (${Object.keys(platforms).length} platforms)`);
