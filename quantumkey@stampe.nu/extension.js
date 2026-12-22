import Meta from "gi://Meta";
import Shell from "gi://Shell";

import * as Main from "resource:///org/gnome/shell/ui/main.js";
import { Extension } from "resource:///org/gnome/shell/extensions/extension.js";

import { loadConfig, CONFIG_PATH } from "./config.js";
import { Overlay } from "./overlay.js";

export default class QuantumKeyExtension extends Extension {
  enable() {
    this._settings = this.getSettings();

    this._overlay = new Overlay(this._settings, this);
    Main.layoutManager.uiGroup.add_child(this._overlay);

    this._overlay.leaderAction = Main.wm.addKeybinding(
      "activate-key",
      this._settings,
      Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
      Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
      () => this._onShortcut(),
    );
  }

  disable() {
    Main.wm.removeKeybinding("activate-key");

    this._overlay.close();
    this._overlay.destroy();
    this._overlay = null;

    this._settings = null;
  }

  async _onShortcut() {
    // Read the config on every press edits apply immediately
    let root;
    try {
      root = await loadConfig(this.path);
    } catch (e) {
      Main.notifyError(
        "QuantumKey: config problem",
        `${e.message}\n\n${CONFIG_PATH}`,
      );
      return;
    }
    if (!this._overlay) return; // Disabled while reading
    this._overlay.open(root);
  }
}
