/**
 * ui.js
 * Sprint 3 — Extended UIManager.
 *
 * Additions over Sprint 2:
 *  showModeSelect(onSelect)   — game-mode selection overlay
 *  hideModeSelect()
 *  showResults(data, …cbs)   — end-of-match results screen
 *  hideResults()
 *  showLeaderboard(…cbs)     — localStorage top-10 board
 *  hideLeaderboard()
 *
 * All new overlays reuse the existing .sub-screen / .panel CSS so
 * no markup changes are required in index.html.
 */

// ─── localStorage helpers ─────────────────────────────────────────────────────

const LB_KEY = 'mars-robotics-leaderboard';

function _getLB() {
  try { return JSON.parse(localStorage.getItem(LB_KEY) || '[]'); } catch { return []; }
}
function _saveLB(arr) {
  localStorage.setItem(LB_KEY, JSON.stringify(arr));
}
function _addScore(name, score) {
  const lb = _getLB();
  lb.push({ name, score, date: new Date().toLocaleDateString() });
  lb.sort((a, b) => b.score - a.score);
  _saveLB(lb.slice(0, 10));
}

// ─── UIManager ────────────────────────────────────────────────────────────────

class UIManager {
  constructor(refs) {
    this.loadingScreen = refs.loadingScreen;
    this.loadingBar    = refs.loadingBar;
    this.loadingText   = refs.loadingText;
    this.mainMenu      = refs.mainMenu;
    this.canvas        = refs.canvas;
  }

  // ─── Loading ────────────────────────────────────────────────────────────

  showLoading() {
    this.loadingScreen.classList.remove('hidden');
    this.mainMenu.classList.add('hidden');
    this.canvas.classList.add('hidden');
    this.setLoadingProgress(0);
  }

  setLoadingProgress(percent, label = 'Initialising systems…') {
    this.loadingBar.style.width  = `${Math.max(0, Math.min(100, percent))}%`;
    this.loadingText.textContent = label;
  }

  hideLoading(onDone) {
    this.loadingScreen.classList.add('fade-out');
    setTimeout(() => {
      this.loadingScreen.classList.add('hidden');
      this.loadingScreen.classList.remove('fade-out');
      if (onDone) onDone();
    }, 600);
  }

  // ─── Main Menu ──────────────────────────────────────────────────────────

  showMenu() {
    this.mainMenu.classList.remove('hidden');
    this.canvas.classList.add('hidden');
  }

  hideMenu() { this.mainMenu.classList.add('hidden'); }

  // ─── Game Canvas ────────────────────────────────────────────────────────

  showGame() {
    this.hideMenu();
    this.canvas.classList.remove('hidden');
  }

  // ─── Mode Select ────────────────────────────────────────────────────────

  /**
   * Show the player-count selector before a match.
   * @param {function(number):void} onSelect — called with 1, 2, or 3
   */
  showModeSelect(onSelect) {
    if (document.getElementById('modeSelectOverlay')) return;

    const el = document.createElement('div');
    el.id        = 'modeSelectOverlay';
    el.className = 'sub-screen';
    el.innerHTML = `
      <div class="panel mode-panel">
        <h2>Select Players</h2>
        <p class="mode-controls-hint">
          P1&nbsp;=&nbsp;W A S D &nbsp;·&nbsp;
          P2&nbsp;=&nbsp;Arrow Keys &nbsp;·&nbsp;
          P3&nbsp;=&nbsp;I J K L
        </p>
        <div class="mode-btn-row">
          <button class="menu-btn mode-btn primary" data-n="1">Solo</button>
          <button class="menu-btn mode-btn"         data-n="2">2 Players</button>
          <button class="menu-btn mode-btn"         data-n="3">3 Players</button>
        </div>
        <button class="menu-btn back-btn" id="modeSelectBack">&#8592; Back</button>
      </div>`;

    document.body.appendChild(el);

    el.querySelectorAll('[data-n]').forEach(btn => {
      btn.addEventListener('click', () => {
        const n = parseInt(btn.dataset.n, 10);
        this.hideModeSelect();
        onSelect(n);
      });
    });

    document.getElementById('modeSelectBack').addEventListener('click', () => {
      this.hideModeSelect();
    });
  }

  hideModeSelect() {
    const el = document.getElementById('modeSelectOverlay');
    if (!el) return;
    el.classList.add('fade-out');
    setTimeout(() => el.remove(), 600);
  }

  // ─── Results ────────────────────────────────────────────────────────────

  /**
   * @param {{players, missions, numPlayers}} data
   * @param {function} onPlayAgain
   * @param {function} onLeaderboard
   * @param {function} onMenu
   */
  showResults(data, onPlayAgain, onLeaderboard, onMenu) {
    if (document.getElementById('resultsOverlay')) return;

    // Auto-save scores
    for (const p of data.players) {
      _addScore(p.label, p.score);
    }

    // Sort players by score for ranking
    const ranked = [...data.players].sort((a, b) => b.score - a.score);
    const winnerLabel = ranked[0]?.label ?? 'P1';

    const playerRows = ranked.map((p, i) => {
      const medal = ['🥇', '🥈', '🥉'][i] ?? `#${i + 1}`;
      return `
        <tr>
          <td class="result-rank">${medal}</td>
          <td class="result-name" style="color:${p.color}">${p.label} — ${p.name}</td>
          <td class="result-score">${p.score}</td>
          <td class="result-combo">×${p.combo}</td>
        </tr>`;
    }).join('');

    const winnerBadge = data.numPlayers > 1
      ? `<div class="winner-badge">🏆 ${winnerLabel} WINS!</div>`
      : '';

    const el = document.createElement('div');
    el.id        = 'resultsOverlay';
    el.className = 'sub-screen';
    el.innerHTML = `
      <div class="panel results-panel">
        <h2>Mission Complete</h2>
        ${winnerBadge}
        <table class="results-table">
          <thead>
            <tr>
              <th></th>
              <th>Rover</th>
              <th>Score</th>
              <th>Best Combo</th>
            </tr>
          </thead>
          <tbody>${playerRows}</tbody>
        </table>
        <p class="result-missions">Side missions completed: <strong>${data.missions}</strong></p>
        <div class="result-btn-row">
          <button class="menu-btn primary" id="btnPlayAgain">▶ Play Again</button>
          <button class="menu-btn"         id="btnLeaderboard">Leaderboard</button>
          <button class="menu-btn"         id="btnMainMenu">Main Menu</button>
        </div>
      </div>`;

    document.body.appendChild(el);

    document.getElementById('btnPlayAgain').addEventListener('click', () => {
      onPlayAgain?.();
    });
    document.getElementById('btnLeaderboard').addEventListener('click', () => {
      onLeaderboard?.();
    });
    document.getElementById('btnMainMenu').addEventListener('click', () => {
      onMenu?.();
    });
  }

  hideResults() {
    const el = document.getElementById('resultsOverlay');
    if (!el) return;
    el.classList.add('fade-out');
    setTimeout(() => el.remove(), 600);
  }

  // ─── Leaderboard ────────────────────────────────────────────────────────

  /**
   * @param {function} onClose
   * @param {function} onMenu
   */
  showLeaderboard(onClose, onMenu) {
    if (document.getElementById('leaderboardOverlay')) return;

    const lb   = _getLB();
    const rows = lb.length
      ? lb.map((e, i) => `
          <tr>
            <td class="lb-rank">#${i + 1}</td>
            <td class="lb-name">${this._esc(e.name)}</td>
            <td class="lb-score">${e.score}</td>
            <td class="lb-date">${e.date}</td>
          </tr>`).join('')
      : '<tr><td colspan="4" class="lb-empty">No scores yet</td></tr>';

    const el = document.createElement('div');
    el.id        = 'leaderboardOverlay';
    el.className = 'sub-screen';
    el.innerHTML = `
      <div class="panel leaderboard-panel">
        <h2>🏆 Leaderboard</h2>
        <table class="lb-table">
          <thead>
            <tr>
              <th>Rank</th><th>Rover</th><th>Score</th><th>Date</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="result-btn-row">
          <button class="menu-btn primary" id="btnLbClose">Close</button>
          <button class="menu-btn"         id="btnLbMenu">Main Menu</button>
          <button class="menu-btn lb-reset" id="btnLbReset">Reset Board</button>
        </div>
      </div>`;

    document.body.appendChild(el);

    document.getElementById('btnLbClose').addEventListener('click', () => onClose?.());
    document.getElementById('btnLbMenu').addEventListener('click', () => onMenu?.());
    document.getElementById('btnLbReset').addEventListener('click', () => {
      _saveLB([]);
      this.hideLeaderboard();
      this.showLeaderboard(onClose, onMenu);
    });
  }

  hideLeaderboard() {
    const el = document.getElementById('leaderboardOverlay');
    if (!el) return;
    el.classList.add('fade-out');
    setTimeout(() => el.remove(), 600);
  }

  // ─── Toast Notification ──────────────────────────────────────────────────

  notify(message, duration = 3000) {
    const el       = document.createElement('div');
    el.className   = 'ui-notification';
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => {
      el.classList.add('fade-out');
      setTimeout(() => el.remove(), 600);
    }, duration);
  }

  // ─── Helpers ────────────────────────────────────────────────────────────

  _esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}
