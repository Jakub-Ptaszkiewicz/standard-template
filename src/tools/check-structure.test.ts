import {describe, expect, test} from 'bun:test';
import {checkReadme, misplacedCode} from './check-structure.ts';

describe('README', () => {
  const pkg = {name: 'shop', description: 'Sells things.'};
  const names = ['Install', 'Usage', 'Maintainers', 'Contributing', 'License'];
  const readme = (sections: string[]) =>
    [
      '# shop',
      'Sells things.',
      '## Table of Contents',
      ...names.map(name => `- [${name}](#${name.toLowerCase()})`),
      ...sections.map(name => `## ${name}`),
    ].join('\n');

  test('accepts a correct file', () => {
    expect(checkReadme(readme(names), pkg)).toEqual([]);
  });
  test('reports a missing section', () => {
    const problems = checkReadme(readme(names.slice(1)), pkg);
    expect(problems).toEqual(['section "Install" is missing']);
  });
  test('reports wrong order and a section without a link', () => {
    const order = ['Usage', 'Install', 'Extra', ...names.slice(2)];
    expect(checkReadme(readme(order), pkg)).toEqual([
      'section "Install" must come before "Usage"',
      'the table of contents does not link to "Extra"',
    ]);
  });
  test('reports a description other than in package.json', () => {
    const problems = checkReadme(readme(names), {...pkg, description: 'Else.'});
    expect(problems.join()).toContain('description');
  });
});

test('source code is allowed only in src/', () => {
  const files = [
    'src/a.ts',
    'eslint.config.js',
    '.claude/hook.js',
    'README.md',
  ];
  expect(misplacedCode(files)).toEqual([]);
  expect(misplacedCode(['lib/a.ts', 'setup.py', 'a/b.config.js'])).toHaveLength(
    3,
  );
});

test('the container and package.json use the same Bun', async () => {
  const pkg = await Bun.file('package.json').json();
  const version = pkg.packageManager.split('@')[1];
  expect(await Bun.file('Dockerfile').text()).toContain(`bun:${version}-slim@`);
});
