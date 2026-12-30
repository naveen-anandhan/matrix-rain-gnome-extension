// SPDX-License-Identifier: GPL-3.0-or-later
// Matrix Rain Live Wallpaper — Libadwaita preferences

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const THEMES = [
    {id: 'classic', label: 'Classic Matrix Green'},
    {id: 'cyber', label: 'Bright Cyber Green'},
    {id: 'emerald', label: 'Deep Emerald'},
];

export default class MatrixRainPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window.set_default_size(520, 560);

        const page = new Adw.PreferencesPage({
            title: 'Matrix Rain',
            icon_name: 'preferences-desktop-wallpaper-symbolic',
        });
        window.add(page);

        const appearance = new Adw.PreferencesGroup({
            title: 'Appearance',
            description: 'Tune the Matrix digital rain look and phosphor glow.',
        });
        page.add(appearance);

        const themeModel = new Gtk.StringList();
        for (const t of THEMES)
            themeModel.append(t.label);
        const themeRow = new Adw.ComboRow({
            title: 'Color Theme',
            model: themeModel,
        });
        const currentTheme = settings.get_string('theme');
        themeRow.selected = Math.max(0, THEMES.findIndex(t => t.id === currentTheme));
        themeRow.connect('notify::selected', row => {
            const choice = THEMES[row.selected];
            if (choice)
                settings.set_string('theme', choice.id);
        });
        appearance.add(themeRow);

        const fontRow = new Adw.SpinRow({
            title: 'Character Size (px)',
            adjustment: new Gtk.Adjustment({lower: 12, upper: 28, step_increment: 1, page_increment: 2}),
        });
        settings.bind('font-size', fontRow, 'value', Gio.SettingsBindFlags.DEFAULT);
        appearance.add(fontRow);

        const densityRow = new Adw.SpinRow({
            title: 'Stream Density',
            subtitle: 'Fraction of columns with active rain streams',
            digits: 2,
            adjustment: new Gtk.Adjustment({lower: 0.30, upper: 1.00, step_increment: 0.05, page_increment: 0.10}),
        });
        settings.bind('density', densityRow, 'value', Gio.SettingsBindFlags.DEFAULT);
        appearance.add(densityRow);

        const fadeRow = new Adw.SpinRow({
            title: 'Trail Fade Speed',
            subtitle: 'Lower values create longer emerald trails',
            digits: 3,
            adjustment: new Gtk.Adjustment({lower: 0.025, upper: 0.140, step_increment: 0.005, page_increment: 0.015}),
        });
        settings.bind('fade', fadeRow, 'value', Gio.SettingsBindFlags.DEFAULT);
        appearance.add(fadeRow);

        const glowRow = new Adw.SwitchRow({
            title: 'Phosphor Head Glow',
            subtitle: 'Soft green halo around leading characters',
        });
        settings.bind('glow', glowRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        appearance.add(glowRow);

        const vignetteRow = new Adw.SwitchRow({
            title: 'CRT Scanlines & Vignette',
            subtitle: 'Subtle retro monitor texture and dark screen edges',
        });
        settings.bind('vignette', vignetteRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        appearance.add(vignetteRow);

        const behavior = new Adw.PreferencesGroup({
            title: 'Performance & Controls',
        });
        page.add(behavior);

        const fpsRow = new Adw.SpinRow({
            title: 'Animation Frame Rate (FPS)',
            adjustment: new Gtk.Adjustment({lower: 8, upper: 45, step_increment: 1, page_increment: 5}),
        });
        settings.bind('fps', fpsRow, 'value', Gio.SettingsBindFlags.DEFAULT);
        behavior.add(fpsRow);

        const fullscreenRow = new Adw.SwitchRow({
            title: 'Pause on Fullscreen Windows',
            subtitle: 'Saves CPU/GPU while gaming or watching videos',
        });
        settings.bind('pause-fullscreen', fullscreenRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        behavior.add(fullscreenRow);

        const indicatorRow = new Adw.SwitchRow({
            title: 'Show Top-Bar Control Button',
            subtitle: 'Quick toggle, theme picker, and speed menu',
        });
        settings.bind('show-indicator', indicatorRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        behavior.add(indicatorRow);
    }
}
