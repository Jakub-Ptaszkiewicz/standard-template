# The only entry point for every procedure. Works with GNU Make 3.81.
SHELL := /bin/bash
.DEFAULT_GOAL := help

PKG_NAME := $(shell sed -n 's/^  "name": "\(.*\)",/\1/p' package.json)
PKG_VERSION := $(shell sed -n 's/^  "version": "\(.*\)",/\1/p' package.json)
BUN_VERSION := $(shell sed -n 's/^  "packageManager": "bun@\(.*\)",/\1/p' package.json)
ASTRO := ASTRO_TELEMETRY_DISABLED=1 bunx --bun astro
FLOW := @bun src/tools/git-flow.ts
CMD ?= bash
export CMD

.PHONY: help setup clean format lint typecheck test verify container docs \
	docs-dev docs-check \
	feature-start feature-finish release-start release-candidate \
	release-finish hotfix-start hotfix-finish release-notes check-flow
# <typescript>
.PHONY: dev build image
# </typescript>
# <template>
.PHONY: init
# </template>

help: ## Print this help
	@awk 'BEGIN {FS = ":.*## "} \
	  /^##@/ {printf "\n%s\n", substr($$0, 5)} \
	  /^[a-z0-9-]+:.*## / {printf "  %-18s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

##@ Work
# <template>
init: setup ## Turn the template into a project: NAME=... DESCRIPTION="..." [TYPESCRIPT=no]
	@bun src/tools/init.ts

# </template>
setup: ## Install dependencies and Git hooks
	@test "$$(bun --version)" = "$(BUN_VERSION)" || \
	  { echo "Bun $(BUN_VERSION) is required: curl -fsSL https://bun.sh/install | bash -s bun-v$(BUN_VERSION)"; exit 1; }
	bun install --frozen-lockfile
	bunx lefthook install

# <typescript>
dev: ## Run the program and restart it after each change
	bun --watch src/main.ts

build: ## Build the program into dist/
	bun build src/main.ts --target=bun --outdir=dist

# </typescript>
clean: ## Remove build and test results
	rm -rf dist coverage

##@ Quality
format: ## Format files and fix what the linter can fix
	bunx --bun prettier --write --log-level warn .
	bunx --bun eslint --fix .

lint: ## Check formatting, style, structure, README and secrets
	bunx --bun prettier --check --log-level warn .
	bunx --bun eslint --max-warnings 0 .
	bun src/tools/check-structure.ts
	bunx --bun secretlint --secretlintignore .gitignore '**/*'

typecheck: ## Check TypeScript types
	bunx --bun tsc

test: ## Run the tests
	bun test

verify: lint typecheck test docs-check ## Run every check required before a merge
# <typescript>
verify: build
# </typescript>

##@ Documentation
docs: ## Build the documentation site into dist/docs
	$(ASTRO) build --root src/docs

docs-dev: ## Preview the documentation while writing
	$(ASTRO) dev --root src/docs

docs-check: ## Check links and the Make targets named in the documentation
	bun src/tools/check-docs.ts
	@$(MAKE) docs

##@ Git flow
feature-start: ## Create a feature branch from develop: NAME=...
	$(FLOW) feature-start "$(NAME)"

feature-finish: ## Merge the current feature or bugfix branch into develop
	$(FLOW) feature-finish

release-start: ## Create a release branch, version and changelog: [VERSION=x.y.z]
	$(FLOW) release-start "$(VERSION)"

release-candidate: ## Verify and tag the release branch as the next x.y.z-rc.N
	$(FLOW) release-candidate

release-finish: ## Verify, merge into main and develop, and tag
	$(FLOW) release-finish

hotfix-start: ## Create a hotfix branch from main: [VERSION=x.y.z]
	$(FLOW) hotfix-start "$(VERSION)"

hotfix-finish: ## Verify, merge into main and develop, and tag
	$(FLOW) hotfix-finish

release-notes: ## Print the changelog section of the current version
	$(FLOW) release-notes

check-flow: ## Check branch name, history and pull request commits (used by CI)
	$(FLOW) check-flow

##@ Containers
container: ## Run a command in the pinned toolchain: [CMD="make verify"]
	@docker build --target dev --tag $(PKG_NAME)-dev . >&2
	@tty=$$(test -t 0 && test -t 1 && echo --tty); \
	docker run --rm --interactive $$tty --user "$$(id -u):$$(id -g)" \
	  --volume "$(CURDIR):/workspace" --volume /workspace/node_modules \
	  --env HEAD_BRANCH --env BASE_BRANCH \
	  $(PKG_NAME)-dev bash -c "$$CMD"
# <typescript>

image: ## Build the production image
	docker build --tag $(PKG_NAME):$(PKG_VERSION) .
# </typescript>
