// The values allowed for "type": "shell"
// Mirrors SHELL_RUNNERS in actions.js

// prettier-ignore
export const SHELL_ACTIONS = {
  // Shell UI
  "show-apps": { label: "Show apps", icon: "view-app-grid-symbolic" },
  "overview": { label: "Activities overview", icon: "focus-windows-symbolic" },
  "quick-settings": { label: "Quick settings", icon: "emblem-system-symbolic" },
  "notifications": { label: "Notifications and calendar", icon: "preferences-system-notifications-symbolic" },
  "screenshot": { label: "Screenshot", icon: "camera-photo-symbolic" },
  "run-dialog": { label: "Run a command", icon: "system-run-symbolic" },

  // Focused window
  "window-close": { label: "Close window", icon: "window-close-symbolic" },
  "window-minimize": { label: "Minimize window", icon: "window-minimize-symbolic" },
  "window-maximize": { label: "Maximize or restore window", icon: "window-maximize-symbolic" },
  "window-fullscreen": { label: "Toggle fullscreen", icon: "view-fullscreen-symbolic" },
  "window-always-on-top": { label: "Toggle always on top", icon: "view-pin-symbolic" },
  "window-center": { label: "Center window", icon: "format-justify-center-symbolic" },
  "move-window-next": { label: "Move window to next workspace", icon: "go-last-symbolic" },
  "move-window-previous": { label: "Move window to previous workspace", icon: "go-first-symbolic" },

  // Session
  "lock-screen": { label: "Lock screen", icon: "system-lock-screen-symbolic" },
  "suspend": { label: "Suspend", icon: "qk-suspend-symbolic" },
  "restart": { label: "Restart…", icon: "system-reboot-symbolic" },
  "power-off": { label: "Power off…", icon: "system-shutdown-symbolic" },
  "log-out": { label: "Log out…", icon: "system-log-out-symbolic" },
  "switch-user": { label: "Switch user", icon: "system-switch-user-symbolic" },

  // QuantumKey
  "quantumkey-settings": { label: "QuantumKey settings", icon: "preferences-system-symbolic" },

  // Workspaces
  "workspace-next": { label: "Next workspace", icon: "go-next-symbolic" },
  "workspace-previous": { label: "Previous workspace", icon: "go-previous-symbolic" },
};
for (let i = 1; i <= 9; i++) {
  SHELL_ACTIONS[`workspace-${i}`] = { label: `Workspace ${i}`, icon: "view-grid-symbolic" };
}
