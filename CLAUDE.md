# Development workflow

What the project does: `README.md`. Documentation and decisions: `src/docs/`.

## Commands

Everything runs through `make`. Do not call a tool directly when a target exists.

- `make setup` after cloning, `make` for the list of targets
- `make format`, `make lint`, `make typecheck`, `make test`
- `make verify` runs all checks. `make container CMD="make verify"` runs them in the pinned toolchain, as CI does
- `make docs-dev` previews the documentation, `make docs-check` checks it
- One test: `bun test src/tools/release.test.ts`

## Layout

- `src/` holds all source code, with tests next to the code (`*.test.ts`). `make lint` rejects code elsewhere. Only tool configuration stays in the root.
- `src/docs/` is the documentation site (Starlight). Pages are in `content/docs/`: `guide/` for users, `development/` for developers, `decisions/` with one file per decision (`0001-short-title.md`). The sidebar lists new pages by itself. Link between pages as `/guide/getting-started/`.
- `src/tools/` holds the scripts behind `make` and the hooks. The program does not import them.

<!-- <typescript> -->

- `src/main.ts` is the entry point. `make build` bundles it into `dist/`.

<!-- </typescript> -->
<!-- <template> -->

- `.template/README.md` and `src/tools/init.ts` create new projects. Blocks between `<template>` markers disappear in a new project, blocks between `<typescript>` markers only with `TYPESCRIPT=no`.

<!-- </template> -->

## Development cycle

1. **Need.** Name the person, their problem and how they solve it today. Check facts at the source.
2. **Scope.** Describe the target state and acceptance criteria. The owner approves the scope before work starts.
3. **Risk.** First try what could prove the idea wrong.
4. **Increment.** Build a small, complete slice on its own branch, starting with a test. A bug fix starts with a test that reproduces the bug.
5. **Check.** Update the documentation and run `make verify`.
6. **Demo.** The owner or a user tries it without help. What they learn goes back to step 1.

## Board

Kanban board: not set up yet, see [board.md](src/docs/content/docs/development/board.md).

Its columns are the steps above, with To do before step 4 and Done after step 6. Each card is an issue. Name it in the commit footer as `Refs: #12`, never `Closes #12`. Remind the owner to set up the board if there is no address here, and ask before you create it or move cards.

## Git flow

| Branch                  | From      | Merged into          | Commands                                                              |
| ----------------------- | --------- | -------------------- | --------------------------------------------------------------------- |
| `feature/*`, `bugfix/*` | `develop` | `develop`            | `make feature-start NAME=...`, `make feature-finish`                  |
| `release/x.y.z`         | `develop` | `main` and `develop` | `make release-start`, `make release-candidate`, `make release-finish` |
| `hotfix/x.y.z`          | `main`    | `main` and `develop` | `make hotfix-start`, `make hotfix-finish`                             |

- Never commit to `main` or `develop`. Hooks and CI reject it.
- Merge with merge commits only. Squash and rebase merges break the history check.
- Do not push, and do not change remote settings, without the owner's consent.

## Commits

[Conventional Commits](https://www.conventionalcommits.org), in English: `type(scope): description`. The type decides the next version and the changelog, so write `feat` and `fix` for the people who use the program.

| Commit                                   | Version                      |
| ---------------------------------------- | ---------------------------- |
| `fix`, `perf`, `revert`                  | patch                        |
| `feat`                                   | minor                        |
| `type!:` or a `BREAKING CHANGE:` footer  | major, or minor before 1.0.0 |
| `docs`, `test`, `refactor`, `chore`, ... | no release                   |

## Releases

1. `make release-start` computes the version, sets its first candidate (`x.y.z-rc.1`) in `package.json` and writes the section `x.y.z` in `CHANGELOG.md`. `VERSION=x.y.z` overrides the number.
2. Review the changelog and commit corrections on the release branch.
3. `make release-candidate` runs `make verify` and tags the release branch as `vx.y.z-rc.N`. After the owner agrees, push the branch and the tag. CI creates a GitHub pre-release. Fix what the trial finds on the same branch and repeat this step: the number N grows by itself. Skip it when nobody needs to try the version first.
4. `make release-finish` sets the final version, runs `make verify`, merges and tags `vx.y.z`.
5. After the owner agrees, run the `git push` command it prints. CI creates the GitHub Release.

Candidates never reach `main`. They come before the final version: `0.2.0-rc.1` < `0.2.0-rc.2` < `0.2.0`. The next version is always counted from the last final release.

For an urgent fix of a released version use `make hotfix-start`, commit the fix, then `make hotfix-finish`. Hotfixes have no candidates.

## Style

- TypeScript follows the Google style (`gts`), checked by ESLint and Prettier. No `any`, no `!` assertions.
- `README.md` follows [Standard Readme](https://github.com/RichardLitt/standard-readme). Its first paragraph equals `description` in `package.json`.
- Dependencies have exact versions. Images are pinned by digest, GitHub Actions by commit.

## Definition of done

Acceptance criteria met, tests and documentation updated, `make verify` green.

## Do not

- Weaken tests or linter rules, or skip hooks with `--no-verify`.
- Commit secrets or real user data.
- Edit the version in `package.json` by hand.
