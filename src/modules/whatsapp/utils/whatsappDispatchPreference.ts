import { useEffect, useState } from 'react';
import { createMMKV, type MMKV } from 'react-native-mmkv';

export type WhatsAppDispatchMode = 'direct' | 'personal';

const STORAGE_KEY = '@whatsapp_dispatch_mode';

let storageInstance: MMKV | null = null;
const memoryFallback = new Map<string, string>();

function getStorage(): MMKV | null {
  if (storageInstance) return storageInstance;
  try {
    storageInstance = createMMKV({ id: 'campuspilot-whatsapp' });
    return storageInstance;
  } catch (error) {
    return null;
  }
}

function loadInitialMode(): WhatsAppDispatchMode {
  try {
    const storage = getStorage();
    const saved = storage
      ? storage.getString(STORAGE_KEY)
      : memoryFallback.get(STORAGE_KEY);
    if (saved === 'direct' || saved === 'personal') {
      return saved;
    }
  } catch {
    // Ignore storage errors; default to 'direct'
  }
  return 'direct';
}

let currentMode: WhatsAppDispatchMode = loadInitialMode();
const listeners = new Set<(mode: WhatsAppDispatchMode) => void>();

export const getWhatsAppDispatchMode = (): WhatsAppDispatchMode => currentMode;

export const setWhatsAppDispatchMode = (mode: WhatsAppDispatchMode): void => {
  if (currentMode === mode) return;
  currentMode = mode;
  try {
    const storage = getStorage();
    if (storage) {
      storage.set(STORAGE_KEY, mode);
    } else {
      memoryFallback.set(STORAGE_KEY, mode);
    }
  } catch {
    // Ignore storage errors
  }
  listeners.forEach(listener => listener(currentMode));
};

export const useWhatsAppDispatchMode = (): [
  WhatsAppDispatchMode,
  typeof setWhatsAppDispatchMode,
] => {
  const [mode, setMode] = useState<WhatsAppDispatchMode>(currentMode);

  useEffect(() => {
    const listener = (nextMode: WhatsAppDispatchMode) => setMode(nextMode);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return [mode, setWhatsAppDispatchMode];
};

export const getWhatsAppModeToast = (mode: WhatsAppDispatchMode): string =>
  mode === 'direct'
    ? 'Direct mode: messages send automatically via the verified business number.'
    : 'Personal mode: review the message, then send it yourself in WhatsApp.';
