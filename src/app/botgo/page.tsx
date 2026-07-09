'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import styles from '@/styles/botgo.module.css';
import SoundFX from '@/utils/audio';

// Type definitions
interface Position {
  x: number; // Column index (0-based)
  y: number; // Row index (0-based)
}

interface Wall {
  x: number;
  y: number;
  placedBy: 'P1' | 'P2';
}

export default function BotGoGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<'SANDBOX' | 'PLAYING' | 'FINISHED'>('SANDBOX');
  
  // Game states
  const [turn, setTurn] = useState<'P1' | 'P2'>('P1');
  const [p1Walls, setP1Walls] = useState(8);
  const [p2Walls, setP2Walls] = useState(8);
  const [turnsCount, setTurnsCount] = useState(0);
  const [winner, setWinner] = useState<'P1' | 'P2' | null>(null);

  // Name inputs in lobby
  const [p1Name, setP1Name] = useState('');
  const [p2Name, setP2Name] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Active interaction mode: 'MOVE' (to step) or 'WALL' (to build barricade)
  const [actionMode, setActionMode] = useState<'MOVE' | 'WALL'>('MOVE');

  // References to keep game loop fast and synchronous
  const boardSize = useRef(9);
  const p1Pos = useRef<Position>({ x: 0, y: 4 });
  const p2Pos = useRef<Position>({ x: 8, y: 4 });
  const walls = useRef<Wall[]>([]);
  
  // Mouse coordinates & interactions
  const mousePos = useRef({ x: -1, y: -1 });
  const canvasHoveredCell = useRef<Position | null>(null);
  const lastHoveredCell = useRef<Position | null>(null);
  const errorMessage = useRef<string | null>(null);
  const errorTimer = useRef(0);
  const boardShake = useRef(0);

  // Canvas details
  const CANVAS_WIDTH = 800;
  const CANVAS_HEIGHT = 600;
  const cellSize = useRef(55);
  const startX = useRef(0);
  const startY = useRef(0);

  // Configure Board Dimensions
  const initBoard = (isSandbox: boolean) => {
    boardSize.current = isSandbox ? 4 : 9;
    cellSize.current = isSandbox ? 85 : 55;
    
    startX.current = (CANVAS_WIDTH - boardSize.current * cellSize.current) / 2;
    startY.current = (CANVAS_HEIGHT - boardSize.current * cellSize.current) / 2;

    if (isSandbox) {
      p1Pos.current = { x: 0, y: 1 };
      p2Pos.current = { x: 3, y: 2 };
      setP1Walls(99);
      setP2Walls(99);
    } else {
      p1Pos.current = { x: 0, y: 4 };
      p2Pos.current = { x: 8, y: 4 };
      setP1Walls(8);
      setP2Walls(8);
    }

    walls.current = [];
    setTurn('P1');
    setTurnsCount(0);
    setWinner(null);
    setIsSubmitted(false);
    setActionMode('MOVE');
  };

  const startRealGame = () => {
    if (!p1Name.trim() || !p2Name.trim()) return;

    setGameState('PLAYING');
    initBoard(false);
    SoundFX.playSelect();
  };

  // BFS Path Finder to verify path existence
  const hasValidPath = (start: Position, targetCol: number, tempWalls: Wall[]) => {
    const queue: Position[] = [start];
    const visited = new Set<string>();
    visited.add(`${start.x},${start.y}`);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (curr.x === targetCol) {
        return true;
      }

      // Check all 8 adjacent tiles
      const directions = [
        { dx: -1, dy: -1 }, { dx: 0, dy: -1 }, { dx: 1, dy: -1 },
        { dx: -1, dy: 0 },                    { dx: 1, dy: 0 },
        { dx: -1, dy: 1 },  { dx: 0, dy: 1 },  { dx: 1, dy: 1 }
      ];

      for (const dir of directions) {
        const nx = curr.x + dir.dx;
        const ny = curr.y + dir.dy;
        const key = `${nx},${ny}`;

        if (nx >= 0 && nx < boardSize.current && ny >= 0 && ny < boardSize.current) {
          if (!visited.has(key)) {
            const isBlockedByWall = tempWalls.some(w => w.x === nx && w.y === ny);
            if (!isBlockedByWall) {
              visited.add(key);
              queue.push({ x: nx, y: ny });
            }
          }
        }
      }
    }

    return false;
  };

  // Trigger error feedback
  const triggerError = (msg: string) => {
    errorMessage.current = msg;
    errorTimer.current = 100;
    boardShake.current = 12;
    SoundFX.playError();
  };

  // Handle Board Click
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (winner || !canvasHoveredCell.current) return;

    const cell = canvasHoveredCell.current;
    const activePos = turn === 'P1' ? p1Pos.current : p2Pos.current;
    const enemyPos = turn === 'P1' ? p2Pos.current : p1Pos.current;

    // Check if clicked cell is player's current cell
    if (cell.x === activePos.x && cell.y === activePos.y) return;

    // 1. MOVE MODE ACTIVE
    if (actionMode === 'MOVE') {
      const dx = Math.abs(cell.x - activePos.x);
      const dy = Math.abs(cell.y - activePos.y);

      // Must be adjacent (8-way movement)
      if (dx > 1 || dy > 1) {
        triggerError("MOVE LIMITED TO 8 ADJACENT TILES!");
        return;
      }

      // Check if wall blocks it
      const isWall = walls.current.some(w => w.x === cell.x && w.y === cell.y);
      if (isWall) {
        triggerError("CANNOT WALK THROUGH LASER WALLS!");
        return;
      }

      // Check if tile is occupied by other player
      if (cell.x === enemyPos.x && cell.y === enemyPos.y) {
        triggerError("ENEMY ROVER IS OCCUPYING THIS CELL!");
        return;
      }

      // Valid move! Commit position change.
      if (turn === 'P1') {
        p1Pos.current = cell;
      } else {
        p2Pos.current = cell;
      }

      SoundFX.playSelect();
      checkWinCondition();
      endTurn();
    } 
    // 2. WALL PLACEMENT MODE ACTIVE
    else {
      // Check if player has remaining walls
      const remainingWalls = turn === 'P1' ? p1Walls : p2Walls;
      if (remainingWalls <= 0) {
        triggerError("NO LASER WALL BATTERIES REMAINING!");
        return;
      }

      // Check if clicked tile is occupied by a wall already
      const isWall = walls.current.some(w => w.x === cell.x && w.y === cell.y);
      if (isWall) {
        triggerError("TILE ALREADY BLOCKED BY A BARRIER!");
        return;
      }

      // Check if clicked tile is occupied by either player
      if ((cell.x === p1Pos.current.x && cell.y === p1Pos.current.y) || 
          (cell.x === p2Pos.current.x && cell.y === p2Pos.current.y)) {
        triggerError("CANNOT BUILD ON TOP OF A ROVER!");
        return;
      }

      // Run BFS safety validation: Placed wall shouldn't trap any player
      const tempWalls = [...walls.current, { x: cell.x, y: cell.y, placedBy: turn }];
      
      const p1TargetCol = boardSize.current - 1;
      const p2TargetCol = 0;

      const p1HasPath = hasValidPath(p1Pos.current, p1TargetCol, tempWalls);
      const p2HasPath = hasValidPath(p2Pos.current, p2TargetCol, tempWalls);

      if (!p1HasPath || !p2HasPath) {
        triggerError("BLOCKED! PATH TO OPPOSITE SIDE REQUIRED.");
        return;
      }

      // Valid wall placement! Commit.
      walls.current.push({ x: cell.x, y: cell.y, placedBy: turn });
      SoundFX.playLaser();
      
      if (turn === 'P1') {
        setP1Walls(p1Walls - 1);
      } else {
        setP2Walls(p2Walls - 1);
      }

      // Auto toggle back to MOVE mode after placing a wall (convenience)
      setActionMode('MOVE');
      endTurn();
    }
  };

  // Right click on canvas toggles Action Mode (Convenience)
  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (winner) return;
    setActionMode(actionMode === 'MOVE' ? 'WALL' : 'MOVE');
    SoundFX.playHover();
  };

  const endTurn = () => {
    setTurnsCount(turnsCount + 1);
    setTurn(turn === 'P1' ? 'P2' : 'P1');
  };

  const checkWinCondition = () => {
    const targetColP1 = boardSize.current - 1;
    const targetColP2 = 0;

    if (p1Pos.current.x === targetColP1) {
      SoundFX.playReward();
      setWinner('P1');
      handleGameWin('P1');
    } else if (p2Pos.current.x === targetColP2) {
      SoundFX.playReward();
      setWinner('P2');
      handleGameWin('P2');
    }
  };

  // Track Mouse Hover Position with dynamic scaling fix
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    
    // SCALE COORDINATES FIX: Multiply offset by ratio of internal canvas size vs screen element bounding size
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
        // Soft click feedback on hover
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

  // Initialize board once on mount
  useEffect(() => {
    initBoard(true);
  }, []);

  // Keep canvas resolution matching the browser viewport at all times
  useEffect(() => {
    const syncSize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width  = window.innerWidth;
      canvas.height = window.innerHeight;
      // Recalculate board centering whenever the viewport changes
      startX.current = (canvas.width  - boardSize.current * cellSize.current) / 2;
      startY.current = (canvas.height - boardSize.current * cellSize.current) / 2;
    };
    syncSize();
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, []);

  // Board Game Canvas loop and rendering
  useEffect(() => {
    let animationFrameId: number;

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      ctx.save();
      if (boardShake.current > 0) {
        const sx = (Math.random() - 0.5) * boardShake.current;
        const sy = (Math.random() - 0.5) * boardShake.current;
        ctx.translate(sx, sy);
        boardShake.current -= 0.6;
      }

      // --- Draw Pastel Sky Background ---
      const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
      bgGrad.addColorStop(0, '#c8dbf0'); // Lavender blue top
      bgGrad.addColorStop(0.6, '#d8eaf7'); // Soft sky blue
      bgGrad.addColorStop(1, '#e8f3fc'); // Near-white bottom
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Fluffy clouds in background
      const drawBgCloud = (cx: number, cy: number, r: number) => {
        ctx.save();
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx,      cy,     r,       0, Math.PI * 2);
        ctx.arc(cx + r * 1.1, cy - r * 0.3, r * 1.3, 0, Math.PI * 2);
        ctx.arc(cx + r * 2.5, cy,     r * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawBgCloud(60,  80,  22);
      drawBgCloud(580, 55,  18);
      drawBgCloud(350, 110, 20);

      // --- Draw Board Grid ---
      ctx.save();
      ctx.translate(startX.current, startY.current);

      const boardWidth = boardSize.current * cellSize.current;

      ctx.strokeStyle = 'var(--border-comic)';
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, boardWidth, boardWidth);

      // Draw Grid Cells
      for (let c = 0; c < boardSize.current; c++) {
        for (let r = 0; r < boardSize.current; r++) {
          const cx = c * cellSize.current;
          const cy = r * cellSize.current;

          // Alternate white and cream panels
          ctx.fillStyle = (c + r) % 2 === 0 ? '#ffffff' : '#fffbeb';
          ctx.fillRect(cx, cy, cellSize.current, cellSize.current);

          ctx.strokeStyle = 'var(--border-comic)';
          ctx.lineWidth = 3.5;
          ctx.strokeRect(cx, cy, cellSize.current, cellSize.current);

          // Rivet dots on cell corners
          ctx.fillStyle = 'var(--border-comic)';
          ctx.fillRect(cx + 2, cy + 2, 2.5, 2.5);
          ctx.fillRect(cx + cellSize.current - 5, cy + 2, 2.5, 2.5);
          ctx.fillRect(cx + 2, cy + cellSize.current - 5, 2.5, 2.5);
          ctx.fillRect(cx + cellSize.current - 5, cy + cellSize.current - 5, 2.5, 2.5);

          if (gameState === 'PLAYING') {
            if (c === boardSize.current - 1) {
              ctx.fillStyle = 'rgba(126, 207, 181, 0.12)'; // Mint green goal side
              ctx.fillRect(cx, cy, cellSize.current, cellSize.current);
            } else if (c === 0) {
              ctx.fillStyle = 'rgba(135, 192, 232, 0.12)'; // Sky blue start side
              ctx.fillRect(cx, cy, cellSize.current, cellSize.current);
            }
          }
        }
      }

      // Draw corner rivets on board
      ctx.fillStyle = '#a4b0be';
      ctx.strokeStyle = 'var(--border-comic)';
      ctx.lineWidth = 3;
      const boltOffset = 8;
      const bolts = [
        { x: boltOffset, y: boltOffset },
        { x: boardWidth - boltOffset, y: boltOffset },
        { x: boltOffset, y: boardWidth - boltOffset },
        { x: boardWidth - boltOffset, y: boardWidth - boltOffset }
      ];
      bolts.forEach(bolt => {
        ctx.beginPath();
        ctx.arc(bolt.x, bolt.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      const activePos = turn === 'P1' ? p1Pos.current : p2Pos.current;

      // --- Draw Mode-Specific Hover & Cell Highlights ---
      if (!winner) {
        if (actionMode === 'MOVE') {
          // Highlight adjacent cells
          for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
              if (dx === 0 && dy === 0) continue;
              
              const targetX = activePos.x + dx;
              const targetY = activePos.y + dy;

              if (targetX >= 0 && targetX < boardSize.current && targetY >= 0 && targetY < boardSize.current) {
                const isBlockedByWall = walls.current.some(w => w.x === targetX && w.y === targetY);
                const otherPos = turn === 'P1' ? p2Pos.current : p1Pos.current;
                const isBlockedByPlayer = targetX === otherPos.x && targetY === otherPos.y;

                if (!isBlockedByWall && !isBlockedByPlayer) {
                  const cx = targetX * cellSize.current + cellSize.current / 2;
                  const cy = targetY * cellSize.current + cellSize.current / 2;

                  ctx.beginPath();
                  ctx.arc(cx, cy, cellSize.current * 0.16, 0, Math.PI * 2);
                  ctx.fillStyle = turn === 'P1' ? 'rgba(126, 207, 181, 0.55)' : 'rgba(135, 192, 232, 0.55)';
                  ctx.fill();
                  ctx.strokeStyle = 'var(--border-comic)';
                  ctx.lineWidth = 3.0;
                  ctx.stroke();
                }
              }
            }
          }

          // Green hover highlight on adjacent tile
          if (canvasHoveredCell.current) {
            const cell = canvasHoveredCell.current;
            const dx = Math.abs(cell.x - activePos.x);
            const dy = Math.abs(cell.y - activePos.y);
            if (dx <= 1 && dy <= 1 && !(cell.x === activePos.x && cell.y === activePos.y)) {
              ctx.strokeStyle = '#2ed573';
              ctx.lineWidth = 4;
              ctx.strokeRect(cell.x * cellSize.current + 2, cell.y * cellSize.current + 2, cellSize.current - 4, cellSize.current - 4);
            }
          }
        } 
        else if (actionMode === 'WALL') {
          // Orange outline & translucent laser ghost on hover
          if (canvasHoveredCell.current) {
            const cell = canvasHoveredCell.current;
            const isOccupiedWall = walls.current.some(w => w.x === cell.x && w.y === cell.y);
            const isOccupiedP1 = cell.x === p1Pos.current.x && cell.y === p1Pos.current.y;
            const isOccupiedP2 = cell.x === p2Pos.current.x && cell.y === p2Pos.current.y;

            if (!isOccupiedWall && !isOccupiedP1 && !isOccupiedP2) {
              const cx = cell.x * cellSize.current;
              const cy = cell.y * cellSize.current;
              
              ctx.strokeStyle = '#ffa502';
              ctx.lineWidth = 4;
              ctx.strokeRect(cx + 2, cy + 2, cellSize.current - 4, cellSize.current - 4);
              
              ctx.fillStyle = turn === 'P1' ? 'rgba(126, 207, 181, 0.25)' : 'rgba(135, 192, 232, 0.25)';
              ctx.fillRect(cx + 4, cy + 4, cellSize.current - 8, cellSize.current - 8);
            }
          }
        }
      }

      // --- Draw Placed Walls (Glowing Pulsating Laser Barriers in Comic Theme) ---
      walls.current.forEach(w => {
        const cx = w.x * cellSize.current;
        const cy = w.y * cellSize.current;

        // Outer glow tint
        ctx.fillStyle = w.placedBy === 'P1' ? 'rgba(126, 207, 181, 0.2)' : 'rgba(135, 192, 232, 0.2)';
        ctx.fillRect(cx + 4, cy + 4, cellSize.current - 8, cellSize.current - 8);

        ctx.fillStyle = 'white';
        ctx.fillRect(cx + 8, cy + 8, cellSize.current - 16, cellSize.current - 16);
        ctx.strokeStyle = 'var(--border-comic)';
        ctx.lineWidth = 4;
        ctx.strokeRect(cx + 8, cy + 8, cellSize.current - 16, cellSize.current - 16);

        // Core fill (mint green or sky blue)
        ctx.fillStyle = w.placedBy === 'P1' ? '#7ecfb5' : '#87c0e8';
        ctx.fillRect(cx + 12, cy + 12, cellSize.current - 24, cellSize.current - 24);
        ctx.strokeRect(cx + 12, cy + 12, cellSize.current - 24, cellSize.current - 24);

        ctx.strokeStyle = w.placedBy === 'P1' ? '#a0dfc8' : '#b3d4f0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + 16, cy + 16); ctx.lineTo(cx + cellSize.current - 16, cy + cellSize.current - 16);
        ctx.moveTo(cx + cellSize.current - 16, cy + 16); ctx.lineTo(cx + 16, cy + cellSize.current - 16);
        ctx.stroke();

        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(cx + cellSize.current / 2, cy + cellSize.current / 2, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'var(--border-comic)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });

      // --- Draw Chibi Rovers ---
      // Perseverance (P1 Mint Green Chibi Tank Rover)
      const drawP1Rover = (x: number, y: number) => {
        const cx = x * cellSize.current + cellSize.current / 2;
        const cy = y * cellSize.current + cellSize.current / 2;
        const size = cellSize.current * 0.72;

        ctx.save();
        ctx.translate(cx, cy);

        // Active Player highlight halo
        if (turn === 'P1' && !winner) {
          ctx.strokeStyle = 'rgba(126, 207, 181, 0.45)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, size * 0.8 + Math.sin(Date.now() / 150) * 3, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Treads/Base
        ctx.fillStyle = '#2d3436';
        ctx.fillRect(-size / 2 - 4, -size / 3 + 2, 4, size * 0.5);
        ctx.strokeRect(-size / 2 - 4, -size / 3 + 2, 4, size * 0.5);
        ctx.fillRect(size / 2, -size / 3 + 2, 4, size * 0.5);
        ctx.strokeRect(size / 2, -size / 3 + 2, 4, size * 0.5);

        // Main body (pastel mint green)
        ctx.fillStyle = '#7ecfb5';
        ctx.strokeStyle = 'var(--border-comic)';
        ctx.lineWidth = 4;
        ctx.fillRect(-size / 2, -size / 3, size, size * 0.65);
        ctx.strokeRect(-size / 2, -size / 3, size, size * 0.65);

        // Top panel highlight
        ctx.fillStyle = '#a0dfc8';
        ctx.fillRect(-size / 2 + 3, -size / 3 + 3, size - 6, 5);

        // Camera mast
        ctx.fillStyle = 'var(--border-comic)';
        ctx.fillRect(-3, -size / 2 - 2, 6, size / 2 + 4);
        ctx.strokeRect(-3, -size / 2 - 2, 6, size / 2 + 4);
        // Camera head
        ctx.fillStyle = '#4a6888';
        ctx.fillRect(-6, -size / 2 - 8, 12, 8);
        ctx.strokeRect(-6, -size / 2 - 8, 12, 8);
        // Camera lens
        ctx.fillStyle = '#1a2a3a';
        ctx.beginPath();
        ctx.arc(0, -size / 2 - 4, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#14171d';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Wheels
        ctx.fillStyle = '#1e222b';
        const wheelY = size * 0.35;
        const wheelR = size * 0.16;
        ctx.beginPath();
        ctx.arc(-size * 0.3, wheelY, wheelR, 0, Math.PI * 2);
        ctx.arc(0, wheelY, wheelR, 0, Math.PI * 2);
        ctx.arc(size * 0.3, wheelY, wheelR, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = 'var(--border-comic)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(-size * 0.3, wheelY, wheelR, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, wheelY, wheelR, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.arc(size * 0.3, wheelY, wheelR, 0, Math.PI * 2); ctx.stroke();
        // Hub details
        ctx.fillStyle = '#4a6888';
        ctx.beginPath();
        ctx.arc(-size * 0.3, wheelY, wheelR * 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.arc(0, wheelY, wheelR * 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.arc(size * 0.3, wheelY, wheelR * 0.4, 0, Math.PI * 2); ctx.fill();

        ctx.restore();
      };

      // Curiosity (P2 Pastel Sky Blue Chibi Hover Rover)
      const drawP2Rover = (x: number, y: number) => {
        const cx = x * cellSize.current + cellSize.current / 2;
        const cy = y * cellSize.current + cellSize.current / 2;
        const size = cellSize.current * 0.72;

        ctx.save();
        ctx.translate(cx, cy);

        // Active Player highlight halo
        if (turn === 'P2' && !winner) {
          ctx.strokeStyle = 'rgba(135, 192, 232, 0.45)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, size * 0.8 + Math.sin(Date.now() / 150) * 3, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Hover pad base
        ctx.fillStyle = '#2d3436';
        ctx.fillRect(-size / 2 - 2, size * 0.2, size + 4, size * 0.2);
        ctx.strokeRect(-size / 2 - 2, size * 0.2, size + 4, size * 0.2);

        // Spherical capsule body (sky blue)
        ctx.fillStyle = '#87c0e8';
        ctx.strokeStyle = 'var(--border-comic)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Body highlight
        ctx.fillStyle = '#b3d4f0';
        ctx.beginPath();
        ctx.arc(-size * 0.1, -size * 0.1, size * 0.2, 0, Math.PI * 2);
        ctx.fill();

        // Glass bubble canopy
        ctx.fillStyle = '#d8eaf7';
        ctx.beginPath();
        ctx.arc(0, -size * 0.08, size * 0.25, Math.PI, 0);
        ctx.fill();
        ctx.stroke();

        // Cute smiling face visor
        ctx.fillStyle = 'var(--border-comic)';
        ctx.beginPath();
        ctx.arc(-4, -size * 0.08, 1.5, 0, Math.PI * 2);
        ctx.arc(4, -size * 0.08, 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'var(--border-comic)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, -size * 0.06, 2, 0, Math.PI);
        ctx.stroke();

        // Whippy Antenna with camera mast
        ctx.strokeStyle = 'var(--border-comic)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(size * 0.2, -size * 0.35);
        ctx.quadraticCurveTo(size * 0.35, -size * 0.48, size * 0.35, -size * 0.6);
        ctx.stroke();
        // Antenna tip (pastel yellow, no pink)
        ctx.fillStyle = '#f9e076';
        ctx.beginPath();
        ctx.arc(size * 0.35, -size * 0.6, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Wheels
        ctx.fillStyle = '#1e222b';
        const wheelY = size * 0.42;
        const wheelR = size * 0.14;
        ctx.beginPath();
        ctx.arc(-size * 0.28, wheelY, wheelR, 0, Math.PI * 2);
        ctx.arc(size * 0.28, wheelY, wheelR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'var(--border-comic)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(-size * 0.28, wheelY, wheelR, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.arc(size * 0.28, wheelY, wheelR, 0, Math.PI * 2); ctx.stroke();
        // Hubs
        ctx.fillStyle = '#4a6888';
        ctx.beginPath();
        ctx.arc(-size * 0.28, wheelY, wheelR * 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.arc(size * 0.28, wheelY, wheelR * 0.4, 0, Math.PI * 2); ctx.fill();

        ctx.restore();
      };

      drawP1Rover(p1Pos.current.x, p1Pos.current.y);
      drawP2Rover(p2Pos.current.x, p2Pos.current.y);

      ctx.restore();

      // --- Draw Alert / Error Overlay ---
      if (errorMessage.current) {
        ctx.font = 'bold 16px "Arial Rounded MT Bold", Ubuntu, sans-serif';
        const textWidth = ctx.measureText(errorMessage.current).width;
        
        ctx.fillStyle = '#e8f3fc';
        ctx.fillRect((CANVAS_WIDTH - textWidth - 40) / 2, 40, textWidth + 40, 45);
        ctx.strokeStyle = 'var(--border-comic)';
        ctx.lineWidth = 4;
        ctx.strokeRect((CANVAS_WIDTH - textWidth - 40) / 2, 40, textWidth + 40, 45);

        ctx.fillStyle = 'var(--border-comic)';
        ctx.fillText(errorMessage.current, (CANVAS_WIDTH - textWidth) / 2, 68);

        errorTimer.current -= 1;
        if (errorTimer.current <= 0) {
          errorMessage.current = null;
        }
      }


      if (gameState === 'SANDBOX') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.fillRect(10, 30, 240, 80);
        ctx.strokeStyle = 'var(--border-comic)';
        ctx.lineWidth = 3;
        ctx.strokeRect(10, 30, 240, 80);

        ctx.fillStyle = 'var(--border-comic)';
        ctx.font = '9px var(--font-pixel)';
        ctx.fillText("SANDBOX TESTING BOARD", 20, 50);
        ctx.font = '9px var(--font-cartoon)';
        ctx.fillStyle = 'var(--border-comic)';
        ctx.fillText("Move: Click adjacent 8 tiles (green outline)", 20, 75);
        ctx.fillText("Block: Click empty tiles to build walls", 20, 95);
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [gameState, turn, winner, p1Walls, p2Walls, actionMode]);

  // Handle Game Win Auto submission
  const handleGameWin = async (victor: 'P1' | 'P2') => {
    SoundFX.playSuccess();
    setGameState('FINISHED');

    const winnerName = victor === 'P1' ? p1Name : p2Name;
    const loserName = victor === 'P1' ? p2Name : p1Name;

    try {
      const response = await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          game: 'botgo',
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
      <Link href="/" className={styles.backBtn} onClick={() => SoundFX.playSelect()}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
        <span>Back to Hub</span>
      </Link>

      <div className={styles.gameWrapper}>
        <div className={styles.titleArea}>
          <h1 className={`${styles.gameTitle} text-pop`}>botGo</h1>
          <div className={styles.gameSubtitle}>Turn-Based Chibi Board</div>
        </div>

        {/* Dashboard HUD */}
        <div className={styles.dashboard}>
          {/* Player 1 State */}
          <div className={`${styles.playerState} ${styles.playerOneState}`}>
            <span className={styles.playerName} style={{ color: '#4db89a' }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#7ecfb5', border: '2px solid var(--border-comic)' }} />
              {p1Name || 'PERSEVERANCE'}
            </span>
            <div className={styles.wallsIndicator}>
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className={`${styles.wallBattery} ${i < p1Walls ? styles.p1BatteryActive : styles.batteryEmpty}`}
                />
              ))}
            </div>
          </div>

          {/* Turn status indicator */}
          <div className={`${styles.turnIndicator} ${turn === 'P1' ? styles.turnP1 : styles.turnP2}`}>
            {winner ? `WINNER: ${winner === 'P1' ? p1Name : p2Name}` : `${turn === 'P1' ? 'MINT' : 'BLUE'} TURN`}
          </div>

          {/* Player 2 State */}
          <div className={`${styles.playerState} ${styles.playerTwoState}`}>
            <span className={styles.playerName} style={{ color: '#3a7bbf' }}>
              {p2Name || 'CURIOSITY'}
              <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#87c0e8', border: '2px solid var(--border-comic)' }} />
            </span>
            <div className={styles.wallsIndicator}>
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className={`${styles.wallBattery} ${i < p2Walls ? styles.p2BatteryActive : styles.batteryEmpty}`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Action Toggle controls (MOVE vs PLACE WALL) to make wallgo extremely intuitive */}
        {gameState !== 'SANDBOX' && !winner && (
          <div style={{ display: 'flex', width: '100%', maxWidth: '800px', margin: '10px 0', gap: '20px', zIndex: 10 }}>
            <button
              onClick={() => { setActionMode('MOVE'); SoundFX.playHover(); }}
              style={{
                flex: 1,
                padding: '12px',
                borderRadius: '12px',
                fontFamily: 'var(--font-cartoon)',
                fontSize: '1rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                border: '4px solid var(--border-comic)',
                backgroundColor: actionMode === 'MOVE' ? (turn === 'P1' ? 'var(--robot-red)' : 'var(--robot-blue)') : 'white',
                color: actionMode === 'MOVE' ? '#fff' : 'var(--border-comic)',
                boxShadow: actionMode === 'MOVE' ? '4px 4px 0 var(--border-comic)' : '2px 2px 0 var(--border-comic)',
                transform: actionMode === 'MOVE' ? 'translate(2px, 2px)' : 'none',
                transition: 'all 0.1s ease'
              }}
            >
              🚀 [ MOVE ROVER ]
            </button>
            <button
              onClick={() => { setActionMode('WALL'); SoundFX.playHover(); }}
              style={{
                flex: 1,
                padding: '12px',
                borderRadius: '12px',
                fontFamily: 'var(--font-cartoon)',
                fontSize: '1rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                border: '4px solid var(--border-comic)',
                backgroundColor: actionMode === 'WALL' ? 'var(--comic-yellow)' : 'white',
                color: 'var(--border-comic)',
                boxShadow: actionMode === 'WALL' ? '4px 4px 0 var(--border-comic)' : '2px 2px 0 var(--border-comic)',
                transform: actionMode === 'WALL' ? 'translate(2px, 2px)' : 'none',
                transition: 'all 0.1s ease'
              }}
            >
              🧱 [ PLACE WALL ] ({turn === 'P1' ? p1Walls : p2Walls} Left)
            </button>
          </div>
        )}

        {/* Game Canvas Container */}
        <div className={styles.canvasContainer}>
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className={styles.canvas}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            onClick={handleCanvasClick}
            onContextMenu={handleContextMenu}
          />

          {/* Lobby Screen */}
          {gameState === 'SANDBOX' && (
            <div className={styles.overlay}>
              <h2 className={styles.overlayTitle}>ENTER ROVER PILOT NAMES</h2>
              
              <form 
                onSubmit={(e) => { e.preventDefault(); startRealGame(); }}
                className={styles.scoreForm}
                style={{ background: 'transparent', border: 'none', padding: 0, boxShadow: 'none', gap: '15px' }}
              >
                <div style={{ display: 'flex', gap: '20px', width: '100%', maxWidth: '600px' }}>
                  <div style={{ flex: 1, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '0.85rem', color: 'var(--robot-red)', fontWeight: 'bold' }}>RED ROVER DRIVER (P1):</label>
                    <input
                      type="text"
                      placeholder="RED PLAYER"
                      value={p1Name}
                      onChange={(e) => setP1Name(e.target.value.substring(0, 12).toUpperCase())}
                      className={styles.inputName}
                      required
                    />
                  </div>

                  <div style={{ flex: 1, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '0.85rem', color: 'var(--robot-blue)', fontWeight: 'bold' }}>BLUE ROVER DRIVER (P2):</label>
                    <input
                      type="text"
                      placeholder="BLUE PLAYER"
                      value={p2Name}
                      onChange={(e) => setP2Name(e.target.value.substring(0, 12).toUpperCase())}
                      className={styles.inputName}
                      required
                    />
                  </div>
                </div>

                <div className={styles.instructions} style={{ fontSize: '0.95rem', color: 'var(--border-comic)', margin: '10px 0', fontWeight: '600' }}>
                  Take turns moving your rover to target opposite zones. Toggle action modes in HUD or by **Right-Clicking** the board to select between Move and Build!
                </div>

                <button type="submit" className={styles.startButton} style={{ width: '100%', maxWidth: '300px' }}>
                  ENTER BOARD ARENA
                </button>
              </form>
            </div>
          )}

          {/* Game Over Score Submit Overlay */}
          {gameState === 'FINISHED' && (
            <div className={styles.overlay}>
              <div className={styles.scoreForm}>
                <h2 className={styles.overlayTitle} style={{ color: winner === 'P1' ? '#4db89a' : '#3a7bbf' }}>
                  {winner === 'P1' ? 'MINT ROVER WINS!' : 'BLUE ROVER WINS!'}
                </h2>
                <p style={{ color: 'var(--border-comic)', fontSize: '1.05rem', marginBottom: '10px', fontWeight: 'bold' }}>
                  Victory achieved by <span style={{ color: 'var(--comic-yellow-dark)', fontWeight: 'bold' }}>{winner === 'P1' ? p1Name : p2Name}</span>!
                </p>
                <p style={{ color: 'var(--border-comic)', fontSize: '0.95rem', fontWeight: 'bold' }}>
                  Concluded in <span style={{ color: '#3a7bbf' }}>{turnsCount} turns</span>.
                </p>

                {isSubmitted && (
                  <div style={{ background: 'rgba(255, 165, 2, 0.15)', border: '3px solid var(--comic-yellow-dark)', padding: '10px', borderRadius: '10px', margin: '10px 0' }}>
                    <span style={{ color: 'var(--border-comic)', fontWeight: 'bold', fontSize: '0.9rem' }}>
                      MATCH LOGGED TO STANDINGS
                    </span>
                  </div>
                )}
                
                <div style={{ display: 'flex', gap: '15px', justifyContent: 'center', marginTop: '15px' }}>
                  <button onClick={startRealGame} className={styles.startButton} style={{ fontSize: '0.85rem', padding: '10px 20px' }}>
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
