'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import styles from '@/styles/mars.module.css';

// Type definitions
interface Entity {
  id: string; // 'rover1' | 'rover2' | 'drone1' | 'drone2'
  team: 'rover' | 'drone';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  accent: string;
  angle: number;
  stunTimer: number; // Stun duration in frames (0 = active)
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  decay: number;
  color: string;
}

export default function MarsTrialsPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Lobby steps
  const [gameState, setGameState] = useState<'LOBBY' | 'PLAYING' | 'FINISHED'>('LOBBY');
  
  // Player names
  const [rover1Name, setRover1Name] = useState('ROVER A');
  const [rover2Name, setRover2Name] = useState('ROVER B');
  const [drone1Name, setDrone1Name] = useState('DRONE A');
  const [drone2Name, setDrone2Name] = useState('DRONE B');

  // Live scoreboard
  const [roverPct, setRoverPct] = useState(0);
  const [dronePct, setDronePct] = useState(0);
  const [timeLeft, setTimeLeft] = useState(90);
  
  // End game details
  const [winnerTeam, setWinnerTeam] = useState<'ROVER' | 'DRONE' | 'TIE'>('TIE');
  const [winnerPct, setWinnerPct] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);

  // References for fast rendering
  const running = useRef(false);
  const timeLeftRef = useRef(90);
  const entities = useRef<Entity[]>([]);
  const particles = useRef<Particle[]>([]);
  const shakeIntensity = useRef(0);
  const grid = useRef<number[][]>([]); // 0 = Neutral, 1 = Rover, 2 = Drone

  const CANVAS_W = 1200;
  const CANVAS_H = 750;
  const GRID_COLS = 30;
  const GRID_ROWS = 18;
  const CELL_W = CANVAS_W / GRID_COLS;
  const CELL_H = CANVAS_H / GRID_ROWS;

  // Key map listener
  const keys = useRef<{ [key: string]: boolean }>({});

  const handleKeyDown = (e: KeyboardEvent) => {
    keys.current[e.key] = true;
    keys.current[e.code] = true;
  };

  const handleKeyUp = (e: KeyboardEvent) => {
    keys.current[e.key] = false;
    keys.current[e.code] = false;
  };

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Audio Synthesizer
  const audioCtxRef = useRef<AudioContext | null>(null);

  const initAudio = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  };

  const playSynthSound = (type: 'capture' | 'stun' | 'win') => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'capture') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(600, ctx.currentTime);
        osc.frequency.setValueAtTime(800, ctx.currentTime + 0.05);
        gain.gain.setValueAtTime(0.04, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.08);
        osc.start(); osc.stop(ctx.currentTime + 0.08);
      } else if (type === 'stun') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(250, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.25);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.25);
        osc.start(); osc.stop(ctx.currentTime + 0.25);
      } else if (type === 'win') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(523, ctx.currentTime);
        osc.frequency.setValueAtTime(659, ctx.currentTime + 0.1);
        osc.frequency.setValueAtTime(783, ctx.currentTime + 0.2);
        osc.frequency.setValueAtTime(1046, ctx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.5);
        osc.start(); osc.stop(ctx.currentTime + 0.5);
      }
    } catch (e) {}
  };

  // Setup match parameters
  const startMatch = () => {
    initAudio();
    setIsSubmitted(false);
    setTimeLeft(90);
    timeLeftRef.current = 90;
    setGameState('PLAYING');
    running.current = true;

    // Build empty board grid
    const g: number[][] = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      g.push(new Array(GRID_COLS).fill(0));
    }
    grid.current = g;

    // Define four entities (Rovers 1 & 2 vs Drones 1 & 2)
    entities.current = [
      {
        id: 'rover1',
        team: 'rover',
        x: 100,
        y: 100,
        vx: 0,
        vy: 0,
        radius: 22,
        color: '#ff4757', // Spiderman Red
        accent: '#ff6b81',
        angle: 0,
        stunTimer: 0
      },
      {
        id: 'rover2',
        team: 'rover',
        x: 100,
        y: CANVAS_H - 100,
        vx: 0,
        vy: 0,
        radius: 22,
        color: '#ffa502', // Orange
        accent: '#ffbe76',
        angle: 0,
        stunTimer: 0
      },
      {
        id: 'drone1',
        team: 'drone',
        x: CANVAS_W - 100,
        y: 100,
        vx: 0,
        vy: 0,
        radius: 22,
        color: '#00f2fe', // Bright Cyan
        accent: '#70a1ff',
        angle: 0,
        stunTimer: 0
      },
      {
        id: 'drone2',
        team: 'drone',
        x: CANVAS_W - 100,
        y: CANVAS_H - 100,
        vx: 0,
        vy: 0,
        radius: 22,
        color: '#a55eed', // Purple
        accent: '#d1ccc0',
        angle: 0,
        stunTimer: 0
      }
    ];

    particles.current = [];
  };

  // Main tick loop
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    let tickTimer: any;
    let clockTimer: any;

    const tick = () => {
      if (!running.current) return;

      const SPEED = 5.2;
      const ACCEL = 0.32;
      const DRAG = 0.88;

      // Update positions
      entities.current.forEach(p => {
        if (p.stunTimer > 0) {
          p.stunTimer -= 1;
          p.vx *= 0.75;
          p.vy *= 0.75;
          p.x += p.vx;
          p.y += p.vy;
          return; // Ignore key inputs during stun
        }

        let ax = 0;
        let ay = 0;

        // Apply inputs based on player slot key bindings
        if (p.id === 'rover1') {
          if (keys.current['w'] || keys.current['KeyW']) ay -= ACCEL;
          if (keys.current['s'] || keys.current['KeyS']) ay += ACCEL;
          if (keys.current['a'] || keys.current['KeyA']) ax -= ACCEL;
          if (keys.current['d'] || keys.current['KeyD']) ax += ACCEL;
        } else if (p.id === 'rover2') {
          if (keys.current['8'] || keys.current['Numpad8']) ay -= ACCEL;
          if (keys.current['5'] || keys.current['Numpad5']) ay += ACCEL;
          if (keys.current['4'] || keys.current['Numpad4']) ax -= ACCEL;
          if (keys.current['6'] || keys.current['Numpad6']) ax += ACCEL;
        } else if (p.id === 'drone1') {
          if (keys.current['t'] || keys.current['KeyT']) ay -= ACCEL;
          if (keys.current['g'] || keys.current['KeyG']) ay += ACCEL;
          if (keys.current['f'] || keys.current['KeyF']) ax -= ACCEL;
          if (keys.current['h'] || keys.current['KeyH']) ax += ACCEL;
        } else if (p.id === 'drone2') {
          // Supports both Numpad decimal layout and standard Arrow keys
          if (keys.current['.'] || keys.current['NumpadDecimal'] || keys.current['ArrowUp']) ay -= ACCEL;
          if (keys.current['2'] || keys.current['Numpad2'] || keys.current['ArrowDown']) ay += ACCEL;
          if (keys.current['1'] || keys.current['Numpad1'] || keys.current['ArrowLeft']) ax -= ACCEL;
          if (keys.current['3'] || keys.current['Numpad3'] || keys.current['ArrowRight']) ax += ACCEL;
        }

        // Apply drag and accelerate
        p.vx = (p.vx + ax) * DRAG;
        p.vy = (p.vy + ay) * DRAG;

        // Clamp speed
        const currentSpeed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        if (currentSpeed > SPEED) {
          p.vx = (p.vx / currentSpeed) * SPEED;
          p.vy = (p.vy / currentSpeed) * SPEED;
        }

        p.x += p.vx;
        p.y += p.vy;

        // Rotate facing direction
        if (Math.abs(p.vx) > 0.15 || Math.abs(p.vy) > 0.15) {
          p.angle = Math.atan2(p.vy, p.vx);
          
          // Emit tail tracks
          if (Math.random() < 0.18) {
            createDust(p.x, p.y, p.team === 'rover' ? '#ff7f50' : '#70a1ff');
          }
        }

        // Boundaries check
        if (p.x - p.radius < 0) { p.x = p.radius; p.vx = -p.vx * 0.4; }
        if (p.x + p.radius > CANVAS_W) { p.x = CANVAS_W - p.radius; p.vx = -p.vx * 0.4; }
        if (p.y - p.radius < 0) { p.y = p.radius; p.vy = -p.vy * 0.4; }
        if (p.y + p.radius > CANVAS_H) { p.y = CANVAS_H - p.radius; p.vy = -p.vy * 0.4; }

        // --- Tile Painting ---
        const col = Math.floor(p.x / CELL_W);
        const row = Math.floor(p.y / CELL_H);
        if (col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS) {
          const expectedVal = p.team === 'rover' ? 1 : 2;
          if (grid.current[row][col] !== expectedVal) {
            grid.current[row][col] = expectedVal;
            playSynthSound('capture');
          }
        }
      });

      // --- Collisions & Stuns ---
      const players = entities.current;
      for (let i = 0; i < players.length; i++) {
        for (let j = i + 1; j < players.length; j++) {
          const p1 = players[i];
          const p2 = players[j];

          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const minDist = p1.radius + p2.radius;

          if (dist < minDist) {
            // Push apart physics
            const angle = Math.atan2(dy, dx);
            const overlap = minDist - dist;
            
            const pushX = Math.cos(angle) * (overlap / 2 + 1);
            const pushY = Math.sin(angle) * (overlap / 2 + 1);

            p1.x -= pushX;
            p1.y -= pushY;
            p2.x += pushX;
            p2.y += pushY;

            // Bounce velocities
            const speedScale = 4.5;
            p1.vx = -Math.cos(angle) * speedScale;
            p1.vy = -Math.sin(angle) * speedScale;
            p2.vx = Math.cos(angle) * speedScale;
            p2.vy = Math.sin(angle) * speedScale;

            // Opponent stun triggers
            if (p1.team !== p2.team) {
              p1.stunTimer = 48; // 0.8s
              p2.stunTimer = 48;
              
              shakeIntensity.current = 8;
              playSynthSound('stun');
              
              // Spark particles
              for (let k = 0; k < 12; k++) {
                const burstAngle = Math.random() * Math.PI * 2;
                const burstSpd = 2 + Math.random() * 4;
                particles.current.push({
                  x: (p1.x + p2.x) / 2,
                  y: (p1.y + p2.y) / 2,
                  vx: Math.cos(burstAngle) * burstSpd,
                  vy: Math.sin(burstAngle) * burstSpd,
                  radius: 3 + Math.random() * 3,
                  alpha: 1,
                  decay: 0.04,
                  color: '#ffd200'
                });
              }
            }
          }
        }
      }

      // Update particles
      particles.current = particles.current.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;
        return p.alpha > 0;
      });

      // Update live capture percents
      let roversCount = 0;
      let dronesCount = 0;
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          if (grid.current[r][c] === 1) roversCount++;
          else if (grid.current[r][c] === 2) dronesCount++;
        }
      }
      const totalTiles = GRID_COLS * GRID_ROWS;
      setRoverPct(Math.round((roversCount / totalTiles) * 100));
      setDronePct(Math.round((dronesCount / totalTiles) * 100));
    };

    const createDust = (x: number, y: number, color: string) => {
      particles.current.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 1.5,
        vy: (Math.random() - 0.5) * 1.5,
        radius: 2 + Math.random() * 4,
        alpha: 0.7,
        decay: 0.03,
        color
      });
    };

    tickTimer = setInterval(tick, 1000 / 60);

    // Clock
    clockTimer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(tickTimer);
          clearInterval(clockTimer);
          running.current = false;
          handleGameOver();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(tickTimer);
      clearInterval(clockTimer);
    };
  }, [gameState]);

  // Game over post scores
  const handleGameOver = async () => {
    setGameState('FINISHED');
    playSynthSound('win');

    // Determine final percentages
    let roversCount = 0;
    let dronesCount = 0;
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (grid.current[r][c] === 1) roversCount++;
        else if (grid.current[r][c] === 2) dronesCount++;
      }
    }
    const totalTiles = GRID_COLS * GRID_ROWS;
    const finalRover = Math.round((roversCount / totalTiles) * 100);
    const finalDrone = Math.round((dronesCount / totalTiles) * 100);

    let victor: 'ROVER' | 'DRONE' | 'TIE' = 'TIE';
    let winP = finalRover;
    let winnerNames = '';
    let loserNames = '';

    if (finalRover > finalDrone) {
      victor = 'ROVER';
      winP = finalRover;
      winnerNames = `${rover1Name} & ${rover2Name}`;
      loserNames = `${drone1Name} & ${drone2Name}`;
    } else if (finalDrone > finalRover) {
      victor = 'DRONE';
      winP = finalDrone;
      winnerNames = `${drone1Name} & ${drone2Name}`;
      loserNames = `${rover1Name} & ${rover2Name}`;
    }

    setWinnerTeam(victor);
    setWinnerPct(winP);

    if (victor !== 'TIE') {
      try {
        const response = await fetch('/api/scores', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            game: 'mars',
            winnerName: winnerNames.trim().toUpperCase(),
            loserName: loserNames.trim().toUpperCase(),
            score: winP
          })
        });
        if (response.ok) {
          setIsSubmitted(true);
        }
      } catch (err) {
        console.error("Error submitting victory stats:", err);
      }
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

      // Handle screen shake
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.save();
      if (shakeIntensity.current > 0) {
        const dx = (Math.random() - 0.5) * shakeIntensity.current;
        const dy = (Math.random() - 0.5) * shakeIntensity.current;
        ctx.translate(dx, dy);
        shakeIntensity.current *= 0.88;
        if (shakeIntensity.current < 0.4) shakeIntensity.current = 0;
      }

      // 1. Draw painted grid tiles ("Astroneer" themed sand landscape)
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          const tx = c * CELL_W;
          const ty = r * CELL_H;
          const state = grid.current[r] ? grid.current[r][c] : 0;

          if (state === 1) {
            ctx.fillStyle = '#ff4757'; // Team Rover Red
          } else if (state === 2) {
            ctx.fillStyle = '#00f2fe'; // Team Drone Blue
          } else {
            // Alternating bright sand/neutral cells
            ctx.fillStyle = (r + c) % 2 === 0 ? '#ffca96' : '#ffd0a0';
          }

          ctx.fillRect(tx, ty, CELL_W, CELL_H);
          ctx.strokeStyle = '#ffe3c8';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx, ty, CELL_W, CELL_H);
        }
      }

      // Draw purple low-poly decorative background features
      ctx.fillStyle = 'rgba(165, 94, 237, 0.08)';
      ctx.beginPath();
      ctx.moveTo(0, CANVAS_H);
      ctx.lineTo(250, CANVAS_H - 140);
      ctx.lineTo(500, CANVAS_H);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(CANVAS_W, CANVAS_H);
      ctx.lineTo(CANVAS_W - 350, CANVAS_H - 180);
      ctx.lineTo(CANVAS_W - 600, CANVAS_H);
      ctx.fill();

      // 2. Draw Particles (dust + spark stars)
      particles.current.forEach(p => {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // 3. Draw Players (Cute Chibi Vehicles)
      entities.current.forEach(p => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);

        const size = p.radius * 2;

        if (p.team === 'rover') {
          // Draw Rover Chassis (Red/Orange with googly visor, wheels)
          ctx.fillStyle = '#2d3436'; // Treads background
          ctx.fillRect(-size / 2 - 2, -size / 2 + 2, size + 4, 6);
          ctx.fillRect(-size / 2 - 2, size / 2 - 8, size + 4, 6);

          ctx.fillStyle = p.color;
          ctx.strokeStyle = 'var(--border-comic)';
          ctx.lineWidth = 3.5;
          ctx.fillRect(-size / 2, -size * 0.4, size, size * 0.8);
          ctx.strokeRect(-size / 2, -size * 0.4, size, size * 0.8);

          // Visor Glass
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(size * 0.15, -size * 0.2, size * 0.3, size * 0.4);
          ctx.strokeRect(size * 0.15, -size * 0.2, size * 0.3, size * 0.4);

          // Eyes
          ctx.fillStyle = 'var(--border-comic)';
          ctx.beginPath();
          ctx.arc(size * 0.3, -size * 0.08, 2.5, 0, Math.PI * 2);
          ctx.arc(size * 0.3, size * 0.08, 2.5, 0, Math.PI * 2);
          ctx.fill();

        } else {
          // Draw Drone Chassis (Cyan/Purple with spinning prop blades)
          ctx.fillStyle = p.color;
          ctx.strokeStyle = 'var(--border-comic)';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, p.radius * 0.85, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Blades cross bar
          ctx.strokeStyle = 'var(--border-comic)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-size * 0.5, 0); ctx.lineTo(size * 0.5, 0);
          ctx.moveTo(0, -size * 0.5); ctx.lineTo(0, size * 0.5);
          ctx.stroke();

          // Spinning prop blades
          ctx.save();
          ctx.rotate(Date.now() * 0.015);
          ctx.fillStyle = '#747d8c';
          ctx.fillRect(-size * 0.5 - 3, -1.5, 6, 3);
          ctx.fillRect(size * 0.5 - 3, -1.5, 6, 3);
          ctx.fillRect(-1.5, -size * 0.5 - 3, 3, 6);
          ctx.fillRect(-1.5, size * 0.5 - 3, 3, 6);
          ctx.restore();

          // Visor
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(p.radius * 0.2, 0, 8, -Math.PI / 2, Math.PI / 2);
          ctx.fill();
          ctx.stroke();
          
          // Eye dots
          ctx.fillStyle = 'var(--border-comic)';
          ctx.beginPath();
          ctx.arc(p.radius * 0.2 + 2, -2.5, 1.8, 0, Math.PI * 2);
          ctx.arc(p.radius * 0.2 + 2, 2.5, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();

        // 4. Stun dizzy stars overlay
        if (p.stunTimer > 0) {
          ctx.save();
          ctx.translate(p.x, p.y - p.radius - 8);
          ctx.rotate(Date.now() * 0.012);
          
          ctx.fillStyle = '#fcd34d';
          for (let sIdx = 0; sIdx < 3; sIdx++) {
            const starAngle = (sIdx * Math.PI * 2) / 3;
            const sx = Math.cos(starAngle) * 12;
            const sy = Math.sin(starAngle) * 6;
            ctx.beginPath();
            ctx.arc(sx, sy, 3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      });

      ctx.restore();

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [gameState]);

  return (
    <div className={styles.container}>
      <Link href="/" className={styles.backBtn} onClick={() => playSynthSound('win')}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
        <span>Back to Hub</span>
      </Link>

      <div className={styles.uiOverlay}>
        <div className={styles.titleArea}>
          <h1 className={styles.gameTitle}>Mars Trials</h1>
          <div className={styles.gameSubtitle}>2v2 Territory Control Chaos</div>
        </div>

        {/* HUD dashboard displaying live painted score percentages */}
        <div className={styles.dashboard}>
          <div className={`${styles.teamScore} ${styles.teamRovers}`}>
            <span className={styles.teamName}>
              🔴 TEAM ROVER
            </span>
            <span className={styles.teamPercentage}>{roverPct}%</span>
            <span className={styles.lobbySubtext} style={{ color: '#ff6b81' }}>{rover1Name} & {rover2Name}</span>
          </div>

          <div className={styles.timerContainer}>
            <div className={styles.timerVal}>{timeLeft}s</div>
          </div>

          <div className={`${styles.teamScore} ${styles.teamDrones}`}>
            <span className={styles.teamName}>
              🔵 TEAM DRONE
            </span>
            <span className={styles.teamPercentage}>{dronePct}%</span>
            <span className={styles.lobbySubtext} style={{ color: '#70a1ff' }}>{drone1Name} & {drone2Name}</span>
          </div>
        </div>
      </div>

      <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} className={styles.canvas} />

      {/* Lobby Form */}
      {gameState === 'LOBBY' && (
        <div className={styles.overlay}>
          <h2 className={styles.overlayTitle}>ENTER MARS TEAM CREWS</h2>
          
          <form 
            onSubmit={(e) => { e.preventDefault(); startMatch(); }}
            className={styles.scoreForm}
          >
            <div className={styles.teamSetupBox}>
              
              {/* Team Rover input fields */}
              <div className={`${styles.teamColumn} ${styles.roversCol}`}>
                <span className={styles.teamColHeader} style={{ color: '#ff4757' }}>Team Rover (Red/Orange)</span>
                
                <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <label style={{ fontSize: '9px', fontWeight: 'bold', color: '#ff4757' }}>ROVER 1 PILOT (WASD):</label>
                  <input
                    type="text"
                    value={rover1Name}
                    onChange={(e) => setRover1Name(e.target.value.substring(0, 10).toUpperCase())}
                    className={styles.inputName}
                    required
                  />
                </div>

                <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <label style={{ fontSize: '9px', fontWeight: 'bold', color: '#ffa502' }}>ROVER 2 PILOT (8-5-4-6):</label>
                  <input
                    type="text"
                    value={rover2Name}
                    onChange={(e) => setRover2Name(e.target.value.substring(0, 10).toUpperCase())}
                    className={styles.inputName}
                    required
                  />
                </div>

                <div style={{ marginTop: '5px' }}>
                  <div className={styles.controlRow}><span>Rover 1 Steering</span><span className={styles.keyCap}>WASD</span></div>
                  <div className={styles.controlRow}><span>Rover 2 Steering</span><span className={styles.keyCap}>8-5-4-6</span></div>
                </div>
              </div>

              {/* Team Drone input fields */}
              <div className={`${styles.teamColumn} ${styles.dronesCol}`}>
                <span className={styles.teamColHeader} style={{ color: '#00f2fe' }}>Team Drone (Cyan/Purple)</span>

                <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <label style={{ fontSize: '9px', fontWeight: 'bold', color: '#00f2fe' }}>DRONE 1 PILOT (TFGH):</label>
                  <input
                    type="text"
                    value={drone1Name}
                    onChange={(e) => setDrone1Name(e.target.value.substring(0, 10).toUpperCase())}
                    className={styles.inputName}
                    required
                  />
                </div>

                <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <label style={{ fontSize: '9px', fontWeight: 'bold', color: '#a55eed' }}>DRONE 2 PILOT (1-2-3-DECIMAL):</label>
                  <input
                    type="text"
                    value={drone2Name}
                    onChange={(e) => setDrone2Name(e.target.value.substring(0, 10).toUpperCase())}
                    className={styles.inputName}
                    required
                  />
                </div>

                <div style={{ marginTop: '5px' }}>
                  <div className={styles.controlRow}><span>Drone 1 Steering</span><span className={styles.keyCap}>TFGH</span></div>
                  <div className={styles.controlRow}><span>Drone 2 Steering</span><span className={styles.keyCap}>1-2-3-Decimal</span></div>
                </div>
              </div>

            </div>

            <p className={styles.instructions}>
              Steer over map grid tiles to capture territory. Hit opponents of the other team to stun them for 0.8 seconds! The team with the most painted territory at 90s wins.
            </p>

            <button type="submit" className={styles.startButton}>
              START TERRITORY BATTLE
            </button>
          </form>
        </div>
      )}

      {/* Finished Screen */}
      {gameState === 'FINISHED' && (
        <div className={styles.overlay}>
          <div className={styles.scoreForm}>
            
            {winnerTeam === 'TIE' ? (
              <h2 className={`${styles.winningTeamName} ${styles.neutral}`}>
                GRID LOCK TIE!
              </h2>
            ) : (
              <h2 className={styles.winningTeamName} style={{ color: winnerTeam === 'ROVER' ? '#ff4757' : '#00f2fe' }}>
                {winnerTeam === 'ROVER' ? 'TEAM ROVER WINS!' : 'TEAM DRONE WINS!'}
              </h2>
            )}

            <p className={styles.victorySubtext}>
              {winnerTeam === 'TIE' ? (
                <span>Both teams captured equal territory!</span>
              ) : (
                <span>
                  Victory achieved with <span style={{ color: 'var(--comic-yellow-dark)' }}>{winnerPct}%</span> territory coverage!
                </span>
              )}
            </p>

            {isSubmitted && winnerTeam !== 'TIE' && (
              <div style={{ background: 'rgba(46, 204, 113, 0.15)', border: '3px solid var(--pixel-grass)', padding: '8px', borderRadius: '10px', margin: '5px 0' }}>
                <span style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--border-comic)' }}>
                  MATCH STATS POSTED TO STANDINGS
                </span>
              </div>
            )}

            <div style={{ display: 'flex', gap: '15px', justifyContent: 'center', marginTop: '10px' }}>
              <button onClick={startMatch} className={styles.startButton} style={{ fontSize: '0.85rem', padding: '10px 22px' }}>
                REMATCH
              </button>
              <Link href="/" className={styles.startButton} onClick={() => playSynthSound('win')} style={{ background: '#e2e8f0', display: 'flex', alignItems: 'center', fontSize: '0.85rem', padding: '10px 22px' }}>
                BACK TO HUB
              </Link>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
