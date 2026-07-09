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
  originalY?: number;
}

interface LevelData {
  name: string;
  theme: {
    bgGradient: [string, string];
    platformColor: string;
    platformAccent: string;
    textColor: string;
  };
  startPos: { x: number; y: number };
  platforms: Platform[];
  spikes: Spike[];
}

// 5 Levels Configuration (Extended to 1200px scrolling length)
const LEVELS: LevelData[] = [
  // LEVEL 1: BABY STEPS (Green & White Theme)
  {
    name: "LEVEL 1: BABY STEPS",
    theme: {
      bgGradient: ['#e2f0d9', '#c5e0b4'],
      platformColor: '#385723',
      platformAccent: '#70ad47',
      textColor: '#385723'
    },
    startPos: { x: 80, y: 300 },
    platforms: [
      { x: 0, y: 550, width: 1200, height: 50, color: '#385723' }, // Floor
      { x: 0, y: 0, width: 1200, height: 30, color: '#385723' }, // Ceiling
      { x: 0, y: 0, width: 20, height: 600, color: '#385723' }, // Left wall
      { x: 1180, y: 0, width: 20, height: 600, color: '#385723' }, // Right wall
      
      { x: 280, y: 360, width: 180, height: 25, color: '#70ad47' },
      { x: 540, y: 180, width: 180, height: 25, color: '#70ad47' },
      { x: 800, y: 380, width: 180, height: 25, color: '#70ad47' }
    ],
    spikes: [
      { x: 350, y: 520, width: 80, height: 30 },
      { x: 620, y: 520, width: 80, height: 30 },
      { x: 850, y: 30, width: 80, height: 30 }
    ]
  },
  // LEVEL 2: COLLAPSING RUN (Blue & White Theme)
  {
    name: "LEVEL 2: COLLAPSING RUN",
    theme: {
      bgGradient: ['#ddebf7', '#bdd7ee'],
      platformColor: '#1f4e78',
      platformAccent: '#2f5597',
      textColor: '#1f4e78'
    },
    startPos: { x: 80, y: 300 },
    platforms: [
      { x: 0, y: 550, width: 1200, height: 50, color: '#1f4e78' },
      { x: 0, y: 0, width: 1200, height: 30, color: '#1f4e78' },
      { x: 0, y: 0, width: 20, height: 600, color: '#1f4e78' },
      { x: 1180, y: 0, width: 20, height: 600, color: '#1f4e78' },

      // Structural tunnels
      { x: 200, y: 30, width: 60, height: 180, color: '#1f4e78' },
      { x: 200, y: 390, width: 60, height: 160, color: '#1f4e78' },
      
      // Collapsing walkways in sequence
      { x: 280, y: 340, width: 120, height: 20, color: '#ffb347', type: 'collapsing', collapseTimer: 0, isCollapsed: false },
      { x: 440, y: 270, width: 120, height: 20, color: '#ffb347', type: 'collapsing', collapseTimer: 0, isCollapsed: false },
      { x: 600, y: 360, width: 120, height: 20, color: '#ffb347', type: 'collapsing', collapseTimer: 0, isCollapsed: false },
      { x: 760, y: 280, width: 120, height: 20, color: '#ffb347', type: 'collapsing', collapseTimer: 0, isCollapsed: false },

      // Fake block path
      { x: 920, y: 350, width: 100, height: 20, color: '#e74c3c', type: 'fake', isCollapsed: false }
    ],
    spikes: [
      { x: 260, y: 520, width: 620, height: 30 },
      { x: 920, y: 520, width: 120, height: 30 }
    ]
  },
  // LEVEL 3: MACHINERY SHAFTS (Yellow & Red Theme)
  {
    name: "LEVEL 3: MACHINERY SHAFTS",
    theme: {
      bgGradient: ['#fff2cc', '#ffe699'],
      platformColor: '#7f6000',
      platformAccent: '#bf9000',
      textColor: '#7f6000'
    },
    startPos: { x: 80, y: 300 },
    platforms: [
      { x: 0, y: 550, width: 1200, height: 50, color: '#7f6000' },
      { x: 0, y: 0, width: 1200, height: 30, color: '#7f6000' },
      { x: 0, y: 0, width: 20, height: 600, color: '#7f6000' },
      { x: 1180, y: 0, width: 20, height: 600, color: '#7f6000' },

      // Wind-slides that accelerate or pull the drone
      { x: 240, y: 380, width: 140, height: 20, color: '#00f2fe', type: 'slide-right' },
      { x: 780, y: 240, width: 140, height: 20, color: '#da70d6', type: 'slide-left' },

      // Jump-pad launch blocks
      { x: 520, y: 510, width: 70, height: 40, color: '#ff0844', type: 'jump-pad' },

      // Obstacle barriers
      { x: 420, y: 30, width: 60, height: 240, color: '#7f6000' },
      { x: 640, y: 320, width: 60, height: 230, color: '#7f6000' }
    ],
    spikes: [
      // Moving spike shafts
      { x: 180, y: 30, width: 40, height: 30, moving: true, range: 350, speed: 4, direction: 1, originalY: 30 },
      { x: 700, y: 400, width: 40, height: 30, moving: true, range: 350, speed: 5, direction: -1, originalY: 45 },
      { x: 240, y: 520, width: 280, height: 30 }
    ]
  },
  // LEVEL 4: THE TRAP MATRIX [Ragebait] (Saturated Red & Black Theme)
  {
    name: "LEVEL 4: THE TRAP MATRIX",
    theme: {
      bgGradient: ['#fce4d6', '#f8cbad'],
      platformColor: '#c00000',
      platformAccent: '#ff0000',
      textColor: '#c00000'
    },
    startPos: { x: 80, y: 300 },
    platforms: [
      { x: 0, y: 550, width: 1200, height: 50, color: '#c00000' },
      { x: 0, y: 0, width: 1200, height: 30, color: '#c00000' },
      { x: 0, y: 0, width: 20, height: 600, color: '#c00000' },
      { x: 1180, y: 0, width: 20, height: 600, color: '#c00000' },

      // Intro tunnel
      { x: 160, y: 30, width: 50, height: 200, color: '#c00000' },
      { x: 160, y: 380, width: 50, height: 170, color: '#c00000' }
    ],
    spikes: [
      { x: 210, y: 520, width: 640, height: 30 }
    ]
  },
  // LEVEL 5: PORTAL DECEPTION [Ultimate Ragebait] (Y2K Pink & Lime Theme)
  {
    name: "LEVEL 5: PORTAL DECEPTION",
    theme: {
      bgGradient: ['#f5d6eb', '#f1c4e4'],
      platformColor: '#800080',
      platformAccent: '#da70d6',
      textColor: '#800080'
    },
    startPos: { x: 80, y: 300 },
    platforms: [
      { x: 0, y: 550, width: 1200, height: 50, color: '#800080' },
      { x: 0, y: 0, width: 1200, height: 30, color: '#800080' },
      { x: 0, y: 0, width: 20, height: 600, color: '#800080' },
      { x: 1180, y: 0, width: 20, height: 600, color: '#800080' },

      // Narrowing walls
      { x: 220, y: 180, width: 60, height: 370, color: '#800080' },
      { x: 480, y: 30, width: 60, height: 370, color: '#800080' },
      { x: 740, y: 180, width: 60, height: 370, color: '#800080' }
    ],
    spikes: [
      { x: 280, y: 520, width: 200, height: 30 },
      { x: 540, y: 520, width: 200, height: 30 },
      { x: 800, y: 520, width: 140, height: 30 }
    ]
  }
];

export default function BounceBotGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<'SANDBOX' | 'PLAYING' | 'FINISHED'>('SANDBOX');
  const [deaths, setDeaths] = useState(0);
  const [timer, setTimer] = useState(140.0);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [playerName1, setPlayerName1] = useState('');
  const [playerName2, setPlayerName2] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [rank, setRank] = useState<number | null>(null);
  
  // Game loop variables using refs to prevent React rerender lag
  const gameRunning = useRef(false);
  const deathsRef = useRef(0);
  const timerRef = useRef(140.0);
  const lastTime = useRef(0);
  const currentLevelRef = useRef(1);
  
  // Controls state (strictly filters A/D and I/K)
  const keys = useRef<{ [key: string]: boolean }>({});
  
  // Physics variables (Drone with continuous vertical thrusters - radius increased to 22)
  const drone = useRef({
    x: 80,
    y: 300,
    vx: 0,
    vy: 0,
    radius: 22,
    isGrounded: false,
    angle: 0,
    propellerAngle: 0,
  });

  const VIEWPORT_WIDTH = 800;
  const VIEWPORT_HEIGHT = 600;
  const LEVEL_WIDTH = 1200;
  
  const cameraX = useRef(0);
  const particles = useRef<Particle[]>([]);
  const platforms = useRef<Platform[]>([]);
  const spikes = useRef<Spike[]>([]);
  
  // Dynamic Ragebait Obstacles
  // Level 4 Crushers
  const level4Crushers = useRef([
    { x: 360, y: -220, width: 60, height: 340, currentY: -220, targetY: 30, active: false },
    { x: 580, y: 480, width: 60, height: 340, currentY: 480, targetY: 230, active: false },
    { x: 800, y: -220, width: 60, height: 340, currentY: -220, targetY: 30, active: false }
  ]);
  const isControlsInverted = useRef(false);
  const isLevel4Shrinking = useRef(false);
  const level4CeilingY = useRef(30);
  const level4FloorY = useRef(550);

  // Level 5 Teleporting Portals & Laser Gate Switch
  const realPortal = useRef({ x: 1120, y: 450, radius: 25 });
  const decoyPortals = useRef([
    { x: 1120, y: 150, radius: 25 },
    { x: 1120, y: 300, radius: 25 }
  ]);
  const level5SwapCount = useRef(0);
  const level5LastSwapTime = useRef(0);
  const isLevel5GateOpen = useRef(false);

  const messageText = useRef<{ text: string; x: number; y: number; duration: number } | null>(null);

  // Initialize level geometry
  const initLevel = (isSandbox: boolean, lvlNum: number = 1) => {
    // Clear particles
    particles.current = [];
    cameraX.current = 0;
    
    // Reset Level 4 crusher variables
    level4Crushers.current = [
      { x: 360, y: -220, width: 60, height: 340, currentY: -220, targetY: 30, active: false },
      { x: 580, y: 480, width: 60, height: 340, currentY: 480, targetY: 230, active: false },
      { x: 800, y: -220, width: 60, height: 340, currentY: -220, targetY: 30, active: false }
    ];
    isControlsInverted.current = false;
    isLevel4Shrinking.current = false;
    level4CeilingY.current = 30;
    level4FloorY.current = 550;

    // Reset Level 5 portal positions & Switch Gate
    realPortal.current = { x: 1120, y: 450, radius: 25 };
    decoyPortals.current = [
      { x: 1120, y: 150, radius: 25 },
      { x: 1120, y: 300, radius: 25 }
    ];
    level5SwapCount.current = 0;
    level5LastSwapTime.current = 0;
    isLevel5GateOpen.current = false;

    if (isSandbox) {
      // Sandbox room practice platforms
      drone.current.x = 100;
      drone.current.y = 300;
      drone.current.vx = 0;
      drone.current.vy = 0;
      drone.current.isGrounded = false;

      platforms.current = [
        { x: 0, y: 550, width: 800, height: 50, color: '#1c1a30' },
        { x: 0, y: 0, width: 800, height: 30, color: '#1c1a30' },
        { x: 0, y: 0, width: 20, height: 600, color: '#1c1a30' },
        { x: 780, y: 0, width: 20, height: 600, color: '#1c1a30' },
        
        { x: 250, y: 400, width: 140, height: 20, color: '#ffb347' },
        { x: 450, y: 250, width: 140, height: 20, color: '#00bfa5' },
      ];
      spikes.current = [];
    } else {
      const lvl = LEVELS[lvlNum - 1];
      drone.current.x = lvl.startPos.x;
      drone.current.y = lvl.startPos.y;
      drone.current.vx = 0;
      drone.current.vy = 0;
      drone.current.isGrounded = false;

      // Deep copy platforms & spikes
      platforms.current = lvl.platforms.map(p => ({ ...p }));
      spikes.current = lvl.spikes.map(s => ({ ...s }));

      showMessage(lvl.name, 250, 100);
    }
  };

  const showMessage = (text: string, x: number, y: number) => {
    messageText.current = { text, x, y, duration: 120 };
  };

  // Keyboard Event Handlers (Strictly filters A/D for Player 1, I/K for Player 2)
  const handleKeyDown = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    if (key === 'a' || key === 'd' || key === 'i' || key === 'k') {
      keys.current[key] = true;
    }
  };

  const handleKeyUp = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    if (key === 'a' || key === 'd' || key === 'i' || key === 'k') {
      keys.current[key] = false;
    }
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
    setTimer(140.0);
    setCurrentLevel(1);
    deathsRef.current = 0;
    timerRef.current = 140.0;
    currentLevelRef.current = 1;
    lastTime.current = Date.now();
    setGameState('PLAYING');
    setIsSubmitted(false);
    setRank(null);
    
    initLevel(false, 1);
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
      const lvlIdx = currentLevelRef.current;

      // --- PLAYER 1: Horizontal Movement (A and D keys strictly) ---
      let targetVx = 0;
      if (keys.current['a']) {
        targetVx -= 5.0;
      }
      if (keys.current['d']) {
        targetVx += 5.0;
      }

      // Reverse horizontal controls in the reverse zone (Level 4)
      if (gameState === 'PLAYING' && lvlIdx === 4 && isControlsInverted.current) {
        targetVx = -targetVx;
      }

      // Smooth horizontal velocity (inertia)
      p.vx += (targetVx - p.vx) * 0.15;

      // --- PLAYER 2: Vertical Thrusters (I & K keys strictly) ---
      let isUpPressed = keys.current['i'];
      let isDownPressed = keys.current['k'];

      // Reverse vertical controls in the reverse zone (Level 4)
      if (gameState === 'PLAYING' && lvlIdx === 4 && isControlsInverted.current) {
        const temp = isUpPressed;
        isUpPressed = isDownPressed;
        isDownPressed = temp;
      }

      // True gravity acceleration
      p.vy += 0.38;

      if (isUpPressed) {
        p.vy -= 0.85; // Upward thrust
        p.isGrounded = false;
        if (Math.random() < 0.2) createJumpParticles(p.x, p.y + p.radius);
      } else if (isDownPressed) {
        p.vy += 0.65; // Downward active thrust
      }

      // Air resistance (damping)
      p.vy *= 0.95;

      // Apply positions
      p.x += p.vx;
      p.y += p.vy;

      // Propeller spin
      p.propellerAngle += 0.5;

      // Left boundary limit
      if (p.x - p.radius < 20) {
        p.x = 20 + p.radius;
        p.vx = 0;
      }

      // Right boundary limit
      const maxLvlWidth = gameState === 'PLAYING' ? LEVEL_WIDTH : VIEWPORT_WIDTH;
      if (p.x + p.radius > maxLvlWidth - 20) {
        p.x = maxLvlWidth - 20 - p.radius;
        p.vx = 0;
      }
      
      // Sandbox ceiling/floor limit
      if (gameState === 'SANDBOX') {
        if (p.y - p.radius < 30) {
          p.y = 30 + p.radius;
          p.vy = 0;
        }
        if (p.y + p.radius > 550) {
          p.y = 550 - p.radius;
          p.vy = 0;
          p.isGrounded = true;
        }
      } else {
        // Ceiling spike limit in main game
        const ceilLimit = lvlIdx === 4 ? level4CeilingY.current : 30;
        if (p.y - p.radius < ceilLimit) {
          triggerDeath();
        }
        // Main game bottom boundary (pit = death)
        const floorLimit = lvlIdx === 4 ? level4FloorY.current : 550;
        if (p.y + p.radius > floorLimit) {
          triggerDeath();
        }

        // --- LEVEL SPECIFIC ANOMALIES & TRAPS ---
        if (lvlIdx === 4) {
          // Inversion Zone Detection (Middle area 300 to 850)
          if (p.x >= 300 && p.x <= 850) {
            if (!isControlsInverted.current) {
              isControlsInverted.current = true;
              showMessage("REVERSED CONTROLS!", 450, 180);
              SoundFX.playError();
            }
          } else {
            isControlsInverted.current = false;
          }

          // Crusher triggers
          if (p.x > 260) {
            level4Crushers.current[0].active = true;
          }
          if (p.x > 480) {
            level4Crushers.current[1].active = true;
          }
          if (p.x > 700) {
            level4Crushers.current[2].active = true;
          }

          // Crusher animations sliding
          level4Crushers.current.forEach((c, idx) => {
            if (c.active) {
              c.currentY += (c.targetY - c.currentY) * 0.15;
            }
          });

          // Level 4 shrinking boundary
          if (p.x > 850) {
            isLevel4Shrinking.current = true;
          }
          if (isLevel4Shrinking.current) {
            if (level4CeilingY.current < 110) level4CeilingY.current += 1.5;
            if (level4FloorY.current > 470) level4FloorY.current -= 1.5;
          }
        }

        if (lvlIdx === 5) {
          // Button Collision to open Laser Gate
          if (!isLevel5GateOpen.current) {
            const btnX = 680;
            const btnY = 380;
            const btnW = 40;
            const btnH = 20;
            if (
              p.x + p.radius > btnX &&
              p.x - p.radius < btnX + btnW &&
              p.y + p.radius > btnY &&
              p.y - p.radius < btnY + btnH
            ) {
              isLevel5GateOpen.current = true;
              SoundFX.playCheckpoint();
              showMessage("GATE OPENED!", 680, 340);
            }
          }

          // Gate collision block
          if (!isLevel5GateOpen.current) {
            const gateX = 940;
            const gateY = 30;
            const gateW = 40;
            const gateH = 440;
            if (
              p.x + p.radius > gateX &&
              p.x - p.radius < gateX + gateW &&
              p.y + p.radius > gateY &&
              p.y - p.radius < gateY + gateH
            ) {
              const overlapLeft = (p.x + p.radius) - gateX;
              const overlapRight = (gateX + gateW) - (p.x - p.radius);
              const overlapTop = (p.y + p.radius) - gateY;
              const overlapBottom = (gateY + gateH) - (p.y - p.radius);
              
              const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
              if (minOverlap === overlapTop && p.vy >= 0) {
                p.y = gateY - p.radius;
                p.vy = 0;
                p.isGrounded = true;
              } else if (minOverlap === overlapBottom && p.vy <= 0) {
                p.y = gateY + gateH + p.radius;
                p.vy = 0.5;
              } else if (minOverlap === overlapLeft) {
                p.x = gateX - p.radius;
                p.vx = 0;
              } else {
                p.x = gateX + gateW + p.radius;
                p.vx = 0;
              }
            }
          }

          // Teleporting Real Portal Logic (Slippery Portal)
          const rp = realPortal.current;
          const dx = p.x - rp.x;
          const dy = p.y - rp.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          const now = Date.now();
          if (dist < 140 && level5SwapCount.current < 3 && (now - level5LastSwapTime.current > 800)) {
            level5SwapCount.current += 1;
            level5LastSwapTime.current = now;
            SoundFX.playLaser();

            // Swap portal locations
            if (level5SwapCount.current === 1) {
              realPortal.current.y = 150;
              decoyPortals.current[0].y = 450;
              showMessage("PORTAL DETECTED AVOIDANCE!", 850, 100);
            } else if (level5SwapCount.current === 2) {
              realPortal.current.y = 300;
              decoyPortals.current[1].y = 150;
              decoyPortals.current[0].y = 450;
              showMessage("PORTAL SHIFTED AGAIN!", 850, 100);
            } else if (level5SwapCount.current === 3) {
              realPortal.current.y = 450;
              decoyPortals.current[0].y = 150;
              decoyPortals.current[1].y = 300;
              showMessage("PORTALS LOCKED!", 850, 100);
            }
          }

          // Decoy collision check
          decoyPortals.current.forEach(decoy => {
            const decX = p.x - decoy.x;
            const decY = p.y - decoy.y;
            const decDist = Math.sqrt(decX * decX + decY * decY);
            if (decDist < p.radius + decoy.radius) {
              triggerDeath();
            }
          });
        }

        // --- Portal Intersection (Win Level / Game) ---
        const rp = realPortal.current;
        const rdx = p.x - rp.x;
        const rdy = p.y - rp.y;
        const rdist = Math.sqrt(rdx * rdx + rdy * rdy);
        if (rdist < p.radius + rp.radius) {
          SoundFX.playReward();
          if (lvlIdx < 5) {
            currentLevelRef.current += 1;
            setCurrentLevel(currentLevelRef.current);
            initLevel(false, currentLevelRef.current);
          } else {
            gameRunning.current = false;
            handleGameOver(true);
          }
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
              p.vx += 1.8;
            }
            if (platform.type === 'slide-left') {
              p.vx -= 1.8;
            }
            if (platform.type === 'fake') {
              platform.isCollapsed = true;
              showMessage("FAKE!", platform.x + 10, platform.y - 20);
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

      // Collide with Level 4 Crushers
      if (gameState === 'PLAYING' && lvlIdx === 4) {
        level4Crushers.current.forEach(c => {
          if (
            p.x + p.radius > c.x &&
            p.x - p.radius < c.x + c.width &&
            p.y + p.radius > c.currentY &&
            p.y - p.radius < c.currentY + c.height
          ) {
            triggerDeath();
          }
        });
      }

      p.isGrounded = groundedThisFrame;

      // Handle collapsing platform ticks
      platforms.current.forEach(platform => {
        if (platform.type === 'collapsing' && platform.collapseTimer !== undefined && platform.collapseTimer > 0) {
          platform.collapseTimer -= 1;
          if (platform.collapseTimer === 0) {
            platform.isCollapsed = true;
            createExplosion(platform.x + platform.width / 2, platform.y + platform.height / 2, '#ffffff');
            SoundFX.playCrash();
            
            setTimeout(() => {
              platform.isCollapsed = false;
              platform.collapseTimer = 0;
            }, 3000);
          }
        }
      });

      // --- Spikes Collisions ---
      if (gameState === 'PLAYING') {
        spikes.current.forEach(s => {
          if (s.moving && s.originalY && s.range && s.speed && s.direction) {
            s.y += s.speed * s.direction;
            if (s.y > s.originalY + s.range) s.direction = -1;
            else if (s.y < s.originalY) s.direction = 1;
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
      }

      // Filter particles
      particles.current = particles.current.filter(part => {
        part.x += part.vx;
        part.y += part.vy;
        part.alpha -= part.decay;
        return part.alpha > 0;
      });

      // Camera horizontal centering update
      if (gameState === 'PLAYING') {
        const targetCamX = p.x - VIEWPORT_WIDTH / 2;
        cameraX.current += (targetCamX - cameraX.current) * 0.1;
        cameraX.current = Math.max(0, Math.min(cameraX.current, LEVEL_WIDTH - VIEWPORT_WIDTH));
      } else {
        cameraX.current = 0;
      }
    };

    // Instant Respawn to start of level (no checkpoints)
    const triggerDeath = () => {
      createExplosion(drone.current.x, drone.current.y, '#ff4757');
      SoundFX.playCrash();
      
      deathsRef.current += 1;
      setDeaths(deathsRef.current);
      
      const currentLvl = LEVELS[currentLevelRef.current - 1];
      drone.current.x = currentLvl ? currentLvl.startPos.x : 80;
      drone.current.y = currentLvl ? currentLvl.startPos.y : 300;
      drone.current.vx = 0;
      drone.current.vy = 0;
      drone.current.isGrounded = false;
      
      // Reset traps
      isControlsInverted.current = false;
      level4CeilingY.current = 30;
      level4FloorY.current = 550;
      level4Crushers.current.forEach((c, idx) => {
        c.active = false;
        c.currentY = (idx % 2 === 0) ? -220 : 480;
      });
      isLevel4Shrinking.current = false;

      level5SwapCount.current = 0;
      isLevel5GateOpen.current = false;
      realPortal.current.y = 450;
      decoyPortals.current[0].y = 150;
      decoyPortals.current[1].y = 300;

      platforms.current.forEach(plat => {
        if (plat.type === 'collapsing' || plat.type === 'fake') {
          plat.isCollapsed = false;
          plat.collapseTimer = 0;
        }
      });
    };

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
      for (let i = 0; i < 6; i++) {
        particles.current.push({
          x,
          y,
          vx: -1.5 + Math.random() * 3,
          vy: Math.random() * 1.5,
          radius: 2 + Math.random() * 2,
          color: '#ffffff',
          alpha: 0.8,
          decay: 0.06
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
      const lvlIdx = currentLevelRef.current;

      ctx.clearRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

      ctx.save();
      // Apply horizontal camera scroll translation
      ctx.translate(-cameraX.current, 0);

      // --- Draw Level background gradient ---
      let currentTheme = {
        bgGradient: ['#c8c5e0', '#ffe6c8'] as [string, string],
        platformColor: '#1c1a30',
        platformAccent: '#f5e060',
        textColor: '#1c1a30'
      };

      if (gameState === 'PLAYING') {
        const lvl = LEVELS[lvlIdx - 1];
        if (lvl) {
          currentTheme = lvl.theme;
        }
      }

      const bgGrad = ctx.createLinearGradient(0, 0, LEVEL_WIDTH, VIEWPORT_HEIGHT);
      bgGrad.addColorStop(0, currentTheme.bgGradient[0]); 
      bgGrad.addColorStop(1, currentTheme.bgGradient[1]);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, LEVEL_WIDTH, VIEWPORT_HEIGHT);

      // Draw camera grid lines
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.04)'; 
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= LEVEL_WIDTH; x += 40) {
        ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, VIEWPORT_HEIGHT);
      }
      for (let y = 0; y <= VIEWPORT_HEIGHT; y += 40) {
        ctx.moveTo(0, y + 0.5); ctx.lineTo(LEVEL_WIDTH, y + 0.5);
      }
      ctx.stroke(); 
      ctx.restore();

      // --- Draw Platforms with Hatching Style ---
      const drawHatchedPlatform = (plat: Platform) => {
        if (plat.isCollapsed) return;

        ctx.fillStyle = '#000000';
        ctx.fillRect(plat.x, plat.y, plat.width, plat.height);

        ctx.fillStyle = plat.color;
        ctx.fillRect(plat.x + 4, plat.y + 4, plat.width - 8, plat.height - 8);

        // Hatching lines inside core
        ctx.save();
        ctx.beginPath();
        ctx.rect(plat.x + 4, plat.y + 4, plat.width - 8, plat.height - 8);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 2;
        for (let d = -40; d < plat.width + 40; d += 12) {
          ctx.beginPath();
          ctx.moveTo(plat.x + 4 + d, plat.y + 4);
          ctx.lineTo(plat.x + 4 + d + 30, plat.y + 4 + 30);
          ctx.stroke();
        }
        ctx.restore();

        // Stroke border
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(plat.x + 0.5, plat.y + 0.5, plat.width - 1, plat.height - 1);

        // Highlight top cap
        ctx.fillStyle = currentTheme.platformAccent;
        ctx.fillRect(plat.x, plat.y, plat.width, 4);
      };

      platforms.current.forEach(drawHatchedPlatform);

      // --- Draw Custom Level 4 elements ---
      if (gameState === 'PLAYING' && lvlIdx === 4) {
        // Draw Dynamic Crushers
        level4Crushers.current.forEach(c => {
          ctx.fillStyle = '#000000';
          ctx.fillRect(c.x, c.currentY, c.width, c.height);

          ctx.fillStyle = '#7b0000';
          ctx.fillRect(c.x + 4, c.currentY + 4, c.width - 8, c.height - 8);

          ctx.fillStyle = '#ffc000';
          for (let wy = c.currentY + 10; wy < c.currentY + c.height - 10; wy += 30) {
            ctx.fillRect(c.x + 8, wy, c.width - 16, 8);
          }
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 3;
          ctx.strokeRect(c.x, c.currentY, c.width, c.height);
        });

        // Visual alert for inversion zone (300 to 850)
        ctx.fillStyle = 'rgba(255, 0, 0, 0.02)';
        ctx.fillRect(300, 30, 550, 520);
        ctx.strokeStyle = 'rgba(255, 0, 0, 0.15)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.strokeRect(300, 30, 550, 520);
        ctx.setLineDash([]);
      }

      // --- Draw Custom Level 5 elements ---
      if (gameState === 'PLAYING' && lvlIdx === 5) {
        // Draw Button
        ctx.fillStyle = isLevel5GateOpen.current ? '#22c55e' : '#ef4444';
        ctx.fillRect(680, 380, 40, 20);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        ctx.strokeRect(680, 380, 40, 20);

        // Draw laser gate if closed
        if (!isLevel5GateOpen.current) {
          ctx.fillStyle = '#000000';
          ctx.fillRect(940, 30, 40, 440);
          ctx.fillStyle = '#4b5563';
          ctx.fillRect(944, 34, 32, 432);
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 3;
          ctx.strokeRect(940, 30, 40, 440);
          
          ctx.fillStyle = '#ef4444';
          for (let gy = 40; gy < 460; gy += 30) {
            ctx.fillRect(946, gy, 28, 6);
          }
        }
      }

      // --- Draw Spikes ---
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

          ctx.fillStyle = '#ff4757';
          ctx.fill();

          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 3.5;
          ctx.stroke();
        }
      });

      // --- Draw Portals (Real vs Decoys) ---
      if (gameState === 'PLAYING') {
        if (lvlIdx === 5) {
          decoyPortals.current.forEach(decoy => {
            ctx.beginPath();
            ctx.arc(decoy.x, decoy.y, decoy.radius, 0, Math.PI * 2);
            const decoyGrad = ctx.createRadialGradient(decoy.x, decoy.y, 5, decoy.x, decoy.y, decoy.radius);
            decoyGrad.addColorStop(0, '#fcd34d');
            decoyGrad.addColorStop(1, '#ff6b6b');
            ctx.fillStyle = decoyGrad;
            ctx.fill();
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 3.5;
            ctx.stroke();
            
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(decoy.x, decoy.y, decoy.radius - 8, p.propellerAngle, p.propellerAngle + Math.PI);
            ctx.stroke();
          });
        }

        // Draw Real Portal
        const rp = realPortal.current;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        const realGrad = ctx.createRadialGradient(rp.x, rp.y, 5, rp.x, rp.y, rp.radius);
        realGrad.addColorStop(0, '#00ffff');
        realGrad.addColorStop(0.7, '#06d6a0');
        realGrad.addColorStop(1, '#1dd1a1');
        ctx.fillStyle = realGrad;
        ctx.fill();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius - 8, -p.propellerAngle, -p.propellerAngle + Math.PI);
        ctx.stroke();
      }

      // --- Draw Message Text Overlay ---
      if (messageText.current) {
        const msg = messageText.current;
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 15px var(--font-cartoon)';
        const textWidth = ctx.measureText(msg.text).width;
        
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(msg.x - 12, msg.y - 25, textWidth + 24, 34);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(msg.x - 12, msg.y - 25, textWidth + 24, 34);

        ctx.fillStyle = '#000000';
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

      // --- Draw Robotic Yellow Drone Sprite (Enlarged) ---
      ctx.save();
      ctx.translate(p.x, p.y);

      p.angle = p.vx * 0.04;
      ctx.rotate(p.angle);

      // 1. Steel Propeller Support Bars
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-30, -8);
      ctx.lineTo(30, -8);
      ctx.stroke();

      // 2. Brass Gear Rotors (Left & Right)
      // Left Gear
      ctx.save();
      ctx.translate(-30, -12);
      ctx.rotate(p.propellerAngle);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 3.5;
      ctx.fillStyle = '#d9aa12'; // Nostalgic brass gear
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        ctx.lineTo(Math.cos(angle) * 12, Math.sin(angle) * 12);
        ctx.lineTo(Math.cos(angle + 0.2) * 8, Math.sin(angle + 0.2) * 8);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Right Gear
      ctx.save();
      ctx.translate(30, -12);
      ctx.rotate(-p.propellerAngle);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 3.5;
      ctx.fillStyle = '#d9aa12';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        ctx.lineTo(Math.cos(angle) * 12, Math.sin(angle) * 12);
        ctx.lineTo(Math.cos(angle + 0.2) * 8, Math.sin(angle + 0.2) * 8);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // 3. Side thruster nozzles
      ctx.fillStyle = '#4b5563';
      ctx.fillRect(-p.radius - 4, 4, 6, 8);
      ctx.strokeRect(-p.radius - 4, 4, 6, 8);
      ctx.fillRect(p.radius - 2, 4, 6, 8);
      ctx.strokeRect(p.radius - 2, 4, 6, 8);

      // 4. Yellow Armored Casing
      ctx.fillStyle = '#ffde03'; 
      ctx.beginPath();
      ctx.arc(0, 4, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Panel Lines
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-p.radius + 2, 2);
      ctx.lineTo(p.radius - 2, 2);
      ctx.stroke();

      // Rivet points
      ctx.fillStyle = '#374151';
      const rivetAngles = [Math.PI/6, Math.PI/3, 2*Math.PI/3, 5*Math.PI/6, 7*Math.PI/6, 4*Math.PI/3, 5*Math.PI/3, 11*Math.PI/6];
      rivetAngles.forEach(ang => {
        const rx = Math.cos(ang) * (p.radius - 4);
        const ry = Math.sin(ang) * (p.radius - 4) + 4;
        ctx.beginPath();
        ctx.arc(rx, ry, 2, 0, Math.PI * 2);
        ctx.fill();
      });

      // 5. Glossy Cyber Visor (Black Box + Neon Cyan Glare sweep)
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.roundRect(-14, -5, 28, 12, 4);
      ctx.fill();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.stroke();

      const sweep = Math.sin(Date.now() / 300) * 8;
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(sweep - 3, -3, 6, 8);

      // 6. Blushing mechanical indicators
      ctx.fillStyle = 'rgba(255, 99, 132, 0.4)';
      ctx.beginPath();
      ctx.arc(-7, 6, 3, 0, Math.PI * 2);
      ctx.arc(7, 6, 3, 0, Math.PI * 2);
      ctx.fill();

      // 7. Little top Antenna
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -p.radius + 4);
      ctx.lineTo(0, -p.radius - 4);
      ctx.stroke();
      
      const lightOn = Math.floor(Date.now() / 250) % 2 === 0;
      ctx.fillStyle = lightOn ? '#22c55e' : '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -p.radius - 6, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
      ctx.restore(); // Restore camera scroll translation

      // Draw sandbox information static HUD
      if (gameState === 'SANDBOX') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.fillRect(15, 35, 250, 95);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        ctx.strokeRect(15, 35, 250, 95);

        ctx.fillStyle = '#000000';
        ctx.font = '9px var(--font-pixel)';
        ctx.fillText("SANDBOX PRACTICE ROOM", 25, 55);
        
        ctx.font = '10px var(--font-cartoon)';
        ctx.fillText("PLAYER 1: A / D keys (Steer Left/Right)", 25, 80);
        ctx.fillText("PLAYER 2: I / K keys (Thrust Up/Down)", 25, 105);
      }
    };

    const loop = () => {
      if (!gameRunning.current) return;
      
      const now = Date.now();
      const elapsed = (now - lastTime.current) / 1000;
      lastTime.current = now;

      if (gameState === 'PLAYING') {
        timerRef.current -= elapsed;
        if (timerRef.current <= 0) {
          timerRef.current = 0;
          setTimer(0);
          gameRunning.current = false;
          handleGameOver(false);
          return;
        }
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

  // Handle Game Over or Win
  const handleGameOver = async (isVictory: boolean) => {
    setGameState('FINISHED');
    const finalLvl = currentLevelRef.current;
    
    const levelsCompleted = isVictory ? 5 : finalLvl - 1;
    const timeTaken = 140.0 - timerRef.current;
    const timeVal = parseFloat(timeTaken.toFixed(2));
    
    // Combined names
    const rawNames = `${playerName1.trim()} & ${playerName2.trim()}`;
    const combinedName = isVictory ? rawNames : `${rawNames} - L${finalLvl}`;

    try {
      await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          game: 'bouncebot',
          name: combinedName,
          time: timeVal,
          deaths: deathsRef.current
        }),
      });

      // Retrieve updated ranking position
      const apiScores = await (await fetch('/api/scores')).json();
      const rankIndex = apiScores.bouncebot.findIndex(
        (s: any) => s.name === combinedName.toUpperCase() && s.time === timeVal && s.deaths === deathsRef.current
      );
      setRank(rankIndex !== -1 ? rankIndex + 1 : null);
      setIsSubmitted(true);
    } catch (err) {
      console.error("Error posting score:", err);
    }
  };

  // Get current game score
  const getScore = () => {
    const isVictory = currentLevel === 5 && gameState === 'FINISHED';
    const completed = isVictory ? 5 : currentLevel - 1;
    if (isVictory) {
      return completed * 1000 + Math.floor(timer * 50);
    }
    return completed * 1000;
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
          
        </div>

        {/* HUD Area */}
        {gameState === 'PLAYING' && (
          <>
            {/* Marvel Comic-Style Timer Starburst Badge */}
            <div className={`${styles.comicTimer} ${timer < 30 ? styles.timerWarning : ''}`}>
              <div className={styles.comicTimerLabel}>TIME LEFT</div>
              <div className={styles.comicTimerValue}>{timer.toFixed(2)}s</div>
            </div>

            {/* Standard HUD Panels */}
            <div className={styles.hud}>
              <div className={styles.hudItem}>
                <span>LEVEL:</span>
                <span className={styles.hudValue}>{currentLevel}/5</span>
              </div>
              <div className={styles.hudItem}>
                <span>DEATHS:</span>
                <span className={styles.hudValue} style={{ color: '#ef4444' }}>{deaths}</span>
              </div>
              <div className={styles.hudItem}>
                <span>PILOTS:</span>
                <span className={styles.hudValue} style={{ color: '#1d4ed8', fontSize: '0.8rem' }}>
                  {playerName1} + {playerName2}
                </span>
              </div>
            </div>
          </>
        )}

        {/* Game Canvas */}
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
              
              <form 
                onSubmit={(e) => { e.preventDefault(); startRealGame(); }}
                className={styles.scoreForm}
              >
                <div className={styles.inputGroup}>
                  <div className={styles.inputField}>
                    <label className={styles.inputLabel}>PLAYER 1 NAME (STEER):</label>
                    <input
                      type="text"
                      placeholder="P1"
                      value={playerName1}
                      onChange={(e) => setPlayerName1(e.target.value.substring(0, 8).toUpperCase())}
                      className={styles.inputName}
                      required
                    />
                  </div>

                  <div className={styles.inputField}>
                    <label className={styles.inputLabel} style={{ color: '#9b30ff' }}>PLAYER 2 NAME (THRUST):</label>
                    <input
                      type="text"
                      placeholder="P2"
                      value={playerName2}
                      onChange={(e) => setPlayerName2(e.target.value.substring(0, 8).toUpperCase())}
                      className={styles.inputName}
                      required
                    />
                  </div>
                </div>

                <div className={styles.controlGuide}>
                  <div className={`${styles.controlCard} ${styles.playerColor1}`}>
                    <span className={styles.controlTitle}>P1 controls Horizontal</span>
                    <div className={styles.keyContainer}>
                      <div className={styles.keyCap}>A</div>
                      <div className={styles.keyCap}>D</div>
                    </div>
                  </div>
                  <div className={`${styles.controlCard} ${styles.playerColor2}`}>
                    <span className={styles.controlTitle}>P2 controls Vertical</span>
                    <div className={styles.keyContainer}>
                      <div className={styles.keyCap}>I</div>
                      <div className={styles.keyCap}>K</div>
                    </div>
                  </div>
                </div>

                <button type="submit" className={styles.startButton}>
                  LAUNCH LEVEL 1
                </button>
              </form>
            </div>
          )}

          {/* Game Over / Victory Overlay */}
          {gameState === 'FINISHED' && (
            <div className={styles.overlay}>
              <div className={styles.scoreForm}>
                {currentLevel === 5 && timer > 0 ? (
                  <h2 className={styles.overlayTitle} style={{ color: '#22c55e' }}>MISSION SECURED</h2>
                ) : (
                  <h2 className={styles.overlayTitle} style={{ color: '#ef4444' }}>DRONE DESTROYED</h2>
                )}
                
                <p className={styles.resultsName}>
                  COMMANDERS: {playerName1} & {playerName2}
                </p>

                <div className={styles.resultsGrid}>
                  <div className={styles.resultsItem}>
                    <div>LEVELS REACHED</div>
                    <div className={styles.resultsVal}>{currentLevel}/5</div>
                  </div>
                  <div className={styles.resultsItem}>
                    <div>DEATHS</div>
                    <div className={styles.resultsVal} style={{ color: '#ef4444' }}>{deaths}</div>
                  </div>
                  <div className={styles.resultsItem}>
                    <div>TOTAL SCORE</div>
                    <div className={styles.resultsVal} style={{ color: '#eab308' }}>{getScore()} PTS</div>
                  </div>
                </div>

                {isSubmitted && rank !== null && (
                  <div className={styles.rankBadge}>
                    GLOBAL LEADERBOARD STANDING: #{rank}
                  </div>
                )}
                
                <div className={styles.btnRow}>
                  <button onClick={startRealGame} className={styles.startButton} style={{ fontSize: '0.9rem', padding: '10px 20px' }}>
                    PLAY AGAIN
                  </button>
                  <Link href="/" className={styles.startButton} onClick={() => SoundFX.playSelect()} style={{ background: '#f1f5f9', fontSize: '0.9rem', padding: '10px 20px' }}>
                    EXIT TO HUB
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
