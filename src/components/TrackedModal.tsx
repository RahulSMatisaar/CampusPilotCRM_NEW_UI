import React from 'react';
import { Modal, StyleSheet, View, type ModalProps } from 'react-native';

import { notePulseTouch } from '../monitoring/pulse';

/**
 * React Native's Modal, with touches inside it counted for Matisaar Pulse's activity minutes. A modal is its own
 * native window, so touches in it never reach the app's root view (App.tsx), and someone filling a form in a modal
 * looked idle. The full-size wrapper lays the content out exactly as Modal's own root does.
 */
export default function TrackedModal({ children, ...props }: ModalProps) {
  return (
    <Modal {...props}>
      <View style={styles.fill} onTouchStart={notePulseTouch}>
        {children}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
