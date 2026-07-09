
/* ==========================================================================
   MARS ROBOTICS TRIALS — SPRINT 3 CENTRAL GAME GAME ENGINE (`game.js`)
   ========================================================================== */

class GameEngine {
  constructor() {
    this.canvas = document.getElementById("gameCanvas");
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext("2d");

    // Dimensions Match
    this.canvas.width = 1200;
    this.canvas.height = 800;

    // Simulation Engine Parameters
    this.currentMode = "menu"; // menu, countdown, playing, results
    this.playerCount = 1;
    this.gameTimer = 90;
    this.countdownVal = 3;
    this.highestCombo = 0;
    this.completedMissions = 0;
    this.keys = {};

    // Match Event Trackers
    this.dustStormActive = false;
    this.meteorShowerActive = false;
    this.isCriticalMode = false;
    this.lastMeteorSpawn = 0;

    // Entity Registry
    this.players = [];
    this.collectibles = [];
    this.drones = [];
    this.meteors = [];
    this.speedPads = [];
    this.floatingTexts = [];

    // 13 Rigid Layout Obstacles Matrix
    this.obstacles = [
      { x: 300, y: 220, r: 50 }, { x: 260, y: 340, r: 35 }, { x: 880, y: 180, r: 60 },
      { x: 550, y: 580, r: 65 }, { x: 180, y: 600, r: 40 }, { x: 980, y: 580, r: 55 },
      { x: 620, y: 150, r: 35 }, { x: 440, y: 380, r: 40 }, { x: 760, y: 390, r: 45 },
      { x: 1050, y: 300, r: 30 }, { x: 150, y: 100, r: 25 }, { x: 700, y: 680, r: 38 },
      { x: 380, y: 700, r: 30 }
    ];

    this.researchStation = { x: 600, y: 380, r: 45 };
    this.dustStorms = [{ x: 200, y: 450, r: 100 }, { x: 950, y: 350, r: 120 }];

    this.initKeyboardTracking();
  }

  initKeyboardTracking() {
    window.addEventListener("keydown", (e) => this.keys[e.key.toLowerCase()] = true);
    window.addEventListener("keyup", (e) => this.keys[e.key.toLowerCase()] = false);
  }

  announce(msg) {
    if (window.AudioManager && typeof window.AudioManager.play === 'function') {
      window.AudioManager.play("alert");
    }
    const el = document.getElementById("loadingText");
    if (el) {
      el.innerText = msg;
      el.style.opacity = "1";
    }
  }

  generateMission() {
    this.activeMission = "Collect Resources Across Arena";
    this.missionProgress = 0;
    this.missionTarget = 3;
    const missionEl = document.getElementById("hud-mission");
    if (missionEl) missionEl.innerText = this.activeMission;
  }

  startMatchSetup(count) {
    this.playerCount = count;
    this.currentMode = "countdown";
    this.countdownVal = 3;

    const canvasEl = document.getElementById("gameCanvas");
    const menuEl = document.getElementById("mainMenu");

    if (menuEl) menuEl.classList.add("hidden");
    if (canvasEl) canvasEl.classList.remove("hidden");

    this.players = Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      name: `Player ${i + 1}`,
      x: 100,
      y: 200 + i * 160,
      score: 0,
      combo: 0,
      color: ["#ff4500", "#2563eb", "#059669"][i],
      flashUntil: 0,
      lastCollect: 0,
      speedBoostUntil: 0,
      magnetUntil: 0,
      shieldActive: false
    }));

    this.collectibles = [
      { id: 1, type: "crystal", x: 480, y: 220, points: 10, color: "#67e8f9" },
      { id: 2, type: "mineral", x: 820, y: 480, points: 15, color: "#fcd34d" },
      { id: 3, type: "ice", x: 490, y: 720, points: 20, color: "#38bdf8" },
      { id: 4, type: "crystal", x: 920, y: 120, points: 10, color: "#67e8f9" },
      { id: 5, type: "mineral", x: 220, y: 490, points: 15, color: "#fcd34d" }
    ];

    this.drones = [
      { id: "alpha", name: "Drone Alpha", x: 750, y: 250, tx: 750, ty: 250, r: 150, target: null, speed: 2.3 },
      { id: "beta", name: "Drone Beta", x: 450, y: 550, tx: 450, ty: 550, r: 150, target: null, speed: 2.3 }
    ];

    this.speedPads = [
      { x: 350, y: 450, r: 25 }, { x: 850, y: 350, r: 25 }, { x: 600, y: 650, r: 25 }
    ];

    this.gameTimer = 90;
    this.completedMissions = 0;
    this.highestCombo = 0;
    this.floatingTexts = [];
    this.meteors = [];
    this.dustStormActive = false;
    this.meteorShowerActive = false;
    this.isCriticalMode = false;

    this.generateMission();
    this.runCountdownLoop();
  }

  runCountdownLoop() {
    if (this.currentMode !== "countdown") return;

    const interval = setInterval(() => {
      this.countdownVal--;
      if (this.countdownVal <= 0) {
        clearInterval(interval);
        this.currentMode = "playing";
        this.startGameClock();
        requestAnimationFrame(() => this.gameLoop());
      }
    }, 1000);
  }

  startGameClock() {
    const clock = setInterval(() => {
      if (this.currentMode !== "playing") { clearInterval(clock); return; }
      this.gameTimer--;

      const timerEl = document.getElementById("hud-timer");
      if (timerEl) timerEl.innerText = this.gameTimer;

      // Event Timeline Engine Configuration
      if (this.gameTimer === 70) { this.dustStormActive = true; setTimeout(() => { this.dustStormActive = false; }, 8000); }
      if (this.gameTimer === 55) { this.meteorShowerActive = true; }
      if (this.gameTimer === 45) { this.spawnRareCrystal(); }
      if (this.gameTimer === 35) { this.spawnSupplyDrop(); }
      if (this.gameTimer === 20) { this.isCriticalMode = true; }

      if (this.gameTimer <= 0) {
        clearInterval(clock);
        this.currentMode = "results";
        this.showResultsWindow();
      }
    }, 1000);
  }

  spawnSupplyDrop() {
    this.collectibles.push({ id: Date.now() + 1, type: "supply", x: 600, y: 200, points: 50, color: "#10b981" });
  }

  spawnRareCrystal() {
    this.collectibles.push({ id: Date.now() + 2, type: "rare_crystal", x: 900, y: 250, points: 100, color: "#a855f7", expires: Date.now() + 15000 });
  }

  triggerSupplyReward(player) {
    const rewards = ["points", "speed", "shield"];
    const roll = rewards[Math.floor(Math.random() * rewards.length)];
    if (roll === "points") { p.score += 50; }
    else if (roll === "speed") { player.speedBoostUntil = Date.now() + 5000; }
    else if (roll === "shield") { player.shieldActive = true; }
  }

  gameLoop() {
    if (this.currentMode !== "playing" && this.currentMode !== "countdown") return;
    this.updatePhysics();
    this.renderCanvas();
    requestAnimationFrame(() => this.gameLoop());
  }

  updatePhysics() {
    if (this.currentMode !== "playing") return;

    // Falling Meteors Loop
    if (this.meteorShowerActive && Date.now() - this.lastMeteorSpawn > 3500) {
      this.lastMeteorSpawn = Date.now();
      this.meteors.push({ x: Math.random() * 1000 + 100, y: Math.random() * 600 + 100, r: 35, impactAt: Date.now() + 1200, landed: false });
    }

    this.meteors.forEach((m, index) => {
      if (Date.now() >= m.impactAt && !m.landed) {
        m.landed = true;
        this.players.forEach(p => {
          if (Math.hypot(p.x - m.x, p.y - m.y) < 18 + m.r) {
            p.score = Math.max(0, p.score - 15);
            p.combo = 0;
          }
        });
        setTimeout(() => { this.meteors.splice(index, 1); }, 400);
      }
    });

    // Move Players
    this.players.forEach((p) => {
      let dx = 0, dy = 0;
      let speed = 4.2;

      if (this.dustStormActive) speed = 2.2;
      if (Date.now() < p.speedBoostUntil) speed = 6.5;

      if (p.id === 1) {
        if (this.keys["w"]) dy -= speed; if (this.keys["s"]) dy += speed;
        if (this.keys["a"]) dx -= speed; if (this.keys["d"]) dx += speed;
      } else if (p.id === 2) {
        if (this.keys["arrowup"]) dy -= speed; if (this.keys["arrowdown"]) dy += speed;
        if (this.keys["arrowleft"]) dx -= speed; if (this.keys["arrowright"]) dx += speed;
      } else if (p.id === 3) {
        if (this.keys["i"]) dy -= speed; if (this.keys["k"]) dy += speed;
        if (this.keys["j"]) dx -= speed; if (this.keys["l"]) dx += speed;
      }

      p.x += dx; p.y += dy;
      p.x = Math.max(18, Math.min(1200 - 18, p.x));
      p.y = Math.max(18, Math.min(800 - 18, p.y));
      // Obstacle rigid pushback layout math
      this.obstacles.forEach((o) => {
        const dist = Math.hypot(p.x - o.x, p.y - o.y);
        if (dist < 18 + o.r) {
          const angle = Math.atan2(p.y - o.y, p.x - o.x);
          p.x = o.x + (o.r + 18) * Math.cos(angle);
          p.y = o.y + (o.r + 18) * Math.sin(angle);
        }
      });


      // Obstacle rigid pushback layout
      this.obstacles.forEach((o) => {
        const dist = Math.hypot(p.x - o.x, p.y - o.y);
        if (dist < 18 + o.r) {
          const angle = Math.atan2(p.y - o.y, p.x - o.x);
          p.x = o.x + (o.r + 18) * Math.cos(angle);
          p.y = o.y + (o.r + 18) * Math.sin(angle);
        }
      });

      // Speed boost pads intersection
      if (this.gameTimer <= 45) {
        this.speedPads.forEach(pad => {
          if (Math.hypot(p.x - pad.x, p.y - pad.y) < 18 + pad.r && p.speedBoostUntil < Date.now()) {
            p.score += 30;
            p.speedBoostUntil = Date.now() + 3000;
          }
        });
      }

      // Resource Collection
      this.collectibles.forEach((item, index) => {
        if (Math.hypot(p.x - item.x, p.y - item.y) < 18 + 12) {
          let points = item.points * (this.isCriticalMode ? 2 : 1);
          p.combo++;
          p.score += points;
          p.lastCollect = Date.now();

          if (item.type === "supply") this.triggerSupplyReward(p);

          this.collectibles.splice(index, 1);
          if (item.type !== "supply" && item.type !== "rare_crystal") {
            this.collectibles.push({ id: Date.now(), type: item.type, x: Math.random() * 800 + 200, y: Math.random() * 500 + 150, points: item.points, color: item.color });
          }
        }
      });

      if (p.combo > 0 && Date.now() - p.lastCollect > 5000) p.combo = 0;
    });

    // Drone Automation Logic Routing updates
    this.drones.forEach((d) => {
      let nearestId = null;
      let minDist = d.r;

      this.players.forEach(p => {
        const dist = Math.hypot(p.x - d.x, p.y - d.y);
        if (dist < minDist) { minDist = dist; nearestId = p.id; }
      });

      if (nearestId !== null) {
        const victim = this.players.find(p => p.id === nearestId);
        const angle = Math.atan2(victim.y - d.y, victim.x - d.x);
        d.x += Math.cos(angle) * (d.speed + 1.2);
        d.y += Math.sin(angle) * (d.speed + 1.2);

        if (Math.hypot(victim.x - d.x, victim.y - d.y) < 18 + 12 && Date.now() > victim.flashUntil) {
          if (victim.shieldActive) {
            victim.shieldActive = false;
            victim.flashUntil = Date.now() + 1000;
          } else {
            victim.score = Math.max(0, victim.score - 20);
            victim.combo = 0;
            victim.flashUntil = Date.now() + 1500;
            victim.x = 100; victim.y = 200 + (victim.id - 1) * 160;
          }
        }
        } else {
        if (Math.hypot(d.x - d.tx, d.y - d.ty) < 20) {
          d.tx = Math.random() * 1000 + 100; d.ty = Math.random() * 600 + 100;
        }
        const angle = Math.atan2(d.ty - d.y, d.tx - d.x);
        d.x += Math.cos(angle) * d.speed; d.y += Math.sin(angle) * d.speed;
        }


    renderCanvas() {
      if (!this.ctx) return;
      this.ctx.clearRect(0, 0, 1200, 800);
      // Render all 13 layout rocks
      this.obstacles.forEach(o => {
        this.ctx.fillStyle = "#261610"; 
        this.ctx.strokeStyle = "#4d3122"; 
        this.ctx.lineWidth = 3;
        this.ctx.beginPath(); 
        this.ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); 
        this.ctx.fill(); 
        this.ctx.stroke();
      });
    }
      window.GameInstance = new GameEngine(); 