import type { Layer, LayerMapping } from "../layers.ts"
import type { PageData } from "./data.ts"

type Attempt = { value: number; ok: boolean; note: string }
type OpenRep = { gap: number; start: number; rollIn: number | null }
type Rep = {
  layer: Layer
  threshold: number
  span: number
  history: Attempt[]
  cueIndex: number
  cueTarget?: LayerMapping | undefined
  open: OpenRep | null
  marks: HTMLElement
  verdict: HTMLElement
  cueText: HTMLElement
}

declare const DATA: PageData

const root = document.documentElement
const board = document.getElementById("board") as HTMLElement
const cards = [...document.querySelectorAll<HTMLElement>(".lcard")]
const cells = new Map(
  [...board.querySelectorAll<HTMLElement>(".key")].map((el) => [el.dataset.code as string, el] as const),
)
const byId = new Map(DATA.layers.map((l) => [l.id, l]))
const strip = document.getElementById("strip") as HTMLElement
const probe = document.getElementById("probe") as HTMLElement
const mapBody = document.querySelector("#maptable tbody") as HTMLElement
const repEls = [...document.querySelectorAll<HTMLElement>(".rep")]
const practiceNone = document.querySelector(".practice-none") as HTMLElement
const MOD_GLYPH: Record<string, string> = {
  left_command: "⌘",
  right_command: "⌘",
  left_control: "⌃",
  right_control: "⌃",
  left_option: "⌥",
  right_option: "⌥",
  left_shift: "⇧",
  right_shift: "⇧",
}
const CLAIMED = new Set(DATA.layers.flatMap((l) => [...l.triggerKeys, ...l.mappings.map((m) => m.from)]))
const PROBE_HINT = '<span class="probe-hint">Point at a key to see what every layer does with it.</span>'
let pinned = "base"
let preview: string | null = null
// A sticky chord (leaderMode) stays active after both keys release in real
// use, so the preview shouldn't auto-clear on keyup like a plain hold does -
// only Escape/Caps Lock (or picking a card) should close it.
let stickyLatched: string | null = null
let probedCode: string | null = null

// Same names the Help card uses, so the strip and the instructions never
// disagree about what closes a layer.
const KEY_NAMES: Record<string, string> = { spacebar: "Space", quote: "'", escape: "Escape", caps_lock: "⇪" }
function glyphFor(code: string) {
  return KEY_NAMES[code] ?? (code.length === 1 ? code.toUpperCase() : code.replace(/_/g, " "))
}

function sends(layer: Layer, code: string) {
  const hit = layer.mappings.find((m) => m.from === code)
  return hit ? hit.to : null
}

function paint(layerId: string, live: "holding" | "latched" | null) {
  const layer = byId.get(layerId)
  const outputs = new Map((layer?.mappings ?? []).map((m) => [m.from, m.to]))
  const triggers = new Set(layer?.triggerKeys ?? [])
  const exits = new Set(layer?.exitKeys ?? [])
  for (const [code, el] of cells) {
    const out = outputs.get(code) ?? ""
    const slot = el.querySelector(".out") as HTMLElement
    slot.textContent = out
    slot.dataset.len = out.length <= 2 ? "short" : out.length <= 5 ? "medium" : "long"
    const mod = DATA.homeRowMods[code]
    ;(el.querySelector(".mod") as HTMLElement).textContent = mod ? MOD_GLYPH[mod] as string : ""
    const isTrigger = triggers.has(code)
    const isExit = exits.has(code)
    el.classList.toggle("trigger", isTrigger)
    el.classList.toggle("exit", isExit)
    el.classList.toggle("mapped", Boolean(out))
    el.classList.toggle("unmapped", Boolean(layer) && !out && !isTrigger && !isExit)
    // On base, shade what any layer claims so the blank caps read as the keys
    // still going spare.
    el.classList.toggle("claimed", !layer && CLAIMED.has(code))
    const parts = [glyphFor(code)]
    if (isTrigger) parts.push("opens " + (layer as Layer).description)
    else if (isExit) parts.push("closes this layer")
    else if (out) parts.push("sends " + out)
    else if (layer) parts.push("unmapped here")
    else if (!CLAIMED.has(code)) parts.push("claimed by no layer")
    if (mod) parts.push("held, it is " + MOD_GLYPH[mod])
    el.setAttribute("aria-label", parts.join(", "))
  }
  board.classList.toggle("base", !layer)
  for (const card of cards) {
    const on = card.dataset.layer === layerId
    card.setAttribute("aria-selected", on ? "true" : "false")
    card.tabIndex = on ? 0 : -1
  }
  for (const el of repEls) el.classList.toggle("on", el.dataset.layer === layerId)
  practiceNone.classList.toggle("on", !layer)
  paintStrip(layer, live)
  paintTable(layer)
  if (probedCode) paintProbe(probedCode)
}

function paintStrip(layer: Layer | undefined, live: "holding" | "latched" | null) {
  if (!layer || !live) {
    strip.classList.remove("on")
    strip.setAttribute("aria-hidden", "true")
    return
  }
  const latched = live === "latched"
  strip.classList.add("on")
  strip.setAttribute("aria-hidden", "false")
  ;(strip.querySelector(".st-name") as HTMLElement).textContent = layer.description
  ;(strip.querySelector(".st-state") as HTMLElement).textContent = latched ? "latched" : "holding"
  ;(strip.querySelector(".st-keys") as HTMLElement).innerHTML = layer.triggerKeys
    .map((k) => '<span class="kcap' + (latched ? " up" : "") + '">' + glyphFor(k) + "</span>")
    .join("")
  ;(strip.querySelector(".st-exit") as HTMLElement).textContent = latched
    ? "released, still on. " + layer.exitKeys.map(glyphFor).join(" or ") + " closes it"
    : "keep both down. Release either to close"
}

function paintTable(layer: Layer | undefined) {
  if (!layer) {
    mapBody.innerHTML = '<tr><td colspan="2">Base — every key sends its printed legend.</td></tr>'
    return
  }
  mapBody.innerHTML = layer.mappings
    .map((m) => "<tr><td>" + glyphFor(m.from) + "</td><td>" + m.to + "</td></tr>")
    .join("")
}

function paintProbe(code: string) {
  probedCode = code
  for (const [c, el] of cells) el.classList.toggle("probed", c === code)
  const claims: { name: string; out: string }[] = []
  let free = 0
  for (const l of DATA.layers) {
    if (l.triggerKeys.includes(code)) claims.push({ name: l.description, out: "opens it" })
    else {
      const to = sends(l, code)
      if (to) claims.push({ name: l.description, out: to })
      else free += 1
    }
  }
  const mod = DATA.homeRowMods[code]
  const parts = ['<span class="probe-key">' + glyphFor(code) + "</span>"]
  if (mod) parts.push("<span>held: " + MOD_GLYPH[mod] + "</span>")
  parts.push(
    '<ul class="probe-list">'
      + (claims.length
        ? claims.map((c) => '<li><span class="pl">' + c.name + "</span><b>" + c.out + "</b></li>").join("")
        : "<li>No layer claims this key.</li>")
      + "</ul>",
  )
  if (free) parts.push('<span class="probe-free">free on ' + free + " layer" + (free === 1 ? "" : "s") + "</span>")
  probe.innerHTML = parts.join("")
}

for (const card of cards) {
  card.addEventListener("mousedown", (event) => event.preventDefault())
  card.addEventListener("click", () => {
    pinned = card.dataset.layer as string
    preview = null
    stickyLatched = null
    paint(pinned, null)
  })
}
// Arrow keys move between layer cards, the way a tablist should.
;(document.getElementById("cards") as HTMLElement).addEventListener("keydown", (event) => {
  const i = cards.indexOf(document.activeElement as HTMLElement)
  if (i === -1) return
  const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0
  if (!step) return
  event.preventDefault()
  const next = cards[(i + step + cards.length) % cards.length] as HTMLElement
  next.focus()
  next.click()
})

for (const [code, el] of cells) {
  el.addEventListener("mouseenter", () => paintProbe(code))
}
board.addEventListener("mouseleave", () => {
  probedCode = null
  for (const el of cells.values()) el.classList.remove("probed")
  probe.innerHTML = PROBE_HINT
})

const invertBtn = document.getElementById("invert") as HTMLElement
invertBtn.addEventListener("click", () => {
  const dark = getComputedStyle(root).getPropertyValue("--paper").trim() === "#000"
  root.dataset.invert = dark ? "off" : "on"
  invertBtn.setAttribute("aria-pressed", String(!dark))
})

const held = new Set()
// Raw physical keydown timestamps, so practice can report real durations
// instead of only whether a layer matched.
const downAt = new Map()

function keyOf(event: KeyboardEvent) {
  return DATA.browserCodes[event.code]
    ?? (event.code.startsWith("Key") ? event.code.slice(3).toLowerCase() : null)
    ?? (event.code.startsWith("Digit") ? event.code.slice(5) : null)
}

// Spacebar must go down before the trigger key, mirroring key_down_order
// "strict". A Set keeps insertion order, and keyup deletes, so a re-pressed key
// lands at the end where it belongs.
function chordLayer() {
  const order = [...held]
  const spaceAt = order.indexOf("spacebar")
  for (const layer of DATA.layers) {
    if (layer.kind === "modTap") {
      if (held.has(layer.triggerKeys[0])) return layer.id
      continue
    }
    if (spaceAt === -1) continue
    const [first, ...rest] = layer.triggerKeys
    if (first !== "spacebar") continue
    const positions = rest.map((k) => order.indexOf(k))
    if (positions.every((i) => i > spaceAt)) return layer.id
  }
  return null
}

// Typing into the drills must never be read as a gesture; that double reading
// is what made the old trainer contradict itself. Only text entry counts:
// buttons and links keep the board listening, or selecting a layer would
// silence the whole page until you clicked somewhere else.
function inField(event: Event) {
  const el = event.target
  return el instanceof HTMLElement && Boolean(el.closest("input, textarea, [contenteditable]"))
}

/* ---- Practice: a rep is the whole gesture ---- */

const MAX_MARKS = 4
const reps = new Map<string, Rep>()

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[mid] as number
    : Math.round(((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2)
}

function cue(rep: Rep) {
  const target = rep.layer.mappings[rep.cueIndex % rep.layer.mappings.length]
  rep.cueTarget = target
  const entry = rep.layer.kind === "chord"
    ? rep.layer.triggerKeys.map(glyphFor).join(" then ")
    : "hold " + glyphFor(rep.layer.triggerKeys[0] as string)
  rep.cueText.textContent = target
    ? entry + " → " + glyphFor(target.from) + " for " + target.to
    : entry
}

function record(rep: Rep, entry: Attempt) {
  rep.history.unshift(entry)
  rep.cueIndex += 1
  cue(rep)
  rep.marks.innerHTML = rep.history
    .slice(0, MAX_MARKS)
    .map((h, i) => {
      // Clamped off the ends so a mark at 0ms or beyond the scale still
      // renders as a whole bar instead of half a bar hanging off the edge.
      const pct = Math.max(1, Math.min(99, (h.value / rep.span) * 100))
      return '<span class="mark age' + i + '" style="left:' + pct + '%"></span>'
    })
    .join("")
  const values = rep.history.map((h) => h.value)
  const hits = rep.history.filter((h) => h.ok).length
  const med = median(values)
  const off = med - rep.threshold
  const side = rep.layer.kind === "chord"
    ? (off <= 0 ? Math.abs(off) + "ms of room" : off + "ms too slow")
    : (off >= 0 ? off + "ms over" : Math.abs(off) + "ms under")
  rep.verdict.innerHTML = "<b>" + hits + "/" + rep.history.length + " worked</b> · median " + med + "ms · " + side
    + "." + ((rep.history[0] as Attempt).note ? " " + (rep.history[0] as Attempt).note : "")
}

for (const el of document.querySelectorAll<HTMLElement>(".rep")) {
  const layer = byId.get(el.dataset.layer as string)
  if (!layer) continue
  const threshold = Number(el.dataset.threshold)
  // Chord entry races a tight window; a hold is judged against a much longer
  // one. Same instrument, two ranges.
  const span = layer.kind === "chord" ? Math.max(threshold * 3, 120) : threshold * 2
  const rep: Rep = {
    layer,
    threshold,
    span,
    history: [],
    cueIndex: 0,
    open: null,
    marks: el.querySelector(".marks") as HTMLElement,
    verdict: el.querySelector(".verdict") as HTMLElement,
    cueText: el.querySelector(".cue-text") as HTMLElement,
  }
  reps.set(layer.id, rep)
  const line = el.querySelector(".scale-line") as HTMLElement
  line.style.left = ((threshold / span) * 100) + "%"
  line.dataset.label = threshold + "ms"
  const steps = 4
  ;(el.querySelector(".scale-ticks") as HTMLElement).innerHTML = Array.from(
    { length: steps + 1 },
    (_, i) => '<i style="left:' + ((i / steps) * 100) + '%" data-ms="' + Math.round((span / steps) * i) + '"></i>',
  ).join("")
  cue(rep)
}

/* ---- Key handling ---- */

addEventListener("keydown", (event) => {
  const key = keyOf(event)
  if (!key || inField(event)) return
  // Space is only swallowed while a chord is genuinely forming, so the page
  // keeps scrolling like a page the rest of the time.
  if (key === "spacebar" && !event.repeat) event.preventDefault()
  const alreadyHeld = held.has(key)
  held.add(key)
  if (!downAt.has(key)) downAt.set(key, event.timeStamp)
  cells.get(key)?.classList.add("down")

  if (stickyLatched && byId.get(stickyLatched)?.exitKeys.includes(key)) {
    stickyLatched = null
    preview = null
    paint(pinned, null)
    return
  }

  const next = chordLayer()
  if (next && next !== preview) {
    preview = next
    const layer = byId.get(next)
    if (layer?.sticky) stickyLatched = next
    paint(preview, "holding")
  }

  for (const rep of reps.values()) {
    const [first, second] = rep.layer.triggerKeys
    const isCued = rep.cueTarget?.from === key
    if (rep.layer.kind === "chord") {
      if (key === second) {
        const t0 = downAt.get(first)
        const t1 = downAt.get(second)
        if (t0 === undefined || t1 === undefined || t1 < t0) continue
        // The chord only opens the layer. The rep stays open until the cued
        // key lands, because the gesture is entry plus action.
        rep.open = { gap: Math.round(t1 - t0) } as OpenRep
      } else if (rep.open && isCued) {
        const gap = rep.open.gap
        const ok = gap <= rep.threshold
        record(rep, {
          value: gap,
          ok,
          note: ok ? "" : "Too slow. The chord never opened, so those keys would have typed themselves.",
        })
        rep.open = null
      }
    } else if (key === first && !alreadyHeld) {
      rep.open = { start: event.timeStamp, rollIn: null } as OpenRep
    } else if (rep.open && held.has(first) && rep.open.rollIn === null && isCued) {
      rep.open.rollIn = Math.round(event.timeStamp - rep.open.start)
    }
  }
})

addEventListener("keyup", (event) => {
  const key = keyOf(event)
  if (!key || inField(event)) return

  for (const rep of reps.values()) {
    if (rep.layer.kind !== "modTap" || rep.layer.triggerKeys[0] !== key || !rep.open) continue
    const heldMs = Math.round(event.timeStamp - rep.open.start)
    const opened = heldMs >= rep.threshold
    const rolled = rep.open.rollIn
    let note = ""
    if (rolled !== null && rolled < rep.threshold) {
      note = "You hit the action key at " + rolled + "ms, before the layer opened. That types the raw characters."
    } else if (!opened) {
      note = "Released before the layer opened, so this was a tap and types the character."
    }
    record(rep, { value: heldMs, ok: opened && (rolled === null || rolled >= rep.threshold), note })
    rep.open = null
  }

  for (const rep of reps.values()) {
    if (rep.layer.kind === "chord" && rep.open && rep.layer.triggerKeys.includes(key)) {
      rep.open = null
    }
  }

  held.delete(key)
  downAt.delete(key)
  cells.get(key)?.classList.remove("down")
  if (preview && !chordLayer()) {
    if (stickyLatched) {
      preview = stickyLatched
      paint(stickyLatched, "latched")
    } else {
      preview = null
      paint(pinned, null)
    }
  }
})

addEventListener("blur", () => {
  held.clear()
  downAt.clear()
  for (const el of cells.values()) el.classList.remove("down")
  for (const rep of reps.values()) rep.open = null
  preview = null
  stickyLatched = null
  paint(pinned, null)
})

/* ---- Word drills ---- */

// Every chord gap ever computed, with a timestamp, so a drill can tell "space
// was pressed right before this word" from "space was pressed a while ago."
const chordGapCache = new Map<string, { gap: number; at: number }>()
const CHORD_GAP_MAX_AGE_MS = 1500
let lastSpaceAt: number | undefined

addEventListener("keydown", (event) => {
  const key = keyOf(event)
  if (!key) return
  if (key === "spacebar") lastSpaceAt = event.timeStamp
  for (const layer of DATA.layers) {
    if (layer.kind !== "chord") continue
    const [first, second] = layer.triggerKeys
    if (key !== second) continue
    const t0 = downAt.get(first) ?? lastSpaceAt
    if (t0 === undefined || event.timeStamp < t0) continue
    chordGapCache.set(layer.id, { gap: Math.round(event.timeStamp - t0), at: event.timeStamp })
  }
}, true)

for (const input of document.querySelectorAll<HTMLInputElement>(".test-input")) {
  const word = input.dataset.word as string
  const kind = input.dataset.kind
  const threshold = Number(input.dataset.threshold)
  const layerId = input.dataset.layer as string
  const status = (input.parentElement as HTMLElement).querySelector(".test-status") as HTMLElement
  let timer: number | null = null
  let capturedGap: number | null = null

  const finalize = () => {
    const typed = input.value.toLowerCase()
    if (typed.length === 0) {
      status.textContent = ""
      return
    }
    if (typed !== word) {
      status.textContent = 'the layer fired. Got "' + input.value + '", wanted "' + word + '"'
      return
    }
    if (kind !== "chord") {
      status.textContent = "clean, no misfire"
      return
    }
    if (capturedGap === null) status.textContent = "press ␣ right before " + word
    else if (capturedGap > threshold) {
      status.textContent = "clean, but the chord missed by " + (capturedGap - threshold) + "ms"
    } else status.textContent = "clean, chord at " + capturedGap + "ms"
  }

  input.addEventListener("focus", () => {
    input.value = ""
    capturedGap = null
    status.textContent = ""
  })
  input.addEventListener("input", () => {
    if (kind === "chord" && input.value.length === 1) {
      const cached = chordGapCache.get(layerId)
      capturedGap = cached && performance.now() - cached.at < CHORD_GAP_MAX_AGE_MS ? cached.gap : null
    }
    clearTimeout(timer as number)
    if (input.value.length >= word.length) finalize()
    else timer = setTimeout(finalize, 900)
  })
  input.addEventListener("blur", finalize)
}

// Shipped open so a closed details never hides its body behind
// content-visibility on ::details-content, then closed here.
;(document.getElementById("help") as HTMLDetailsElement).open = false
paint(pinned, null)
