/**
 * game.js
 * Sprint 3 — Complete game engine.
 *
 * State machine: 'menu' → 'countdown' → 'playing' → 'results'
 *
 * Systems added in Sprint 3:
 *  - Multi-player (1-3 rovers, per-slot controls + joystick)
 *  - 90-second match timer with Mission Critical finale
 *  - Animated 3-2-1-MISSION START countdown on canvas
 *  - Collectibles (crystal / mineral / ice / artifact)
 *  - Two patrol drones (Alpha, Beta) with chase AI
 *  - Side-mission system + Research Station
 *  - Combo system (3/5/10 streak bonuses)
 *  - Rare artifact (once per match at t≈55 s)
 *  - Floating score text, screen shake, confetti
 *  - Per-player HUD panels, match timer, mission bar
 */

const ARENA_W        = 4000;
const ARENA_H        = 2800;
const MATCH_DURATION = 90;
const CRITICAL_TIME  = 20;

const CONTROL_MAPS = {
  wasd  : { up:'KeyW',    down:'KeyS',    left:'KeyA',    right:'KeyD'        },
  arrows: { up:'ArrowUp', down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight' },
  ijkl  : { up:'KeyI',    down:'KeyK',    left:'KeyJ',    right:'KeyL'        },
};

class Game {
  constructor(canvas, ui, audio) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d');
    this.ui     = ui;
    this.audio  = audio;

    this.state      = 'menu';
    this.numPlayers = 1;

    // ── Entities ─────────────────────────────────────────────────────────
    /** @type {Player[]} */     this.players = [];
    /** @type {Drone[]} */      this.drones  = [];
    /** @type {VirtualJoystick[]} */ this.joysticks = [];

    this.collectibles = new CollectiblesManager();
    this.missions     = new MissionManager();
    /** @type {ResearchStation|null} */ this.station = null;

    // ── Match state ───────────────────────────────────────────────────────
    this.matchTimer        = MATCH_DURATION;
    this._artifactSpawned  = false;
    this._artifactElapsed  = 0;
    this._lastTriggerPlayer = null;

    // ── Countdown ─────────────────────────────────────────────────────────
    this._cdPhase = 3;   // 3 → 2 → 1 → 0 (GO)
    this._cdTimer = 1.0;

    // ── Camera ────────────────────────────────────────────────────────────
    this._cam     = { x: ARENA_W / 2, y: ARENA_H / 2 };
    this._camDamp = 0.09;

    // ── Effects ───────────────────────────────────────────────────────────
    this._floatingTexts = [];   // {x,y,text,color,life,maxLife,vy}
    this._shake         = { x:0, y:0, intensity:0, timer:0 };
    this._confetti      = [];

    // ── Background visuals ────────────────────────────────────────────────
    this._stars   = [];
    this._craters = [];
    this._rocks   = [];
    this._dust    = [];
    this._buildStarfield();
    this._buildArenaFeatures();

    // ── Keyboard ──────────────────────────────────────────────────────────
    this._keys = {};
    this._onKeyDown = e => {
      this._keys[e.code] = true;
      if (this.state === 'playing' &&
          ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))
        e.preventDefault();
    };
    this._onKeyUp = e => { this._keys[e.code] = false; };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup',   this._onKeyUp);

    // ── Resize ────────────────────────────────────────────────────────────
    this._resizeTimeout = null;
    this._onResize      = () => {
      clearTimeout(this._resizeTimeout);
      this._resizeTimeout = setTimeout(() => this._sizeCanvas(), 80);
    };
    window.addEventListener('resize', this._onResize);

    this._rafHandle = null;
    this._lastTime  = 0;
  }

  // ─── Public API ───────────────────────────────────────────────────────────

  /**
   * Called by script.js after mode selection.
   * @param {number} n - 1 | 2 | 3
   */
  startWithMode(n) {
    this.numPlayers = Math.min(3, Math.max(1, n));
    this.state = 'menu'; // prevent _update running until countdown
    this._sizeCanvas();
    this.ui.showGame();
    this._initMatch();
    this._startCountdown();
    this._lastTime = performance.now();
    this._loop(this._lastTime);
  }

  pause()  {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    cancelAnimationFrame(this._rafHandle);
    this.audio.stopEngineSound();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state     = 'playing';
    this._lastTime = performance.now();
    this.audio.startEngineSound();
    this._loop(this._lastTime);
  }

  destroy() {
    cancelAnimationFrame(this._rafHandle);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup',   this._onKeyUp);
    window.removeEventListener('resize',  this._onResize);
    this.joysticks.forEach(j => j.destroy());
    this.audio.stopEngineSound();
  }

  // ─── Initialisation ───────────────────────────────────────────────────────

  _initMatch() {
    // Player start positions (staggered so rovers don't overlap)
    const starts = [
      [ARENA_W / 2,       ARENA_H / 2],
      [ARENA_W / 2 - 130, ARENA_H / 2 + 100],
      [ARENA_W / 2 + 130, ARENA_H / 2 + 100],
    ];

    this.players = [];
    for (let i = 0; i < this.numPlayers; i++) {
      const [sx, sy] = starts[i];
      const p = new Player(sx, sy, ARENA_W, ARENA_H, i);
      p.audio  = this.audio;
      this.players.push(p);
    }

    // Snap camera to player centroid immediately
    this._snapCamera();

    // Drones
    this.drones = [
      new Drone('Alpha', 350,        350,        '#e64a19', ARENA_W, ARENA_H),
      new Drone('Beta',  ARENA_W-350, ARENA_H-350,'#7b1fa2', ARENA_W, ARENA_H),
    ];

    // Collectibles
    this.collectibles.init(ARENA_W, ARENA_H);

    // Research station + missions
    this.station = new ResearchStation(ARENA_W, ARENA_H);

    this.missions = new MissionManager();
    this.missions.onComplete(tmpl => {
      const p = this._lastTriggerPlayer || this.players[0];
      if (p) p.score = Math.max(0, p.score + tmpl.reward);
      const bonus = tmpl.reward;
      if (p) this._addFloatingText(
        `MISSION ✓ +${bonus}!`, p.x, p.y - 55, '#4caf50'
      );
      this.audio.playSfx('mission_complete');
      this.ui.notify(`✓ MISSION COMPLETE (+${bonus}) → ${this.missions.active?.label ?? ''}`);
    });
    this.missions.start();

    // Joysticks
    this.joysticks.forEach(j => j.destroy());
    const jColors = this.players.map(p => p.accentColor);
    this.joysticks = createJoysticks(this.canvas, this.numPlayers, jColors);

    // Match state
    this.matchTimer       = MATCH_DURATION;
    this._artifactSpawned = false;
    this._artifactElapsed = 0;
    this._lastTriggerPlayer = null;

    // Effects
    this._floatingTexts = [];
    this._shake         = { x:0, y:0, intensity:0, timer:0 };
    this._confetti      = [];

    // Ambient dust
    this._initAmbientDust();

    // Engine sound
    this.audio.startEngineSound();
    this.audio.setEngineSpeed(0);
  }

  // ─── Countdown ────────────────────────────────────────────────────────────

  _startCountdown() {
    this.state    = 'countdown';
    this._cdPhase = 3;
    this._cdTimer = 1.05;
    this.audio.playSfx('countdown');
  }

  _updateCountdown(dt) {
    this._cdTimer -= dt;
    if (this._cdTimer > 0) return;

    if (this._cdPhase > 1) {
      this._cdPhase--;
      this._cdTimer = 1.0;
      this.audio.playSfx('countdown');
    } else if (this._cdPhase === 1) {
      this._cdPhase = 0;       // GO phase
      this._cdTimer = 1.2;
      this.audio.playSfx('countdown_go');
    } else {
      this.state = 'playing';  // countdown done
    }
  }

  // ─── Game Loop ────────────────────────────────────────────────────────────

  _loop(ts) {
    const dt = Math.min((ts - this._lastTime) / 1000, 0.1);
    this._lastTime = ts;
    this._update(dt);
    this._draw();
    this._rafHandle = requestAnimationFrame(this._loop.bind(this));
  }

  _update(dt) {
    if (this.state === 'countdown') { this._updateCountdown(dt); return; }
    if (this.state === 'results')   { this._updateEffects(dt); return; }
    if (this.state !== 'playing')   return;

    // ── Match timer ───────────────────────────────────────────────────────
    this.matchTimer -= dt;
    if (this.matchTimer <= 0) { this.matchTimer = 0; this._endMatch(); return; }

    const critical = this.matchTimer <= CRITICAL_TIME;

    // ── Rare artifact (spawns at ~55 s elapsed, i.e. 35 s remaining) ─────
    this._artifactElapsed += dt;
    if (!this._artifactSpawned && this._artifactElapsed >= 55) {
      this._artifactSpawned = true;
      this.collectibles.spawnArtifact();
      this.ui.notify('⚠ MISSION CONTROL: Rare Artifact Detected! — 15 seconds!');
      this.audio.playSfx('collect_artifact');
    }

    // ── Input + players ───────────────────────────────────────────────────
    for (let i = 0; i < this.players.length; i++) {
      this._applyInput(this.players[i], this.joysticks[i]);
      this.players[i].update(dt);
    }

    // Engine pitch for P1
    if (this.players[0]) {
      const ratio = this.players[0].speed / this.players[0].MAX_SPEED;
      ratio > 0.02 ? this.audio.setEngineSpeed(ratio) : this.audio.setEngineSpeed(0);
    }

    // ── Systems ───────────────────────────────────────────────────────────
    this.collectibles.update(dt);
    this.station.update(dt);
    for (const d of this.drones) d.update(dt, this.players, this.drones);

    // ── Collisions ────────────────────────────────────────────────────────
    this._checkCollisions(critical);

    // ── Effects + camera ──────────────────────────────────────────────────
    this._updateEffects(dt);
    this._updateCamera(dt);
    this._updateAmbientDust(dt);
  }

  // ─── Collisions ───────────────────────────────────────────────────────────

  _checkCollisions(critical) {
    // Collectibles → players
    const hits = this.collectibles.checkCollisions(this.players, critical);
    for (const hit of hits) {
      this._lastTriggerPlayer = hit.player;
      const result = hit.player.onCollect(hit.points);

      this.missions.onCollect(hit.type);

      // Floating text
      let label = `+${result.pts}`;
      if (result.bonus > 0) label += `  COMBO +${result.bonus}!`;
      this._addFloatingText(label, hit.player.x, hit.player.y - 44, hit.player.accentColor);

      // Sound
      const sfxMap = { crystal:'collect_crystal', mineral:'collect_mineral',
                        ice:'collect_ice', artifact:'collect_artifact' };
      this.audio.playSfx(sfxMap[hit.type] || 'collect_crystal');
      if (result.comboLevel > 0) this.audio.playSfx('combo');
      if (hit.type === 'artifact') this._triggerShake(10, 0.45);
    }

    // Drones → players
    for (const drone of this.drones) {
      const caught = drone.checkCatch(this.players);
      if (caught) {
        caught.onDroneHit();
        this.audio.playSfx('drone_hit');
        this._triggerShake(14, 0.5);
        this._addFloatingText(
          '−20  CAUGHT!', caught._startX, caught._startY - 44, '#ff5252'
        );
      }
    }

    // Research station
    if (this.missions.active?.type === 'station') {
      const visitor = this.station.checkVisit(this.players);
      if (visitor) {
        this._lastTriggerPlayer = visitor;
        this.station.triggerVisit();
        this.missions.onStationVisit();
      }
    }
  }

  // ─── End Match ────────────────────────────────────────────────────────────

  _endMatch() {
    this.state = 'results';
    this.audio.stopEngineSound();
    this.audio.playSfx('match_end');
    this._spawnConfetti();

    this.ui.showResults(
      {
        players    : this.players.map(p => ({
          label : p.label,
          name  : p.name,
          score : p.score,
          combo : p.highCombo,
          color : p.accentColor,
        })),
        missions   : this.missions.completedCount,
        numPlayers : this.numPlayers,
      },
      // Play Again
      () => {
        this.ui.hideResults();
        this._cleanupMatch();
        this.ui.showModeSelect(n => this.startWithMode(n));
      },
      // Leaderboard
      () => {
        this.ui.showLeaderboard(
          () => this.ui.hideLeaderboard(),
          () => { this.ui.hideLeaderboard(); this._goToMenu(); }
        );
      },
      // Main Menu
      () => this._goToMenu()
    );
  }

  _goToMenu() {
    this.ui.hideResults();
    this._cleanupMatch();
    this.state = 'menu';
    this.ui.showMenu();
  }

  _cleanupMatch() {
    cancelAnimationFrame(this._rafHandle);
    this.audio.stopEngineSound();
    this.joysticks.forEach(j => j.destroy());
    this.joysticks = [];
    this.players   = [];
    this.drones    = [];
    this._confetti = [];
  }

  // ─── Input ────────────────────────────────────────────────────────────────

  _applyInput(player, joystick) {
    const map  = CONTROL_MAPS[player.controlScheme] || CONTROL_MAPS.wasd;
    const k    = this._keys;
    const jv   = joystick?.vector ?? { x: 0, y: 0 };
    const DEAD = 0.18;

    player.input.up    = !!(k[map.up])    || jv.y < -DEAD;
    player.input.down  = !!(k[map.down])  || jv.y >  DEAD;
    player.input.left  = !!(k[map.left])  || jv.x < -DEAD;
    player.input.right = !!(k[map.right]) || jv.x >  DEAD;
  }

  // ─── Camera ───────────────────────────────────────────────────────────────

  _updateCamera(dt) {
    if (this.players.length === 0) return;
    // Follow centroid of all players
    let cx = 0, cy = 0;
    for (const p of this.players) { cx += p.x; cy += p.y; }
    cx /= this.players.length;
    cy /= this.players.length;
    this._cam.x += (cx - this._cam.x) * this._camDamp;
    this._cam.y += (cy - this._cam.y) * this._camDamp;
    this._clampCamera();
  }

  _clampCamera() {
    const hw = this.canvas.width  / 2;
    const hh = this.canvas.height / 2;
    this._cam.x = Math.max(hw, Math.min(ARENA_W - hw, this._cam.x));
    this._cam.y = Math.max(hh, Math.min(ARENA_H - hh, this._cam.y));
  }

  _snapCamera() {
    if (this.players.length === 0) return;
    let cx = 0, cy = 0;
    for (const p of this.players) { cx += p.x; cy += p.y; }
    this._cam.x = cx / this.players.length;
    this._cam.y = cy / this.players.length;
    this._clampCamera();
  }

  // ─── Effects ──────────────────────────────────────────────────────────────

  _addFloatingText(text, x, y, color) {
    this._floatingTexts.push({
      x, y, text, color,
      vy: -55, life: 1.5, maxLife: 1.5,
    });
  }

  _triggerShake(intensity, duration) {
    this._shake.intensity = Math.max(this._shake.intensity, intensity);
    this._shake.timer     = Math.max(this._shake.timer, duration);
  }

  _spawnConfetti() {
    const colors = ['#ffab00','#ff5722','#4caf50','#2196f3','#9c27b0','#ffffff','#ff80ab'];
    for (let i = 0; i < 110; i++) {
      this._confetti.push({
        x   : Math.random() * (this.canvas.width  || 800),
        y   : -20 - Math.random() * 300,
        vx  : (Math.random() - 0.5) * 160,
        vy  : 80  + Math.random() * 160,
        r   : 3   + Math.random() * 5,
        rot : Math.random() * Math.PI * 2,
        rotV: (Math.random() - 0.5) * 9,
        color: colors[Math.floor(Math.random() * colors.length)],
        life : 1,
      });
    }
  }

  _updateEffects(dt) {
    // Floating texts
    for (const t of this._floatingTexts) {
      t.y    += t.vy * dt;
      t.life -= dt;
    }
    this._floatingTexts = this._floatingTexts.filter(t => t.life > 0);

    // Screen shake decay
    if (this._shake.timer > 0) {
      this._shake.timer = Math.max(0, this._shake.timer - dt);
      if (this._shake.timer > 0) {
        this._shake.x = (Math.random() - 0.5) * this._shake.intensity * 2;
        this._shake.y = (Math.random() - 0.5) * this._shake.intensity * 2;
      } else {
        this._shake.x = 0; this._shake.y = 0; this._shake.intensity = 0;
      }
    }

    // Confetti
    for (const p of this._confetti) {
      p.x   += p.vx  * dt;
      p.y   += p.vy  * dt;
      p.vy  += 120   * dt;
      p.rot += p.rotV * dt;
      p.life -= dt * 0.18;
    }
    this._confetti = this._confetti.filter(
      p => p.life > 0 && p.y < (this.canvas.height || 600) + 60
    );
  }

  // ─── Master Draw ──────────────────────────────────────────────────────────

  _draw() {
    const { ctx, canvas } = this;

    // Screen shake transform
    ctx.save();
    if (this._shake.timer > 0) ctx.translate(this._shake.x, this._shake.y);

    // 1. Sky (screen-space)
    this._drawSky();
    this._drawStars();

    // 2. World-space content (camera transform)
    ctx.save();
    ctx.translate(
      Math.round(canvas.width  / 2 - this._cam.x),
      Math.round(canvas.height / 2 - this._cam.y)
    );
    this._drawGround();
    this._drawArenaEdges();
    if (this.station) this.station.draw(ctx);
    this.collectibles.draw(ctx);
    for (const d of this.drones) d.draw(ctx);
    for (const p of this.players) p.draw(ctx);
    this._drawFloatingTexts(ctx, true);
    ctx.restore();

    // 3. Screen-space overlays
    this._drawHorizonHaze();
    this._drawAmbientDust();
    this._drawFloatingTexts(ctx, false); // screen-space floaters (none currently)

    // Joysticks
    for (const j of this.joysticks) j.draw(ctx);

    // HUD
    if (this.state === 'playing') this._drawHUD();
    if (this.state === 'countdown') this._drawCountdown();

    // Confetti (always in results)
    if (this._confetti.length > 0) this._drawConfetti(ctx);

    ctx.restore(); // shake
  }

  // ─── Countdown Render ─────────────────────────────────────────────────────

  _drawCountdown() {
    const { ctx, canvas } = this;
    const cx = canvas.width / 2, cy = canvas.height / 2;

    // Dim overlay
    ctx.fillStyle = 'rgba(0,0,0,0.50)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';

    if (this._cdPhase > 0) {
      // Animated number (grows in, fades out at end of phase)
      const t     = 1 - this._cdTimer;
      const scale = t < 0.25 ? 1.5 - t * 2 : 1.0;  // shrinks from 1.5→1 as it appears
      const alpha = Math.min(1, this._cdTimer * 2.5);

      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.globalAlpha  = alpha;
      ctx.font         = 'bold 180px "Courier New", monospace';
      ctx.shadowColor  = '#ffab00';
      ctx.shadowBlur   = 60;
      ctx.fillStyle    = '#ffab00';
      ctx.fillText(String(this._cdPhase), 0, 0);
    } else {
      // "MISSION START"
      const alpha = Math.min(1, this._cdTimer);
      ctx.translate(cx, cy);
      ctx.globalAlpha  = alpha;
      ctx.font         = `bold ${Math.min(70, Math.floor(canvas.width / 12))}px "Courier New", monospace`;
      ctx.shadowColor  = '#69f0ae';
      ctx.shadowBlur   = 40;
      ctx.fillStyle    = '#69f0ae';
      ctx.fillText('MISSION START', 0, 0);
    }
    ctx.restore();
  }

  // ─── HUD ──────────────────────────────────────────────────────────────────

  _drawHUD() {
    const { ctx, canvas } = this;
    const W = canvas.width, H = canvas.height;
    const critical = this.matchTimer <= CRITICAL_TIME;

    // ── Timer ─────────────────────────────────────────────────────────────
    const secs = Math.ceil(this.matchTimer);
    const min  = String(Math.floor(secs / 60)).padStart(2, '0');
    const sec  = String(secs % 60).padStart(2, '0');
    const timeStr = `${min}:${sec}`;

    ctx.save();
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'top';

    if (critical) {
      // Flashing red pulse
      const pulse = Math.sin(Date.now() / 120) > 0;
      ctx.fillStyle = pulse ? '#ff1744' : '#ff6b6b';
      ctx.font      = 'bold 44px "Courier New", monospace';
      ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 20;

      ctx.fillText('⚠ MISSION CRITICAL ⚠', W / 2, 8);
      ctx.font = 'bold 28px "Courier New", monospace';
      ctx.fillText(timeStr, W / 2, 56);
    } else {
      ctx.fillStyle = 'rgba(255,171,0,0.85)';
      ctx.font      = 'bold 32px "Courier New", monospace';
      ctx.shadowColor = 'rgba(255,171,0,0.4)'; ctx.shadowBlur = 12;
      ctx.fillText(timeStr, W / 2, 12);
    }
    ctx.shadowBlur = 0;

    // ── Mission bar ───────────────────────────────────────────────────────
    if (this.missions.active) {
      const mLabel  = this.missions.hudText;
      const mProg   = this.missions.progress;
      const barW    = Math.min(360, W * 0.4);
      const barX    = W / 2 - barW / 2;
      const barY    = critical ? 88 : 54;

      ctx.fillStyle = 'rgba(255,171,0,0.65)';
      ctx.font      = '10px "Courier New", monospace';
      ctx.fillText(mLabel, W / 2, barY);

      // Progress track
      ctx.fillStyle = 'rgba(255,171,0,0.12)';
      ctx.fillRect(barX, barY + 14, barW, 4);
      ctx.fillStyle = critical ? '#ff6d00' : '#ffab00';
      ctx.fillRect(barX, barY + 14, barW * mProg, 4);
    }
    ctx.restore();

    // ── Player panels ─────────────────────────────────────────────────────
    const panelW = 160, panelH = 72, gap = 10;
    const totalW = this.players.length * (panelW + gap) - gap;
    const startX = 12;
    const panelY = H - panelH - 12;

    this.players.forEach((player, i) => {
      const px = startX + i * (panelW + gap);
      this._drawPlayerPanel(ctx, player, px, panelY, panelW, panelH, critical);
    });

    // ── Compass (top-right) ───────────────────────────────────────────────
    if (this.players[0]) this._drawCompass(ctx, W - 40, 40, this.players[0]);
  }

  _drawPlayerPanel(ctx, player, x, y, w, h, critical) {
    ctx.save();

    // Panel background
    ctx.fillStyle = 'rgba(10,5,0,0.72)';
    ctx.strokeStyle = player.accentColor;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 0.6;
    ctx.strokeRect(x, y, w, h);
    ctx.globalAlpha = 1;

    // Label
    ctx.font      = `bold 11px "Courier New", monospace`;
    ctx.fillStyle = player.accentColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${player.label} — ${player.name}`, x + 8, y + 8);

    // Score
    ctx.font      = 'bold 22px "Courier New", monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(player.score).padStart(5, '0'), x + 8, y + 24);

    // Combo
    if (player.comboCount >= 3) {
      const comboColors = { 3:'#ffab00', 5:'#ff6d00', 10:'#ff1744' };
      const level = player.comboCount >= 10 ? 10 : player.comboCount >= 5 ? 5 : 3;
      ctx.font      = '10px "Courier New", monospace';
      ctx.fillStyle = comboColors[level] || '#ffab00';
      ctx.fillText(`COMBO ×${player.comboCount}`, x + 8, y + 50);
    }

    // Speed bar (right side)
    const ratio = player.speed / player.MAX_SPEED;
    const bx    = x + w - 18;
    ctx.fillStyle = 'rgba(255,171,0,0.15)';
    ctx.fillRect(bx, y + 8, 8, h - 16);
    ctx.fillStyle = critical ? '#ff6d00' : player.accentColor;
    ctx.fillRect(bx, y + 8 + (h - 16) * (1 - ratio), 8, (h - 16) * ratio);

    ctx.restore();
  }

  _drawCompass(ctx, cx, cy, player) {
    const R = 20;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,171,0,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();

    const a = player.angle;
    ctx.strokeStyle = 'rgba(255,171,0,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * (R - 4), cy + Math.sin(a) * (R - 4));
    ctx.stroke();

    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,200,80,0.9)'; ctx.fill();
    ctx.font = '8px "Courier New"'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,171,0,0.55)';
    ctx.fillText('N', cx, cy - R - 4);
    ctx.restore();
  }

  // ─── Floating Texts ───────────────────────────────────────────────────────

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {boolean} worldSpace - true = apply cam offset; false = screen coords
   */
  _drawFloatingTexts(ctx, worldSpace) {
    for (const t of this._floatingTexts) {
      const alpha = Math.min(1, t.life / t.maxLife * 2);
      ctx.save();
      ctx.globalAlpha  = alpha;
      ctx.font         = 'bold 14px "Courier New", monospace';
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle    = 'rgba(0,0,0,0.5)';
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }

  // ─── Confetti ─────────────────────────────────────────────────────────────

  _drawConfetti(ctx) {
    ctx.save();
    for (const p of this._confetti) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, p.life);
      ctx.fillStyle   = p.color;
      ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      ctx.restore();
    }
    ctx.restore();
  }

  // ─── Background Layers ────────────────────────────────────────────────────

  _drawSky() {
    const { ctx, canvas } = this;
    const skyH = canvas.height * 0.52;
    const grad = ctx.createLinearGradient(0, 0, 0, skyH);
    grad.addColorStop(0.00, '#0a0005');
    grad.addColorStop(0.45, '#1a0820');
    grad.addColorStop(0.80, '#5c1a00');
    grad.addColorStop(1.00, '#9a2e0c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, skyH);
  }

  _drawStars() {
    const { ctx, canvas } = this;
    const skyH = canvas.height * 0.50;
    ctx.save();
    for (const s of this._stars) {
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle   = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.xFrac * canvas.width, s.yFrac * skyH, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  _drawHorizonHaze() {
    const { ctx, canvas } = this;
    const horizon = canvas.height * 0.50;
    const grad    = ctx.createLinearGradient(0, horizon - 10, 0, horizon + 50);
    grad.addColorStop(0,   'rgba(160,70,15,0)');
    grad.addColorStop(0.4, 'rgba(160,70,15,0.22)');
    grad.addColorStop(1,   'rgba(160,70,15,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, horizon - 10, canvas.width, 60);
  }

  _drawGround() {
    const { ctx } = this;
    const W = ARENA_W, H = ARENA_H;
    const grad = ctx.createRadialGradient(W/2,H/2,0, W/2,H/2,Math.max(W,H)*0.7);
    grad.addColorStop(0,   '#7a2600');
    grad.addColorStop(0.5, '#6a2000');
    grad.addColorStop(1,   '#4a1800');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle dune bands
    ctx.save();
    ctx.globalAlpha = 0.07;
    for (let y = 0; y < H; y += 28) {
      ctx.fillStyle = (Math.floor(y / 28) % 2 === 0) ? '#ff6030' : '#300800';
      ctx.fillRect(0, y, W, 14);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Craters
    ctx.save();
    for (const c of this._craters) {
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(80,20,0,0.6)';
      ctx.lineWidth   = c.r * 0.15;
      ctx.stroke();
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 0.7, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(30,8,0,${c.depth})`; ctx.fill();
    }
    ctx.restore();

    // Rocks
    ctx.save();
    for (const rk of this._rocks) {
      ctx.save();
      ctx.translate(rk.x, rk.y); ctx.rotate(rk.angle);
      ctx.fillStyle = rk.color;
      ctx.beginPath(); ctx.ellipse(0,0,rk.w,rk.h,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = 'rgba(160,100,60,0.2)';
      ctx.beginPath(); ctx.ellipse(-rk.w*0.2,-rk.h*0.3,rk.w*0.4,rk.h*0.3,0,0,Math.PI*2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawArenaEdges() {
    const { ctx } = this;
    const W = ARENA_W, H = ARENA_H, E = 40;
    const edge = (x,y,w,h,gx0,gy0,gx1,gy1) => {
      const g = ctx.createLinearGradient(gx0,gy0,gx1,gy1);
      g.addColorStop(0, 'rgba(200,30,10,0.55)');
      g.addColorStop(1, 'rgba(200,30,10,0)');
      ctx.fillStyle = g; ctx.fillRect(x,y,w,h);
    };
    edge(0,0,E,H, E,0,0,0);          // left
    edge(W-E,0,E,H, W-E,0,W,0);      // right
    edge(0,0,W,E, 0,E,0,0);          // top
    edge(0,H-E,W,E, 0,H-E,0,H);      // bottom

    ctx.strokeStyle = 'rgba(255,50,20,0.35)'; ctx.lineWidth = 2;
    const cs = 20;
    [[8,8],[W-8,8],[8,H-8],[W-8,H-8]].forEach(([x,y]) => {
      ctx.strokeRect(x-cs/2,y-cs/2,cs,cs);
    });
    ctx.lineWidth = 1;
  }

  // ─── Ambient dust (screen-space) ──────────────────────────────────────────

  _initAmbientDust() {
    this._dust = [];
    for (let i = 0; i < 45; i++) this._dust.push(this._newDust(true));
  }

  _newDust(scatter) {
    const W = this.canvas.width || 800, H = this.canvas.height || 600;
    const gy = H * 0.52;
    return {
      x: scatter ? Math.random() * W : -10,
      y: gy + Math.random() * (H - gy) * 0.6,
      r: 0.6 + Math.random() * 1.8,
      spd: 15 + Math.random() * 40,
      alpha: 0.04 + Math.random() * 0.14,
      dy: (Math.random() - 0.5) * 4,
    };
  }

  _updateAmbientDust(dt) {
    const W = this.canvas.width;
    for (const p of this._dust) {
      p.x += p.spd * dt; p.y += p.dy * dt;
      if (p.x > W + 10) Object.assign(p, this._newDust(false));
    }
  }

  _drawAmbientDust() {
    const { ctx } = this;
    ctx.save();
    for (const p of this._dust) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle   = '#c8602a';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // ─── Procedural generation ────────────────────────────────────────────────

  _buildStarfield() {
    this._stars = [];
    for (let i = 0; i < 200; i++) {
      this._stars.push({
        xFrac: Math.random(), yFrac: Math.random(),
        r: Math.random() < 0.08 ? 1.5 : 0.7,
        alpha: 0.3 + Math.random() * 0.7,
      });
    }
  }

  _buildArenaFeatures() {
    this._craters = [];
    for (let i = 0; i < 60; i++) {
      this._craters.push({
        x: Math.random() * ARENA_W, y: Math.random() * ARENA_H,
        r: 18 + Math.random() * 70, depth: 0.25 + Math.random() * 0.4,
      });
    }
    this._rocks = [];
    for (let i = 0; i < 200; i++) {
      const sh = Math.floor(60 + Math.random() * 50);
      this._rocks.push({
        x: Math.random() * ARENA_W, y: Math.random() * ARENA_H,
        w: 5 + Math.random() * 22, h: 4 + Math.random() * 14,
        angle: Math.random() * Math.PI,
        color: `rgb(${sh},${Math.floor(sh*0.45)},${Math.floor(sh*0.2)})`,
      });
    }
  }

  // ─── Resize ───────────────────────────────────────────────────────────────

  _sizeCanvas() {
    this.canvas.width  = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this._initAmbientDust();
    this._clampCamera();
  }
}
