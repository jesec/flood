import path from 'node:path';

import fs from 'fs-extra';

const projectRoot = path.resolve(import.meta.dirname, '..');
const outputDirectory = path.join(projectRoot, 'artifacts', 'npm-package');
const distributionDocuments = ['CHANGELOG.md', 'LICENSE', 'README.md', 'SECURITY.md'];
// The published package is self-contained, so only identity and entry-point metadata leaves the repository.
const publishedFields = [
  'name',
  'version',
  'description',
  'type',
  'keywords',
  'license',
  'repository',
  'bugs',
  'bin',
  'engines',
];

const projectManifest = await fs.readJson(path.join(projectRoot, 'package.json'));
const manifest = Object.fromEntries(
  publishedFields
    .filter((field) => projectManifest[field] !== undefined)
    .map((field) => [field, projectManifest[field]]),
);

const distDirectory = path.join(projectRoot, 'dist');
if (!(await fs.pathExists(path.join(distDirectory, 'index.js')))) {
  throw new Error('dist/index.js is missing; run "pnpm run build" before preparing the npm package');
}

await fs.remove(outputDirectory);
await fs.ensureDir(outputDirectory);
await fs.copy(distDirectory, path.join(outputDirectory, 'dist'));
for (const document of distributionDocuments) {
  await fs.copy(path.join(projectRoot, document), path.join(outputDirectory, document));
}
await fs.outputJson(path.join(outputDirectory, 'package.json'), manifest, {spaces: 2});

console.log(`Prepared the npm package at ${path.relative(projectRoot, outputDirectory)}`);
