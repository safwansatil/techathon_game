'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import styles from '@/styles/wallbot.module.css';
import SoundFX from '@/utils/audio';

// Type definitions
interface Position {
  x: number;
  y: number;
}

interface Wall {
  id: string;
  center: Position;
  orientation: 'H' | 'V';
  placedBy: 'P1' | 'P2';
}

interface Relic {
  x: number;
  y: number;
  type: 'CHALICE' | 'GEAR' | 'SHIELD';
  spawnedTurn: number;
}

interface Avatar {
  id: string;
  name: string;
  description: string;
  type: 'TREAD' | 'HOVER' | 'WALKER';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface BackgroundCog {
  x: number;
  y: number;
  size: number;
  speed: number;
  angle: number;
  rotSpeed: number;
}

const P1_AVATARS: Avatar[] = [
  { id: 'sir_rust', name: 'SIR RUST-A-LOT', description: 'Steam Knight with active exhaust chimney and crane arm.', type: 'TREAD' },
  { id: 'paladin_prime', name: 'PALADIN PRIME', description: 'Heavy fortress bot rolling on eight rotating wheels.', type: 'WALKER' },
  { id: 'squire_cog', name: 'SQUIRE COG', description: 'Clockwork messenger with spinning winding key on back.', type: 'TREAD' }
];

const P2_AVATARS: Avatar[] = [
  { id: 'lady_spark', name: 'LADY SPARK-A-LITE', description: 'Wizard dome with levitation ring and metallic claws.', type: 'HOVER' },
  { id: 'archon_aero', name: 'ARCHON AERO', description: 'Copper oracle sphere inside spinning nested brass rings.', type: 'HOVER' },
  { id: 'curiosity_squire', name: 'CURIOSITY SQUIRE', description: 'Scanner scout with wiggling flag and radar dish.', type: 'HOVER' }
];

// Shared Draw Helper for Character Chibi Sprites
const drawSingleAvatar = (
  ctx: CanvasRenderingContext2D,
  avatar: Avatar,
  team: 'P1' | 'P2',
  size: number,
  isPreview: boolean = false
) => {
  ctx.save();
  ctx.strokeStyle = '#231f20';
  ctx.lineWidth = isPreview ? 2.5 : 4;

  const colorMain = team === 'P1' ? '#b91c1c' : '#1d4ed8'; // Crimson or Sapphire
  const colorAccent = team === 'P1' ? '#d4af37' : '#93c5fd'; // Gold or Light blue

  // 1. Draw Base/Movement mechanisms
  if (avatar.type === 'TREAD') {
    if (avatar.id === 'sir_rust') {
      ctx.fillStyle = '#231f20';
      ctx.fillRect(-size / 2 - 2, size / 4, size + 4, size * 0.15);
      
      ctx.fillStyle = '#b87333';
      ctx.beginPath();
      ctx.arc(-size / 3, size / 3, size * 0.12, 0, Math.PI * 2);
      ctx.arc(size / 3, size / 3, size * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Squire Cog has a central gear wheel that rotates
      ctx.save();
      ctx.translate(0, size / 3.5);
      const cogRot = (Date.now() / 200) % (Math.PI * 2);
      ctx.rotate(cogRot);
      ctx.fillStyle = '#d4af37';
      ctx.beginPath();
      const teeth = 8;
      for (let i = 0; i < teeth * 2; i++) {
        const angle = (i * Math.PI) / teeth;
        const r = i % 2 === 0 ? size * 0.22 : size * 0.16;
        ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } 
  else if (avatar.type === 'HOVER') {
    // Hover ring
    ctx.fillStyle = '#5b7065';
    ctx.fillRect(-size / 2 + 3, size / 4 - 1, size - 6, size * 0.12);
    ctx.strokeRect(-size / 2 + 3, size / 4 - 1, size - 6, size * 0.12);

    // Hover fire sparks
    ctx.fillStyle = team === 'P1' ? '#d4af37' : '#93c5fd';
    ctx.beginPath();
    ctx.arc(-size / 3.2, size / 3 + 2, Math.random() * 2 + 1, 0, Math.PI * 2);
    ctx.arc(size / 3.2, size / 3 + 2, Math.random() * 2 + 1, 0, Math.PI * 2);
    ctx.fill();
  } 
  else if (avatar.type === 'WALKER') {
    // Paladin Prime has 8 animated wheels
    ctx.fillStyle = '#231f20';
    ctx.fillRect(-size / 2 - 2, size / 4, size + 4, size * 0.1);
    ctx.strokeRect(-size / 2 - 2, size / 4, size + 4, size * 0.1);

    const wheelRot = (Date.now() / 150) % (Math.PI * 2);
    ctx.fillStyle = '#b87333';
    
    const wheelOffset = size / 3.5;
    for (let i = -1.5; i <= 1.5; i += 1.0) {
      ctx.save();
      ctx.translate(i * wheelOffset, size / 3.2);
      ctx.rotate(wheelRot);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Draw spokes
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.08); ctx.lineTo(0, size * 0.08);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Draw Main Chassis
  ctx.fillStyle = colorMain;
  ctx.fillRect(-size / 2 + 3, -size / 3, size - 6, size * 0.58);
  ctx.strokeRect(-size / 2 + 3, -size / 3, size - 6, size * 0.58);

  // Chassis highlights
  ctx.fillStyle = colorAccent;
  ctx.fillRect(-size / 2 + 6, -size / 3 + 3, size - 12, 4);

  // 3. Draw Visor Eyes
  ctx.fillStyle = '#231f20';
  ctx.fillRect(-size / 4, -size / 8, size * 0.5, size * 0.18);
  ctx.strokeRect(-size / 4, -size / 8, size * 0.5, size * 0.18);

  // Eye visor light line
  ctx.fillStyle = team === 'P1' ? '#d4af37' : '#93c5fd';
  ctx.fillRect(-size / 6, -size / 12, size * 0.33, 3);

  // Cute blushing cheeks
  ctx.fillStyle = '#ff2a2a';
  ctx.fillRect(-size / 4 + 1, size / 15, 3, 1.5);
  ctx.fillRect(size / 4 - 4, size / 15, 3, 1.5);

  // 4. Steampunk Accessories
  if (avatar.id === 'sir_rust') {
    ctx.fillStyle = '#b87333';
    ctx.fillRect(-size / 3.2, -size / 2, 6, size / 6);
    ctx.strokeRect(-size / 3.2, -size / 2, 6, size / 6);
    
    // Wiggling crane arm on shoulder
    ctx.fillStyle = '#d4af37';
    ctx.save();
    ctx.translate(size / 3, -size / 4);
    const armWiggle = Math.sin(Date.now() / 200) * 0.2;
    ctx.rotate(armWiggle);
    ctx.fillRect(-2, 0, 4, -size / 4);
    ctx.strokeRect(-2, 0, 4, -size / 4);
    ctx.restore();
  }

  if (avatar.id === 'paladin_prime') {
    ctx.fillStyle = '#d4af37';
    ctx.beginPath();
    ctx.moveTo(-10, -size / 3);
    ctx.lineTo(-10, -size / 2);
    ctx.lineTo(0, -size / 3 - 6);
    ctx.lineTo(10, -size / 2);
    ctx.lineTo(10, -size / 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (avatar.id === 'squire_cog') {
    // Winding key spinning on back
    ctx.save();
    ctx.translate(-size / 2 + 1, -size / 6);
    const keyRot = Math.sin(Date.now() / 80) * 0.4;
    ctx.rotate(keyRot);
    ctx.fillStyle = '#b87333';
    ctx.fillRect(-6, -2, 6, 4);
    ctx.strokeRect(-6, -2, 6, 4);
    ctx.beginPath();
    ctx.arc(-8, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (avatar.id === 'lady_spark') {
    // Wizard hat dome
    ctx.fillStyle = colorMain;
    ctx.beginPath();
    ctx.moveTo(-12, -size / 3);
    ctx.lineTo(0, -size / 2 - 6);
    ctx.lineTo(12, -size / 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Small wizard claws wiggling
    ctx.strokeStyle = '#231f20';
    ctx.save();
    const clawWiggle = Math.sin(Date.now() / 150) * 0.15;
    ctx.beginPath();
    ctx.moveTo(-size / 3, 0); ctx.quadraticCurveTo(-size / 2 - 2, size / 8 + clawWiggle * 4, -size / 3, size / 4);
    ctx.moveTo(size / 3, 0); ctx.quadraticCurveTo(size / 2 + 2, size / 8 - clawWiggle * 4, size / 3, size / 4);
    ctx.stroke();
    ctx.restore();
  }

  if (avatar.id === 'archon_aero') {
    // Orbiting rings
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.6, size * 0.22, Math.sin(Date.now() / 300) * Math.PI, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (avatar.id === 'curiosity_squire') {
    // Rotating radar dish
    ctx.save();
    ctx.translate(0, -size / 3);
    const dishAngle = Math.sin(Date.now() / 180) * 0.6;
    ctx.rotate(dishAngle);
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(-2, 0, 4, -5);
    ctx.strokeRect(-2, 0, 4, -5);
    ctx.beginPath();
    ctx.arc(0, -7, 7, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Waving Knight Flag
  const flagAngle = Math.sin(Date.now() / 100) * 0.12;
  ctx.save();
  ctx.translate(size / 3.5, -size / 3);
  ctx.rotate(flagAngle);
  ctx.strokeStyle = '#231f20';
  ctx.lineWidth = isPreview ? 1.5 : 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -18);
  ctx.stroke();
  
  ctx.fillStyle = team === 'P1' ? '#b91c1c' : '#1d4ed8';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(-12, -13);
  ctx.lineTo(0, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
};

// Shared Draw Helper for Character-Specific Walls
const drawWallCell = (
  ctx: CanvasRenderingContext2D,
  cell: Position,
  orientation: 'H' | 'V',
  avatarId: string,
  cSize: number
) => {
  const cx = cell.x * cSize;
  const cy = cell.y * cSize;

  ctx.save();
  ctx.strokeStyle = '#231f20';
  ctx.lineWidth = 3.5;

  if (avatarId === 'sir_rust') {
    // --- Steam Pipe Palisade ---
    ctx.fillStyle = '#b87333';
    if (orientation === 'H') {
      ctx.fillRect(cx + 4, cy + cSize / 3, cSize - 8, cSize / 3);
      ctx.strokeRect(cx + 4, cy + cSize / 3, cSize - 8, cSize / 3);
      // Vertical pipes
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(cx + 8, cy + 4, 6, cSize - 8);
      ctx.strokeRect(cx + 8, cy + 4, 6, cSize - 8);
      ctx.fillRect(cx + cSize - 14, cy + 4, 6, cSize - 8);
      ctx.strokeRect(cx + cSize - 14, cy + 4, 6, cSize - 8);
    } else {
      ctx.fillRect(cx + cSize / 3, cy + 4, cSize / 3, cSize - 8);
      ctx.strokeRect(cx + cSize / 3, cy + 4, cSize / 3, cSize - 8);
      // Horizontal pipes
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(cx + 4, cy + 8, cSize - 8, 6);
      ctx.strokeRect(cx + 4, cy + 8, cSize - 8, 6);
      ctx.fillRect(cx + 4, cy + cSize - 14, cSize - 8, 6);
      ctx.strokeRect(cx + 4, cy + cSize - 14, cSize - 8, 6);
    }
  } 
  else if (avatarId === 'paladin_prime') {
    // --- Heavy Iron Shield-Wall ---
    ctx.fillStyle = '#5b7065';
    ctx.fillRect(cx + 5, cy + 5, cSize - 10, cSize - 10);
    ctx.strokeRect(cx + 5, cy + 5, cSize - 10, cSize - 10);
    
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(cx + cSize / 2, cy + 12); ctx.lineTo(cx + cSize / 2, cy + cSize - 12);
    ctx.moveTo(cx + 12, cy + cSize / 2); ctx.lineTo(cx + cSize - 12, cy + cSize / 2);
    ctx.stroke();
  } 
  else if (avatarId === 'squire_cog') {
    // --- Clockwork Gear Fence ---
    ctx.fillStyle = '#8a7968';
    if (orientation === 'H') {
      ctx.fillRect(cx + 4, cy + cSize / 2 - 4, cSize - 8, 8);
      ctx.strokeRect(cx + 4, cy + cSize / 2 - 4, cSize - 8, 8);
    } else {
      ctx.fillRect(cx + cSize / 2 - 4, cy + 4, 8, cSize - 8);
      ctx.strokeRect(cx + cSize / 2 - 4, cy + 4, 8, cSize - 8);
    }
    // Rotating cog in the center
    ctx.save();
    ctx.translate(cx + cSize / 2, cy + cSize / 2);
    const cogRot = (Date.now() / 150) % (Math.PI * 2);
    ctx.rotate(cogRot);
    ctx.fillStyle = '#d4af37';
    ctx.beginPath();
    const teeth = 8;
    for (let i = 0; i < teeth * 2; i++) {
      const angle = (i * Math.PI) / teeth;
      const r = i % 2 === 0 ? cSize * 0.22 : cSize * 0.16;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } 
  else if (avatarId === 'lady_spark') {
    // --- Energy Crystal Spire ---
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(cx + cSize / 2, cy + 6);
    ctx.lineTo(cx + cSize - 10, cy + cSize - 10);
    ctx.lineTo(cx + 10, cy + cSize - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d4af37';
    ctx.beginPath();
    ctx.moveTo(cx + cSize / 3, cy + cSize / 3);
    ctx.lineTo(cx + cSize / 2, cy + cSize - 10);
    ctx.lineTo(cx + 8, cy + cSize - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } 
  else if (avatarId === 'archon_aero') {
    // --- Gravitational Shield-Arch ---
    ctx.fillStyle = 'rgba(212, 175, 55, 0.12)';
    ctx.fillRect(cx + 6, cy + 6, cSize - 12, cSize - 12);
    
    ctx.strokeStyle = '#b87333';
    ctx.beginPath();
    ctx.arc(cx + cSize / 2, cy + cSize / 2, cSize * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let xo = 8; xo < cSize - 8; xo += 2) {
      const yo = cSize / 2 + Math.sin(xo / 4 + Date.now() / 80) * 4;
      if (xo === 8) ctx.moveTo(cx + xo, cy + yo);
      else ctx.lineTo(cx + xo, cy + yo);
    }
    ctx.stroke();
  } 
  else {
    // --- Laser Fence Sensor ---
    ctx.fillStyle = '#5b7065';
    ctx.fillRect(cx + cSize / 3, cy + cSize / 3, cSize / 3, cSize / 3);
    ctx.strokeRect(cx + cSize / 3, cy + cSize / 3, cSize / 3, cSize / 3);
    
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy + cSize / 2); ctx.lineTo(cx + cSize - 4, cy + cSize / 2);
    ctx.moveTo(cx + cSize / 2, cy + 4); ctx.lineTo(cx + cSize / 2, cy + cSize - 4);
    ctx.stroke();
  }

  ctx.restore();
};

// Lobby Character Mini-Canvas Preview
function AvatarPreview({ avatar, team }: { avatar: Avatar; team: 'P1' | 'P2' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 44;
    canvas.height = 44;

    let animId: number;
    const tick = () => {
      ctx.clearRect(0, 0, 44, 44);
      ctx.save();
      ctx.translate(22, 22);
      
      const size = 26;
      const bob = Math.sin(Date.now() / 150) * 1.2;
      ctx.translate(0, bob);

      drawSingleAvatar(ctx, avatar, team, size, true);
      
      ctx.restore();
      animId = requestAnimationFrame(tick);
    };
    tick();

    return () => cancelAnimationFrame(animId);
  }, [avatar, team]);

  return <canvas ref={canvasRef} className={styles.portraitCanvas} />;
}

// Lobby Large Showcase Preview
function AvatarPreviewLarge({ avatar, team }: { avatar: Avatar; team: 'P1' | 'P2' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 100;
    canvas.height = 100;

    let animId: number;
    const tick = () => {
      ctx.clearRect(0, 0, 100, 100);
      ctx.save();
      ctx.translate(50, 50);
      
      const size = 62;
      const bob = Math.sin(Date.now() / 140) * 2.5;
      ctx.translate(0, bob);

      drawSingleAvatar(ctx, avatar, team, size, false);
      
      ctx.restore();
      animId = requestAnimationFrame(tick);
    };
    tick();

    return () => cancelAnimationFrame(animId);
  }, [avatar, team]);

  return <canvas ref={canvasRef} className={styles.spriteCanvasLarge} />;
}

export default function WallBotGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Game states (Statically locked board configuration)
  const [gameState, setGameState] = useState<'LOBBY' | 'PLAYING' | 'FINISHED'>('LOBBY');
  const [turn, setTurn] = useState<'P1' | 'P2'>('P1');
  const [p1Walls, setP1Walls] = useState(8);
  const [p2Walls, setP2Walls] = useState(8);
  const [p1PhaseCharges, setP1PhaseCharges] = useState(0);
  const [p2PhaseCharges, setP2PhaseCharges] = useState(0);
  const [turnsCount, setTurnsCount] = useState(0);
  const [winner, setWinner] = useState<'P1' | 'P2' | null>(null);

  // Name inputs & Avatars in lobby
  const [p1Name, setP1Name] = useState('SIR RUSTY');
  const [p2Name, setP2Name] = useState('LADY SPARK');
  const [p1AvatarIdx, setP1AvatarIdx] = useState(0);
  const [p2AvatarIdx, setP2AvatarIdx] = useState(0);
  
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Active interaction mode: 'MOVE' (to step) or 'WALL' (to build barricade)
  const [actionMode, setActionMode] = useState<'MOVE' | 'WALL'>('MOVE');
  const [wallOrientation, setWallOrientation] = useState<'H' | 'V'>('H');

  // Interactive Speech Bubbles (Comic bubble taunts)
  const [speechText, setSpeechText] = useState<{ P1: string; P2: string }>({ P1: '', P2: '' });
  const speechTimerP1 = useRef(0);
  const speechTimerP2 = useRef(0);

  // Statically Locked Settings
  const boardSize = useRef(11);
  const ruinsCount = useRef(3);
  const relicsEnabled = useRef(true);

  // References to keep game loop fast and synchronous
  const p1Pos = useRef<Position>({ x: 0, y: 5 });
  const p2Pos = useRef<Position>({ x: 10, y: 5 });
  const walls = useRef<Wall[]>([]);
  const ruins = useRef<Position[]>([]);
  const [relics, setRelics] = useState<Relic[]>([]);

  // Animation assets & particle references
  const particles = useRef<Particle[]>([]);
  const backgroundCogs = useRef<BackgroundCog[]>([]);
  
  // Mouse coordinates & interactions
  const mousePos = useRef({ x: -1, y: -1 });
  const canvasHoveredCell = useRef<Position | null>(null);
  const lastHoveredCell = useRef<Position | null>(null);
  const errorMessage = useRef<string | null>(null);
  const errorTimer = useRef(0);
  const boardShake = useRef(0);
  const extraTurnGranted = useRef(false);

  // Canvas details
  const cellSize = useRef(50);
  const startX = useRef(0);
  const startY = useRef(0);

  // Helper to calculate 3-cell wall coverage
  const getWallCells = (center: Position, orientation: 'H' | 'V'): Position[] => {
    const { x, y } = center;
    if (orientation === 'H') {
      return [{ x: x - 1, y }, { x, y }, { x: x + 1, y }];
    } else {
      return [{ x, y: y - 1 }, { x, y }, { x, y: y + 1 }];
    }
  };

  // Keep center shifted inward so wall cells don't clip out of bounds
  const getAdjustedCenter = (cell: Position, orientation: 'H' | 'V', bSize: number): Position => {
    let { x, y } = cell;
    if (orientation === 'H') {
      x = Math.max(1, Math.min(bSize - 2, x));
      y = Math.max(0, Math.min(bSize - 1, y));
    } else {
      x = Math.max(0, Math.min(bSize - 1, x));
      y = Math.max(1, Math.min(bSize - 2, y));
    }
    return { x, y };
  };

  // BFS Path Finder to verify path existence - restricted to 4 directions
  const hasValidPath = (start: Position, targetCol: number, tempWalls: Wall[], ruinsList: Position[], bSize: number) => {
    const queue: Position[] = [start];
    const visited = new Set<string>();
    visited.add(`${start.x},${start.y}`);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (curr.x === targetCol) {
        return true;
      }

      // Adjacent cardinal tiles only (no diagonals)
      const directions = [
        { dx: -1, dy: 0 }, { dx: 1, dy: 0 },
        { dx: 0, dy: -1 }, { dx: 0, dy: 1 }
      ];

      for (const dir of directions) {
        const nx = curr.x + dir.dx;
        const ny = curr.y + dir.dy;
        const key = `${nx},${ny}`;

        if (nx >= 0 && nx < bSize && ny >= 0 && ny < bSize) {
          if (!visited.has(key)) {
            const isRuin = ruinsList.some(r => r.x === nx && r.y === ny);
            const isWall = tempWalls.some(w => {
              const cells = getWallCells(w.center, w.orientation);
              return cells.some(c => c.x === nx && c.y === ny);
            });

            if (!isRuin && !isWall) {
              visited.add(key);
              queue.push({ x: nx, y: ny });
            }
          }
        }
      }
    }

    return false;
  };

  // Validate proposed 3-cell wall placement
  const validateWallPlacement = (center: Position, orientation: 'H' | 'V', wallsList: Wall[], ruinsList: Position[], p1: Position, p2: Position, bSize: number): { valid: boolean; error: string | null } => {
    const cells = getWallCells(center, orientation);

    // Check overlap with ruins
    for (const c of cells) {
      if (ruinsList.some(r => r.x === c.x && r.y === c.y)) {
        return { valid: false, error: "CANNOT BUILD ON ANCIENT RUINS!" };
      }
    }

    // Check overlap with players
    for (const c of cells) {
      if ((c.x === p1.x && c.y === p1.y) || (c.x === p2.x && c.y === p2.y)) {
        return { valid: false, error: "CANNOT BUILD ON TOP OF A ROVER!" };
      }
    }

    // Check overlap with existing walls
    for (const c of cells) {
      const isOccupied = wallsList.some(w => {
        const wCells = getWallCells(w.center, w.orientation);
        return wCells.some(wc => wc.x === c.x && wc.y === c.y);
      });
      if (isOccupied) {
        return { valid: false, error: "OVERLAPS WITH AN EXISTING WALL!" };
      }
    }

    // Safety BFS Path Check
    const tempWalls = [...wallsList, { id: 'temp', center, orientation, placedBy: turn }];
    const p1TargetCol = bSize - 1;
    const p2TargetCol = 0;

    const p1HasPath = hasValidPath(p1, p1TargetCol, tempWalls, ruinsList, bSize);
    const p2HasPath = hasValidPath(p2, p2TargetCol, tempWalls, ruinsList, bSize);

    if (!p1HasPath || !p2HasPath) {
      return { valid: false, error: "BLOCKED! PATH TO OPPOSITE SIDE REQUIRED." };
    }

    return { valid: true, error: null };
  };

  // Speech bubble taunts trigger (Japanese Pop Comic Actions!)
  const triggerSpeechBubble = (player: 'P1' | 'P2', action: 'MOVE' | 'WALL' | 'BLOCKED') => {
    const avatarIdx = player === 'P1' ? p1AvatarIdx : p2AvatarIdx;
    const avatarId = player === 'P1' ? P1_AVATARS[avatarIdx].id : P2_AVATARS[avatarIdx].id;
    
    let pool: string[] = [];
    if (action === 'BLOCKED') {
      pool = ["DRAT!!", "BLOCKED!!", "ERROR!!", "IMPASSABLE!!", "NO WAY!!"];
    } else if (action === 'WALL') {
      pool = ["SHIELD UP!!", "BARRICADE!!", "HALT!!", "WALL IN!!"];
    } else {
      if (avatarId === 'sir_rust') pool = ["CLANK!!", "STEAM UP!!", "CHUG-CHUG!!", "FORWARD!!", "VENT!!"];
      else if (avatarId === 'paladin_prime') pool = ["ROLLING!!", "ARMOR ON!!", "CRUSH!!", "IRON STEPS!!"];
      else if (avatarId === 'squire_cog') pool = ["TICK-TOCK!!", "SPIN GEAR!!", "WIND KEY!!", "TICK TICK!!"];
      else if (avatarId === 'lady_spark') pool = ["ZAP!!", "SPARK FIRE!!", "GLOWING!!", "LEVITATE!!"];
      else if (avatarId === 'archon_aero') pool = ["GRAV LIFT!!", "ORBIT RUN!!", "FLOAT UP!!", "GYRO SPIN!!"];
      else pool = ["RADAR BEAM!!", "TARGET ON!!", "SCAN TILES!!", "BEEP BEEP!!"];
    }
    
    const text = pool[Math.floor(Math.random() * pool.length)];
    if (player === 'P1') {
      setSpeechText(prev => ({ ...prev, P1: text }));
      speechTimerP1.current = 100;
    } else {
      setSpeechText(prev => ({ ...prev, P2: text }));
      speechTimerP2.current = 100;
    }
  };

  // Configure Board Dimensions & Start game
  const initBoard = (bSize: number) => {
    boardSize.current = bSize;
    
    // Set starting positions
    const midY = Math.floor(bSize / 2);
    p1Pos.current = { x: 0, y: midY };
    p2Pos.current = { x: bSize - 1, y: midY };

    walls.current = [];
    ruins.current = [];
    
    setP1Walls(8);
    setP2Walls(8);
    setP1PhaseCharges(0);
    setP2PhaseCharges(0);
    setTurn('P1');
    setTurnsCount(0);
    setWinner(null);
    setIsSubmitted(false);
    setActionMode('MOVE');
    setWallOrientation('H');
    extraTurnGranted.current = false;

    // Generate random ruins (Obstacles)
    const newRuins: Position[] = [];
    let attempts = 0;
    while (newRuins.length < ruinsCount.current && attempts < 100) {
      attempts++;
      const rx = Math.floor(Math.random() * (bSize - 4)) + 2; // Keep away from start columns
      const ry = Math.floor(Math.random() * bSize);
      
      const isStartP1 = rx === 0 && ry === midY;
      const isStartP2 = rx === bSize - 1 && ry === midY;
      const exists = newRuins.some(r => r.x === rx && r.y === ry);

      if (!isStartP1 && !isStartP2 && !exists) {
        newRuins.push({ x: rx, y: ry });
      }
    }
    ruins.current = newRuins;

    // Relic spawn
    if (relicsEnabled.current) {
      const firstRelic = generateRandomRelic(bSize, newRuins, []);
      setRelics(firstRelic ? [{ ...firstRelic, spawnedTurn: 0 }] : []);
    } else {
      setRelics([]);
    }

    setSpeechText({ P1: '', P2: '' });
    speechTimerP1.current = 0;
    speechTimerP2.current = 0;
    
    // Spawn background cogs
    const cogs: BackgroundCog[] = [];
    for (let i = 0; i < 8; i++) {
      cogs.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        size: Math.random() * 40 + 20,
        speed: Math.random() * 0.3 + 0.1,
        angle: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.02
      });
    }
    backgroundCogs.current = cogs;
  };

  const startRealGame = () => {
    setGameState('PLAYING');
    initBoard(11); // Always 11x11
    SoundFX.playSelect();
  };

  // Generate random relics
  const generateRandomRelic = (bSize: number, ruinsList: Position[], currentRelics: Relic[]): Relic | null => {
    let attempts = 0;
    while (attempts < 100) {
      attempts++;
      const rx = Math.floor(Math.random() * bSize);
      const ry = Math.floor(Math.random() * bSize);

      const isStartP1 = rx === p1Pos.current.x && ry === p1Pos.current.y;
      const isStartP2 = rx === p2Pos.current.x && ry === p2Pos.current.y;
      const isRuin = ruinsList.some(r => r.x === rx && r.y === ry);
      const isRelic = currentRelics.some(r => r.x === rx && r.y === ry);

      if (!isStartP1 && !isStartP2 && !isRuin && !isRelic) {
        const types: ('CHALICE' | 'GEAR' | 'SHIELD')[] = ['CHALICE', 'CHALICE', 'GEAR', 'SHIELD'];
        const type = types[Math.floor(Math.random() * types.length)];
        return { x: rx, y: ry, type, spawnedTurn: turnsCount };
      }
    }
    return null;
  };

  const spawnRelic = () => {
    if (relics.length >= 3) return;
    const newRelic = generateRandomRelic(boardSize.current, ruins.current, relics);
    if (newRelic) {
      setRelics(prev => [...prev, { ...newRelic, spawnedTurn: turnsCount }]);
      createParticleBurst(newRelic.x, newRelic.y, '#ffd99e');
    }
  };

  // Trigger error feedback (screen shake!)
  const triggerError = (msg: string) => {
    errorMessage.current = msg;
    errorTimer.current = 110;
    boardShake.current = 16;
    triggerSpeechBubble(turn, 'BLOCKED');
    SoundFX.playError();
  };

  // Create visual particle explosion
  const createParticleBurst = (gridX: number, gridY: number, color: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const px = startX.current + gridX * cellSize.current + cellSize.current / 2;
    const py = startY.current + gridY * cellSize.current + cellSize.current / 2;

    for (let i = 0; i < 22; i++) {
      particles.current.push({
        x: px,
        y: py,
        vx: (Math.random() - 0.5) * 7,
        vy: (Math.random() - 0.5) * 7 - 2,
        color,
        size: Math.random() * 6 + 3,
        life: 0,
        maxLife: Math.random() * 30 + 20
      });
    }
  };

  // Relic Collection Check
  const checkRelicCollection = (pos: Position) => {
    const relicIdx = relics.findIndex(r => r.x === pos.x && r.y === pos.y);
    if (relicIdx !== -1) {
      const relic = relics[relicIdx];
      boardShake.current = 12;
      
      if (relic.type === 'CHALICE') {
        if (turn === 'P1') {
          setP1Walls(prev => Math.min(8, prev + 1));
        } else {
          setP2Walls(prev => Math.min(8, prev + 1));
        }
        SoundFX.playCheckpoint();
      } else if (relic.type === 'GEAR') {
        extraTurnGranted.current = true;
        SoundFX.playReward();
      } else if (relic.type === 'SHIELD') {
        if (turn === 'P1') {
          setP1PhaseCharges(prev => prev + 1);
        } else {
          setP2PhaseCharges(prev => prev + 1);
        }
        SoundFX.playReward();
      }

      createParticleBurst(pos.x, pos.y, '#ffb300');
      setRelics(prev => prev.filter((_, idx) => idx !== relicIdx));
    }
  };

  // Handle Board Click
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (winner || !canvasHoveredCell.current || gameState !== 'PLAYING') return;

    const rawCell = canvasHoveredCell.current;
    const activePos = turn === 'P1' ? p1Pos.current : p2Pos.current;
    const enemyPos = turn === 'P1' ? p2Pos.current : p1Pos.current;

    // 1. MOVE MODE ACTIVE
    if (actionMode === 'MOVE') {
      if (rawCell.x === activePos.x && rawCell.y === activePos.y) return;

      const dx = Math.abs(rawCell.x - activePos.x);
      const dy = Math.abs(rawCell.y - activePos.y);

      // Must be 4 cardinal adjacent tiles only (no diagonals)
      if (dx + dy !== 1) {
        triggerError("MOVE LIMITED TO 4 CARDINAL DIRECTIONS!");
        return;
      }

      // Check if tile is occupied by other player
      if (rawCell.x === enemyPos.x && rawCell.y === enemyPos.y) {
        triggerError("ENEMY ROVER OCCUPIES THIS CELL!");
        return;
      }

      // Check if blocked by ruin
      if (ruins.current.some(r => r.x === rawCell.x && r.y === rawCell.y)) {
        triggerError("ANCIENT RUINS BLOCK THIS TILE!");
        return;
      }

      // Check if wall blocks it
      const isWall = walls.current.some(w => {
        const cells = getWallCells(w.center, w.orientation);
        return cells.some(c => c.x === rawCell.x && c.y === rawCell.y);
      });

      if (isWall) {
        const charges = turn === 'P1' ? p1PhaseCharges : p2PhaseCharges;
        if (charges > 0) {
          // Use Phase Charge to cross
          if (turn === 'P1') {
            p1Pos.current = rawCell;
            setP1PhaseCharges(prev => prev - 1);
          } else {
            p2Pos.current = rawCell;
            setP2PhaseCharges(prev => prev - 1);
          }
          SoundFX.playLaser();
          checkRelicCollection(rawCell);
          checkWinCondition();
          triggerSpeechBubble(turn, 'MOVE');
          endTurn();
          return;
        } else {
          triggerError("CANNOT WALK THROUGH LASER WALLS!");
          return;
        }
      }

      // Valid move! Commit position change.
      const prevX = activePos.x;
      const prevY = activePos.y;
      if (turn === 'P1') {
        p1Pos.current = rawCell;
      } else {
        p2Pos.current = rawCell;
      }

      boardShake.current = 6;
      SoundFX.playSelect();
      createParticleBurst(prevX, prevY, turn === 'P1' ? '#b91c1c' : '#1d4ed8');
      checkRelicCollection(rawCell);
      checkWinCondition();
      triggerSpeechBubble(turn, 'MOVE');
      endTurn();
    } 
    // 2. WALL PLACEMENT MODE ACTIVE
    else {
      const remainingWalls = turn === 'P1' ? p1Walls : p2Walls;
      if (remainingWalls <= 0) {
        triggerError("NO LASER WALL BATTERIES REMAINING!");
        return;
      }

      const centerCell = getAdjustedCenter(rawCell, wallOrientation, boardSize.current);
      
      // Run validation
      const validation = validateWallPlacement(
        centerCell, 
        wallOrientation, 
        walls.current, 
        ruins.current, 
        p1Pos.current, 
        p2Pos.current, 
        boardSize.current
      );

      if (!validation.valid) {
        triggerError(validation.error || "INVALID WALL PLACEMENT!");
        return;
      }

      // Place Wall!
      const wallId = Math.random().toString(36).substring(2, 9);
      walls.current.push({
        id: wallId,
        center: centerCell,
        orientation: wallOrientation,
        placedBy: turn
      });

      boardShake.current = 20;
      SoundFX.playLaser();
      createParticleBurst(centerCell.x, centerCell.y, '#ffb300');

      if (turn === 'P1') {
        setP1Walls(prev => prev - 1);
      } else {
        setP2Walls(prev => prev - 1);
      }

      triggerSpeechBubble(turn, 'WALL');
      setActionMode('MOVE');
      endTurn();
    }
  };

  // Right click toggles wall preview or action mode
  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (winner || gameState !== 'PLAYING') return;

    if (actionMode === 'MOVE') {
      setActionMode('WALL');
    } else {
      setWallOrientation(prev => prev === 'H' ? 'V' : 'H');
    }
    SoundFX.playHover();
  };

  const rotateWallKey = () => {
    if (winner || gameState !== 'PLAYING') return;
    if (actionMode === 'WALL') {
      setWallOrientation(prev => prev === 'H' ? 'V' : 'H');
      SoundFX.playHover();
    } else {
      setActionMode('WALL');
      SoundFX.playHover();
    }
  };

  const endTurn = () => {
    const nextTurnsCount = turnsCount + 1;

    // Relocate relics that have been on the board for 3 rounds (6 turns) without collection
    setRelics(prev => {
      let updated = [...prev];
      updated = updated.map(relic => {
        if (nextTurnsCount - relic.spawnedTurn >= 6) {
          const relocated = generateRandomRelic(boardSize.current, ruins.current, updated.filter(r => r !== relic));
          if (relocated) {
            return { ...relocated, spawnedTurn: nextTurnsCount };
          }
        }
        return relic;
      });
      return updated;
    });

    if (extraTurnGranted.current) {
      extraTurnGranted.current = false;
      setTurnsCount(nextTurnsCount);
    } else {
      setTurn(prev => prev === 'P1' ? 'P2' : 'P1');
      setTurnsCount(nextTurnsCount);

      if (nextTurnsCount % 6 === 0 && relicsEnabled.current) {
        spawnRelic();
      }
    }
  };

  // Draw speech bubble (Japanese pop art / Manga comic bubble theme!)
  const drawSpeechBubble = (ctx: CanvasRenderingContext2D, pos: Position, text: string, team: 'P1' | 'P2') => {
    const rx = startX.current + pos.x * cellSize.current + cellSize.current / 2;
    const ry = startY.current + pos.y * cellSize.current - cellSize.current * 0.52;
    
    ctx.save();
    
    // Selecting extreme high-contrast pop manga color combos (Neon Orange vs Neon Cyan)
    const bubbleBg = team === 'P1' ? '#ff3c00' : '#00f0ff';
    const bubbleFg = '#1a1c1a';

    ctx.font = '800 10.5px var(--steampunk-font-body)';
    const tw = ctx.measureText(text).width;
    const bw = tw + 18;
    const bh = 22;

    // 1. Draw solid heavy offset shadow first (retro cartoon popup shadow)
    ctx.fillStyle = '#1a1c1a';
    ctx.beginPath();
    ctx.roundRect(rx - bw / 2 + 5, ry - bh + 5, bw, bh, 5);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(rx - 5 + 5, ry + 5);
    ctx.lineTo(rx + 5, ry + 5);
    ctx.lineTo(rx + 5, ry + 5 + 5);
    ctx.closePath();
    ctx.fill();

    // 2. Draw bubble frame
    ctx.fillStyle = bubbleBg;
    ctx.strokeStyle = '#1a1c1a';
    ctx.lineWidth = 3.5;
    
    ctx.beginPath();
    ctx.roundRect(rx - bw / 2, ry - bh, bw, bh, 5);
    ctx.fill();
    ctx.stroke();

    // Draw speech bubble tail pointing down
    ctx.beginPath();
    ctx.moveTo(rx - 5, ry);
    ctx.lineTo(rx + 5, ry);
    ctx.lineTo(rx, ry + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 3. Draw text
    ctx.fillStyle = bubbleFg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, rx, ry - bh / 2 + 0.5);
    
    ctx.restore();
  };

  const checkWinCondition = () => {
    const targetColP1 = boardSize.current - 1;
    const targetColP2 = 0;

    if (p1Pos.current.x === targetColP1) {
      boardShake.current = 30;
      SoundFX.playSuccess();
      setWinner('P1');
      handleGameWin('P1');
    } else if (p2Pos.current.x === targetColP2) {
      boardShake.current = 30;
      SoundFX.playSuccess();
      setWinner('P2');
      handleGameWin('P2');
    }
  };

  // Track Mouse Hover Position
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);

    mousePos.current = { x, y };

    // Determine grid coordinates
    const boardCol = Math.floor((x - startX.current) / cellSize.current);
    const boardRow = Math.floor((y - startY.current) / cellSize.current);

    if (boardCol >= 0 && boardCol < boardSize.current && boardRow >= 0 && boardRow < boardSize.current) {
      canvasHoveredCell.current = { x: boardCol, y: boardRow };

      if (
        !winner &&
        (!lastHoveredCell.current || 
         lastHoveredCell.current.x !== boardCol || 
         lastHoveredCell.current.y !== boardRow)
      ) {
        SoundFX.playHover();
        lastHoveredCell.current = { x: boardCol, y: boardRow };
      }
    } else {
      canvasHoveredCell.current = null;
      lastHoveredCell.current = null;
    }
  };

  const handleMouseLeave = () => {
    canvasHoveredCell.current = null;
    lastHoveredCell.current = null;
    mousePos.current = { x: -1, y: -1 };
  };

  // Keyboard binds
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING' || winner) return;
      const key = e.key.toUpperCase();

      if (key === 'R' || e.key === ' ') {
        rotateWallKey();
      } else if (key === 'M') {
        setActionMode('MOVE');
        SoundFX.playHover();
      } else if (key === 'W') {
        setActionMode('WALL');
        SoundFX.playHover();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, winner, actionMode, wallOrientation]);

  // Sync canvas dimensions (Expanded width now that logs feed is removed!)
  useEffect(() => {
    const syncSize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width  = window.innerWidth;
      canvas.height = window.innerHeight;
      
      const availableWidth = canvas.width - (canvas.width > 1150 ? 290 : 40);
      const availableHeight = canvas.height - 120;
      const size = Math.min(availableWidth, availableHeight);
      
      cellSize.current = Math.max(35, Math.min(75, Math.floor(size / boardSize.current)));
      
      startX.current = (canvas.width - boardSize.current * cellSize.current) / 2;
      startY.current = (canvas.height - boardSize.current * cellSize.current) / 2 + 10;
    };
    syncSize();
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, [gameState]);

  // Canvas render loop
  useEffect(() => {
    let animationFrameId: number;

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const activePos = turn === 'P1' ? p1Pos.current : p2Pos.current;

      // Clear full canvas resolution
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      
      // Board Screen Shake (Juicy visual weight!)
      if (boardShake.current > 0) {
        const sx = (Math.random() - 0.5) * boardShake.current;
        const sy = (Math.random() - 0.5) * boardShake.current;
        ctx.translate(sx, sy);
        boardShake.current -= 0.6;
      }

      // --- Draw Soft Watercolor Halftone Background (Cool Slate Silver) ---
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw background cogs floating upward
      backgroundCogs.current.forEach(cog => {
        cog.y -= cog.speed;
        cog.angle += cog.rotSpeed;
        if (cog.y < -cog.size) {
          cog.y = canvas.height + cog.size;
          cog.x = Math.random() * canvas.width;
        }

        ctx.save();
        ctx.translate(cog.x, cog.y);
        ctx.rotate(cog.angle);
        ctx.fillStyle = 'rgba(26, 42, 108, 0.035)'; // Citadel Blue Cog
        
        ctx.beginPath();
        const teeth = 8;
        const rOuter = cog.size;
        const rInner = cog.size * 0.75;
        for (let i = 0; i < teeth * 2; i++) {
          const angle = (i * Math.PI) / teeth;
          const r = i % 2 === 0 ? rOuter : rInner;
          ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      // --- Continuous Firework Explosions when victory claims ---
      if (gameState === 'FINISHED' && Math.random() < 0.18) {
        const fx = Math.random() * canvas.width;
        const fy = Math.random() * (canvas.height * 0.7);
        const fcolors = ['#b91c1c', '#ffb300', '#1d4ed8', '#10b981', '#7c3aed', '#ff2d55', '#ff9500'];
        const fcolor = fcolors[Math.floor(Math.random() * fcolors.length)];
        for (let i = 0; i < 22; i++) {
          particles.current.push({
            x: fx,
            y: fy,
            vx: (Math.random() - 0.5) * 8,
            vy: (Math.random() - 0.5) * 8 - 1,
            color: fcolor,
            size: Math.random() * 6 + 3,
            life: 0,
            maxLife: Math.random() * 40 + 30
          });
        }
      }

      // --- Active Player Chimney Steam Puffs ---
      if (gameState === 'PLAYING') {
        // P1 Steam puff
        if (P1_AVATARS[p1AvatarIdx].id === 'sir_rust' && Math.random() < 0.08) {
          const p1Cx = startX.current + p1Pos.current.x * cellSize.current + cellSize.current / 2;
          const p1Cy = startY.current + p1Pos.current.y * cellSize.current + cellSize.current / 2;
          particles.current.push({
            x: p1Cx - 8,
            y: p1Cy - 15,
            vx: (Math.random() - 0.5) * 0.4,
            vy: -Math.random() * 0.6 - 0.3,
            color: 'rgba(255, 255, 255, 0.6)',
            size: Math.random() * 4 + 3,
            life: 0,
            maxLife: Math.random() * 20 + 20
          });
        }
        // Placed Steam Wall cells emitting puffs
        walls.current.forEach(w => {
          const avatarId = w.placedBy === 'P1' 
            ? P1_AVATARS[p1AvatarIdx].id 
            : P2_AVATARS[p2AvatarIdx].id;

          if (avatarId === 'sir_rust' && Math.random() < 0.03) {
            const cells = getWallCells(w.center, w.orientation);
            const c = cells[Math.floor(Math.random() * cells.length)];
            const wcx = startX.current + c.x * cellSize.current + cellSize.current / 2;
            const wcy = startY.current + c.y * cellSize.current + cellSize.current / 2;
            particles.current.push({
              x: wcx,
              y: wcy,
              vx: (Math.random() - 0.5) * 0.3,
              vy: -Math.random() * 0.5 - 0.2,
              color: 'rgba(255, 255, 255, 0.55)',
              size: Math.random() * 3 + 2,
              life: 0,
              maxLife: Math.random() * 25 + 15
            });
          }
        });
      }

      // --- Draw Board Grid ---
      ctx.save();
      ctx.translate(startX.current, startY.current);

      const boardWidth = boardSize.current * cellSize.current;

      // Base Grid Border Shadow
      ctx.fillStyle = '#231f20';
      ctx.fillRect(8, 8, boardWidth, boardWidth);

      // Grid Wood/Brass Frame
      ctx.fillStyle = '#b87333'; // Copper frame
      ctx.fillRect(-12, -12, boardWidth + 24, boardWidth + 24);
      ctx.strokeStyle = '#231f20';
      ctx.lineWidth = 5;
      ctx.strokeRect(-12, -12, boardWidth + 24, boardWidth + 24);

      // Brass corner hinges
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(-16, -16, 20, 20);
      ctx.strokeRect(-16, -16, 20, 20);
      ctx.fillRect(boardWidth - 4, -16, 20, 20);
      ctx.strokeRect(boardWidth - 4, -16, 20, 20);
      ctx.fillRect(-16, boardWidth - 4, 20, 20);
      ctx.strokeRect(-16, boardWidth - 4, 20, 20);
      ctx.fillRect(boardWidth - 4, boardWidth - 4, 20, 20);
      ctx.strokeRect(boardWidth - 4, boardWidth - 4, 20, 20);

      // Draw rivets on hinges
      ctx.fillStyle = '#231f20';
      ctx.beginPath();
      ctx.arc(-6, -6, 2.5, 0, Math.PI*2);
      ctx.arc(boardWidth + 6, -6, 2.5, 0, Math.PI*2);
      ctx.arc(-6, boardWidth + 6, 2.5, 0, Math.PI*2);
      ctx.arc(boardWidth + 6, boardWidth + 6, 2.5, 0, Math.PI*2);
      ctx.fill();

      // Main board cells background (Steel grey slates)
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, boardWidth, boardWidth);
      ctx.strokeRect(0, 0, boardWidth, boardWidth);

      // Draw Grid Cells
      for (let c = 0; c < boardSize.current; c++) {
        for (let r = 0; r < boardSize.current; r++) {
          const cx = c * cellSize.current;
          const cy = r * cellSize.current;

          // Alternate cobblestone textures (Silver Slate vs Dark Slate)
          ctx.fillStyle = (c + r) % 2 === 0 ? '#cbd5e1' : '#94a3b8';
          ctx.fillRect(cx + 3, cy + 3, cellSize.current - 6, cellSize.current - 6);

          ctx.strokeStyle = '#231f20';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(cx + 2, cy + 2, cellSize.current - 4, cellSize.current - 4);

          // Rivet dots on cell corners
          ctx.fillStyle = '#231f20';
          ctx.fillRect(cx + 4, cy + 4, 2, 2);
          ctx.fillRect(cx + cellSize.current - 6, cy + 4, 2, 2);
          ctx.fillRect(cx + 4, cy + cellSize.current - 6, 2, 2);
          ctx.fillRect(cx + cellSize.current - 6, cy + cellSize.current - 6, 2, 2);

          // Draw Goal banners on edges
          if (gameState === 'PLAYING') {
            if (c === boardSize.current - 1) {
              ctx.fillStyle = 'rgba(185, 28, 28, 0.12)';
              ctx.fillRect(cx + 3, cy + 3, cellSize.current - 6, cellSize.current - 6);
            } else if (c === 0) {
              ctx.fillStyle = 'rgba(29, 78, 216, 0.12)';
              ctx.fillRect(cx + 3, cy + 3, cellSize.current - 6, cellSize.current - 6);
            }
          }
        }
      }

      // Draw ruins
      ruins.current.forEach(ruin => {
        const rcx = ruin.x * cellSize.current;
        const rcy = ruin.y * cellSize.current;

        ctx.save();
        ctx.fillStyle = '#8a7968';
        ctx.fillRect(rcx + 6, rcy + 6, cellSize.current - 12, cellSize.current - 12);
        ctx.strokeStyle = '#231f20';
        ctx.lineWidth = 4;
        ctx.strokeRect(rcx + 6, rcy + 6, cellSize.current - 12, cellSize.current - 12);

        // Cracks
        ctx.strokeStyle = '#231f20';
        ctx.beginPath();
        ctx.moveTo(rcx + 12, rcy + 12);
        ctx.lineTo(rcx + cellSize.current - 15, rcy + cellSize.current - 15);
        ctx.moveTo(rcx + cellSize.current - 12, rcy + 16);
        ctx.lineTo(rcx + 16, rcy + cellSize.current - 12);
        ctx.stroke();

        ctx.fillStyle = '#b87333';
        ctx.fillRect(rcx + 15, rcy + 15, cellSize.current - 30, cellSize.current - 30);
        ctx.strokeRect(rcx + 15, rcy + 15, cellSize.current - 30, cellSize.current - 30);

        ctx.fillStyle = '#d4af37';
        ctx.beginPath();
        ctx.arc(rcx + cellSize.current / 2, rcy + cellSize.current / 2, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Draw relics
      relics.forEach(relic => {
        const rlcx = relic.x * cellSize.current + cellSize.current / 2;
        const rlcy = relic.y * cellSize.current + cellSize.current / 2;
        const bob = Math.sin(Date.now() / 200) * 4;

        ctx.save();
        ctx.translate(rlcx, rlcy + bob);
        ctx.strokeStyle = '#231f20';
        ctx.lineWidth = 3;

        // Pulsating relic glow aura
        const relicGlow = 0.35 + Math.sin(Date.now() / 150) * 0.15;
        const auraGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, cellSize.current * 0.45);
        auraGrad.addColorStop(0, 'rgba(255, 179, 0, ' + relicGlow + ')');
        auraGrad.addColorStop(1, 'rgba(255, 179, 0, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, 0, cellSize.current * 0.45, 0, Math.PI * 2);
        ctx.fill();

        if (relic.type === 'CHALICE') {
          ctx.fillStyle = '#d4af37';
          ctx.beginPath();
          ctx.moveTo(-9, -11);
          ctx.lineTo(9, -11);
          ctx.lineTo(5, 0);
          ctx.lineTo(2, 5);
          ctx.lineTo(7, 11);
          ctx.lineTo(-7, 11);
          ctx.lineTo(-2, 5);
          ctx.lineTo(-5, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(0, -8, 3, 0, Math.PI, true);
          ctx.fill();
        } 
        else if (relic.type === 'GEAR') {
          ctx.fillStyle = '#a35d31';
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#d4af37';
          ctx.beginPath();
          ctx.moveTo(-7, -4);
          ctx.quadraticCurveTo(-16, -11, -20, -2);
          ctx.lineTo(-7, 2);
          ctx.moveTo(7, -4);
          ctx.quadraticCurveTo(16, -11, 20, -2);
          ctx.lineTo(7, 2);
          ctx.fill();
          ctx.stroke();
        } 
        else if (relic.type === 'SHIELD') {
          ctx.fillStyle = '#5b7065';
          ctx.beginPath();
          ctx.moveTo(-9, -9);
          ctx.lineTo(9, -9);
          ctx.lineTo(7, 2);
          ctx.quadraticCurveTo(0, 12, -7, 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#d4af37';
          ctx.fillRect(-2, -5, 4, 8);
          ctx.fillRect(-4, -3, 8, 4);
        }

        ctx.restore();
      });

      // --- Draw Mode-Specific Hover & Cell Highlights ---
      if (!winner && gameState === 'PLAYING') {
        if (actionMode === 'MOVE') {
          // Cardinal directions only (no diagonals)
          const cardinalDirs = [
            { dx: -1, dy: 0 }, { dx: 1, dy: 0 },
            { dx: 0, dy: -1 }, { dx: 0, dy: 1 }
          ];

          for (const dir of cardinalDirs) {
            const tx = activePos.x + dir.dx;
            const ty = activePos.y + dir.dy;

            if (tx >= 0 && tx < boardSize.current && ty >= 0 && ty < boardSize.current) {
              const isRuin = ruins.current.some(r => r.x === tx && r.y === ty);
              const isWall = walls.current.some(w => {
                const cells = getWallCells(w.center, w.orientation);
                return cells.some(c => c.x === tx && c.y === ty);
              });
              const isP1 = tx === p1Pos.current.x && ty === p1Pos.current.y;
              const isP2 = tx === p2Pos.current.x && ty === p2Pos.current.y;

              if (!isRuin && (!isWall || (turn === 'P1' ? p1PhaseCharges : p2PhaseCharges) > 0) && !isP1 && !isP2) {
                const cx = tx * cellSize.current + cellSize.current / 2;
                const cy = ty * cellSize.current + cellSize.current / 2;

                ctx.beginPath();
                ctx.arc(cx, cy, cellSize.current * 0.16, 0, Math.PI * 2);
                
                if (isWall) {
                  ctx.fillStyle = 'rgba(197, 139, 57, 0.75)';
                } else {
                  ctx.fillStyle = turn === 'P1' ? 'rgba(185, 28, 28, 0.45)' : 'rgba(29, 78, 216, 0.45)';
                }
                
                ctx.fill();
                ctx.strokeStyle = '#231f20';
                ctx.lineWidth = 3.0;
                ctx.stroke();
              }
            }
          }

          if (canvasHoveredCell.current) {
            const cell = canvasHoveredCell.current;
            const dx = Math.abs(cell.x - activePos.x);
            const dy = Math.abs(cell.y - activePos.y);
            const isRuin = ruins.current.some(r => r.x === cell.x && r.y === cell.y);
            const isWall = walls.current.some(w => {
              const cells = getWallCells(w.center, w.orientation);
              return cells.some(c => c.x === cell.x && c.y === cell.y);
            });
            const isP1 = cell.x === p1Pos.current.x && cell.y === p1Pos.current.y;
            const isP2 = cell.x === p2Pos.current.x && cell.y === p2Pos.current.y;

            // Cardinal check
            if (dx + dy === 1 && !isRuin && !isP1 && !isP2) {
              if (isWall && (turn === 'P1' ? p1PhaseCharges : p2PhaseCharges) <= 0) {
                ctx.strokeStyle = '#ff2a2a';
              } else {
                ctx.strokeStyle = turn === 'P1' ? '#b91c1c' : '#1d4ed8';
              }
              ctx.lineWidth = 4;
              ctx.strokeRect(cell.x * cellSize.current + 3, cell.y * cellSize.current + 3, cellSize.current - 6, cellSize.current - 6);
            }
          }
        } 
        else if (actionMode === 'WALL') {
          if (canvasHoveredCell.current) {
            const rawCell = canvasHoveredCell.current;
            const centerCell = getAdjustedCenter(rawCell, wallOrientation, boardSize.current);
            
            const validation = validateWallPlacement(
              centerCell, 
              wallOrientation, 
              walls.current, 
              ruins.current, 
              p1Pos.current, 
              p2Pos.current, 
              boardSize.current
            );

            const colorTint = validation.valid 
              ? (turn === 'P1' ? 'rgba(185, 28, 28, 0.4)' : 'rgba(29, 78, 216, 0.4)')
              : 'rgba(255, 42, 42, 0.4)';

            const borderTint = validation.valid ? '#c58b39' : '#ff2a2a';

            const cells = getWallCells(centerCell, wallOrientation);
            cells.forEach(c => {
              const cx = c.x * cellSize.current;
              const cy = c.y * cellSize.current;
              
              ctx.fillStyle = colorTint;
              ctx.fillRect(cx + 4, cy + 4, cellSize.current - 8, cellSize.current - 8);
              ctx.strokeStyle = borderTint;
              ctx.lineWidth = 3;
              ctx.strokeRect(cx + 4, cy + 4, cellSize.current - 8, cellSize.current - 8);
            });
          }
        }
      }

      // --- Draw Placed Walls ---
      walls.current.forEach(w => {
        const cells = getWallCells(w.center, w.orientation);
        const avatarIdx = w.placedBy === 'P1' ? p1AvatarIdx : p2AvatarIdx;
        const avatar = w.placedBy === 'P1' ? P1_AVATARS[avatarIdx] : P2_AVATARS[avatarIdx];

        ctx.save();
        ctx.strokeStyle = w.placedBy === 'P1' ? '#b91c1c' : '#1d4ed8';
        ctx.lineWidth = 8;
        ctx.beginPath();
        const sc = cells[0];
        const ec = cells[2];
        ctx.moveTo(sc.x * cellSize.current + cellSize.current / 2, sc.y * cellSize.current + cellSize.current / 2);
        ctx.lineTo(ec.x * cellSize.current + cellSize.current / 2, ec.y * cellSize.current + cellSize.current / 2);
        ctx.stroke();
        ctx.restore();

        cells.forEach(c => {
          drawWallCell(ctx, c, w.orientation, avatar.id, cellSize.current);
        });
      });

      // --- Draw Players ---
      const drawPlayerRover = (pos: Position, team: 'P1' | 'P2') => {
        const cx = pos.x * cellSize.current + cellSize.current / 2;
        const cy = pos.y * cellSize.current + cellSize.current / 2;
        const size = cellSize.current * 0.75;

        const avatarIdx = team === 'P1' ? p1AvatarIdx : p2AvatarIdx;
        const avatar = team === 'P1' ? P1_AVATARS[avatarIdx] : P2_AVATARS[avatarIdx];

        ctx.save();
        ctx.translate(cx, cy);

        // Pulsating halo highlight around active rover on their turn
        if (turn === team && !winner && gameState === 'PLAYING') {
          const activeGlow = 8 + Math.sin(Date.now() / 120) * 4;
          ctx.save();
          ctx.shadowBlur = activeGlow;
          ctx.shadowColor = team === 'P1' ? '#ff3b30' : '#34c759';
          ctx.strokeStyle = team === 'P1' ? 'rgba(185, 28, 28, 0.7)' : 'rgba(29, 78, 216, 0.7)';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(0, 0, size * 0.75, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const bob = Math.sin(Date.now() / 140) * 2;
        ctx.translate(0, bob);

        drawSingleAvatar(ctx, avatar, team, size, false);

        ctx.restore();
      };

      drawPlayerRover(p1Pos.current, 'P1');
      drawPlayerRover(p2Pos.current, 'P2');

      // --- Draw Speeches above pilot rovers (Japanese Manga Comic Bubble Style!) ---
      if (gameState === 'PLAYING') {
        if (speechTimerP1.current > 0 && speechText.P1) {
          drawSpeechBubble(ctx, p1Pos.current, speechText.P1, 'P1');
          speechTimerP1.current -= 1;
        }
        if (speechTimerP2.current > 0 && speechText.P2) {
          drawSpeechBubble(ctx, p2Pos.current, speechText.P2, 'P2');
          speechTimerP2.current -= 1;
        }
      }

      ctx.restore(); // board coordinate shift

      // --- Update Particles ---
      particles.current = particles.current.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.color !== 'rgba(255, 255, 255, 0.65)' && p.color !== 'rgba(255, 255, 255, 0.6)' && p.color !== 'rgba(255, 255, 255, 0.55)' && p.color !== 'rgba(255, 255, 255, 0.5)') {
          p.vy += 0.08;
        }
        p.life += 1;
        return p.life < p.maxLife;
      });

      // --- Draw Particles with non-negative radius ---
      particles.current.forEach(p => {
        const r = Math.max(0.1, p.size * (1 - p.life / p.maxLife));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      });

      // --- Draw Error Bubble ---
      if (errorMessage.current) {
        ctx.save();
        const activePosLoc = turn === 'P1' ? p1Pos.current : p2Pos.current;
        const rx = startX.current + activePosLoc.x * cellSize.current + cellSize.current / 2;
        const ry = startY.current + activePosLoc.y * cellSize.current + cellSize.current / 2 + Math.sin(Date.now() / 140) * 2;

        const bubbleY = ry - cellSize.current * 0.85;
        const text = errorMessage.current;

        ctx.font = 'bold 12px var(--steampunk-font-body)';
        const textWidth = ctx.measureText(text).width;
        const padX = 12;
        const padY = 6;
        const bw = textWidth + padX * 2;
        const bh = 20 + padY;

        ctx.fillStyle = '#1e2522';
        ctx.beginPath();
        ctx.roundRect(rx - bw / 2 + 4, bubbleY - bh + 4, bw, bh, 8);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#1e2522';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(rx - bw / 2, bubbleY - bh, bw, bh, 8);
        
        ctx.moveTo(rx - 6, bubbleY);
        ctx.lineTo(rx, bubbleY + 6);
        ctx.lineTo(rx + 6, bubbleY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#b91c1c';
        ctx.textAlign = 'center';
        ctx.fillText(text, rx, bubbleY - bh / 2 + 3);

        ctx.restore();

        errorTimer.current -= 1.6;
        if (errorTimer.current <= 0) {
          errorMessage.current = null;
        }
      }

      ctx.restore(); // Restore global context saved before screen shake
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [gameState, turn, winner, p1Walls, p2Walls, p1PhaseCharges, p2PhaseCharges, relics, wallOrientation, actionMode, speechText]);

  // Handle Game Win Auto submission
  const handleGameWin = async (victor: 'P1' | 'P2') => {
    setGameState('FINISHED');

    const winnerName = victor === 'P1' ? p1Name : p2Name;
    const loserName = victor === 'P1' ? p2Name : p1Name;

    try {
      const response = await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          game: 'wallbot',
          winnerName,
          loserName,
          turns: turnsCount
        }),
      });

      if (response.ok) {
        setIsSubmitted(true);
      }
    } catch (err) {
      console.error("Error auto-submitting score:", err);
    }
  };

  return (
    <div className={styles.container}>
      {/* Back Button */}
      <Link href="/" className={styles.backBtn} onClick={() => SoundFX.playSelect()}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
        <span>Exit Arena</span>
      </Link>

      {/* Main HUD overlay during playing */}
      {gameState === 'PLAYING' && (
        <div className={styles.uiOverlay}>
          {/* Header Bar */}
          <div className={styles.headerBar}>
            <div className={`${styles.turnIndicator} ${turn === 'P1' ? styles.turnP1 : styles.turnP2}`}>
              {turn === 'P1' ? p1Name : p2Name}'s Turn
            </div>
          </div>

          {/* Left Sidebar (HUD stats & Control Panel) */}
          <div className={styles.sidebarLeft}>
            <div className={styles.sidebarTitle}>Pilots Status</div>
            
            {/* Player 1 Block */}
            <div className={styles.hudPlayerBlock}>
              <div className={styles.hudPlayerName} style={{ color: 'var(--crimson)' }}>
                {p1Name}
              </div>
              <div className={styles.hudAvatarLabel}>
                {P1_AVATARS[p1AvatarIdx].name}
              </div>
              <div className={styles.wallsIndicator}>
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className={`${styles.wallBattery} ${i < p1Walls ? styles.p1BatteryActive : styles.batteryEmpty}`}
                  />
                ))}
              </div>
              {p1PhaseCharges > 0 && (
                <div className={styles.phaseIndicator}>Shield Phase: x{p1PhaseCharges}</div>
              )}
            </div>

            <hr style={{ border: 'none', borderTop: '2px dashed var(--charcoal-dark)', margin: '4px 0' }} />

            {/* Player 2 Block */}
            <div className={styles.hudPlayerBlock}>
              <div className={styles.hudPlayerName} style={{ color: 'var(--sapphire)' }}>
                {p2Name}
              </div>
              <div className={styles.hudAvatarLabel}>
                {P2_AVATARS[p2AvatarIdx].name}
              </div>
              <div className={styles.wallsIndicator}>
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className={`${styles.wallBattery} ${i < p2Walls ? styles.p2BatteryActive : styles.batteryEmpty}`}
                  />
                ))}
              </div>
              {p2PhaseCharges > 0 && (
                <div className={styles.phaseIndicator}>Shield Phase: x{p2PhaseCharges}</div>
              )}
            </div>

            {/* In-Game Action buttons sidebar section */}
            <div className={styles.controlPanelSection}>
              <div className={styles.sidebarTitle} style={{ borderBottom: 'none', fontSize: '1rem', paddingBottom: '0' }}>Control Panel</div>
              <div className={styles.actionBar}>
                <button
                  onClick={() => { setActionMode('MOVE'); SoundFX.playHover(); }}
                  className={`${styles.actionBtn} ${actionMode === 'MOVE' ? (turn === 'P1' ? styles.actionBtnActiveP1 : styles.actionBtnActiveP2) : ''}`}
                >
                  Move Rover
                </button>
                <button
                  onClick={() => { setActionMode('WALL'); SoundFX.playHover(); }}
                  className={`${styles.actionBtn} ${actionMode === 'WALL' ? (turn === 'P1' ? styles.actionBtnActiveP1 : styles.actionBtnActiveP2) : ''}`}
                >
                  Deploy Wall ({turn === 'P1' ? p1Walls : p2Walls})
                </button>
                <button
                  onClick={() => { setWallOrientation(prev => prev === 'H' ? 'V' : 'H'); SoundFX.playHover(); }}
                  className={styles.actionBtn}
                  style={{ fontSize: '0.85rem' }}
                >
                  Rot: {wallOrientation === 'H' ? 'Horizontal' : 'Vertical'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Game Canvas Container */}
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleCanvasClick}
        onContextMenu={handleContextMenu}
      />

      {/* Lobby Overlay Screen (Mortal Kombat Style) */}
      {gameState === 'LOBBY' && (
        <div className={styles.overlay}>
          <div className={styles.lobbyCard}>
            <div>
              <h1 className={styles.lobbyTitle}>WALLBOT</h1>
              <p className={styles.lobbySubtitle}>Steampunk Chibi Board Duel</p>
            </div>

            {/* Custom Settings Panel */}
            <div className={styles.lobbyGrid}>
              
              {/* Player 1 Selection Card */}
              <div className={`${styles.playerCard} ${styles.playerCardP1}`}>
                <input
                  type="text"
                  placeholder="PILOT 1 NAME"
                  value={p1Name}
                  onChange={(e) => setP1Name(e.target.value.substring(0, 14).toUpperCase())}
                  className={styles.inputName}
                  required
                />
                
                <div className={styles.characterShowcase}>
                  <AvatarPreviewLarge avatar={P1_AVATARS[p1AvatarIdx]} team="P1" />
                  <span className={styles.showcaseName}>{P1_AVATARS[p1AvatarIdx].name}</span>
                  <span className={styles.showcaseDesc}>{P1_AVATARS[p1AvatarIdx].description}</span>
                </div>

                {/* Portrait Grid selection */}
                <div className={styles.portraitGrid}>
                  {P1_AVATARS.map((avatar, idx) => (
                    <button
                      key={avatar.id}
                      type="button"
                      onClick={() => { setP1AvatarIdx(idx); SoundFX.playSelect(); }}
                      className={`${styles.portraitSlot} ${p1AvatarIdx === idx ? styles.portraitSlotSelectedP1 : ''}`}
                    >
                      <AvatarPreview avatar={avatar} team="P1" />
                      <span className={styles.portraitLabel}>{avatar.name.split('-')[0].split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Player 2 Selection Card */}
              <div className={`${styles.playerCard} ${styles.playerCardP2}`}>
                <input
                  type="text"
                  placeholder="PILOT 2 NAME"
                  value={p2Name}
                  onChange={(e) => setP2Name(e.target.value.substring(0, 14).toUpperCase())}
                  className={styles.inputName}
                  required
                />

                <div className={styles.characterShowcase}>
                  <AvatarPreviewLarge avatar={P2_AVATARS[p2AvatarIdx]} team="P2" />
                  <span className={styles.showcaseName}>{P2_AVATARS[p2AvatarIdx].name}</span>
                  <span className={styles.showcaseDesc}>{P2_AVATARS[p2AvatarIdx].description}</span>
                </div>

                {/* Portrait Grid selection */}
                <div className={styles.portraitGrid}>
                  {P2_AVATARS.map((avatar, idx) => (
                    <button
                      key={avatar.id}
                      type="button"
                      onClick={() => { setP2AvatarIdx(idx); SoundFX.playSelect(); }}
                      className={`${styles.portraitSlot} ${p2AvatarIdx === idx ? styles.portraitSlotSelectedP2 : ''}`}
                    >
                      <AvatarPreview avatar={avatar} team="P2" />
                      <span className={styles.portraitLabel}>{avatar.name.split('-')[0].split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>

            </div>

            <button onClick={startRealGame} className={styles.startButton}>
              Enter Board Arena
            </button>
          </div>
        </div>
      )}

      {/* Game Over Score Submit Overlay */}
      {gameState === 'FINISHED' && (
        <div className={styles.overlay}>
          <div className={styles.victoryCard}>
            <h1 
              className={styles.victoryTitle} 
              style={{ 
                color: winner === 'P1' ? 'var(--crimson)' : 'var(--sapphire)',
                WebkitTextStroke: '1.5px var(--charcoal-dark)'
              }}
            >
              {winner === 'P1' ? 'Red Order Victory' : 'Blue Order Victory'}
            </h1>
            
            <div className={winner === 'P1' ? `${styles.winnerAvatarDisplay} ${styles.playerCardP1}` : `${styles.winnerAvatarDisplay} ${styles.playerCardP2}`}>
              <span style={{ fontSize: '1.3rem', fontWeight: 'bold', fontFamily: 'var(--steampunk-font-header)', color: winner === 'P1' ? 'var(--crimson)' : 'var(--sapphire)' }}>
                VICTORIOUS
              </span>
            </div>

            <p className={styles.victoryText}>
              Grand victory claimed by Pilot <span style={{ color: 'var(--brass)', fontWeight: 'bold' }}>{winner === 'P1' ? p1Name : p2Name}</span>
            </p>

            {/* Performance Stats */}
            <div className={styles.statsBox}>
              <div className={styles.statRow}>
                <span>Total Actions Taken</span>
                <span className={styles.statValue}>{turnsCount} Turns</span>
              </div>
              <div className={styles.statRow}>
                <span>Batteries Remaining</span>
                <span className={styles.statValue}>
                  {winner === 'P1' ? p1Walls : p2Walls} left
                </span>
              </div>
              <div className={styles.statRow}>
                <span>Environment Specs</span>
                <span className={styles.statValue}>
                  11x11 Arena (3 ruins)
                </span>
              </div>
            </div>

            {isSubmitted && (
              <div style={{ background: 'rgba(29, 78, 216, 0.08)', border: '2.5px solid var(--charcoal-dark)', padding: '6px', borderRadius: '8px' }}>
                <span style={{ color: 'var(--charcoal-dark)', fontWeight: 'bold', fontSize: '0.8rem' }}>
                  Match logged in record archives
                </span>
              </div>
            )}
            
            {/* Bottom Button Actions */}
            <div className={styles.victoryButtons}>
              <button onClick={startRealGame} className={`${styles.victoryBtn} ${styles.rematchBtn}`}>
                Rematch
              </button>
              <button 
                onClick={() => {
                  setGameState('LOBBY');
                  SoundFX.playSelect();
                }} 
                className={`${styles.victoryBtn} ${styles.exitBtn}`}
              >
                Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
