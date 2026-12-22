import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  TextInput,
  Keyboard,
  NativeModules,
  Platform,
  useWindowDimensions,
  type LayoutChangeEvent,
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
  searchable?: boolean;
  searchPlaceholder?: string;
  allowClear?: boolean;
  onClear?: () => void;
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
  searchable = false,
  searchPlaceholder = 'Type to search',
  allowClear = false,
  onClear,
}: Props) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [searchQuery, setSearchQuery] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [nativeBottomInset, setNativeBottomInset] = useState(0);
  const [overlayHeight, setOverlayHeight] = useState(0);
  const baselineOverlayRef = useRef({ width: 0, height: 0 });
  const bottomInset =
    Platform.OS === 'android'
      ? Math.max(insets.bottom, nativeBottomInset)
      : insets.bottom;

  useEffect(() => {
    if (visible) {
      setSearchQuery('');
      Keyboard.dismiss();
      return;
    }
    setKeyboardHeight(0);
    setOverlayHeight(0);
    baselineOverlayRef.current = { width: 0, height: 0 };
  }, [visible]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'android') return;
    const systemInsets = NativeModules.SystemInsetsModule;
    if (!systemInsets?.getBottomInsetDp) return;

    let active = true;
    systemInsets
      .getBottomInsetDp()
      .then((dp: number) => {
        if (active && typeof dp === 'number' && Number.isFinite(dp)) {
          setNativeBottomInset(Math.max(0, dp));
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (event) => {
      const nextHeight = event.endCoordinates?.height ?? 0;
      setKeyboardHeight(nextHeight > 0 ? nextHeight : 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible]);

  const handleOverlayLayout = (event: LayoutChangeEvent) => {
    const { width: nextWidth, height: nextHeight } = event.nativeEvent.layout;
    setOverlayHeight(nextHeight);
    if (nextHeight <= 0) return;

    const prev = baselineOverlayRef.current;
    if (prev.width !== nextWidth) {
      baselineOverlayRef.current = { width: nextWidth, height: nextHeight };
    } else if (nextHeight > prev.height) {
      baselineOverlayRef.current = { width: nextWidth, height: nextHeight };
    }
  };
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

  const filteredOptions = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    if (!query) return options;
    return options.filter(option => option.label.toLocaleLowerCase().includes(query));
  }, [options, searchQuery]);

  /**
   * Determine whether every available option is selected.
   */
  const allSelected =
    selectionMode === 'multiple' &&
    filteredOptions.length > 0 &&
    filteredOptions.every((option) =>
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
      setTemporarySelectedIds(current => current.filter(id =>
        !filteredOptions.some(option => String(option.id) === String(id)),
      ));
      return;
    }

    setTemporarySelectedIds(current => {
      const currentSet = new Set(current.map(String));
      return [...current, ...filteredOptions
        .filter(option => !currentSet.has(String(option.id)))
        .map(option => option.id)];
    });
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

  const isKeyboardVisible = keyboardHeight > 0;
  const effectiveOverlayHeight = overlayHeight > 0 ? overlayHeight : windowHeight;
  const baselineHeight = baselineOverlayRef.current.height || effectiveOverlayHeight;
  const nativeShrink =
    isKeyboardVisible && overlayHeight > 0
      ? Math.max(0, baselineHeight - overlayHeight)
      : 0;
  const nativeResizedForKeyboard =
    isKeyboardVisible && nativeShrink >= keyboardHeight * 0.4;

  // On Android edge-to-edge (API 35+) and iOS, Modal windows do not shrink for the IME,
  // and RN's keyboardDidShow height excludes the navigation bar inset on Android.
  const keyboardOffset =
    isKeyboardVisible && !nativeResizedForKeyboard
      ? Platform.OS === 'android'
        ? keyboardHeight + bottomInset
        : keyboardHeight
      : 0;

  const topSafeGap = Platform.OS === 'ios' ? Math.max(insets.top, 12) : 12;
  const keyboardMaxSheetHeight = Math.max(
    200,
    effectiveOverlayHeight - keyboardOffset - topSafeGap,
  );
  const sheetBottomPadding = isKeyboardVisible ? 12 : Math.max(bottomInset, 16) + 16;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
      onRequestClose={onClose}
    >
      <View
        onLayout={handleOverlayLayout}
        style={[
          styles.overlay,
          keyboardOffset > 0 && { paddingBottom: keyboardOffset },
        ]}
      >

        {/* Background */}
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />

        {/* Bottom Sheet */}
        <View
          style={[
            styles.sheet,
            isKeyboardVisible && {
              maxHeight: keyboardMaxSheetHeight,
              paddingTop: 14,
            },
            { paddingBottom: sheetBottomPadding },
          ]}
        >

          {/* Header */}
          <View style={[styles.header, isKeyboardVisible && styles.headerCompact]}>
            <Text
              style={styles.title}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {title}
            </Text>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {allowClear &&
                selectionMode === 'single' &&
                selectedId !== undefined &&
                selectedId !== null &&
                selectedId !== '' &&
                Number(selectedId) !== 0 && (
                  <TouchableOpacity
                    onPress={() => {
                      onClear?.();
                      onClose();
                    }}
                    style={styles.clearButton}
                    hitSlop={
                      Platform.OS === 'ios'
                        ? { top: 8, bottom: 8, left: 8, right: 8 }
                        : undefined
                    }
                    accessibilityRole="button"
                    accessibilityLabel="Clear selection"
                  >
                    <Text
                      style={styles.clearText}
                      maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                    >
                      Clear
                    </Text>
                  </TouchableOpacity>
                )}

              <TouchableOpacity
                onPress={onClose}
                style={styles.closeButton}
                hitSlop={
                  Platform.OS === 'ios'
                    ? { top: 8, bottom: 8, left: 8, right: 8 }
                    : undefined
                }
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Text style={styles.close}>
                  ✕
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {searchable && (
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={searchPlaceholder}
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={Platform.OS === 'ios' ? false : undefined}
              clearButtonMode={Platform.OS === 'ios' ? 'while-editing' : undefined}
              returnKeyType="search"
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              style={styles.searchInput}
              accessibilityLabel="Search options"
            />
          )}

          {/* Select All */}
          {selectionMode === 'multiple' &&
            showSelectAll && (
              <TouchableOpacity
                style={[styles.selectAllRow, allSelected && styles.selectedOption]}
                activeOpacity={0.7}
                onPress={handleSelectAll}
              >
                <Text
                  style={styles.selectAllText}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  {allSelected
                    ? 'Clear All'
                    : 'Select All'}
                </Text>

              </TouchableOpacity>
            )}

          {/* Options */}
          <FlatList
            style={styles.optionsList}
            data={filteredOptions}
            keyExtractor={(item) =>
              String(item.id)
            }
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
            contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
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
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                  >
                    {item.label}
                  </Text>

                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text
                  style={styles.empty}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  No options available
                </Text>
              </View>
            }
          />

          {/* Multi-select Apply */}
          {selectionMode === 'multiple' && (
            <TouchableOpacity
              style={[styles.applyButton, isKeyboardVisible && styles.applyButtonCompact]}
              activeOpacity={0.8}
              onPress={handleApplyMultiple}
            >
              <Text
                style={styles.applyButtonText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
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
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.12,
          shadowRadius: 12,
        }
      : null),
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },

  headerCompact: {
    marginBottom: 10,
  },

  optionsList: {
    flexShrink: 1,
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

  searchInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 10,
    color: '#111827',
    fontSize: 14,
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
    backgroundColor: '#EEF2FF',
  },

  optionText: {
    flex: 1,
    fontSize: 15,
    color: '#111827',
  },

  selectedText: {
    color: '#596AF0',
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
    backgroundColor: '#596AF0',
  },

  applyButtonCompact: {
    marginTop: 10,
  },

  applyButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  clearButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
  },

  clearText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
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
