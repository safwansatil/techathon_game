'use client';

import Link from 'next/link';
import styles from '@/styles/hub.module.css';
import SoundFX from '@/utils/audio';

export default function Home() {
  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.subtitle} style={{ fontWeight: 'bold' }}>
          National Robotics Festival
        </div>
        <h1 className={`${styles.title} text-pop`}>techathon_games</h1>
        <p style={{ color: 'var(--border-comic)', fontWeight: 600, fontSize: '1.1rem', marginTop: '5px' }}>
          Welcome to the club fun corner. Select a game to play!
        </p>
      </header>

      <main className={styles.cardContainer}>
        {/* Game 1 Card: bouncebot */}
        <Link 
          href="/bouncebot" 
          className={`${styles.card} ${styles.bouncebotCard}`}
          onMouseEnter={() => SoundFX.playHover()}
          onClick={() => SoundFX.playSelect()}
        >
          <div className={styles.cardGlow} />
          <span className={`${styles.gameTag} ${styles.bouncebotTag}`}>CO-OP / RAGEBAIT</span>
          <h2 className={`${styles.gameTitle} ${styles.bouncebotTitle}`}>bouncebot</h2>
          <p className={styles.gameDesc}>
            Double player co-op. Player 1 steers horizontally (A & D), Player 2 controls vertical thrusters (8 & 2). 
            Fly through the level. Hit spikes or fall down to instantly restart. Watch out for fake platforms and troll traps!
          </p>
          <div className={`${styles.visualPlaceholder} ${styles.bouncebotVisual}`}>
            <div className={styles.droneGraphic} />
          </div>
          <div className={`${styles.launchButton} ${styles.bouncebotBtn}`}>
            Ready to Rage?
          </div>
        </Link>

        {/* Game 2 Card: botgo */}
        <Link 
          href="/botgo" 
          className={`${styles.card} ${styles.botgoCard}`}
          onMouseEnter={() => SoundFX.playHover()}
          onClick={() => SoundFX.playSelect()}
        >
          <div className={styles.cardGlow} />
          <span className={`${styles.gameTag} ${styles.botgoTag}`}>2P VS / STRATEGY</span>
          <h2 className={`${styles.gameTitle} ${styles.botgoTitle}`}>botGo</h2>
          <p className={styles.gameDesc}>
            A turn-based board game. Command your Mars Rover across the crater. On your turn, move in any of the 8 adjacent directions 
            or place a laser barrier wall to block your opponent. First to cross to the opponent's starting side wins!
          </p>
          <div className={`${styles.visualPlaceholder} ${styles.botgoVisual}`}>
            <div className={styles.roverGraphic}>
              <div className={styles.roverBody} />
              <div className={styles.roverMast} />
              <div className={styles.roverCamera} />
              <div className={styles.roverWheels}>
                <div className={styles.roverWheel} />
                <div className={styles.roverWheel} />
                <div className={styles.roverWheel} />
              </div>
            </div>
          </div>
          <div className={`${styles.launchButton} ${styles.botgoBtn}`}>
            Enter Board Arena
          </div>
        </Link>
      </main>

      <footer className={styles.footer}>
        <Link 
          href="/leaderboard" 
          target="_blank" 
          className={styles.leaderboardLink}
          onMouseEnter={() => SoundFX.playHover()}
          onClick={() => SoundFX.playSelect()}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
          </svg>
          <span>Open Standings Screen (Tablet)</span>
        </Link>
      </footer>
    </div>
  );
}
