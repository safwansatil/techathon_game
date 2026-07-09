'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import styles from '@/styles/bouncebot.module.css';
import SoundFX from '@/utils/audio';

// Type definitions
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  decay: number;
}

interface Platform {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  type?: 'static' | 'collapsing' | 'jump-pad' | 'slide-left' | 'slide-right' | 'fake';
  collapseTimer?: number;
  isCollapsed?: boolean;
}

interface Spike {
  x: number;
  y: number;
  width: number;
  height: number;
  moving?: boolean;
  range?: number;
  speed?: number;
  direction?: number;
  originalX?: number;
}

interface TrapTrigger {
  x: number;
  width: number;
  triggered: boolean;
  action: () => void;
}

interface Checkpoint {
  x: number;
  y: number;
  reached: boolean;
}

export default function BounceBotGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<'SANDBOX' | 'PLAYING' | 'FINISHED'>('SANDBOX');
  const [deaths, setDeaths] = useState(0);
  const [timer, setTimer] = useState(0.0);
  const [playerName1, setPlayerName1] = useState('');
  const [playerName2, setPlayerName2] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [rank, setRank] = useState<number | null>(null);
  
  // Game loop variables using refs to prevent React rerender lag
  const gameRunning = useRef(false);
  const deathsRef = useRef(0);
  const timerRef = useRef(0.0);
  const lastTime = useRef(0);
  
  // Controls state
  const keys = useRef<{ [key: string]: boolean }>({});
  
  // Physics variables (Drone with continuous vertical thrusters)
  const drone = useRef({
    x: 100,
    y: 400,
    vx: 0,
    vy: 0,
    radius: 16,
    isGrounded: false,
    angle: 0,
    propellerAngle: 0,
  });

  // Level configuration
  const LEVEL_WIDTH = 3200;
  const LEVEL_HEIGHT = 600;
  const VIEWPORT_WIDTH = 800;
  const VIEWPORT_HEIGHT = 600;
  
  const cameraX = useRef(0);
  const particles = useRef<Particle[]>([]);
  const platforms = useRef<Platform[]>([]);
  const spikes = useRef<Spike[]>([]);
  const triggers = useRef<TrapTrigger[]>([]);

  // Checkpoints
  const checkpoints = useRef<Checkpoint[]>([
    { x: 1000, y: 380, reached: false },
    { x: 2000, y: 380, reached: false }
  ]);
  const activeCheckpoint = useRef({ x: 100, y: 400 });
  
  // Rage bait dynamic objects
  const popupWall = useRef({ x: 1250, y: 600, width: 40, height: 250, targetY: 330, currentY: 600, active: false });
  const decoyPortal = useRef({ x: 2600, y: 390, radius: 25, triggered: false });
  const realPortal = useRef({ x: 3000, y: 440, radius: 30 });
  const messageText = useRef<{ text: string; x: number; y: number; duration: number } | null>(null);

  // Initialize level geometry
  const initLevel = (isSandbox: boolean) => {
    // Reset drone
    activeCheckpoint.current = isSandbox ? { x: 100, y: 300 } : { x: 100, y: 400 };
    drone.current.x = activeCheckpoint.current.x;
    drone.current.y = activeCheckpoint.current.y;
    drone.current.vx = 0;
    drone.current.vy = 0;
    drone.current.isGrounded = false;
    
    // Clear elements
    particles.current = [];
    
    if (isSandbox) {
      // Sandbox room borders and simple platforms
      platforms.current = [
        { x: 0, y: 550, width: 800, height: 50, color: '#1c1a30' }, // Floor
        { x: 0, y: 0, width: 800, height: 20, color: '#1c1a30' }, // Ceiling
        { x: 0, y: 0, width: 20, height: 600, color: '#1c1a30' }, // Left wall
        { x: 780, y: 0, width: 20, height: 600, color: '#1c1a30' }, // Right wall
        
        { x: 200, y: 410, width: 120, height: 20, color: '#ffb347' },
        { x: 450, y: 320, width: 120, height: 20, color: '#ffb347' },
        { x: 300, y: 200, width: 150, height: 20, color: 'var(--pixel-sky)' },
      ];
      spikes.current = [];
      triggers.current = [];
    } else {
      // Reset checkpoints
      checkpoints.current = [
        { x: 1000, y: 330, reached: false },
        { x: 2000, y: 330, reached: false }
      ];

      // Re-balanced course layout
      platforms.current = [
        { x: 0, y: 530, width: 500, height: 70, color: '#1c1a30' },
        { x: 600, y: 530, width: 400, height: 70, color: '#1c1a30' },
        { x: 1200, y: 530, width: 500, height: 70, color: '#1c1a30' },
        { x: 1800, y: 530, width: 600, height: 70, color: '#1c1a30' },
        { x: 2800, y: 500, width: 400, height: 100, color: '#1c1a30' },

        // Ceiling spikes cover
        { x: 0, y: 0, width: 3200, height: 30, color: '#1c1a30' },

        { x: 250, y: 440, width: 120, height: 20, color: '#f39c12', type: 'static' },
        { x: 420, y: 360, width: 100, height: 20, color: '#e74c3c', type: 'collapsing', collapseTimer: 0, isCollapsed: false },
        
        { x: 680, y: 440, width: 80, height: 20, color: '#9b59b6', type: 'static' },
        { x: 800, y: 510, width: 40, height: 20, color: '#e67e22', type: 'jump-pad' },
        
        { x: 1050, y: 380, width: 120, height: 20, color: '#34495e', type: 'static' },
        { x: 1350, y: 410, width: 120, height: 20, color: '#34495e', type: 'static' },

        { x: 1600, y: 420, width: 150, height: 20, color: '#00f2fe', type: 'slide-right' },
        { x: 1950, y: 440, width: 150, height: 20, color: '#ff0844', type: 'slide-left' },

        { x: 2300, y: 380, width: 100, height: 20, color: '#7f8c8d' },
        { x: 2460, y: 300, width: 80, height: 20, color: '#7f8c8d' },
        { x: 2600, y: 440, width: 120, height: 20, color: '#e74c3c', type: 'fake', isCollapsed: false },
      ];

      // Spikes layout
      spikes.current = [
        { x: 500, y: 560, width: 100, height: 40 },
        { x: 1000, y: 560, width: 200, height: 40 },
        { x: 1700, y: 560, width: 100, height: 40 },
        { x: 200, y: 30, width: 200, height: 30 },
        { x: 740, y: 30, width: 160, height: 30 },
        { x: 1300, y: 30, width: 200, height: 30 },

        { x: 1400, y: 500, width: 40, height: 30, moving: true, range: 200, speed: 2.5, direction: 1, originalX: 1400 },
        { x: 2600, y: 570, width: 200, height: 30 }
      ];

      // Reset popup wall
      popupWall.current = { x: 1250, y: 600, width: 40, height: 250, targetY: 330, currentY: 600, active: false };
      decoyPortal.current = { x: 2650, y: 390, radius: 25, triggered: false };

      // Set up triggers
      triggers.current = [
        {
          x: 1100,
          width: 50,
          triggered: false,
          action: () => {
            popupWall.current.active = true;
            SoundFX.playLaser();
          }
        },
        {
          x: 400,
          width: 50,
          triggered: false,
          action: () => {
            showMessage("CAREFUL WITH CRACKED BLOCKS...", 380, 200);
          }
        },
        {
          x: 1800,
          width: 50,
          triggered: false,
          action: () => {
            showMessage("REVERSE THRUST ZONE!", 1950, 150);
          }
        }
      ];
    }
  };

  const showMessage = (text: string, x: number, y: number) => {
    messageText.current = { text, x, y, duration: 90 };
  };

  // Keyboard Event Handlers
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

  // Launch Game
  const startRealGame = () => {
    if (!playerName1.trim() || !playerName2.trim()) return;

    setDeaths(0);
    setTimer(0.0);
    deathsRef.current = 0;
    timerRef.current = 0.0;
    lastTime.current = Date.now();
    setGameState('PLAYING');
    setIsSubmitted(false);
    setRank(null);
    
    initLevel(false);
    gameRunning.current = true;
    SoundFX.playSelect();
  };

  // Core Game Loop
  useEffect(() => {
    if (gameState === 'FINISHED') return;
    
    // Auto-start sandbox room
    if (gameState === 'SANDBOX') {
      initLevel(true);
      gameRunning.current = true;
    }

    let animationFrameId: number;
    
    const updatePhysics = () => {
      const p = drone.current;

      // --- PLAYER 1: Horizontal Movement (A and D keys) ---
      let targetVx = 0;
      if (keys.current['a'] || keys.current['KeyA']) {
        targetVx -= 5.0;
      }
      if (keys.current['d'] || keys.current['KeyD']) {
        targetVx += 5.0;
      }

      // Reverse horizontal controls in the reverse zone
      if (gameState === 'PLAYING' && p.x > 1800 && p.x < 2100) {
        targetVx = -targetVx;
      }

      // Smooth horizontal velocity (inertia)
      p.vx += (targetVx - p.vx) * 0.15;

      // --- PLAYER 2: Vertical Thrusters (J & L, or 8 & 2, or Arrow keys) ---
      const isUpPressed = keys.current['j'] || keys.current['KeyJ'] || keys.current['8'] || keys.current['Numpad8'] || keys.current['ArrowUp'] || keys.current['w'] || keys.current['KeyW'];
      const isDownPressed = keys.current['l'] || keys.current['KeyL'] || keys.current['2'] || keys.current['Numpad2'] || keys.current['ArrowDown'] || keys.current['s'] || keys.current['KeyS'];

      // True gravity acceleration (falls faster and faster if no thruster is applied)
      p.vy += 0.38;

      if (isUpPressed) {
        p.vy -= 0.85; // Upward thrust acceleration (overcomes gravity)
        p.isGrounded = false;
        if (Math.random() < 0.3) createJumpParticles(p.x, p.y + p.radius);
      } else if (isDownPressed) {
        p.vy += 0.65; // Downward active thrust acceleration
      }

      // Air resistance (damping) to cap terminal velocity
      p.vy *= 0.95;

      // Apply positions
      p.x += p.vx;
      p.y += p.vy;

      // Propeller spin animation
      p.propellerAngle += 0.5;

      // Boundary safety check
      if (p.x - p.radius < 0) {
        p.x = p.radius;
        p.vx = 0;
      }
      
      // Sandbox ceiling/floor limit
      if (gameState === 'SANDBOX') {
        if (p.y - p.radius < 20) {
          p.y = 20 + p.radius;
          p.vy = 0;
        }
        if (p.y + p.radius > 550) {
          p.y = 550 - p.radius;
          p.vy = 0;
          p.isGrounded = true;
        }
      } else {
        // Ceiling spike limit in main game
        if (p.y - p.radius < 30) {
          triggerDeath();
        }
        // Main game bottom boundary (pit = death)
        if (p.y - p.radius > LEVEL_HEIGHT) {
          triggerDeath();
        }

        // --- CHECKPOINT INTERSECTION (Main Game) ---
        checkpoints.current.forEach(cp => {
          if (!cp.reached && Math.abs(p.x - cp.x) < 40 && Math.abs(p.y - cp.y) < 60) {
            cp.reached = true;
            activeCheckpoint.current = { x: cp.x, y: cp.y };
            showMessage("CHECKPOINT SET!", cp.x, cp.y - 40);
            SoundFX.playCheckpoint();
          }
        });
      }

      // --- Check Triggers in Main Game ---
      if (gameState === 'PLAYING') {
        triggers.current.forEach(t => {
          if (!t.triggered && p.x >= t.x && p.x <= t.x + t.width) {
            t.triggered = true;
            t.action();
          }
        });

        // Popup Wall animation
        if (popupWall.current.active && popupWall.current.currentY > popupWall.current.targetY) {
          popupWall.current.currentY -= 8;
        }
      }

      // --- Collision Resolution (Platforms) ---
      let groundedThisFrame = false;

      const checkPlatformCollision = (platform: Platform) => {
        if (platform.isCollapsed) return;

        const left = platform.x;
        const right = platform.x + platform.width;
        const top = platform.y;
        const bottom = platform.y + platform.height;

        if (
          p.x + p.radius > left &&
          p.x - p.radius < right &&
          p.y + p.radius > top &&
          p.y - p.radius < bottom
        ) {
          const overlapLeft = (p.x + p.radius) - left;
          const overlapRight = right - (p.x - p.radius);
          const overlapTop = (p.y + p.radius) - top;
          const overlapBottom = bottom - (p.y - p.radius);

          const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

          if (minOverlap === overlapTop && p.vy >= 0) {
            p.y = top - p.radius;
            p.vy = 0;
            groundedThisFrame = true;

            if (platform.type === 'collapsing' && platform.collapseTimer === 0) {
              platform.collapseTimer = 18;
              showMessage("RUN!", platform.x, platform.y - 20);
            }
            if (platform.type === 'jump-pad') {
              p.vy = -18.5; // Spring launch
              createJumpParticles(p.x, p.y + p.radius);
              SoundFX.playJump();
              showMessage("BOING!", platform.x, platform.y - 20);
            }
            if (platform.type === 'slide-right') {
              p.vx += 1.5;
            }
            if (platform.type === 'slide-left') {
              p.vx -= 1.5;
            }
            if (platform.type === 'fake') {
              platform.isCollapsed = true;
              showMessage("LOL!", platform.x + 30, platform.y - 20);
              createExplosion(platform.x + platform.width / 2, platform.y + platform.height / 2, '#ff6b81');
              SoundFX.playCrash();
            }
          } else if (minOverlap === overlapBottom && p.vy <= 0) {
            p.y = bottom + p.radius;
            p.vy = 0.5;
          } else if (minOverlap === overlapLeft) {
            p.x = left - p.radius;
            p.vx = 0;
          } else if (minOverlap === overlapRight) {
            p.x = right + p.radius;
            p.vx = 0;
          }
        }
      };

      platforms.current.forEach(checkPlatformCollision);

      // Collide with popup wall
      if (gameState === 'PLAYING' && popupWall.current.active) {
        const wall = popupWall.current;
        if (
          p.x + p.radius > wall.x &&
          p.x - p.radius < wall.x + wall.width &&
          p.y + p.radius > wall.currentY &&
          p.y - p.radius < wall.currentY + wall.height
        ) {
          const overlapLeft = (p.x + p.radius) - wall.x;
          const overlapRight = (wall.x + wall.width) - (p.x - p.radius);
          const overlapTop = (p.y + p.radius) - wall.currentY;

          const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop);
          if (minOverlap === overlapTop && p.vy >= 0) {
            p.y = wall.currentY - p.radius;
            p.vy = 0;
            groundedThisFrame = true;
          } else if (minOverlap === overlapLeft) {
            p.x = wall.x - p.radius;
            p.vx = 0;
          } else {
            p.x = wall.x + wall.width + p.radius;
            p.vx = 0;
          }
        }
      }

      p.isGrounded = groundedThisFrame;

      // Handle collapsing platform tick
      platforms.current.forEach(platform => {
        if (platform.type === 'collapsing' && platform.collapseTimer !== undefined && platform.collapseTimer > 0) {
          platform.collapseTimer -= 1;
          if (platform.collapseTimer === 0) {
            platform.isCollapsed = true;
            createExplosion(platform.x + platform.width / 2, platform.y + platform.height / 2, '#fff');
            SoundFX.playCrash();
            
            setTimeout(() => {
              platform.isCollapsed = false;
              platform.collapseTimer = 0;
            }, 3000);
          }
        }
      });

      // --- Spikes & Decoy Collisions ---
      if (gameState === 'PLAYING') {
        spikes.current.forEach(s => {
          if (s.moving && s.originalX && s.range && s.speed && s.direction) {
            s.x += s.speed * s.direction;
            if (s.x > s.originalX + s.range) s.direction = -1;
            else if (s.x < s.originalX) s.direction = 1;
          }

          const spikeLeft = s.x;
          const spikeRight = s.x + s.width;
          const spikeTop = s.y;
          const spikeBottom = s.y + s.height;

          if (
            p.x + p.radius > spikeLeft &&
            p.x - p.radius < spikeRight &&
            p.y + p.radius > spikeTop &&
            p.y - p.radius < spikeBottom
          ) {
            triggerDeath();
          }
        });

        // Decoy portal
        const dp = decoyPortal.current;
        const dx = p.x - dp.x;
        const dy = p.y - dp.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < p.radius + dp.radius && !dp.triggered) {
          dp.triggered = true;
          triggerDeath();
        }

        // Real Portal win collision
        const rp = realPortal.current;
        const rdx = p.x - rp.x;
        const rdy = p.y - rp.y;
        const rdist = Math.sqrt(rdx * rdx + rdy * rdy);
        if (rdist < p.radius + rp.radius) {
          // Game Completed!
          gameRunning.current = false;
          handleGameWin();
        }
      }

      particles.current = particles.current.filter(part => {
        part.x += part.vx;
        part.y += part.vy;
        part.alpha -= part.decay;
        return part.alpha > 0;
      });

      // Keep camera centered on drone
      if (gameState === 'PLAYING') {
        const targetCamX = p.x - VIEWPORT_WIDTH / 2;
        cameraX.current += (targetCamX - cameraX.current) * 0.1;
        cameraX.current = Math.max(0, Math.min(cameraX.current, LEVEL_WIDTH - VIEWPORT_WIDTH));
      } else {
        cameraX.current = 0;
      }
    };

    // Instant Respawn with zero overlays, delays, or locks
    const triggerDeath = () => {
      createExplosion(drone.current.x, drone.current.y, '#ff4757');
      SoundFX.playCrash();
      
      // Increment deaths
      deathsRef.current += 1;
      setDeaths(deathsRef.current);
      
      // Reset position instantly to latest checkpoint
      drone.current.x = activeCheckpoint.current.x;
      drone.current.y = activeCheckpoint.current.y;
      drone.current.vx = 0;
      drone.current.vy = 0;
      drone.current.isGrounded = false;
      
      // Reset temporary triggers
      popupWall.current.active = false;
      popupWall.current.currentY = 600;
      
      if (gameState === 'PLAYING') {
        triggers.current.forEach(t => t.triggered = false);
        platforms.current.forEach(plat => {
          if (plat.type === 'collapsing' || plat.type === 'fake') {
            plat.isCollapsed = false;
            plat.collapseTimer = 0;
          }
        });
      }
    };

    // Particles creation helpers
    const createExplosion = (x: number, y: number, color: string) => {
      for (let i = 0; i < 20; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 5;
        particles.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 2 + Math.random() * 4,
          color,
          alpha: 1.0,
          decay: 0.02 + Math.random() * 0.03
        });
      }
    };

    const createJumpParticles = (x: number, y: number) => {
      for (let i = 0; i < 8; i++) {
        particles.current.push({
          x,
          y,
          vx: -2 + Math.random() * 4,
          vy: Math.random() * 2,
          radius: 2 + Math.random() * 2,
          color: '#8de5b0',
          alpha: 0.8,
          decay: 0.05
        });
      }
    };

    // Render loop
    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const p = drone.current;

      ctx.clearRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

      ctx.save();
      ctx.translate(-cameraX.current, 0);

      // --- Draw Level background (Sleek Mars/Lavender Outfit theme from index.html) ---
      if (gameState === 'PLAYING') {
        // Lavender-peach sky gradient
        const bgGrad = ctx.createLinearGradient(cameraX.current, 0, cameraX.current + VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
        bgGrad.addColorStop(0, '#c8c5e0'); 
        bgGrad.addColorStop(0.5, '#e1d2eb');
        bgGrad.addColorStop(1, '#ffe6c8');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(cameraX.current, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

        // Parallax dust layers (Outfit style)
        const drawDust = (scrollX: number, sizeScale: number, spacing: number, h: number, color: string) => {
          ctx.save(); ctx.fillStyle = color;
          const baseY = VIEWPORT_HEIGHT - h * 0.8;
          const count = Math.ceil(VIEWPORT_WIDTH / spacing) + 2;
          const offset = ((scrollX % spacing) + spacing) % spacing;
          for (let i = 0; i < count; i++) {
            const x = i * spacing - offset + cameraX.current;
            const w = spacing * (0.3 + 0.4 * Math.abs(Math.sin(i * 1.7)));
            ctx.beginPath();
            ctx.ellipse(x, baseY, w * sizeScale * 40, h, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        };

        // Draw parallax dust ridges
        drawDust(cameraX.current * 0.08, 0.06, 80,  16, 'rgba(200,150,120,.09)');
        drawDust(cameraX.current * 0.18, 0.10, 50,  11, 'rgba(190,140,110,.07)');
        drawDust(cameraX.current * 0.35, 0.14, 30,   8, 'rgba(180,130,100,.06)');

        // Draw camera grid lines
        ctx.save();
        ctx.strokeStyle = 'rgba(150,130,180,.12)'; ctx.lineWidth = 1;
        ctx.beginPath();
        const offX = cameraX.current % 40;
        for (let x = -offX + cameraX.current; x <= cameraX.current + VIEWPORT_WIDTH; x += 40) {
          ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, VIEWPORT_HEIGHT);
        }
        for (let y = 0; y <= VIEWPORT_HEIGHT; y += 40) {
          ctx.moveTo(cameraX.current, y + 0.5); ctx.lineTo(cameraX.current + VIEWPORT_WIDTH, y + 0.5);
        }
        ctx.stroke(); ctx.restore();

      } else {
        // Sandbox background
        ctx.fillStyle = '#c8c5e0';
        ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
        
        ctx.save();
        ctx.strokeStyle = 'rgba(150,130,180,.12)'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= VIEWPORT_WIDTH; x += 40) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, VIEWPORT_HEIGHT); }
        for (let y = 0; y <= VIEWPORT_HEIGHT; y += 40) { ctx.moveTo(0, y + 0.5); ctx.lineTo(VIEWPORT_WIDTH, y + 0.5); }
        ctx.stroke(); ctx.restore();
      }

      // --- Draw Platforms with index.html Dark Hatching Style ---
      const drawHatchedPlatform = (plat: Platform) => {
        if (plat.isCollapsed) return;

        // Base dark border fill
        ctx.fillStyle = '#1c1a30';
        ctx.fillRect(plat.x, plat.y, plat.width, plat.height);

        // Inner dark purple core
        ctx.fillStyle = '#222040';
        ctx.fillRect(plat.x + 4, plat.y + 4, plat.width - 8, plat.height - 8);

        // Hatching lines inside core
        ctx.save();
        ctx.beginPath();
        ctx.rect(plat.x + 4, plat.y + 4, plat.width - 8, plat.height - 8);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255,220,80,.05)';
        ctx.lineWidth = 3;
        for (let d = -40; d < plat.width + 40; d += 10) {
          ctx.beginPath();
          ctx.moveTo(plat.x + 4 + d, plat.y + 4);
          ctx.lineTo(plat.x + 4 + d + 40, plat.y + 4 + 40);
          ctx.stroke();
        }
        ctx.restore();

        // Stroke border
        ctx.strokeStyle = 'rgba(245,220,70,.18)';
        ctx.lineWidth = 1;
        ctx.strokeRect(plat.x + 0.5, plat.y + 0.5, plat.width - 1, plat.height - 1);

        // Gold glowing top cap
        ctx.save();
        ctx.shadowColor = '#f5e060';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#f5e060';
        ctx.fillRect(plat.x, plat.y, plat.width, 3);
        ctx.restore();

        // Top glow fill
        const tg = ctx.createLinearGradient(plat.x, plat.y + 3, plat.x, plat.y + 14);
        tg.addColorStop(0, 'rgba(245,224,96,.12)');
        tg.addColorStop(1, 'rgba(245,224,96,0)');
        ctx.fillStyle = tg;
        ctx.fillRect(plat.x, plat.y + 3, plat.width, 11);
      };

      platforms.current.forEach(drawHatchedPlatform);

      // --- Draw Checkpoints (Chibi robot pylons) ---
      if (gameState === 'PLAYING') {
        checkpoints.current.forEach(cp => {
          const reached = cp.reached;
          
          // Draw metallic pole
          ctx.fillStyle = '#222040';
          ctx.fillRect(cp.x - 3, cp.y - 40, 6, 40);
          ctx.strokeStyle = 'rgba(245,220,70,.3)';
          ctx.lineWidth = 2;
          ctx.strokeRect(cp.x - 3, cp.y - 40, 6, 40);

          // Draw base
          ctx.fillStyle = '#fcd34d';
          ctx.fillRect(cp.x - 15, cp.y - 10, 30, 10);
          ctx.strokeRect(cp.x - 15, cp.y - 10, 30, 10);

          // Glowing bulb
          ctx.beginPath();
          ctx.arc(cp.x, cp.y - 45, 10, 0, Math.PI * 2);
          
          const bulbGrad = ctx.createRadialGradient(cp.x, cp.y - 45, 2, cp.x, cp.y - 45, 10);
          if (reached) {
            bulbGrad.addColorStop(0, '#a8e6cf');
            bulbGrad.addColorStop(1, '#2ecc71');
            ctx.fillStyle = bulbGrad;
            ctx.shadowColor = '#2ecc71';
            ctx.shadowBlur = 10;
          } else {
            bulbGrad.addColorStop(0, '#ffaaa6');
            bulbGrad.addColorStop(1, '#e74c3c');
            ctx.fillStyle = bulbGrad;
          }
          ctx.fill();
          ctx.strokeStyle = 'var(--border-comic)';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Tiny faces
          ctx.fillStyle = 'var(--border-comic)';
          ctx.beginPath();
          ctx.arc(cp.x - 3, cp.y - 46, 1.5, 0, Math.PI * 2);
          ctx.arc(cp.x + 3, cp.y - 46, 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'var(--border-comic)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cp.x, cp.y - 44, 2, 0, Math.PI);
          ctx.stroke();
        });
      }

      // --- Draw Popup Wall ---
      if (gameState === 'PLAYING' && popupWall.current.active) {
        const wall = popupWall.current;
        ctx.fillStyle = '#1c1a30';
        ctx.fillRect(wall.x, wall.currentY, wall.width, wall.height);
        
        ctx.strokeStyle = 'rgba(245,220,70,.3)';
        ctx.lineWidth = 3;
        ctx.strokeRect(wall.x, wall.currentY, wall.width, wall.height);

        // Warning lines
        ctx.fillStyle = '#ffaa44';
        for (let wy = wall.currentY + 10; wy < wall.currentY + wall.height - 10; wy += 25) {
          ctx.beginPath();
          ctx.moveTo(wall.x + 4, wy);
          ctx.lineTo(wall.x + wall.width - 4, wy + 8);
          ctx.lineTo(wall.x + wall.width - 4, wy + 14);
          ctx.lineTo(wall.x + 4, wy + 6);
          ctx.closePath();
          ctx.fill();
        }
      }

      // --- Draw Spikes (Alternating Red and White Candy Cones) ---
      spikes.current.forEach(s => {
        const spikeCount = Math.floor(s.width / 20);
        const spikeW = s.width / spikeCount;

        for (let i = 0; i < spikeCount; i++) {
          const x1 = s.x + i * spikeW;
          const x2 = x1 + spikeW;
          const xc = x1 + spikeW / 2;
          
          const yBottom = s.y + s.height;
          const yTop = s.y;

          ctx.beginPath();
          if (s.y < 100) {
            ctx.moveTo(x1, s.y);
            ctx.lineTo(xc, s.y + s.height);
            ctx.lineTo(x2, s.y);
          } else {
            ctx.moveTo(x1, yBottom);
            ctx.lineTo(xc, yTop);
            ctx.lineTo(x2, yBottom);
          }
          ctx.closePath();

          ctx.fillStyle = (i % 2 === 0) ? '#ff4757' : '#ffffff';
          ctx.fill();

          ctx.strokeStyle = 'var(--border-comic)';
          ctx.lineWidth = 4;
          ctx.stroke();
        }
      });

      // --- Draw Portals ---
      if (gameState === 'PLAYING') {
        // Decoy portal
        const dp = decoyPortal.current;
        if (!dp.triggered) {
          ctx.beginPath();
          ctx.arc(dp.x, dp.y, dp.radius, 0, Math.PI * 2);
          const decoyGrad = ctx.createRadialGradient(dp.x, dp.y, 5, dp.x, dp.y, dp.radius);
          decoyGrad.addColorStop(0, '#fcd34d');
          decoyGrad.addColorStop(1, '#ff6b6b');
          ctx.fillStyle = decoyGrad;
          ctx.fill();
          ctx.strokeStyle = 'var(--border-comic)';
          ctx.lineWidth = 4;
          ctx.stroke();

          ctx.strokeStyle = 'white';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(dp.x, dp.y, dp.radius - 8, p.propellerAngle, p.propellerAngle + Math.PI);
          ctx.stroke();
        }

        // Real Portal
        const rp = realPortal.current;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        const realGrad = ctx.createRadialGradient(rp.x, rp.y, 5, rp.x, rp.y, rp.radius);
        realGrad.addColorStop(0, '#00ffff');
        realGrad.addColorStop(0.7, '#06d6a0');
        realGrad.addColorStop(1, '#1dd1a1');
        ctx.fillStyle = realGrad;
        ctx.fill();
        ctx.strokeStyle = 'var(--border-comic)';
        ctx.lineWidth = 5;
        ctx.stroke();

        ctx.strokeStyle = 'white';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius - 8, -p.propellerAngle, -p.propellerAngle + Math.PI);
        ctx.stroke();
      }

      // --- Draw Message Text Overlay ---
      if (messageText.current) {
        const msg = messageText.current;
        ctx.fillStyle = 'white';
        ctx.font = `bold 14px var(--font-cartoon)`;
        const textWidth = ctx.measureText(msg.text).width;
        
        ctx.fillStyle = 'white';
        ctx.fillRect(msg.x - 10, msg.y - 25, textWidth + 20, 35);
        ctx.strokeStyle = 'var(--border-comic)';
        ctx.lineWidth = 3;
        ctx.strokeRect(msg.x - 10, msg.y - 25, textWidth + 20, 35);

        ctx.fillStyle = 'var(--border-comic)';
        ctx.fillText(msg.text, msg.x, msg.y);

        msg.duration -= 1;
        if (msg.duration <= 0) {
          messageText.current = null;
        }
      }

      // --- Draw Particles ---
      particles.current.forEach(part => {
        ctx.save();
        ctx.globalAlpha = part.alpha;
        ctx.fillStyle = part.color;
        ctx.beginPath();
        ctx.arc(part.x, part.y, part.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // --- Draw Chibi Drone Ball (Large eye, pink cheeks, tiny propellers) ---
      ctx.save();
      ctx.translate(p.x, p.y);

      p.angle = p.vx * 0.04;
      ctx.rotate(p.angle);

      // Arms
      ctx.strokeStyle = 'var(--border-comic)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-24, -6);
      ctx.lineTo(24, -6);
      ctx.stroke();

      // Propellers
      ctx.save();
      ctx.translate(-24, -10);
      ctx.rotate(p.propellerAngle);
      ctx.strokeStyle = 'var(--border-comic)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
      ctx.fillStyle = '#747d8c';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(24, -10);
      ctx.rotate(-p.propellerAngle);
      ctx.strokeStyle = 'var(--border-comic)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
      ctx.fillStyle = '#747d8c';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Visor Face (Glossy chibi visor)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 4, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'var(--border-comic)';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Blushing Cheeks
      ctx.fillStyle = '#ff8787';
      ctx.beginPath();
      ctx.arc(-8, 8, 3.5, 0, Math.PI * 2);
      ctx.arc(8, 8, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Shiny reflection
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(-5, -2, 5, 3, Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();

      // Googly Eyes
      ctx.fillStyle = 'var(--border-comic)';
      let eyeOffset = 0;
      if (p.vy < -2) eyeOffset = -2;
      else if (p.vy > 2) eyeOffset = 2;

      ctx.beginPath();
      ctx.arc(-5, 4 + eyeOffset, 3.5, 0, Math.PI * 2);
      ctx.arc(5, 4 + eyeOffset, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // LED Light
      const lightOn = Math.floor(Date.now() / 200) % 2 === 0;
      ctx.fillStyle = lightOn ? '#2ed573' : '#ff4757';
      if (!p.isGrounded && p.vy > 6) ctx.fillStyle = '#ffa502';
      ctx.beginPath();
      ctx.arc(0, -6, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
      ctx.restore();

      if (gameState === 'SANDBOX') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.fillRect(10, 30, 260, 100);
        ctx.strokeStyle = 'var(--border-comic)';
        ctx.lineWidth = 3;
        ctx.strokeRect(10, 30, 260, 100);

        ctx.fillStyle = 'var(--border-comic)';
        ctx.font = '9px var(--font-pixel)';
        ctx.fillText("SANDBOX ROOM: PRACTICE AREA", 20, 50);
        
        ctx.font = '9px var(--font-cartoon)';
        ctx.fillStyle = 'var(--border-comic)';
        ctx.fillText("PLAYER 1: 'A' & 'D' (Steer)", 20, 75);
        ctx.fillText("PLAYER 2: 'J' & 'L' (Thrust)", 20, 95);
        ctx.fillText("          Or Arrow keys Up/Down", 20, 110);
      }
    };

    const loop = (timestamp: number) => {
      if (!gameRunning.current) return;
      
      const now = Date.now();
      const elapsed = (now - lastTime.current) / 1000;
      lastTime.current = now;

      if (gameState === 'PLAYING') {
        timerRef.current += elapsed;
        setTimer(timerRef.current);
      }

      updatePhysics();
      render();

      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [gameState]);

  // Handle Game Win Auto score post
  const handleGameWin = async () => {
    setGameState('FINISHED');
    const scoreVal = parseFloat(timerRef.current.toFixed(2));
    const combinedName = `${playerName1.trim()} & ${playerName2.trim()}`;

    try {
      const response = await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          game: 'bouncebot',
          name: combinedName,
          time: scoreVal,
          deaths: deathsRef.current
        }),
      });

      if (response.ok) {
        const apiScores = await (await fetch('/api/scores')).json();
        const rankIndex = apiScores.bouncebot.findIndex(
          (s: any) => s.name === combinedName.toUpperCase() && s.time === scoreVal && s.deaths === deathsRef.current
        );
        setRank(rankIndex !== -1 ? rankIndex + 1 : null);
        setIsSubmitted(true);
      }
    } catch (err) {
      console.error("Error auto-submitting score:", err);
    }
  };

  return (
    <div className={styles.container}>
      <Link href="/" className={styles.backBtn} onClick={() => SoundFX.playSelect()}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
        <span>Back to Hub</span>
      </Link>

      <div className={styles.gameWrapper}>
        <div className={styles.titleArea}>
          <h1 className={`${styles.gameTitle} text-pop`}>bouncebot</h1>
          <div className={styles.gameSubtitle}>Co-Op Chibi-Rage Adventure</div>
        </div>

        {/* HUD Bar */}
        <div className={styles.hud}>
          <div className={styles.hudItem}>
            <span>TIMER:</span>
            <span className={styles.hudValue}>{timer.toFixed(2)}s</span>
          </div>
          <div className={styles.hudItem} style={{ color: 'var(--robot-red)' }}>
            <span>DEATHS:</span>
            <span className={styles.hudValue} style={{ color: 'var(--robot-red)' }}>{deaths}</span>
          </div>
          <div className={styles.hudItem}>
            <span>PLAYERS:</span>
            <span className={styles.hudValue} style={{ color: 'var(--comic-blue-dark)', fontSize: '0.8rem' }}>
              {playerName1 && playerName2 ? `${playerName1} & ${playerName2}` : 'LOBBY'}
            </span>
          </div>
        </div>

        {/* Game Screen Container */}
        <div className={styles.canvasContainer}>
          <canvas
            ref={canvasRef}
            width={VIEWPORT_WIDTH}
            height={VIEWPORT_HEIGHT}
            className={styles.canvas}
          />

          {/* Lobby Screen */}
          {gameState === 'SANDBOX' && (
            <div className={styles.overlay}>
              <h2 className={styles.overlayTitle}>TEST CONTROLS & ENTER NAMES</h2>
              
              <form 
                onSubmit={(e) => { e.preventDefault(); startRealGame(); }}
                className={styles.scoreForm}
                style={{ background: 'transparent', border: 'none', padding: 0, boxShadow: 'none', gap: '15px' }}
              >
                <div style={{ display: 'flex', gap: '20px', width: '100%', maxWidth: '600px' }}>
                  <div style={{ flex: 1, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '0.85rem', color: 'var(--comic-blue-dark)', fontWeight: 'bold' }}>P1 NAME (A & D):</label>
                    <input
                      type="text"
                      placeholder="PLAYER 1"
                      value={playerName1}
                      onChange={(e) => setPlayerName1(e.target.value.substring(0, 10).toUpperCase())}
                      className={styles.inputName}
                      style={{ fontSize: '0.9rem', padding: '10px' }}
                      required
                    />
                  </div>

                  <div style={{ flex: 1, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '0.85rem', color: 'var(--pixel-pink)', fontWeight: 'bold' }}>P2 NAME (J & L):</label>
                    <input
                      type="text"
                      placeholder="PLAYER 2"
                      value={playerName2}
                      onChange={(e) => setPlayerName2(e.target.value.substring(0, 10).toUpperCase())}
                      className={styles.inputName}
                      style={{ fontSize: '0.9rem', padding: '10px' }}
                      required
                    />
                  </div>
                </div>

                <div className={styles.controlGuide} style={{ marginTop: '10px', marginBottom: '15px' }}>
                  <div className={`${styles.controlCard} ${styles.playerColor1}`} style={{ padding: '12px' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--comic-blue-dark)', fontWeight: 'bold' }}>P1 controls horizontal flight</span>
                    <div className={styles.keyContainer} style={{ marginTop: '6px' }}><div className={styles.keyCap} style={{ fontSize: '0.6rem', padding: '4px 8px' }}>A</div><div className={styles.keyCap} style={{ fontSize: '0.6rem', padding: '4px 8px' }}>D</div></div>
                  </div>
                  <div className={`${styles.controlCard} ${styles.playerColor2}`} style={{ padding: '12px' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--pixel-pink)', fontWeight: 'bold' }}>P2 controls vertical flight</span>
                    <div className={styles.keyContainer} style={{ marginTop: '6px' }}><div className={styles.keyCap} style={{ fontSize: '0.6rem', padding: '4px 8px' }}>J</div><div className={styles.keyCap} style={{ fontSize: '0.6rem', padding: '4px 8px' }}>L</div></div>
                  </div>
                </div>

                <button type="submit" className={styles.startButton} style={{ width: '100%', maxWidth: '300px' }}>
                  LAUNCH LEVEL
                </button>
              </form>
            </div>
          )}

          {/* Victory Overlay */}
          {gameState === 'FINISHED' && (
            <div className={styles.overlay}>
              <div className={styles.scoreForm}>
                <h2 className={styles.overlayTitle} style={{ color: 'var(--pixel-grass)' }}>MISSION COMPLETE!</h2>
                <p style={{ color: 'var(--border-comic)', fontWeight: 'bold', fontSize: '1rem', marginBottom: '10px' }}>
                  Congratulations <span style={{ color: 'var(--comic-blue-dark)' }}>{playerName1}</span> & <span style={{ color: 'var(--pixel-pink)' }}>{playerName2}</span>!
                </p>
                <div style={{ display: 'flex', justifyContent: 'space-around', margin: '5px 0', fontFamily: 'var(--font-pixel)', fontSize: '0.8rem', color: 'var(--border-comic)' }}>
                  <div>TIME: <span style={{ color: 'var(--comic-yellow-dark)' }}>{timer.toFixed(2)}s</span></div>
                  <div>DEATHS: <span style={{ color: 'var(--robot-red)' }}>{deaths}</span></div>
                </div>

                {isSubmitted && rank !== null && (
                  <div style={{ background: 'rgba(46, 204, 113, 0.15)', border: '3px solid var(--pixel-grass)', padding: '10px', borderRadius: '10px', margin: '10px 0' }}>
                    <span style={{ fontFamily: 'var(--font-pixel)', color: 'var(--border-comic)', fontSize: '0.85rem' }}>
                      GLOBAL RANKING: #{rank}
                    </span>
                  </div>
                )}
                
                <div style={{ display: 'flex', gap: '15px', justifyContent: 'center', marginTop: '15px' }}>
                  <button onClick={startRealGame} className={styles.startButton} style={{ background: 'var(--comic-blue)', fontSize: '0.85rem', padding: '10px 20px' }}>
                    PLAY AGAIN
                  </button>
                  <Link href="/" className={styles.startButton} onClick={() => SoundFX.playSelect()} style={{ background: '#e2e8f0', display: 'flex', alignItems: 'center', fontSize: '0.85rem', padding: '10px 20px' }}>
                    BACK TO HUB
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
