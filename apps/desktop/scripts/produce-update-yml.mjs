import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readdir, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const [, , inputDir, tag, repo] = process.argv;
if (!inputDir || !tag) {
  console.error('Usage: produce-update-yml.mjs <input-dir> <release-tag> [github-repo]');
  process.exit(1);
}

const version = tag.replace(/^desktop-v/, '').replace(/^v/, '');
const repository = repo || process.env.GITHUB_REPOSITORY || 'ohippo-dev/ohippo-code';
const releaseBase = `https://github.com/${repository}/releases/download/desktop-v${version}`;

function yamlEscape(value) {
  return JSON.stringify(value);
}

async function sha512File(path) {
  return await new Promise((resolveHash, reject) => {
    const hash = createHash('sha512');
    const stream = createReadStream(path);
    stream.on('error', reject);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolveHash(hash.digest('base64')));
  });
}

const entries = (await readdir(inputDir)).sort();
const files = [];
for (const name of entries) {
  if (
    !/\.(exe|zip|dmg|AppImage|deb|rpm)$/.test(name) ||
    !name.startsWith(`Ohippo-${version}-`)
  ) {
    continue;
  }
  const filePath = resolve(inputDir, name);
  const info = await stat(filePath);
  if (!info.isFile()) continue;
  files.push({
    name,
    url: `${releaseBase}/${encodeURIComponent(name)}`,
    sha512: await sha512File(filePath),
    size: info.size,
  });
}

const groups = {
  "latest.yml": files.filter((file) => file.name.endsWith("-win-x64.exe")),
  "latest-mac.yml": [
    ...files.filter((file) => file.name.endsWith("-mac-arm64.zip")),
    ...files.filter((file) => file.name.endsWith("-mac-x64.zip")),
  ],
  "latest-linux.yml": [
    ...files.filter((file) => file.name.endsWith(".AppImage")),
    ...files.filter((file) => file.name.endsWith(".deb")),
    ...files.filter((file) => file.name.endsWith(".rpm")),
  ],
};

const releaseDate = new Date().toISOString();

for (const [ymlName, group] of Object.entries(groups)) {
  if (group.length === 0) {
    console.warn(`Skipping ${ymlName}: no matching release artifacts in ${resolve(inputDir)}`);
    continue;
  }
  const primary = group[0];
  const body = [
    `version: ${yamlEscape(version)}`,
    `files:`,
    ...group.flatMap((file) => [
      `  - url: ${yamlEscape(file.url)}`,
      `    sha512: ${yamlEscape(file.sha512)}`,
      `    size: ${file.size}`,
    ]),
    `path: ${yamlEscape(primary.url)}`,
    `sha512: ${yamlEscape(primary.sha512)}`,
    `releaseDate: ${yamlEscape(releaseDate)}`,
    `publishedAt: ${yamlEscape(releaseDate)}`,
    `rollout: []`,
    "",
  ].join("\n");
  const target = join(inputDir, ymlName);
  await writeFile(target, body);
  console.log(`Wrote ${target} (${group.length} files)`);
}
