import {execFileSync} from 'node:child_process';
import path from 'node:path';

import fs from 'fs-extra';

const projectRoot = path.resolve(import.meta.dirname, '..');
const {targets} = await fs.readJson(path.join(projectRoot, 'package.json')).then((manifest) => manifest.pkg);

execFileSync(process.execPath, [path.join(projectRoot, 'scripts/prepare-npm-package.mjs')], {stdio: 'inherit'});

// pkg walks the dependencies of the manifest it packages. The published manifest has none, so packaging the
// prepared npm directory keeps the runtime dependencies of the repository out of the executable.
execFileSync(
  'pkg',
  [
    path.join(projectRoot, 'artifacts/npm-package'),
    '-t',
    targets.join(','),
    '--no-bytecode',
    '--public',
    '--options=enable-source-maps',
    '--out-path',
    path.join(projectRoot, 'dist-pkg'),
  ],
  {stdio: 'inherit'},
);
