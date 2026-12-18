// Named keys allowed in "key"
export const KEY_NAMES = {
  left: { glyph: "←", keysyms: ["Left", "KP_Left"] },
  right: { glyph: "→", keysyms: ["Right", "KP_Right"] },
  up: { glyph: "↑", keysyms: ["Up", "KP_Up"] },
  down: { glyph: "↓", keysyms: ["Down", "KP_Down"] },
  space: { glyph: "␣", keysyms: ["space", "KP_Space"] },
  enter: { glyph: "↵", keysyms: ["Return", "KP_Enter"] },
  tab: { glyph: "⇥", keysyms: ["Tab", "ISO_Left_Tab"] },
  delete: { glyph: "⌦", keysyms: ["Delete", "KP_Delete"] },
};
for (let i = 1; i <= 12; i++) {
  KEY_NAMES[`f${i}`] = { glyph: `F${i}`, keysyms: [`F${i}`] };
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

// Glyphs to show ("←" = "left")
export function keyGlyph(key) {
  return KEY_NAMES[normalizeKey(key)]?.glyph ?? key;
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
