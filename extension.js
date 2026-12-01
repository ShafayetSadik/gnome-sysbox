import GLib from 'gi://GLib';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const NEIGHBOR = 'gtasks@shafayetsadik.github.io';
const BAT = '/sys/class/power_supply/BAT0/';
const INTERVAL = 2;
const ANIM_MS = 150;
const dec = new TextDecoder();

function read(path) {
    try {
        const [ok, bytes] = GLib.file_get_contents(path);
        return ok ? dec.decode(bytes) : null;
    } catch {
        return null;
    }
}

function cpuSample() {
    const f = read('/proc/stat');
    if (!f) return null;
    const v = f.split('\n', 1)[0].trim().split(/\s+/).slice(1, 9).map(Number);
    const total = v.reduce((a, b) => a + b, 0);
    return {idle: v[3] + v[4], total};
}

function watts() {
    let p = Number(read(BAT + 'power_now'));
    if (!p) p = Number(read(BAT + 'current_now')) * Number(read(BAT + 'voltage_now')) / 1e6;
    return p ? `${(p / 1e6).toFixed(1)}W  ` : '';
}

function ram() {
    const f = read('/proc/meminfo');
    if (!f) return '';
    const kb = k => Number(f.match(new RegExp(`^${k}:\\s+(\\d+)`, 'm'))?.[1] ?? 0);
    const tot = kb('MemTotal'), used = tot - kb('MemAvailable');
    const g = x => (x / 1048576).toFixed(1);
    return `RAM ${g(used)}/${g(tot)}G`;
}

export default class SysboxExtension extends Extension {
    enable() {
        this._open = false;
        this._prev = null;

        this._button = new PanelMenu.Button(0.0, 'Sysbox', true);
        const box = new St.BoxLayout();
        this._clip = new St.Bin({clip_to_allocation: true, visible: false, y_align: Clutter.ActorAlign.CENTER});
        this._label = new St.Label({style_class: 'sysbox-label', y_align: Clutter.ActorAlign.CENTER});
        this._clip.set_child(this._label);
        box.add_child(this._clip);
        box.add_child(new St.Icon({icon_name: 'media-playback-stop-symbolic', style_class: 'system-status-icon'}));
        this._button.add_child(box);
        this._button.connect('button-press-event', () => {
            this._toggle();
            return Clutter.EVENT_STOP;
        });

        Main.panel.addToStatusArea(this.uuid, this._button, 0, 'right');
        this._place();
        this._addedId = Main.panel._rightBox.connect('child-added', () => this._place());
    }

    // keep our button immediately left of the gtasks button
    _place() {
        const rb = Main.panel._rightBox;
        const ours = this._button.container;
        const theirs = Main.panel.statusArea[NEIGHBOR]?.container;
        if (!theirs || theirs.get_parent() !== rb) return;
        const kids = rb.get_children();
        if (kids.indexOf(ours) === kids.indexOf(theirs) - 1) return;
        rb.set_child_below_sibling(ours, theirs);
    }

    _toggle() {
        this._open = !this._open;
        this._clip.remove_all_transitions();
        if (this._open) {
            this._prev = cpuSample();
            this._update(true);
            const [, nat] = this._clip.get_preferred_width(-1);
            this._clip.set_width(0);
            this._clip.show();
            this._clip.ease({
                width: nat, duration: ANIM_MS, mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                onComplete: () => this._clip.set_width(-1),
            });
            this._kick = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300, () => {
                this._kick = 0;
                this._update();
                return GLib.SOURCE_REMOVE;
            });
            this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, INTERVAL, () => {
                this._update();
                return GLib.SOURCE_CONTINUE;
            });
        } else {
            this._stop();
            this._clip.ease({
                width: 0, duration: ANIM_MS, mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                onComplete: () => {
                    this._clip.hide();
                    this._clip.set_width(-1);
                },
            });
        }
    }

    _update(placeholder = false) {
        let cpu = '  -';
        const s = cpuSample();
        if (!placeholder && s && this._prev) {
            const dt = s.total - this._prev.total;
            if (dt > 0) cpu = String(Math.round(100 * (1 - (s.idle - this._prev.idle) / dt))).padStart(3);
        }
        if (!placeholder) this._prev = s;
        this._label.text = `${watts()}CPU ${cpu}%  ${ram()}`;
    }

    _stop() {
        if (this._timer) GLib.source_remove(this._timer);
        if (this._kick) GLib.source_remove(this._kick);
        this._timer = this._kick = 0;
    }

    disable() {
        this._stop();
        Main.panel._rightBox.disconnect(this._addedId);
        this._button.destroy();
        this._button = this._clip = this._label = null;
    }
}
