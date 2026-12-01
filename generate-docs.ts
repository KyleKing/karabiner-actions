import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { stripTypeScriptTypes } from "node:module"
import { dirname } from "node:path"
import { parameters } from "./config.ts"
import { BROWSER_CODE_TO_KEY, KEYBOARD_LAYOUT } from "./keyboard-layout.ts"
import { type Conflict, extractHomeRowMods, extractLayers, findConflicts, type Layer, MOD_GLYPHS } from "./layers.ts"
import type { PageData } from "./page/data.ts"

const OUT = "docs/keyboard.html"

const readPage = (name: string) => readFileSync(new URL(`./page/${name}`, import.meta.url), "utf8")

// Every "<" is escaped so no string can close the inline script.
const toScriptLiteral = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c")

// Stripping blanks the types in place. The cleanup is safe only while client.ts has no multiline template literal.
const clientScript = () =>
  stripTypeScriptTypes(readPage("client.ts")).replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trimStart()

// Keep each word a likely false trigger: after a space it starts with the chord's last key,
// or for a mod-tap it rolls from the trigger into a mapped key.
const CHORD_RISK_WORDS: Record<string, string[]> = {
  g: ["give", "get"],
  n: ["next", "note"],
  v: ["very", "voice"],
}
const MOD_TAP_RISK_WORDS: Record<string, string[]> = {
  quote: ["i'll", "we'll"],
}

function riskWords(layer: Layer): string[] {
  return layer.kind === "chord"
    ? (CHORD_RISK_WORDS[layer.triggerKeys.at(-1) ?? ""] ?? [])
    : (MOD_TAP_RISK_WORDS[layer.triggerKeys[0] ?? ""] ?? [])
}

// Do not use ␣ for Space here: at body sizes it reads as an underscore.
const KEY_NAMES: Record<string, string> = {
  caps_lock: "⇪",
  escape: "Escape",
  quote: "'",
  spacebar: "Space",
}
const keyName = (code: string) => KEY_NAMES[code] ?? (code.length === 1 ? code.toUpperCase() : code.replace(/_/g, " "))

// The page looks names up here, so keyName is the only naming rule.
function keyNames(layers: Layer[]): Record<string, string> {
  const codes = [
    ...KEYBOARD_LAYOUT.flat().map((cap) => cap.code),
    ...Object.values(BROWSER_CODE_TO_KEY),
    ...layers.flatMap((l) => [...l.triggerKeys, ...l.exitKeys, ...l.mappings.map((m) => m.from)]),
  ]
  return Object.fromEntries(codes.map((code) => [code, keyName(code)]))
}

// Badge words must not repeat the state strip words ("holding", "latched").
function layerKind(layer: Layer): "hold" | "sticky" | "mod-tap" {
  if (layer.kind === "modTap") return "mod-tap"
  return layer.sticky ? "sticky" : "hold"
}

function stickyExits(layers: Layer[]): string {
  const keys = [...new Set(layers.flatMap((l) => l.exitKeys))].map(keyName)
  if (keys.length === 0) return "Nothing"
  if (keys.length === 1) return keys[0] as string
  return `${keys.slice(0, -1).join(", ")} or ${keys.at(-1)}`
}

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c] as string,
  )

function renderConflicts(conflicts: Conflict[]): string {
  const errors = conflicts.filter((c) => c.severity === "error")
  if (conflicts.length === 0) {
    return `<section class="card" id="conflicts" aria-labelledby="conflicts-h">
      <h2 class="card-title" id="conflicts-h">Conflicts</h2>
      <p class="card-body">None. Every trigger clears the home row mods, the profile threshold, and the other layers.</p>
    </section>`
  }
  const items = conflicts
    .map(
      (c) =>
        `<li><b>${escapeHtml(c.layer)}</b><span class="tag tag-${c.severity}">${
          c.severity === "error" ? "breaks typing" : "ordering"
        }</span><span class="conflict-msg">${escapeHtml(c.message)}</span></li>`,
    )
    .join("")
  const heading = errors.length
    ? `${errors.length} conflict${errors.length === 1 ? "" : "s"} that will affect typing`
    : `${conflicts.length} rule${conflicts.length === 1 ? "" : "s"} depend on ordering`
  const lede = errors.length
    ? "Fix these before rebuilding the profile."
    : "No conflicts. These layers work only because their rules sit before the mods rule. Do not reorder them."
  return `<section class="card" id="conflicts" aria-labelledby="conflicts-h">
      <h2 class="card-title" id="conflicts-h">${escapeHtml(heading)}</h2>
      <p class="card-body">${escapeHtml(lede)}</p>
      <ul class="conflicts">${items}</ul>
    </section>`
}

function renderPractice(layers: Layer[]): string {
  const rows = layers
    .map((l) => {
      const words = riskWords(l)
      const trigger = keyName(l.triggerKeys[0] ?? "")
      const second = l.triggerKeys[1] ? keyName(l.triggerKeys[1]) : ""
      const target = l.kind === "chord"
        ? `${trigger} then ${second} within ${l.threshold}ms`
        : `hold ${trigger} past ${l.threshold}ms`
      const inputs = words
        .map((w) => {
          const id = escapeHtml(`t-${l.id}-${w.replace(/\W/g, "")}`)
          return `<span class="test-row">
            <label class="test-word" for="${id}">${escapeHtml(l.kind === "chord" ? `Space then ${w}` : w)}</label>
            <input class="test-input" id="${id}" type="text" data-word="${escapeHtml(w)}" data-layer="${
              escapeHtml(l.id)
            }" data-kind="${l.kind}" data-threshold="${l.threshold}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
            <span class="test-status" role="status"></span>
          </span>`
        })
        .join("")
      const wordBlock = inputs
        ? `<div class="drill"><div class="practice-words">${inputs}</div></div>`
        : ""
      return `<div class="rep" data-layer="${escapeHtml(l.id)}" data-threshold="${l.threshold}">
        <div class="rep-head">
          <b class="rep-name">${escapeHtml(l.description)}</b>
          <span class="badge">${layerKind(l)}</span>
          <span class="rep-target">${escapeHtml(target)}</span>
        </div>
        <p class="cue">Next rep: <span class="cue-text"></span></p>
        <div class="scale" aria-hidden="true">
          <div class="scale-track"><div class="scale-line"></div><div class="marks"></div></div>
          <div class="scale-ticks"></div>
        </div>
        <p class="verdict" role="status">No reps yet.</p>
        ${wordBlock}
      </div>`
    })
    .join("")
  return `<section class="card" id="practice" aria-labelledby="practice-h">
    <h2 class="card-title" id="practice-h">Practice</h2>
    <p class="card-body">A rep is the whole gesture: open the layer, then hit the key it cues. Newest attempt solid, older ones stepping back. Type the words at normal speed. A mismatch means the layer fired mid-word. Reps reset on reload.</p>
    <p class="practice-none">Pick a layer above and its drill appears here.</p>
    ${rows}
  </section>`
}

function renderKeyboard(): string {
  const rows = KEYBOARD_LAYOUT.map((row) => {
    const caps = row
      .map((cap) => {
        const style = cap.width ? ` style="flex:${cap.width}"` : ""
        return `<div class="key" data-code="${escapeHtml(cap.code)}"${style} role="img">
          <span class="legend">${escapeHtml(cap.label)}</span>
          <span class="mod"></span>
          <span class="out"></span>
        </div>`
      })
      .join("")
    return `<div class="krow">${caps}</div>`
  }).join("")
  return `<div class="board" id="board">${rows}</div>`
}

function buildPage(): string {
  const layers = extractLayers()
  const homeRowMods = extractHomeRowMods()
  const conflicts = findConflicts(layers, homeRowMods)
  const profileThreshold = parameters["basic.simultaneous_threshold_milliseconds"]

  const data: PageData = {
    layers,
    homeRowMods,
    keyNames: keyNames(layers),
    browserCodes: BROWSER_CODE_TO_KEY,
  }

  const cards = [
    `<button type="button" class="lcard" role="tab" aria-selected="true" data-layer="base"><span class="lcard-name">Base</span><span class="lcard-chord">printed legends</span></button>`,
    ...layers.map((l) => {
      const chord = l.kind === "chord"
        ? l.triggerKeys.map(keyName).join(" then ")
        : `hold ${keyName(l.triggerKeys[0] ?? "")}`
      return `<button type="button" class="lcard" role="tab" aria-selected="false" data-layer="${
        escapeHtml(l.id)
      }"><span class="lcard-name">${escapeHtml(l.description)}</span><span class="lcard-chord">${
        escapeHtml(chord)
      }</span><span class="badge">${layerKind(l)}</span></button>`
    }),
  ].join("")

  const howto = `<ol class="howto">
      <li><b>Hold chord.</b> Hold Space, then within ${profileThreshold}ms hold the trigger key. The layer lives only while both stay down. Release either to close it.</li>
      <li><b>Sticky chord.</b> Hold Space, then within ${profileThreshold}ms press the trigger. Release both and the layer stays on, so you can tap mapped keys freely. ${
        escapeHtml(stickyExits(layers))
      } closes it.</li>
      <li><b>Mod-tap.</b> Hold the trigger alone past its hold threshold. Tapping it quickly still types the character. The layer lives while the key stays down.</li>
    </ol>`

  return `<meta charset="utf-8">
<!--
THESIS: A generated keymap that behaves like the config it came from. Refuses the
keymap-viewer grid: rounded caps, a blue accent, and instructions stacked on top of the
board. Corner legends stay — the printed letter and the mod badge both carry weight.
OWN-WORLD: One-bit. Ink on paper, no color anywhere; four dither steps carry every state
a palette would. Square 2px rules, solid offset drop shadows, cards under a menu bar,
active states inverting to solid ink. Silkscreen pixel display over a Geneva-class body.
Dark mode is inversion, the way the machine did it.
STORY: He edits config.ts, regenerates, and looks. The board says what changed, what a
key does, and what is free. Practice says whether a threshold fits his hands.
FIRST VIEWPORT: Menu bar, layer cards carrying kind badges, then the board at full width.
No prose above it; the how-to lives under Help.
FORM: Shoebox Stack (HyperCard), the challenger taken over grounded candidate 5, staged
with the twinned probe generalized to interrogate one key across every layer. Seed
fdf9541c.
-->
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Karabiner Layers</title>
<style>
${readPage("fonts.css")}${readPage("page.css")}</style>
<a class="skip" href="#main">Skip to the board</a>
<nav class="menubar" aria-label="Sections">
  <span class="menubar-mark"><span class="stackmark" aria-hidden="true"></span>Karabiner</span>
  <span class="menu">
    <a href="#main">Board</a>
    <a href="#practice">Practice</a>
    <a href="#conflicts">Conflicts</a>
    <a href="#help">Help</a>
  </span>
  <button type="button" class="invert" id="invert" aria-pressed="false">Invert</button>
</nav>
<main id="main" tabindex="-1">
  <h1>Karabiner Layers</h1>

  <div class="cardrow" id="cards" role="tablist" aria-label="Layers">${cards}</div>

  <div class="workbench">
    <div class="bench-board">
      <div class="strip" id="strip" aria-hidden="true">
        <span class="st-name"></span>
        <span class="st-state"></span>
        <span class="st-keys"></span>
        <span class="st-exit"></span>
      </div>
      <div class="stage">
        <div class="boardwrap">${renderKeyboard()}</div>
        <div class="probe" id="probe">
          <span class="probe-hint">Point at a key to see what every layer does with it.</span>
        </div>
      </div>
      <p class="legend-row">
        <span><i class="swatch" aria-hidden="true"></i> free</span>
        <span><i class="swatch mapped" aria-hidden="true"></i> mapped</span>
        <span><i class="swatch trig" aria-hidden="true"></i> trigger</span>
        <span><i class="swatch held" aria-hidden="true"></i> down now</span>
        <span><i class="swatch exit" aria-hidden="true"></i> closes a sticky layer</span>
        <span>⌘⌥⌃⇧ top right = home row mod</span>
      </p>
    </div>
    <aside class="bench-panel">${renderPractice(layers)}</aside>
  </div>

  ${renderConflicts(conflicts)}

  <details class="card" id="help" open>
    <summary>Help: how the layers fire</summary>
    ${howto}
    <table class="maptable" id="maptable">
      <caption>Every mapping on the selected layer</caption>
      <thead><tr><th scope="col">Key</th><th scope="col">Sends</th></tr></thead>
      <tbody></tbody>
    </table>
  </details>

  <p class="colophon">Read out of the compiled rules by pnpm run docs, so it cannot drift from config.ts. Hold a real chord and the board follows it, in the key order Karabiner enforces. Display type is Silkscreen, SIL Open Font License.</p>
</main>
<script>
const DATA = ${toScriptLiteral(data)};
const MOD_GLYPHS = ${toScriptLiteral(MOD_GLYPHS)};
${clientScript()}</script>
`
}

const html = buildPage()
mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, html)
console.log(`Wrote ${OUT}`)
