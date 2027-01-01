/**
 * Turns a copy of this template into a new project, then removes itself.
 * Reads NAME, DESCRIPTION and TYPESCRIPT from the environment, because Make
 * passes its variables there without any quoting problems.
 */
import {$} from 'bun';
import {rm} from 'node:fs/promises';

/** The first commit of the template. GitHub does not copy it to new projects. */
const TEMPLATE_ROOT = 'feat: add the repository template';
/** MIT asks to keep its text with the files that a project takes over. */
const NOTICE = `# Notice

The tools, configuration and documentation setup of this project come from [standard-template](https://github.com/Jakub-Ptaszkiewicz/standard-template). The license below covers only those files, not the rest of the project.
`;
/** Files with <template> and <typescript> blocks. */
const MARKED = [
  'Makefile',
  'Dockerfile',
  'CLAUDE.md',
  'README.md',
  '.github/workflows/verify.yml',
];
const SAMPLE = ['src/main.ts', 'src/greeting.ts', 'src/greeting.test.ts'];

/** Removes a marked block, or only its markers when `keep` is true. */
export function resolveBlocks(text: string, tag: string, keep: boolean) {
  const marker = (name: string) => `[^\\n]*<${name}>[^\\n]*\\n`;
  const block = new RegExp(
    `${marker(tag)}([\\s\\S]*?)${marker(`/${tag}`)}`,
    'g',
  );
  return text.replace(block, keep ? '$1' : '');
}

export function inputProblem(name: string, description: string) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) {
    return 'pass NAME=... with lowercase letters, digits and hyphens.';
  }
  if (!description || description.length >= 120 || description.includes('\n')) {
    return 'pass DESCRIPTION="..." in one line, shorter than 120 characters.';
  }
  return null;
}

async function main() {
  const fail = (message: string): never => {
    console.error(`init: ${message}`);
    process.exit(1);
  };
  const name = process.env['NAME'] ?? '';
  const description = (process.env['DESCRIPTION'] ?? '').trim();
  const typescript = process.env['TYPESCRIPT'] !== 'no';
  const problem = inputProblem(name, description);
  if (problem) fail(problem);

  // Check everything before the first change.
  const ask = async (...args: string[]) =>
    (await $`git ${args}`.nothrow().quiet()).stdout.toString().trim();
  if (!(await ask('rev-parse', '--verify', 'HEAD'))) {
    fail('run git init -b main and make the first commit.');
  }
  for (const key of ['user.name', 'user.email']) {
    if (!(await ask('config', '--get', key))) {
      fail(`Git does not know you. Run: git config --global ${key} "..."`);
    }
  }
  // Otherwise the first release would count and describe the template's commits.
  const inherited =
    (await ask('tag', '--list', 'v*')) ||
    (await ask('log', '--format=%h', '--grep', `^${TEMPLATE_ROOT}$`));
  if (inherited) {
    fail(
      'this copy has the version history of the template. Create the project ' +
        'with gh repo create --template, as README.md describes.',
    );
  }
  if (await ask('status', '--porcelain'))
    fail('the working tree is not clean.');

  if (!(await ask('branch', '--list', 'main'))) await $`git branch main`;
  const hasDevelop =
    (await ask('branch', '--list', 'develop')) ||
    (await ask('branch', '--remotes', '--list', 'origin/develop'));
  await $`git switch ${hasDevelop ? [] : ['--create']} develop`;
  await $`git switch --create feature/project-setup`;

  const author = await ask('config', '--get', 'user.name');
  const readme = await Bun.file('.template/README.md').text();
  await Bun.write(
    'README.md',
    readme
      .replaceAll('{{name}}', () => name)
      .replaceAll('{{author}}', () => author)
      .replaceAll('{{description}}', () => description),
  );
  for (const file of MARKED) {
    const text = await Bun.file(file).text();
    const project = resolveBlocks(text, 'template', false);
    await Bun.write(file, resolveBlocks(project, 'typescript', typescript));
  }

  const pkg = await Bun.file('package.json').json();
  const old = pkg.name as string;
  const renamed = {
    ...pkg,
    name,
    description,
    version: '0.0.0',
    license: 'UNLICENSED',
  };
  await Bun.write('package.json', JSON.stringify(renamed, null, 2));
  const lock = await Bun.file('bun.lock').text();
  await Bun.write(
    'bun.lock',
    lock.replace(`"name": "${old}"`, `"name": "${name}"`),
  );
  const changelog = await Bun.file('CHANGELOG.md').text();
  await Bun.write('CHANGELOG.md', changelog.split(/^## \[/m)[0] ?? '');

  const license = await Bun.file('LICENSE').text();
  await Bun.write('src/tools/NOTICE.md', `${NOTICE}\n${license}`);

  const obsolete = [
    'LICENSE',
    '.template',
    'src/tools/init.ts',
    'src/tools/init.test.ts',
  ];
  for (const path of [...obsolete, ...(typescript ? [] : SAMPLE)]) {
    await rm(path, {recursive: true});
  }
  await $`bunx --bun prettier --write --log-level warn .`;

  await $`git add --all`;
  await $`git commit --message ${`chore: set up ${name}`}`;
  await $`git switch develop`;
  await $`git merge --no-ff feature/project-setup --message ${"Merge branch 'feature/project-setup' into develop"}`;
  await $`git branch --delete feature/project-setup`;
  console.log(
    `\n${name} is ready on develop. Next:\n` +
      '  1. Push main and develop to GitHub.\n' +
      '  2. Set up the Kanban board: src/docs/content/docs/development/board.md\n' +
      '  3. Start working: make feature-start NAME=...',
  );
}

if (import.meta.main) await main();
