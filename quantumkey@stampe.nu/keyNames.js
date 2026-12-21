// Named keys allowed in "key"
// glyph is accepted in the config ("←" = "left"). icon is used in UI
export const KEY_NAMES = {
  left: { glyph: "←", icon: "qk-key-left-symbolic", keysyms: ["Left", "KP_Left"] },
  right: { glyph: "→", icon: "qk-key-right-symbolic", keysyms: ["Right", "KP_Right"] },
  up: { glyph: "↑", icon: "qk-key-up-symbolic", keysyms: ["Up", "KP_Up"] },
  down: { glyph: "↓", icon: "qk-key-down-symbolic", keysyms: ["Down", "KP_Down"] },
  space: { glyph: "␣", icon: "qk-key-space-symbolic", keysyms: ["space", "KP_Space"] },
  enter: { glyph: "↵", icon: "qk-key-enter-symbolic", keysyms: ["Return", "KP_Enter"] },
  tab: { glyph: "⇥", icon: "qk-key-tab-symbolic", keysyms: ["Tab", "ISO_Left_Tab"] },
  delete: { glyph: "⌦", icon: "qk-key-delete-symbolic", keysyms: ["Delete", "KP_Delete"] },
};
for (let i = 1; i <= 12; i++) {
  KEY_NAMES[`F${i}`] = { glyph: `f${i}`, keysyms: [`F${i}`] };
}

export const RESERVED_KEYS = {
  backspace: "⌫",
  escape: "⎋",
};

// Turns any way of writing a named key into its name ("←" = "left")
export function normalizeKey(key) {
  if (key === " ") return "space";
  if (Object.hasOwn(KEY_NAMES, key)) return key;
  const named = Object.keys(KEY_NAMES).find(
    (name) => KEY_NAMES[name].glyph === key,
  );
  return named ?? key;
}

// Icon name for a keys with an icon
export function keyIcon(key) {
  return KEY_NAMES[normalizeKey(key)]?.icon ?? null;
}

export function isReservedKey(key) {
  return (
    Object.hasOwn(RESERVED_KEYS, key) ||
    Object.values(RESERVED_KEYS).includes(key)
  );
}

// Clutter or Gdk key code to name
export function keyvalNames(toolkit) {
  const map = new Map();
  for (const [name, { keysyms }] of Object.entries(KEY_NAMES)) {
    for (const keysym of keysyms) {
      const keyval = toolkit[`KEY_${keysym}`];
      if (keyval !== undefined) map.set(keyval, name);
    }
  }
  return map;
}
