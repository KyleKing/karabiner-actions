# Karabiner Actions

Home Row Mods (HRM) are adapted from: <https://github.com/Erlendms/karabiner-actions>. Implemented as GACS, but easily configurable for other orders

The layers were inspired by: <https://getreuer.info/posts/keyboards/symbol-layer/index.html#a-reasonable-default>

Keyboard practice is with <https://monkeytype.com> using _Quote_ and _Python_ to practice with symbols

## Research: chord ergonomics and timing

The `duoLayer` triggers require spacebar-then-letter within a tight window, which
is a genuine rolling chord rather than a hold-then-tap. A few sources on the
tradeoff between window size (false triggers vs. missed triggers) and on
alternative activation patterns:

- [Combos | QMK Firmware](https://docs.qmk.fm/features/combo) sets `COMBO_TERM`
  to 50ms by default and recommends "set `COMBO_TERM` as low as possible while
  still allowing consistent activation" — the window should shrink toward the
  false-trigger boundary, not grow toward comfort.
- [`from.simultaneous_options` | Karabiner-Elements](https://karabiner-elements.pqrs.org/docs/json/complex-modifications-manipulator-definition/from/simultaneous-options/)
  documents Karabiner's own default for `basic.simultaneous_threshold_milliseconds`
  as 50ms. `DUO_THRESHOLD` in `config.ts` sets this project's window.
- [Key rollover](https://en.wikipedia.org/wiki/Key_rollover) covers why fast
  typing can misfire nested-key combos, and why the standard mitigation is
  dropping the offending combo rather than widening its term.
- [A reasonable default](https://getreuer.info/posts/keyboards/symbol-layer/index.html#a-reasonable-default)
  doesn't cover activation timing directly; its own example (ShelZuuz's layout)
  uses "layer-tap keys on the base layer, placed symmetrically on the home row
  ring finger keys" — a hold-based dual-role key, not a two-key chord race.
  That's the pattern to reach for if raising the threshold stops being enough:
  make the trigger letter itself dual-role (tap for the letter, hold for the
  layer), which removes the spacebar synchronization entirely instead of
  loosening it.

## Quick Start

```sh
# Install Node, pnpm, and the linters
mise install

# Install dependencies
pnpm install

# Install git hooks
hk install --mise

# Apply changes from config
pnpm build

# Regenerate the keyboard diagram at docs/keyboard.html
pnpm run docs

# Check the config for layer conflicts
pnpm test
```

## Features

### Active Layers

Most layers trigger on spacebar first, then the layer key, within a 60ms window:

- **Navigation Layer** (`Space → G`): Vim-style HJKL navigation, page up/down, home/end, word jumping
- **Numpad** (`Space → N`): Right-hand numpad layout for data entry
- **Number & Symbols** (`Space → V`): Number row on QWERTY, shifted symbols on the home row

Navigation stays active while you hold the chord. Numpad and Number & Symbols are sticky: chord once, type, then press Escape or Caps Lock to close.

**Media Controls** (`hold '`) is the exception: it's a mod-tap, not a spacebar chord. Hold `'` alone past the hold threshold to activate it, tap `'` alone to type an apostrophe. No synchronization with spacebar is needed, which is easier to land reliably than a chord (see the research section above).

Two constraints keep the chord layers from interfering with typing. Triggers avoid the home row mod keys (`a s d f j k l ;`), because a layer's trigger manipulator is matched before the Home Row Mods rule and would shadow that modifier. And the trigger window tracks `basic.simultaneous_threshold_milliseconds` rather than karabiner.ts's 200ms default, since every spacebar duoLayer withholds the spacebar keypress until that window closes.

### Home Row Mods (GACS Layout)

- **Left Hand**: A (⌘), S (⌥), D (⌃), F (⇧)
- **Right Hand**: J (⇧), K (⌃), L (⌥), ; (⌘)
- Tap for letter, hold for modifier

### Other Features

- **Caps Lock → Escape** (tap) | **Both Shifts → Caps Lock** (press together: `F` + `J`)

## Karabiner-Elements 17.0.0 workaround

The home row mods depend on a workaround for
[Karabiner-Elements#4633](https://github.com/pqrs-org/Karabiner-Elements/issues/4633)
(see also [#4641](https://github.com/pqrs-org/Karabiner-Elements/issues/4641)),
where fast rolls between tap-hold keys type letters twice. In the 17.0.0 source,
a second key cancels an earlier key's `to_if_alone` only if it produces output on
key down. `ROLLOVER_FIX` in `config.ts` gives each home row mod that output by
setting a `rollover_fix` variable that nothing reads. The `'` media mod-tap
already sets a variable on key down, so it doesn't need `ROLLOVER_FIX`.

Remove the workaround once a Karabiner-Elements release fixes #4633:

1. Upgrade Karabiner-Elements
2. Delete `ROLLOVER_FIX`, its `.to(ROLLOVER_FIX)` calls, and this section
3. Run `pnpm build`
4. In a text editor, press `s`, press `l`, release `s`, then release `l`, with
   each key held for under 200ms. Repeat 10 times, then try `lk`, `as`, and
   `jk`. Each attempt should type both letters once. If any letter doubles,
   restore the workaround

## Documentation

`pnpm run docs` writes [docs/keyboard.html](./docs/keyboard.html), a keyboard diagram built by reading the compiled Karabiner rules rather than a hand-maintained copy of them, so it cannot drift from the config. Open it directly in a browser.

Click a tab to pin a layer, or hold the real chord (spacebar, then the trigger key) and the diagram follows along. Home row mods stay badged on every layer.

The page also reports conflicts that Karabiner itself will not warn about: a trigger sitting on a home row mod key, a non-strict `key_down_order`, a trigger window wider than the profile threshold, and two layers claiming the same chord. `pnpm test` asserts the same rules, so CI fails rather than shipping a config that breaks typing.

### Layout

- `config.ts` — the rules and profile parameters, imported by everything else
- `my-index.ts` — writes the profile (`pnpm build`)
- `layers.ts` — reads the compiled rules back out and finds conflicts
- `generate-docs.ts` / `keyboard-layout.ts` — render the diagram
- `page/` — the page's CSS, embedded fonts, and browser code, which the generator inlines

## License

[MIT](./LICENSE) covers Kyle King's work. It does not cover work by Havn
([Erlendms/karabiner-actions](https://github.com/Erlendms/karabiner-actions)),
which has no license: every file as of
[`73b0f6b`](https://github.com/KyleKing/karabiner-actions/tree/73b0f6b513033c769694ccdb714f1051d1d05569)
(2024-03-07) in this repository's history, and anything in later versions that
derives from it. The home row mod rules in `config.ts` are adapted from that
work.
