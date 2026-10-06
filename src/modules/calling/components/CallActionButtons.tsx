import React from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
} from 'react-native';

interface Props {
  onCancel: () => void;
  onQuickSave: () => void;
  onCompleteDetails: () => void;
}

export default function CallActionButtons({
  onCancel,
  onQuickSave,
  onCompleteDetails,
}: Props) {
  return (
    <View style={styles.container}>

      <TouchableOpacity
        style={styles.quickSaveButton}
        onPress={onQuickSave}
        activeOpacity={0.85}
      >
        <Text style={styles.secondaryButtonText}>
          Quick Save
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.detailsButton}
        onPress={onCompleteDetails}
        activeOpacity={0.85}
      >
        <Text style={styles.primaryButtonText}>
          Complete Details
        </Text>
      </TouchableOpacity>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 20,
  },

  quickSaveButton: {
    height: 46,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8EAF1',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },

  detailsButton: {
    height: 46,
    borderRadius: 10,
    backgroundColor: '#596AF0',
    justifyContent: 'center',
    alignItems: 'center',
  },

  secondaryButtonText: {
    color: '#252A3A',
    fontSize: 13,
    fontWeight: '700',
  },

  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});