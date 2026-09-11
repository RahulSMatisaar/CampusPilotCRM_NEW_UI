import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

interface Props {
  page: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

export default function LeadPagination({
  page,
  totalPages,
  hasPreviousPage,
  hasNextPage,
  onPrevious,
  onNext,
}: Props) {
  return (
    <View style={styles.container}>
      <TouchableOpacity
        disabled={!hasPreviousPage}
        onPress={onPrevious}
        style={[
          styles.iconButton,
          !hasPreviousPage && styles.disabledButton,
        ]}
        activeOpacity={0.7}
      >
        <MaterialIcons
          name="chevron-left"
          size={22}
          color={
            hasPreviousPage ? '#374151' : '#9CA3AF'
          }
        />
      </TouchableOpacity>

      <Text style={styles.pageText}>
        Page {page} of {totalPages || 1}
      </Text>

      <TouchableOpacity
        disabled={!hasNextPage}
        onPress={onNext}
        style={[
          styles.iconButton,
          !hasNextPage && styles.disabledButton,
        ]}
        activeOpacity={0.7}
      >
        <MaterialIcons
          name="chevron-right"
          size={22}
          color={
            hasNextPage ? '#374151' : '#9CA3AF'
          }
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginVertical: 12,
    paddingVertical: 8,
    paddingHorizontal: 4,

    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',

    backgroundColor: '#FFFFFF',
    borderRadius: 12,

    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  iconButton: {
    width: 32,
    height: 32,
    borderRadius: 8,

    backgroundColor: '#FFFFFF',

    justifyContent: 'center',
    alignItems: 'center',

    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  disabledButton: {
    backgroundColor: '#F3F4F6',
  },

  pageText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
});