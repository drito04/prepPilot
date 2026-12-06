import { useEffect, useState } from 'react';
import type { AptitudeAttempt } from '../api/aptitude';

export function useCodingCountdown(attempt: AptitudeAttempt | undefined) {
  const [tick, setTick] = useState<{ attempt: AptitudeAttempt; elapsed: number }>();
  useEffect(() => {
    if (attempt?.phase !== 'CODING') return;
    const started = performance.now();
    const interval = window.setInterval(() => setTick({ attempt, elapsed: performance.now() - started }), 250);
    return () => window.clearInterval(interval);
  }, [attempt]);

  if (attempt?.phase !== 'CODING') return null;
  const elapsed = tick?.attempt === attempt ? tick.elapsed : 0;
  const seconds = Math.max(0, Math.ceil(
    (Date.parse(attempt.expiresAt) - Date.parse(attempt.serverTime) - elapsed) / 1000,
  ));
  return { seconds, label: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` };
}

