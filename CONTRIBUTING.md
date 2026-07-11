# Contributing to LechugasMood

Thanks for your interest in contributing! This document describes how we work on this repo.

## Development setup

```bash
git clone https://github.com/ezequielgar/lechugasmood.git
cd lechugasmood
npm install
npm start
```

You'll need your own Anthropic and YouTube Data API keys to exercise the full pipeline — see the README. **Never commit keys** (the app stores them outside the repo for a reason).

## Workflow

We use a lightweight trunk-based flow:

1. Pick or open an issue describing what you're going to do.
2. Branch from `main` using one of these prefixes:
   - `feat/<short-name>` — new functionality
   - `fix/<short-name>` — bug fixes
   - `chore/<short-name>` — tooling, CI, dependencies
   - `docs/<short-name>` — documentation only
3. Open a pull request against `main`. Reference the issue (`Closes #12`).
4. CI (lint + typecheck + build) must be green before merge. `main` is protected — no direct pushes.

## Commit messages

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add mute toggle to overlay
fix: handle displays being unplugged mid-session
chore: bump electron to 38.x
docs: clarify YouTube API quota notes
```

Keep the subject under ~72 characters, imperative mood, no trailing period.

## Code style

- TypeScript, strict mode. `npm run lint` must pass.
- Keep main-process modules small and single-purpose (`capture`, `vision`, `youtube`, `scheduler`, `config`).
- Renderer windows run with `contextIsolation: true` and no `nodeIntegration` — talk to the main process through the exposed preload API only.

## Reporting bugs / requesting features

Use the issue templates. For anything security-related (e.g. a way keys could leak), please use the `security` label and keep reproduction details minimal in public.
