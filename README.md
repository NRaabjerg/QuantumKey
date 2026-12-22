<h1 align="center">
	<img src="quantumkey@stampe.nu/assets/wordmark.svg" alt="QuantumKey" height="64">
</h1>

<p align="center"><b>A Leader Key style launcher for GNOME Shell</b></p>

<p align="center">Open apps, folders, websites and more with the power of keyboard combos.</p>

<p align="center">
	<img src="assets/QuantumKey.gif" alt="QuantumKey" width="80%">
</p>

<p align="center"> Press your QuantumKey and a sequence of keys to launch anything.</p>

<p align="center">
  <a href="https://github.com/NRaabjerg/QuantumKey/releases"><img src="https://img.shields.io/github/v/release/NRaabjerg/QuantumKey?style=flat-square&logo=github&logoColor=F5F5F5&labelColor=21252B&color=7EA1FF" alt="Latest release"></a>
  <a href="https://www.gnome.org"><img src="https://img.shields.io/badge/GNOME_Shell-49--51-7EA1FF?style=flat-square&logo=gnome&logoColor=F5F5F5&labelColor=21252B" alt="GNOME Shell 49–51"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--2.0--or--later-7EA1FF?style=flat-square&labelColor=21252B" alt="License: GPL-2.0-or-later"></a>
  <br>
  <a href="https://extensions.gnome.org/extension/12402/quantumkey/"><img src="https://img.shields.io/badge/Install%20from-extensions.gnome.org-7EA1FF?style=for-the-badge&logo=Gnome&logoColor=F5F5F5&labelColor=21252B" alt="Install from extensions.gnome.org"></a>
</p>

<p align="center">
<a href='https://ko-fi.com/stampemedia' target='_blank'><img height='36' style='border:0px;height:36px;' src='https://storage.ko-fi.com/cdn/kofi5.png?v=6' border='0' alt='Buy Me a Coffee at ko-fi.com' /></a>
</p>

Inspired by [Leader Key](https://github.com/mikker/LeaderKey) by [Mikkel Malmberg](https://github.com/mikker/).\
QuantumKey reads the same `config.json` structure. Just swap macOS app paths with GNOME app IDs.

---

## Install

You can install QuantumKey from [extensions.gnome.org](https://extensions.gnome.org/extension/12402/quantumkey/) to get automatic updates.

Alternatively, search for **QuantumKey** in [Extension Manager](https://flathub.org/apps/com.mattjakeman.ExtensionManager).

<p align="center">
  <a href="https://extensions.gnome.org/extension/12402/quantumkey/"><img src="https://img.shields.io/badge/Install%20from-extensions.gnome.org-7EA1FF?style=for-the-badge&logo=Gnome&logoColor=F5F5F5&labelColor=21252B" alt="Install from extensions.gnome.org"></a>
</p>

### Install manually

Download `quantumkey@stampe.nu.zip` from the [latest release](https://github.com/NRaabjerg/QuantumKey/releases/latest), then run:

```sh
gnome-extensions install --force ~/Downloads/quantumkey@stampe.nu.zip
```

Log out and back in to reload GNOME Shell, then enable QuantumKey in the Extensions app, or run:

```sh
gnome-extensions enable quantumkey@stampe.nu
```

## Your QuantumKey

The default QuantumKey is <kbd>Alt</kbd>+<kbd>Q</kbd>

You can change the shortcut to whatever you want in the extension settings.\
I use <kbd>Super</kbd>+<kbd>␣</kbd> as my QuantumKey.

## Configuration

`~/.config/quantumkey/config.json` is created from `default-config.json` on first run.\
You can edit your config in the extension settings, or by editing the `config.json` directly.

Here's an example:

```json
{
  "type": "group",
  "actions": [
    {
      "key": "o",
      "type": "group",
      "label": "Open app",
      "actions": [
        {
          "key": "f",
          "type": "application",
          "value": "org.gnome.Nautilus.desktop"
        },
        {
          "key": "s",
          "type": "application",
          "value": "org.gnome.Settings.desktop"
        }
      ]
    },
    { "key": "right", "type": "shell", "value": "workspace-next" },
    { "key": "left", "type": "shell", "value": "workspace-previous" }
  ]
}
```

| type          | value                                                                                   | What it does                                                      |
| ------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `application` | Desktop file ID, e.g. `org.gnome.Nautilus.desktop` <br> The `.desktop` suffix is optional. | Opens the app, or focuses it if it's already running.             |
| `folder`      | Folder path, e.g. `~/Documents`                                                         | Opens the folder in your default file manager.                    |
| `url`         | Any URL, e.g. `https://github.com` or `mailto:me@example.com`                           | Opens it in the default app for that link, usually your browser.  |
| `command`     | Shell command, e.g. `notify-send Hello`                                                 | Runs it with `/bin/sh -c` in the background, without a window.    |
| `shell`       | GNOME Shell action, e.g. `show-apps`                                   | Controls GNOME Shell: the overview, windows, workspaces and more. |
| `group`       | No `value`. Has its own `actions` list instead.                                         | Shows the next layer of keys.                                     |

> `label` is optional on every entry. If you leave it out, apps show their own name.

### Example Shortcuts:

- <kbd>QuantumKey</kbd> <kbd>o</kbd> <kbd>c</kbd> → Launch Calendar (`open calendar`)
- <kbd>QuantumKey</kbd> <kbd>f</kbd> <kbd>h</kbd> → Open Home folder (`folder home`)
- <kbd>QuantumKey</kbd> <kbd>s</kbd> <kbd>l</kbd> → Lock screen (`system lock`)

## License

Released under the [GNU General Public License v2.0 or later](LICENSE).

"QuantumKey" and "Stampe Media" are names and brands of the project author. [GPL-2.0-or-later](LICENSE) covers the **code** — it does not grant permission to use these names, or any logos, in a way that implies endorsement by or affiliation with the original author.

---

<p align="center">
  <a href="https://stampe.nu">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://stampe.nu/stampe-media/StampeMedia.svg">
      <img src="https://stampe.nu/stampe-media/StampeMedia-light.svg" alt="Stampe Media" height="18">
    </picture>
  </a>
</p>
