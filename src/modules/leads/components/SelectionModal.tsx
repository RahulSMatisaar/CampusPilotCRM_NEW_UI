import React, { useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from 'react-native';
import Modal from '../../../components/TrackedModal';

export interface SelectionOption {
  id: number | string;
  label: string;
}

interface Props {
  visible: boolean;
  title: string;
  options: SelectionOption[];

  /**
   * Existing single-select prop.
   * Kept unchanged for backward compatibility.
   */
  selectedId?: number | string | null;

  /**
   * New multi-select prop.
   *
   * Existing callers do not need to provide this.
   */
  selectedIds?: Array<number | string>;

  /**
   * Selection mode.
   *
   * Default is "single" so existing functionality
   * behaves exactly as it did before.
   */
  selectionMode?: 'single' | 'multiple';

  /**
   * Existing single-select callback.
   * Kept unchanged.
   */
  onSelect: (option: SelectionOption) => void;

  /**
   * New callback for multi-select.
   */
  onSelectMultiple?: (options: SelectionOption[]) => void;

  /**
   * Existing close callback.
   */
  onClose: () => void;

  /**
   * Show Select All for multi-select.
   *
   * Default false so existing modal UI is unchanged.
   */
  showSelectAll?: boolean;
}

export default function SelectionModal({
  visible,
  title,
  options,
  selectedId,
  selectedIds = [],
  selectionMode = 'single',
  onClose,
  onSelect,
  onSelectMultiple,
  showSelectAll = false,
}: Props) {
  const insets = useSafeAreaInsets();
  /**
   * Temporary selection state.
   *
   * For single select this is not used for the existing flow.
   *
   * For multiple select, users can select several options
   * and then press Apply.
   */
  const [temporarySelectedIds, setTemporarySelectedIds] =
    useState<Array<number | string>>(selectedIds);

  /**
   * Keep temporary multi-select state synchronized when
   * the modal is opened with different selected values.
   */
  React.useEffect(() => {
    if (visible && selectionMode === 'multiple') {
      setTemporarySelectedIds(selectedIds);
    }
  }, [visible, selectionMode, selectedIds]);

  /**
   * Convert selected IDs into a Set for efficient lookup.
   */
  const selectedIdSet = useMemo(
    () =>
      new Set(
        temporarySelectedIds.map((id) => String(id)),
      ),
    [temporarySelectedIds],
  );

  /**
   * Determine whether every available option is selected.
   */
  const allSelected =
    selectionMode === 'multiple' &&
    options.length > 0 &&
    options.every((option) =>
      selectedIdSet.has(String(option.id)),
    );

  /**
   * Handle option press.
   */
  const handleOptionPress = (
    option: SelectionOption,
  ) => {
    /**
     * -------------------------------------------------------
     * EXISTING SINGLE-SELECT BEHAVIOR
     * -------------------------------------------------------
     *
     * This is intentionally kept the same:
     *
     * 1. Call onSelect
     * 2. Close modal
     */
    if (selectionMode === 'single') {
      onSelect(option);
      onClose();
      return;
    }

    /**
     * -------------------------------------------------------
     * NEW MULTI-SELECT BEHAVIOR
     * -------------------------------------------------------
     *
     * Toggle the selected option without closing the modal.
     */
    setTemporarySelectedIds((current) => {
      const exists = current.some(
        (id) => String(id) === String(option.id),
      );

      if (exists) {
        return current.filter(
          (id) => String(id) !== String(option.id),
        );
      }

      return [...current, option.id];
    });
  };

  /**
   * Select all / clear all.
   */
  const handleSelectAll = () => {
    if (allSelected) {
      setTemporarySelectedIds([]);
      return;
    }

    setTemporarySelectedIds(
      options.map((option) => option.id),
    );
  };

  /**
   * Apply multi-select values.
   */
  const handleApplyMultiple = () => {
    if (!onSelectMultiple) {
      /**
       * Safety fallback.
       *
       * If an old caller accidentally uses multiple mode
       * without supplying onSelectMultiple, don't crash.
       */
      onClose();
      return;
    }

    const selectedOptions = options.filter((option) =>
      temporarySelectedIds.some(
        (id) => String(id) === String(option.id),
      ),
    );

    onSelectMultiple(selectedOptions);
    onClose();
  };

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
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>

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

          {/* Select All */}
          {selectionMode === 'multiple' &&
            showSelectAll && (
              <TouchableOpacity
                style={styles.selectAllRow}
                activeOpacity={0.7}
                onPress={handleSelectAll}
              >
                <Text style={styles.selectAllText}>
                  {allSelected
                    ? 'Clear All'
                    : 'Select All'}
                </Text>

                <Text style={styles.selectAllCheck}>
                  {allSelected ? '−' : '✓'}
                </Text>
              </TouchableOpacity>
            )}

          {/* Options */}
          <FlatList
            data={options}
            keyExtractor={(item) =>
              String(item.id)
            }
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              /**
               * Existing single-select selection check.
               */
              const singleSelected =
                selectedId !== undefined &&
                selectedId !== null &&
                String(selectedId) ===
                  String(item.id);

              /**
               * New multi-select selection check.
               */
              const multipleSelected =
                selectionMode === 'multiple' &&
                selectedIdSet.has(String(item.id));

              const selected =
                selectionMode === 'multiple'
                  ? multipleSelected
                  : singleSelected;

              return (
                <TouchableOpacity
                  style={[
                    styles.option,
                    selected &&
                      styles.selectedOption,
                  ]}
                  activeOpacity={0.7}
                  onPress={() =>
                    handleOptionPress(item)
                  }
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

          {/* Multi-select Apply */}
          {selectionMode === 'multiple' && (
            <TouchableOpacity
              style={styles.applyButton}
              activeOpacity={0.8}
              onPress={handleApplyMultiple}
            >
              <Text style={styles.applyButtonText}>
                Apply
              </Text>
            </TouchableOpacity>
          )}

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

  /**
   * New Select All row.
   */
  selectAllRow: {
    minHeight: 48,
    paddingHorizontal: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
  },

  selectAllText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },

  selectAllCheck: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F97316',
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

  /**
   * New Apply button for multi-select.
   */
  applyButton: {
    marginTop: 14,
    minHeight: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F97316',
  },

  applyButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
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