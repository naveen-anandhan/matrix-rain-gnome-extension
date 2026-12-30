# Matrix Rain Live Wallpaper

A lightweight, native **GNOME Shell Wayland** extension that renders authentic animated Matrix green digital rain directly onto the desktop background layer — behind your windows, dock, and desktop icons.

![Matrix Rain Live Wallpaper](screenshot.png)

## Features

- **Native Wayland & X11 background rendering** — attaches directly to `Main.layoutManager._backgroundGroup`, no external window hacks or video loops required.
- **Authentic Matrix aesthetic** — half-width Japanese katakana, digits, and classic symbols with bright white-green leading glyphs, additive radial phosphor halos, 3 parallax depth/speed layers, organic in-trail flicker, and subtle CRT scanlines & vignette.
- **Low overhead** — incremental Cairo trail buffer with clean cell erasure (~1.37 ms/frame at 1920×1080 in GJS).
- **Power & focus friendly** — automatically pauses when the screen is locked or a fullscreen window is active on a monitor.
- **Multi-monitor & HiDPI aware** — adapts automatically to monitor changes and display scaling.
- **Top-bar control menu & Preferences** — quick Pause/Resume, color themes (**Classic Matrix Green**, **Bright Cyber Green**, **Deep Emerald**), speed presets, and live sliders for character size, density, trail fade, glow, scanlines, and FPS.

## Requirements

- **GNOME Shell 50** (tested on Ubuntu 26.04 LTS Wayland).
- **Optional recommended font** for crisp half-width Japanese katakana (Cairo falls back automatically if unavailable):
  - Ubuntu / Debian: `sudo apt install fonts-noto-cjk`
  - Fedora: `sudo dnf install google-noto-sans-cjk-jp-fonts`
  - Arch Linux: `sudo pacman -S noto-fonts-cjk`

## Installation

### Option 1: From a Release ZIP
Download the latest `matrix-rain@naveen-anandhan.github.io.shell-extension.zip` from [Releases](https://github.com/naveen-anandhan/matrix-rain-gnome-extension/releases) and install it with:

```bash
gnome-extensions install --force matrix-rain@naveen-anandhan.github.io.shell-extension.zip
```

Then **log out and log back in** (required on Wayland for GNOME Shell to discover a new extension) and enable it:

```bash
gnome-extensions enable matrix-rain@naveen-anandhan.github.io
```

### Option 2: Build from Source

```bash
git clone https://github.com/naveen-anandhan/matrix-rain-gnome-extension.git
cd matrix-rain-gnome-extension
gnome-extensions pack --extra-source=renderer.js --schema=schemas/org.gnome.shell.extensions.matrix-rain.gschema.xml --force
gnome-extensions install --force matrix-rain@naveen-anandhan.github.io.shell-extension.zip
```

Log out and log back in, then run `gnome-extensions enable matrix-rain@naveen-anandhan.github.io`.

## Settings

Click the glowing **`ﾊ`** button in the top bar for quick controls, or open the full settings window via **Extensions → Matrix Rain Live Wallpaper → Settings** (or `gnome-extensions prefs matrix-rain@naveen-anandhan.github.io`).

| Setting | Default | Description |
| --- | --- | --- |
| Color Theme | Classic Matrix Green | Classic Matrix Green, Bright Cyber Green, or Deep Emerald |
| Character Size | `18` px | Glyph size (`12`–`28` px) |
| Stream Density | `0.92` | Fraction of columns with active rain (`0.30`–`1.00`) |
| Trail Fade Speed | `0.042` | Lower values leave longer trails (`0.025`–`0.140`) |
| Phosphor Head Glow | On | Soft radial green halo behind leading characters |
| CRT Scanlines & Vignette | On | Subtle retro monitor scanlines and edge vignette |
| Frame Rate | `24` FPS | Animation speed (`8`–`45` FPS) |
| Pause on Fullscreen | On | Pauses animation on monitors with fullscreen windows |
| Show Top-Bar Button | On | Toggle the top-bar `ﾊ` menu button |

## Uninstall

```bash
gnome-extensions disable matrix-rain@naveen-anandhan.github.io
gnome-extensions uninstall matrix-rain@naveen-anandhan.github.io
```

## License

Licensed under the **GNU General Public License v3.0 or later** — see [LICENSE](LICENSE).
