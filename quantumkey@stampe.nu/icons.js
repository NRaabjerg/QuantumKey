// "qk-" icons are found in assets/icons/
import Gio from "gi://Gio";

const ICONS_DIR = Gio.File.new_for_uri(import.meta.url)
  .get_parent()
  .get_child("assets")
  .get_child("icons");

export function icon(name) {
  return name.startsWith("qk-")
    ? new Gio.FileIcon({ file: ICONS_DIR.get_child(`${name}.svg`) })
    : new Gio.ThemedIcon({ name });
}
