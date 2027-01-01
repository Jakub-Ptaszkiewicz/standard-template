# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions: [Semantic Versioning](https://semver.org). `make release-start` writes each section from the commits.

## [1.0.0] - 2027-01-01

### Added

- Git flow as `make` commands: features, releases with candidates, and hotfixes
- Versions and changelog computed from Conventional Commits, and a GitHub Release for each tag
- Git hooks and CI that check commits, branches, formatting, types, tests, secrets and README structure
- A container with the pinned toolchain
- Google TypeScript style with ESLint and Prettier
- A documentation site, a Kanban board guide and a workflow for Claude
- `make init`, which turns a copy of the template into a new project
