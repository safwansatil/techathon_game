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
          <span className={`${styles.gameTag} ${styles.bouncebotTag}`}>CO-OP / LEVEL PLAY</span>
          <h2 className={`${styles.gameTitle} ${styles.bouncebotTitle}`}>bouncebot</h2>
          <p className={styles.gameDesc}>
            Double player co-op. Player 1 steers horizontally (A & D), Player 2 flies vertically (J & L). 
            Navigate spikes, springs, checkpoints, and portals. Instant respawns mean the challenge never stops!
          </p>
          <div className={`${styles.visualPlaceholder} ${styles.bouncebotVisual}`}>
            <div className={styles.droneGraphic} />
          </div>
          <div className={`${styles.launchButton} ${styles.bouncebotBtn}`}>
            Ready to Bounce?
          </div>
        </Link>

        {/* Game 2 Card: wallbot */}
        <Link 
          href="/wallbot" 
          className={`${styles.card} ${styles.wallbotCard}`}
          onMouseEnter={() => SoundFX.playHover()}
          onClick={() => SoundFX.playSelect()}
        >
          <div className={styles.cardGlow} />
          <span className={`${styles.gameTag} ${styles.wallbotTag}`}>2P VS / STRATEGY</span>
          <h2 className={`${styles.gameTitle} ${styles.wallbotTitle}`}>WallBot</h2>
          <p className={styles.gameDesc}>
            Turn-based strategy board. Command your chibi Mars Rover across a 9x9 grid. Move 1 step in any of the 8 directions 
            or build a laser barrier wall to block your opponent. First to cross wins!
          </p>
          <div className={`${styles.visualPlaceholder} ${styles.wallbotVisual}`}>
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
          <div className={`${styles.launchButton} ${styles.wallbotBtn}`}>
            Enter Board Arena
          </div>
        </Link>

        {/* Game 3 Card: mars */}
        <Link 
          href="/mars" 
          className={`${styles.card} ${styles.marsCard}`}
          onMouseEnter={() => SoundFX.playHover()}
          onClick={() => SoundFX.playSelect()}
        >
          <div className={styles.cardGlow} />
          <span className={`${styles.gameTag} ${styles.marsTag}`}>2V2 / PAINT CHAOS</span>
          <h2 className={`${styles.gameTitle} ${styles.marsTitle}`}>Mars Trials</h2>
          <p className={styles.gameDesc}>
            2v2 territory control. Team Rover (WASD / 8546) vs Team Drone (TFGH / 123.). Drive over cells to paint them in your 
            team's color. Bump opponents to stun them for 0.8s! Paint the most terrain to win.
          </p>
          <div className={`${styles.visualPlaceholder} ${styles.marsVisual}`}>
            <div className={styles.marsSticker} />
          </div>
          <div className={`${styles.launchButton} ${styles.marsBtn}`}>
            Claim Territory
          </div>
        </Link>

        {/* Game 4 Card: snake */}
        <Link 
          href="/snake" 
          className={`${styles.card} ${styles.snakeCard}`}
          onMouseEnter={() => SoundFX.playHover()}
          onClick={() => SoundFX.playSelect()}
        >
          <div className={styles.cardGlow} />
          <span className={`${styles.gameTag} ${styles.snakeTag}`}>2P-3P / ARCADE CABINET</span>
          <h2 className={`${styles.gameTitle} ${styles.snakeTitle}`}>Snake Arena</h2>
          <p className={styles.gameDesc}>
            Phantom mode snake battle. 2 to 3 players (Arrows / WASD / IJKL) grow their trails. Wrapping edges is non-lethal, 
            but head-to-body bumps explode you for -3 points. Grab Gold and Hyper items!
          </p>
          <div className={`${styles.visualPlaceholder} ${styles.snakeVisual}`}>
            <div className={styles.snakeSticker} />
          </div>
          <div className={`${styles.launchButton} ${styles.snakeBtn}`}>
            Insert Coin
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
