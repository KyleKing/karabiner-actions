import {
  duoLayer,
  ifVar,
  layer,
  map,
  mapSimultaneous,
  rule,
  toConsumerKey,
  toKey,
  toSetVar,
  withModifier,
} from "karabiner.ts";

const L_GUI = "a";
const L_ALT = "s";
const L_CTRL = "d";
const L_SHIFT = "f";

const R_SHIFT = "j";
const R_CTRL = "k";
const R_ALT = "l";
const R_GUI = ";";

// A trigger on a home row mod key shadows that modifier, because layers match first.
// A duoLayer trigger should also rarely start a word, since it follows spacebar.
const NAV_LAYER = "g";
const MEDIA_LAYER = "quote";
const NUMPAD_LAYER = "n";
const SYMBOL_LAYER = "v";

// Delays every spacebar press, and must match basic.simultaneous_threshold_milliseconds.
// Wider windows risk reading "space, letter" prose as a chord.
const DUO_THRESHOLD = 60;

// Only spacebar-first opens a layer, so a word ending in a trigger letter
// followed by a space still types normally.
const DUO_OPTIONS = { key_down_order: "strict" } as const;

// Applies only to the media mod-tap, not to the home row mods
const MOD_TAP_HOLD_THRESHOLD = 250;

const HOME_ROW_MODS = {
  [L_GUI]: "left_command",
  [L_ALT]: "left_option",
  [L_CTRL]: "left_control",
  [L_SHIFT]: "left_shift",
  [R_SHIFT]: "right_shift",
  [R_CTRL]: "right_control",
  [R_ALT]: "right_option",
  [R_GUI]: "right_command",
} as const;

const LEFT_HAND = [L_SHIFT, L_CTRL, L_ALT, L_GUI] as const;
const RIGHT_HAND = [R_SHIFT, R_CTRL, R_ALT, R_GUI] as const;

// A tap-hold key cancels an earlier key's to_if_alone only if it emits an event.
// Remove once https://github.com/pqrs-org/Karabiner-Elements/issues/4633 is fixed.
const ROLLOVER_FIX = toSetVar("rollover_fix", 1);

type ModKey = keyof typeof HOME_ROW_MODS;
type Hand = readonly [shift: ModKey, ctrl: ModKey, alt: ModKey, gui: ModKey];

// Strict order, so a tapped chord types its letters in the order pressed
function chord(keys: ModKey[]) {
  const [first, ...rest] = keys as [ModKey, ...ModKey[]];
  return keys
    .reduce<ReturnType<typeof mapSimultaneous>>(
      (manipulator, key) => manipulator.toIfAlone(key, {}, { halt: true }),
      mapSimultaneous(keys, { key_down_order: "strict" }),
    )
    .toDelayedAction(
      toKey("vk_none"),
      keys.map((key) => toKey(key)),
    )
    .toIfHeldDown(
      HOME_ROW_MODS[first],
      rest.map((key) => HOME_ROW_MODS[key]),
      { halt: true },
    )
    .to(ROLLOVER_FIX);
}

function orderings(keys: readonly ModKey[], size: number): ModKey[][] {
  if (size === 0) return [[]];
  return keys.flatMap((key): ModKey[][] =>
    orderings(
      keys.filter((other) => other !== key),
      size - 1,
    ).map((rest) => [key, ...rest]),
  );
}

function modTap(key: ModKey) {
  return map(key)
    .toIfAlone(key, {}, { halt: true })
    .toDelayedAction(toKey("vk_none"), toKey(key))
    .toIfHeldDown(HOME_ROW_MODS[key], {}, { halt: true })
    .to(ROLLOVER_FIX);
}

// Larger chords come first, and single keys last, because the first match wins
function homeRowMods(hand: Hand) {
  return [
    ...[4, 3, 2].flatMap((size) => orderings(hand, size).map(chord)),
    ...hand.map((key) => modTap(key)),
  ];
}

export const rules = [
  rule(`Physical Escape; Virtual CAPS LOCK`).manipulators([
    map("caps_lock").to("escape"),
    withModifier("optionalAny")([
      map("caps_lock").condition(ifVar("caps_lock_state", 0)).to("escape"),
      map("caps_lock")
        .condition(ifVar("caps_lock_state", 1))
        .to(toSetVar("caps_lock_state", 0))
        .to("caps_lock"),
      map("escape")
        .condition(ifVar("caps_lock_state", 1))
        .to(toSetVar("caps_lock_state", 0))
        .to("caps_lock"),
      map("-").condition(ifVar("caps_lock_state", 1)).to("-", ["left_shift"]),
      map(";").condition(ifVar("caps_lock_state", 1)).to(";", ["left_shift"]),
    ]),
    mapSimultaneous([L_SHIFT, R_SHIFT])
      .condition(ifVar("caps_lock_state", 0))
      .to(toSetVar("caps_lock_state", 1))
      .to("caps_lock"),
  ]),

  duoLayer("spacebar", NAV_LAYER)
    .threshold(DUO_THRESHOLD)
    .options(DUO_OPTIONS)
    .description("Navigation Layer (Vim-style)")
    .manipulators([
      map("h").to("left_arrow"),
      map("j").to("down_arrow"),
      map("k").to("up_arrow"),
      map("l").to("right_arrow"),

      map("u").to("page_up"),
      map("i").to("page_down"),

      map("n").to("home"),
      map("m").to("end"),

      map("y").to("left_arrow", ["left_option"]),
      map("o").to("right_arrow", ["left_option"]),

      map("x").to("delete_forward"),
      map("delete_or_backspace").to("delete_or_backspace"),

      map("semicolon").to("right_arrow", ["left_shift"]),
      map("a").to("left_arrow", ["left_shift"]),
    ]),

  layer(MEDIA_LAYER)
    .delay(MOD_TAP_HOLD_THRESHOLD)
    .description("Media & System Control Layer")
    .manipulators([
      map("h").to("volume_decrement"),
      map("l").to("volume_increment"),
      map("j").to("mute"),

      map("u").to(toConsumerKey("display_brightness_decrement")),
      map("o").to(toConsumerKey("display_brightness_increment")),

      map("n").to("rewind"),
      map("comma").to("play_or_pause"),
      map("period").to("fastforward"),

      map("k").to("mission_control"),
      map("i").to("launchpad"),

      map("q").to("q", ["left_control", "left_command"]),
    ]),

  // Sticky, because the mappings leave no right-hand finger free to hold the trigger
  duoLayer("spacebar", NUMPAD_LAYER)
    .threshold(DUO_THRESHOLD)
    .options(DUO_OPTIONS)
    .leaderMode({ sticky: true })
    .description("Numpad Layer (Right-hand)")
    .manipulators([
      map("u").to("7"),
      map("i").to("8"),
      map("o").to("9"),

      map("j").to("4"),
      map("k").to("5"),
      map("l").to("6"),

      map("m").to("1"),
      map("comma").to("2"),
      map("period").to("3"),

      map("spacebar").to("0"),
      map("h").to("0"),

      map("p").to("equal_sign", ["left_shift"]), // Plus +
      map("semicolon").to("hyphen"), // Minus -
      map("quote").to("8", ["left_shift"]), // Multiply *
      map("slash").to("slash"), // Divide /
      map("return_or_enter").to("return_or_enter"),
    ]),

  // Sticky, because several mappings use the trigger's own hand
  duoLayer("spacebar", SYMBOL_LAYER)
    .threshold(DUO_THRESHOLD)
    .options(DUO_OPTIONS)
    .leaderMode({ sticky: true })
    .description("Number & Symbol Layer (Space+V)")
    .manipulators([
      map("q").to("1"),
      map("w").to("2"),
      map("e").to("3"),
      map("r").to("4"),
      map("t").to("5"),
      map("y").to("6"),
      map("u").to("7"),
      map("i").to("8"),
      map("o").to("9"),
      map("p").to("0"),

      map("a").to("1", ["left_shift"]), // !
      map("s").to("2", ["left_shift"]), // @
      map("d").to("3", ["left_shift"]), // #
      map("f").to("4", ["left_shift"]), // $
      map("g").to("5", ["left_shift"]), // %
      map("h").to("6", ["left_shift"]), // ^
      map("j").to("7", ["left_shift"]), // &
      map("k").to("8", ["left_shift"]), // *
      map("l").to("9", ["left_shift"]), // (
      map(";").to("0", ["left_shift"]), // )

      map("z").to("open_bracket", ["left_shift"]), // {
      map("x").to("["), // [
      map("c").to("9", ["left_shift"]), // (
      map("v").to("comma", ["left_shift"]), // <
      map("b").to("period", ["left_shift"]), // >
      map("n").to("0", ["left_shift"]), // )
      map("m").to("]"), // ]
      map(",").to("close_bracket", ["left_shift"]), // }

      map(".").to("equal_sign"), // =
      map("/").to("equal_sign", ["left_shift"]), // +
      map("hyphen").to("hyphen"), // -
      map("equal_sign").to("hyphen", ["left_shift"]), // _
    ]),

  rule(
    `Home Row Mods (GUI: ${L_GUI}, Ctrl: ${L_CTRL}, Alt: ${L_ALT}, Shift: ${L_SHIFT})`,
  ).manipulators([...homeRowMods(LEFT_HAND), ...homeRowMods(RIGHT_HAND)]),
];

export const parameters = {
  "basic.to_if_alone_timeout_milliseconds": 300, // Default 1000
  "basic.to_if_held_down_threshold_milliseconds": 200, // Default 500
  "basic.to_delayed_action_delay_milliseconds": 200, // Default 500
  "basic.simultaneous_threshold_milliseconds": 60, // Default 50
};
