/** Formats a duration in seconds as mm:ss (or h:mm:ss past an hour). */
export function formatDuration(totalSeconds: number = 0): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);

  const pad = (n: number) => n.toString().padStart(2, '0');

  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

/** True while the call is actively connecting/ringing/talking/held. */
export function isCallActive(
  status: string | undefined,
): boolean {
  return (
    status === 'connecting' ||
    status === 'ringing' ||
    status === 'ongoing' ||
    status === 'held'
  );
}

/** True once the call has reached a terminal state. */
export function isCallFinished(status: string | undefined): boolean {
  return status === 'ended' || status === 'missed' || status === 'failed';
}
