'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import styles from '@/styles/snake.module.css';

// Type definitions
interface Position {
  x: number;
  y: number;
}

interface Snake {
  id: number;
  body: Position[];
  dir: [number, number];
  nextDir: [number, number];
  alive: boolean;
}

interface Powerup {
  x: number;
  y: number;
  type: 'GOLD' | 'HYPER';
  expireTime: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
}

export default function SnakeArenaPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [setupStep, setSetupStep] = useState<'POOL' | 'NAMES' | 'PLAYING' | 'FINISHED'>('POOL');
  const [numPlayers, setNumPlayers] = useState(2);
  
  // Pilot name fields
  const [p1Name, setP1Name] = useState('PILOT 1');
  const [p2Name, setP2Name] = useState('PILOT 2');
  const [p3Name, setP3Name] = useState('PILOT 3');

  // Interactive UI states
  const [scores, setScores] = useState<{ [key: number]: number }>({ 1: 0, 2: 0, 3: 0 });
  const [timeLeft, setTimeLeft] = useState(60);
  const [winnerText, setWinnerText] = useState('');
  const [winnerColor, setWinnerColor] = useState('#fff');
  const [isSubmitted, setIsSubmitted] = useState(false);

  // References to keep game loop synchronous and high performance
  const snakes = useRef<Snake[]>([]);
  const food = useRef<Position | null>(null);
  const powerup = useRef<Powerup | null>(null);
  const particles = useRef<Particle[]>([]);
  const shakeIntensity = useRef(0);
  const running = useRef(false);
  const scoresRef = useRef<{ [key: number]: number }>({ 1: 0, 2: 0, 3: 0 });

  // Grid details
  const COLS = 32;
  const ROWS = 20;
  const CELL_SIZE = 25;

  const COLORS = {
    1: '#ff2a6d', // Laser Pink
    2: '#05d9e8', // Cyan
    3: '#f5a623'  // Arcade Orange
  };

  const KEYMAPS: { [key: number]: { [key: string]: [number, number] } } = {
    1: {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0]
    },
    2: {
      w: [0, -1], KeyW: [0, -1],
      s: [0, 1], KeyS: [0, 1],
      a: [-1, 0], KeyA: [-1, 0],
      d: [1, 0], KeyD: [1, 0]
    },
    3: {
      i: [0, -1], KeyI: [0, -1],
      k: [0, 1], KeyK: [0, 1],
      j: [-1, 0], KeyJ: [-1, 0],
      l: [1, 0], KeyL: [1, 0]
    }
  };

  // Sound Synthesizer using Web Audio API
  const audioCtxRef = useRef<AudioContext | null>(null);

  const initAudio = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  };

  const playSynthSound = (type: 'eat' | 'powerup' | 'hit') => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'eat') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1046.50, ctx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.08);
        osc.start();
        osc.stop(ctx.currentTime + 0.08);
      } else if (type === 'powerup') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(330, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(880, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.15);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      } else if (type === 'hit') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(60, ctx.currentTime + 0.22);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.22);
        osc.start();
        osc.stop(ctx.currentTime + 0.22);
      }
    } catch (e) {
      console.warn("Sound play failure:", e);
    }
  };

  // Spawn Food
  const spawnFood = () => {
    let pos: Position = { x: 0, y: 0 };
    let tries = 0;
    const allSnakes = snakes.current;

    do {
      pos = {
        x: Math.floor(Math.random() * (COLS - 2)) + 1,
        y: Math.floor(Math.random() * (ROWS - 2)) + 1
      };
      tries++;
    } while (
      tries < 500 &&
      allSnakes.some(s => s.body.some(b => b.x === pos.x && b.y === pos.y))
    );

    food.current = pos;
  };

  // Spawn Powerups
  const triggerPowerupSpawningCycle = () => {
    if (powerup.current || Math.random() > 0.45) return;

    let pos: Position = { x: 0, y: 0 };
    let tries = 0;
    const allSnakes = snakes.current;
    const currentFood = food.current;

    do {
      pos = {
        x: Math.floor(Math.random() * (COLS - 2)) + 1,
        y: Math.floor(Math.random() * (ROWS - 2)) + 1
      };
      tries++;
    } while (
      tries < 500 &&
      ((currentFood && currentFood.x === pos.x && currentFood.y === pos.y) ||
        allSnakes.some(s => s.body.some(b => b.x === pos.x && b.y === pos.y)))
    );

    const typeRand = Math.random();
    powerup.current = {
      x: pos.x,
      y: pos.y,
      type: typeRand > 0.35 ? 'GOLD' : 'HYPER',
      expireTime: Date.now() + 6000
    };
  };

  // Start round
  const beginRound = () => {
    initAudio();
    setIsSubmitted(false);
    
    // Set score maps
    const initialScores = { 1: 0, 2: 0, 3: 0 };
    scoresRef.current = initialScores;
    setScores(initialScores);
    
    setTimeLeft(60);
    setSetupStep('PLAYING');
    running.current = true;

    // Set starting positions
    const starts: { id: number; x: number; y: number; dir: [number, number] }[] = [
      { id: 1, x: 4, y: Math.floor(ROWS / 2), dir: [1, 0] as [number, number] },
      { id: 2, x: COLS - 5, y: Math.floor(ROWS / 2), dir: [-1, 0] as [number, number] },
      { id: 3, x: Math.floor(COLS / 2), y: 3, dir: [0, 1] as [number, number] }
    ].slice(0, numPlayers);

    snakes.current = starts.map(s => {
      const body: Position[] = [];
      for (let i = 0; i < 4; i++) {
        body.push({ x: s.x - s.dir[0] * i, y: s.y - s.dir[1] * i });
      }
      return {
        id: s.id,
        body,
        dir: s.dir,
        nextDir: s.dir,
        alive: true
      };
    });

    spawnFood();
    powerup.current = null;
    particles.current = [];
  };

  // Key Event bindings
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (!running.current) return;
      const allSnakes = snakes.current;

      for (const s of allSnakes) {
        const map = KEYMAPS[s.id];
        if (map && (map[e.key] || map[e.code])) {
          const [nx, ny] = map[e.key] || map[e.code];
          if (nx === -s.dir[0] && ny === -s.dir[1]) continue;
          s.nextDir = [nx, ny];
          e.preventDefault();
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [numPlayers]);

  // Main tick and timer updates
  useEffect(() => {
    if (setupStep !== 'PLAYING') return;

    let moveInterval = 145;
    const minInterval = 65;
    let elapsedForSpeedup = 0;
    
    let tickTimer: any;
    let clockTimer: any;

    const tick = () => {
      if (!running.current) return;

      // Speed scale
      elapsedForSpeedup += moveInterval;
      if (elapsedForSpeedup > 10000 && moveInterval > minInterval) {
        elapsedForSpeedup = 0;
        moveInterval = Math.max(minInterval, moveInterval - 6);
        clearInterval(tickTimer);
        tickTimer = setInterval(tick, moveInterval);
      }

      // Expire powerup
      if (powerup.current && Date.now() > powerup.current.expireTime) {
        powerup.current = null;
      }

      // Calculate next moves
      const updates = snakes.current.map(s => {
        s.dir = s.nextDir;
        const head = s.body[0];

        let newX = head.x + s.dir[0];
        let newY = head.y + s.dir[1];

        // Phantom wrapping
        if (newX < 0) newX = COLS - 1;
        if (newX >= COLS) newX = 0;
        if (newY < 0) newY = ROWS - 1;
        if (newY >= ROWS) newY = 0;

        const newHead = { x: newX, y: newY };

        const willEatFood = food.current && newHead.x === food.current.x && newHead.y === food.current.y;
        const willEatPower = powerup.current && newHead.x === powerup.current.x && newHead.y === powerup.current.y;

        const newBody = [newHead, ...s.body];
        if (!willEatFood && !willEatPower) {
          newBody.pop();
        }

        return { s, newHead, newBody, willEatFood, willEatPower };
      });

      // Snake.io style head-to-body collisions
      const crashedSnakes = new Set<number>();
      updates.forEach(u1 => {
        updates.forEach(u2 => {
          if (u1.s.id !== u2.s.id) {
            u2.s.body.forEach(seg => {
              if (u1.newHead.x === seg.x && u1.newHead.y === seg.y) {
                crashedSnakes.add(u1.s.id);
              }
            });
          }
        });
      });

      // Apply updates
      updates.forEach(u => {
        if (crashedSnakes.has(u.s.id)) {
          // Explode segments
          u.s.body.forEach(seg => {
            createBurstEffects(seg.x, seg.y, COLORS[u.s.id as 1|2|3]);
          });
          playSynthSound('hit');

          // Lose points
          scoresRef.current[u.s.id] = Math.max(-10, (scoresRef.current[u.s.id] || 0) - 3);
          setScores({ ...scoresRef.current });

          // Respawn instantly
          const startPosMap: { [key: number]: { x: number; y: number; dir: [number, number] } } = {
            1: { x: 4, y: Math.floor(ROWS / 2), dir: [1, 0] },
            2: { x: COLS - 5, y: Math.floor(ROWS / 2), dir: [-1, 0] },
            3: { x: Math.floor(COLS / 2), y: 3, dir: [0, 1] }
          };
          const sConf = startPosMap[u.s.id];
          u.s.dir = sConf.dir;
          u.s.nextDir = sConf.dir;

          const respawnBody = [];
          for (let i = 0; i < 4; i++) {
            respawnBody.push({ x: sConf.x - sConf.dir[0] * i, y: sConf.y - sConf.dir[1] * i });
          }
          u.s.body = respawnBody;
        } else {
          if (u.willEatFood) {
            scoresRef.current[u.s.id] = (scoresRef.current[u.s.id] || 0) + 1;
            setScores({ ...scoresRef.current });
            if (food.current) createBurstEffects(food.current.x, food.current.y, '#00ff66');
            playSynthSound('eat');
            spawnFood();
          }

          if (u.willEatPower && powerup.current) {
            if (powerup.current.type === 'GOLD') {
              scoresRef.current[u.s.id] = (scoresRef.current[u.s.id] || 0) + 3;
              setScores({ ...scoresRef.current });
              createBurstEffects(powerup.current.x, powerup.current.y, '#ffd700');
              shakeIntensity.current = 5;
            } else if (powerup.current.type === 'HYPER') {
              scoresRef.current[u.s.id] = (scoresRef.current[u.s.id] || 0) + 5;
              setScores({ ...scoresRef.current });
              createBurstEffects(powerup.current.x, powerup.current.y, '#00ffff');
              shakeIntensity.current = 9;
              moveInterval = Math.max(minInterval, moveInterval - 10);
              clearInterval(tickTimer);
              tickTimer = setInterval(tick, moveInterval);
            }
            playSynthSound('powerup');
            powerup.current = null;
          }

          u.s.body = u.newBody;
        }
      });
    };

    tickTimer = setInterval(tick, moveInterval);

    // Second clock
    clockTimer = setInterval(() => {
      if (!running.current) return;
      
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(tickTimer);
          clearInterval(clockTimer);
          running.current = false;
          handleGameOver();
          return 0;
        }
        
        if (prev % 5 === 0) {
          triggerPowerupSpawningCycle();
        }
        
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(tickTimer);
      clearInterval(clockTimer);
    };
  }, [setupStep]);

  // Burst effect helper
  const createBurstEffects = (gridX: number, gridY: number, color: string) => {
    const startX = gridX * CELL_SIZE + CELL_SIZE / 2;
    const startY = gridY * CELL_SIZE + CELL_SIZE / 2;
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 3.5;
      particles.current.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 3,
        alpha: 1,
        decay: 0.05 + Math.random() * 0.04,
        color
      });
    }
  };

  // Terminate match logic
  const handleGameOver = async () => {
    setSetupStep('FINISHED');
    
    // Find winner
    const nameMap: { [key: number]: string } = { 1: p1Name, 2: p2Name, 3: p3Name };
    let highestScore = -Infinity;
    let winningPlayer = 1;

    for (let i = 1; i <= numPlayers; i++) {
      if (scoresRef.current[i] > highestScore) {
        highestScore = scoresRef.current[i];
        winningPlayer = i;
      }
    }

    const winnerName = nameMap[winningPlayer].toUpperCase();
    setWinnerText(`${winnerName} CHAMPION!`);
    setWinnerColor(COLORS[winningPlayer as 1|2|3]);

    // Post to leaderboard API
    try {
      const response = await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          game: 'snake',
          winnerName,
          score: highestScore
        })
      });
      if (response.ok) {
        setIsSubmitted(true);
      }
    } catch (err) {
      console.error("Error saving snake scores:", err);
    }
  };

  // Canvas loop rendering
  useEffect(() => {
    let animationFrameId: number;

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Clear screen
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Handle screen shake
      if (shakeIntensity.current > 0) {
        const dx = (Math.random() - 0.5) * shakeIntensity.current;
        const dy = (Math.random() - 0.5) * shakeIntensity.current;
        ctx.save();
        ctx.translate(dx, dy);
        shakeIntensity.current *= 0.85;
        if (shakeIntensity.current < 0.4) shakeIntensity.current = 0;
      }

      // Draw gridlines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= COLS; x++) {
        ctx.beginPath();
        ctx.moveTo(x * CELL_SIZE, 0);
        ctx.lineTo(x * CELL_SIZE, ROWS * CELL_SIZE);
        ctx.stroke();
      }
      for (let y = 0; y <= ROWS; y++) {
        ctx.beginPath();
        ctx.moveTo(0, y * CELL_SIZE);
        ctx.lineTo(COLS * CELL_SIZE, y * CELL_SIZE);
        ctx.stroke();
      }

      // Draw Food
      const currentFood = food.current;
      if (currentFood) {
        const cx = currentFood.x * CELL_SIZE + CELL_SIZE / 2;
        const cy = currentFood.y * CELL_SIZE + CELL_SIZE / 2;
        ctx.fillStyle = '#00ff66';
        ctx.beginPath();
        ctx.arc(cx, cy, CELL_SIZE * 0.38, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - 2, cy - 2, CELL_SIZE * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Powerup
      const currentPower = powerup.current;
      if (currentPower) {
        const cx = currentPower.x * CELL_SIZE + CELL_SIZE / 2;
        const cy = currentPower.y * CELL_SIZE + CELL_SIZE / 2;
        const pulse = Math.sin(Date.now() * 0.015);

        if (currentPower.type === 'GOLD') {
          ctx.fillStyle = pulse > 0 ? '#ffd700' : '#fff';
          ctx.beginPath();
          ctx.arc(cx, cy, CELL_SIZE * (0.42 + pulse * 0.06), 0, Math.PI * 2);
          ctx.fill();
          
          ctx.strokeStyle = 'rgba(0,0,0,0.3)';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (currentPower.type === 'HYPER') {
          ctx.fillStyle = pulse > 0 ? '#00ffff' : '#fff';
          ctx.fillRect(cx - 8, cy - 8, 16, 16);
          ctx.strokeStyle = 'var(--border-comic)';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(cx - 8, cy - 8, 16, 16);
        }
      }

      // Draw Snakes
      snakes.current.forEach(s => {
        const color = COLORS[s.id as 1 | 2 | 3];
        const gap = 2.5;

        s.body.forEach((seg, index) => {
          const rx = seg.x * CELL_SIZE + gap;
          const ry = seg.y * CELL_SIZE + gap;
          const size = CELL_SIZE - gap * 2;

          ctx.fillStyle = color;
          ctx.fillRect(rx, ry, size, size);

          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(rx + 2, ry + 2, size - 4, 2);

          // Draw eyes on head
          if (index === 0) {
            ctx.fillStyle = '#ffffff';
            let ex1 = 0, ey1 = 0, ex2 = 0, ey2 = 0;
            const offset = 5;
            const eyeSize = 4;

            if (s.dir[0] === 1) {
              ex1 = rx + size - offset; ey1 = ry + 4;
              ex2 = rx + size - offset; ey2 = ry + size - 4 - eyeSize;
            } else if (s.dir[0] === -1) {
              ex1 = rx + offset - eyeSize; ey1 = ry + 4;
              ex2 = rx + offset - eyeSize; ey2 = ry + size - 4 - eyeSize;
            } else if (s.dir[1] === 1) {
              ex1 = rx + 4; ey1 = ry + size - offset;
              ex2 = rx + size - 4 - eyeSize; ey2 = ry + size - offset;
            } else {
              ex1 = rx + 4; ey1 = ry + offset - eyeSize;
              ex2 = rx + size - 4 - eyeSize; ey2 = ry + offset - eyeSize;
            }
            ctx.fillRect(ex1, ey1, eyeSize, eyeSize);
            ctx.fillRect(ex2, ey2, eyeSize, eyeSize);
            
            // Draw pupil dots
            ctx.fillStyle = '#000000';
            ctx.fillRect(ex1 + 1, ey1 + 1, 2, 2);
            ctx.fillRect(ex2 + 1, ey2 + 1, 2, 2);
          }
        });
      });

      // Draw Particles
      particles.current.forEach((p, idx) => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
          particles.current.splice(idx, 1);
          return;
        }
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        ctx.restore();
      });

      if (shakeIntensity.current > 0) {
        ctx.restore();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [setupStep]);

  return (
    <div className={styles.container}>
      <Link href="/" className={styles.backBtn}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
        <span>Back to Hub</span>
      </Link>

      <div className={styles.cabinet}>
        <header className={styles.marquee}>
          <div className={styles.marqueeTag}>IUT Robotic Society</div>
          <h1 className={styles.marqueeTitle}>Snake Battle Arena</h1>
        </header>

        <div className={styles.screenFrame}>
          <div className={styles.vignette}></div>

          {/* HUD Status bar */}
          <div className={styles.hud}>
            <div className={styles.hudPlayer} style={{ color: COLORS[1] }}>
              <span className={styles.dot} style={{ backgroundColor: COLORS[1] }} />
              <span>{p1Name}</span>:<span className={styles.score}>{scores[1] || 0}</span>
            </div>

            <div className={styles.timerBox}>{timeLeft}s</div>

            <div className={styles.hudPlayer} style={{ color: COLORS[2] }}>
              <span className={styles.dot} style={{ backgroundColor: COLORS[2] }} />
              <span>{p2Name}</span>:<span className={styles.score}>{scores[2] || 0}</span>
            </div>

            {numPlayers === 3 && (
              <div className={styles.hudPlayer} style={{ color: COLORS[3] }}>
                <span className={styles.dot} style={{ backgroundColor: COLORS[3] }} />
                <span>{p3Name}</span>:<span className={styles.score}>{scores[3] || 0}</span>
              </div>
            )}
          </div>

          <div className={styles.boardWrap}>
            <canvas ref={canvasRef} width={800} height={500} className={styles.canvas} />

            {/* Step 1: Select Player Pool */}
            {setupStep === 'POOL' && (
              <div className={styles.overlay}>
                <div className={styles.overlayTitle}>Select Player Pool</div>
                <div className={styles.choices}>
                  <button className={styles.btn} onClick={() => { setNumPlayers(2); setSetupStep('NAMES'); }}>
                    2 Players
                  </button>
                  <button className={`${styles.btn} ${styles.btnAlt}`} onClick={() => { setNumPlayers(3); setSetupStep('NAMES'); }}>
                    3 Players
                  </button>
                </div>
                <div className={styles.footerHint} style={{ color: '#888' }}>
                  Choose number of pilot connections
                </div>
              </div>
            )}

            {/* Step 2: Insert initials */}
            {setupStep === 'NAMES' && (
              <div className={styles.overlay}>
                <div className={styles.overlayTitle}>Insert User Initials</div>
                
                <form 
                  onSubmit={(e) => { e.preventDefault(); beginRound(); }}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '15px' }}
                >
                  <div className={styles.nameInputGroup}>
                    <div className={styles.nameField} style={{ color: COLORS[1] }}>
                      <label>PLAYER 1</label>
                      <input
                        type="text"
                        value={p1Name}
                        onChange={(e) => setP1Name(e.target.value.substring(0, 8).toUpperCase())}
                        required
                      />
                    </div>

                    <div className={styles.nameField} style={{ color: COLORS[2] }}>
                      <label>PLAYER 2</label>
                      <input
                        type="text"
                        value={p2Name}
                        onChange={(e) => setP2Name(e.target.value.substring(0, 8).toUpperCase())}
                        required
                      />
                    </div>

                    {numPlayers === 3 && (
                      <div className={styles.nameField} style={{ color: COLORS[3] }}>
                        <label>PLAYER 3</label>
                        <input
                          type="text"
                          value={p3Name}
                          onChange={(e) => setP3Name(e.target.value.substring(0, 8).toUpperCase())}
                          required
                        />
                      </div>
                    )}
                  </div>

                  <div className={styles.choices}>
                    <button type="submit" className={styles.btn}>
                      Start Simulation
                    </button>
                    <button type="button" className={`${styles.btn} ${styles.btnAlt}`} onClick={() => setSetupStep('POOL')}>
                      Back
                    </button>
                  </div>
                </form>

                <div className={styles.legend}>
                  <div className={styles.legendItem} style={{ color: COLORS[1] }}>
                    <b>P1 CONTROLS</b>[ Arrow Keys ]
                  </div>
                  <div className={styles.legendItem} style={{ color: COLORS[2] }}>
                    <b>P2 CONTROLS</b>[ W A S D ]
                  </div>
                  {numPlayers === 3 && (
                    <div className={styles.legendItem} style={{ color: COLORS[3] }}>
                      <b>P3 CONTROLS</b>[ I J K L ]
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 4: Finished Overlay */}
            {setupStep === 'FINISHED' && (
              <div className={styles.overlay}>
                <div className={styles.winner} style={{ color: winnerColor }}>
                  {winnerText}
                </div>
                
                {isSubmitted && (
                  <p style={{ color: '#2ecc71', fontSize: '11px', fontWeight: 'bold', textShadow: '0 0 4px rgba(46,204,113,0.3)' }}>
                    MATCH SCORE RECORDED TO STANDINGS
                  </p>
                )}

                <div className={styles.choices} style={{ marginTop: '10px' }}>
                  <button className={styles.btn} onClick={beginRound}>
                    Rematch
                  </button>
                  <button className={`${styles.btn} ${styles.btnAlt}`} onClick={() => setSetupStep('POOL')}>
                    Exit Cabinet
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className={styles.footerHint}>
          PHANTOM MODE ENABLED: Boundaries and self-collision are non-lethal. Head-to-body bumps trigger respawn.
        </div>
      </div>
    </div>
  );
}
