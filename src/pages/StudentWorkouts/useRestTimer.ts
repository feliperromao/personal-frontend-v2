import { useEffect, useRef, useState } from 'react';

function encodeDeadline(endsAt: number) {
  return JSON.stringify({ endsAt });
}

function readDeadline(key: string) {
  try {
    const stored = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (Number.isFinite(stored?.endsAt) && stored.endsAt > 0) return stored.endsAt as number;
    // Older versions saved the remaining seconds instead of a deadline.
    if (Number.isFinite(stored) && stored > 0) {
      const endsAt = Date.now() + Math.round(stored * 1000);
      sessionStorage.setItem(key, encodeDeadline(endsAt));
      return endsAt;
    }
  } catch {
    return null;
  }
  return null;
}

function scheduleAlarm(context: AudioContext, delaySeconds: number) {
  const tone = context.createOscillator();
  const volume = context.createGain();
  const startsAt = context.currentTime + delaySeconds;

  tone.type = 'sine';
  tone.frequency.setValueAtTime(740, startsAt);
  tone.frequency.setValueAtTime(988, startsAt + 0.24);
  for (const pulse of [startsAt, startsAt + 0.24]) {
    volume.gain.setValueAtTime(0, pulse);
    volume.gain.linearRampToValueAtTime(0.35, pulse + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.001, pulse + 0.18);
  }
  tone.connect(volume).connect(context.destination);
  tone.onended = () => {
    tone.disconnect();
    volume.disconnect();
  };
  tone.start(startsAt);
  tone.stop(startsAt + 0.44);

  return { startsAt, stop: () => tone.stop() };
}

export default function useRestTimer(storageKey: string | undefined) {
  const [timer, setTimer] = useState<{ key: string; endsAt: number } | null>(null);
  const [now, setNow] = useState(Date.now);
  const audioContext = useRef<AudioContext | null>(null);
  const endsAt = timer && timer.key === storageKey ? timer.endsAt : null;

  useEffect(() => {
    const savedDeadline = storageKey ? readDeadline(storageKey) : null;
    setTimer(storageKey && savedDeadline ? { key: storageKey, endsAt: savedDeadline } : null);
    setNow(Date.now());
  }, [storageKey]);

  useEffect(() => () => {
    if (audioContext.current) void audioContext.current.close().catch(() => {});
    audioContext.current = null;
  }, []);

  useEffect(() => {
    if (!storageKey || endsAt === null) return;
    const context = audioContext.current;
    let alarm: ReturnType<typeof scheduleAlarm> | undefined;
    let tick: number | undefined;

    const syncTimer = () => {
      window.clearTimeout(tick);
      const currentTime = Date.now();
      const remainingMs = endsAt - currentTime;
      setNow(currentTime);

      if (remainingMs > 0) {
        tick = window.setTimeout(syncTimer, remainingMs % 1000 || 1000);
      } else if (sessionStorage.getItem(storageKey) === encodeDeadline(endsAt)) {
        sessionStorage.removeItem(storageKey);
      }

      // Schedule on the audio clock so a delayed JavaScript tick can still sound on time.
      if (context?.state !== 'running') return;
      const delaySeconds = Math.max(0, remainingMs / 1000);
      if (alarm) {
        const scheduledDelay = alarm.startsAt - context.currentTime;
        if (scheduledDelay <= 0 || Math.abs(scheduledDelay - delaySeconds) < 0.15) return;
        // If the audio clock was suspended, move the alarm back to the wall-clock deadline.
        alarm.stop();
      }
      alarm = scheduleAlarm(context, delaySeconds);
    };

    const onReturn = () => {
      if (document.visibilityState === 'hidden') return;
      syncTimer();
      if (context && context.state !== 'running') void context.resume().catch(() => {});
    };

    syncTimer();
    document.addEventListener('visibilitychange', onReturn);
    document.addEventListener('resume', onReturn);
    window.addEventListener('pageshow', onReturn);
    window.addEventListener('focus', onReturn);
    context?.addEventListener('statechange', syncTimer);
    return () => {
      window.clearTimeout(tick);
      document.removeEventListener('visibilitychange', onReturn);
      document.removeEventListener('resume', onReturn);
      window.removeEventListener('pageshow', onReturn);
      window.removeEventListener('focus', onReturn);
      context?.removeEventListener('statechange', syncTimer);
      alarm?.stop();
    };
  }, [endsAt, storageKey]);

  function unlockAudio() {
    if (!window.AudioContext) return;
    try {
      const context = audioContext.current ??= new window.AudioContext();
      if (context.state !== 'running') void context.resume().catch(() => {});
    } catch {
      // The countdown still works when audio is unavailable.
    }
  }

  function saveDeadline(deadline: number | null, currentTime = Date.now()) {
    if (!storageKey) return;
    if (deadline === null) sessionStorage.removeItem(storageKey);
    else sessionStorage.setItem(storageKey, encodeDeadline(deadline));
    setNow(currentTime);
    setTimer(deadline === null ? null : { key: storageKey, endsAt: deadline });
  }

  function startRest(seconds: number) {
    const currentTime = Date.now();
    saveDeadline(seconds > 0 ? currentTime + Math.round(seconds * 1000) : null, currentTime);
  }

  function adjustRest(seconds: number) {
    const currentTime = Date.now();
    if (endsAt === null || endsAt <= currentTime) return;
    unlockAudio();
    saveDeadline(Math.max(currentTime, endsAt + seconds * 1000), currentTime);
  }

  return {
    seconds: endsAt === null ? null : Math.max(0, Math.ceil((endsAt - now) / 1000)),
    unlockAudio,
    startRest,
    adjustRest,
    clearRest: () => saveDeadline(null),
  };
}
