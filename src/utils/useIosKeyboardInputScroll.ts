import { useCallback, useEffect, useRef } from 'react';
import {
  Dimensions,
  Keyboard,
  Platform,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  type TextInput,
} from 'react-native';

/**
 * Ensures a focused TextInput inside an iOS ScrollView stays visible above the
 * software keyboard (and any sticky bottom bar) without affecting Android.
 */
export function useIosKeyboardInputScroll(
  scrollViewRef: React.RefObject<ScrollView | null>,
  topBoundY: number,
  extraBottomClearance = 0,
) {
  const scrollYRef = useRef(0);
  const keyboardHeightRef = useRef(0);
  const focusedInputRef = useRef<{ target: TextInput | null; extraBottom: number } | null>(null);
  const focusScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const ensureInputVisible = useCallback(
    (target: TextInput | null, extraBottom = 24) => {
      if (Platform.OS !== 'ios' || !target) return;
      focusedInputRef.current = { target, extraBottom };
      if (focusScrollTimerRef.current) {
        clearTimeout(focusScrollTimerRef.current);
      }
      focusScrollTimerRef.current = setTimeout(() => {
        if (!target || typeof target.measureInWindow !== 'function') return;
        target.measureInWindow((_x, y, _width, height) => {
          const windowHeight = Dimensions.get('window').height;
          const kbHeight = keyboardHeightRef.current;
          const kbTop =
            (kbHeight > 0 ? windowHeight - kbHeight : windowHeight * 0.58) -
            extraBottomClearance;
          const inputBottom = y + height + extraBottom;

          if (inputBottom > kbTop - 12) {
            const delta = inputBottom - (kbTop - 12);
            scrollViewRef.current?.scrollTo({
              y: Math.max(0, scrollYRef.current + delta),
              animated: true,
            });
          } else if (y < topBoundY) {
            const delta = topBoundY - y;
            scrollViewRef.current?.scrollTo({
              y: Math.max(0, scrollYRef.current - delta),
              animated: true,
            });
          }
        });
      }, 140);
    },
    [extraBottomClearance, scrollViewRef, topBoundY],
  );

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const showSub = Keyboard.addListener('keyboardWillShow', (event) => {
      keyboardHeightRef.current = event.endCoordinates?.height ?? 0;
      if (focusedInputRef.current?.target) {
        ensureInputVisible(
          focusedInputRef.current.target,
          focusedInputRef.current.extraBottom,
        );
      }
    });
    const hideSub = Keyboard.addListener('keyboardWillHide', () => {
      keyboardHeightRef.current = 0;
      focusedInputRef.current = null;
    });
    return () => {
      showSub.remove();
      hideSub.remove();
      if (focusScrollTimerRef.current) {
        clearTimeout(focusScrollTimerRef.current);
      }
    };
  }, [ensureInputVisible]);

  const handleIosScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollYRef.current = event.nativeEvent.contentOffset.y;
    },
    [],
  );

  return {
    ensureInputVisible: Platform.OS === 'ios' ? ensureInputVisible : undefined,
    handleIosScroll: Platform.OS === 'ios' ? handleIosScroll : undefined,
  };
}
