const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const ago = (at: number, now: number): string => {
  const gap = Math.max(0, now - at);

  if (gap < MINUTE) {
    return 'just now';
  }

  if (gap < HOUR) {
    return `${Math.floor(gap / MINUTE)} min ago`;
  }

  if (gap < DAY) {
    return `${Math.floor(gap / HOUR)} h ago`;
  }

  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

export const left = (until: number, now: number): string => {
  const gap = until - now;

  if (gap < HOUR) {
    return `${Math.max(1, Math.ceil(gap / MINUTE))} min left`;
  }

  return `${Math.floor(gap / HOUR)} h left`;
};
