# Agent guidelines

## Commands

- `pnpm test` runs the tests, `pnpm check` type checks and lints, and `pnpm fmt` formats
- `pnpm run docs` regenerates `docs/keyboard.html`
- `mise exec -- hk check --all` runs every check, and must pass before you report work as done
- Never run `pnpm build` unless the user asks, because it overwrites the live Karabiner-Elements config

Read [CONTRIBUTING.md](./CONTRIBUTING.md) before changing tooling, versions, or CI.
