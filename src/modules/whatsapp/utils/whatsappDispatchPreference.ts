import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type WhatsAppDispatchMode = 'direct' | 'personal';

const STORAGE_KEY = '@whatsapp_dispatch_mode';

let currentMode: WhatsAppDispatchMode = 'direct';
const listeners = new Set<(mode: WhatsAppDispatchMode) => void>();

AsyncStorage.getItem(STORAGE_KEY)
  .then(saved => {
    if (saved === 'direct' || saved === 'personal') {
      currentMode = saved;
      listeners.forEach(listener => listener(currentMode));
    }
  })
  .catch(() => {
    // Ignore storage errors; default to 'direct'.
  });

export const getWhatsAppDispatchMode = (): WhatsAppDispatchMode => currentMode;

export const setWhatsAppDispatchMode = (mode: WhatsAppDispatchMode): void => {
  if (currentMode === mode) return;
  currentMode = mode;
  AsyncStorage.setItem(STORAGE_KEY, mode).catch(() => {});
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