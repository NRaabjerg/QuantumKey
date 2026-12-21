// Reads and checks ~/.config/quantumkey/config.json

import Gio from "gi://Gio";
import GLib from "gi://GLib";

import { SHELL_ACTIONS } from "./shellActions.js";
import { KEY_NAMES, isReservedKey, normalizeKey } from "./keyNames.js";

export const CONFIG_DIR = GLib.build_filenamev([
  GLib.get_user_config_dir(),
  "quantumkey",
]);
export const CONFIG_PATH = GLib.build_filenamev([CONFIG_DIR, "config.json"]);

const TYPES = ["group", "application", "url", "command", "folder", "shell"];

Gio._promisify(Gio.File.prototype, "load_contents_async");
Gio._promisify(Gio.File.prototype, "make_directory_async");
Gio._promisify(Gio.File.prototype, "replace_contents_bytes_async", "replace_contents_finish");

// Returns root group, or throws Error with readable message
// Async to avoid freezeing GNOME Shell while reading
export async function loadConfig(extensionPath) {
  let bytes;
  try {
    [bytes] = await Gio.File.new_for_path(CONFIG_PATH).load_contents_async(null);
  } catch (e) {
    if (!e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.NOT_FOUND)) throw e;
    bytes = await copyDefaultConfig(extensionPath);
  }

  let root;
  try {
    root = JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) {
    throw new Error(`invalid JSON: ${e.message}`);
  }

  check(root, "root");
  if (root.type !== "group") throw new Error("root: must be a group");
  return root;
}

// Checks one entry and recursively its children
function check(node, path) {
  if (typeof node !== "object" || node === null)
    throw new Error(`${path}: expected an object`);
  if (!TYPES.includes(node.type))
    throw new Error(`${path}: unknown type "${node.type}"`);
  if (path !== "root") checkKey(node.key, path);

  if (node.type === "group") {
    if (!Array.isArray(node.actions))
      throw new Error(`${path}: a group needs an "actions" array`);
    const seen = new Set();
    for (const child of node.actions) {
      check(child, `${path} › ${child?.key}`);
      const key = normalizeKey(child.key);
      if (seen.has(key))
        throw new Error(`${path}: key "${child.key}" is used twice`);
      seen.add(key);
    }
  } else if (typeof node.value !== "string" || node.value === "") {
    throw new Error(`${path}: needs a "value"`);
  } else if (
    node.type === "shell" &&
    !Object.hasOwn(SHELL_ACTIONS, node.value)
  ) {
    throw new Error(`${path}: unknown shell action "${node.value}"`);
  }
}

function checkKey(key, path) {
  if (typeof key !== "string" || key === "")
    throw new Error(`${path}: needs a "key"`);
  if (isReservedKey(key)) throw new Error(`${path}: key "${key}" is reserved`);
  if ([...key].length !== 1 && !Object.hasOwn(KEY_NAMES, key))
    throw new Error(
      `${path}: "key" must be one character or a key name like "left" or "f5"`,
    );
}

// Checks the config and writes it to disk. Used by the editor
export function saveConfig(root) {
  check(root, "root");
  const bytes = new TextEncoder().encode(`${stringify(root, "")}\n`);
  // replace_contents writes a temp file and renames it to avoid half-written files
  Gio.File.new_for_path(CONFIG_PATH).replace_contents(
    bytes,
    null,
    false,
    Gio.FileCreateFlags.REPLACE_DESTINATION,
    null,
  );
}

// JSON.stringify but keep each non-group entry on one line
function stringify(node, indent) {
  if (node.type !== "group")
    return JSON.stringify(node, null, 1).replace(/\n\s*/g, " ");

  const inner = `${indent}  `;
  const lines = Object.entries(node)
    .filter(([name]) => name !== "actions")
    .map(
      ([name, value]) =>
        `${inner}${JSON.stringify(name)}: ${JSON.stringify(value)}`,
    );

  const children = node.actions.map(
    (child) => `${inner}  ${stringify(child, `${inner}  `)}`,
  );
  lines.push(
    children.length
      ? `${inner}"actions": [\n${children.join(",\n")}\n${inner}]`
      : `${inner}"actions": []`,
  );

  return `{\n${lines.join(",\n")}\n${indent}}`;
}

// First run - copy default-config.json to ~/.config/quantumkey/config.json
// Only a starting example. After this the user's config.json is used
async function copyDefaultConfig(extensionPath) {
  const source = Gio.File.new_for_path(`${extensionPath}/default-config.json`);
  const [bytes] = await source.load_contents_async(null);

  for (const dir of [GLib.get_user_config_dir(), CONFIG_DIR]) {
    try {
      await Gio.File.new_for_path(dir).make_directory_async(
        GLib.PRIORITY_DEFAULT,
        null,
      );
    } catch (e) {
      if (!e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.EXISTS)) throw e;
    }
  }

  await Gio.File.new_for_path(CONFIG_PATH).replace_contents_bytes_async(
    new GLib.Bytes(bytes),
    null,
    false,
    Gio.FileCreateFlags.NONE,
    null,
  );
  return bytes;
}
