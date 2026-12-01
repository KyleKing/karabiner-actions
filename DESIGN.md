---
name: Karabiner Layers
description: A one-bit keymap sheet generated straight out of the compiled Karabiner rules.
colors:
  paper: "#ffffff"
  ink: "#000000"
typography:
  display:
    fontFamily: "Silkscreen, Geneva, Verdana, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "normal"
  title:
    fontFamily: "Silkscreen, Geneva, Verdana, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "normal"
  menu:
    fontFamily: "Silkscreen, Geneva, Verdana, sans-serif"
    fontSize: "0.7rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0.02em"
  body:
    fontFamily: "Geneva, Verdana, DejaVu Sans, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "normal"
  bodyLarge:
    fontFamily: "Geneva, Verdana, DejaVu Sans, system-ui, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "normal"
  bodySmall:
    fontFamily: "Geneva, Verdana, DejaVu Sans, system-ui, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "normal"
  bodyFine:
    fontFamily: "Geneva, Verdana, DejaVu Sans, system-ui, sans-serif"
    fontSize: "0.78rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "normal"
  bodyCap:
    fontFamily: "Geneva, Verdana, DejaVu Sans, system-ui, sans-serif"
    fontSize: "0.72rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0.02em"
  modGlyph:
    fontFamily: "Geneva, Verdana, DejaVu Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "normal"
rounded:
  square: "0"
spacing:
  key-gap: "0.34rem"
  gap: "0.6rem"
  card-pad: "1.3rem"
  page: "1.5rem"
  section: "3rem"
components:
  layer-card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "0.55rem 0.65rem 0.6rem"
  layer-card-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.square}"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "1.2rem 1.3rem 1.4rem"
  keycap:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    height: "54px"
  keycap-trigger:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.square}"
    height: "54px"
  badge:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.bodyCap}"
    rounded: "{rounded.square}"
    padding: "0.1rem 0.32rem"
  input-text:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "0.15rem 0.35rem"
    width: "6.5rem"
  menubar:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.menu}"
    rounded: "{rounded.square}"
    padding: "0.65rem 0.9rem"
---

# Design System: Karabiner Layers

## Overview

**Creative North Star: "The Shoebox Stack"**

The page is a HyperCard stack rendered in one bit. Everything is ink on paper: a hard 2px rule around every surface, a solid offset copy of that rule standing in for a shadow, and a menu bar pinned to the top edge with cards sitting under it. Nothing is soft, nothing fades, and nothing has a corner radius. The one gesture of depth is a stack of card edges drawn behind the keyboard, because the page's subject is literally a stack of layers.

Density is high and deliberate. The reader wrote the config and comes back to check one thing, so the first viewport is the menu bar, the layer cards, and the board at full width. No prose sits above the board. Instructions live under Help, collapsed. Type does the work a palette would do elsewhere: a pixel display face names the interface's own words, a Geneva-class body face carries every word that came out of `config.ts`, and rank is expressed by size, never by a lighter ink.

What the page refuses is the keymap-viewer look it would otherwise inherit: rounded caps, a blue accent, colored layer chips, and a wall of how-to stacked above the diagram. It also refuses grey. There is no third value anywhere in the stylesheet, so a "muted" state has to be expressed as a smaller size, a hairline instead of a rule, or a dither instead of a solid.

**Key Characteristics:**

- Exactly two color values, `--paper` and `--ink`, swapped for dark mode
- Zero radius, zero blur, zero opacity, zero transition
- 2px structural rules and 1px interior hairlines, nothing between
- Solid offset drop shadows at 3px, 5px, and a doubled 5px/11px deck edge
- Dither fills built from CSS gradients so they invert with the tokens
- Silkscreen for chrome only; the body face carries everything you actually have to read

## Colors

A one-bit palette: two literal values and the inversion between them.

### Primary

- **Ink** (`{colors.ink}`): every rule, every glyph, every fill. Also the background of anything currently active: the selected layer card, a trigger keycap, the live state pill, a hovered menu item, an error tag, and the skip link.

### Neutral

- **Paper** (`{colors.paper}`): the page, every card and keycap at rest, and the foreground color of anything drawn on ink.

Dark mode is inversion rather than a second palette. `prefers-color-scheme: dark` swaps the two custom properties, and a `data-invert` attribute on `:root` overrides the media query in either direction from the Invert button in the menu bar. Nothing else in the stylesheet knows which mode it is in, because every rule is written against the tokens.

The four density steps that stand in for a palette are gradients, not colors, so they invert with the tokens automatically. Ranked heaviest to lightest: solid ink; ink with a paper dot dither (`radial-gradient(var(--paper) .55px, transparent .65px)` at 3px); paper with an ink dot dither (`radial-gradient(var(--ink) .6px, transparent .7px)` at 5px); bare paper. The board spends the ends and the middle of that ladder (empty, ink dot, solid) on free, mapped, and trigger. The practice scale spends all four on rep age, newest to oldest.

### Named Rules

**The Two-Token Rule.** `--paper` and `--ink` are the whole palette. A third value, a tint, or a grey is a defect, not a variation. If a state needs to read as secondary, change its size, its border weight, or its fill density.

**The No-Grey Rule.** De-emphasis is never carried by `opacity` or a faded ink. The stylesheet contains no `opacity`, no `rgba()`, and no alpha of any kind, and adding one breaks inversion.

**The Literal Value Rule.** The tokens stay literal `#fff` and `#000`. The Invert button reads the computed value of `--paper` and compares it as a string, so replacing either with `white`, `hsl()`, or a near-black silently breaks the toggle.

**The Three-Fill Legend Rule.** Empty, ink dot dither, and solid ink mean free, mapped, and trigger on the board, and no second legend on the page may re-teach those three fills as a different taxonomy. This is why the interaction-kind badges (hold, sticky, mod-tap) carry a word in an outlined chip and no fill swatch at all. The rule governs swatch legends only: solid-ink inversion as the current, active, or severe state is native to this world and used freely on cards, caps, tags, and menu items.

## Typography

**Display Font:** Silkscreen (with Geneva, Verdana, sans-serif), embedded as a base64 woff2 data URI under the SIL Open Font License, in 400 and 700
**Body Font:** Geneva (with Verdana, DejaVu Sans, system-ui, sans-serif)

**Character:** A bitmap pixel face against a plain bitmap-era sans. Silkscreen is the machine talking about itself; Geneva is the machine reading your file back to you. The pairing is the whole hierarchy, since there is no weight ladder, no italics, and no color to spend.

### Hierarchy

Two faces, declared as custom properties on `:root` in `page/page.css`. No literal `font-size` appears anywhere else in the stylesheet; a new literal is drift, not a decision. Nothing on the page renders below 11px.

Silkscreen is **chrome only** — three sizes, all of them furniture:

- **Display** (1.05rem, `--t-display`): the page title, once.
- **Title** (0.8rem, `--t-title`): card headings and the Help summary.
- **Menu** (0.7rem, 0.02em tracking, `--t-menu`): the menu bar, the skip link, the Invert button.

The body face carries everything a reader has to parse:

- **Body** (15px/1.55): running prose. Measures capped 68ch–76ch.
- **Large** (0.9rem, `--t-lg`): layer names, practice row names, conflict layer names — anything naming a thing from `config.ts`.
- **Small** (0.85rem, `--t-sm`): card bodies, cues, verdicts, how-to items, tables, probe text, inputs, base-layer keycap legends.
- **Fine** (0.78rem, `--t-xs`): colophon, drill status, state strip, home row mod badges.
- **Cap** (0.72rem, `--t-cap`): the floor. Keycap corner legends, scale ticks, kind badges, severity tags, drill words.
- **Mod glyph** (1rem bold, `--t-mod`): the ⇧ ⌘ ⌥ ⌃ badge on a keycap. It sits above the ramp because it is a symbol rather than text, and at cap size a symbol needs more room than a word to stay legible.

### Named Rules

**The Chrome-Only Rule.** Silkscreen sets the menu bar, the page title, and card titles. Nothing else. A bitmap face below roughly 11px is unreadable, and every small thing on this page — keycap legends, badges, tick labels, drill words — is something you have to read rather than glance at. Two further reasons it never touches content: Silkscreen's ampersand reads as a dollar sign, and layer names come out of `config.ts` containing ampersands.

**The Eleven-Pixel Floor.** No text renders below `--t-cap` (0.72rem, ~11.5px). If something needs to be smaller to fit, the container is wrong.

**The Pixel-Ceiling Rule.** Silkscreen never runs above 1.05rem and never sets a sentence. A block of running text in the display face is out of world.

## Layout

A two-column workbench inside a centered page, `min-width: 1200px` and `max-width: 1400px`, with a 1.5rem gutter and 6rem of bottom padding. The board takes the left column and the practice panel a fixed 24rem on the right, separated by 1.5rem. Conflicts and Help run full width underneath. The menu bar is full-bleed and sticky at the top with a 2px bottom rule; it is the only sticky element.

Order in the first viewport is fixed: menu bar, `h1`, the layer card row, then the board at full width. The state strip sits above the board and the probe directly under it, all three inside one `.stage` element that carries the deck edge, so the board reads as one instrument rather than three stacked boxes. The fill legend sits outside the stage, below it.

Layer cards flow in a wrapping flex row with a 0.6rem gap, each card `flex: 1 1 0` with an 8.5rem floor, so a config with more layers packs tighter rather than scrolling.

The board is a column of flex rows with a 0.34rem gutter in both axes and a `min-width: 760px` inside a horizontally scrolling wrapper. Keycaps are `flex: 1` with a fixed 54px height rather than an aspect ratio, because a 6.25u spacebar with an aspect ratio would stretch its entire row. Width variance is carried by `flex` on the cap, which is emitted from the layout data.

Below the board, sections are cards separated by 3rem. Internal card padding is 1.2rem top, 1.3rem sides, 1.4rem bottom. There are no breakpoints. The board needs 760px and the panel 24rem, so under 1200px the page scrolls sideways rather than reflowing. This is deliberate: the page describes gestures that need a hardware keyboard, so a narrow window is a resized desktop window, never a phone.

### Named Rules

**The One-Drill Rule.** The layer card row is the only selector on the page. It drives the board, the mapping table, the state strip, and the practice drill together, so exactly one drill is ever on screen and picking Numpad gets you the Numpad board and the Numpad drill at once. Rendering every layer's drill at once was what made the page a 2800px scroll.

**The Wash Rule.** The mapped-key dither sits on a 5px grid, not a 3px one, because a key's own output is printed on top of it. The fill answers "is this claimed" from across the board and must never compete with the glyph it sits behind. Tightening the grid makes the board unskimmable.

**The Symbol-Over-Word Rule.** Where a key sends a named command, the cap says the word (PgUp, Home, mute, vol +, Mission). Arrows are the one exception, because ← ↓ ↑ → carry direction faster than any word. Symbols that differ by a single stroke are banned outright: ⇞ against ⇟ failed the same way 🔉 against 🔊 did.

**The Board-First Rule.** Nothing explanatory goes above the board. The reader wrote the config; instructions he has already read cost him on every visit. New guidance goes into the collapsed Help card or into the probe, never into a lede.

## Elevation & Depth

Depth is drawn, not simulated. Every shadow in the stylesheet is a hard offset copy of the ink outline with zero blur and zero spread softening, so the page still reads correctly after inversion and prints as line art. Nothing raises on hover; things move instead, and the shadow shortens by exactly the distance moved so the object appears to slide toward the page.

### Shadow Vocabulary

- **Card lift** (`box-shadow: 3px 3px 0 var(--ink)`): layer cards at rest.
- **Card press** (`box-shadow: 2px 2px 0 var(--ink)` with `transform: translate(1px, 1px)`): layer card hover. The selected card drops the shadow entirely and translates the full 3px, so it is flush against the page.
- **Panel lift** (`box-shadow: 4px 4px 0 var(--ink)`): the Practice, Conflicts, and Help cards.
- **Deck edge** (`box-shadow: 4px 4px 0 var(--paper), 4px 4px 0 2px var(--ink), 9px 9px 0 var(--paper), 9px 9px 0 2px var(--ink)`): the board wrapper only. Two outlined card edges peeking out behind the front card. Paper-then-ink pairs at each offset draw an outline rather than a slab.
- **Held key** (`box-shadow: inset 0 0 0 3px var(--ink)`, inverted to paper on a trigger cap): a key physically down right now. Inset, because a pressed key goes in.

### Named Rules

**The Offset-Solid Rule.** Shadows are solid, square, unblurred offsets of the ink outline at 3px, 4px, or the doubled 4px/9px deck. Any blur radius, alpha, or spread that softens an edge is out of world.

**The Press-Inward Rule.** Pressure reads as an inset ring and a translate toward the shadow. Nothing on this page lifts off the paper on interaction.

## Shapes

Every corner is square. `border-radius` appears once in the stylesheet, set to `0` on the text input to beat the UA default. Structural edges are `--rule` (2px) solid ink: the menu bar underline, cards, keycaps, the board wrapper, the strip, the probe, and inputs. Interior divisions are 1px hairlines: conflict list rows, practice rep separators, the mapping table, the scale track and its ticks, and the small outlined chips (badge, tag, key cap in the strip, the free-count chip). There is nothing between 1px and 2px, and the two weights are the entire hierarchy of enclosure.

Dashed borders mean provisional or released. A focused layer card takes a 2px dashed outline at 3px offset; a focused text input swaps its solid border to dashed; the drill block hangs off a 1px dashed rule; the practice threshold line is a 2px dashed vertical; a strip key cap that has been released but is still latched turns dashed.

Fills are dither patterns rather than tints, all built on a 3px grid so they read as a texture at keycap scale and as a tone at swatch scale.

### Named Rules

**The Square-Corner Rule.** Radius is zero everywhere, including inputs, chips, keycaps, and badges. A rounded cap is the single most legible tell of the keymap-viewer look this page refuses.

## Components

### Layer Cards (the tab strip)

The index of the stack. A left-aligned button carrying the layer name in the body face at 0.82rem bold, its chord in the body face at 0.76rem, and a kind badge. Outlined 2px with a 3px offset shadow; hover slides it 1px into a 2px shadow; the selected card inverts to solid ink, drops its shadow, and translates the full 3px so it sits flat. Focus is a dashed 2px outline at 3px offset. The row is a real `tablist`: arrow keys move and select. When a card is selected, its badge border flips to paper so the outline survives the inversion.

### Badges and Tags

Outlined chips in Silkscreen at 0.55rem with 0.04em tracking, 1px border, `0.1rem 0.32rem` padding. Kind badges (hold, sticky, mod-tap) are always outline-only and never take a fill, by the Three-Fill Legend Rule. Severity tags are the one chip that fills: an error tag inverts to solid ink, a warning tag stays outlined.

### Cards

2px ink outline, paper ground, 4px offset shadow, 2rem above. The title is Silkscreen 0.8rem; the body is the body face at 0.85rem capped at 68ch. The Help card is a `details` whose summary spans the full card padding and carries a `▶`/`▼` prefix instead of a disclosure marker; focus inverts the whole summary bar.

### Inputs

2px ink border, paper ground, square corners, `0.15rem 0.35rem` padding, 6.5rem wide, body face at 0.85rem. Focus removes the UA outline and switches the border to dashed. The status line beside each input is body face at 0.78rem with a reserved 1.2em min-height so a verdict appearing does not shift the row.

### Navigation (the menu bar)

Sticky, full-bleed, paper ground, 2px bottom rule, Silkscreen 0.7rem with 0.02em tracking. It opens with a stack mark (a 12x10 outlined rectangle with a second outlined rectangle offset up and right, the deck edge in miniature) and the word Karabiner in bold. Section links are plain text; hover and focus both invert to solid ink with the UA outline suppressed. The Invert toggle is pushed to the far right by `margin-left: auto`, separated by a 2px left rule, and inverts on hover the same way.

### The Board (signature)

A fixed-height (54px) grid of outlined caps. Each cap carries three slots: a printed legend in Silkscreen 0.5rem in the top-left corner, a home row mod glyph in the body face 0.72rem bold in the top-right corner, and the layer output centered in body face 1.05rem bold. Output type steps down to 0.8rem at 3–5 characters and 0.6rem beyond that so long action names fit the cap. On the base layer the printed legend leaves the corner for the center of the cap at 0.8rem, because on base the printed letter _is_ the content.

Cap states: mapped takes the ink dot dither; trigger inverts to solid ink; a key held right now takes the inset 3px ring; the probed key takes a dashed outline inset 6px. Unmapped caps stay bare paper and fully legible, because an unclaimed key is what you are hunting for when you add a mapping.

### The Probe (signature)

A strip welded to the bottom edge of the board wrapper. Hovering any cap lists what every layer does with that key, one row per claiming layer, plus an outlined count of how many layers leave it free. The layer name is 0.78rem and its output is bold at body size: rank inside the row is carried by size, since there is no lighter ink to spend.

### The Practice Scale (signature)

A 48px outlined track with a dashed vertical threshold line labelled in Silkscreen 0.5rem, and a tick row underneath. Each attempt lands as a 6px outlined mark positioned by time and clamped between 1% and 99% so an extreme attempt still renders as a whole bar. The four marks step down the density ladder and the height ladder together: newest is solid ink at 100% height, then ink-with-paper-dither at 72%, then paper-with-ink-dither at 50%, then bare paper at 32%. Age is legible twice, by fill and by height, which is what lets a one-bit page carry a four-step series at all.

## Do's and Don'ts

### Do:

- **Do** write every new rule against `var(--paper)` and `var(--ink)` so it inverts for free.
- **Do** express secondary rank with a smaller size, a 1px hairline instead of a 2px rule, or a lighter dither step.
- **Do** use Silkscreen for words the page owns and the body face for anything read out of `config.ts`.
- **Do** give new surfaces a 2px ink outline and, if they are meant to sit above the page, a solid offset shadow at 3px or 4px.
- **Do** keep the four dither steps on the 3px grid so a new fill reads as a member of the existing ladder.
- **Do** derive every displayed fact from the compiled rules; a hardcoded threshold, exit key, or layer count is a defect, and the visual system assumes counts can change (cards wrap, the board scrolls).

### Don't:

- **Don't** introduce a third color value, a grey, a tint, or any use of `opacity` or alpha.
- **Don't** replace the literal `#fff` / `#000` token values; the Invert button string-compares the computed `--paper`.
- **Don't** build a second swatch legend on empty / dot-dither / solid ink. Those three fills mean free, mapped, and trigger, and nothing else on the page may re-teach them.
- **Don't** add a corner radius, a blurred shadow, or a transition. The stylesheet contains none of the three, and each one is a visible break in the world.
- **Don't** set running prose in Silkscreen, or run it above 1.05rem.
- **Don't** put explanatory prose above the board. Help is collapsed under the board for a reason.
- **Don't** add an external font, stylesheet, script, or image request. The page must open from `file://` as a single self-contained file.
