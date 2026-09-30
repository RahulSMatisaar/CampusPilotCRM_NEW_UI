
import React, { useEffect } from 'react';
import {
  Dimensions,
  Modal,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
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
  primary: '#596AF0',
  primaryDark: '#4454D6',
  navy: '#252A3A',
  background: '#F7F8FA',
  white: '#FFFFFF',
  border: '#E8EAF1',
  text: '#252A3A',
  textSecondary: '#858A98',
  overlay: 'rgba(20, 24, 40, 0.45)',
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
  console.log('=== CallOverlay RENDER ===', visible, lead?.exists);
  const navigation = useNavigation<any>();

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

  /* =========================================================
     NAVIGATION HANDLERS
     — called by the four icons in ExistingLeadActions
  ========================================================= */

  const handleEditLead = () => {
    onClose();

    navigation.navigate('EditLead', {
      leadId: lead.id,
    });
  };

  const handleViewLead = () => {
    onClose();

    navigation.navigate('LeadDetails', {
      leadId: lead.id,
    });
  };

  const handleActivity = () => {
    onClose();

    navigation.navigate('Main', {
      screen: 'Home',
      params: {
        screen: 'Activities',
      },
    });
  };

  const handleWhatsApp = () => {
    onClose();

    navigation.navigate('WhatsAppSend', {
      leadId: lead.id,
    });
  };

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
              onEditLead={handleEditLead}
              onViewLead={handleViewLead}
              onActivity={handleActivity}
              onWhatsApp={handleWhatsApp}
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
    borderRadius: 16,

    overflow: 'hidden',

    borderWidth: 1,
    borderColor: COLORS.border,

    elevation: 3,

    shadowColor: COLORS.navy,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: {
      width: 0,
      height: 4,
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
    backgroundColor: '#D1D5DB',
  },
});