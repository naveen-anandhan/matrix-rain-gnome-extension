// SPDX-License-Identifier: GPL-3.0-or-later
// Matrix Rain Live Wallpaper — GNOME Shell extension

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {MatrixRainRenderer} from './renderer.js';

const THEME_LABELS = [
    {id: 'classic', label: 'Classic Matrix Green'},
    {id: 'cyber', label: 'Bright Cyber Green'},
    {id: 'emerald', label: 'Deep Emerald'},
];

const MatrixIndicator = GObject.registerClass(
class MatrixIndicator extends PanelMenu.Button {
    _init(extension) {
        super._init(0.0, 'Matrix Rain Live Wallpaper', false);
        this._extension = extension;

        const label = new St.Label({
            text: 'ﾊ',
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'matrix-indicator-label',
        });
        this.add_child(label);
        this._label = label;

        this._buildMenu();
    }

    _buildMenu() {
        const settings = this._extension._settings;

        this._pauseItem = new PopupMenu.PopupSwitchMenuItem(
            'Live Wallpaper Active',
            !settings.get_boolean('paused')
        );
        this._pauseItem.connect('toggled', (_item, active) => {
            settings.set_boolean('paused', !active);
        });
        this.menu.addMenuItem(this._pauseItem);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this._themeItems = new Map();
        const currentTheme = settings.get_string('theme');
        for (const {id, label} of THEME_LABELS) {
            const item = new PopupMenu.PopupMenuItem(label);
            item.setOrnament(
                id === currentTheme ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE
            );
            item.connect('activate', () => {
                settings.set_string('theme', id);
            });
            this._themeItems.set(id, item);
            this.menu.addMenuItem(item);
        }

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        const speedSub = new PopupMenu.PopupSubMenuMenuItem('Speed');
        this._speedItems = new Map();
        for (const [fps, label] of [[15, 'Slow (15 FPS)'], [24, 'Classic (24 FPS)'], [32, 'Fast (32 FPS)']]) {
            const item = new PopupMenu.PopupMenuItem(label);
            item.connect('activate', () => settings.set_int('fps', fps));
            this._speedItems.set(fps, item);
            speedSub.menu.addMenuItem(item);
        }
        this.menu.addMenuItem(speedSub);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        const prefsItem = new PopupMenu.PopupMenuItem('Settings…');
        prefsItem.connect('activate', () => this._extension.openPreferences());
        this.menu.addMenuItem(prefsItem);

        this.syncState();
    }

    syncState() {
        const settings = this._extension._settings;
        const paused = settings.get_boolean('paused');
        const currentTheme = settings.get_string('theme');
        const currentFps = settings.get_int('fps');

        if (this._pauseItem)
            this._pauseItem.setToggleState(!paused);

        if (this._label)
            this._label.opacity = paused ? 110 : 255;

        for (const [id, item] of this._themeItems.entries()) {
            item.setOrnament(
                id === currentTheme ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE
            );
        }

        for (const [fps, item] of this._speedItems.entries()) {
            item.setOrnament(
                fps === currentFps ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE
            );
        }
    }
});

class MatrixMonitorLayer {
    constructor(monitor, options) {
        this.monitorIndex = monitor.index;
        this.monitor = monitor;
        this.renderer = new MatrixRainRenderer(monitor.width, monitor.height, options);

        this.actor = new St.DrawingArea({
            x: monitor.x,
            y: monitor.y,
            width: monitor.width,
            height: monitor.height,
            reactive: false,
            can_focus: false,
        });

        this._repaintId = this.actor.connect('repaint', area => {
            if (!this.renderer)
                return;
            const [sw, sh] = area.get_surface_size();
            const cr = area.get_context();
            try {
                this.renderer.paintTo(cr, sw, sh);
            } finally {
                cr.$dispose();
            }
        });

        Main.layoutManager._backgroundGroup.add_child(this.actor);
        this.actor.queue_repaint();
    }

    stepAndRepaint() {
        if (!this.renderer)
            return;
        this.renderer.step(true);
        this.actor.queue_repaint();
    }

    destroy() {
        if (this._repaintId && this.actor) {
            this.actor.disconnect(this._repaintId);
            this._repaintId = 0;
        }
        if (this.actor) {
            const parent = this.actor.get_parent();
            if (parent)
                parent.remove_child(this.actor);
            this.actor.destroy();
            this.actor = null;
        }
        if (this.renderer) {
            this.renderer.destroy();
            this.renderer = null;
        }
    }
}

export default class MatrixRainExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._layers = [];
        this._timerId = 0;
        this._signals = [];
        this._settingsSignals = [];
        this._indicator = null;
        this._locked = false;

        this._connectSettings();
        this._updateIndicator();

        if (Main.layoutManager._startingUp) {
            this._startupId = Main.layoutManager.connect('startup-complete', () => {
                Main.layoutManager.disconnect(this._startupId);
                this._startupId = 0;
                this._activate();
            });
        } else {
            this._activate();
        }
    }

    _activate() {
        this._rebuildLayers();
        this._restartTimer();

        this._connectSignal(Main.layoutManager, 'monitors-changed', () => {
            this._rebuildLayers();
        });

        if (Main.screenShield) {
            this._locked = Boolean(Main.screenShield.locked);
            this._connectSignal(Main.screenShield, 'locked-changed', () => {
                this._locked = Boolean(Main.screenShield.locked);
            });
        }
    }

    _connectSignal(obj, signal, callback) {
        const id = obj.connect(signal, callback);
        this._signals.push({obj, id});
    }

    _connectSettings() {
        const rebuildKeys = ['font-size', 'density', 'fade', 'theme', 'glow', 'vignette'];
        for (const key of rebuildKeys) {
            const id = this._settings.connect(`changed::${key}`, () => {
                this._rebuildLayers();
                this._indicator?.syncState();
            });
            this._settingsSignals.push(id);
        }

        const fpsId = this._settings.connect('changed::fps', () => {
            this._restartTimer();
            this._indicator?.syncState();
        });
        this._settingsSignals.push(fpsId);

        const pausedId = this._settings.connect('changed::paused', () => {
            this._restartTimer();
            this._indicator?.syncState();
        });
        this._settingsSignals.push(pausedId);

        const indId = this._settings.connect('changed::show-indicator', () => {
            this._updateIndicator();
        });
        this._settingsSignals.push(indId);
    }

    _readRendererOptions() {
        return {
            fontSize: this._settings.get_int('font-size'),
            density: this._settings.get_double('density'),
            fade: this._settings.get_double('fade'),
            theme: this._settings.get_string('theme'),
            glow: this._settings.get_boolean('glow'),
            vignette: this._settings.get_boolean('vignette'),
        };
    }

    _updateIndicator() {
        const shouldShow = this._settings.get_boolean('show-indicator');
        if (shouldShow && !this._indicator) {
            this._indicator = new MatrixIndicator(this);
            Main.panel.addToStatusArea(this.uuid, this._indicator);
        } else if (!shouldShow && this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
    }

    _destroyLayers() {
        for (const layer of this._layers)
            layer.destroy();
        this._layers = [];
    }

    _rebuildLayers() {
        this._destroyLayers();
        const options = this._readRendererOptions();
        for (const monitor of Main.layoutManager.monitors) {
            this._layers.push(new MatrixMonitorLayer(monitor, options));
        }
    }

    _stopTimer() {
        if (this._timerId) {
            GLib.source_remove(this._timerId);
            this._timerId = 0;
        }
    }

    _restartTimer() {
        this._stopTimer();
        if (this._settings.get_boolean('paused'))
            return;

        const fps = Math.max(8, Math.min(45, this._settings.get_int('fps')));
        const intervalMs = Math.max(16, Math.round(1000 / fps));

        this._timerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT_IDLE, intervalMs, () => {
            if (this._locked)
                return GLib.SOURCE_CONTINUE;

            const pauseFullscreen = this._settings.get_boolean('pause-fullscreen');
            for (const layer of this._layers) {
                const mon = Main.layoutManager.monitors[layer.monitorIndex];
                if (!mon)
                    continue;
                if (pauseFullscreen && mon.inFullscreen)
                    continue;
                layer.stepAndRepaint();
            }
            return GLib.SOURCE_CONTINUE;
        });
    }

    disable() {
        this._stopTimer();

        if (this._startupId) {
            Main.layoutManager.disconnect(this._startupId);
            this._startupId = 0;
        }

        for (const {obj, id} of this._signals)
            obj.disconnect(id);
        this._signals = [];

        if (this._settings) {
            for (const id of this._settingsSignals)
                this._settings.disconnect(id);
        }
        this._settingsSignals = [];

        this._destroyLayers();

        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }

        this._settings = null;
    }
}
