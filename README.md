# Karabiner Actions

A [Karabiner-Elements](https://karabiner-elements.pqrs.org) config written in TypeScript with home row mods, spacebar layers, and a generated keyboard diagram. [config.ts](./config.ts) holds the mappings and timing, with the constraints on changing them.

## Quick start

`pnpm build` overwrites the rules in the `Default profile` of your live Karabiner-Elements config.

```sh
mise install
pnpm install
pnpm build
```

[CONTRIBUTING.md](./CONTRIBUTING.md) covers checks and tooling.

## Features

| Layer             | Open with             | Closes when                       |
| ----------------- | --------------------- | --------------------------------- |
| Navigation        | hold `Space` then `G` | you release the chord             |
| Numpad            | `Space` then `N`      | you press `Escape` or `Caps Lock` |
| Number and symbol | `Space` then `V`      | you press `Escape` or `Caps Lock` |
| Media and system  | hold `'`              | you release `'`                   |

- Home row mods use GACS order (`A S D F` are ⌘ ⌥ ⌃ ⇧, mirrored on `J K L ;`). Tap for the letter, hold for the modifier
- Tapping `'` still types an apostrophe
- `Caps Lock` sends `Escape`, and pressing `F` and `J` together turns on Caps Lock

## Keyboard diagram

Open [docs/keyboard.html](./docs/keyboard.html) in a browser. `pnpm run docs` generates it from the compiled Karabiner rules. It shows each layer, offers practice drills, and reports rule conflicts such as a layer trigger on a home row mod key.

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

## Research: chord ergonomics and timing

A spacebar layer is a rolling chord, so its window trades false triggers against missed ones.

- [QMK combos](https://docs.qmk.fm/features/combo) default `COMBO_TERM` to 50ms and recommend "set `COMBO_TERM` as low as possible while still allowing consistent activation"
- Karabiner-Elements [`simultaneous_options`](https://karabiner-elements.pqrs.org/docs/json/complex-modifications-manipulator-definition/from/simultaneous-options/) documents a default `basic.simultaneous_threshold_milliseconds` of 50ms. `DUO_THRESHOLD` in `config.ts` sets this project's window
- [Key rollover](https://en.wikipedia.org/wiki/Key_rollover) covers why fast typing can misfire nested-key combos, and why the usual fix is to drop the combo instead of widening its window
- [A reasonable default](https://getreuer.info/posts/keyboards/symbol-layer/index.html#a-reasonable-default) doesn't cover activation timing. Its example (ShelZuuz's layout) uses "layer-tap keys on the base layer, placed symmetrically on the home row ring finger keys". Try that pattern if a wider window stops helping: a dual-role trigger (tap for the character, hold for the layer, as the media layer does) removes the spacebar timing altogether

## Credits

- Home row mods are adapted from [Erlendms/karabiner-actions](https://github.com/Erlendms/karabiner-actions)
- The layers were inspired by [getreuer's symbol layer guide](https://getreuer.info/posts/keyboards/symbol-layer/index.html#a-reasonable-default)
- Practice typing with [Monkeytype](https://monkeytype.com), using _Quote_, and _Python_ for symbols

## License

[MIT](./LICENSE) covers Kyle King's work. It does not cover work by Havn
([Erlendms/karabiner-actions](https://github.com/Erlendms/karabiner-actions)),
which has no license: every file as of
[`73b0f6b`](https://github.com/KyleKing/karabiner-actions/tree/73b0f6b513033c769694ccdb714f1051d1d05569)
(2024-03-07) in this repository's history, and anything in later versions that
derives from it. The home row mod rules in `config.ts` are adapted from that
work.
