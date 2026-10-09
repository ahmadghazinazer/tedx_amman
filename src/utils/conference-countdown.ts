/** Countdown to the configured calendar date, including its explicit timezone. */
export function getConferenceCountdown(date: string, now = Date.now()) {
  const target = Date.parse(date);
  if (!Number.isFinite(target)) return null;
  const totalSeconds = Math.max(0, Math.floor((target - now) / 1000));
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    reached: target <= now,
  };
}
