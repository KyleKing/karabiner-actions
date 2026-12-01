# Contributing

## Setup and checks

```sh
mise install
pnpm install
hk install --mise
```

Run every check with `mise exec -- hk check --all`. `mise exec` picks the hk
version in [mise.toml](./mise.toml), because an older `hk` earlier on `PATH`
may not match [hk.pkl](./hk.pkl).

- [package.json](./package.json) lists the pnpm scripts
- [hk.pkl](./hk.pkl) defines what runs on commit and push
- [ci.yml](./.github/workflows/ci.yml) defines what CI runs

`pnpm build` writes to the live Karabiner-Elements config, so run it only to
apply the config on your own machine.

## Keyboard page

- `pnpm run docs` generates [docs/keyboard.html](./docs/keyboard.html), so never edit it by hand
- It must work from `file://` as one self-contained file with zero external requests, and keep working over HTTP
- The page can't observe a successful chord, because Karabiner consumes the keys. Don't build practice scoring that depends on seeing one

## Practices from app-template

The tooling comes from [app-template](https://github.com/kyleking/app-template),
adopted by hand without copier. We took these:

- mise for tools, with only the major version of node and pnpm in `mise.toml`
- pnpm, with dependency build scripts allowed one by one in [pnpm-workspace.yaml](./pnpm-workspace.yaml)
- hk hooks: fixing linters on commit, plus whole-project checks on push
- dprint for formatting and Biome for linting
- CI with read-only permissions and actions pinned by SHA
- a weekly [doneram](https://github.com/kyleking/doneram) [freshness run](./.github/workflows/freshness.yml)
- `AGENTS.md`, imported by `CLAUDE.md`

### Deliberate differences

- No `"type": "module"`, because the ESM build of karabiner.ts calls `require`. Without it, Node loads the CommonJS build
- tsx stays, to run the TypeScript sources as CommonJS
- `tsconfig.json` uses `module: esnext` with `moduleResolution: bundler`, because `nodenext` needs `"type": "module"` for this import syntax
- `tsconfig.json` is stricter, and [page/tsconfig.json](./page/tsconfig.json) keeps DOM types out of Node code
- Biome also lints CSS, because the page stylesheet is hand-written
- dprint omits the Biome and markup plugins, because its TypeScript plugin covers the sources and there are no templates
- dprint runs with `--allow-no-files` in hk, so staging only excluded or unsupported files passes
- CI checkout sets `persist-credentials: false`, because no later step needs the token
- hk adds a `docs` step, because [docs/keyboard.html](./docs/keyboard.html) is generated and committed
- `mise.lock` is committed, because `mise.toml` names only a major for node and pnpm
- pkl has an exact version, where generated projects use `latest`, so the freshness run proposes each upgrade
- `hk.pkl` and `dprint.json` exclude generated files and lockfiles, which nobody edits by hand
- The web app parts are skipped (server, templates, client build, and benchmarks) because there is no app to serve
- The copier parts are skipped (answers file, `.rej` guard, and its newline exception) because nothing renders this repo
- shellcheck is skipped because there are no shell scripts
- Playwright e2e is skipped, because the template's suite tests its web server

[.doneram.pkl](./.doneram.pkl) turns three doneram features off. `discover`
would replace `node = "26"` with an exact version. `lockfiles` and `manifests`
would run pnpm in the job that holds a write token. The costs:

- A new action or mise tool goes unchecked until it has a `tools` entry
- doneram's other discovery checks (such as pinning floating references and end-of-life warnings) don't run
- doneram doesn't scan `pnpm-lock.yaml` for advisories, so run `pnpm audit` yourself
- npm dependencies only move [by hand](#updating-versions)

The freshness workflow also narrows its
[GitHub App token](./.github/workflows/freshness.yml) to write access on
contents, pull requests, and workflows. Without those inputs the token gets
every permission granted to the installation. The cost is that a step needing
another permission must add it to the list.

## Syncing with app-template

Last synced with app-template commit
[`1790aa2`](https://github.com/kyleking/app-template/commit/1790aa23f07d9af67080aad482cd1e7a83ffc0fc).
Some versions here are newer than that commit's. See the
[pending backports](./ROADMAP.md#pending-app-template-backports).

1. Update your app-template checkout, then list what changed (from this repo,
   with the checkouts side by side):

   ```sh
   git -C ../app-template log --oneline 1790aa2..HEAD
   git -C ../app-template diff 1790aa2..HEAD -- app_template copier.yml .doneram.pkl .github hk.pkl mise.toml
   ```

2. Compare each changed file with its counterpart. A diff against the old
   commit shows template changes, and the [differences](#deliberate-differences)
   explain what not to copy

   | app-template                                          | Here                                  |
   | ----------------------------------------------------- | ------------------------------------- |
   | `app_template/.github/workflows/ci.yml.jinja`         | `.github/workflows/ci.yml`            |
   | `app_template/.github/workflows/freshness.yml`        | `.github/workflows/freshness.yml`     |
   | `.doneram.pkl` and `app_template/.doneram.pkl`        | `.doneram.pkl`                        |
   | `app_template/hk.pkl.jinja` and `hk.pkl`              | `hk.pkl`                              |
   | `app_template/mise.toml.jinja` and `mise.toml`        | `mise.toml`                           |
   | `copier.yml` (`hk_version`)                           | `hk.pkl` and `mise.toml`              |
   | `app_template/package.json.jinja`                     | `package.json`                        |
   | `app_template/pnpm-workspace.yaml`                    | `pnpm-workspace.yaml`                 |
   | `app_template/tsconfig.json`                          | `tsconfig.json`, `page/tsconfig.json` |
   | `app_template/biome.json`                             | `biome.json`                          |
   | `app_template/dprint.json`                            | `dprint.json`                         |
   | `app_template/.typos.toml`                            | `.typos.toml`                         |
   | `app_template/.gitignore`                             | `.gitignore`                          |
   | `app_template/AGENTS.md` and `app_template/CLAUDE.md` | `AGENTS.md` and `CLAUDE.md`           |

3. Apply what fits, in commits dedicated to the sync, and run the checks
4. Upgrade past the template's versions in separate commits
5. Record improvements the template lacks under
   [pending backports](./ROADMAP.md#pending-app-template-backports), and delete
   rows it has picked up
6. Replace the synced commit above, including the hash in both commands, with
   the output of `git -C ../app-template log -1`

## Updating versions

[.doneram.pkl](./.doneram.pkl) lists what the weekly run updates. It doesn't
write `mise.lock`, so when its PR changes `mise.toml`, run `mise lock` with the
changed tool names and commit the result.

node and pnpm move only in `mise.lock`. Preview with `--dry-run`, then run:

```sh
mise lock --bump --minimum-release-age 3d node pnpm
```

A new major also needs an edit to `mise.toml`.

For npm dependencies, `pnpm outdated` lists candidates, `pnpm update` stays
inside the declared ranges, and `pnpm update --latest <package>` crosses them.
pnpm's built-in
[`minimumReleaseAge`](https://pnpm.io/settings/dependency-resolution#minimumreleaseage)
of one day applies. The built-in setting isn't strict, so don't commit a new
`minimumReleaseAgeExclude` entry in `pnpm-workspace.yaml` without a reason.

## Freshness setup

The workflow uses a GitHub App through two repository secrets,
`DONERAM_APP_CLIENT_ID` and `DONERAM_APP_PRIVATE_KEY`. Follow the
[app setup guide](https://github.com/kyleking/doneram/blob/main/APP_SETUP.md),
and install the app on this repository. Without the secrets, the workflow falls
back to `GITHUB_TOKEN`, which can't push changes to workflow files.

The first command prompts for the Client ID, and the second reads the private
key from its file:

```sh
gh secret set DONERAM_APP_CLIENT_ID --repo KyleKing/karabiner-actions
gh secret set DONERAM_APP_PRIVATE_KEY --repo KyleKing/karabiner-actions < path/to/private-key.pem
```
