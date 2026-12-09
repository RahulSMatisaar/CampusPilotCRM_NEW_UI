import { useEffect, useState } from 'react';
import { AppState, NativeEventEmitter, NativeModules, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const EVENT_BOTTOM_INSET_CHANGED = 'system-bottom-inset-changed';

/**
 * Returns the bottom safe-area inset (in dp) for the bottom tab bar.
 * Combines react-native-safe-area-context with native Android WindowInsets overlap
 * detection so 3-button, 2-button, and gesture navigation bars never cover the tabs.
 */
export function useBottomBarInset(): number {
  const insets = useSafeAreaInsets();
  const [nativeBottomInset, setNativeBottomInset] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const systemInsets = NativeModules.SystemInsetsModule;
    if (!systemInsets?.getBottomInsetDp) return;

    let active = true;
    const refresh = () => {
      systemInsets
        .getBottomInsetDp()
        .then((dp: number) => {
          if (active && typeof dp === 'number' && Number.isFinite(dp)) {
            setNativeBottomInset(Math.max(0, dp));
          }
        })
        .catch(() => {});
    };

    refresh();

    const emitter = new NativeEventEmitter(systemInsets);
    const insetSub = emitter.addListener(EVENT_BOTTOM_INSET_CHANGED, (dp: number) => {
      if (active && typeof dp === 'number' && Number.isFinite(dp)) {
        setNativeBottomInset(Math.max(0, dp));
      }
    });
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });

    return () => {
      active = false;
      insetSub.remove();
      appStateSub.remove();
    };
  }, []);

  if (Platform.OS !== 'android') {
    return insets.bottom;
  }

  return Math.max(insets.bottom, nativeBottomInset);
}
