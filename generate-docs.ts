import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parameters } from "./config.ts";
import { SILKSCREEN_BOLD, SILKSCREEN_REGULAR } from "./fonts.ts";
import { BROWSER_CODE_TO_KEY, KEYBOARD_LAYOUT } from "./keyboard-layout.ts";
import {
  type Conflict,
  extractHomeRowMods,
  extractLayers,
  findConflicts,
  type Layer,
} from "./layers.ts";

const OUT = "docs/keyboard.html";

// Real words picked to maximize the chance of exposing a false trigger:
// chord layers key off the last letter (a word starting with it, after a
// space, is the exact risk case layers.ts's own conflict checker flags), and
// the mod-tap layer keys off a letter immediately followed by one of its
// mapped action keys (the exact rollover scenario .delay() guards against).
const CHORD_RISK_WORDS: Record<string, string[]> = {
  g: ["give", "get"],
  n: ["next", "note"],
  v: ["very", "voice"],
};
const MOD_TAP_RISK_WORDS: Record<string, string[]> = {
  quote: ["i'll", "we'll"],
};

function riskWords(layer: Layer): string[] {
  return layer.kind === "chord"
    ? (CHORD_RISK_WORDS[layer.triggerKeys.at(-1) ?? ""] ?? [])
    : (MOD_TAP_RISK_WORDS[layer.triggerKeys[0] ?? ""] ?? []);
}

// "Space" spelled out, not ␣: at body sizes the open-box glyph reads as an
// underscore, and half the page's instructions hang off it.
const TRIGGER_GLYPHS: Record<string, string> = {
  caps_lock: "⇪",
  escape: "Escape",
  quote: "'",
  spacebar: "Space",
};
const triggerGlyph = (key: string) => TRIGGER_GLYPHS[key] ?? key.toUpperCase();

// Hold, sticky, and mod-tap are three different gestures. The badge names the
// kind and the state strip names what the layer is doing right now, so the two
// never repeat a word.
function layerKind(layer: Layer): "hold" | "sticky" | "modtap" {
  if (layer.kind === "modTap") return "modtap";
  return layer.sticky ? "sticky" : "hold";
}

// Read off the rules rather than restated, so renaming the escape hatch in
// config.ts cannot leave the instructions lying.
function stickyExits(layers: Layer[]): string {
  const keys = [...new Set(layers.flatMap((l) => l.exitKeys))].map(triggerGlyph);
  if (keys.length === 0) return "Nothing";
  if (keys.length === 1) return keys[0] as string;
  return `${keys.slice(0, -1).join(", ")} or ${keys.at(-1)}`;
}

const KIND_LABEL: Record<string, string> = {
  hold: "hold",
  sticky: "sticky",
  modtap: "mod-tap",
};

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
  );

function renderConflicts(conflicts: Conflict[]): string {
  const errors = conflicts.filter((c) => c.severity === "error");
  if (conflicts.length === 0) {
    return `<section class="card" id="conflicts" aria-labelledby="conflicts-h">
      <h2 class="card-title" id="conflicts-h">Conflicts</h2>
      <p class="card-body">None. Every trigger clears the home row mods, the profile threshold, and the other layers.</p>
    </section>`;
  }
  const items = conflicts
    .map(
      (c) =>
        `<li><b>${escapeHtml(c.layer)}</b><span class="tag tag-${c.severity}">${c.severity === "error" ? "breaks typing" : "ordering"}</span><span class="conflict-msg">${escapeHtml(c.message)}</span></li>`,
    )
    .join("");
  const heading = errors.length
    ? `${errors.length} conflict${errors.length === 1 ? "" : "s"} that will affect typing`
    : `${conflicts.length} rule${conflicts.length === 1 ? "" : "s"} depend on ordering`;
  const lede = errors.length
    ? "Fix these before rebuilding the profile."
    : "No conflicts. These layers work only because their rules sit before the mods rule. Do not reorder them.";
  return `<section class="card" id="conflicts" aria-labelledby="conflicts-h">
      <h2 class="card-title" id="conflicts-h">${escapeHtml(heading)}</h2>
      <p class="card-body">${escapeHtml(lede)}</p>
      <ul class="conflicts">${items}</ul>
    </section>`;
}

function renderPractice(layers: Layer[]): string {
  const rows = layers
    .map((l) => {
      const words = riskWords(l);
      const kind = layerKind(l);
      const trigger = triggerGlyph(l.triggerKeys[0] ?? "");
      const second = l.triggerKeys[1] ? triggerGlyph(l.triggerKeys[1]) : "";
      const target =
        l.kind === "chord"
          ? `${trigger} then ${second} within ${l.threshold}ms`
          : `hold ${trigger} past ${l.threshold}ms`;
      const inputs = words
        .map((w) => {
          const id = `t-${l.id}-${w.replace(/\W/g, "")}`;
          return `<span class="test-row">
            <label class="test-word" for="${id}">${escapeHtml(l.kind === "chord" ? `Space then ${w}` : w)}</label>
            <input class="test-input" id="${id}" type="text" data-word="${w}" data-layer="${l.id}" data-kind="${l.kind}" data-threshold="${l.threshold}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
            <span class="test-status" role="status"></span>
          </span>`;
        })
        .join("");
      const wordBlock = inputs
        ? `<div class="drill"><div class="practice-words">${inputs}</div></div>`
        : "";
      return `<div class="rep" data-layer="${l.id}" data-threshold="${l.threshold}">
        <div class="rep-head">
          <b class="rep-name">${escapeHtml(l.description)}</b>
          <span class="badge badge-${kind}">${KIND_LABEL[kind]}</span>
          <span class="rep-target">${escapeHtml(target)}</span>
        </div>
        <p class="cue">Next rep: <span class="cue-text"></span></p>
        <div class="scale" aria-hidden="true">
          <div class="scale-track"><div class="scale-line"></div><div class="marks"></div></div>
          <div class="scale-ticks"></div>
        </div>
        <p class="verdict" role="status">No reps yet.</p>
        ${wordBlock}
      </div>`;
    })
    .join("");
  return `<section class="card" id="practice" aria-labelledby="practice-h">
    <h2 class="card-title" id="practice-h">Practice</h2>
    <p class="card-body">A rep is the whole gesture: open the layer, then hit the key it cues. Newest attempt solid, older ones stepping back. Type the words at normal speed. A mismatch means the layer fired mid-word. Reps reset on reload.</p>
    <p class="practice-none">Pick a layer above and its drill appears here.</p>
    ${rows}
  </section>`;
}

function renderKeyboard(): string {
  const rows = KEYBOARD_LAYOUT.map((row) => {
    const caps = row
      .map((cap) => {
        const style = cap.width ? ` style="flex:${cap.width}"` : "";
        return `<div class="key" data-code="${cap.code}"${style} role="img">
          <span class="legend">${escapeHtml(cap.label)}</span>
          <span class="mod"></span>
          <span class="out"></span>
        </div>`;
      })
      .join("");
    return `<div class="krow">${caps}</div>`;
  }).join("");
  return `<div class="board" id="board">${rows}</div>`;
}

function buildPage(): string {
  const layers = extractLayers();
  const homeRowMods = extractHomeRowMods();
  const conflicts = findConflicts(layers, homeRowMods);
  const profileThreshold = parameters["basic.simultaneous_threshold_milliseconds"];

  const data = {
    layers,
    homeRowMods,
    browserCodes: BROWSER_CODE_TO_KEY,
  };

  const cards = [
    `<button type="button" class="lcard" role="tab" aria-selected="true" data-layer="base"><span class="lcard-name">Base</span><span class="lcard-chord">printed legends</span></button>`,
    ...layers.map((l) => {
      const kind = layerKind(l);
      const chord =
        l.kind === "chord"
          ? l.triggerKeys.map(triggerGlyph).join(" then ")
          : `hold ${triggerGlyph(l.triggerKeys[0] ?? "")}`;
      return `<button type="button" class="lcard" role="tab" aria-selected="false" data-layer="${l.id}"><span class="lcard-name">${escapeHtml(l.description)}</span><span class="lcard-chord">${chord}</span><span class="badge badge-${kind}">${KIND_LABEL[kind]}</span></button>`;
    }),
  ].join("");

  const howto = `<ol class="howto">
      <li><b>Hold chord.</b> Hold Space, then within ${profileThreshold}ms hold the trigger key. The layer lives only while both stay down. Release either to close it.</li>
      <li><b>Sticky chord.</b> Hold Space, then within ${profileThreshold}ms press the trigger. Release both and the layer stays on, so you can tap mapped keys freely. ${escapeHtml(stickyExits(layers))} closes it.</li>
      <li><b>Mod-tap.</b> Hold the trigger alone past its hold threshold. Tapping it quickly still types the character. The layer lives while the key stays down.</li>
    </ol>`;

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
  /* Silkscreen by Jason Kottke, SIL Open Font License 1.1. Embedded so the page
     still works opened straight off disk. */
  @font-face {
    font-family: "Silkscreen"; font-style: normal; font-weight: 400; font-display: block;
    src: url("${SILKSCREEN_REGULAR}") format("woff2");
  }
  @font-face {
    font-family: "Silkscreen"; font-style: normal; font-weight: 700; font-display: block;
    src: url("${SILKSCREEN_BOLD}") format("woff2");
  }
  :root {
    --paper: #fff; --ink: #000;
    --rule: 2px;
    --display: "Silkscreen", Geneva, Verdana, sans-serif;
    --body: Geneva, Verdana, "DejaVu Sans", system-ui, sans-serif;
    /* Silkscreen is chrome only: the menu bar, the page title, card titles.
       A bitmap face below ~11px is unreadable, and everything small on this
       page is something you actually have to read, so the body face takes it.
       Nothing renders under 11px. */
    --t-display: 1.05rem; --t-title: .8rem; --t-menu: .7rem;
    --t-lg: .9rem; --t-sm: .85rem; --t-xs: .78rem; --t-cap: .72rem;
    /* The mod glyph is a symbol, not text: it has to read on a keycap. */
    --t-mod: 1rem;
  }
  /* Dark is inversion, not a second palette. The machine only ever had one. */
  @media (prefers-color-scheme: dark) { :root { --paper: #000; --ink: #fff; } }
  :root[data-invert="on"] { --paper: #000; --ink: #fff; }
  :root[data-invert="off"] { --paper: #fff; --ink: #000; }

  * { box-sizing: border-box; }
  html { background: var(--paper); }
  body {
    margin: 0; background: var(--paper); color: var(--ink);
    font: 15px/1.55 var(--body);
  }
  ::selection { background: var(--ink); color: var(--paper); }

  .skip {
    position: absolute; left: -9999px; top: 0; z-index: 10;
    background: var(--ink); color: var(--paper); padding: .5rem .8rem;
    font-family: var(--display); font-size: var(--t-menu);
  }
  .skip:focus { left: 0; }

  .menubar {
    position: sticky; top: 0; z-index: 5; display: flex; align-items: stretch;
    background: var(--paper); border-bottom: var(--rule) solid var(--ink);
    font-family: var(--display); font-size: var(--t-menu); letter-spacing: .02em;
  }
  .menubar-mark { display: flex; align-items: center; gap: .5rem; padding: .65rem .9rem; font-weight: 700; }
  .stackmark {
    width: 12px; height: 10px; border: 2px solid var(--ink); margin-top: 5px;
    box-shadow: 3px -3px 0 0 var(--paper), 3px -3px 0 2px var(--ink);
  }
  .menu { display: flex; margin-left: .5rem; }
  .menu a { color: inherit; text-decoration: none; padding: .65rem .8rem; display: flex; align-items: center; }
  .menu a:hover, .menu a:focus-visible { background: var(--ink); color: var(--paper); outline: none; }
  .invert {
    margin-left: auto; font: inherit; font-family: var(--display); cursor: pointer;
    background: var(--paper); color: var(--ink); border: 0;
    border-left: var(--rule) solid var(--ink); padding: .55rem .8rem;
  }
  .invert:hover, .invert:focus-visible { background: var(--ink); color: var(--paper); outline: none; }

  /* The board is 760px at its narrowest and the practice panel needs 380px, so
     the page has a floor and scrolls sideways under it rather than reflowing.
     There is no phone case: these gestures need a hardware keyboard. */
  main { display: block; padding: 1.75rem 1.5rem 6rem; min-width: 1200px; max-width: 1400px; margin: 0 auto; }
  .workbench { display: flex; align-items: flex-start; gap: 1.5rem; }
  .bench-board { flex: 1 1 auto; min-width: 0; }
  .bench-panel { flex: 0 0 24rem; }
  .bench-panel .card { margin: 0; }
  main:focus { outline: none; }
  h1 { font-family: var(--display); font-size: var(--t-display); margin: 0 0 1.2rem; }

  /* Layer cards: the index of the stack. */
  .cardrow { display: flex; flex-wrap: wrap; gap: .6rem; margin: 0 0 1.6rem; }
  .lcard {
    font: inherit; text-align: left; cursor: pointer; background: var(--paper); color: var(--ink);
    border: var(--rule) solid var(--ink); box-shadow: 3px 3px 0 var(--ink);
    padding: .55rem .65rem .6rem; display: flex; flex-direction: column; gap: .2rem;
    flex: 1 1 0; min-width: 8.5rem;
  }
  /* Layer names come out of config.ts, so they are set in the body face:
     Silkscreen labels the interface's own words, not the config's. */
  .lcard-name { font-weight: 700; font-size: var(--t-lg); line-height: 1.3; }
  .lcard-chord { font-size: var(--t-sm); }
  .lcard:hover { transform: translate(1px, 1px); box-shadow: 2px 2px 0 var(--ink); }
  .lcard:focus-visible { outline: var(--rule) dashed var(--ink); outline-offset: 3px; }
  .lcard[aria-selected="true"] {
    background: var(--ink); color: var(--paper); box-shadow: none; transform: translate(3px, 3px);
  }
  .lcard[aria-selected="true"] .badge { border-color: var(--paper); }

  /* The word carries the kind. No fill chip: the board legend already spends
     empty/dither/solid on free/mapped/trigger, and one page cannot teach two
     meanings for the same three fills. */
  .badge {
    align-self: flex-start; margin-top: .22rem; font-size: var(--t-cap);
    letter-spacing: .02em; border: 1px solid var(--ink); padding: .1rem .32rem; line-height: 1.4;
    display: inline-block;
  }
  .lcard[aria-selected="true"] .badge { border-color: var(--paper); }

  /* State strip: what the layer is doing right now. Absent unless one is live. */
  .strip {
    display: none; align-items: center; gap: .6rem; flex-wrap: wrap;
    border: var(--rule) solid var(--ink); border-bottom: 0; padding: .4rem .6rem;
    font-size: var(--t-xs);
  }
  .strip.on { display: flex; }
  .st-state { background: var(--ink); color: var(--paper); padding: .12rem .35rem; }
  .st-keys { display: flex; gap: .25rem; }
  .kcap { border: 1px solid var(--ink); padding: .06rem .3rem; }
  .kcap.up { border-style: dashed; }
  .st-exit { margin-left: auto; font-family: var(--body); font-size: var(--t-sm); letter-spacing: 0; }

  /* The deck edge: the page's subject is a stack of layers, so the board and
     its probe are drawn as the front card of one. */
  .stage {
    background: var(--paper); border: var(--rule) solid var(--ink);
    box-shadow: 5px 5px 0 var(--paper), 5px 5px 0 2px var(--ink),
                11px 11px 0 var(--paper), 11px 11px 0 2px var(--ink);
  }
  .boardwrap { overflow-x: auto; padding: .75rem; }
  .board { display: flex; flex-direction: column; gap: .34rem; min-width: 760px; }
  .krow { display: flex; gap: .34rem; }
  /* Fixed height, not aspect-ratio: wide caps like the 6.25u spacebar would
     otherwise stretch their whole row. */
  .key {
    flex: 1; position: relative; height: 54px; border: var(--rule) solid var(--ink);
    background: var(--paper); display: flex; align-items: center; justify-content: center;
    min-width: 0; overflow: hidden;
  }
  .key .legend { position: absolute; top: 3px; left: 4px; font-size: var(--t-cap); }
  .key .mod { position: absolute; top: 1px; right: 4px; font-size: var(--t-mod); font-weight: 700; line-height: 1.2; }
  .key .out { font-size: var(--t-display); font-weight: 700; text-align: center; padding: .6rem .15rem 0; line-height: 1.1; max-width: 100%; }
  .key .out[data-len="medium"] { font-size: var(--t-sm); }
  .key .out[data-len="long"] { font-size: var(--t-cap); padding-top: .55rem; }
  /* On the base layer the printed letter is the content, so it leaves the
     corner for the middle of the cap. */
  .board.base .key .legend { position: static; font-size: var(--t-sm); }
  .key.mapped, .board.base .key.claimed {
    background-image: radial-gradient(var(--ink) .6px, transparent .7px); background-size: 5px 5px;
  }
  /* Unmapped keys stay fully legible: an unclaimed key is what you are
     hunting for when you add a mapping. The empty cap already says "free". */
  .key.trigger { background: var(--ink); color: var(--paper); }
  .key.exit { background-image: repeating-linear-gradient(45deg, transparent 0 3px, var(--ink) 3px 4px); }
  .key.down { box-shadow: inset 0 0 0 3px var(--ink); }
  .key.trigger.down { box-shadow: inset 0 0 0 3px var(--paper); }
  .key.probed { outline: var(--rule) dashed var(--ink); outline-offset: -6px; }

  /* The probe: one key, interrogated across every layer at once. */
  .probe {
    border-top: var(--rule) solid var(--ink); padding: .8rem .85rem; min-height: 3.2rem;
    display: flex; align-items: baseline; gap: .9rem; flex-wrap: wrap; font-size: var(--t-sm);
  }
  .probe-key { font-weight: 700; font-size: var(--t-sm); }
  .probe-list { display: flex; flex-wrap: wrap; gap: .15rem 0; margin: 0; padding: 0; list-style: none; }
  .probe-list li { display: flex; gap: .4rem; padding: 0 .75rem; border-left: 1px solid var(--ink); }
  .probe-list li:first-child { border-left: 0; padding-left: 0; }
  /* One-bit has no grey: secondary rank is carried by size and case, never
     by a faded ink. */
  .probe-list .pl { font-size: var(--t-xs); }
  .probe-free { font-size: var(--t-cap); border: 1px solid var(--ink); padding: .1rem .35rem; }
  .probe-hint { font-size: var(--t-sm); }

  .legend-row { display: flex; flex-wrap: wrap; gap: .55rem 1.6rem; margin: 1.15rem 0 0; font-size: var(--t-sm); }
  .legend-row span { display: flex; align-items: center; gap: .4rem; }
  .swatch { width: 20px; height: 14px; border: var(--rule) solid var(--ink); }
  .swatch.mapped { background-image: radial-gradient(var(--ink) .6px, transparent .7px); background-size: 5px 5px; }
  .swatch.trig { background: var(--ink); }
  .swatch.held { box-shadow: inset 0 0 0 3px var(--ink); }
  .swatch.exit { background-image: repeating-linear-gradient(45deg, transparent 0 3px, var(--ink) 3px 4px); }

  .card {
    border: var(--rule) solid var(--ink); box-shadow: 5px 5px 0 var(--ink);
    padding: 1.2rem 1.3rem 1.4rem; margin: 3rem 0 0; background: var(--paper);
  }
  .card-title { font-family: var(--display); font-size: var(--t-title); margin: 0 0 .7rem; }
  .card-body { margin: 0 0 1.2rem; font-size: var(--t-sm); max-width: 68ch; }

  .conflicts { margin: 0; padding: 0; list-style: none; }
  .conflicts li {
    border-top: 1px solid var(--ink); padding: .7rem 0 .75rem;
    display: flex; flex-wrap: wrap; gap: .3rem .7rem; align-items: baseline;
  }
  .conflicts li b { font-size: var(--t-lg); }
  .conflict-msg { font-size: var(--t-sm); max-width: 76ch; }
  .tag { font-size: var(--t-cap); border: 1px solid var(--ink); padding: .1rem .3rem; justify-self: start; }
  .tag-error { background: var(--ink); color: var(--paper); }

  /* Practice follows the layer cards: one drill on screen, never four. */
  .rep { display: none; padding: .2rem 0 .2rem; }
  .rep.on { display: block; }
  .practice-none { display: none; margin: 0; font-size: var(--t-sm); }
  .practice-none.on { display: block; }
  .rep-head { display: flex; align-items: center; gap: .6rem; flex-wrap: wrap; margin-bottom: .7rem; }
  .rep-name { font-size: var(--t-lg); }
  .rep-head .badge { margin-top: 0; align-self: center; }
  .rep-target { font-size: var(--t-sm); }
  .cue { margin: 0 0 .8rem; font-size: var(--t-sm); }
  .cue-text { font-weight: 700; font-size: var(--t-sm); border-bottom: var(--rule) solid var(--ink); padding-bottom: 2px; }
  .scale { margin: 0 0 .6rem; max-width: 34rem; }
  .scale-track { position: relative; height: 48px; border: 1px solid var(--ink); border-bottom: 0; }
  .scale-line { position: absolute; top: 0; bottom: 0; border-left: var(--rule) dashed var(--ink); }
  .scale-line::after {
    content: attr(data-label); position: absolute; top: 2px; left: 4px;
    white-space: nowrap; font-size: var(--t-cap);
  }
  .marks { position: absolute; inset: 0; }
  .mark { position: absolute; bottom: 0; width: 6px; margin-left: -3px; border: 1px solid var(--ink); }
  .mark.age0 { background: var(--ink); height: 100%; }
  .mark.age1 { background-color: var(--ink); background-image: radial-gradient(var(--paper) .55px, transparent .65px); background-size: 3px 3px; height: 72%; }
  .mark.age2 { background-image: radial-gradient(var(--ink) .5px, transparent .6px); background-size: 3px 3px; height: 50%; }
  .mark.age3 { background: var(--paper); height: 32%; }
  .scale-ticks { position: relative; height: 16px; border-top: 1px solid var(--ink); }
  .scale-ticks i { position: absolute; top: 0; width: 1px; height: 4px; background: var(--ink); font-style: normal; }
  .scale-ticks i::after {
    content: attr(data-ms); position: absolute; top: 5px; left: 0; transform: translateX(-50%);
    font-size: var(--t-cap); white-space: nowrap;
  }
  .verdict { margin: .55rem 0 1.1rem; font-size: var(--t-sm); min-height: 1.3em; max-width: 74ch; }
  .verdict b { font-size: var(--t-sm); }
  .drill { border-top: 1px dashed var(--ink); padding-top: .9rem; }
  .practice-words { display: flex; flex-wrap: wrap; gap: .8rem 1.6rem; }
  .test-row { display: inline-flex; align-items: center; gap: .4rem; }
  .test-word { font-size: var(--t-cap); }
  .test-input {
    font: inherit; font-size: var(--t-sm); border: var(--rule) solid var(--ink); border-radius: 0;
    padding: .15rem .35rem; width: 6.5rem; background: var(--paper); color: var(--ink);
  }
  .test-input:focus-visible { outline: none; border-style: dashed; }
  .test-status { font-size: var(--t-xs); min-height: 1.2em; }

  .howto { margin: 0 0 1.6rem; padding-left: 1.4rem; max-width: 74ch; }
  .howto li { margin-bottom: .75rem; font-size: var(--t-sm); }
  .howto b { font-size: var(--t-sm); }
  details.card > summary {
    font-family: var(--display); font-size: var(--t-title); cursor: pointer;
    margin: -1.2rem -1.3rem .9rem; padding: 1.2rem 1.3rem; list-style: none;
  }
  details.card > summary::-webkit-details-marker { display: none; }
  details.card > summary::before { content: "▶ "; }
  details.card[open] > summary::before { content: "▼ "; }
  details.card > summary:focus-visible { background: var(--ink); color: var(--paper); outline: none; }

  .maptable { width: 100%; border-collapse: collapse; font-size: var(--t-sm); }
  .maptable caption { text-align: left; font-weight: 700; font-size: var(--t-cap); padding: .4rem 0 .35rem; }
  .maptable th, .maptable td { border-bottom: 1px solid var(--ink); padding: .4rem .8rem .4rem 0; text-align: left; }
  .maptable th { font-size: var(--t-cap); font-weight: 400; }

  .colophon { margin: 3rem 0 0; font-size: var(--t-xs); max-width: 70ch; }
</style>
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
const DATA = ${JSON.stringify(data)};
const root = document.documentElement;
const board = document.getElementById("board");
const cards = [...document.querySelectorAll(".lcard")];
const cells = new Map([...board.querySelectorAll(".key")].map((el) => [el.dataset.code, el]));
const byId = new Map(DATA.layers.map((l) => [l.id, l]));
const strip = document.getElementById("strip");
const probe = document.getElementById("probe");
const mapBody = document.querySelector("#maptable tbody");
const repEls = [...document.querySelectorAll(".rep")];
const practiceNone = document.querySelector(".practice-none");
const MOD_GLYPH = {
  left_command: "⌘", right_command: "⌘", left_control: "⌃", right_control: "⌃",
  left_option: "⌥", right_option: "⌥", left_shift: "⇧", right_shift: "⇧",
};
const CLAIMED = new Set(DATA.layers.flatMap((l) => [...l.triggerKeys, ...l.mappings.map((m) => m.from)]));
const PROBE_HINT = '<span class="probe-hint">Point at a key to see what every layer does with it.</span>';
let pinned = "base";
let preview = null;
// A sticky chord (leaderMode) stays active after both keys release in real
// use, so the preview shouldn't auto-clear on keyup like a plain hold does -
// only Escape/Caps Lock (or picking a card) should close it.
let stickyLatched = null;
let probedCode = null;

// Same names the Help card uses, so the strip and the instructions never
// disagree about what closes a layer.
const KEY_NAMES = { spacebar: "Space", quote: "'", escape: "Escape", caps_lock: "\u21ea" };
function glyphFor(code) {
  return KEY_NAMES[code] ?? (code.length === 1 ? code.toUpperCase() : code.replace(/_/g, " "));
}

function sends(layer, code) {
  const hit = layer.mappings.find((m) => m.from === code);
  return hit ? hit.to : null;
}

function paint(layerId, live) {
  const layer = byId.get(layerId);
  const outputs = new Map((layer?.mappings ?? []).map((m) => [m.from, m.to]));
  const triggers = new Set(layer?.triggerKeys ?? []);
  const exits = new Set(layer?.exitKeys ?? []);
  for (const [code, el] of cells) {
    const out = outputs.get(code) ?? "";
    const slot = el.querySelector(".out");
    slot.textContent = out;
    slot.dataset.len = out.length <= 2 ? "short" : out.length <= 5 ? "medium" : "long";
    const mod = DATA.homeRowMods[code];
    el.querySelector(".mod").textContent = mod ? MOD_GLYPH[mod] : "";
    const isTrigger = triggers.has(code);
    const isExit = exits.has(code);
    el.classList.toggle("trigger", isTrigger);
    el.classList.toggle("exit", isExit);
    el.classList.toggle("mapped", Boolean(out));
    el.classList.toggle("unmapped", Boolean(layer) && !out && !isTrigger && !isExit);
    // On base, shade what any layer claims so the blank caps read as the keys
    // still going spare.
    el.classList.toggle("claimed", !layer && CLAIMED.has(code));
    const parts = [glyphFor(code)];
    if (isTrigger) parts.push("opens " + layer.description);
    else if (isExit) parts.push("closes this layer");
    else if (out) parts.push("sends " + out);
    else if (layer) parts.push("unmapped here");
    else if (!CLAIMED.has(code)) parts.push("claimed by no layer");
    if (mod) parts.push("held, it is " + MOD_GLYPH[mod]);
    el.setAttribute("aria-label", parts.join(", "));
  }
  board.classList.toggle("base", !layer);
  for (const card of cards) {
    const on = card.dataset.layer === layerId;
    card.setAttribute("aria-selected", on ? "true" : "false");
    card.tabIndex = on ? 0 : -1;
  }
  for (const el of repEls) el.classList.toggle("on", el.dataset.layer === layerId);
  practiceNone.classList.toggle("on", !layer);
  paintStrip(layer, live);
  paintTable(layer);
  if (probedCode) paintProbe(probedCode);
}

function paintStrip(layer, live) {
  if (!layer || !live) {
    strip.classList.remove("on");
    strip.setAttribute("aria-hidden", "true");
    return;
  }
  const latched = live === "latched";
  strip.classList.add("on");
  strip.setAttribute("aria-hidden", "false");
  strip.querySelector(".st-name").textContent = layer.description;
  strip.querySelector(".st-state").textContent = latched ? "latched" : "holding";
  strip.querySelector(".st-keys").innerHTML = layer.triggerKeys
    .map((k) => '<span class="kcap' + (latched ? " up" : "") + '">' + glyphFor(k) + "</span>")
    .join("");
  strip.querySelector(".st-exit").textContent = latched
    ? "released, still on. " + layer.exitKeys.map(glyphFor).join(" or ") + " closes it"
    : "keep both down. Release either to close";
}

function paintTable(layer) {
  if (!layer) {
    mapBody.innerHTML = '<tr><td colspan="2">Base — every key sends its printed legend.</td></tr>';
    return;
  }
  mapBody.innerHTML = layer.mappings
    .map((m) => "<tr><td>" + glyphFor(m.from) + "</td><td>" + m.to + "</td></tr>")
    .join("");
}

function paintProbe(code) {
  probedCode = code;
  for (const [c, el] of cells) el.classList.toggle("probed", c === code);
  const claims = [];
  let free = 0;
  for (const l of DATA.layers) {
    if (l.triggerKeys.includes(code)) claims.push({ name: l.description, out: "opens it" });
    else {
      const to = sends(l, code);
      if (to) claims.push({ name: l.description, out: to });
      else free += 1;
    }
  }
  const mod = DATA.homeRowMods[code];
  const parts = ['<span class="probe-key">' + glyphFor(code) + "</span>"];
  if (mod) parts.push("<span>held: " + MOD_GLYPH[mod] + "</span>");
  parts.push(
    '<ul class="probe-list">' +
      (claims.length
        ? claims.map((c) => '<li><span class="pl">' + c.name + "</span><b>" + c.out + "</b></li>").join("")
        : "<li>No layer claims this key.</li>") +
      "</ul>",
  );
  if (free) parts.push('<span class="probe-free">free on ' + free + " layer" + (free === 1 ? "" : "s") + "</span>");
  probe.innerHTML = parts.join("");
}

for (const card of cards) {
  card.addEventListener("mousedown", (event) => event.preventDefault());
  card.addEventListener("click", () => {
    pinned = card.dataset.layer;
    preview = null;
    stickyLatched = null;
    paint(pinned, null);
  });
}
// Arrow keys move between layer cards, the way a tablist should.
document.getElementById("cards").addEventListener("keydown", (event) => {
  const i = cards.indexOf(document.activeElement);
  if (i === -1) return;
  const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  const next = cards[(i + step + cards.length) % cards.length];
  next.focus();
  next.click();
});

for (const [code, el] of cells) {
  el.addEventListener("mouseenter", () => paintProbe(code));
}
board.addEventListener("mouseleave", () => {
  probedCode = null;
  for (const el of cells.values()) el.classList.remove("probed");
  probe.innerHTML = PROBE_HINT;
});

const invertBtn = document.getElementById("invert");
invertBtn.addEventListener("click", () => {
  const dark = getComputedStyle(root).getPropertyValue("--paper").trim() === "#000";
  root.dataset.invert = dark ? "off" : "on";
  invertBtn.setAttribute("aria-pressed", String(!dark));
});

const held = new Set();
// Raw physical keydown timestamps, so practice can report real durations
// instead of only whether a layer matched.
const downAt = new Map();

function keyOf(event) {
  return DATA.browserCodes[event.code]
    ?? (event.code.startsWith("Key") ? event.code.slice(3).toLowerCase() : null)
    ?? (event.code.startsWith("Digit") ? event.code.slice(5) : null);
}

// Spacebar must go down before the trigger key, mirroring key_down_order
// "strict". A Set keeps insertion order, and keyup deletes, so a re-pressed key
// lands at the end where it belongs.
function chordLayer() {
  const order = [...held];
  const spaceAt = order.indexOf("spacebar");
  for (const layer of DATA.layers) {
    if (layer.kind === "modTap") {
      if (held.has(layer.triggerKeys[0])) return layer.id;
      continue;
    }
    if (spaceAt === -1) continue;
    const [first, ...rest] = layer.triggerKeys;
    if (first !== "spacebar") continue;
    const positions = rest.map((k) => order.indexOf(k));
    if (positions.every((i) => i > spaceAt)) return layer.id;
  }
  return null;
}

// Typing into the drills must never be read as a gesture; that double reading
// is what made the old trainer contradict itself. Only text entry counts:
// buttons and links keep the board listening, or selecting a layer would
// silence the whole page until you clicked somewhere else.
function inField(event) {
  const el = event.target;
  return el instanceof HTMLElement && Boolean(el.closest("input, textarea, [contenteditable]"));
}

/* ---- Practice: a rep is the whole gesture ---- */

const MAX_MARKS = 4;
const reps = new Map();

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function cue(rep) {
  const target = rep.layer.mappings[rep.cueIndex % rep.layer.mappings.length];
  rep.cueTarget = target;
  const entry = rep.layer.kind === "chord"
    ? rep.layer.triggerKeys.map(glyphFor).join(" then ")
    : "hold " + glyphFor(rep.layer.triggerKeys[0]);
  rep.cueText.textContent = target
    ? entry + " → " + glyphFor(target.from) + " for " + target.to
    : entry;
}

function record(rep, entry) {
  rep.history.unshift(entry);
  rep.cueIndex += 1;
  cue(rep);
  rep.marks.innerHTML = rep.history
    .slice(0, MAX_MARKS)
    .map((h, i) => {
      // Clamped off the ends so a mark at 0ms or beyond the scale still
      // renders as a whole bar instead of half a bar hanging off the edge.
      const pct = Math.max(1, Math.min(99, (h.value / rep.span) * 100));
      return '<span class="mark age' + i + '" style="left:' + pct + '%"></span>';
    })
    .join("");
  const values = rep.history.map((h) => h.value);
  const hits = rep.history.filter((h) => h.ok).length;
  const med = median(values);
  const off = med - rep.threshold;
  const side = rep.layer.kind === "chord"
    ? (off <= 0 ? Math.abs(off) + "ms of room" : off + "ms too slow")
    : (off >= 0 ? off + "ms over" : Math.abs(off) + "ms under");
  rep.verdict.innerHTML =
    "<b>" + hits + "/" + rep.history.length + " worked</b> · median " + med + "ms · " + side +
    "." + (rep.history[0].note ? " " + rep.history[0].note : "");
}

for (const el of document.querySelectorAll(".rep")) {
  const layer = byId.get(el.dataset.layer);
  if (!layer) continue;
  const threshold = Number(el.dataset.threshold);
  // Chord entry races a tight window; a hold is judged against a much longer
  // one. Same instrument, two ranges.
  const span = layer.kind === "chord" ? Math.max(threshold * 3, 120) : threshold * 2;
  const rep = {
    layer, threshold, span,
    history: [],
    cueIndex: 0,
    open: null,
    marks: el.querySelector(".marks"),
    verdict: el.querySelector(".verdict"),
    cueText: el.querySelector(".cue-text"),
  };
  reps.set(layer.id, rep);
  const line = el.querySelector(".scale-line");
  line.style.left = ((threshold / span) * 100) + "%";
  line.dataset.label = threshold + "ms";
  const steps = 4;
  el.querySelector(".scale-ticks").innerHTML = Array.from({ length: steps + 1 }, (_, i) =>
    '<i style="left:' + ((i / steps) * 100) + '%" data-ms="' + Math.round((span / steps) * i) + '"></i>',
  ).join("");
  cue(rep);
}

/* ---- Key handling ---- */

addEventListener("keydown", (event) => {
  const key = keyOf(event);
  if (!key || inField(event)) return;
  // Space is only swallowed while a chord is genuinely forming, so the page
  // keeps scrolling like a page the rest of the time.
  if (key === "spacebar" && !event.repeat) event.preventDefault();
  const alreadyHeld = held.has(key);
  held.add(key);
  if (!downAt.has(key)) downAt.set(key, event.timeStamp);
  cells.get(key)?.classList.add("down");

  if (stickyLatched && byId.get(stickyLatched)?.exitKeys.includes(key)) {
    stickyLatched = null;
    preview = null;
    paint(pinned, null);
    return;
  }

  const next = chordLayer();
  if (next && next !== preview) {
    preview = next;
    const layer = byId.get(next);
    if (layer?.sticky) stickyLatched = next;
    paint(preview, "holding");
  }

  for (const rep of reps.values()) {
    const [first, second] = rep.layer.triggerKeys;
    const isCued = rep.cueTarget?.from === key;
    if (rep.layer.kind === "chord") {
      if (key === second) {
        const t0 = downAt.get(first);
        const t1 = downAt.get(second);
        if (t0 === undefined || t1 === undefined || t1 < t0) continue;
        // The chord only opens the layer. The rep stays open until the cued
        // key lands, because the gesture is entry plus action.
        rep.open = { gap: Math.round(t1 - t0) };
      } else if (rep.open && isCued) {
        const gap = rep.open.gap;
        const ok = gap <= rep.threshold;
        record(rep, {
          value: gap,
          ok,
          note: ok ? "" : "Too slow. The chord never opened, so those keys would have typed themselves.",
        });
        rep.open = null;
      }
    } else if (key === first && !alreadyHeld) {
      rep.open = { start: event.timeStamp, rollIn: null };
    } else if (rep.open && held.has(first) && rep.open.rollIn === null && isCued) {
      rep.open.rollIn = Math.round(event.timeStamp - rep.open.start);
    }
  }
});

addEventListener("keyup", (event) => {
  const key = keyOf(event);
  if (!key || inField(event)) return;

  for (const rep of reps.values()) {
    if (rep.layer.kind !== "modTap" || rep.layer.triggerKeys[0] !== key || !rep.open) continue;
    const heldMs = Math.round(event.timeStamp - rep.open.start);
    const opened = heldMs >= rep.threshold;
    const rolled = rep.open.rollIn;
    let note = "";
    if (rolled !== null && rolled < rep.threshold) {
      note = "You hit the action key at " + rolled + "ms, before the layer opened. That types the raw characters.";
    } else if (!opened) {
      note = "Released before the layer opened, so this was a tap and types the character.";
    }
    record(rep, { value: heldMs, ok: opened && (rolled === null || rolled >= rep.threshold), note });
    rep.open = null;
  }

  for (const rep of reps.values()) {
    if (rep.layer.kind === "chord" && rep.open && rep.layer.triggerKeys.includes(key)) {
      rep.open = null;
    }
  }

  held.delete(key);
  downAt.delete(key);
  cells.get(key)?.classList.remove("down");
  if (preview && !chordLayer()) {
    if (stickyLatched) {
      preview = stickyLatched;
      paint(stickyLatched, "latched");
    } else {
      preview = null;
      paint(pinned, null);
    }
  }
});

addEventListener("blur", () => {
  held.clear();
  downAt.clear();
  for (const el of cells.values()) el.classList.remove("down");
  for (const rep of reps.values()) rep.open = null;
  preview = null;
  stickyLatched = null;
  paint(pinned, null);
});

/* ---- Word drills ---- */

// Every chord gap ever computed, with a timestamp, so a drill can tell "space
// was pressed right before this word" from "space was pressed a while ago."
const chordGapCache = new Map();
const CHORD_GAP_MAX_AGE_MS = 1500;
let lastSpaceAt;

addEventListener("keydown", (event) => {
  const key = keyOf(event);
  if (!key) return;
  if (key === "spacebar") lastSpaceAt = event.timeStamp;
  for (const layer of DATA.layers) {
    if (layer.kind !== "chord") continue;
    const [first, second] = layer.triggerKeys;
    if (key !== second) continue;
    const t0 = downAt.get(first) ?? lastSpaceAt;
    if (t0 === undefined || event.timeStamp < t0) continue;
    chordGapCache.set(layer.id, { gap: Math.round(event.timeStamp - t0), at: event.timeStamp });
  }
}, true);

for (const input of document.querySelectorAll(".test-input")) {
  const word = input.dataset.word;
  const kind = input.dataset.kind;
  const threshold = Number(input.dataset.threshold);
  const layerId = input.dataset.layer;
  const status = input.parentElement.querySelector(".test-status");
  let timer = null;
  let capturedGap = null;

  const finalize = () => {
    const typed = input.value.toLowerCase();
    if (typed.length === 0) {
      status.textContent = "";
      return;
    }
    if (typed !== word) {
      status.textContent = 'the layer fired. Got "' + input.value + '", wanted "' + word + '"';
      return;
    }
    if (kind !== "chord") {
      status.textContent = "clean, no misfire";
      return;
    }
    if (capturedGap === null) status.textContent = "press ␣ right before " + word;
    else if (capturedGap > threshold) status.textContent = "clean, but the chord missed by " + (capturedGap - threshold) + "ms";
    else status.textContent = "clean, chord at " + capturedGap + "ms";
  };

  input.addEventListener("focus", () => {
    input.value = "";
    capturedGap = null;
    status.textContent = "";
  });
  input.addEventListener("input", () => {
    if (kind === "chord" && input.value.length === 1) {
      const cached = chordGapCache.get(layerId);
      capturedGap = cached && performance.now() - cached.at < CHORD_GAP_MAX_AGE_MS ? cached.gap : null;
    }
    clearTimeout(timer);
    if (input.value.length >= word.length) finalize();
    else timer = setTimeout(finalize, 900);
  });
  input.addEventListener("blur", finalize);
}

// Shipped open so a closed details never hides its body behind
// content-visibility on ::details-content, then closed here.
document.getElementById("help").open = false;
paint(pinned, null);
</script>
`;
}

const html = buildPage();
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, html);
console.log(`Wrote ${OUT}`);
