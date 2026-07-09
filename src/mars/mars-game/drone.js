/**
 * drone.js
 * Sprint 3 — Full patrol-drone AI.
 *
 * Each drone:
 *  - Patrols the arena via random waypoints
 *  - Has a detection radius; shows a warning ring when a player enters it
 *  - Chases one assigned player at higher speed
 *  - Catches and penalises the player when close enough
 *  - Bounces off arena walls smoothly
 */

class Drone {
  /**
   * @param {string} name       - Display name ("Alpha" / "Beta")
   * @param {number} x          - Initial world X
   * @param {number} y          - Initial world Y
   * @param {string} bodyColor  - CSS colour for the body
   * @param {number} arenaW
   * @param {number} arenaH
   */
  constructor(name, x, y, bodyColor, arenaW, arenaH) {
    this.name    = name;
    this.x       = x;
    this.y       = y;
    this.bodyColor = bodyColor;

    this.arenaW = arenaW;
    this.arenaH = arenaH;

    // ── Sizes ─────────────────────────────────────────────────────────────
    this.radius          = 22;
    this.detectionRadius = 170;
    this.catchRadius     = 30;

    // ── Speeds ────────────────────────────────────────────────────────────
    this.patrolSpeed = 100;
    this.chaseSpeed  = 175;

    // ── State ─────────────────────────────────────────────────────────────
    /** 'patrol' | 'alert' | 'chase' */
    this.state       = 'patrol';
    this.alertTimer  = 0;  // counts up before switching to chase

    /** @type {Player|null} Currently tracked player */
    this.target      = null;

    // ── Patrol waypoint system ────────────────────────────────────────────
    this._waypointX    = x;
    this._waypointY    = y;
    this._waypointTimer = 0; // time until next waypoint pick
    this._pickWaypoint();

    // ── Visual ────────────────────────────────────────────────────────────
    this._lightPhase = Math.random() * Math.PI * 2;
    this._hoverPhase = Math.random() * Math.PI * 2;

    // ── Catch cooldown (prevent instant re-catch) ──────────────────────────
    this._catchCooldown = 0;
  }

  // ─── Public API ───────────────────────────────────────────────────────────

  /**
   * Update drone AI each frame.
   * @param {number}   dt
   * @param {Player[]} players
   * @param {Drone[]}  allDrones  - For target-assignment collision avoidance
   */
  update(dt, players, allDrones) {
    this._lightPhase += dt * 4;
    this._hoverPhase += dt * 1.5;
    if (this._catchCooldown > 0) this._catchCooldown -= dt;

    // ── Scan for nearby players ───────────────────────────────────────────
    const nearby = this._nearestPlayer(players, allDrones);

    if (nearby) {
      if (this.state === 'patrol') {
        this.state      = 'alert';
        this.alertTimer = 0;
        this.target     = nearby;
      }
    } else {
      // No player in range — return to patrol
      if (this.state !== 'patrol') {
        this.state  = 'patrol';
        this.target = null;
        this._pickWaypoint();
      }
    }

    // ── Alert phase ───────────────────────────────────────────────────────
    if (this.state === 'alert') {
      this.alertTimer += dt;
      if (this.alertTimer >= 0.6) {
        this.state = 'chase';
      }
      this._moveToward(this._waypointX, this._waypointY, this.patrolSpeed, dt);
    }

    // ── Chase phase ───────────────────────────────────────────────────────
    if (this.state === 'chase' && this.target) {
      // Reconfirm target is still alive and in range
      const dx   = this.target.x - this.x;
      const dy   = this.target.y - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > this.detectionRadius * 1.8) {
        // Lost the target
        this.state  = 'patrol';
        this.target = null;
        this._pickWaypoint();
      } else {
        this._moveToward(this.target.x, this.target.y, this.chaseSpeed, dt);
      }
    }

    // ── Patrol phase ──────────────────────────────────────────────────────
    if (this.state === 'patrol') {
      this._waypointTimer -= dt;
      const dx   = this._waypointX - this.x;
      const dy   = this._waypointY - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 30 || this._waypointTimer <= 0) {
        this._pickWaypoint();
      } else {
        this._moveToward(this._waypointX, this._waypointY, this.patrolSpeed, dt);
      }
    }

    // ── Arena wall bounce ──────────────────────────────────────────────────
    const m = this.radius + 20;
    this.x = Math.max(m, Math.min(this.arenaW - m, this.x));
    this.y = Math.max(m, Math.min(this.arenaH - m, this.y));
  }

  /**
   * Check all players for a catch collision.
   * Returns the caught Player (or null) and resets catch cooldown.
   * @param {Player[]} players
   * @returns {Player|null}
   */
  checkCatch(players) {
    if (this._catchCooldown > 0) return null;
    for (const player of players) {
      const dx   = player.x - this.x;
      const dy   = player.y - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < this.catchRadius + player.width / 2) {
        this._catchCooldown = 3; // 3-second immunity after catch
        this.state          = 'patrol';
        this.target         = null;
        this._pickWaypoint();
        return player;
      }
    }
    return null;
  }

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const hover = Math.sin(this._hoverPhase) * 5;
    const bx    = this.x;
    const by    = this.y + hover;
    const light = Math.sin(this._lightPhase);

    ctx.save();

    // ── Detection radius (alert / chase only) ──────────────────────────────
    if (this.state === 'alert' || this.state === 'chase') {
      ctx.beginPath();
      ctx.arc(bx, by, this.detectionRadius, 0, Math.PI * 2);
      ctx.strokeStyle = this.state === 'chase' ? 'rgba(255,50,50,0.35)' : 'rgba(255,200,0,0.25)';
      ctx.lineWidth   = 2;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // ── Body shadow ────────────────────────────────────────────────────────
    ctx.beginPath();
    ctx.ellipse(bx, by + 8, 24, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fill();

    // ── Saucer disc ───────────────────────────────────────────────────────
    ctx.beginPath();
    ctx.ellipse(bx, by, 28, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = this.bodyColor;
    ctx.fill();

    // Disc rim highlight
    ctx.beginPath();
    ctx.ellipse(bx, by - 2, 26, 7, 0, 0, Math.PI);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fill();

    // ── Dome ──────────────────────────────────────────────────────────────
    ctx.beginPath();
    ctx.ellipse(bx, by - 6, 14, 11, 0, Math.PI, 0);
    ctx.fillStyle = this.state === 'chase'
      ? 'rgba(255, 80, 50, 0.8)'
      : 'rgba(200, 240, 255, 0.7)';
    ctx.fill();
    // Dome glare
    ctx.beginPath();
    ctx.ellipse(bx - 4, by - 9, 5, 3, -0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();

    // ── Underside lights (4 alternating) ──────────────────────────────────
    const lightColors = ['#ff5252', '#ffeb3b', '#69f0ae', '#40c4ff'];
    for (let i = 0; i < 4; i++) {
      const a  = (i / 4) * Math.PI * 2 + this._lightPhase * 0.5;
      const lx = bx + Math.cos(a) * 16;
      const ly = by + 6 + Math.sin(a) * 4;
      ctx.beginPath();
      ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
      ctx.fillStyle   = lightColors[i];
      ctx.globalAlpha = 0.6 + (i === Math.floor((light + 1) * 2) % 4 ? 0.4 : 0);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // ── Name label ────────────────────────────────────────────────────────
    ctx.font         = '9px "Courier New", monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle    = 'rgba(0,0,0,0.7)';
    ctx.fillText(`DRONE ${this.name.toUpperCase()}`, bx + 1, by - 25 + hover + 1);
    ctx.fillStyle = this.state === 'chase'
      ? 'rgba(255, 120, 80, 0.95)'
      : 'rgba(200, 240, 255, 0.85)';
    ctx.fillText(`DRONE ${this.name.toUpperCase()}`, bx, by - 25 + hover);

    ctx.restore();
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  _moveToward(tx, ty, speed, dt) {
    const dx   = tx - this.x;
    const dy   = ty - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 1) return;
    this.x += (dx / dist) * speed * dt;
    this.y += (dy / dist) * speed * dt;
  }

  /** Choose a new random waypoint and reset timer */
  _pickWaypoint() {
    const margin = 200;
    this._waypointX     = margin + Math.random() * (this.arenaW - 2 * margin);
    this._waypointY     = margin + Math.random() * (this.arenaH - 2 * margin);
    this._waypointTimer = 3 + Math.random() * 4;
  }

  /**
   * Find the nearest unassigned player within detection radius.
   * In multiplayer, avoids the player already targeted by another drone
   * unless no other option exists.
   * @param {Player[]} players
   * @param {Drone[]}  allDrones
   * @returns {Player|null}
   */
  _nearestPlayer(players, allDrones) {
    // Which players are already targeted by OTHER drones?
    const takenTargets = new Set(
      allDrones.filter(d => d !== this && d.target).map(d => d.target)
    );

    let bestPlayer = null;
    let bestDist   = Infinity;

    for (const player of players) {
      const dx   = player.x - this.x;
      const dy   = player.y - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < this.detectionRadius && dist < bestDist) {
        // Prefer players not already targeted; fall back if no other option
        if (!takenTargets.has(player) || players.length === 1) {
          bestDist   = dist;
          bestPlayer = player;
        }
      }
    }
    return bestPlayer;
  }
}
