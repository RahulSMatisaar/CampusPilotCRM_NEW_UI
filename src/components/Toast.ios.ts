export type ToastListener = (message: string) => void;

const MAX_PENDING_MESSAGES = 5;
const listeners = new Set<ToastListener>();
const pendingMessages: string[] = [];

function normalizeToastMessage(message: string): string {
  if (typeof message === 'string') {
    return message.trim();
  }
  return String(message ?? '').trim();
}

export function showToast(message: string): void {
  const normalized = normalizeToastMessage(message);
  if (!normalized) {
    return;
  }

  if (listeners.size === 0) {
    if (pendingMessages[pendingMessages.length - 1] !== normalized) {
      if (pendingMessages.length >= MAX_PENDING_MESSAGES) {
        pendingMessages.shift();
      }
      pendingMessages.push(normalized);
    }
    return;
  }

  listeners.forEach(listener => {
    try {
      listener(normalized);
    } catch {
      // Prevent toast listener errors from interrupting callers.
    }
  });
}

export function subscribeToast(listener: ToastListener): () => void {
  listeners.add(listener);

  if (pendingMessages.length > 0) {
    const queued = pendingMessages.splice(0, pendingMessages.length);
    queued.forEach(msg => {
      try {
        listener(msg);
      } catch {
        // Ignore listener errors while flushing buffered messages.
      }
    });
  }

  return () => {
    listeners.delete(listener);
  };
}
