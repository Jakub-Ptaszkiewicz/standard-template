/**
 * Git flow: starts and finishes branches, and guards branch names, protected
 * branches and merge sources. Used by the Makefile, Lefthook and CI, always
 * from the root of the repository. It never talks to a remote.
 */
import {$} from 'bun';
import {
  changelogSection,
  dateSection,
  finalVersion,
  insertSection,
  isSemver,
  nextCandidate,
  nextVersion,
  readSection,
} from './release.ts';

const BRANCH =
  /^(main|develop|(feature|bugfix)\/[a-z0-9][a-z0-9._-]*|(release|hotfix)\/\d+\.\d+\.\d+)$/;
const PROTECTED = ['main', 'develop'];

export const isValidBranch = (name: string) => BRANCH.test(name);

/** Explains why `source` may not be merged into `target`, or returns null. */
export function mergeProblem(target: string, source: string): string | null {
  if (!isValidBranch(source)) return `"${source}" is not a Git flow branch`;
  if (target === 'main' && !/^(release|hotfix)\//.test(source)) {
    return 'main accepts only release/* and hotfix/*';
  }
  if (target === 'develop' && source === 'main') {
    return 'merge the release branch into develop, not main';
  }
  return null;
}

function fail(message: string): never {
  console.error(`git-flow: ${message}`);
  process.exit(1);
}

const git = async (...args: string[]) => (await $`git ${args}`.text()).trim();
const tryGit = async (...args: string[]) => {
  const result = await $`git ${args}`.nothrow().quiet();
  return result.exitCode === 0 ? result.stdout.toString().trim() : null;
};
const currentBranch = () => git('branch', '--show-current');
const hasRef = async (ref: string) =>
  (await tryGit('show-ref', '--verify', ref)) !== null;

async function requireCleanTree() {
  if (await git('status', '--porcelain')) {
    fail('the working tree is not clean. Commit or stash your changes.');
  }
}

/** A fresh clone has only the default branch, so the other one is added. */
async function requireMainBranches() {
  for (const name of PROTECTED) {
    if (await hasRef(`refs/heads/${name}`)) continue;
    if (!(await hasRef(`refs/remotes/origin/${name}`))) {
      fail(`there is no branch "${name}".`);
    }
    await $`git branch --track ${name} origin/${name}`;
  }
}

const readVersion = async () =>
  ((await Bun.file('package.json').json()) as {version: string}).version;

async function writeVersion(version: string) {
  const text = await Bun.file('package.json').text();
  await Bun.write(
    'package.json',
    text.replace(/"version": "[^"]+"/, `"version": "${version}"`),
  );
}

const listTags = async () =>
  (await git('tag', '--list', 'v*', '--sort=-v:refname')).split('\n');

/**
 * The newest final release, not a candidate. Its tag is on main, so develop
 * cannot see it.
 */
const lastTag = async () =>
  (await listTags()).find(tag => isSemver(tag.slice(1)));

const today = () => new Date().toISOString().slice(0, 10);

async function createTag(tag: string) {
  const signed = (await tryGit('config', '--get', 'user.signingkey')) !== null;
  await $`git tag ${signed ? '--sign' : '--annotate'} ${tag} --message ${tag}`;
}

async function commitsSinceRelease() {
  const tag = await lastTag();
  const range = tag ? `${tag}..HEAD` : 'HEAD';
  const log = await git(
    'log',
    '--no-merges',
    '--format=%h%x1f%s%x1f%b%x1e',
    range,
  );
  return log
    .split('\x1e')
    .filter(entry => entry.trim())
    .map(entry => {
      const [hash = '', subject = '', body = ''] = entry.trim().split('\x1f');
      return {hash, subject, body};
    });
}

/** Writes the changelog section of a version, unless someone already did. */
async function describeVersion(version: string) {
  const changelog = await Bun.file('CHANGELOG.md').text();
  if (readSection(changelog, version) !== null) return;
  const commits = await commitsSinceRelease();
  const section = changelogSection(version, today(), commits);
  await Bun.write('CHANGELOG.md', insertSection(changelog, section));
}

async function startVersioned(kind: 'release' | 'hotfix', wanted: string) {
  await requireCleanTree();
  await requireMainBranches();
  const base = kind === 'release' ? 'develop' : 'main';
  const tag = await lastTag();
  if (kind === 'hotfix' && !tag) fail('nothing has been released yet.');
  const previous = tag?.slice(1) ?? '0.0.0';

  const start = await currentBranch();
  await $`git switch --quiet ${base}`;
  const back = async (message: string): Promise<never> => {
    await $`git switch --quiet ${start}`;
    return fail(message);
  };
  const [major, minor, patch] = previous.split('.').map(Number);
  const version =
    wanted ||
    (kind === 'hotfix'
      ? `${major}.${minor}.${Number(patch) + 1}`
      : nextVersion(previous, await commitsSinceRelease()));
  if (!version) {
    return back('no feat or fix since the last release. Pass VERSION=x.y.z.');
  }
  if (!isSemver(version)) return back('VERSION must look like 1.2.3.');
  if (Bun.semver.order(version, previous) <= 0) {
    return back(`${version} is not newer than ${previous}.`);
  }

  await $`git switch --create ${`${kind}/${version}`}`;
  // A hotfix is urgent and has no candidates.
  const first =
    kind === 'release' ? nextCandidate(version, await listTags()) : version;
  await writeVersion(first);
  if (kind === 'release') await describeVersion(version);
  await $`git commit --all --message ${`chore(release): set version ${first}`}`;
  console.log(
    kind === 'release'
      ? 'Review CHANGELOG.md, then run make release-candidate or make release-finish.'
      : 'Commit the fix, then run make hotfix-finish.',
  );
}

/** Tags the release branch, so that a version can be tried before it is final. */
async function tagCandidate() {
  const source = await currentBranch();
  if (!source.startsWith('release/')) fail('switch to a release/* branch.');
  await requireCleanTree();
  const here = await git('tag', '--points-at', 'HEAD');
  if (here) fail(`nothing has changed since ${here}.`);
  const wanted = source.slice('release/'.length);
  const version = nextCandidate(wanted, await listTags());
  if ((await readVersion()) !== version) {
    await writeVersion(version);
    await $`git commit --all --message ${`chore(release): set version ${version}`}`;
  }
  await $`make verify`;
  await requireCleanTree();
  await createTag(`v${version}`);
  console.log(
    `Tagged v${version} locally. Publish it with:\n` +
      `  git push --atomic origin ${source} v${version}`,
  );
}

async function mergeInto(target: string, source: string) {
  const suffix = target === 'main' ? '' : ` into ${target}`;
  await $`git switch ${target}`;
  await $`git merge --no-ff ${source} --message ${`Merge branch '${source}'${suffix}`}`;
}

async function finishVersioned(kind: 'release' | 'hotfix') {
  const source = await currentBranch();
  if (!source.startsWith(`${kind}/`)) fail(`switch to a ${kind}/* branch.`);
  const version = source.slice(kind.length + 1);
  const tag = `v${version}`;
  await requireCleanTree();
  await requireMainBranches();
  const current = await readVersion();
  if (finalVersion(current) !== version) {
    fail(`the version in package.json is not ${version}.`);
  }
  if (await hasRef(`refs/tags/${tag}`)) fail(`tag ${tag} already exists.`);
  await describeVersion(version);
  const changelog = await Bun.file('CHANGELOG.md').text();
  await Bun.write('CHANGELOG.md', dateSection(changelog, version, today()));
  if (current !== version) await writeVersion(version);
  if (await git('status', '--porcelain')) {
    const message =
      current === version
        ? `docs(release): describe version ${version}`
        : `chore(release): set version ${version}`;
    await $`git commit --all --message ${message}`;
  }

  // Nothing reaches main before the whole verification passes.
  await $`make verify`;
  await requireCleanTree();
  await mergeInto('main', source);
  await createTag(tag);
  // Candidates were published from the branch, which is not needed any more.
  const published = await hasRef(`refs/remotes/origin/${source}`);
  const publish =
    `git push --atomic origin main develop ${tag}` +
    (published ? ` :${source}` : '');
  try {
    await mergeInto('develop', source);
  } catch {
    fail(
      `${tag} is on main, but the merge into develop has conflicts. ` +
        `Resolve them, run git commit, then: ${publish}`,
    );
  }
  // Both branches contain it now, even if its remote copy is behind.
  await $`git branch --delete --force ${source}`;
  console.log(`Released ${tag} locally. Publish it with:\n  ${publish}`);
}

async function checkHistory() {
  const roots = (await git('rev-list', '--max-parents=0', 'HEAD')).split('\n');
  for (const name of PROTECTED) {
    const ref = (await hasRef(`refs/heads/${name}`)) ? name : `origin/${name}`;
    const log = await tryGit('log', '--first-parent', '--format=%H %P', ref);
    for (const line of log?.split('\n') ?? []) {
      const [hash = '', ...parents] = line.split(' ');
      if (parents.length < 2 && !roots.includes(hash)) {
        fail(`commit ${hash.slice(0, 9)} went straight to ${name}.`);
      }
    }
  }
}

const commands: Record<string, (arg: string) => Promise<void>> = {
  'feature-start': async name => {
    if (!isValidBranch(`feature/${name}`)) {
      fail('pass NAME=... with lowercase letters, digits and hyphens.');
    }
    await requireCleanTree();
    await requireMainBranches();
    await $`git switch --create ${`feature/${name}`} develop`;
  },
  'feature-finish': async () => {
    const name = await currentBranch();
    if (!/^(feature|bugfix)\//.test(name)) {
      fail('switch to a feature/* or bugfix/* branch.');
    }
    await requireCleanTree();
    await requireMainBranches();
    await mergeInto('develop', name);
    await $`git branch --delete ${name}`;
  },
  'release-start': version => startVersioned('release', version),
  'release-candidate': tagCandidate,
  'release-finish': () => finishVersioned('release'),
  'hotfix-start': version => startVersioned('hotfix', version),
  'hotfix-finish': () => finishVersioned('hotfix'),
  'release-notes': async () => {
    const version = finalVersion(await readVersion());
    const changelog = await Bun.file('CHANGELOG.md').text();
    const section = readSection(changelog, version);
    if (!section) fail(`CHANGELOG.md has no section for ${version}.`);
    console.log(section);
  },
  'check-branch': async () => {
    const name = await currentBranch();
    if (name && !isValidBranch(name)) {
      fail(`"${name}" is not a Git flow branch (feature/*, bugfix/*, ...).`);
    }
  },
  'check-commit': async () => {
    const name = await currentBranch();
    if (name && !isValidBranch(name)) {
      fail(`"${name}" is not a Git flow branch (feature/*, bugfix/*, ...).`);
    }
    const isFirst = (await tryGit('rev-parse', '--verify', 'HEAD')) === null;
    if (isFirst || !PROTECTED.includes(name)) return;
    if ((await tryGit('rev-parse', '--verify', 'MERGE_HEAD')) === null) {
      fail(`do not commit to ${name}. Use make feature-start NAME=...`);
    }
    // A merge finished by hand must come from an allowed branch as well.
    const refs = await git(
      'for-each-ref',
      '--points-at=MERGE_HEAD',
      '--format=%(refname:short)',
      'refs/heads',
    );
    if (!refs.split('\n').some(ref => mergeProblem(name, ref) === null)) {
      fail(`${name} accepts only merges allowed by Git flow.`);
    }
  },
  'check-merge': async () => {
    const target = await currentBranch();
    if (!PROTECTED.includes(target)) return;
    const action = process.env['GIT_REFLOG_ACTION'] ?? '';
    // `git pull` merges the same branch from the remote.
    if (action.startsWith('pull')) return;
    const problem = mergeProblem(target, action.replace(/^merge /, ''));
    if (problem) fail(problem);
  },
  'check-flow': async () => {
    const head = process.env['HEAD_BRANCH'] || (await currentBranch());
    const base = process.env['BASE_BRANCH'];
    if (!isValidBranch(head)) fail(`"${head}" is not a Git flow branch.`);
    await checkHistory();
    if (base) {
      const problem = mergeProblem(base, head);
      if (problem) fail(problem);
      await $`bunx --bun commitlint --from ${`origin/${base}`} --to HEAD`;
    }
    console.log('git-flow: branch and history are correct.');
  },
};

if (import.meta.main) {
  const [command = '', arg = ''] = process.argv.slice(2);
  const run = commands[command];
  if (!run) fail(`unknown command "${command}"`);
  try {
    await run(arg);
  } catch (error) {
    // The failed command has already printed its own output.
    if (error instanceof $.ShellError) process.exit(error.exitCode);
    throw error;
  }
}
