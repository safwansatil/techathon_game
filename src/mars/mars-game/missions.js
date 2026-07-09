/**
 * missions.js
 * Sprint 3 — Side mission system and Research Station.
 *
 * One mission is active at a time. When completed the manager
 * randomly picks a new one. All three types can recur.
 *
 * Types:
 *  crystals_3  — Collect 3 Energy Crystals  → +40
 *  minerals_5  — Collect 5 Mineral Samples  → +50
 *  visit_station — Visit Research Station   → +60
 */

// ─── Research Station ─────────────────────────────────────────────────────────

class ResearchStation {
  constructor(arenaW, arenaH) {
    // Placed in the far bottom-right region of the arena
    this.x      = arenaW * 0.78;
    this.y      = arenaH * 0.78;
    this.radius = 90; // visit detection radius

    this._phase  = 0; // animation phase
    this._visited = false; // flashes when visited
    this._flashTimer = 0;
  }

  get x2() { return this.x; }

  /** Mark visited (flash effect) */
  triggerVisit() {
    this._visited    = true;
    this._flashTimer = 0.8;
  }

  /** @param {number} dt */
  update(dt) {
    this._phase += dt * 1.2;
    if (this._flashTimer > 0) this._flashTimer -= dt;
  }

  /**
   * Check if any player is within visit radius.
   * @param {Player[]} players
   * @returns {Player|null} First player inside the radius
   */
  checkVisit(players) {
    for (const player of players) {
      const dx = player.x - this.x;
      const dy = player.y - this.y;
      if (Math.sqrt(dx * dx + dy * dy) < this.radius) return player;
    }
    return null;
  }

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const { x, y } = this;
    const flash     = this._flashTimer > 0
      ? Math.sin(this._flashTimer * 20) > 0 : false;
    const accentColor = flash ? '#ffffff' : '#00e5ff';
    const pulse     = Math.sin(this._phase) * 0.2 + 0.8;

    ctx.save();

    // ── Visit range indicator (subtle) ────────────────────────────────────
    ctx.beginPath();
    ctx.arc(x, y, this.radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(0, 229, 255, ${0.1 * pulse})`;
    ctx.lineWidth   = 2;
    ctx.setLineDash([10, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // ── Base platform ─────────────────────────────────────────────────────
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 50, 14, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#1a3040';
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth   = 1.5;
    ctx.stroke();

    // Platform markings
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 40, y + 6 + Math.sin(a) * 11, 2, 0, Math.PI * 2);
      ctx.fillStyle = accentColor;
      ctx.globalAlpha = pulse * 0.7;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // ── Main building ─────────────────────────────────────────────────────
    ctx.fillStyle = '#203040';
    ctx.strokeStyle = '#2a5060';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(x - 28, y - 28, 56, 34);
    ctx.fill();
    ctx.stroke();
    // Windows
    [[x - 14, y - 18], [x + 4, y - 18], [x - 14, y - 6], [x + 4, y - 6]].forEach(([wx, wy]) => {
      ctx.beginPath();
      ctx.rect(wx, wy, 8, 8);
      ctx.fillStyle = flash ? '#ffffff' : `rgba(0, 229, 255, ${0.4 + pulse * 0.4})`;
      ctx.fill();
    });

    // ── Antenna ───────────────────────────────────────────────────────────
    ctx.strokeStyle = '#4a6070';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 28);
    ctx.lineTo(x, y - 62);
    ctx.stroke();
    // Antenna dish
    ctx.beginPath();
    ctx.arc(x + 10, y - 58, 14, Math.PI * 0.8, Math.PI * 1.8);
    ctx.strokeStyle = '#607080';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Antenna light
    ctx.beginPath();
    ctx.arc(x, y - 63, 4, 0, Math.PI * 2);
    ctx.fillStyle = flash ? '#ffffff' : `rgba(0, 229, 255, ${pulse})`;
    ctx.fill();

    // ── Label ─────────────────────────────────────────────────────────────
    ctx.font         = 'bold 10px "Courier New", monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = 'rgba(0,0,0,0.6)';
    ctx.fillText('RESEARCH STATION', x + 1, y + 25);
    ctx.fillStyle    = accentColor;
    ctx.globalAlpha  = pulse;
    ctx.fillText('RESEARCH STATION', x, y + 24);
    ctx.globalAlpha  = 1;

    ctx.restore();
  }
}

// ─── Mission templates ────────────────────────────────────────────────────────

const MISSION_TEMPLATES = [
  {
    id     : 'crystals_3',
    label  : 'Collect 3 Energy Crystals',
    type   : 'crystal',
    goal   : 3,
    reward : 40,
  },
  {
    id     : 'minerals_5',
    label  : 'Collect 5 Mineral Samples',
    type   : 'mineral',
    goal   : 5,
    reward : 50,
  },
  {
    id     : 'visit_station',
    label  : 'Visit Research Station',
    type   : 'station',
    goal   : 1,
    reward : 60,
  },
];

// ─── MissionManager ───────────────────────────────────────────────────────────

class MissionManager {
  constructor() {
    /** @type {{id,label,type,goal,reward,current}|null} */
    this.active          = null;
    this.completedCount  = 0;
    this._lastId         = null; // avoid repeating immediately
    this._onComplete     = null; // callback(mission) set by game
  }

  /**
   * Register a callback invoked whenever a mission completes.
   * @param {function} cb - cb(template)
   */
  onComplete(cb) { this._onComplete = cb; }

  /** Start the first mission */
  start() {
    this._activateRandom();
  }

  /**
   * Notify the manager that a collectible of a given type was collected.
   * @param {'crystal'|'mineral'|'ice'} type
   */
  onCollect(type) {
    if (!this.active || this.active.type !== type) return;
    this.active.current++;
    if (this.active.current >= this.active.goal) this._complete();
  }

  /** Notify the manager that the research station was visited */
  onStationVisit() {
    if (!this.active || this.active.type !== 'station') return;
    this.active.current = 1;
    this._complete();
  }

  /** @returns {string} HUD summary string */
  get hudText() {
    if (!this.active) return '';
    const pct = Math.min(this.active.current, this.active.goal);
    return `${this.active.label} [${pct}/${this.active.goal}]`;
  }

  /** @returns {number} 0-1 progress for HUD bar */
  get progress() {
    if (!this.active) return 0;
    return Math.min(this.active.current / this.active.goal, 1);
  }

  // ── Private ─────────────────────────────────────────────────────────────

  _activateRandom() {
    const pool = MISSION_TEMPLATES.filter(t => t.id !== this._lastId);
    const tmpl = pool[Math.floor(Math.random() * pool.length)];
    this._lastId = tmpl.id;
    this.active  = { ...tmpl, current: 0 };
  }

  _complete() {
    const done  = this.active;
    this.completedCount++;
    if (this._onComplete) this._onComplete(done);
    this._activateRandom();
  }
}
