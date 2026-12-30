// SPDX-License-Identifier: GPL-3.0-or-later
// Matrix Rain Live Wallpaper — Cairo rain renderer

import Cairo from 'cairo';

// Weighted toward iconic half-width katakana with digits and Matrix punctuation
export const MATRIX_CHARS = Array.from(
    'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ' +
    'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ' +
    '01234567890123456789Z:・."=*+-<>¦|'
);

export const THEMES = {
    classic: {
        bg: [0.000, 0.012, 0.004],
        head: [0.92, 1.00, 0.93],
        glow: [0.12, 1.00, 0.42],
        nearHead: [0.45, 1.00, 0.56],
        body: [0.02, 0.96, 0.28],
    },
    cyber: {
        bg: [0.000, 0.018, 0.008],
        head: [0.95, 1.00, 0.97],
        glow: [0.22, 1.00, 0.58],
        nearHead: [0.55, 1.00, 0.72],
        body: [0.04, 1.00, 0.44],
    },
    emerald: {
        bg: [0.000, 0.014, 0.008],
        head: [0.80, 1.00, 0.88],
        glow: [0.04, 0.86, 0.44],
        nearHead: [0.28, 0.94, 0.54],
        body: [0.00, 0.76, 0.34],
    },
};

function randomChar() {
    return MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)];
}

export class MatrixRainRenderer {
    constructor(width, height, options = {}) {
        this.width = Math.max(1, Math.floor(width));
        this.height = Math.max(1, Math.floor(height));

        this.fontSize = Math.max(10, Math.min(36, options.fontSize ?? 18));
        this.density = Math.max(0.2, Math.min(1.0, options.density ?? 0.92));
        this.fade = Math.max(0.025, Math.min(0.18, options.fade ?? 0.042));
        this.glowEnabled = options.glow ?? true;
        this.vignetteEnabled = options.vignette ?? true;
        this.themeName = options.theme in THEMES ? options.theme : 'classic';
        this.theme = THEMES[this.themeName];

        this.cellWidth = Math.max(8, Math.round(this.fontSize * 0.94));
        this.cellHeight = Math.max(10, Math.round(this.fontSize * 1.12));
        this.cols = Math.max(1, Math.ceil(this.width / this.cellWidth));
        this.rows = Math.max(1, Math.ceil(this.height / this.cellHeight));

        this._surface = new Cairo.ImageSurface(Cairo.Format.RGB24, this.width, this.height);
        this._cr = new Cairo.Context(this._surface);
        this._configureFont();

        this._glowSize = Math.ceil(this.fontSize * 3.1);
        this._glowSurface = this._buildGlowSurface();
        this._vignetteSurface = this._buildVignetteSurface();

        this._clearBackground();
        this._columns = [];
        this._initColumns();

        // Pre-warm so the screen opens lushly populated from frame 1
        const warmupTicks = Math.max(120, Math.floor(this.rows * 2.2));
        for (let i = 0; i < warmupTicks; i++)
            this.step(false);
    }

    _configureFont() {
        this._cr.selectFontFace(
            'Noto Sans Mono CJK JP',
            Cairo.FontSlant.NORMAL,
            Cairo.FontWeight.BOLD
        );
        this._cr.setFontSize(this.fontSize);
    }

    _buildGlowSurface() {
        const size = this._glowSize;
        const half = size / 2;
        const surf = new Cairo.ImageSurface(Cairo.Format.ARGB32, size, size);
        const cr = new Cairo.Context(surf);
        const pat = new Cairo.RadialGradient(half, half, this.fontSize * 0.06, half, half, half);
        const [gr, gg, gb] = this.theme.glow;
        pat.addColorStopRGBA(0.0, gr, gg, gb, 0.52);
        pat.addColorStopRGBA(0.35, gr, gg, gb, 0.22);
        pat.addColorStopRGBA(0.70, gr, gg, gb, 0.05);
        pat.addColorStopRGBA(1.0, gr, gg, gb, 0.0);
        cr.setSource(pat);
        cr.paint();
        cr.$dispose();
        return surf;
    }

    _buildVignetteSurface() {
        const surf = new Cairo.ImageSurface(Cairo.Format.ARGB32, this.width, this.height);
        const cr = new Cairo.Context(surf);

        // Delicate CRT horizontal scanlines
        cr.setSourceRGBA(0, 0, 0, 0.14);
        for (let y = 0; y < this.height; y += 3)
            cr.rectangle(0, y, this.width, 1);
        cr.fill();

        // Soft edge vignette so the center glows and edges stay grounded
        const cx = this.width / 2;
        const cy = this.height / 2;
        const innerR = Math.min(this.width, this.height) * 0.36;
        const outerR = Math.hypot(cx, cy) * 1.06;
        const vig = new Cairo.RadialGradient(cx, cy, innerR, cx, cy, outerR);
        vig.addColorStopRGBA(0.0, 0, 0, 0, 0.0);
        vig.addColorStopRGBA(0.72, 0, 0, 0, 0.16);
        vig.addColorStopRGBA(1.0, 0, 0, 0, 0.48);
        cr.setSource(vig);
        cr.paint();

        cr.$dispose();
        return surf;
    }

    _clearBackground() {
        const [r, g, b] = this.theme.bg;
        this._cr.setSourceRGB(r, g, b);
        this._cr.paint();
    }

    _makeColumnState(colIndex, stagger) {
        const tierRoll = Math.random();
        let depth, speedMin, speedMax;
        if (tierRoll < 0.28) {
            depth = 0.56;
            speedMin = 0.28;
            speedMax = 0.52;
        } else if (tierRoll < 0.62) {
            depth = 0.78;
            speedMin = 0.46;
            speedMax = 0.85;
        } else {
            depth = 1.0;
            speedMin = 0.70;
            speedMax = 1.25;
        }

        const tailLen = Math.round(14 + Math.random() * 26 * depth);
        const startRow = stagger
            ? Math.floor(Math.random() * (this.rows + tailLen)) - tailLen
            : -Math.floor(Math.random() * Math.max(8, Math.floor(this.rows * 0.45))) - 1;

        return {
            colIndex,
            depth,
            speed: speedMin + Math.random() * (speedMax - speedMin),
            acc: Math.random(),
            head: startRow,
            prevChar: randomChar(),
            tailLen,
            active: Math.random() < this.density,
            cooldown: stagger ? 0 : Math.floor(Math.random() * 14),
            trailChars: new Map(),
        };
    }

    _initColumns() {
        this._columns = [];
        for (let c = 0; c < this.cols; c++)
            this._columns.push(this._makeColumnState(c, true));
    }

    _drawCellText(x, y, ch, r, g, b, clearFirst = true) {
        const cr = this._cr;
        if (clearFirst) {
            const [br, bg, bb] = this.theme.bg;
            cr.setSourceRGB(br, bg, bb);
            cr.rectangle(x, y - this.fontSize + 1, this.cellWidth, this.cellHeight);
            cr.fill();
        }
        cr.setSourceRGB(r, g, b);
        cr.moveTo(x, y);
        cr.showText(ch);
    }

    _eraseCell(x, y) {
        const [br, bg, bb] = this.theme.bg;
        this._cr.setSourceRGB(br, bg, bb);
        this._cr.rectangle(x, y - this.fontSize, this.cellWidth, this.cellHeight + 1);
        this._cr.fill();
    }

    _baselineY(row) {
        return Math.round(row * this.cellHeight + this.fontSize);
    }

    step(allowFlicker = true) {
        const cr = this._cr;
        const [br, bg, bb] = this.theme.bg;
        const [hr, hg, hb] = this.theme.head;
        const [nr, ng, nb] = this.theme.nearHead;
        const [tr, tg, tb] = this.theme.body;

        cr.setSourceRGBA(br, bg, bb, this.fade);
        cr.paint();

        const eraseMargin = Math.ceil(1.6 / this.fade) + 12;

        for (let c = 0; c < this.cols; c++) {
            const col = this._columns[c];
            const x = c * this.cellWidth;

            if (!col.active) {
                col.cooldown--;
                if (col.cooldown <= 0) {
                    const next = this._makeColumnState(c, false);
                    next.active = Math.random() < this.density;
                    next.cooldown = next.active ? 0 : 6 + Math.floor(Math.random() * 20);
                    this._columns[c] = next;
                }
                continue;
            }

            col.acc += col.speed;
            if (col.acc < 1.0) {
                if (allowFlicker && Math.random() < 0.06 && col.trailChars.size > 0) {
                    const offset = 1 + Math.floor(Math.random() * Math.min(col.tailLen, 16));
                    const fRow = col.head - offset;
                    if (fRow >= 0 && fRow < this.rows && col.trailChars.has(fRow)) {
                        const ageFactor = Math.max(0.28, 1 - offset / (col.tailLen + 6));
                        const ch = randomChar();
                        col.trailChars.set(fRow, ch);
                        this._drawCellText(
                            x,
                            this._baselineY(fRow),
                            ch,
                            tr * col.depth * ageFactor,
                            tg * col.depth * ageFactor,
                            tb * col.depth * ageFactor,
                            true
                        );
                    }
                }
                continue;
            }

            const steps = Math.min(2, Math.floor(col.acc));
            col.acc -= steps;

            for (let s = 0; s < steps; s++) {
                const oldHead = col.head;
                col.head++;

                if (oldHead >= 0 && oldHead < this.rows) {
                    const isHero = col.depth >= 0.9;
                    const crCol = isHero ? nr : tr * col.depth;
                    const cgCol = isHero ? ng : tg * col.depth;
                    const cbCol = isHero ? nb : tb * col.depth;
                    this._drawCellText(x, this._baselineY(oldHead), col.prevChar, crCol, cgCol, cbCol, true);
                }

                if (col.head >= 0 && col.head < this.rows) {
                    const y = this._baselineY(col.head);
                    const ch = randomChar();
                    col.prevChar = ch;
                    col.trailChars.set(col.head, ch);

                    const k = 0.58 + 0.42 * col.depth;
                    this._drawCellText(x, y, ch, hr * k, hg * k, hb * k, true);
                }

                if (allowFlicker && Math.random() < 0.25) {
                    const offset = 2 + Math.floor(Math.random() * Math.min(col.tailLen, 18));
                    const mRow = col.head - offset;
                    if (mRow >= 0 && mRow < this.rows && col.trailChars.has(mRow)) {
                        const ageFactor = Math.max(0.28, 1 - offset / (col.tailLen + 6));
                        const mCh = randomChar();
                        col.trailChars.set(mRow, mCh);
                        this._drawCellText(
                            x,
                            this._baselineY(mRow),
                            mCh,
                            tr * col.depth * ageFactor,
                            tg * col.depth * ageFactor,
                            tb * col.depth * ageFactor,
                            true
                        );
                    }
                }

                const eraseRow = col.head - col.tailLen - eraseMargin;
                if (eraseRow >= 0 && eraseRow < this.rows) {
                    this._eraseCell(x, this._baselineY(eraseRow));
                    col.trailChars.delete(eraseRow);
                }

                if (col.head - col.tailLen > this.rows + 6) {
                    const next = this._makeColumnState(c, false);
                    next.active = Math.random() < this.density;
                    next.cooldown = next.active ? Math.floor(Math.random() * 8) : 6 + Math.floor(Math.random() * 18);
                    this._columns[c] = next;
                    break;
                }
            }
        }
    }

    paintTo(targetCr, targetWidth = this.width, targetHeight = this.height) {
        if (targetWidth <= 0 || targetHeight <= 0 || !this._surface)
            return;
        targetCr.save();
        if (targetWidth !== this.width || targetHeight !== this.height)
            targetCr.scale(targetWidth / this.width, targetHeight / this.height);

        targetCr.setSourceSurface(this._surface, 0, 0);
        targetCr.paint();

        if (this.glowEnabled && this._glowSurface) {
            const halfGlow = this._glowSize / 2;
            targetCr.setOperator(Cairo.Operator.ADD);
            for (let c = 0; c < this.cols; c++) {
                const col = this._columns[c];
                if (!col.active || col.depth < 0.72)
                    continue;
                if (col.head < 0 || col.head >= this.rows)
                    continue;

                const cx = c * this.cellWidth + this.cellWidth * 0.44;
                const cy = this._baselineY(col.head) - this.fontSize * 0.38;
                const gx = Math.round(cx - halfGlow);
                const gy = Math.round(cy - halfGlow);
                targetCr.setSourceSurface(this._glowSurface, gx, gy);
                targetCr.rectangle(gx, gy, this._glowSize, this._glowSize);
                targetCr.fill();
            }
            targetCr.setOperator(Cairo.Operator.OVER);
        }

        if (this.vignetteEnabled && this._vignetteSurface) {
            targetCr.setSourceSurface(this._vignetteSurface, 0, 0);
            targetCr.paint();
        }

        targetCr.restore();
    }

    writePNG(path) {
        const out = new Cairo.ImageSurface(Cairo.Format.RGB24, this.width, this.height);
        const cr = new Cairo.Context(out);
        this.paintTo(cr, this.width, this.height);
        cr.$dispose();
        out.writeToPNG(path);
        out.finish();
    }

    destroy() {
        if (this._cr) {
            this._cr.$dispose();
            this._cr = null;
        }
        if (this._surface) {
            this._surface.finish();
            this._surface = null;
        }
        if (this._glowSurface) {
            this._glowSurface.finish();
            this._glowSurface = null;
        }
        if (this._vignetteSurface) {
            this._vignetteSurface.finish();
            this._vignetteSurface = null;
        }
    }
}
