// Full-screen overlay. Takes all input while open

import GObject from "gi://GObject";
import Clutter from "gi://Clutter";
import Gio from "gi://Gio";
import Pango from "gi://Pango";
import St from "gi://St";
import Shell from "gi://Shell";

import * as Main from "resource:///org/gnome/shell/ui/main.js";

import { describe, runAction } from "./actions.js";
import { icon } from "./icons.js";
import { keyIcon, keyvalNames, normalizeKey } from "./keyNames.js";

// Key code -> key name
const NAMED_KEYS = keyvalNames(Clutter);

// Must match the default of "accent-color" in the schema.
const DEFAULT_ACCENT = "#7EA1FF";

// "#7EA1FF", 0.25 -> "rgba(126, 161, 255, 0.25)"
function withAlpha(hex, alpha) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Icon for named keys, text for the rest
function keyContent(key, iconClass) {
  const center = {
    x_align: Clutter.ActorAlign.CENTER,
    y_align: Clutter.ActorAlign.CENTER,
  };
  const iconName = keyIcon(key);
  return iconName
    ? new St.Icon({ style_class: iconClass, gicon: icon(iconName), ...center })
    : new St.Label({ text: normalizeKey(key), ...center });
}

export const Overlay = GObject.registerClass(
  class QuantumKeyOverlay extends St.Widget {
    _init(settings, extension) {
      super._init({
        style_class: "qk-backdrop",
        reactive: true,
        visible: false,
        layout_manager: new Clutter.BinLayout(),
      });

      this._settings = settings;
      this._extension = extension; // passed on to runAction()
      // GNOME's own font settings (the ones in GNOME Tweaks / Settings).
      this._interfaceSettings = new Gio.Settings({
        schema_id: "org.gnome.desktop.interface",
      });
      this._theme = "breadcrumbs";
      this._fontStyle = null; // inline CSS for mono themes

      this._panel = new St.BoxLayout({
        style_class: "qk-panel",
        orientation: Clutter.Orientation.VERTICAL,
        x_align: Clutter.ActorAlign.CENTER,
        y_align: Clutter.ActorAlign.CENTER,
        x_expand: true,
        y_expand: true,
      });
      this.add_child(this._panel);

      // Breadcrumbs ("QuantumKey › Open app")
      this._title = new St.BoxLayout({ style_class: "qk-title" });
      this._panel.add_child(this._title);

      // One row per action in the current group
      this._list = new St.BoxLayout({
        style_class: "qk-list",
        orientation: Clutter.Orientation.VERTICAL,
      });
      this._panel.add_child(this._list);

      // Mystery Box (shows only last keystroke)
      this._glyph = new St.Bin({
        style_class: "qk-glyph",
        x_align: Clutter.ActorAlign.CENTER,
        y_align: Clutter.ActorAlign.CENTER,
        x_expand: true,
        y_expand: true,
      });
      this._panel.add_child(this._glyph);

      this._grab = null; // set while open
      this._stack = []; // groups entered so far

      this.leaderAction = 0;
    }

    open(root) {
      if (this._grab) return;

      const monitor = Main.layoutManager.currentMonitor;
      this.set_position(monitor.x, monitor.y);
      this.set_size(monitor.width, monitor.height);

      this._applyTheme();
      this._stack = [root];
      this._render();

      // Draw on top of the rest of the Shell UI.
      this.get_parent().set_child_above_sibling(this, null);
      this.show();

      // Send all keyboard and pointer input until popModal().
      // pushModal() also gives this actor key focus.
      this._grab = Main.pushModal(this, {
        actionMode: Shell.ActionMode.SYSTEM_MODAL,
      });
    }

    close() {
      if (!this._grab) return;

      Main.popModal(this._grab);
      this._grab = null;
      this.hide();
    }

    _applyTheme() {
      this._theme = this._settings.get_string("theme");
      this.style_class = `qk-backdrop qk-theme-${this._theme}`;

      // CSS can't read GNOME's monospace setting
      // Setting mono font family inline
      this._fontStyle = "";
      if (this._theme === "breadcrumbs-mono") {
        const name = this._interfaceSettings.get_string("monospace-font-name");
        const family = Pango.FontDescription.from_string(name).get_family();
        this._fontStyle = `font-family: "${family ?? "monospace"}";`;
      }

      // Setting accent color inline
      const accent = this._settings.get_string("accent-color");
      this._accent = /^#[0-9a-f]{6}$/i.test(accent) ? accent : DEFAULT_ACCENT;

      let panelStyle = this._fontStyle;
      if (this._theme === "mystery-box")
        panelStyle += ` border-color: ${withAlpha(this._accent, 0.25)};`;
      this._panel.style = panelStyle;
    }

    _render() {
      const group = this._stack.at(-1);

      const mystery = this._theme === "mystery-box";
      this._title.visible = !mystery;
      this._list.visible = !mystery;
      this._glyph.visible = mystery;
      if (mystery) {
        this._glyph.child =
          this._stack.length === 1
            ? new St.Icon({
                style_class: "qk-glyph-icon",
                style: `color: ${this._accent};`,
                gicon: icon("qk-dot-symbolic"),
              })
            : keyContent(group.key, "qk-glyph-icon");
        return;
      }

      this._title.destroy_all_children();
      this._stack.forEach((g, i) => {
        if (i > 0)
          this._title.add_child(
            new St.Icon({
              style_class: "qk-title-separator",
              icon_name: "pan-end-symbolic",
              y_align: Clutter.ActorAlign.CENTER,
            }),
          );
        this._title.add_child(
          new St.Label({
            text: g.label ?? "QuantumKey",
            y_align: Clutter.ActorAlign.CENTER,
          }),
        );
      });

      this._list.destroy_all_children();
      for (const node of group.actions)
        this._list.add_child(this._makeRow(node));
    }

    _makeRow(node) {
      const info = describe(node);

      const row = new St.BoxLayout({ style_class: "qk-row" });
      if (node.type === "group") row.add_style_class_name("qk-row-group");

      row.add_child(
        new St.Bin({
          style_class: "qk-key",
          style: `${this._fontStyle} color: ${this._accent};`,
          y_align: Clutter.ActorAlign.CENTER,
          child: keyContent(node.key, "qk-key-icon"),
        }),
      );
      row.add_child(
        new St.Icon({
          style_class: "qk-icon",
          gicon: info.gicon,
        }),
      );
      row.add_child(
        new St.Label({
          style_class: "qk-label",
          style: node.type === "group" ? `color: ${this._accent};` : null,
          text: info.label,
          y_align: Clutter.ActorAlign.CENTER,
        }),
      );
      return row;
    }

    _select(node) {
      if (node.type === "group") {
        this._stack.push(node);
        this._render();
        return;
      }

      this.close();
      try {
        runAction(node, this._extension);
      } catch (e) {
        Main.notifyError("QuantumKey", e.message);
      }
    }

    vfunc_key_press_event(event) {
      // Ignore held key
      if (event.get_flags() & Clutter.EventFlags.FLAG_REPEATED)
        return Clutter.EVENT_STOP;

      // Repress QuantumKey closes at any depth
      const action = global.display.get_keybinding_action(
        event.get_key_code(),
        event.get_state(),
      );
      if (this.leaderAction !== 0 && action === this.leaderAction) {
        this.close();
        return Clutter.EVENT_STOP;
      }

      const symbol = event.get_key_symbol();

      if (symbol === Clutter.KEY_Escape) {
        this.close();
      } else if (symbol === Clutter.KEY_BackSpace) {
        if (this._stack.length > 1) {
          this._stack.pop();
          this._render();
        } else {
          this.close();
        }
      } else {
        const pressed = NAMED_KEYS.get(symbol) ?? event.get_key_unicode();
        const node = this._stack
          .at(-1)
          .actions.find((a) => normalizeKey(a.key) === pressed);
        if (node) this._select(node);
      }
      return Clutter.EVENT_STOP;
    }

    vfunc_button_press_event() {
      this.close();
      return Clutter.EVENT_STOP;
    }
  },
);
