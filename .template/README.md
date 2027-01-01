# {{name}}

{{description}}

## Table of Contents

- [Background](#background)
- [Install](#install)
- [Usage](#usage)
- [Documentation](#documentation)
- [Maintainers](#maintainers)
- [Contributing](#contributing)
- [License](#license)

## Background

Describe here whose problem this project solves and how.

## Install

```sh
make setup
```

### Dependencies

- [Bun](https://bun.sh) in the version given in `package.json`
- GNU Make 3.81 or newer
- Docker, only for the `make` targets in the Containers group

## Usage

<!-- <typescript> -->

```sh
make dev
```

<!-- </typescript> -->

List all commands:

```sh
make
```

Run any command in the pinned toolchain, without Bun on your computer:

```sh
make container CMD="make verify"
```

## Documentation

`make docs` builds the documentation from `src/docs` into `dist/docs`, and `make docs-dev` previews it.

## Maintainers

- {{author}}. Contact: issues in this repository.

## Contributing

Report questions and bugs as issues. Changes are accepted as pull requests to `develop`. The workflow is described in [CLAUDE.md](CLAUDE.md), and planned work is on a [Kanban board](src/docs/content/docs/development/board.md). Run `make verify` before you send changes.

## License

UNLICENSED. Proprietary software, © {{author}}.

The files that come from standard-template are under the MIT license, see [NOTICE.md](src/tools/NOTICE.md).
