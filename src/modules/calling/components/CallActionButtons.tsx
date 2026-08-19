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
      >
        <Text style={styles.buttonText}>
          Quick Save
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.detailsButton}
        onPress={onCompleteDetails}
      >
        <Text style={styles.buttonText}>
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
    height: 50,
    borderRadius: 10,
    backgroundColor: '#FF8A3D',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },

  detailsButton: {
    height: 50,
    borderRadius: 10,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
  },

  cancelText: {
    color: '#475569',
    fontSize: 15,
    fontWeight: '600',
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});