# @saadjs/pi

Monorepo for my pi packages, published as scoped npm packages (`@saadjs/*`) using pnpm workspaces.

## Structure

- `extensions/claude-sub` → `@saadjs/pi-claude-sub`
- `extensions/context` → `@saadjs/pi-context`
- `extensions/copy-prompt` → `@saadjs/pi-copy-prompt`
- `extensions/effort` → `@saadjs/pi-effort`
- `extensions/emojis` → `@saadjs/pi-emojis`
- `extensions/exit` → `@saadjs/pi-exit`
- `extensions/git-status` → `@saadjs/pi-git-status`
- `extensions/keep-awake` → `@saadjs/pi-keep-awake`
- `extensions/last-model` → `@saadjs/pi-last-model`
- `extensions/minimal` → `@saadjs/pi-minimal`
- `extensions/notify` → `@saadjs/pi-notify`
- `extensions/status` → `@saadjs/pi-status`
- `extensions/stash` → `@saadjs/pi-stash`
- `extensions/subagent` → `@saadjs/pi-subagent`
- `extensions/verbs` → `@saadjs/pi-verbs`
- `extensions/zsh-aliases` → `@saadjs/pi-zsh-aliases`

## Setup

```bash
cd ~/pi
pnpm install
```

## Development

```bash
pnpm test
pnpm format
pnpm format:check
```

## Formatting + Git hooks (oxfmt + husky + lint-staged)

This repo uses `oxfmt` for formatting and runs it on staged files via a Husky pre-commit hook.

After cloning:

```bash
pnpm install
pnpm prepare
```

## Publishing

Bump the version in the package's `package.json`, then publish:

```bash
pnpm --filter <package-name> publish
```

Example:

```bash
pnpm --filter @saadjs/pi-status publish
```
