import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'data', 'leaderboard.json');

// Helper to read database
async function readDb() {
  try {
    const data = await fs.readFile(DB_PATH, 'utf-8');
    const parsed = JSON.parse(data);
    
    // Auto-migrate botgo entries to wallbot if present
    if (parsed.botgo && !parsed.wallbot) {
      parsed.wallbot = parsed.botgo;
      delete parsed.botgo;
    }
    
    return {
      bouncebot: parsed.bouncebot || [],
      wallbot: parsed.wallbot || [],
      mars: parsed.mars || [],
      snake: parsed.snake || []
    };
  } catch (error) {
    // If file doesn't exist, return empty template
    return { bouncebot: [], wallbot: [], mars: [], snake: [] };
  }
}

// Helper to write database atomically
async function writeDb(data: any) {
  const tempPath = `${DB_PATH}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  await fs.rename(tempPath, DB_PATH);
}

export async function GET() {
  const db = await readDb();
  
  // Sort listings:
  // bouncebot: lowest deaths first, then lowest time (faster)
  const sortedBounce = [...db.bouncebot].sort((a: any, b: any) => {
    if (a.deaths !== b.deaths) {
      return a.deaths - b.deaths;
    }
    return a.time - b.time;
  });

  // wallbot: lowest turns first
  const sortedWallBot = [...db.wallbot].sort((a: any, b: any) => {
    return a.turns - b.turns;
  });

  // mars: highest territory score first
  const sortedMars = [...db.mars].sort((a: any, b: any) => {
    return b.score - a.score;
  });

  // snake: highest battle score first
  const sortedSnake = [...db.snake].sort((a: any, b: any) => {
    return b.score - a.score;
  });

  return NextResponse.json({
    bouncebot: sortedBounce.slice(0, 50),
    wallbot: sortedWallBot.slice(0, 50),
    mars: sortedMars.slice(0, 50),
    snake: sortedSnake.slice(0, 50)
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { game } = body;

    const validGames = ['bouncebot', 'wallbot', 'mars', 'snake'];
    if (!game || !validGames.includes(game)) {
      return NextResponse.json({ error: 'Invalid game parameter' }, { status: 400 });
    }

    const db = await readDb();

    if (game === 'bouncebot') {
      const { name, time, deaths } = body;
      if (!name || typeof time !== 'number' || typeof deaths !== 'number') {
        return NextResponse.json({ error: 'Missing required bouncebot parameters' }, { status: 400 });
      }
      db.bouncebot.push({
        name: name.trim().toUpperCase(),
        time,
        deaths,
        timestamp: new Date().toISOString()
      });
    } 
    else if (game === 'wallbot') {
      const { winnerName, loserName, turns } = body;
      if (!winnerName || !loserName || typeof turns !== 'number') {
        return NextResponse.json({ error: 'Missing required wallbot parameters' }, { status: 400 });
      }
      db.wallbot.push({
        winnerName: winnerName.trim().toUpperCase(),
        loserName: loserName.trim().toUpperCase(),
        turns,
        timestamp: new Date().toISOString()
      });
    } 
    else if (game === 'mars') {
      const { winnerName, loserName, score } = body;
      if (!winnerName || !loserName || typeof score !== 'number') {
        return NextResponse.json({ error: 'Missing required mars parameters' }, { status: 400 });
      }
      db.mars.push({
        winnerName: winnerName.trim().toUpperCase(),
        loserName: loserName.trim().toUpperCase(),
        score, // Victory team final territory capture percentage (e.g. 54)
        timestamp: new Date().toISOString()
      });
    } 
    else if (game === 'snake') {
      const { winnerName, score } = body;
      if (!winnerName || typeof score !== 'number') {
        return NextResponse.json({ error: 'Missing required snake parameters' }, { status: 400 });
      }
      db.snake.push({
        winnerName: winnerName.trim().toUpperCase(),
        score, // Winner final score count (e.g. 18)
        timestamp: new Date().toISOString()
      });
    }

    await writeDb(db);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
