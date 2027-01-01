---
title: Kanban board
description: How to set up and use the GitHub project of this repository.
---

Every repository has its own GitHub project with a Kanban board. Its columns are the steps of the development cycle in `CLAUDE.md`, plus a queue before work starts and a column for finished work.

| Column    | A card is here when                                                      |
| --------- | ------------------------------------------------------------------------ |
| Need      | The person and their problem are being described                         |
| Scope     | The target state and acceptance criteria are waiting for the owner       |
| Risk      | Something that could prove the idea wrong is being tried                 |
| To do     | The scope is approved and the risk is checked. The next work starts here |
| Increment | It is being built on a `feature/*` or `bugfix/*` branch                  |
| Check     | It is merged into `develop` and waits for the full verification          |
| Demo      | The owner or a user is trying it                                         |
| Done      | It meets the definition of done                                          |

## Set up the board

Do this once, after the repository is on GitHub. Run the commands in the repository folder, in one terminal session, because later steps use variables from earlier ones.

### 1. Allow GitHub CLI to manage projects

```sh
gh auth refresh --scopes project
```

### 2. Create the project and link it to the repository

```sh
OWNER=$(gh repo view --json owner --jq .owner.login)
REPO=$(gh repo view --json name --jq .name)
NUMBER=$(gh project create --owner "$OWNER" --title "$REPO" --format json --jq .number)
gh project link "$NUMBER" --owner "$OWNER" --repo "$REPO"
```

The project is private. Only people you invite can see it.

### 3. Create the columns

This replaces the default columns. Run it before you add cards, because cards lose their column.

```sh
STATUS=$(gh project field-list "$NUMBER" --owner "$OWNER" --format json --jq '.fields[] | select(.name == "Status") | .id')
gh api graphql -f field="$STATUS" -f query='
  mutation($field: ID!) {
    updateProjectV2Field(input: {fieldId: $field, singleSelectOptions: [
      {name: "Need", color: GRAY, description: "The person and their problem"}
      {name: "Scope", color: PURPLE, description: "Waiting for approval by the owner"}
      {name: "Risk", color: RED, description: "Trying what could prove the idea wrong"}
      {name: "To do", color: BLUE, description: "Scope approved, risk checked"}
      {name: "Increment", color: YELLOW, description: "Being built on its own branch"}
      {name: "Check", color: ORANGE, description: "Merged into develop, waiting for verification"}
      {name: "Demo", color: PINK, description: "The owner or a user is trying it"}
      {name: "Done", color: GREEN, description: "Meets the definition of done"}
    ]}) { clientMutationId }
  }'
```

### 4. Add the board view

```sh
PROJECT=$(gh project view "$NUMBER" --owner "$OWNER" --format json --jq .id)
gh api graphql -f project="$PROJECT" -f query='
  mutation($project: ID!) {
    createProjectV2View(input: {projectId: $project, name: "Board", layout: BOARD_LAYOUT}) { clientMutationId }
  }'
gh project view "$NUMBER" --owner "$OWNER" --web
```

### 5. Turn on the automations

GitHub allows this only in the browser. In the project opened by the previous command choose **⋯ → Workflows**, then edit and save each of these:

| Workflow              | Setting                                                   |
| --------------------- | --------------------------------------------------------- |
| Auto-add to project   | This repository, filter `is:issue is:open`                |
| Item added to project | Status: Need                                              |
| Item closed           | Status: Done                                              |
| Auto-close issue      | When the status is Done                                   |
| Pull request merged   | Off, because merged work still has to pass Check and Demo |

### 6. Save the address

```sh
gh project view "$NUMBER" --owner "$OWNER" --format json --jq .url
```

In the "Board" section of `CLAUDE.md` put this address in place of "not set up yet", on a feature branch.

## Work with the board

- Each card is an issue. New issues appear in Need on their own.
- Move the card when its step changes. A bug may go straight to Increment if the work starts with a test that reproduces it.
- Name the issue in the commit footer as `Refs: #12`. Do not write `Closes #12`: GitHub would close the issue and move it to Done as soon as the change reaches the default branch.

## Next projects

After the first board is ready, copy it instead of repeating steps 2 to 4. The copy keeps the columns, views and automations, except Auto-add to project, which you turn on again as in step 5.

```sh
OWNER=$(gh repo view --json owner --jq .owner.login)
REPO=$(gh repo view --json name --jq .name)
gh project list --owner "$OWNER"
```

Put the number of the finished board in place of `1`:

```sh
NUMBER=$(gh project copy 1 --source-owner "$OWNER" --target-owner "$OWNER" --title "$REPO" --format json --jq .number)
gh project link "$NUMBER" --owner "$OWNER" --repo "$REPO"
gh project view "$NUMBER" --owner "$OWNER" --web
```

Then finish with step 6.
