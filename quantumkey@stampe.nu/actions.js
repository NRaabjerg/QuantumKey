import Gio from "gi://Gio";
import GLib from "gi://GLib";
import Meta from "gi://Meta";
import Shell from "gi://Shell";

import * as Main from "resource:///org/gnome/shell/ui/main.js";
import * as SystemActions from "resource:///org/gnome/shell/misc/systemActions.js";
import { Extension } from "resource:///org/gnome/shell/extensions/extension.js";

import { icon } from "./icons.js";
import { SHELL_ACTIONS } from "./shellActions.js";

// prettier-ignore
// Mirrors SHELL_ACTIONS in shellActions.js
const SHELL_RUNNERS = {
  // Shell UI
  "show-apps": () => Main.overview.showApps(), overview: () => Main.overview.toggle(),
  "quick-settings": () => Main.panel.toggleQuickSettings(), notifications: () => Main.panel.toggleCalendar(), screenshot: () => Main.screenshotUI.open().catch((e) => console.error(e)), // async: log failures
  "run-dialog": () => Main.openRunDialog(),

  // Focused window
  "window-close": () => withWindow((w) => w.delete(global.get_current_time())),
  "window-minimize": () => withWindow((w) => w.minimize()),
  "window-maximize": () => withWindow((w) => (w.is_maximized() ? w.unmaximize() : w.maximize())),
  "window-fullscreen": () => withWindow((w) => w.is_fullscreen() ? w.unmake_fullscreen() : w.make_fullscreen()),
  "window-always-on-top": () => withWindow((w) => (w.is_above() ? w.unmake_above() : w.make_above())),
  "window-center": () => withWindow(centerWindow),
  "move-window-next": () => moveWindow(Meta.MotionDirection.RIGHT),
  "move-window-previous": () => moveWindow(Meta.MotionDirection.LEFT),

  // Session
  "lock-screen": () => SystemActions.getDefault().activateLockScreen(),
  "suspend": () => SystemActions.getDefault().activateSuspend(),
  "restart": () => SystemActions.getDefault().activateRestart(),
  "power-off": () => SystemActions.getDefault().activatePowerOff(),
  "log-out": () => SystemActions.getDefault().activateLogout(),
  "switch-user": () => SystemActions.getDefault().activateSwitchUser(),

  // QuantumKey
  "quantumkey-settings": () => Extension.lookupByURL(import.meta.url).openPreferences(),

  // Workspaces
  "workspace-next": () => switchWorkspace(Meta.MotionDirection.RIGHT),
  "workspace-previous": () => switchWorkspace(Meta.MotionDirection.LEFT),
};
for (let i = 1; i <= 9; i++) {
  SHELL_RUNNERS[`workspace-${i}`] = () => switchToWorkspace(i - 1);
}

function switchWorkspace(direction) {
  const current = global.workspace_manager.get_active_workspace();
  current.get_neighbor(direction).activate(global.get_current_time());
}

function switchToWorkspace(index) {
  const manager = global.workspace_manager;
  if (index < manager.get_n_workspaces())
    manager.get_workspace_by_index(index).activate(global.get_current_time());
}

function withWindow(fn) {
  const window = global.display.focus_window;
  if (window) fn(window);
}

function centerWindow(window) {
  if (window.is_maximized() || window.is_fullscreen()) return;
  const frame = window.get_frame_rect();
  const area = window.get_work_area_current_monitor();
  window.move_frame(
    true, // user_op: treat it like the user moved it
    area.x + Math.round((area.width - frame.width) / 2),
    area.y + Math.round((area.height - frame.height) / 2),
  );
}

function moveWindow(direction) {
  withWindow((window) => {
    if (window.is_on_all_workspaces()) return;
    const current = window.get_workspace();
    const target = current.get_neighbor(direction);
    if (target === current) return;
    window.change_workspace(target);
    // Follow the window there and keep it focused
    target.activate_with_focus(window, global.get_current_time());
  });
}

const TYPE_ICONS = {
  group: "folder-symbolic",
  folder: "system-file-manager-symbolic",
  url: "web-browser-symbolic",
  command: "utilities-terminal-symbolic",
};

function expandHome(path) {
  return path === "~" || path.startsWith("~/")
    ? GLib.get_home_dir() + path.slice(1)
    : path;
}

// Accepts "org.gnome.Nautilus.desktop" or "org.gnome.Nautilus"
function lookupApp(id) {
  const apps = Shell.AppSystem.get_default();
  return apps.lookup_app(id) ?? apps.lookup_app(`${id}.desktop`);
}

export function runAction(node) {
  const context = global.create_app_launch_context(0, -1);

  switch (node.type) {
    case "application": {
      const app = lookupApp(node.value);
      if (!app) throw new Error(`No application found for "${node.value}"`);
      app.activate(); // focus if running, launch if not
      break;
    }
    case "url": {
      const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(node.value);
      const uri = hasScheme ? node.value : `https://${node.value}`;
      Gio.AppInfo.launch_default_for_uri(uri, context);
      break;
    }
    case "folder": {
      const uri = Gio.File.new_for_path(expandHome(node.value)).get_uri();
      Gio.AppInfo.launch_default_for_uri(uri, context);
      break;
    }
    case "command":
      // "command" type runs a command from the users config.json
      // Runs with the Shell's environment, not your terminal's PATH
      Gio.Subprocess.new(
        ["/bin/sh", "-c", node.value],
        Gio.SubprocessFlags.NONE,
      );
      break;
    case "shell":
      SHELL_RUNNERS[node.value]();
      break;
  }
}

export function describe(node) {
  if (node.type === "application") {
    const app = lookupApp(node.value);
    return {
      label: node.label ?? app?.get_name() ?? node.value,
      gicon: app?.get_icon() ?? icon("dialog-warning-symbolic"),
    };
  }
  if (node.type === "shell") {
    const action = SHELL_ACTIONS[node.value];
    return {
      label: node.label ?? action.label,
      gicon: icon(action.icon),
    };
  }
  return {
    label: node.label ?? node.value ?? node.key,
    gicon: icon(TYPE_ICONS[node.type]),
  };
}
