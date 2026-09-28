import React, { useEffect } from 'react';
import {
  Dimensions,
  Modal,
  StyleSheet,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';

import CallDialog from './CallDialog';
import {
  CallInfo,
  CallLead,
} from '../types/calling.types';

interface Props {
  visible: boolean;
  call: CallInfo;
  lead: CallLead;

  onClose: () => void;
  onLeadChange: (lead: CallLead) => void;
  onQuickSave: () => void;
  onCompleteDetails: () => void;
}

const { width, height } = Dimensions.get('window');

const COLORS = {
  primary: '#2563EB',
  primaryDark: '#1D4ED8',
  navy: '#0F172A',
  background: '#F8FAFC',
  white: '#FFFFFF',
  border: '#E2E8F0',
  text: '#0F172A',
  textSecondary: '#64748B',
  overlay: 'rgba(15, 23, 42, 0.52)',
};

export default function CallOverlay({
  visible,
  call,
  lead,
  onClose,
  onLeadChange,
  onQuickSave,
  onCompleteDetails,
}: Props) {
  const CARD_WIDTH = Math.min(width - 32, 390);
  const CARD_HEIGHT = Math.min(height - 80, 720);

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  const offsetX = useSharedValue(0);
  const offsetY = useSharedValue(0);

  useEffect(() => {
    if (!visible) {
      return;
    }

    translateX.value = 0;
    translateY.value = 0;

    offsetX.value = 0;
    offsetY.value = 0;
  }, [visible]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: translateX.value,
      },
      {
        translateY: translateY.value,
      },
    ],
  }));

  const panGesture = Gesture.Pan()
    .onUpdate(event => {
      const nextX =
        offsetX.value + event.translationX;

      const nextY =
        offsetY.value + event.translationY;

      const maxX =
        Math.max(0, (width - CARD_WIDTH) / 2);

      const maxY =
        Math.max(0, (height - CARD_HEIGHT) / 2);

      translateX.value = Math.max(
        -maxX,
        Math.min(nextX, maxX),
      );

      translateY.value = Math.max(
        -maxY,
        Math.min(nextY, maxY),
      );
    })
    .onEnd(() => {
      const maxX =
        Math.max(0, (width - CARD_WIDTH) / 2);

      const targetX =
        translateX.value < 0
          ? -maxX
          : maxX;

      translateX.value = withSpring(targetX, {
        damping: 18,
        stiffness: 180,
      });

      offsetX.value = targetX;
      offsetY.value = translateY.value;
    });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <GestureDetector gesture={panGesture}>
          <Animated.View
            style={[
              styles.card,
              {
                width: CARD_WIDTH,
                maxHeight: CARD_HEIGHT,
              },
              animatedStyle,
            ]}
          >
            <View style={styles.dragArea}>
              <View style={styles.dragHandle} />
            </View>

            <CallDialog
              call={call}
              lead={lead}
              onClose={onClose}
              onLeadChange={onLeadChange}
              onQuickSave={onQuickSave}
              onCompleteDetails={onCompleteDetails}
            />
          </Animated.View>
        </GestureDetector>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 32,
  },

  card: {
    backgroundColor: COLORS.white,
    borderRadius: 24,

    overflow: 'hidden',

    borderWidth: 1,
    borderColor: COLORS.border,

    elevation: 12,

    shadowColor: COLORS.navy,
    shadowOpacity: 0.22,
    shadowRadius: 20,
    shadowOffset: {
      width: 0,
      height: 8,
    },
  },

  dragArea: {
    height: 22,
    backgroundColor: COLORS.white,

    alignItems: 'center',
    justifyContent: 'center',
  },

  dragHandle: {
    width: 42,
    height: 4,
    borderRadius: 4,
    backgroundColor: '#CBD5E1',
  },
});
