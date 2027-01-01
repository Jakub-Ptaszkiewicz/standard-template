---
title: '0001: Tool versions'
description: Why some tools are not in their newest versions.
---

Status: accepted.

- **TypeScript 6.0**, not 7. `typescript-eslint` 8.79, which `gts` 7 uses, requires a version lower than 6.1.
- **ESLint 9**, not 10. `gts` 7 depends on ESLint 9.
- **Bun** has the same version in `package.json`, in the `Dockerfile` and on every computer. `make setup` checks it.
- Versions are exact, container images are pinned by digest, and GitHub Actions by commit.
