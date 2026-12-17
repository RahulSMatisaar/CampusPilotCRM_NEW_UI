import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Keyboard,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { subscribeToast } from './Toast.ios';

const TOAST_DURATION_MS = 2800;
const QUEUED_TOAST_DURATION_MS = 2600;
const ENTER_DURATION_MS = 180;
const EXIT_DURATION_MS = 160;
const MAX_QUEUED_TOASTS = 5;

export default function IosToastHost() {
  const insets = useSafeAreaInsets();
  const [activeMessage, setActiveMessage] = useState<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(10)).current;

  const activeMessageRef = useRef<string | null>(null);
  const queueRef = useRef<string[]>([]);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isExitingRef = useRef(false);
  const isMountedRef = useRef(true);

  const clearDismissTimer = useCallback(() => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);

  const presentMessageRef = useRef<(message: string) => void>(() => {});

  const dismissCurrent = useCallback(() => {
    clearDismissTimer();
    if (!isMountedRef.current || isExitingRef.current || !activeMessageRef.current) {
      return;
    }

    isExitingRef.current = true;
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: EXIT_DURATION_MS,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 8,
        duration: EXIT_DURATION_MS,
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (!isMountedRef.current) {
        return;
      }

      isExitingRef.current = false;
      const nextMessage = queueRef.current.shift();
      if (nextMessage) {
        presentMessageRef.current(nextMessage);
        return;
      }

      activeMessageRef.current = null;
      setActiveMessage(null);
    });
  }, [clearDismissTimer, opacity, translateY]);

  const scheduleDismiss = useCallback(
    (durationMs: number) => {
      clearDismissTimer();
      dismissTimerRef.current = setTimeout(() => {
        dismissTimerRef.current = null;
        dismissCurrent();
      }, durationMs);
    },
    [clearDismissTimer, dismissCurrent],
  );

  const presentMessage = useCallback(
    (message: string) => {
      if (!isMountedRef.current) {
        return;
      }

      clearDismissTimer();
      isExitingRef.current = false;
      activeMessageRef.current = message;
      setActiveMessage(message);

      opacity.stopAnimation();
      translateY.stopAnimation();
      opacity.setValue(0);
      translateY.setValue(10);

      AccessibilityInfo.announceForAccessibility(message);

      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: ENTER_DURATION_MS,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: ENTER_DURATION_MS,
          useNativeDriver: true,
        }),
      ]).start();

      const duration =
        queueRef.current.length > 0 ? QUEUED_TOAST_DURATION_MS : TOAST_DURATION_MS;
      scheduleDismiss(duration);
    },
    [clearDismissTimer, opacity, scheduleDismiss, translateY],
  );

  presentMessageRef.current = presentMessage;

  useEffect(() => {
    isMountedRef.current = true;

    const unsubscribe = subscribeToast(message => {
      if (!isMountedRef.current) {
        return;
      }

      if (!activeMessageRef.current && !isExitingRef.current) {
        presentMessage(message);
        return;
      }

      if (
        activeMessageRef.current === message &&
        queueRef.current.length === 0 &&
        !isExitingRef.current
      ) {
        scheduleDismiss(TOAST_DURATION_MS);
        return;
      }

      if (queueRef.current[queueRef.current.length - 1] !== message) {
        if (queueRef.current.length >= MAX_QUEUED_TOASTS) {
          queueRef.current.shift();
        }
        queueRef.current.push(message);
      }
    });

    const willShowSub = Keyboard.addListener('keyboardWillShow', event => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
    });
    const willHideSub = Keyboard.addListener('keyboardWillHide', () => {
      setKeyboardHeight(0);
    });
    const didHideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });

    return () => {
      isMountedRef.current = false;
      clearDismissTimer();
      opacity.stopAnimation();
      translateY.stopAnimation();
      queueRef.current = [];
      activeMessageRef.current = null;
      unsubscribe();
      willShowSub.remove();
      willHideSub.remove();
      didHideSub.remove();
    };
  }, [clearDismissTimer, opacity, presentMessage, scheduleDismiss, translateY]);

  if (!activeMessage) {
    return null;
  }

  const bottomOffset =
    keyboardHeight > 0
      ? keyboardHeight + 14
      : Math.max(insets.bottom + 76, 88);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: bottomOffset }]}
    >
      <Animated.View
        pointerEvents="none"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[
          styles.pill,
          {
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <Text
          style={styles.text}
          numberOfLines={3}
          ellipsizeMode="tail"
          maxFontSizeMultiplier={1.25}
        >
          {activeMessage}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 9999,
    alignItems: 'center',
  },
  pill: {
    maxWidth: 420,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 18,
    paddingVertical: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 12,
  },
  text: {
    color: '#F8FAFC',
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '600',
    textAlign: 'center',
    flexShrink: 1,
  },
});
