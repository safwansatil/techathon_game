'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import styles from '@/styles/mars.module.css';
import { roverBase64, droneBase64, bombBase64, bulletBase64 } from './assets';

interface Entity {
  id: string;
  team: 'rover' | 'drone';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  stunTimer: number;
  inArena: boolean;
  lastX?: number;
  lastY?: number;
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

interface Item {
  id: number;
  type: 'bomb' | 'bullet';
  x: number;
  y: number;
  radius: number;
  bob: number;
}

interface Projectile {
  id: number;
  team: 'rover' | 'drone';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export default function MarsTrialsPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [gameState, setGameState] = useState<'LOBBY' | 'PLAYING' | 'FINISHED'>('LOBBY');
  
  const [rover1Name, setRover1Name] = useState('ROVER A');
  const [rover2Name, setRover2Name] = useState('ROVER B');
  const [drone1Name, setDrone1Name] = useState('DRONE A');
  const [drone2Name, setDrone2Name] = useState('DRONE B');

  const [roverPct, setRoverPct] = useState(0);
  const [dronePct, setDronePct] = useState(0);
  const [timeLeft, setTimeLeft] = useState(90);
  
  const [winnerTeam, setWinnerTeam] = useState<'ROVER' | 'DRONE' | 'TIE'>('TIE');
  const [winnerPct, setWinnerPct] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const running = useRef(false);
  const timeLeftRef = useRef(90);
  const entities = useRef<Entity[]>([]);
  const particles = useRef<Particle[]>([]);
  const items = useRef<Item[]>([]);
  const projectiles = useRef<Projectile[]>([]);
  const shakeIntensity = useRef(0);
  const frameCount = useRef(0);
  const itemIdCounter = useRef(0);

  const roverImgRef = useRef<HTMLImageElement | null>(null);
  const droneImgRef = useRef<HTMLImageElement | null>(null);
  const bombImgRef = useRef<HTMLImageElement | null>(null);
  const bulletImgRef = useRef<HTMLImageElement | null>(null);
  
  const paintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const paintCtxRef = useRef<CanvasRenderingContext2D | null>(null);

  const CANVAS_W = 1920;
  const CANVAS_H = 1080;
  const ARENA_W = 900;
  const ARENA_H = 550;
  const ARENA_X = (CANVAS_W - ARENA_W) / 2;
  const ARENA_Y = (CANVAS_H - ARENA_H) / 2;

  const keys = useRef<{ [key: string]: boolean }>({});

  const handleKeyDown = (e: KeyboardEvent) => {
    keys.current[e.key.toLowerCase()] = true;
    keys.current[e.code] = true;
  };

  const handleKeyUp = (e: KeyboardEvent) => {
    keys.current[e.key.toLowerCase()] = false;
    keys.current[e.code] = false;
  };

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    
    const rImg = new Image();
    rImg.src = roverBase64;
    rImg.onload = () => { roverImgRef.current = rImg; };
    
    const dImg = new Image();
    dImg.src = droneBase64;
    dImg.onload = () => { droneImgRef.current = dImg; };

    const bImg = new Image();
    bImg.src = bombBase64;
    bImg.onload = () => { bombImgRef.current = bImg; };

    const bulImg = new Image();
    bulImg.src = bulletBase64;
    bulImg.onload = () => { bulletImgRef.current = bulImg; };

    // Offscreen Canvas for paint mapping
    if (!paintCanvasRef.current) {
      const pc = document.createElement('canvas');
      pc.width = ARENA_W;
      pc.height = ARENA_H;
      paintCanvasRef.current = pc;
      paintCtxRef.current = pc.getContext('2d');
    }

    // Apply high-DPI (Retina) scaling to canvas for crisp rendering
    const canvas = canvasRef.current;
    if (canvas) {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = CANVAS_W * dpr;
      canvas.height = CANVAS_H * dpr;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
      }
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const initAudio = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  };

  const playSynthSound = (type: 'capture' | 'stun' | 'win' | 'explosion' | 'shoot' | 'powerup') => {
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
      } else if (type === 'explosion') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(150, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.4);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.4);
        osc.start(); osc.stop(ctx.currentTime + 0.4);
      } else if (type === 'shoot') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(400, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.15);
        osc.start(); osc.stop(ctx.currentTime + 0.15);
      } else if (type === 'powerup') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, ctx.currentTime);
        osc.frequency.setValueAtTime(600, ctx.currentTime + 0.1);
        osc.frequency.setValueAtTime(800, ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.3);
        osc.start(); osc.stop(ctx.currentTime + 0.3);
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

  const paintCircle = (x: number, y: number, radius: number, team: 'rover' | 'drone') => {
    const pCtx = paintCtxRef.current;
    if (!pCtx) return;
    pCtx.fillStyle = team === 'rover' ? '#f47c19' : '#2e86de';
    pCtx.beginPath();
    pCtx.arc(x - ARENA_X, y - ARENA_Y, radius, 0, Math.PI * 2);
    pCtx.fill();
  };

  const calculateScores = () => {
    const pCtx = paintCtxRef.current;
    if (!pCtx) return;
    const imgData = pCtx.getImageData(0, 0, ARENA_W, ARENA_H).data;
    let red = 0;
    let blue = 0;
    
    // Pixel buffer holds RGBA (4 bytes per pixel)
    for (let i = 0; i < imgData.length; i += 4) {
      if (imgData[i+3] > 0) { // If pixel is not transparent
        if (imgData[i] > 128) {
          red++; // Red channel is dominant for #f47c19
        } else {
          blue++; // Blue/Cyan channel for #2e86de
        }
      }
    }
    const total = ARENA_W * ARENA_H;
    setRoverPct(Math.round((red / total) * 100));
    setDronePct(Math.round((blue / total) * 100));
    return { red, blue, total };
  };

  const startMatch = () => {
    initAudio();
    setIsSubmitted(false);
    setTimeLeft(90);
    timeLeftRef.current = 90;
    setGameState('PLAYING');
    running.current = true;
    frameCount.current = 0;

    if (paintCtxRef.current) {
      paintCtxRef.current.clearRect(0, 0, ARENA_W, ARENA_H);
    }
    setRoverPct(0);
    setDronePct(0);

    entities.current = [
      {
        id: 'drone1',
        team: 'drone',
        x: 420,
        y: CANVAS_H / 2 - 110,
        vx: 0,
        vy: 0,
        radius: 25,
        angle: 0,
        stunTimer: 0,
        inArena: false
      },
      {
        id: 'drone2',
        team: 'drone',
        x: 340,
        y: CANVAS_H / 2 + 30,
        vx: 0,
        vy: 0,
        radius: 25,
        angle: 0,
        stunTimer: 0,
        inArena: false
      },
      {
        id: 'rover1',
        team: 'rover',
        x: 1500,
        y: CANVAS_H / 2 - 110,
        vx: 0,
        vy: 0,
        radius: 25,
        angle: Math.PI, 
        stunTimer: 0,
        inArena: false
      },
      {
        id: 'rover2',
        team: 'rover',
        x: 1580,
        y: CANVAS_H / 2 + 30,
        vx: 0,
        vy: 0,
        radius: 25,
        angle: Math.PI,
        stunTimer: 0,
        inArena: false
      }
    ];

    particles.current = [];
    items.current = [];
    projectiles.current = [];
  };

  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    let tickTimer: any;
    let clockTimer: any;

    const tick = () => {
      if (!running.current) return;
      frameCount.current++;

      const SPEED = 5.5;
      const ACCEL = 0.4;
      const DRAG = 0.86;

      if (frameCount.current % 180 === 0 && items.current.length < 5) {
        const x = ARENA_X + 50 + Math.random() * (ARENA_W - 100);
        const y = ARENA_Y + 50 + Math.random() * (ARENA_H - 100);
        items.current.push({
          id: itemIdCounter.current++,
          type: Math.random() > 0.5 ? 'bomb' : 'bullet',
          x,
          y,
          radius: 16,
          bob: Math.random() * Math.PI * 2
        });
      }

      projectiles.current = projectiles.current.filter(proj => {
        proj.x += proj.vx;
        proj.y += proj.vy;
        proj.life -= 1;

        let hitWall = false;
        if (proj.x < ARENA_X || proj.x > ARENA_X + ARENA_W || proj.y < ARENA_Y || proj.y > ARENA_Y + ARENA_H) {
          hitWall = true;
        }

        if (hitWall || proj.life <= 0) {
          paintCircle(proj.x, proj.y, 45, proj.team);
          playSynthSound('explosion');
          shakeIntensity.current = 5;
          for (let k = 0; k < 15; k++) {
            const burstAngle = Math.random() * Math.PI * 2;
            const burstSpd = 1 + Math.random() * 5;
            createDust(proj.x, proj.y, proj.team === 'rover' ? '#f47c19' : '#2e86de', burstSpd * Math.cos(burstAngle), burstSpd * Math.sin(burstAngle), 6);
          }
          return false;
        }
        
        createDust(proj.x, proj.y, proj.team === 'rover' ? '#f47c19' : '#2e86de');
        return true;
      });

      entities.current.forEach(p => {
        if (p.stunTimer > 0) {
          p.stunTimer -= 1;
          p.vx *= 0.8;
          p.vy *= 0.8;
          p.x += p.vx;
          p.y += p.vy;
          return;
        }

        let ax = 0;
        let ay = 0;

        if (p.id === 'drone1') { 
          if (keys.current['w'] || keys.current['KeyW']) ay -= ACCEL;
          if (keys.current['s'] || keys.current['KeyS']) ay += ACCEL;
          if (keys.current['a'] || keys.current['KeyA']) ax -= ACCEL;
          if (keys.current['d'] || keys.current['KeyD']) ax += ACCEL;
        } else if (p.id === 'drone2') { 
          if (keys.current['8'] || keys.current['Numpad8']) ay -= ACCEL;
          if (keys.current['5'] || keys.current['Numpad5']) ay += ACCEL;
          if (keys.current['7'] || keys.current['Numpad7']) ax -= ACCEL;
          if (keys.current['6'] || keys.current['Numpad6']) ax += ACCEL;
        } else if (p.id === 'rover1') { 
          if (keys.current['y'] || keys.current['KeyY']) ay -= ACCEL;
          if (keys.current['h'] || keys.current['KeyH']) ay += ACCEL;
          if (keys.current['g'] || keys.current['KeyG']) ax -= ACCEL;
          if (keys.current['j'] || keys.current['KeyJ']) ax += ACCEL;
        } else if (p.id === 'rover2') { 
          if (keys.current['0'] || keys.current['Numpad0']) ay -= ACCEL;
          if (keys.current['2'] || keys.current['Numpad2']) ay += ACCEL;
          if (keys.current['1'] || keys.current['Numpad1']) ax -= ACCEL;
          if (keys.current['3'] || keys.current['Numpad3']) ax += ACCEL;
        }

        p.vx = (p.vx + ax) * DRAG;
        p.vy = (p.vy + ay) * DRAG;

        const speed = Math.hypot(p.vx, p.vy);
        if (speed > SPEED) {
          p.vx = (p.vx / speed) * SPEED;
          p.vy = (p.vy / speed) * SPEED;
        }

        p.x += p.vx;
        p.y += p.vy;

        if (speed > 0.15) {
          p.angle = Math.atan2(p.vy, p.vx);
          if (Math.random() < 0.2) {
            createDust(p.x, p.y, p.team === 'rover' ? '#ff7f50' : '#2e86de');
          }
        }

        const clampMargin = 10;
        if (!p.inArena) {
          if (p.x > ARENA_X + clampMargin && p.x < ARENA_X + ARENA_W - clampMargin &&
              p.y > ARENA_Y + clampMargin && p.y < ARENA_Y + ARENA_H - clampMargin) {
            p.inArena = true;
          }
        }

        if (p.inArena) {
          if (p.x < ARENA_X + clampMargin) { p.x = ARENA_X + clampMargin; p.vx *= -0.5; }
          if (p.x > ARENA_X + ARENA_W - clampMargin) { p.x = ARENA_X + ARENA_W - clampMargin; p.vx *= -0.5; }
          if (p.y < ARENA_Y + clampMargin) { p.y = ARENA_Y + clampMargin; p.vy *= -0.5; }
          if (p.y > ARENA_Y + ARENA_H - clampMargin) { p.y = ARENA_Y + ARENA_H - clampMargin; p.vy *= -0.5; }
        } else {
          if (p.x < p.radius) { p.x = p.radius; p.vx *= -0.5; }
          if (p.x > CANVAS_W - p.radius) { p.x = CANVAS_W - p.radius; p.vx *= -0.5; }
          if (p.y < p.radius) { p.y = p.radius; p.vy *= -0.5; }
          if (p.y > CANVAS_H - p.radius) { p.y = CANVAS_H - p.radius; p.vy *= -0.5; }
        }

        if (p.inArena && p.lastX !== undefined && p.lastY !== undefined && paintCtxRef.current) {
          const pCtx = paintCtxRef.current;
          pCtx.strokeStyle = p.team === 'rover' ? '#f47c19' : '#2e86de';
          pCtx.lineWidth = 32;
          pCtx.lineCap = 'round';
          pCtx.lineJoin = 'round';
          pCtx.beginPath();
          pCtx.moveTo(p.lastX - ARENA_X, p.lastY - ARENA_Y);
          pCtx.lineTo(p.x - ARENA_X, p.y - ARENA_Y);
          pCtx.stroke();
        }
        
        p.lastX = p.x;
        p.lastY = p.y;

        items.current = items.current.filter(item => {
          const dist = Math.hypot(item.x - p.x, item.y - p.y);
          if (dist < p.radius + item.radius) {
            playSynthSound('powerup');
            if (item.type === 'bomb') {
              paintCircle(p.x, p.y, 80, p.team);
              shakeIntensity.current = 10;
              playSynthSound('explosion');
              for (let k = 0; k < 20; k++) {
                createDust(p.x, p.y, p.team === 'rover' ? '#f47c19' : '#2e86de', (Math.random()-0.5)*10, (Math.random()-0.5)*10, 8);
              }
            } else if (item.type === 'bullet') {
              playSynthSound('shoot');
              const pSpd = 12;
              projectiles.current.push({
                id: itemIdCounter.current++,
                team: p.team,
                x: p.x,
                y: p.y,
                vx: Math.cos(p.angle) * pSpd,
                vy: Math.sin(p.angle) * pSpd,
                life: 60
              });
            }
            return false;
          }
          return true;
        });
      });

      const players = entities.current;
      for (let i = 0; i < players.length; i++) {
        for (let j = i + 1; j < players.length; j++) {
          const p1 = players[i];
          const p2 = players[j];

          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const dist = Math.hypot(dx, dy);
          const minDist = p1.radius + p2.radius;

          if (dist < minDist) {
            const angle = Math.atan2(dy, dx);
            const overlap = minDist - dist;
            
            const pushX = Math.cos(angle) * (overlap / 2 + 1);
            const pushY = Math.sin(angle) * (overlap / 2 + 1);

            p1.x -= pushX;
            p1.y -= pushY;
            p2.x += pushX;
            p2.y += pushY;

            const speedScale = 5;
            p1.vx = -Math.cos(angle) * speedScale;
            p1.vy = -Math.sin(angle) * speedScale;
            p2.vx = Math.cos(angle) * speedScale;
            p2.vy = Math.sin(angle) * speedScale;

            if (p1.team !== p2.team) {
              p1.stunTimer = 48;
              p2.stunTimer = 48;
              shakeIntensity.current = 8;
              playSynthSound('stun');
              
              for (let k = 0; k < 12; k++) {
                const burstAngle = Math.random() * Math.PI * 2;
                const burstSpd = 2 + Math.random() * 4;
                createDust((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, '#ffd200', Math.cos(burstAngle) * burstSpd, Math.sin(burstAngle) * burstSpd, 4);
              }
            }
          }
        }
      }

      particles.current = particles.current.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;
        return p.alpha > 0;
      });

      // Update UI scores once per second
      if (frameCount.current % 60 === 0) {
        calculateScores();
      }
    };

    const createDust = (x: number, y: number, color: string, vx?: number, vy?: number, radius?: number) => {
      particles.current.push({
        x, y,
        vx: vx !== undefined ? vx : (Math.random() - 0.5) * 1.5,
        vy: vy !== undefined ? vy : (Math.random() - 0.5) * 1.5,
        radius: radius || (2 + Math.random() * 4),
        alpha: 0.8,
        decay: 0.04,
        color
      });
    };

    tickTimer = setInterval(tick, 1000 / 60);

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

  const handleGameOver = async () => {
    setGameState('FINISHED');
    playSynthSound('win');

    const scores = calculateScores();
    if (!scores) return;

    const { red, blue, total } = scores;
    const finalRover = Math.round((red / total) * 100);
    const finalDrone = Math.round((blue / total) * 100);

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
      } catch (err) {}
    }
  };

  useEffect(() => {
    let animationFrameId: number;

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.save();
      if (shakeIntensity.current > 0) {
        const dx = (Math.random() - 0.5) * shakeIntensity.current;
        const dy = (Math.random() - 0.5) * shakeIntensity.current;
        ctx.translate(dx, dy);
        shakeIntensity.current *= 0.88;
        if (shakeIntensity.current < 0.4) shakeIntensity.current = 0;
      }

      ctx.save();
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(ARENA_X, ARENA_Y, ARENA_W, ARENA_H, 20);
      else ctx.rect(ARENA_X, ARENA_Y, ARENA_W, ARENA_H);
      ctx.clip();
      
      if (paintCanvasRef.current) {
        ctx.drawImage(paintCanvasRef.current, ARENA_X, ARENA_Y);
      }
      ctx.restore(); 

      items.current.forEach(item => {
        item.bob += 0.1;
        const yOffset = Math.sin(item.bob) * 4;
        
        ctx.save();
        ctx.translate(item.x, item.y + yOffset);
        
        ctx.fillStyle = '#ff4757'; // Red for both boxes
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(-14, -14, 28, 28, 6);
        } else {
          ctx.rect(-14, -14, 28, 28);
        }
        ctx.fill();
        
        ctx.strokeStyle = '#14171d';
        ctx.lineWidth = 3;
        ctx.stroke();

        const iconImg = item.type === 'bomb' ? bombImgRef.current : bulletImgRef.current;
        if (iconImg) {
          const iconSize = 20; // Fit inside the 28x28 box
          const aspect = iconImg.width / (iconImg.height || 1);
          let drawW = iconSize;
          let drawH = iconSize;
          if (aspect > 1) {
            drawH = iconSize / aspect;
          } else {
            drawW = iconSize * aspect;
          }
          ctx.drawImage(iconImg, -drawW/2, -drawH/2, drawW, drawH);
        }
        ctx.restore();
      });

      projectiles.current.forEach(proj => {
        ctx.save();
        ctx.translate(proj.x, proj.y);
        ctx.fillStyle = proj.team === 'rover' ? '#f47c19' : '#2e86de';
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#14171d';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      });

      particles.current.forEach(p => {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = p.alpha * 0.8;
        ctx.strokeStyle = '#14171d';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      });

      entities.current.forEach(p => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);

        const img = p.team === 'rover' ? roverImgRef.current : droneImgRef.current;
        const size = p.radius * 2.5; 
        if (img) {
          const aspect = img.width / (img.height || 1);
          let drawW = size;
          let drawH = size;
          if (aspect > 1) {
            drawH = size / aspect;
          } else {
            drawW = size * aspect;
          }
          ctx.drawImage(img, -drawW/2, -drawH/2, drawW, drawH);
        } else {
          ctx.fillStyle = p.team === 'rover' ? '#f47c19' : '#2e86de';
          ctx.beginPath(); ctx.arc(0,0, p.radius, 0, Math.PI*2); ctx.fill();
        }

        if (p.stunTimer > 0) {
          ctx.restore();
          ctx.save();
          ctx.translate(p.x, p.y - p.radius - 12);
          ctx.rotate(Date.now() * 0.012);
          
          ctx.fillStyle = '#fcd34d';
          for (let sIdx = 0; sIdx < 3; sIdx++) {
            const starAngle = (sIdx * Math.PI * 2) / 3;
            const sx = Math.cos(starAngle) * 16;
            const sy = Math.sin(starAngle) * 8;
            ctx.beginPath();
            ctx.arc(sx, sy, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#14171d';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
        ctx.restore();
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

        <div className={styles.dashboard}>
          <div className={`${styles.teamScore} ${styles.teamDrones}`}>
            <span className={styles.teamName}>
              🔵 TEAM DRONE
            </span>
            <span className={styles.teamPercentage}>{dronePct}%</span>
            <span className={styles.lobbySubtext} style={{ color: '#2e86de' }}>{drone1Name} & {drone2Name}</span>
          </div>

          <div className={styles.timerContainer}>
            <div className={styles.timerVal}>{timeLeft}s</div>
          </div>

          <div className={`${styles.teamScore} ${styles.teamRovers}`}>
            <span className={styles.teamName}>
              🔴 TEAM ROVER
            </span>
            <span className={styles.teamPercentage}>{roverPct}%</span>
            <span className={styles.lobbySubtext} style={{ color: '#f47c19' }}>{rover1Name} & {rover2Name}</span>
          </div>
        </div>
      </div>

      <div className={styles.arenaBounds} />
      <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} className={styles.canvas} />

      {gameState === 'LOBBY' && (
        <div className={styles.overlay}>
          <h2 className={styles.overlayTitle}>ENTER MARS TEAM CREWS</h2>
          
          <form 
            onSubmit={(e) => { e.preventDefault(); startMatch(); }}
            className={styles.scoreForm}
          >
            <div className={styles.teamSetupBox}>
              
              <div className={`${styles.teamColumn} ${styles.dronesCol}`}>
                <span className={styles.teamColHeader} style={{ color: '#2e86de' }}>Team Drone (Blue / Left)</span>

                <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <label style={{ fontSize: '9px', fontWeight: 'bold', color: '#2e86de' }}>DRONE 1 PILOT (W-A-S-D):</label>
                  <input
                    type="text"
                    value={drone1Name}
                    onChange={(e) => setDrone1Name(e.target.value.substring(0, 10).toUpperCase())}
                    className={styles.inputName}
                    required
                  />
                </div>

                <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <label style={{ fontSize: '9px', fontWeight: 'bold', color: '#a55eed' }}>DRONE 2 PILOT (Numpad 8-5-7-6):</label>
                  <input
                    type="text"
                    value={drone2Name}
                    onChange={(e) => setDrone2Name(e.target.value.substring(0, 10).toUpperCase())}
                    className={styles.inputName}
                    required
                  />
                </div>

                <div style={{ marginTop: '5px' }}>
                  <div className={styles.controlRow}><span>Drone 1 Steering</span><span className={styles.keyCap}>WASD</span></div>
                  <div className={styles.controlRow}><span>Drone 2 Steering</span><span className={styles.keyCap}>8-5-7-6</span></div>
                </div>
              </div>

              <div className={`${styles.teamColumn} ${styles.roversCol}`}>
                <span className={styles.teamColHeader} style={{ color: '#f47c19' }}>Team Rover (Orange / Right)</span>
                
                <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <label style={{ fontSize: '9px', fontWeight: 'bold', color: '#f47c19' }}>ROVER 1 PILOT (Y-G-H-J):</label>
                  <input
                    type="text"
                    value={rover1Name}
                    onChange={(e) => setRover1Name(e.target.value.substring(0, 10).toUpperCase())}
                    className={styles.inputName}
                    required
                  />
                </div>

                <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <label style={{ fontSize: '9px', fontWeight: 'bold', color: '#ffa502' }}>ROVER 2 PILOT (Numpad 0-2-1-3):</label>
                  <input
                    type="text"
                    value={rover2Name}
                    onChange={(e) => setRover2Name(e.target.value.substring(0, 10).toUpperCase())}
                    className={styles.inputName}
                    required
                  />
                </div>

                <div style={{ marginTop: '5px' }}>
                  <div className={styles.controlRow}><span>Rover 1 Steering</span><span className={styles.keyCap}>YGHJ</span></div>
                  <div className={styles.controlRow}><span>Rover 2 Steering</span><span className={styles.keyCap}>0-2-1-3</span></div>
                </div>
              </div>

            </div>

            <p className={styles.instructions}>
              Start at your stations! Drive into the arena to paint tiles.<br/>
              Grab Bomb (B) and Bullet (►) drops for auto-bursts.<br/>
              Hit opponents to stun them for 0.8 seconds.
            </p>

            <button type="submit" className={styles.startButton}>
              START TERRITORY BATTLE
            </button>
          </form>
        </div>
      )}

      {gameState === 'FINISHED' && (
        <div className={styles.overlay}>
          <div className={styles.scoreForm}>
            
            {winnerTeam === 'TIE' ? (
              <h2 className={`${styles.winningTeamName} ${styles.neutral}`}>
                GRID LOCK TIE!
              </h2>
            ) : (
              <h2 className={styles.winningTeamName} style={{ color: winnerTeam === 'ROVER' ? '#f47c19' : '#2e86de' }}>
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
