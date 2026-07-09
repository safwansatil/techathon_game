'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import SoundFX from '@/utils/audio';

export default function AudioToggle() {
  const [isMuted, setIsMuted] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    // Read initial state
    setIsMuted(SoundFX.isMuted());
  }, []);

  const toggleMute = () => {
    const nextMute = !isMuted;
    SoundFX.setMuted(nextMute);
    setIsMuted(nextMute);

    // Play a confirmation beep if unmuted
    if (!nextMute) {
      // Small timeout to allow AudioContext to resume
      setTimeout(() => {
        SoundFX.playHover();
      }, 50);
    }
  };

  if (pathname === '/leaderboard') {
    return null;
  }

  return (
    <button
      onClick={toggleMute}
      className="audio-toggle-btn"
      title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
      style={{
        outline: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {isMuted ? (
        // Speaker Off Icon
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <line x1="22" y1="9" x2="16" y2="15" />
          <line x1="16" y1="9" x2="22" y2="15" />
        </svg>
      ) : (
        // Speaker On Icon
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" />
        </svg>
      )}
    </button>
  );
}
