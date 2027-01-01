import {describe, expect, test} from 'bun:test';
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

const commit = (subject: string, body = '') => ({hash: 'abc', subject, body});

test('recognises version numbers', () => {
  expect(['0.1.0', '10.20.30'].every(isSemver)).toBe(true);
  expect(['0.1', 'v0.1.0', '01.0.0', ''].some(isSemver)).toBe(false);
});

test('numbers release candidates', () => {
  const tags = ['v0.1.0', 'v0.2.0-rc.9', 'v0.2.0-rc.10', 'v0.20.0-rc.30'];
  expect(nextCandidate('0.2.0', tags)).toBe('0.2.0-rc.11');
  expect(nextCandidate('0.3.0', tags)).toBe('0.3.0-rc.1');
  expect(finalVersion('0.2.0-rc.11')).toBe('0.2.0');
  expect(finalVersion('0.2.0')).toBe('0.2.0');
  // Semantic Versioning puts candidates before the final version.
  expect(Bun.semver.order('0.2.0-rc.11', '0.2.0')).toBe(-1);
});

describe('next version', () => {
  test.each([
    ['1.2.3', 'fix: a', '1.2.4'],
    ['1.2.3', 'feat(ui): a', '1.3.0'],
    ['1.2.3', 'feat!: a', '2.0.0'],
    ['0.2.3', 'refactor(api)!: a', '0.3.0'],
    ['1.2.3', 'docs: a', null],
    ['1.2.3', 'Initial commit', null],
  ])('%s and "%s" give %s', (current, subject, expected) => {
    expect(nextVersion(current, [commit(subject)])).toBe(expected);
  });
  test('the largest change wins', () => {
    const commits = [commit('fix: a'), commit('feat: b'), commit('docs: c')];
    expect(nextVersion('1.0.0', commits)).toBe('1.1.0');
  });
  test('reads the breaking change footer', () => {
    const commits = [commit('fix: a', 'Why.\n\nBREAKING CHANGE: b is gone')];
    expect(nextVersion('1.0.0', commits)).toBe('2.0.0');
  });
});

describe('changelog', () => {
  const section = changelogSection('1.1.0', '2027-01-01', [
    commit('feat(ui): add a page'),
    commit('fix: repair b'),
    commit('chore: c'),
    commit('feat!: drop d', 'BREAKING CHANGE: d is gone'),
  ]);

  test('groups commits that matter to users', () => {
    expect(section).toBe(
      [
        '## [1.1.0] - 2027-01-01',
        '### Breaking changes',
        '- d is gone',
        '### Added',
        '- **ui:** add a page\n- drop d',
        '### Fixed',
        '- repair b',
      ].join('\n\n'),
    );
  });
  test('puts the newest section first and reads it back', () => {
    const first = insertSection('# Changelog\n', '## [1.0.0] - x\n\nFirst.');
    const both = insertSection(first, section);
    expect(both.indexOf('[1.1.0]')).toBeLessThan(both.indexOf('[1.0.0]'));
    expect(readSection(both, '1.0.0')).toBe('First.');
    const dated = dateSection(both, '1.1.0', '2027-02-03');
    expect(dated).toContain('## [1.1.0] - 2027-02-03');
    expect(dated).toContain('## [1.0.0] - x');
    expect(readSection(both, '1.1.0')).toStartWith('### Breaking changes');
    expect(readSection(both, '2.0.0')).toBeNull();
  });
});
