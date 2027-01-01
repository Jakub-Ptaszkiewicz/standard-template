/**
 * Checks the structure of the repository: README.md follows the Standard
 * Readme specification, and source code lives only in src/.
 */
import {$} from 'bun';

const ORDER = [
  'Table of Contents',
  'Security',
  'Background',
  'Install',
  'Usage',
  '*',
  'API',
  'Maintainers',
  'Thanks',
  'Contributing',
  'License',
];
const REQUIRED = [
  'Table of Contents',
  'Install',
  'Usage',
  'Maintainers',
  'Contributing',
  'License',
];
const CODE =
  /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|py|go|rs|java|kt|swift|rb|php|c|h|cc|cpp|cs|sh|sql)$/;

/** Returns the problems found in a README. */
export function checkReadme(
  text: string,
  pkg: {name: string; description: string},
): string[] {
  const problems: string[] = [];
  const withoutCode = text.replace(/^```[\s\S]*?^```/gm, '');
  const lines = withoutCode.split('\n');
  const title = lines[0] ?? '';
  if (title !== `# ${pkg.name}` && !title.endsWith(`_(${pkg.name})_`)) {
    problems.push(`the title must contain the package name "${pkg.name}"`);
  }
  const short = lines
    .slice(1)
    .find(line => line.trim() && !/^(!?\[|#)/.test(line.trim()));
  if (short !== pkg.description) {
    problems.push('the first paragraph must equal description in package.json');
  }
  if (pkg.description.length >= 120) {
    problems.push('the description must be shorter than 120 characters');
  }

  const sections = lines
    .filter(line => line.startsWith('## '))
    .map(line => line.slice(3).trim());
  for (const name of REQUIRED) {
    if (!sections.includes(name)) problems.push(`section "${name}" is missing`);
  }
  const rank = (name: string) =>
    ORDER.indexOf(ORDER.includes(name) ? name : '*');
  sections.forEach((name, i) => {
    const previous = sections[i - 1];
    if (previous !== undefined && rank(name) < rank(previous)) {
      problems.push(`section "${name}" must come before "${previous}"`);
    }
  });
  if (sections.at(-1) !== 'License') problems.push('License must be last');

  const toc = /## Table of Contents\n([\s\S]*?)\n## /.exec(withoutCode)?.[1];
  for (const name of sections.filter(s => s !== 'Table of Contents')) {
    const anchor = name.toLowerCase().replace(/[^\p{L}\d -]/gu, '');
    if (!toc?.includes(`](#${anchor.replaceAll(' ', '-')})`)) {
      problems.push(`the table of contents does not link to "${name}"`);
    }
  }
  return problems;
}

/**
 * Returns source files outside src/. Tools expect their configuration in the
 * root (`*.config.js`) or in a hidden folder, so those are allowed.
 */
export const misplacedCode = (files: string[]) =>
  files.filter(
    file =>
      CODE.test(file) &&
      !file.startsWith('src/') &&
      !file.startsWith('.') &&
      !/^[^/]+\.config\.\w+$/.test(file),
  );

if (import.meta.main) {
  const pkg = await Bun.file('package.json').json();
  const readme = await Bun.file('README.md').text();
  const files =
    await $`git ls-files --cached --others --exclude-standard`.text();
  const problems = [
    ...checkReadme(readme, pkg).map(problem => `README.md: ${problem}`),
    ...misplacedCode(files.split('\n')).map(
      file => `${file}: source code belongs in src/`,
    ),
  ];
  for (const problem of problems) console.error(problem);
  process.exit(problems.length ? 1 : 0);
}
