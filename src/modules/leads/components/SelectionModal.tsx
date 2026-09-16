import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from 'react-native';

export interface SelectionOption {
  id: number | string;
  label: string;
}

interface Props {
  visible: boolean;
  title: string;
  options: SelectionOption[];
  selectedId?: number | string | null;
  onClose: () => void;
  onSelect: (option: SelectionOption) => void;
}

export default function SelectionModal({
  visible,
  title,
  options,
  selectedId,
  onClose,
  onSelect,
}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>

        {/* Background */}
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />

        {/* Bottom Sheet */}
        <View style={styles.sheet}>

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>
              {title}
            </Text>

            <TouchableOpacity
              onPress={onClose}
              style={styles.closeButton}
            >
              <Text style={styles.close}>
                ✕
              </Text>
            </TouchableOpacity>
          </View>

          {/* Options */}
          <FlatList
            data={options}
            keyExtractor={(item) =>
              String(item.id)
            }
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const selected =
                selectedId !== undefined &&
                selectedId !== null &&
                String(selectedId) ===
                  String(item.id);

              return (
                <TouchableOpacity
                  style={[
                    styles.option,
                    selected &&
                      styles.selectedOption,
                  ]}
                  activeOpacity={0.7}
                  onPress={() => {
                    onSelect(item);
                    onClose();
                  }}
                >
                  <Text
                    style={[
                      styles.optionText,
                      selected &&
                        styles.selectedText,
                    ]}
                  >
                    {item.label}
                  </Text>

                  {selected && (
                    <Text style={styles.check}>
                      ✓
                    </Text>
                  )}
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.empty}>
                  No options available
                </Text>
              </View>
            }
          />

        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },

  /*
   * Do not use StyleSheet.absoluteFillObject here.
   * Some React Native TypeScript setups don't expose it correctly.
   */
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },

  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 20,
    maxHeight: '75%',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },

  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },

  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },

  close: {
    fontSize: 18,
    color: '#64748B',
    fontWeight: '600',
  },

  option: {
    minHeight: 52,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    borderRadius: 8,
  },

  selectedOption: {
    backgroundColor: '#FFF7ED',
  },

  optionText: {
    flex: 1,
    fontSize: 15,
    color: '#111827',
  },

  selectedText: {
    color: '#F97316',
    fontWeight: '700',
  },

  check: {
    marginLeft: 10,
    color: '#F97316',
    fontSize: 18,
    fontWeight: '700',
  },

  emptyContainer: {
    paddingVertical: 30,
    alignItems: 'center',
  },

  empty: {
    color: '#94A3B8',
    fontSize: 14,
  },
});