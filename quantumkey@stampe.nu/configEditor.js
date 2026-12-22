// A GUI for config.json, shown in the prefs window
// Loads as a JS object, edits that object, and saves on change

import Adw from "gi://Adw";
import Gdk from "gi://Gdk";
import Gio from "gi://Gio";
import GLib from "gi://GLib";
import GObject from "gi://GObject";
import Gtk from "gi://Gtk";

import { loadConfig, saveConfig } from "./config.js";
import { icon } from "./icons.js";
import { SHELL_ACTIONS } from "./shellActions.js";
import { keyIcon, keyvalNames, normalizeKey } from "./keyNames.js";

const TYPES = {
  application: {
    title: "Application",
    icon: "application-x-executable-symbolic",
  },
  url: { title: "URL", icon: "web-browser-symbolic" },
  folder: { title: "Folder", icon: "system-file-manager-symbolic" },
  command: { title: "Command", icon: "utilities-terminal-symbolic" },
  shell: { title: "GNOME Shell", icon: "focus-windows-symbolic" },
  group: { title: "Group", icon: "folder-symbolic" },
};

// Installed apps, by desktop file ID ("org.gnome.Nautilus.desktop").
let apps = null;
function installedApps() {
  apps ??= new Map(
    Gio.AppInfo.get_all()
      .filter((app) => app.should_show())
      .sort((a, b) => a.get_display_name().localeCompare(b.get_display_name()))
      .map((app) => [app.get_id(), app]),
  );
  return apps;
}

// Key badge icon for named keys
function keyBadge(key) {
  const iconName = keyIcon(key);
  return iconName
    ? new Gtk.Image({ gicon: icon(iconName) })
    : new Gtk.Label({
        label: normalizeKey(key),
        width_chars: 2,
        css_classes: ["monospace", "heading"],
      });
}

function findApp(id) {
  return (
    installedApps().get(id) ?? installedApps().get(`${id}.desktop`) ?? null
  );
}

const DRAG_MARKER = "quantumkey-entry";
let dragging = null;

export class ConfigEditor {
  constructor(window, extensionPath) {
    this._window = window;
    this._extensionPath = extensionPath;
    this._root = null;

    // Shown when config.json can't be loaded
    this.errorGroup = new Adw.PreferencesGroup({
      title: "Config problem",
      description: "Fix config.json in a text editor, then press Reload.",
      visible: false,
    });
    this._errorRow = new Adw.ActionRow({
      use_markup: false,
      css_classes: ["error"],
    });
    this.errorGroup.add(this._errorRow);

    this._rootView = new GroupView(this, "Actions");
    this.actionsGroup = this._rootView.widget;
  }

  async reload() {
    while (this._window.pop_subpage());

    try {
      this._root = await loadConfig(this._extensionPath);
    } catch (e) {
      this._root = null;
      this._errorRow.title = e.message;
      this.errorGroup.visible = true;
      this.actionsGroup.visible = false;
      return;
    }
    this.errorGroup.visible = false;
    this.actionsGroup.visible = true;
    this._rootView.setGroup(this._root);
  }

  save() {
    try {
      saveConfig(this._root);
    } catch (e) {
      this._window.add_toast(
        new Adw.Toast({ title: `Not saved: ${e.message}`, use_markup: false }),
      );
    }
  }

  // Group subpage
  openGroup(node, parentView) {
    const view = new GroupView(this, "Actions");
    view.setGroup(node);

    const page = new Adw.PreferencesPage();
    page.add(view.widget);
    const toolbar = new Adw.ToolbarView({ content: page });
    toolbar.add_top_bar(new Adw.HeaderBar());

    const navPage = new Adw.NavigationPage({
      title: node.label ?? node.key,
      child: toolbar,
    });
    navPage.connect("hidden", () => parentView.refresh());
    this._window.push_subpage(navPage);
  }
}

class GroupView {
  constructor(editor, title) {
    this._editor = editor;
    this._group = null;
    this._rows = [];

    this.widget = new Adw.PreferencesGroup({ title });

    // + button menu - "qk.add" with type as parameter "qk.add::url"
    const menu = new Gio.Menu();
    for (const [type, info] of Object.entries(TYPES))
      menu.append(info.title, `qk.add::${type}`);

    const addAction = new Gio.SimpleAction({
      name: "add",
      parameter_type: new GLib.VariantType("s"),
    });
    addAction.connect("activate", (_action, param) =>
      this._add(param.unpack()),
    );
    const actionGroup = new Gio.SimpleActionGroup();
    actionGroup.add_action(addAction);

    const addButton = new Gtk.MenuButton({
      icon_name: "list-add-symbolic",
      tooltip_text: "Add",
      menu_model: menu,
      valign: Gtk.Align.CENTER,
      css_classes: ["flat"],
    });
    addButton.insert_action_group("qk", actionGroup);
    this.widget.header_suffix = addButton;
  }

  setGroup(group) {
    this._group = group;
    this.refresh();
  }

  refresh() {
    for (const row of this._rows) this.widget.remove(row);
    this._rows = [];
    this._badgeWidths = new Gtk.SizeGroup({
      mode: Gtk.SizeGroupMode.HORIZONTAL,
    });

    const rows = this._group.actions.length
      ? this._group.actions.map((node) => this._makeRow(node))
      : [
          new Adw.ActionRow({
            title: "Nothing here yet. Use + to add an action.",
            css_classes: ["dim-label"],
          }),
        ];
    for (const row of rows) {
      this.widget.add(row);
      this._rows.push(row);
    }
  }

  _makeRow(node) {
    const app = node.type === "application" ? findApp(node.value) : null;
    const shellAction =
      node.type === "shell" ? SHELL_ACTIONS[node.value] : null;

    const row = new Adw.ActionRow({
      title:
        node.label ??
        app?.get_display_name() ??
        shellAction?.label ??
        node.value ??
        node.key,
      subtitle:
        node.type === "group"
          ? `Group · ${node.actions.length} actions`
          : `${TYPES[node.type].title} · ${node.value}`,
      use_markup: false,
      activatable: true,
    });

    this._makeDraggable(row, node);

    const badge = keyBadge(node.key);
    this._badgeWidths.add_widget(badge);
    row.add_prefix(badge);
    row.add_prefix(
      new Gtk.Image({
        gicon:
          app?.get_icon() ?? icon(shellAction?.icon ?? TYPES[node.type].icon),
      }),
    );

    const editButton = new Gtk.Button({
      icon_name: "document-edit-symbolic",
      tooltip_text: "Edit",
      valign: Gtk.Align.CENTER,
      css_classes: ["flat"],
    });
    editButton.connect("clicked", () => this._edit(node));
    row.add_suffix(editButton);

    const deleteButton = new Gtk.Button({
      icon_name: "user-trash-symbolic",
      tooltip_text: "Delete",
      valign: Gtk.Align.CENTER,
      css_classes: ["flat"],
    });
    deleteButton.connect("clicked", () => this._delete(node));
    row.add_suffix(deleteButton);

    // Clicking a group opens it - clicking any other entry edits it
    if (node.type === "group") {
      row.add_suffix(new Gtk.Image({ icon_name: "go-next-symbolic" }));
      row.connect("activated", () => this._editor.openGroup(node, this));
    } else {
      row.connect("activated", () => this._edit(node));
    }
    return row;
  }

  // Drag handle to move an entry
  _makeDraggable(row, node) {
    const handle = new Gtk.Image({
      icon_name: "list-drag-handle-symbolic",
      tooltip_text: "Drag to reorder",
      css_classes: ["dim-label"],
    });
    row.add_prefix(handle);

    const source = new Gtk.DragSource({ actions: Gdk.DragAction.MOVE });
    source.connect("prepare", () => {
      dragging = { view: this, node };
      return Gdk.ContentProvider.new_for_value(DRAG_MARKER);
    });
    source.connect("drag-begin", (_source, drag) => {
      const icon = Gtk.DragIcon.get_for_drag(drag);
      icon.child = new Gtk.Picture({
        paintable: new Gtk.WidgetPaintable({ widget: row }),
        width_request: row.get_width(),
        height_request: row.get_height(),
      });
    });
    source.connect("drag-end", () => {
      dragging = null;
    });
    handle.add_controller(source);

    const target = Gtk.DropTarget.new(GObject.TYPE_STRING, Gdk.DragAction.MOVE);
    target.connect("drop", (_target, value) => {
      if (value !== DRAG_MARKER || dragging?.view !== this) return false;
      this._move(dragging.node, this._group.actions.indexOf(node));
      return true;
    });
    row.add_controller(target);
  }

  _move(node, toIndex) {
    const actions = this._group.actions;
    const fromIndex = actions.indexOf(node);
    if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return;
    actions.splice(fromIndex, 1);
    actions.splice(toIndex, 0, node);
    this._changed();
  }

  _add(type) {
    editEntryDialog(this.widget, this._group, null, type, (newNode) => {
      this._group.actions.push(newNode);
      this._changed();
    });
  }

  _edit(node) {
    editEntryDialog(this.widget, this._group, node, node.type, (newNode) => {
      const index = this._group.actions.indexOf(node);
      this._group.actions[index] = newNode;
      this._changed();
    });
  }

  _delete(node) {
    const remove = () => {
      this._group.actions.splice(this._group.actions.indexOf(node), 1);
      this._changed();
    };

    // Only ask when real work would be lost
    if (node.type !== "group" || node.actions.length === 0) {
      remove();
      return;
    }
    const dialog = new Adw.AlertDialog({
      heading: "Delete group?",
      body: `"${node.label ?? node.key}" and the ${node.actions.length} actions in it will be deleted.`,
    });
    dialog.add_response("cancel", "Cancel");
    dialog.add_response("delete", "Delete");
    dialog.set_response_appearance(
      "delete",
      Adw.ResponseAppearance.DESTRUCTIVE,
    );
    dialog.connect("response", (_dialog, response) => {
      if (response === "delete") remove();
    });
    dialog.present(this.widget);
  }

  _changed() {
    this._editor.save();
    this.refresh();
  }
}

// Dialog for adding or editing an entry
function editEntryDialog(parent, group, node, type, onSave) {
  const usedKeys = group.actions
    .filter((a) => a !== node)
    .map((a) => normalizeKey(a.key));

  const dialog = new Adw.AlertDialog({
    heading: `${node ? "Edit" : "New"} ${TYPES[type].title}`,
    default_response: "save",
    close_response: "cancel",
  });
  dialog.add_response("cancel", "Cancel");
  dialog.add_response("save", node ? "Save" : "Add");
  dialog.set_response_appearance("save", Adw.ResponseAppearance.SUGGESTED);

  const list = new Gtk.ListBox({
    selection_mode: Gtk.SelectionMode.NONE,
    css_classes: ["boxed-list"],
  });
  dialog.extra_child = list;

  const keyInputRow = keyInput(dialog, node?.key ?? "", usedKeys);
  list.append(keyInputRow.row);

  const value = valueInput(type, node?.value ?? "");
  if (value) list.append(value.row);

  const labelRow = new Adw.EntryRow({
    title: "Label (optional)",
    text: node?.label ?? "",
  });
  list.append(labelRow);

  // Save button disabled until the entry is valid
  const validate = () => {
    const keyOk = keyInputRow.get() !== "";
    dialog.set_response_enabled(
      "save",
      keyOk && (!value || value.get() !== ""),
    );
  };
  keyInputRow.onChange(validate);
  value?.onChange(validate);
  validate();

  dialog.connect("response", (_dialog, response) => {
    if (response !== "save") return;
    const result = { key: keyInputRow.get(), type };
    if (value) result.value = value.get();
    if (labelRow.text.trim()) result.label = labelRow.text.trim();
    if (type === "group") result.actions = node?.actions ?? [];
    onSave(result);
  });

  dialog.present(parent);
}

// Key input
function keyInput(dialog, initial, usedKeys) {
  let key = initial;
  let listening = false;
  let changed = () => {};

  const row = new Adw.ActionRow({
    title: "Key",
    activatable: true,
    use_markup: false,
  });
  const slot = new Adw.Bin();
  row.add_suffix(slot);

  const show = (problem = null) => {
    if (listening)
      slot.child = new Gtk.Label({
        label: "Press a key",
        css_classes: ["dim-label"],
      });
    else if (key) slot.child = keyBadge(key);
    else slot.child = new Gtk.Image({ icon_name: "document-edit-symbolic" });
    row.subtitle = problem ?? (listening ? "Esc to cancel" : "");
    if (problem) row.add_css_class("error");
    else row.remove_css_class("error");
  };
  const stopListening = () => {
    listening = false;
    show();
  };

  row.connect("activated", () => {
    listening = true;
    show();
  });

  // Stop listening on focus move
  const focus = new Gtk.EventControllerFocus();
  focus.connect("leave", () => {
    if (listening) stopListening();
  });
  row.add_controller(focus);

  // Key Capture
  const keys = new Gtk.EventControllerKey({
    propagation_phase: Gtk.PropagationPhase.CAPTURE,
  });
  keys.connect("key-pressed", (_controller, keyval, _keycode, state) => {
    if (!listening) return Gdk.EVENT_PROPAGATE;
    if (keyval === Gdk.KEY_Escape) {
      stopListening();
      return Gdk.EVENT_STOP;
    }
    if (MODIFIER_KEYS.has(keyval)) return Gdk.EVENT_STOP; // wait for the real key

    const pressed = keyFromPress(keyval, state);
    if (pressed.problem) {
      show(pressed.problem);
    } else if (usedKeys.includes(normalizeKey(pressed.key))) {
      show("This key is already used in this group");
    } else {
      key = pressed.key;
      stopListening();
      changed();
    }
    return Gdk.EVENT_STOP;
  });
  dialog.add_controller(keys);

  show();
  return {
    row,
    get: () => key,
    onChange: (cb) => {
      changed = cb;
    },
  };
}

// Key code -> key name
const NAMED_KEYS = keyvalNames(Gdk);

// Keep listening for real key
const MODIFIER_KEYS = new Set(
  [
    "Shift_L",
    "Shift_R",
    "Control_L",
    "Control_R",
    "Alt_L",
    "Alt_R",
    "Meta_L",
    "Meta_R",
    "Super_L",
    "Super_R",
    "Hyper_L",
    "Hyper_R",
    "ISO_Level3_Shift",
    "ISO_Level5_Shift",
    "Caps_Lock",
    "Num_Lock",
  ]
    .map((name) => Gdk[`KEY_${name}`])
    .filter((keyval) => keyval !== undefined),
);

// Key press -> config key
function keyFromPress(keyval, state) {
  const mods =
    state &
    Gtk.accelerator_get_default_mod_mask() &
    ~Gdk.ModifierType.SHIFT_MASK;
  if (mods) return { problem: "Single key only" };
  if (keyval === Gdk.KEY_BackSpace) return { problem: "Backspace is reserved" };

  const named = NAMED_KEYS.get(keyval);
  if (named) return { key: named };

  // Skip control characters. space is handled as a named key
  const code = Gdk.keyval_to_unicode(keyval);
  if (code > 32) return { key: String.fromCodePoint(code) };
  return { problem: "This key can't be used" };
}

// Type-specific input
function valueInput(type, initial) {
  switch (type) {
    case "application":
      return appInput(initial);
    case "folder":
      return folderInput(initial);
    case "url":
      return textInput("URL", initial);
    case "command":
      return textInput("Command", initial);
    case "shell":
      return shellInput(initial);
    default:
      return null;
  }
}

function textInput(title, initial) {
  const row = new Adw.EntryRow({ title, text: initial });
  return {
    row,
    get: () => row.text.trim(),
    onChange: (cb) => row.connect("changed", cb),
  };
}

function folderInput(initial) {
  const input = textInput("Folder", initial);

  const button = new Gtk.Button({
    icon_name: "folder-open-symbolic",
    tooltip_text: "Choose folder",
    valign: Gtk.Align.CENTER,
    css_classes: ["flat"],
  });
  button.connect("clicked", () => {
    const chooser = new Gtk.FileDialog({ title: "Choose Folder" });
    chooser.select_folder(input.row.get_root(), null, (_chooser, result) => {
      let file;
      try {
        file = chooser.select_folder_finish(result);
      } catch {
        return; // cancelled
      }
      // Store paths under home folder as ~/... so config is portable
      const home = GLib.get_home_dir();
      const path = file.get_path();
      input.row.text =
        path === home || path.startsWith(`${home}/`)
          ? `~${path.slice(home.length)}`
          : path;
    });
  });
  input.row.add_suffix(button);
  return input;
}

// Dropdown of SHELL_ACTIONS
function shellInput(initial) {
  const ids = Object.keys(SHELL_ACTIONS);
  const selected = ids.indexOf(initial);

  const row = new Adw.ComboRow({
    title: "Action",
    model: Gtk.StringList.new(ids.map((id) => SHELL_ACTIONS[id].label)),
    enable_search: true,
    expression: Gtk.PropertyExpression.new(
      Gtk.StringObject.$gtype,
      null,
      "string",
    ),
    selected: selected < 0 ? Gtk.INVALID_LIST_POSITION : selected,
  });
  return {
    row,
    get: () => ids[row.selected] ?? "",
    onChange: (cb) => row.connect("notify::selected", cb),
  };
}

function appInput(initial) {
  const ids = [...installedApps().keys()];
  const names = [...installedApps().values()].map((app) =>
    app.get_display_name(),
  );

  let selected = ids.findIndex(
    (id) => id === initial || id === `${initial}.desktop`,
  );
  if (initial && selected < 0) {
    // Keep entries for apps that aren't installed (yet)
    ids.unshift(initial);
    names.unshift(`${initial} (not installed)`);
    selected = 0;
  }

  const row = new Adw.ComboRow({
    title: "Application",
    model: Gtk.StringList.new(names),
    enable_search: true,
    expression: Gtk.PropertyExpression.new(
      Gtk.StringObject.$gtype,
      null,
      "string",
    ),
    selected: selected < 0 ? Gtk.INVALID_LIST_POSITION : selected,
  });
  return {
    row,
    get: () => ids[row.selected] ?? "",
    onChange: (cb) => row.connect("notify::selected", cb),
  };
}
