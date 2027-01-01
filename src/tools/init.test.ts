import {$} from 'bun';
import {afterAll, describe, expect, test} from 'bun:test';
import {cp, mkdtemp, rm, symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checkReadme} from './check-structure.ts';
import {inputProblem, resolveBlocks} from './init.ts';
import {gitEnv} from './testing.ts';

test('blocks are kept without markers or removed', () => {
  const text = 'a\n# <x>\nb\n# </x>\nc\n<!-- <x> -->\nd\n<!-- </x> -->\n';
  expect(resolveBlocks(text, 'x', true)).toBe('a\nb\nc\nd\n');
  expect(resolveBlocks(text, 'x', false)).toBe('a\nc\n');
  expect(resolveBlocks(text, 'y', false)).toBe(text);
});

test('the name and the description are checked', () => {
  expect(inputProblem('my-app', 'Does "it" for $5.')).toBeNull();
  expect(inputProblem('My App', 'Does it.')).toContain('NAME');
  expect(inputProblem('my-app', '')).toContain('DESCRIPTION');
});

describe('README template', () => {
  test.each([true, false])('is correct, TypeScript: %s', async typescript => {
    const pkg = {name: 'my-app', description: 'Does it.'};
    const text = (await Bun.file('.template/README.md').text())
      .replaceAll('{{name}}', pkg.name)
      .replaceAll('{{description}}', pkg.description)
      .replaceAll('{{author}}', 'Ada');
    expect(text).not.toContain('{{');
    const readme = resolveBlocks(text, 'typescript', typescript);
    expect(checkReadme(readme, pkg)).toEqual([]);
  });
});

describe('a new project has a clean slate', () => {
  const dirs: string[] = [];
  afterAll(() => Promise.all(dirs.map(dir => rm(dir, {recursive: true}))));

  /** A copy like the one GitHub makes: the files in one new commit. */
  async function copy(message: string) {
    const dir = await mkdtemp(join(tmpdir(), 'init-'));
    dirs.push(dir);
    const files =
      await $`git ls-files --cached --others --exclude-standard`.text();
    for (const file of files.trim().split('\n')) {
      if (await Bun.file(file).exists()) await cp(file, join(dir, file));
    }
    await symlink(
      join(process.cwd(), 'node_modules'),
      join(dir, 'node_modules'),
    );
    const env = {...gitEnv(), NAME: 'my-app', DESCRIPTION: 'Does it.'};
    const run = async (command: string) => {
      const result = await $`bash -c ${command}`
        .cwd(dir)
        .env(env)
        .quiet()
        .nothrow();
      const output = `${result.stdout}${result.stderr}`.trim();
      return {ok: result.exitCode === 0, output};
    };
    await run('git init -b main && echo node_modules >> .git/info/exclude');
    await run(
      'git config user.name Ada && git config user.email t@example.com',
    );
    await run(`git add --all && git commit --message "${message}"`);
    return {run, read: (file: string) => Bun.file(join(dir, file)).text()};
  }

  test('its first release contains only its own changes', async () => {
    const {run, read} = await copy('Initial commit');
    const init = await run('bun src/tools/init.ts');
    expect(init.output).toContain('my-app is ready on develop');
    expect(JSON.parse(await read('package.json')).version).toBe('0.0.0');
    expect(JSON.parse(await read('package.json')).license).toBe('UNLICENSED');
    expect((await run('git ls-files LICENSE')).output).toBe('');
    const readme = await read('README.md');
    expect(readme).toContain('© Ada.');
    expect(readme).not.toContain('Ptaszkiewicz');
    // MIT requires both the copyright line and the permission text.
    const notice = await read('src/tools/NOTICE.md');
    expect(notice).toContain('Copyright (c) 2027 Kuba Ptaszkiewicz');
    expect(notice).toContain('Permission is hereby granted');
    expect(await read('CHANGELOG.md')).not.toContain('## [');
    expect((await run('git tag')).output).toBe('');

    await run('bun src/tools/git-flow.ts feature-start page');
    await run('git commit --allow-empty --message "feat: add a page"');
    await run('bun src/tools/git-flow.ts feature-finish');
    await run('bun src/tools/git-flow.ts release-start');
    expect(JSON.parse(await read('package.json')).version).toBe('0.1.0-rc.1');
    const [, ...sections] = (await read('CHANGELOG.md')).split('\n## ');
    expect(sections).toHaveLength(1);
    expect(sections[0]).toEndWith('### Added\n\n- add a page\n');
  }, 30_000);

  test('the history of the template is refused', async () => {
    const cloned = await copy('feat: add the repository template');
    const init = await cloned.run('bun src/tools/init.ts');
    expect(init.output).toContain('version history of the template');
    expect((await cloned.run('git branch')).output).toBe('* main');

    const tagged = await copy('Initial commit');
    await tagged.run('git tag v0.1.0');
    expect((await tagged.run('bun src/tools/init.ts')).ok).toBe(false);
  }, 30_000);
});
