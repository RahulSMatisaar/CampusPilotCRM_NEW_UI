import React, { useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  PanResponder,
  Dimensions,
  Platform,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import Modal from '../../../components/TrackedModal';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SCREEN_WIDTH = Dimensions.get('window').width;

const SLIDER_WIDTH = SCREEN_WIDTH - 48;
const THUMB_SIZE = 50;
const MAX_TRANSLATE = SLIDER_WIDTH - THUMB_SIZE - 6;

interface LogoutSheetProps {
  visible: boolean;
  onCancel: () => void;
  onLogout: () => void;
}

export default function LogoutSheet({
  visible,
  onCancel,
  onLogout,
}: LogoutSheetProps) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isIos = Platform.OS === 'ios';
  const maxTranslate = isIos
    ? Math.max(windowWidth - 48 - THUMB_SIZE - 6, 1)
    : MAX_TRANSLATE;
  const maxTranslateRef = useRef(maxTranslate);
  maxTranslateRef.current = maxTranslate;
  const translateX = useRef(
    new Animated.Value(0),
  ).current;

  const resetSlider = () => {
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: true,
      bounciness: 8,
    }).start();
  };

  const completeLogout = () => {
    Animated.timing(translateX, {
      toValue: maxTranslateRef.current,
      duration: 150,
      useNativeDriver: true,
    }).start(() => {
      onLogout();
      translateX.setValue(0);
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,

      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dx) > 5,

      onPanResponderMove: (_, gestureState) => {
        const limit = maxTranslateRef.current;
        let x = gestureState.dx;

        if (x < 0) {
          x = 0;
        }

        if (x > limit) {
          x = limit;
        }

        translateX.setValue(x);
      },

      onPanResponderRelease: (_, gestureState) => {
        const threshold = maxTranslateRef.current * 0.75;

        if (gestureState.dx >= threshold) {
          completeLogout();
        } else {
          resetSlider();
        }
      },

      onPanResponderTerminate: () => {
        resetSlider();
      },
    }),
  ).current;

  const handleCancel = () => {
    resetSlider();
    onCancel();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      presentationStyle={isIos ? 'overFullScreen' : undefined}
      onRequestClose={handleCancel}
    >
      <View style={styles.overlay}>
        {isIos ? (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleCancel}
            accessibilityRole="button"
            accessibilityLabel="Dismiss logout sheet"
          />
        ) : null}
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 20 }]}>

          {/* Top indicator */}
          <View style={styles.handle} />

          {/* Logout icon */}
          <View style={styles.iconContainer}>
            <MaterialIcons
              name="logout"
              size={28}
              color="#DC2626"
            />
          </View>

          <Text
            style={styles.title}
            maxFontSizeMultiplier={isIos ? 1.25 : undefined}
          >
            Logout from LeadNest
          </Text>

          <Text
            style={styles.description}
            maxFontSizeMultiplier={isIos ? 1.25 : undefined}
          >
            Are you sure you want to logout
            from your account?
          </Text>

          {/* Slide area */}
          <View style={styles.sliderContainer}>

            <Text
              style={styles.sliderText}
              maxFontSizeMultiplier={isIos ? 1.2 : undefined}
            >
              Slide to Logout
            </Text>

            <Animated.View
              {...panResponder.panHandlers}
              style={[
                styles.thumb,
                {
                  transform: [
                    {
                      translateX,
                    },
                  ],
                },
              ]}
            >
              <MaterialIcons
                name="arrow-forward"
                size={24}
                color="#FFFFFF"
              />
            </Animated.View>

          </View>

          {/* Cancel */}
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleCancel}
            activeOpacity={0.7}
            accessibilityRole={isIos ? 'button' : undefined}
          >
            <Text
              style={styles.cancelText}
              maxFontSizeMultiplier={isIos ? 1.25 : undefined}
            >
              Cancel
            </Text>
          </TouchableOpacity>

        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },

  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 30,
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.14,
          shadowRadius: 12,
        }
      : null),
  },

  handle: {
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginBottom: 24,
  },

  iconContainer: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 16,
  },

  title: {
    fontSize: 21,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },

  description: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 24,
  },

  sliderContainer: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    overflow: 'hidden',
  },

  sliderText: {
    position: 'absolute',
    width: '100%',
    textAlign: 'center',
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '600',
  },

  thumb: {
    position: 'absolute',
    left: 3,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: '#DC2626',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#991B1B',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.25,
          shadowRadius: 4,
        }
      : null),
  },

  cancelButton: {
    alignItems: 'center',
    paddingVertical: 16,
    marginTop: 8,
  },

  cancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6B7280',
  },
});