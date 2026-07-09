/**
 * collectibles.js
 * Sprint 3 — Full collectible system.
 *
 * Types  : crystal (+10), mineral (+15), ice (+20), artifact (+100)
 * Manager: spawns 8 items at match start, handles respawn after collection,
 *          provides collision-check API used by game.js.
 */

// ─── Type Catalogue ───────────────────────────────────────────────────────────

const COLL_TYPES = {
  crystal : { label: 'Energy Crystal', points: 10,  color: '#40c4ff', r: 16 },
  mineral : { label: 'Mineral Sample', points: 15,  color: '#ffab40', r: 14 },
  ice     : { label: 'Ice Sample',     points: 20,  color: '#b3e5fc', r: 15 },
  artifact: { label: 'Rare Artifact',  points: 100, color: '#ce93d8', r: 20 },
};

// ─── Collectible ──────────────────────────────────────────────────────────────

class Collectible {
  /**
   * @param {number} x
   * @param {number} y
   * @param {'crystal'|'mineral'|'ice'|'artifact'} type
   */
  constructor(x, y, type) {
    this.x    = x;
    this.y    = y;
    this.type = type;

    const t       = COLL_TYPES[type];
    this.points   = t.points;
    this.color    = t.color;
    this.label    = t.label;
    this.radius   = t.r;

    this.collected   = false;
    this._respawnTimer = 0;
    this._glow       = Math.random() * Math.PI * 2; // phase offset
    this._bobY       = 0; // current bob offset
    this._bobPhase   = Math.random() * Math.PI * 2;

    // Collect animation
    this._collectAnim = 0; // 0 = none, >0 = animating
  }

  get active() { return !this.collected; }

  /** @param {number} dt */
  update(dt) {
    this._glow     += dt * 2.4;
    this._bobPhase += dt * 1.8;
    this._bobY      = Math.sin(this._bobPhase) * 4;

    if (this.collected) {
      if (this.type !== 'artifact') {
        this._respawnTimer -= dt;
        if (this._respawnTimer <= 0) this.collected = false;
      }
    }
    if (this._collectAnim > 0) this._collectAnim -= dt;
  }

  /** Mark as collected; sets respawn timer. @returns {number} points value */
  collect() {
    if (this.collected) return 0;
    this.collected       = true;
    this._collectAnim    = 0.4;
    this._respawnTimer   = 5 + Math.random() * 5;
    return this.points;
  }

  /** Reposition (called by manager on respawn) */
  relocate(x, y) {
    this.x = x;
    this.y = y;
  }

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    if (this.collected) return;

    const glow = 0.65 + Math.sin(this._glow) * 0.35;
    const bx   = this.x;
    const by   = this.y + this._bobY;

    ctx.save();
    ctx.globalAlpha = 0.9;

    // Outer glow ring
    ctx.beginPath();
    ctx.arc(bx, by, this.radius + 6 + Math.sin(this._glow) * 3, 0, Math.PI * 2);
    ctx.strokeStyle = this.color;
    ctx.globalAlpha = glow * 0.25;
    ctx.lineWidth   = 3;
    ctx.stroke();
    ctx.globalAlpha = 0.9;

    switch (this.type) {
      case 'crystal' : this._drawCrystal(ctx, bx, by, glow); break;
      case 'mineral' : this._drawMineral(ctx, bx, by, glow); break;
      case 'ice'     : this._drawIce(ctx, bx, by, glow);     break;
      case 'artifact': this._drawArtifact(ctx, bx, by, glow);break;
    }

    ctx.restore();
  }

  _drawCrystal(ctx, x, y, g) {
    // Hexagonal crystal shape
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this._glow * 0.3);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      i === 0
        ? ctx.moveTo(Math.cos(a) * this.radius, Math.sin(a) * this.radius)
        : ctx.lineTo(Math.cos(a) * this.radius, Math.sin(a) * this.radius);
    }
    ctx.closePath();
    ctx.fillStyle = this.color;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    // Inner shine
    ctx.beginPath();
    ctx.arc(-this.radius * 0.2, -this.radius * 0.2, this.radius * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.3 * g;
    ctx.fill();
    ctx.restore();
  }

  _drawMineral(ctx, x, y, g) {
    // Rounded rectangle ore chunk
    const r = this.radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.4);
    ctx.fillStyle = this.color;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(-r * 0.9, -r * 0.7, r * 1.8, r * 1.4, 4);
    } else {
      ctx.rect(-r * 0.9, -r * 0.7, r * 1.8, r * 1.4);
    }
    ctx.fill();
    // Vein line
    ctx.strokeStyle = '#fff8e1';
    ctx.globalAlpha = 0.25 * g;
    ctx.lineWidth   = 1.5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, -r * 0.3);
    ctx.lineTo(r * 0.3, r * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  _drawIce(ctx, x, y, g) {
    // Six-pointed star / snowflake
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this._glow * 0.2);
    for (let arm = 0; arm < 6; arm++) {
      const a = (arm / 6) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -this.radius);
      ctx.strokeStyle = this.color;
      ctx.globalAlpha = 0.9;
      ctx.lineWidth   = 2.5;
      ctx.stroke();
      // Side branches
      for (const sign of [-1, 1]) {
        ctx.save();
        ctx.translate(0, -this.radius * 0.6);
        ctx.rotate(sign * Math.PI / 4);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -this.radius * 0.35);
        ctx.strokeStyle = this.color;
        ctx.globalAlpha = 0.7;
        ctx.lineWidth   = 1.5;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
    // Centre dot
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.9 * g;
    ctx.fill();
    ctx.restore();
  }

  _drawArtifact(ctx, x, y, g) {
    // Glowing purple orb with ring
    const pulse = this.radius + Math.sin(this._glow * 2) * 5;
    // Outer glow
    const grad = ctx.createRadialGradient(x, y, 0, x, y, pulse + 12);
    grad.addColorStop(0,   'rgba(206, 147, 216, 0.9)');
    grad.addColorStop(0.5, 'rgba(156, 39, 176, 0.5)');
    grad.addColorStop(1,   'rgba(100, 0, 160, 0)');
    ctx.beginPath();
    ctx.arc(x, y, pulse + 12, 0, Math.PI * 2);
    ctx.fillStyle   = grad;
    ctx.globalAlpha = g * 0.8;
    ctx.fill();
    // Core
    ctx.beginPath();
    ctx.arc(x, y, pulse, 0, Math.PI * 2);
    ctx.fillStyle   = '#ce93d8';
    ctx.globalAlpha = 0.95;
    ctx.fill();
    // Ring
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this._glow);
    ctx.beginPath();
    ctx.ellipse(0, 0, pulse + 8, pulse * 0.3, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#e040fb';
    ctx.globalAlpha = 0.5 * g;
    ctx.lineWidth   = 2;
    ctx.stroke();
    ctx.restore();
    // Shine
    ctx.beginPath();
    ctx.arc(x - pulse * 0.25, y - pulse * 0.3, pulse * 0.3, 0, Math.PI * 2);
    ctx.fillStyle   = 'rgba(255,255,255,0.35)';
    ctx.globalAlpha = g;
    ctx.fill();
  }
}

// ─── CollectiblesManager ──────────────────────────────────────────────────────

class CollectiblesManager {
  constructor() {
    /** @type {Collectible[]} */
    this.items    = [];
    this._arenaW  = 4000;
    this._arenaH  = 2800;

    // Crystal/mineral/ice tracking for missions
    this.crystalCollected  = 0;
    this.mineralCollected  = 0;
    this.iceCollected      = 0;
    this.artifactPresent   = false;
    this._artifactTimeout  = 0; // seconds until artifact disappears
  }

  /**
   * Populate the arena for a new match.
   * @param {number} arenaW
   * @param {number} arenaH
   */
  init(arenaW, arenaH) {
    this._arenaW = arenaW;
    this._arenaH = arenaH;
    this.items   = [];
    this.crystalCollected = 0;
    this.mineralCollected = 0;
    this.iceCollected     = 0;
    this.artifactPresent  = false;

    const counts = { crystal: 4, mineral: 4, ice: 3 };
    for (const [type, count] of Object.entries(counts)) {
      for (let i = 0; i < count; i++) {
        const [x, y] = this._randomPos();
        this.items.push(new Collectible(x, y, type));
      }
    }
  }

  /** Spawn the once-per-match rare artifact. */
  spawnArtifact() {
    if (this.artifactPresent) return;
    const [x, y] = this._randomPos();
    this.items.push(new Collectible(x, y, 'artifact'));
    this.artifactPresent  = true;
    this._artifactTimeout = 15;
  }

  /** @param {number} dt */
  update(dt) {
    for (const item of this.items) {
      item.update(dt);
      if (!item.collected && item.type !== 'artifact') {
        // Relocate to a new spot when respawning
      }
    }

    // Relocate items that just respawned (collected → active transition)
    for (const item of this.items) {
      if (!item.collected && item._respawnTimer === 0 && item.type !== 'artifact') {
        // Only relocate once immediately after respawn
        // (We detect this by _respawnTimer being reset but not yet having moved)
      }
    }

    // Artifact timeout
    if (this.artifactPresent) {
      this._artifactTimeout -= dt;
      if (this._artifactTimeout <= 0) {
        // Remove artifact if not collected
        const idx = this.items.findIndex(i => i.type === 'artifact' && !i.collected);
        if (idx !== -1) this.items.splice(idx, 1);
        this.artifactPresent = false;
      }
    }
  }

  /**
   * Check all players against all collectibles.
   * @param {Player[]} players
   * @param {boolean}  missionCritical
   * @returns {Array<{player, collectible, points, type}>} hit events
   */
  checkCollisions(players, missionCritical) {
    const events = [];
    for (const item of this.items) {
      if (!item.active) continue;
      for (const player of players) {
        const dx   = player.x - item.x;
        const dy   = player.y - item.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < item.radius + 22) {
          const basePoints = item.collect();
          if (basePoints > 0) {
            events.push({
              player,
              collectible : item,
              points      : missionCritical ? basePoints * 2 : basePoints,
              type        : item.type,
            });
            // Track type counts for missions
            if (item.type === 'crystal')  this.crystalCollected++;
            if (item.type === 'mineral')  this.mineralCollected++;
            if (item.type === 'ice')      this.iceCollected++;
            if (item.type === 'artifact') this.artifactPresent = false;

            // Relocate on next respawn
            const [nx, ny] = this._randomPos();
            item.relocate(nx, ny);
            break; // one player per item per frame
          }
        }
      }
    }
    return events;
  }

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    for (const item of this.items) item.draw(ctx);
  }

  /** Generate a random world position away from arena edges and spawn point */
  _randomPos() {
    const margin = 150;
    return [
      margin + Math.random() * (this._arenaW - 2 * margin),
      margin + Math.random() * (this._arenaH - 2 * margin),
    ];
  }
}
