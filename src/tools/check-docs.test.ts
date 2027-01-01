import {expect, test} from 'bun:test';
import {findPages, unknownTargets} from './check-docs.ts';

test('finds targets that the Makefile does not have', () => {
  const makefile = 'lint: ## Check\nverify: lint\n';
  const page = [
    'Use `make lint`, `make old NAME=x` or `make feature-*`.',
    'People make changes.',
    '```sh\nmake verify\nmake gone\n```',
  ].join('\n');
  expect(unknownTargets(makefile, page)).toEqual(['old', 'gone']);
});

test('reads the root pages and the documentation site', () => {
  expect(findPages()).toContain('README.md');
  expect(findPages()).toContain('src/docs/content/docs/index.md');
});
