import { useEffect, useRef } from 'react';
import './AsciiField.css';

// The page background: a slow noise field rendered as ASCII characters. It is drawn only in the
// margins outside the frame, so the reading column stays clean, and it lights up near the cursor.
const RAMP = ' .:-=+*#%@';
const FONT = '12px "Geist Mono", ui-monospace, monospace';
const ROW_PX = 16;
const GAP_PX = 12; // keeps the characters off the frame rules
const MIN_COLS = 2; // margins narrower than this draw nothing
const FRAME_MS = 50; // 20 fps is plenty for a slow drift and reads like a terminal redraw
const DRIFT = 0.35; // noise units per second
const PARALLAX = 0.35; // the field moves at this fraction of the page's scroll
const GLOW_PX = 200;
const BASE_ALPHA = 0.38;

// Random values on a 256×256 lattice, looked up rather than hashed with Math.sin: the field samples
// eight of them per character, 20 times a second. Seeded (mulberry32) so the field is the same
// on every load; it repeats only after 256 noise units, far beyond anything on screen.
const lattice = new Float32Array(256 * 256);
for (let i = 0, a = 0x2f6b1d; i < lattice.length; i++) {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    lattice[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function hash(x, y) {
    return lattice[(x & 255) | ((y & 255) << 8)];
}

// 2D value noise in [0, 1]: random values on an integer lattice, smoothly interpolated between them.
function valueNoise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1);
    const d = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function smoothstep(e0, e1, x) {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
}

function readTheme() {
    const style = getComputedStyle(document.documentElement);
    return {
        ink: style.getPropertyValue('--text-secondary').trim(),
        glow: style.getPropertyValue('--primary').trim(),
        frame: parseFloat(style.getPropertyValue('--frame')) || 1240,
    };
}

export default function AsciiField() {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let theme = readTheme();
        let layout = null; // null while the margins are too narrow to draw in
        let pointer = null;
        let raf = 0;
        let last = -Infinity;
        let cancelled = false;

        function measure() {
            ctx.font = FONT;
            const cellW = ctx.measureText('M').width;
            const width = document.documentElement.clientWidth;
            const height = window.innerHeight;
            const margin = (width - Math.min(theme.frame, width)) / 2 - GAP_PX;
            const cols = Math.floor(margin / cellW);
            if (cols < MIN_COLS) {
                layout = null;
                canvas.width = 0;
                canvas.height = 0;
                stop();
                return;
            }
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.font = FONT; // resizing the canvas resets its context state
            ctx.textBaseline = 'top';
            layout = {
                width,
                height,
                cellW,
                rows: Math.ceil(height / ROW_PX) + 1,
                // The left margin hugs the left rule; the right one starts just past the right rule.
                gutters: [
                    { x0: margin - cols * cellW, cols },
                    { x0: width - margin, cols },
                ],
            };
        }

        function draw(now) {
            if (!layout) return;
            const { width, height, cellW, rows, gutters } = layout;
            const t = still ? 0 : (now / 1000) * DRIFT;
            const scroll = still ? 0 : window.scrollY * PARALLAX;
            const lit = [];
            ctx.clearRect(0, 0, width, height);
            ctx.fillStyle = theme.ink;
            ctx.globalAlpha = BASE_ALPHA;
            for (const { x0, cols } of gutters) {
                for (let r = 0; r < rows; r++) {
                    const y = r * ROW_PX;
                    const fy = (y + scroll) / ROW_PX;
                    let line = '';
                    for (let c = 0; c < cols; c++) {
                        const x = x0 + c * cellW;
                        const fx = x / cellW;
                        // Two octaves drifting in different directions, so the field churns rather than slides.
                        const n =
                            0.65 * valueNoise(fx * 0.09 + t, fy * 0.13 - t * 0.35) +
                            0.35 * valueNoise(fx * 0.21 - t * 1.4, fy * 0.27 + t * 0.6);
                        let boost = 0;
                        if (pointer) {
                            const d = Math.hypot(x + cellW / 2 - pointer.x, y + ROW_PX / 2 - pointer.y);
                            if (d < GLOW_PX) boost = (1 - d / GLOW_PX) ** 2;
                        }
                        const tone = Math.min(1, smoothstep(0.42, 0.95, n) + boost * 0.5);
                        const char = RAMP[Math.round(tone * (RAMP.length - 1))];
                        // Lit characters are left out of the row and drawn on their own in the accent colour.
                        if (boost > 0.05 && char !== ' ') {
                            lit.push(x, y, char, boost);
                            line += ' ';
                        } else {
                            line += char;
                        }
                    }
                    // One fillText per row: the font is monospaced, so the string lands on the cell grid.
                    ctx.fillText(line, x0, y);
                }
            }
            ctx.fillStyle = theme.glow;
            for (let i = 0; i < lit.length; i += 4) {
                ctx.globalAlpha = 0.25 + 0.75 * lit[i + 3];
                ctx.fillText(lit[i + 2], lit[i], lit[i + 1]);
            }
            ctx.globalAlpha = 1;
        }

        function loop(now) {
            raf = requestAnimationFrame(loop);
            if (now - last < FRAME_MS) return;
            last = now;
            draw(now);
        }

        function start() {
            if (!raf && layout && !still) raf = requestAnimationFrame(loop);
        }

        function stop() {
            cancelAnimationFrame(raf);
            raf = 0;
        }

        function onResize() {
            measure();
            draw(performance.now());
            start();
        }

        function onPointerMove(e) {
            pointer = { x: e.clientX, y: e.clientY };
        }

        function onPointerLeave() {
            pointer = null;
        }

        // Measure only once Geist Mono is in, so the cell width matches the glyphs drawn.
        document.fonts.load(FONT).finally(() => {
            if (!cancelled) onResize();
        });

        window.addEventListener('resize', onResize);
        window.addEventListener('pointermove', onPointerMove, { passive: true });
        document.documentElement.addEventListener('pointerleave', onPointerLeave);

        const themeObserver = new MutationObserver(() => {
            theme = readTheme();
            draw(performance.now());
        });
        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

        return () => {
            cancelled = true;
            stop();
            window.removeEventListener('resize', onResize);
            window.removeEventListener('pointermove', onPointerMove);
            document.documentElement.removeEventListener('pointerleave', onPointerLeave);
            themeObserver.disconnect();
        };
    }, []);

    return <canvas ref={canvasRef} className="ascii-field" aria-hidden="true" />;
}
