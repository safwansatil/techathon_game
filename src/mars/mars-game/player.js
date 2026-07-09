/**
 * player.js
 * Sprint 3 — Altair Rover + multi-player support.
 *
 * Sprint 2 physics (acceleration / friction / dust) kept intact.
 * Sprint 3 additions:
 *  - Colour theming per player slot (P1=amber, P2=cyan, P3=lime)
 *  - Player label (P1, P2, P3) shown above rover
 *  - Combo system  (count, timer, reset)
 *  - Score tracking with drone-hit penalty
 *  - Flash effect (red tint for 0.5 s on drone hit)
 *  - respawn() method — snaps back to start position
 *  - controlScheme ('wasd' | 'arrows' | 'ijkl') — read by game.js
 */

// Per-slot visual themes
const PLAYER_THEMES = [
  { label: 'P1', bodyColor: '#6b7c6e', accentColor: '#ffab00', trackColor: '#2a2a2a' },
  { label: 'P2', bodyColor: '#2a5060', accentColor: '#00e5ff', trackColor: '#1a3040' },
  { label: 'P3', bodyColor: '#3a6020', accentColor: '#76ff03', trackColor: '#203010' },
];

const CONTROL_SCHEMES = ['wasd', 'arrows', 'ijkl'];

class Player {
  /**
   * @param {number} x       - Initial world X
   * @param {number} y       - Initial world Y
   * @param {number} arenaW
   * @param {number} arenaH
   * @param {number} slotIndex - 0, 1, or 2  (determines colour + controls)
   */
  constructor(x, y, arenaW, arenaH, slotIndex = 0) {
    this.x = x;
    this.y = y;

    this._startX = x;
    this._startY = y;

    this.width  = 56;
    this.height = 42;

    this.vx = 0;
    this.vy = 0;

    // ── Movement ──────────────────────────────────────────────────────────
    this.ACCELERATION = 480;
    this.MAX_SPEED    = 300;
    this.FRICTION     = 0.82;

    // ── Identity ──────────────────────────────────────────────────────────
    this.slotIndex     = slotIndex;
    const theme        = PLAYER_THEMES[slotIndex] ?? PLAYER_THEMES[0];
    this.label         = theme.label;
    this.bodyColor     = theme.bodyColor;
    this.accentColor   = theme.accentColor;
    this.trackColor    = theme.trackColor;
    this.controlScheme = CONTROL_SCHEMES[slotIndex] ?? 'wasd';

    /** Rover name plate (matches the single-player "ALTAIR" style for P1) */
    this.name = slotIndex === 0 ? 'ALTAIR' : `ROVER-${['B', 'C'][slotIndex - 1] ?? slotIndex}`;

    // ── Stats ─────────────────────────────────────────────────────────────
    this.score      = 0;
    this.highCombo  = 0;

    // ── Combo ─────────────────────────────────────────────────────────────
    this.comboCount = 0;
    this.comboTimer = 0; // counts DOWN; reset to 5 on each collect

    // ── State ─────────────────────────────────────────────────────────────
    this.alive = true;

    // ── Flash (drone hit) ─────────────────────────────────────────────────
    this._flashTimer = 0;

    // ── Facing angle ──────────────────────────────────────────────────────
    this.angle = -Math.PI / 2;

    // ── Input (set by game.js each frame) ─────────────────────────────────
    this.input = { up: false, down: false, left: false, right: false };

    // ── Arena ─────────────────────────────────────────────────────────────
    this.arenaW = arenaW;
    this.arenaH = arenaH;

    // ── Dust ──────────────────────────────────────────────────────────────
    this.dustParticles = [];
    this._dustTimer    = 0;

    // ── Audio reference ───────────────────────────────────────────────────
    this.audio = null;
  }

  // ─── Computed ─────────────────────────────────────────────────────────────

  get speed()     { return Math.sqrt(this.vx * this.vx + this.vy * this.vy); }
  get isMoving()  { return this.speed > 8; }
  get isFlashing(){ return this._flashTimer > 0; }

  // ─── Public API ───────────────────────────────────────────────────────────

  /** Respawn at start position after a drone catch */
  respawn() {
    this.x  = this._startX;
    this.y  = this._startY;
    this.vx = 0;
    this.vy = 0;
    this.dustParticles = [];
  }

  /**
   * Register a collectible pick-up. Updates score and combo.
   * @param {number}  points          - Base point value (already doubled if critical)
   * @param {boolean} missionCritical - Passed for reference; doubling happens in game.js
   * @returns {{pts: number, bonus: number, comboLevel: number}}
   */
  onCollect(points) {
    this.comboCount++;
    this.comboTimer = 5;
    if (this.comboCount > this.highCombo) this.highCombo = this.comboCount;

    let bonus      = 0;
    let comboLevel = 0;
    if (this.comboCount >= 10) { bonus = 100; comboLevel = 3; }
    else if (this.comboCount >= 5) { bonus = 50;  comboLevel = 2; }
    else if (this.comboCount >= 3) { bonus = 20;  comboLevel = 1; }

    this.score = Math.max(0, this.score + points + bonus);
    return { pts: points, bonus, comboLevel };
  }

  /** Apply drone-hit penalty and trigger flash */
  onDroneHit() {
    this.score      = Math.max(0, this.score - 20);
    this.comboCount = 0;
    this.comboTimer = 0;
    this._flashTimer = 0.55;
    this.respawn();
  }

  /**
   * Update physics, position, angle, dust, and combo timer.
   * @param {number} dt
   */
  update(dt) {
    const { input } = this;

    // ── Input → acceleration vector ────────────────────────────────────────
    let ax = 0, ay = 0;
    if (input.left)  ax -= 1;
    if (input.right) ax += 1;
    if (input.up)    ay -= 1;
    if (input.down)  ay += 1;

    const len = Math.sqrt(ax * ax + ay * ay);
    if (len > 0) { ax /= len; ay /= len; }

    this.vx += ax * this.ACCELERATION * dt;
    this.vy += ay * this.ACCELERATION * dt;

    // ── Speed cap ─────────────────────────────────────────────────────────
    const spd = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (spd > this.MAX_SPEED) {
      const s = this.MAX_SPEED / spd;
      this.vx *= s; this.vy *= s;
    }

    // ── Friction ──────────────────────────────────────────────────────────
    const f = Math.pow(this.FRICTION, dt * 60);
    if (ax === 0) this.vx *= f;
    if (ay === 0) this.vy *= f;
    if (Math.abs(this.vx) < 1.2) this.vx = 0;
    if (Math.abs(this.vy) < 1.2) this.vy = 0;

    // ── Move ──────────────────────────────────────────────────────────────
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // ── Bounds ────────────────────────────────────────────────────────────
    const hw = this.width / 2, hh = this.height / 2, mg = 10;
    this.x = Math.max(hw + mg, Math.min(this.arenaW - hw - mg, this.x));
    this.y = Math.max(hh + mg, Math.min(this.arenaH - hh - mg, this.y));
    if (this.x <= hw + mg + 1 || this.x >= this.arenaW - hw - mg - 1) this.vx *= -0.3;
    if (this.y <= hh + mg + 1 || this.y >= this.arenaH - hh - mg - 1) this.vy *= -0.3;

    // ── Angle ─────────────────────────────────────────────────────────────
    if (this.isMoving) {
      const target = Math.atan2(this.vy, this.vx);
      let delta = target - this.angle;
      while (delta >  Math.PI) delta -= 2 * Math.PI;
      while (delta < -Math.PI) delta += 2 * Math.PI;
      this.angle += delta * Math.min(dt * 12, 1);
    }

    // ── Dust ──────────────────────────────────────────────────────────────
    this._updateDust(dt);

    // ── Flash timer ───────────────────────────────────────────────────────
    if (this._flashTimer > 0) this._flashTimer -= dt;

    // ── Combo timeout ─────────────────────────────────────────────────────
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }
  }

  // ─── Dust ─────────────────────────────────────────────────────────────────

  _updateDust(dt) {
    if (this.isMoving) {
      this._dustTimer += dt;
      const rate = Math.min(this.speed / this.MAX_SPEED, 1);
      const interval = 0.035 / (rate + 0.1);
      while (this._dustTimer >= interval) {
        this._dustTimer -= interval;
        this._spawnDust();
      }
    } else {
      this._dustTimer = 0;
    }
    for (const p of this.dustParticles) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.94;     p.vy *= 0.94;
      p.life -= dt;
      p.alpha = p.life / p.maxLife;
    }
    this.dustParticles = this.dustParticles.filter(p => p.life > 0);
  }

  _spawnDust() {
    const back  = this.angle + Math.PI;
    const a     = back + (Math.random() - 0.5) * 0.7;
    const spd   = 18 + Math.random() * 36;
    const life  = 0.5 + Math.random() * 0.35;
    this.dustParticles.push({
      x: this.x + Math.cos(back) * 18 + (Math.random() - 0.5) * 14,
      y: this.y + Math.sin(back) * 18 + (Math.random() - 0.5) * 14,
      vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
      r: 1.5 + Math.random() * 3.5, life, maxLife: life, alpha: 1,
    });
  }

  // ─── Rendering ────────────────────────────────────────────────────────────

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    this._drawDust(ctx);

    ctx.save();
    // Flash: alternate between red overlay and normal
    if (this.isFlashing && Math.floor(this._flashTimer * 14) % 2 === 0) {
      ctx.filter = 'hue-rotate(0deg) brightness(2) saturate(5)';
    }
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    this._drawBody(ctx);
    ctx.restore();

    this._drawLabel(ctx);
    this._drawComboIndicator(ctx);
  }

  _drawDust(ctx) {
    ctx.save();
    for (const p of this.dustParticles) {
      ctx.globalAlpha = p.alpha * 0.55;
      ctx.fillStyle   = '#c86030';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  _drawBody(ctx) {
    const hw = this.width / 2, hh = this.height / 2;

    // Tracks
    const trackW = 9, trackH = this.height + 6;
    ctx.fillStyle = this.trackColor;
    ctx.fillRect(-hw - trackW + 2, -trackH / 2, trackW, trackH);
    ctx.fillRect( hw - 2,          -trackH / 2, trackW, trackH);
    // Tread marks
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    for (let i = 0; i < 6; i++) {
      const ty = -trackH / 2 + i * (trackH / 6);
      ctx.fillRect(-hw - trackW + 2, ty, trackW, 2.5);
      ctx.fillRect( hw - 2,          ty, trackW, 2.5);
    }
    // Wheel hubs
    ctx.fillStyle = 'rgba(60,60,60,0.8)';
    [-trackH / 2 + 5, 0, trackH / 2 - 5].forEach(ty => {
      ctx.beginPath(); ctx.arc(-hw - trackW / 2 + 2, ty, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc( hw + trackW / 2 - 2, ty, 4.5, 0, Math.PI * 2); ctx.fill();
    });

    // Chassis
    ctx.fillStyle = this.bodyColor;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(-hw + 3, -hh + 3, this.width - 6, this.height - 6, 5);
    } else {
      ctx.rect(-hw + 3, -hh + 3, this.width - 6, this.height - 6);
    }
    ctx.fill();

    // Panel line
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-hw + 6, 0); ctx.lineTo(hw - 6, 0); ctx.stroke();

    // Highlight
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(-hw + 6, -hh + 6, this.width - 12, 5);

    // Accent stripe
    ctx.fillStyle = this.accentColor;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(-hw + 3, -2, this.width - 6, 4);
    ctx.globalAlpha = 1;

    // Solar panels
    const panelY = -hh - 9, panelW = 16, panelH = 7;
    ctx.fillStyle = '#1a3050';
    ctx.fillRect(-hw + 3, panelY, panelW, panelH);
    ctx.fillRect( hw - panelW - 3, panelY, panelW, panelH);
    ctx.fillStyle = this.accentColor;
    ctx.globalAlpha = 0.3;
    ctx.fillRect(-hw + 4, panelY + 1, panelW - 2, 2.5);
    ctx.fillRect( hw - panelW - 2, panelY + 1, panelW - 2, 2.5);
    ctx.globalAlpha = 1;

    // Mast
    ctx.fillStyle = '#8a8a8a';
    ctx.fillRect(-2, -hh - 13, 4, 9);
    ctx.beginPath(); ctx.arc(0, -hh - 14, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#cc2222'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, -hh - 14, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#000'; ctx.fill();
    ctx.beginPath(); ctx.arc(-1, -hh - 15, 1, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();

    // Direction indicator
    ctx.beginPath();
    ctx.moveTo(hw + 2, 0); ctx.lineTo(hw - 6, -5); ctx.lineTo(hw - 6, 5); ctx.closePath();
    ctx.fillStyle = this.accentColor;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Headlights
    ctx.fillStyle = 'rgba(255, 240, 160, 0.9)';
    ctx.beginPath(); ctx.arc(hw - 4, -hh + 8, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hw - 4,  hh - 8, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  _drawLabel(ctx) {
    const labelY = this.y - this.height / 2 - 22;
    ctx.save();
    ctx.font         = 'bold 11px "Courier New", monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = 'rgba(0,0,0,0.7)';
    ctx.fillText(`${this.label} · ${this.name}`, this.x + 1, labelY + 1);
    ctx.fillStyle    = this.accentColor;
    ctx.fillText(`${this.label} · ${this.name}`, this.x, labelY);
    ctx.restore();
  }

  _drawComboIndicator(ctx) {
    if (this.comboCount < 3) return;
    const level = this.comboCount >= 10 ? 3 : this.comboCount >= 5 ? 2 : 1;
    const colors = ['', '#ffab00', '#ff6d00', '#ff1744'];
    const labels = ['', 'COMBO ×3', 'COMBO ×5', 'COMBO ×10'];
    ctx.save();
    ctx.font         = 'bold 9px "Courier New", monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = colors[level];
    ctx.globalAlpha  = 0.9;
    ctx.fillText(labels[level], this.x, this.y - this.height / 2 - 34);
    ctx.restore();
  }
}
