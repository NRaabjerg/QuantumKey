import Adw from "gi://Adw";
import Gdk from "gi://Gdk";
import Gio from "gi://Gio";
import Gtk from "gi://Gtk";

import { ExtensionPreferences } from "resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js";

import { CONFIG_PATH } from "./config.js";
import { ConfigEditor } from "./configEditor.js";

export default class QuantumKeyPreferences extends ExtensionPreferences {
  fillPreferencesWindow(window) {
    const settings = this.getSettings();

    const page = new Adw.PreferencesPage();
    window.add(page);

    // Logo
    const logo = new Gtk.Picture({
      file: Gio.File.new_for_path(`${this.path}/assets/wordmark.svg`),
      alternative_text: "QuantumKey",
      can_shrink: true,
      content_fit: Gtk.ContentFit.CONTAIN,
      height_request: 44,
    });
    const logoGroup = new Adw.PreferencesGroup();
    logoGroup.add(
      new Adw.Clamp({ child: logo, maximum_size: 300, margin_bottom: 6 }),
    );
    page.add(logoGroup);

    // Shortcut
    const shortcutGroup = new Adw.PreferencesGroup({ title: "Shortcut" });
    shortcutGroup.add(shortcutRow(settings));
    page.add(shortcutGroup);

    // Appearance
    const appearanceGroup = new Adw.PreferencesGroup({ title: "Appearance" });
    appearanceGroup.add(themeRow(settings));
    appearanceGroup.add(accentRow(settings));
    page.add(appearanceGroup);

    // Actions (the config editor)
    const editor = new ConfigEditor(window, this.path);
    page.add(editor.errorGroup);
    page.add(editor.actionsGroup);
    editor.reload();

    // Config File
    const fileGroup = new Adw.PreferencesGroup({
      title: "Config File",
      description:
        "Changes above are saved here immediately. If you edit the file by hand while this window is open, press Reload.",
    });
    page.add(fileGroup);

    const fileRow = new Adw.ActionRow({
      title: "config.json",
      subtitle: CONFIG_PATH,
      use_markup: false,
    });
    fileGroup.add(fileRow);

    const reloadButton = new Gtk.Button({
      label: "Reload",
      valign: Gtk.Align.CENTER,
    });
    reloadButton.connect("clicked", () => editor.reload());
    fileRow.add_suffix(reloadButton);

    const openButton = new Gtk.Button({
      label: "Open",
      valign: Gtk.Align.CENTER,
    });
    openButton.connect("clicked", () => {
      const uri = Gio.File.new_for_path(CONFIG_PATH).get_uri();
      Gio.AppInfo.launch_default_for_uri(uri, null);
    });
    fileRow.add_suffix(openButton);

    page.add(this._footer(window));
  }

  /** Ko-fi and GitHub buttons. Links come from metadata.json. */
  _footer(window) {
    const openUri = (uri) =>
      new Gtk.UriLauncher({ uri }).launch(window, null, null);

    const buttons = new Gtk.Box({
      spacing: 8,
      halign: Gtk.Align.CENTER,
      margin_top: 12,
    });

    const kofi = this.metadata.donations?.kofi;
    if (kofi) {
      const kofiButton = new Gtk.Button({ label: "♥ Support on Ko-fi" });
      kofiButton.connect("clicked", () => openUri(`https://ko-fi.com/${kofi}`));
      buttons.append(kofiButton);
    }
    if (this.metadata.url) {
      const githubButton = new Gtk.Button({ label: "GitHub" });
      githubButton.connect("clicked", () => openUri(this.metadata.url));
      buttons.append(githubButton);
    }

    const group = new Adw.PreferencesGroup();
    group.add(buttons);
    if (this.metadata["version-name"]) {
      group.add(
        new Gtk.Label({
          label: `QuantumKey ${this.metadata["version-name"]}`,
          css_classes: ["dim-label", "caption"],
          margin_top: 12,
        }),
      );
    }
    return group;
  }
}

// IDs must match the <choices> in the schema.
const THEMES = [
  ["breadcrumbs", "Breadcrumbs", "Breadcrumbs list your actions and groups"],
  [
    "breadcrumbs-mono",
    "Breadcrumbs Mono",
    "Breadcrumbs Mono uses your system monospace font",
  ],
  ["mystery-box", "Mystery Box", "Mystery Box shows only your last keystroke"],
];

// Theme dropdown
function themeRow(settings) {
  const row = new Adw.ComboRow({
    title: "Theme",
    model: Gtk.StringList.new(THEMES.map(([, name]) => name)),
    selected: Math.max(
      0,
      THEMES.findIndex(([id]) => id === settings.get_string("theme")),
    ),
  });
  row.subtitle = THEMES[row.selected][2];
  row.connect("notify::selected", () => {
    const [id, , description] = THEMES[row.selected];
    settings.set_string("theme", id);
    row.subtitle = description;
  });
  return row;
}

// Accent color picker
function accentRow(settings) {
  const toRgba = (hex) => {
    const rgba = new Gdk.RGBA();
    rgba.parse(hex);
    return rgba;
  };
  const toHex = (rgba) =>
    `#${[rgba.red, rgba.green, rgba.blue]
      .map((v) =>
        Math.round(v * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
      .toUpperCase()}`;

  const button = new Gtk.ColorDialogButton({
    dialog: new Gtk.ColorDialog({ with_alpha: false }),
    rgba: toRgba(settings.get_string("accent-color")),
    valign: Gtk.Align.CENTER,
  });
  button.connect("notify::rgba", () => {
    const hex = toHex(button.rgba);
    if (hex !== settings.get_string("accent-color"))
      settings.set_string("accent-color", hex);
  });

  const resetButton = new Gtk.Button({
    icon_name: "edit-undo-symbolic",
    tooltip_text: "Reset to default",
    valign: Gtk.Align.CENTER,
    css_classes: ["flat"],
  });
  resetButton.connect("clicked", () => {
    settings.reset("accent-color");
    button.rgba = toRgba(settings.get_string("accent-color"));
  });

  const row = new Adw.ActionRow({
    title: "Accent Color",
    subtitle: "Used by every theme",
  });
  row.add_suffix(resetButton);
  row.add_suffix(button);
  return row;
}

// QuantumKey shortcut
function shortcutRow(settings) {
  const label = new Gtk.ShortcutLabel({
    accelerator: settings.get_strv("activate-key")[0] ?? "",
    disabled_text: "Disabled",
    valign: Gtk.Align.CENTER,
  });

  const row = new Adw.ActionRow({
    title: "Your QuantumKey",
    activatable: true,
  });
  row.add_suffix(label);
  row.connect("activated", () => {
    recordShortcut(row, (accelerator) => {
      const apply = () => {
        // Mutter watches this key and rebinds by itself
        settings.set_strv("activate-key", [accelerator]);
        label.accelerator = accelerator;
      };

      const conflicts = findConflicts(accelerator);
      if (conflicts.length === 0) {
        apply();
        return;
      }
      confirmReplace(row, accelerator, conflicts, () => {
        for (const conflict of conflicts) conflict.remove();
        apply();
      });
    });
  });
  return row;
}

// Shortcut dialog
function recordShortcut(parent, onDone) {
  const dialog = new Adw.Dialog({ title: "Set Shortcut", content_width: 360 });

  const toolbar = new Adw.ToolbarView({
    content: new Adw.StatusPage({
      icon_name: "input-keyboard-symbolic",
      title: "Press a key combination",
      description:
        "Include at least one modifier, like Super or Ctrl.\nPress Esc to cancel.",
    }),
  });
  toolbar.add_top_bar(new Adw.HeaderBar());
  dialog.child = toolbar;

  const keys = new Gtk.EventControllerKey({
    propagation_phase: Gtk.PropagationPhase.CAPTURE,
  });
  keys.connect("key-pressed", (_controller, keyval, _keycode, state) => {
    // Drop lock keys (Caps/Num Lock)
    const mods = state & Gtk.accelerator_get_default_mod_mask();

    if (keyval === Gdk.KEY_Escape && !mods) {
      dialog.close();
      return Gdk.EVENT_STOP;
    }

    // accelerator_valid() is false for only modifier
    if (!mods || !Gtk.accelerator_valid(keyval, mods)) return Gdk.EVENT_STOP;

    // Close first, so a "already in use" prompt doesn't open on top of it
    dialog.close();
    onDone(Gtk.accelerator_name(Gdk.keyval_to_lower(keyval), mods));
    return Gdk.EVENT_STOP;
  });
  dialog.add_controller(keys);

  dialog.connect("map", () =>
    dialog.get_native().get_surface().inhibit_system_shortcuts(null),
  );
  dialog.connect("unmap", () =>
    dialog.get_native()?.get_surface()?.restore_system_shortcuts(),
  );

  dialog.present(parent);
}

// GNOME shortcut lists
const SHORTCUT_SCHEMAS = [
  "org.gnome.desktop.wm.keybindings",
  "org.gnome.shell.keybindings",
  "org.gnome.mutter.keybindings",
  "org.gnome.mutter.wayland.keybindings",
  "org.gnome.settings-daemon.plugins.media-keys",
];
// Custom shortcuts from Settings
const CUSTOM_SHORTCUTS = "org.gnome.settings-daemon.plugins.media-keys";
const CUSTOM_SHORTCUT = `${CUSTOM_SHORTCUTS}.custom-keybinding`;

// Compare the keys
function sameShortcut(a, b) {
  const [okA, keyA, modsA] = Gtk.accelerator_parse(a);
  const [okB, keyB, modsB] = Gtk.accelerator_parse(b);
  return (
    okA &&
    okB &&
    keyA !== 0 &&
    Gdk.keyval_to_lower(keyA) === Gdk.keyval_to_lower(keyB) &&
    modsA === modsB
  );
}

// Every GNOME shortcut that uses this accelerator
function findConflicts(accelerator) {
  const source = Gio.SettingsSchemaSource.get_default();
  const conflicts = [];

  for (const id of SHORTCUT_SCHEMAS) {
    const schema = source.lookup(id, true);
    if (!schema) continue; // Not installed on this system
    const settings = new Gio.Settings({ settings_schema: schema });

    for (const key of schema.list_keys()) {
      if (settings.get_value(key).get_type_string() !== "as") continue;
      const bindings = settings.get_strv(key);
      if (!bindings.some((b) => sameShortcut(b, accelerator))) continue;
      conflicts.push({
        title: schema.get_key(key).get_summary() || key,
        remove: () =>
          settings.set_strv(
            key,
            bindings.filter((b) => !sameShortcut(b, accelerator)),
          ),
      });
    }
  }

  const listSchema = source.lookup(CUSTOM_SHORTCUTS, true);
  const customSchema = source.lookup(CUSTOM_SHORTCUT, true);
  if (listSchema && customSchema) {
    const list = new Gio.Settings({ settings_schema: listSchema });
    for (const path of list.get_strv("custom-keybindings")) {
      const custom = new Gio.Settings({ settings_schema: customSchema, path });
      if (!sameShortcut(custom.get_string("binding"), accelerator)) continue;
      conflicts.push({
        title: `Custom shortcut “${custom.get_string("name")}”`,
        remove: () => custom.set_string("binding", ""),
      });
    }
  }
  return conflicts;
}

// Conflict message
function confirmReplace(parent, accelerator, conflicts, onReplace) {
  const [, keyval, mods] = Gtk.accelerator_parse(accelerator);
  const names = conflicts.map((c) => `• ${c.title}`).join("\n");

  const dialog = new Adw.AlertDialog({
    heading: "Shortcut Already in Use",
    body:
      `${Gtk.accelerator_get_label(keyval, mods)} is already used by:\n${names}\n\n` +
      "Do you want to replace the existing shortcut?\n" +
      "You can set it again in GNOME Settings → Keyboard.",
    default_response: "cancel",
    close_response: "cancel",
  });
  dialog.add_response("cancel", "Cancel");
  dialog.add_response("replace", "Replace");
  dialog.set_response_appearance("replace", Adw.ResponseAppearance.DESTRUCTIVE);
  dialog.connect("response", (_dialog, response) => {
    if (response === "replace") onReplace();
  });
  dialog.present(parent);
}
