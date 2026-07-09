/**
 * script.js
 * Entry point for Mars Robotics Trials — Sprint 3.
 *
 * Flow:
 *  1. Simulated loading sequence → main menu
 *  2. "Start Trial" → mode-select overlay (1 / 2 / 3 players)
 *  3. Mode selected → game.startWithMode(n) → 3-2-1 countdown → gameplay
 *  4. Match ends (90 s) → results overlay
 *  5. Results: Play Again → mode select  |  Main Menu → step 1
 */

const LOAD_STEPS = [
  { pct:  5, label: 'Establishing uplink…'         },
  { pct: 15, label: 'Calibrating sensors…'          },
  { pct: 28, label: 'Loading terrain maps…'         },
  { pct: 42, label: 'Initialising physics core…'    },
  { pct: 57, label: 'Deploying arena boundaries…'   },
  { pct: 70, label: 'Configuring drone protocols…'  },
  { pct: 82, label: 'Uploading mission data…'       },
  { pct: 93, label: 'Syncing audio systems…'        },
  { pct:100, label: 'Systems ready.'                },
];

const STEP_DURATION = 220; // ms

// ─── DOM references ───────────────────────────────────────────────────────────

const canvas        = document.getElementById('gameCanvas');
const loadingScreen = document.getElementById('loadingScreen');
const loadingBar    = document.getElementById('loadingBar');
const loadingText   = document.getElementById('loadingText');
const mainMenu      = document.getElementById('mainMenu');

// ─── Instantiate managers ─────────────────────────────────────────────────────

const audio = new AudioManager();

const ui = new UIManager({
  loadingScreen,
  loadingBar,
  loadingText,
  mainMenu,
  canvas,
});

const game = new Game(canvas, ui, audio);

// ─── Sub-screens (How to Play / Credits) ──────────────────────────────────────

function showHowToPlay() {
  if (document.getElementById('howToPlayScreen')) return;

  const screen = document.createElement('div');
  screen.id        = 'howToPlayScreen';
  screen.className = 'sub-screen';
  screen.innerHTML = `
    <div class="panel">
      <h2>How to Play</h2>
      <ul>
        <li>Collect Energy Crystals (+10), Mineral Samples (+15) &amp; Ice Samples (+20)</li>
        <li>Avoid Drone Alpha &amp; Drone Beta — getting caught costs −20 pts</li>
        <li>Complete side-missions for bonus points</li>
        <li>Chain collects quickly for Combo bonuses  (×3/×5/×10)</li>
        <li>Watch for the Rare Artifact — worth 100 pts but only lasts 15 s!</li>
        <li>Final 20 s: MISSION CRITICAL — all points doubled</li>
      </ul>
      <h3 style="margin-top:20px;margin-bottom:10px;font-family:var(--font-mono);letter-spacing:.2em;color:var(--accent-amber)">Controls</h3>
      <ul>
        <li>Player 1 &nbsp;— W A S D</li>
        <li>Player 2 &nbsp;— Arrow Keys</li>
        <li>Player 3 &nbsp;— I J K L</li>
        <li>Android &nbsp;&nbsp;— Virtual joystick (bottom of screen)</li>
      </ul>
      <button class="menu-btn back-btn" id="howToPlayBack">&#8592; Back</button>
    </div>`;

  document.body.appendChild(screen);
  document.getElementById('howToPlayBack').addEventListener('click', () => {
    screen.classList.add('fade-out');
    setTimeout(() => screen.remove(), 600);
  });
}

function showCredits() {
  if (document.getElementById('creditsScreen')) return;

  const screen = document.createElement('div');
  screen.id        = 'creditsScreen';
  screen.className = 'sub-screen';
  screen.innerHTML = `
    <div class="panel">
      <h2>Credits</h2>
      <p>Mars Robotics Trials</p>
      <br>
      <p>Developed for the University Robot Summit</p>
      <br>
      <p>Built with vanilla JavaScript &amp; HTML5 Canvas</p>
      <br>
      <p style="color:var(--accent-amber)">Rovers: Altair · Rover-B · Rover-C</p>
      <br>
      <button class="menu-btn back-btn" id="creditsBack">&#8592; Back</button>
    </div>`;

  document.body.appendChild(screen);
  document.getElementById('creditsBack').addEventListener('click', () => {
    screen.classList.add('fade-out');
    setTimeout(() => screen.remove(), 600);
  });
}

// ─── Menu wiring ──────────────────────────────────────────────────────────────

function bindMenuButtons() {
  document.getElementById('btnStart').addEventListener('click', () => {
    audio.init(); // satisfy browser autoplay policy
    ui.showModeSelect(numPlayers => {
      game.startWithMode(numPlayers);
    });
  });

  document.getElementById('btnHowTo').addEventListener('click', showHowToPlay);
  document.getElementById('btnCredits').addEventListener('click', showCredits);
}

// ─── Loading sequence ─────────────────────────────────────────────────────────

function runLoadingSequence() {
  ui.showLoading();

  let stepIndex = 0;

  function tick() {
    if (stepIndex >= LOAD_STEPS.length) {
      ui.hideLoading(() => {
        ui.showMenu();
        bindMenuButtons();
      });
      return;
    }
    const step = LOAD_STEPS[stepIndex++];
    ui.setLoadingProgress(step.pct, step.label);
    setTimeout(tick, STEP_DURATION);
  }

  setTimeout(tick, 150);
}

// ─── Boot ─────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  runLoadingSequence();
});
