import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'data', 'leaderboard.json');

// Helper to read database
async function readDb() {
  try {
    const data = await fs.readFile(DB_PATH, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    // If file doesn't exist, return empty template
    return { bouncebot: [], botgo: [] };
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
  
  // Return sorted lists
  // bouncebot: lower deaths first, then lower time (faster)
  const sortedBounce = [...db.bouncebot].sort((a: any, b: any) => {
    if (a.deaths !== b.deaths) {
      return a.deaths - b.deaths;
    }
    return a.time - b.time;
  });

  // botgo: lower turns first
  const sortedBotGo = [...db.botgo].sort((a: any, b: any) => {
    return a.turns - b.turns;
  });

  return NextResponse.json({
    bouncebot: sortedBounce.slice(0, 50), // Return top 50
    botgo: sortedBotGo.slice(0, 50)
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { game } = body;

    if (!game || (game !== 'bouncebot' && game !== 'botgo')) {
      return NextResponse.json({ error: 'Invalid game parameter' }, { status: 400 });
    }

    const db = await readDb();

    if (game === 'bouncebot') {
      const { name, time, deaths } = body;
      if (!name || typeof time !== 'number' || typeof deaths !== 'number') {
        return NextResponse.json({ error: 'Missing required bouncebot parameters' }, { status: 400 });
      }

      // Add to list
      db.bouncebot.push({
        name: name.trim().toUpperCase(),
        time,
        deaths,
        timestamp: new Date().toISOString()
      });
    } else if (game === 'botgo') {
      const { winnerName, loserName, turns } = body;
      if (!winnerName || !loserName || typeof turns !== 'number') {
        return NextResponse.json({ error: 'Missing required botgo parameters' }, { status: 400 });
      }

      db.botgo.push({
        winnerName: winnerName.trim().toUpperCase(),
        loserName: loserName.trim().toUpperCase(),
        turns,
        timestamp: new Date().toISOString()
      });
    }

    await writeDb(db);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
