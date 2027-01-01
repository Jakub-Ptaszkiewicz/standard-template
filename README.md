# standard-template

Repository template with Git flow, semantic versioning and enforced conventions.

## Table of Contents

- [Background](#background)
- [Install](#install)
- [Usage](#usage)
- [What you get](#what-you-get)
- [Maintainers](#maintainers)
- [Contributing](#contributing)
- [License](#license)

## Background

New projects start here with a complete workflow, so nobody has to rebuild it. The rules are checked by Git hooks and again by CI, and every procedure is a `make` target.

## Install

There is nothing to install here. Each new project gets its tools from `make init`, described in [Usage](#usage).

### Dependencies

- [Bun](https://bun.sh) in the version given in `package.json`
- GNU Make 3.81 or newer
- Docker, only for the `make` targets in the Containers group

## Usage

Create a project:

```sh
gh repo create my-app --private --clone --template Jakub-Ptaszkiewicz/standard-template
cd my-app
make init NAME=my-app DESCRIPTION="What the project does."
```

`make init` installs the tools and hooks, writes the README from `.template/README.md`, creates `develop` and removes everything that only the template needs. The project starts at version 0.0.0 with an empty changelog, so its first feature release is 0.1.0. Do not clone this repository to start a project: a clone brings the commits and tags of the template, and `make init` refuses it. Add `TYPESCRIPT=no` to leave out the sample program, its build and the production image. The tools in `src/tools` stay, and Google style still applies to them.

Then publish the branches and accept only merge commits, because the history check relies on them:

```sh
git push origin main develop
gh repo edit --default-branch develop --enable-squash-merge=false --enable-rebase-merge=false
```

Set up the Kanban board of the project by following [board.md](src/docs/content/docs/development/board.md), which every new project contains.

Release a version. The candidate is optional and can be repeated after fixes on the release branch:

```sh
make release-start
make release-candidate
git push --atomic origin release/X.Y.Z vX.Y.Z-rc.N
make release-finish
git push --atomic origin main develop vX.Y.Z
```

The version number and the changelog come from the commits. Each `make` command prints the exact push command. A pushed tag creates a GitHub Release, and a candidate (`-rc.N`) is marked as a pre-release.

## What you get

| Need                 | Solution                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| Git flow             | `make feature-*`, `release-*`, `hotfix-*`                                                         |
| Semantic versioning  | Next version computed from commits, with `-rc.N` candidates                                       |
| Conventional Commits | commitlint in a hook and in CI                                                                    |
| README structure     | [Standard Readme](https://github.com/RichardLitt/standard-readme), checked by `make lint`         |
| Reproducibility      | `make container`: pinned image, system packages and lockfile                                      |
| Linter and formatter | ESLint and Prettier with [Google style](https://github.com/google/gts)                            |
| Releases             | Tag, changelog and GitHub Release                                                                 |
| Git hooks            | Lefthook                                                                                          |
| Kanban board         | Setup guide in [board.md](src/docs/content/docs/development/board.md)                             |
| Documentation        | [Starlight](https://starlight.astro.build) site in `src/docs`, links checked by `make docs-check` |
| Workflow for Claude  | [CLAUDE.md](CLAUDE.md)                                                                            |

## Maintainers

- Kuba Ptaszkiewicz. Contact: issues in this repository.

## Contributing

Report questions and bugs as issues. Changes are accepted as pull requests to `develop`. The workflow is described in [CLAUDE.md](CLAUDE.md). Run `make verify` before you send changes.

## License

[MIT](LICENSE) © Kuba Ptaszkiewicz

A new project is yours to license. `make init` marks it as proprietary under your Git name, and keeps the MIT text for the files that come from this template in `src/tools/NOTICE.md`.
