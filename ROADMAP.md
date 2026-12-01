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
