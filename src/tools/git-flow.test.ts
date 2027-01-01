import {$} from 'bun';
import {afterAll, beforeAll, describe, expect, test} from 'bun:test';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {isValidBranch, mergeProblem} from './git-flow.ts';
import {gitEnv} from './testing.ts';

describe('rules', () => {
  test.each(['main', 'develop', 'feature/a', 'bugfix/a-1', 'release/0.1.0'])(
    'accepts branch %s',
    name => expect(isValidBranch(name)).toBe(true),
  );
  test.each(['a', 'feature/', 'feature/A', 'release/0.1', 'hotfix/x'])(
    'rejects branch %s',
    name => expect(isValidBranch(name)).toBe(false),
  );
  test('only release and hotfix reach main', () => {
    expect(mergeProblem('main', 'release/0.1.0')).toBeNull();
    expect(mergeProblem('main', 'hotfix/0.1.1')).toBeNull();
    expect(mergeProblem('main', 'develop')).not.toBeNull();
    expect(mergeProblem('main', 'feature/a')).not.toBeNull();
    expect(mergeProblem('develop', 'feature/a')).toBeNull();
    expect(mergeProblem('develop', 'main')).not.toBeNull();
  });
});

describe('from a feature to a hotfix', () => {
  const tool = join(import.meta.dir, 'git-flow.ts');
  const env = {...gitEnv(), HEAD_BRANCH: '', BASE_BRANCH: ''};
  let dir = '';
  const sh = (command: string) =>
    $`bash -c ${command}`.cwd(dir).env(env).quiet().nothrow();
  const ok = async (command: string) => {
    const result = await sh(command);
    if (result.exitCode !== 0) throw new Error(result.stderr.toString());
    return result.stdout.toString().trim();
  };
  const flow = (args: string) => `bun ${tool} ${args}`;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'git-flow-'));
    await Bun.write(join(dir, 'package.json'), '{\n  "version": "0.0.0"\n}\n');
    await Bun.write(join(dir, 'CHANGELOG.md'), '# Changelog\n');
    await Bun.write(join(dir, 'Makefile'), 'verify:\n\t@test ! -e broken\n');
    await ok('git init -b main && git config user.name T');
    await ok('git config user.email t@example.com');
    await ok('git add -A && git commit -m "Initial commit"');
    await ok('git branch develop');
  });
  afterAll(() => rm(dir, {recursive: true, force: true}));

  test('a release needs a feature or a fix', async () => {
    const result = await sh(flow('release-start'));
    expect(result.exitCode).toBe(1);
    expect(await ok('git branch --show-current')).toBe('main');
  });

  test('a feature reaches develop', async () => {
    await ok(flow('feature-start page'));
    await ok('touch page && git add page && git commit -m "feat: add a page"');
    await ok(flow('feature-finish'));
    expect(await ok('git branch --show-current')).toBe('develop');
    expect(await ok('git log -1 --format=%s')).toBe(
      "Merge branch 'feature/page' into develop",
    );
  });

  test('a failed verification stops the release', async () => {
    await ok(flow('release-start'));
    expect(await ok('git branch --show-current')).toBe('release/0.1.0');
    expect(await ok('cat package.json')).toContain('"0.1.0-rc.1"');
    await ok('touch broken && git add broken && git commit -m "test: break"');
    expect((await sh(flow('release-candidate'))).exitCode).not.toBe(0);
    expect((await sh(flow('release-finish'))).exitCode).not.toBe(0);
    expect(await ok('git tag')).toBe('');
    await ok('git rm broken && git commit -m "test: repair"');
  });

  test('candidates are numbered and stay on the release branch', async () => {
    await ok(flow('release-candidate'));
    const repeated = await sh(flow('release-candidate'));
    expect(repeated.stderr.toString()).toContain('nothing has changed');
    await ok('git commit --allow-empty -m "fix: a detail"');
    await ok(flow('release-candidate'));
    expect(await ok('git tag')).toBe('v0.1.0-rc.1\nv0.1.0-rc.2');
    expect(await ok('git show v0.1.0-rc.2:package.json')).toContain('rc.2"');
    expect(await ok(flow('release-notes'))).toBe('### Added\n\n- add a page');
    expect(await ok('git log --format=%s main')).toBe('Initial commit');
  });

  test('a release gets a version, a changelog and a tag', async () => {
    await ok(flow('release-finish'));
    expect(await ok('git show v0.1.0:package.json')).toContain('"0.1.0"');
    expect(await ok('git merge-base --is-ancestor v0.1.0 main && echo y')).toBe(
      'y',
    );
    expect(await ok(flow('release-notes'))).toBe('### Added\n\n- add a page');
  });

  test('a hotfix reaches main and develop', async () => {
    await ok(flow('hotfix-start'));
    await ok('touch fix && git add fix && git commit -m "fix: repair it"');
    await ok(flow('hotfix-finish'));
    expect(await ok('git tag | grep -v rc')).toBe('v0.1.0\nv0.1.1');
    expect(await ok('git show develop:CHANGELOG.md')).toContain('repair it');
    expect(await ok('git show main:CHANGELOG.md')).toContain('repair it');
  });

  test('the next version starts from the hotfix', async () => {
    await ok(flow('feature-start next'));
    await ok('touch n && git add n && git commit -m "fix: n"');
    await ok(flow('feature-finish'));
    await ok(flow('release-start'));
    expect(await ok('git branch --show-current')).toBe('release/0.1.2');
    const notes = await ok(flow('release-notes'));
    expect(notes).toBe('### Fixed\n\n- n');
  });

  test('commits made straight on main are found', async () => {
    await ok('git switch main');
    await ok(flow('check-flow'));
    expect((await sh(flow('check-commit'))).exitCode).toBe(1);
    await ok('git commit --allow-empty -m "feat: shortcut"');
    expect((await sh(flow('check-flow'))).exitCode).toBe(1);
  });
});
