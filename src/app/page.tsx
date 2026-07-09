'use client';

import { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import styles from '@/styles/hub.module.css';
import SoundFX from '@/utils/audio';

const GAMES = [
  {
    id: 'bouncebot',
    title: 'bouncebot',
    tag: 'CO-OP FLYER',
    desc: '2P Co-Op. Navigate spikes and portal anomalies to fly your drone to safety.',
    href: '/bouncebot',
    btnText: 'Launch Flight',
    themeClass: styles.bouncebotCard,
    btnClass: styles.bouncebotBtn,
    tagClass: styles.bouncebotTag,
    visual: (
      <div className={styles.droneGraphic}>
        <div className={styles.droneRing} />
        <div className={styles.droneEye} />
        <div className={styles.droneAntenna} />
      </div>
    )
  },
  {
    id: 'wallbot',
    title: 'WallBot',
    tag: 'ROVER CHESS',
    desc: '1v1 Grid Duel. Drive your rover or deploy laser walls to block your rival.',
    href: '/wallbot',
    btnText: 'Enter Arena',
    themeClass: styles.wallbotCard,
    btnClass: styles.wallbotBtn,
    tagClass: styles.wallbotTag,
    visual: (
      <div className={styles.roverGraphic}>
        <div className={styles.roverCabin} />
        <div className={styles.roverWheels}>
          <div className={styles.roverWheel} />
          <div className={styles.roverWheel} />
        </div>
      </div>
    )
  },
  {
    id: 'mars',
    title: 'Mars Trials',
    tag: 'PAINT STUNNER',
    desc: '2v2 Arena Paint. Claim the terrain and bump rivals to stun them in paint chaos!',
    href: '/mars',
    btnText: 'Paint Terrain',
    themeClass: styles.marsCard,
    btnClass: styles.marsBtn,
    tagClass: styles.marsTag,
    visual: (
      <div className={styles.marsSticker}>
        <div className={styles.marsOrbitRing} />
        <div className={styles.marsStickerOverlay} />
      </div>
    )
  },
  {
    id: 'snake',
    title: 'Snake Arena',
    tag: 'ARCADE BATTLE',
    desc: '2P-3P Snake Duel. Grow your trail, evade collisions, and grab golden power-ups.',
    href: '/snake',
    btnText: 'Insert Coin',
    themeClass: styles.snakeCard,
    btnClass: styles.snakeBtn,
    tagClass: styles.snakeTag,
    visual: (
      <div className={styles.snakeVisualGroup}>
        <div className={styles.snakeSticker}>
          <div className={styles.snakeEyes} />
        </div>
        <div className={styles.spaceCrystal} />
      </div>
    )
  }
];

export default function Home() {
  const carouselRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const el = carouselRef.current;
    if (!el) return;

    const handleScroll = () => {
      const containerCenter = el.scrollLeft + el.clientWidth / 2;
      let minDistance = Infinity;
      let targetIndex = 0;

      const children = el.children;
      for (let i = 0; i < children.length; i++) {
        const child = children[i] as HTMLElement;
        const childCenter = child.offsetLeft + child.clientWidth / 2;
        const distance = Math.abs(containerCenter - childCenter);
        if (distance < minDistance) {
          minDistance = distance;
          targetIndex = i;
        }
      }
      setActiveIndex(targetIndex);
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => el.removeEventListener('scroll', handleScroll);
  }, []);

  const slide = (direction: 'left' | 'right') => {
    const el = carouselRef.current;
    if (!el) return;

    const children = el.children;
    let nextIndex = activeIndex;
    if (direction === 'left') {
      nextIndex = Math.max(0, activeIndex - 1);
    } else {
      nextIndex = Math.min(children.length - 1, activeIndex + 1);
    }

    const child = children[nextIndex] as HTMLElement;
    const containerCenter = el.clientWidth / 2;
    const targetScrollLeft = child.offsetLeft + child.clientWidth / 2 - containerCenter;

    el.scrollTo({
      left: targetScrollLeft,
      behavior: 'smooth'
    });
    
    SoundFX.playSelect();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        slide('left');
      } else if (e.key === 'ArrowRight') {
        slide('right');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex]);

  const getCardClassName = (idx: number) => {
    let classes = `${styles.card}`;
    if (idx === activeIndex) {
      classes += ` ${styles.activeCard}`;
    } else {
      classes += ` ${styles.inactiveCard}`;
      if (idx < activeIndex) {
        classes += ` ${styles.cardLeft}`;
      } else {
        classes += ` ${styles.cardRight}`;
      }
    }
    return classes;
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.logoTitleContainer}>
          <img src="/rs.jpeg" alt="Rover Summit Logo" className={styles.rsLogo} />
          <div className={styles.titleWrapper}>
            <h1 className={styles.title}>
              Techathon Nationals
              <br />
              & Rover Summit 2026
            </h1>
          </div>
        </div>
        <p className={styles.tagline}>
          Gear Up, Rover Commanders! Choose Your Arena and Dominate the Stage!
        </p>
      </header>

      <main className={styles.carouselWrapper}>
        <button 
          className={`${styles.navButton} ${styles.leftNav}`} 
          onClick={() => slide('left')}
          disabled={activeIndex === 0}
          onMouseEnter={() => SoundFX.playHover()}
          aria-label="Previous Game"
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>

        <div className={styles.carouselContainer} ref={carouselRef}>
          {GAMES.map((game, idx) => (
            <Link 
              key={game.id}
              href={game.href} 
              className={`${getCardClassName(idx)} ${game.themeClass}`}
              style={{ cursor: idx === activeIndex ? 'pointer' : 'default' }}
              onMouseEnter={() => SoundFX.playHover()}
              onClick={(e) => {
                if (idx !== activeIndex) {
                  e.preventDefault();
                  const el = carouselRef.current;
                  if (el) {
                    const child = el.children[idx] as HTMLElement;
                    const containerCenter = el.clientWidth / 2;
                    el.scrollTo({
                      left: child.offsetLeft + child.clientWidth / 2 - containerCenter,
                      behavior: 'smooth'
                    });
                    SoundFX.playSelect();
                  }
                } else {
                  SoundFX.playSelect();
                }
              }}
            >
              <div className={styles.cardGlow} />
              <div className={styles.diagonalStripeAccent} />
              
              <div className={styles.cardHeaderArea}>
                <span className={`${styles.gameTag} ${game.tagClass}`}>{game.tag}</span>
                <h2 className={styles.gameTitle}>{game.title}</h2>
              </div>
              
              <p className={styles.gameDesc}>{game.desc}</p>
              
              <div className={styles.visualContainer}>
                {game.visual}
              </div>
              
              <div className={`${styles.launchButton} ${game.btnClass}`}>
                {game.btnText}
              </div>
            </Link>
          ))}
        </div>

        <button 
          className={`${styles.navButton} ${styles.rightNav}`} 
          onClick={() => slide('right')}
          disabled={activeIndex === GAMES.length - 1}
          onMouseEnter={() => SoundFX.playHover()}
          aria-label="Next Game"
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </main>

      <div className={styles.carouselDots}>
        {GAMES.map((_, idx) => (
          <button
            key={idx}
            className={`${styles.dot} ${activeIndex === idx ? styles.activeDot : ''}`}
            onClick={() => {
              const el = carouselRef.current;
              if (el) {
                const child = el.children[idx] as HTMLElement;
                const containerCenter = el.clientWidth / 2;
                el.scrollTo({
                  left: child.offsetLeft + child.clientWidth / 2 - containerCenter,
                  behavior: 'smooth'
                });
                SoundFX.playSelect();
              }
            }}
            aria-label={`Go to game ${idx + 1}`}
          />
        ))}
      </div>

      <footer className={styles.footer}>
        <Link 
          href="/leaderboard" 
          target="_blank" 
          className={styles.leaderboardLink}
          onMouseEnter={() => SoundFX.playHover()}
          onClick={() => SoundFX.playSelect()}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
          </svg>
          <span>OPEN STANDINGS SCREEN</span>
        </Link>
      </footer>
    </div>
  );
}
