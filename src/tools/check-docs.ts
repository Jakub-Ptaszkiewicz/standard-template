/** Checks that every `make` target named in the documentation exists. */
import {Glob} from 'bun';

/** Returns targets used in code samples of a page but absent in a Makefile. */
export function unknownTargets(makefile: string, page: string): string[] {
  const known = new Set(
    [...makefile.matchAll(/^([a-z][a-z0-9-]*):/gm)].map(match => match[1]),
  );
  const code = page.match(/^```[\s\S]*?^```|`[^`\n]+`/gm) ?? [];
  const used = code.flatMap(sample =>
    // `make feature-*` stands for a group of targets.
    [...sample.matchAll(/\bmake ([a-z][a-z0-9-]*)(?![*a-z0-9-])/g)].map(
      match => match[1] ?? '',
    ),
  );
  return [...new Set(used)].filter(target => !known.has(target));
}

/** The pages to check. Bun finds nothing for `{a,b/c}`, hence three patterns. */
export const findPages = () =>
  ['*.md', '.template/*.md', 'src/docs/content/**/*.md'].flatMap(pattern => [
    ...new Glob(pattern).scanSync({dot: true}),
  ]);

if (import.meta.main) {
  const makefile = await Bun.file('Makefile').text();
  let failed = false;
  for (const path of findPages()) {
    const page = await Bun.file(path).text();
    for (const target of unknownTargets(makefile, page)) {
      console.error(`${path}: there is no target "make ${target}"`);
      failed = true;
    }
  }
  process.exit(failed ? 1 : 0);
}
