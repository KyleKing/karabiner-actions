# Roadmap

## Home row mod katas (proposal)

Turn the manual checks for home row mods into repeatable drills in the Practice
panel of `docs/keyboard.html`. The page must still work from `file://` (see
[PRODUCT.md](./PRODUCT.md)).

Build in this order:

1. Typing passage: type a passage and count doubled, dropped, and swapped
   letters. Include space-then-letter phrases and words such as `class`,
   `skill`, `falls`, and `works`
2. Rolls and chords: short targets that must come out exactly, such as `sl`
   from overlapping `s` and `l`, `st` from a roll into a plain key, and `sdf`
   from a tapped chord
3. Holds and shortcuts: cue a modifier combination and score what arrives,
   including modifiers added one at a time

Limits: the browser sees only Karabiner's output, so it cannot confirm that
physical presses overlapped (use EventViewer to diagnose a failure). macOS or
another app may take a shortcut before the page receives it.

## Pending app-template backports

Compared with app-template
[`1790aa2`](https://github.com/kyleking/app-template/commit/1790aa23f07d9af67080aad482cd1e7a83ffc0fc).
After a template change, run `mise run ctt` there to update `.ctt/`. "Both"
means the root file and its `app_template/` counterpart.

| Files                                       | Change                                                                                                                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Both `freshness.yml`                        | Add `permission-contents`, `permission-pull-requests`, and `permission-workflows: write` to `create-github-app-token`, with the comment     |
| Both `freshness.yml`                        | Update `create-github-app-token` to 3.4.0, `create-pull-request` to 8.1.3, `mise-action` to 5.4.0, and the doneram SHA and version to 3.1.0 |
| Both CI workflows                           | Update `mise-action` to 5.4.0                                                                                                               |
| Both CI workflows                           | Set `persist-credentials: false` on each checkout                                                                                           |
| Both `.doneram.pkl`                         | Use the 3.1.0 schema URLs                                                                                                                   |
| Both `.doneram.pkl`                         | Set `discover`, `lockfiles`, and `manifests` to `false`, with comments. Decide for generated projects separately (see below)                |
| `copier.yml`, root `hk.pkl` and `mise.toml` | Update hk to 2.14.0 and render                                                                                                              |
| `app_template/mise.toml.jinja`              | Update typos to 1.52.2                                                                                                                      |
| `app_template/dprint.json`                  | Update the typescript plugin to 0.101.0 and malva to 0.16.1                                                                                 |
| `app_template/hk.pkl.jinja`                 | Add `--allow-no-files` to both dprint commands, because dprint fails when every file passed to it is excluded                               |
| Root `.doneram.pkl`                         | Track `version:` in `app_template/.github/workflows/freshness.yml`, which no `doneram-version` site covers                                  |
| Root `.doneram.pkl`                         | Fix `expect` for the root `ci.yml`, which has three `checkout` uses (expects 2) and two `mise-action` uses (expects 1)                      |

In generated projects, `discover = false` also stops
[copier template updates](https://github.com/kyleking/doneram#copier-templates).
`app_template/.doneram.pkl` declares no tools, so those projects would be left
with no pin checks from it. It is also in `_skip_if_exists`, so `copier update`
won't change the file in existing projects.
