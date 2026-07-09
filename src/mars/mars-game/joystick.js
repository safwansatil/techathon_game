/**
 * joystick.js
 * Sprint 3 — Multi-player virtual joystick.
 *
 * Each VirtualJoystick instance handles ONE player's touch zone.
 * Zone position is calculated by the factory `createJoysticks(n)` function
 * at the bottom of this file and exposed globally.
 *
 * Zone layout (bottom band):
 *  1 player  → single left-corner zone
 *  2 players → left half | right half
 *  3 players → left third | centre | right third
 */

class VirtualJoystick {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} zone      — {xFrac, yFrac, wFrac, hFrac}  (fractions of canvas size)
   * @param {string} accentColor
   */
  constructor(canvas, zone, accentColor = 'rgba(255, 171, 0, 1)') {
    this.canvas      = canvas;
    this.zone        = zone;           // {xFrac, yFrac, wFrac, hFrac}
    this.accentColor = accentColor;

    this.baseX  = 0;
    this.baseY  = 0;
    this.stickX = 0;
    this.stickY = 0;
    this.radius = 56;
    this.active = false;
    this._touchId = null;

    this.vector = { x: 0, y: 0 };

    this.isTouchDevice =
      'ontouchstart' in window || navigator.maxTouchPoints > 0;

    // Bind to canvas touch events
    if (this.isTouchDevice) {
      this._onStart  = this._touchStart.bind(this);
      this._onMove   = this._touchMove.bind(this);
      this._onEnd    = this._touchEnd.bind(this);
      canvas.addEventListener('touchstart',  this._onStart,  { passive: false });
      canvas.addEventListener('touchmove',   this._onMove,   { passive: false });
      canvas.addEventListener('touchend',    this._onEnd,    { passive: false });
      canvas.addEventListener('touchcancel', this._onEnd,    { passive: false });
    }
  }

  /** Remove event listeners when the joystick is no longer needed */
  destroy() {
    if (!this.isTouchDevice) return;
    this.canvas.removeEventListener('touchstart',  this._onStart);
    this.canvas.removeEventListener('touchmove',   this._onMove);
    this.canvas.removeEventListener('touchend',    this._onEnd);
    this.canvas.removeEventListener('touchcancel', this._onEnd);
  }

  // ── Zone helpers ─────────────────────────────────────────────────────────

  /** Convert zone fractions to canvas pixel rect (recalculated each call for resize safety) */
  _zoneRect() {
    const W = this.canvas.width, H = this.canvas.height;
    return {
      x : this.zone.xFrac * W,
      y : this.zone.yFrac * H,
      w : this.zone.wFrac * W,
      h : this.zone.hFrac * H,
    };
  }

  _inZone(cx, cy) {
    const r = this._zoneRect();
    return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
  }

  // ── Touch handlers ────────────────────────────────────────────────────────

  _touchStart(e) {
    e.preventDefault();
    if (this.active) return;
    for (const t of e.changedTouches) {
      if (this._inZone(t.clientX, t.clientY)) {
        this._touchId = t.identifier;
        this.baseX    = t.clientX;
        this.baseY    = t.clientY;
        this.stickX   = 0;
        this.stickY   = 0;
        this.active   = true;
        break;
      }
    }
  }

  _touchMove(e) {
    e.preventDefault();
    if (!this.active) return;
    for (const t of e.changedTouches) {
      if (t.identifier !== this._touchId) continue;
      const dx   = t.clientX - this.baseX;
      const dy   = t.clientY - this.baseY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 0) {
        const clamped  = Math.min(dist, this.radius);
        this.stickX    = (dx / dist) * clamped;
        this.stickY    = (dy / dist) * clamped;
        this.vector.x  = dx / Math.max(dist, this.radius);
        this.vector.y  = dy / Math.max(dist, this.radius);
      }
      break;
    }
  }

  _touchEnd(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === this._touchId) {
        this.active   = false;
        this._touchId = null;
        this.stickX   = 0;
        this.stickY   = 0;
        this.vector   = { x: 0, y: 0 };
        break;
      }
    }
  }

  // ── Rendering ─────────────────────────────────────────────────────────────

  /** Draw in screen-space (after world-transform restore). @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    if (!this.isTouchDevice || !this.active) return;

    const bx  = this.baseX;
    const by  = this.baseY;
    const R   = this.radius;
    const col = this.accentColor;

    ctx.save();

    // Outer ring
    ctx.beginPath();
    ctx.arc(bx, by, R, 0, Math.PI * 2);
    ctx.strokeStyle = col.replace('1)', '0.25)').replace('rgb(', 'rgba(').replace(/^\w/, m => m);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth   = 2;
    ctx.stroke();
    ctx.fillStyle   = 'rgba(0,0,0,0.1)';
    ctx.fill();

    // Stick head
    const headR = 22;
    const hx = bx + this.stickX;
    const hy = by + this.stickY;
    ctx.beginPath();
    ctx.arc(hx, hy, headR, 0, Math.PI * 2);
    ctx.fillStyle   = col.replace('rgba(', '').replace('rgb(', '');
    ctx.fillStyle   = `rgba(255,171,0,0.40)`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,80,0.7)';
    ctx.lineWidth   = 2;
    ctx.stroke();

    // Centre cross
    if (!this.active || (this.stickX === 0 && this.stickY === 0)) {
      ctx.fillStyle   = 'rgba(255,171,0,0.3)';
      ctx.font        = '14px sans-serif';
      ctx.textAlign   = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✛', bx, by);
    }

    ctx.restore();
  }
}

// ─── Factory ──────────────────────────────────────────────────────────────────

/**
 * Create one VirtualJoystick per player, sized/positioned for the layout.
 * @param {HTMLCanvasElement} canvas
 * @param {number}            numPlayers - 1 | 2 | 3
 * @param {string[]}          colors     - accent colour per player
 * @returns {VirtualJoystick[]}
 */
function createJoysticks(canvas, numPlayers, colors) {
  const zones = {
    1: [{ xFrac: 0,      yFrac: 0.68, wFrac: 0.28, hFrac: 0.32 }],
    2: [
      { xFrac: 0,      yFrac: 0.68, wFrac: 0.35, hFrac: 0.32 },
      { xFrac: 0.65,   yFrac: 0.68, wFrac: 0.35, hFrac: 0.32 },
    ],
    3: [
      { xFrac: 0,      yFrac: 0.68, wFrac: 0.28, hFrac: 0.32 },
      { xFrac: 0.36,   yFrac: 0.68, wFrac: 0.28, hFrac: 0.32 },
      { xFrac: 0.72,   yFrac: 0.68, wFrac: 0.28, hFrac: 0.32 },
    ],
  };
  return (zones[numPlayers] || zones[1]).map(
    (zone, i) => new VirtualJoystick(canvas, zone, colors[i] || 'rgba(255,171,0,1)')
  );
}
