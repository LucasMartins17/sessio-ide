export const sessionDurations = [
  { minutes: 15, label: '15 minutes' },
  { minutes: 30, label: '30 minutes' },
  { minutes: 60, label: '1 hour' },
  { minutes: 120, label: '2 hours' },
  { minutes: 240, label: '4 hours' },
  { minutes: 480, label: '8 hours' },
] as const;

export type SessionMinutes = (typeof sessionDurations)[number]['minutes'];
export const defaultSessionMinutes: SessionMinutes = 30;
export const recoveryMs = 2 * 60_000;
export const extensionMinutes = 15;
export const maxSessionMinutes: SessionMinutes = 480;

export function deadlineFrom(now: number, minutes: SessionMinutes) {
  return now + minutes * 60_000;
}

export function remainingSeconds(now: number, deadline: number) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export function countdownLabel(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = String(seconds % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${remainder}` : `${minutes}:${remainder}`;
}
