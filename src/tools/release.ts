/** Semantic versions and changelog sections, derived from Conventional Commits. */

export type Commit = {hash: string; subject: string; body: string};
type Change = {
  type: string;
  scope: string | undefined;
  text: string;
  breaking: string | undefined;
};

export const isSemver = (version: string) =>
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version);

/** '0.2.0' for '0.2.0-rc.1'. Any other text comes back unchanged. */
export const finalVersion = (version: string) =>
  version.replace(/-rc\.[1-9]\d*$/, '');

/** The next candidate of a version, given all tags of the repository. */
export function nextCandidate(version: string, tags: string[]): string {
  const prefix = `v${version}-rc.`;
  const numbers = tags
    .filter(tag => tag.startsWith(prefix))
    .map(tag => Number(tag.slice(prefix.length)));
  return `${version}-rc.${Math.max(0, ...numbers) + 1}`;
}

function parse({subject, body}: Commit): Change | null {
  const match = /^(\w+)(?:\(([^)]+)\))?(!)?: (.+)$/.exec(subject);
  if (!match) return null;
  const [, type = '', scope, mark, text = ''] = match;
  const note = /^BREAKING[ -]CHANGE: (.+)$/m.exec(body)?.[1];
  return {type, scope, text, breaking: note ?? (mark && text)};
}

const changes = (commits: Commit[]) =>
  commits.map(parse).filter(change => change !== null);

/** The next version, or null when no commit calls for a release. */
export function nextVersion(current: string, commits: Commit[]): string | null {
  const [major = 0, minor = 0, patch = 0] = current.split('.').map(Number);
  const list = changes(commits);
  if (list.some(c => c.breaking)) {
    // Before 1.0.0 the API is not stable, so the major number stays at 0.
    return major === 0 ? `0.${minor + 1}.0` : `${major + 1}.0.0`;
  }
  if (list.some(c => c.type === 'feat')) return `${major}.${minor + 1}.0`;
  if (list.some(c => ['fix', 'perf', 'revert'].includes(c.type))) {
    return `${major}.${minor}.${patch + 1}`;
  }
  return null;
}

export function changelogSection(
  version: string,
  date: string,
  commits: Commit[],
): string {
  const list = changes(commits);
  const line = ({scope, text}: Change) =>
    `- ${scope ? `**${scope}:** ` : ''}${text}`;
  const group = (title: string, lines: string[]) =>
    lines.length ? [`### ${title}\n\n${lines.join('\n')}`] : [];
  const ofType = (...types: string[]) =>
    list.filter(c => types.includes(c.type)).map(line);
  const groups = [
    ...group(
      'Breaking changes',
      list.flatMap(c => (c.breaking ? [line({...c, text: c.breaking})] : [])),
    ),
    ...group('Added', ofType('feat')),
    ...group('Changed', ofType('perf', 'revert')),
    ...group('Fixed', ofType('fix')),
  ];
  const content = groups.length ? groups : ['No user-visible changes.'];
  return [`## [${version}] - ${date}`, ...content].join('\n\n');
}

/** Puts a section above the previous releases. */
export function insertSection(changelog: string, section: string): string {
  const at = changelog.search(/^## \[/m);
  if (at === -1) return `${changelog.trimEnd()}\n\n${section}\n`;
  return `${changelog.slice(0, at)}${section}\n\n${changelog.slice(at)}`;
}

/** Sets the release date of a version that is already described. */
export const dateSection = (changelog: string, version: string, date: string) =>
  changelog
    .split('\n')
    .map(line =>
      line.startsWith(`## [${version}] - `)
        ? `## [${version}] - ${date}`
        : line,
    )
    .join('\n');

/** The text under the heading of a version, or null when it is missing. */
export function readSection(changelog: string, version: string): string | null {
  const [, ...sections] = `\n${changelog}`.split('\n## [');
  const section = sections.find(s => s.startsWith(`${version}]`));
  return section?.slice(section.indexOf('\n')).trim() ?? null;
}
