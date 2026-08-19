
import { Modal, View, StyleSheet, } from 'react-native';
import CallDialog from './CallDialog';
import { CallInfo, CallLead, } from '../types/calling.types';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { Dimensions } from 'react-native';
import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';
import React, { useEffect, } from 'react';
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


export default function CallOverlay({
  visible,
  call,
  lead,
  onClose,
  onLeadChange,
  onQuickSave,
  onCompleteDetails,
}: Props) {
  const DIALOG_WIDTH = 360;
  const DIALOG_HEIGHT = 830;
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const offsetX = useSharedValue(0);
  const offsetY = useSharedValue(0);


  useEffect(() => {
    if (visible) {
      translateX.value = 0;
      translateY.value = 0;

      offsetX.value = 0;
      offsetY.value = 0;


    }
  }, [visible]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
    ],
  }));

  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      const nextX = offsetX.value + event.translationX;
      const nextY = offsetY.value + event.translationY;

      const maxX = (width - DIALOG_WIDTH) / 2;
      const maxY = (height - DIALOG_HEIGHT) / 2;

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
      const maxX = (width - DIALOG_WIDTH) / 2;

      const targetX =
        translateX.value < 0 ? -maxX : maxX;

      translateX.value = withSpring(targetX);

      offsetX.value = targetX;
      offsetY.value = translateY.value;
    });
  return (

    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      <Animated.View style={styles.overlay}>

        <GestureDetector gesture={panGesture}>
          <Animated.View
            style={[
              {
                width: DIALOG_WIDTH,
                 height: DIALOG_HEIGHT,
              },
              animatedStyle,
            ]}
          >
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
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  floatingWindow: {

  },
});