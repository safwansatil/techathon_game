'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import styles from '@/styles/leaderboard.module.css';
import SoundFX from '@/utils/audio';

interface BounceScore {
  name: string;
  time: number;
  deaths: number;
  timestamp: string;
}

interface BotGoScore {
  winnerName: string;
  loserName: string;
  turns: number;
  timestamp: string;
}

interface LeaderboardData {
  bouncebot: BounceScore[];
  botgo: BotGoScore[];
}

export default function LeaderboardPage() {
  const [data, setData] = useState<LeaderboardData>({ bouncebot: [], botgo: [] });
  const [loading, setLoading] = useState(true);

  const fetchScores = async () => {
    try {
      const response = await fetch('/api/scores');
      if (response.ok) {
        const scores = await response.json();
        setData(scores);
      }
    } catch (error) {
      console.error("Failed fetching leaderboard scores:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Initial fetch
    fetchScores();

    // Auto update every 5 seconds (long-polling)
    const interval = setInterval(fetchScores, 5000);

    return () => clearInterval(interval);
  }, []);

  const getRankStyle = (index: number) => {
    if (index === 0) return styles.rank1;
    if (index === 1) return styles.rank2;
    if (index === 2) return styles.rank3;
    return styles.rankOther;
  };

  const getRankBadge = (index: number) => {
    if (index === 0) return '🏆 1ST';
    if (index === 1) return '🥈 2ND';
    if (index === 2) return '🥉 3RD';
    return `${index + 1}TH`;
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={`${styles.title} text-pop`}>STANDINGS BOARD</h1>
        <div className={styles.subtitle}>
          <div className={styles.pulseDot} />
          <span>LIVE TRACKING MONITOR</span>
        </div>
      </header>

      <div className={styles.boardContainer}>
        {/* bouncebot Standings */}
        <div className={`${styles.column} ${styles.bouncebotCol}`}>
          <div className={styles.colHeader}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--border-comic)" strokeWidth="2.5">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
            </svg>
            <h2 className={`${styles.colTitle} ${styles.bounceTitle}`}>bouncebot</h2>
          </div>

          <div className={styles.tableHeader}>
            <span style={{ width: '80px' }}>Rank</span>
            <span style={{ flex: 1 }}>Players</span>
            <span style={{ width: '70px', textAlign: 'right' }}>Deaths</span>
            <span style={{ width: '70px', textAlign: 'right' }}>Time</span>
          </div>

          {loading && data.bouncebot.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px', color: 'var(--border-comic)', fontWeight: 'bold' }}>LOADING STANDINGS...</div>
          ) : data.bouncebot.length === 0 ? (
            <div className={styles.emptyState}>No missions completed yet. Be the first!</div>
          ) : (
            <div className={styles.tableList}>
              {data.bouncebot.map((score, index) => (
                <div key={index} className={styles.row}>
                  <span className={`${styles.rank} ${getRankStyle(index)}`}>
                    {getRankBadge(index)}
                  </span>
                  <span className={styles.playerName}>{score.name}</span>
                  <div className={styles.statsGrid}>
                    <span className={styles.statVal} style={{ color: 'var(--robot-red)' }}>{score.deaths}</span>
                    <span className={styles.statVal} style={{ color: 'var(--comic-blue-dark)' }}>{score.time.toFixed(2)}s</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* botGo Standings */}
        <div className={`${styles.column} ${styles.botgoCol}`}>
          <div className={styles.colHeader}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--border-comic)" strokeWidth="2.5">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
              <line x1="9" y1="3" x2="9" y2="21"/>
              <line x1="15" y1="3" x2="15" y2="21"/>
              <line x1="3" y1="9" x2="21" y2="9"/>
              <line x1="3" y1="15" x2="21" y2="15"/>
            </svg>
            <h2 className={`${styles.colTitle} ${styles.goTitle}`}>botGo</h2>
          </div>

          <div className={styles.tableHeader}>
            <span style={{ width: '80px' }}>Rank</span>
            <span style={{ flex: 1 }}>Winner VS Loser</span>
            <span style={{ width: '70px', textAlign: 'right' }}>Turns</span>
          </div>

          {loading && data.botgo.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px', color: 'var(--border-comic)', fontWeight: 'bold' }}>LOADING STANDINGS...</div>
          ) : data.botgo.length === 0 ? (
            <div className={styles.emptyState}>No battles concluded yet. Command your rovers!</div>
          ) : (
            <div className={styles.tableList}>
              {data.botgo.map((score, index) => (
                <div key={index} className={styles.row}>
                  <span className={`${styles.rank} ${getRankStyle(index)}`}>
                    {getRankBadge(index)}
                  </span>
                  <span className={styles.playerName}>
                    <span style={{ color: 'var(--robot-red)', fontWeight: 'bold' }}>{score.winnerName}</span>
                    <span style={{ color: 'var(--border-comic)', fontSize: '0.8rem', margin: '0 6px', fontWeight: 'bold' }}>DEF.</span>
                    <span style={{ color: '#4b5563', fontWeight: 'bold' }}>{score.loserName}</span>
                  </span>
                  <div className={styles.statsGrid}>
                    <span className={styles.statVal} style={{ color: 'var(--robot-blue)' }}>{score.turns}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <footer style={{ marginTop: '50px', zIndex: 10, display: 'flex', gap: '20px' }}>
        <Link 
          href="/" 
          className={styles.backBtn} 
          onMouseEnter={() => SoundFX.playHover()}
          onClick={() => SoundFX.playSelect()}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
          <span>Back to Hub</span>
        </Link>
      </footer>
    </div>
  );
}
