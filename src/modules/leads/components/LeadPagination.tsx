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
      >
        <MaterialIcons
          name="chevron-left"
          size={22}
          color={hasPreviousPage ? '#FFFFFF' : '#9CA3AF'}
        />
      </TouchableOpacity>

      <Text style={styles.pageText}>
        {page} / {totalPages || 1}
      </Text>

      <TouchableOpacity
        disabled={!hasNextPage}
        onPress={onNext}
        style={[
          styles.iconButton,
          !hasNextPage && styles.disabledButton,
        ]}
      >
        <MaterialIcons
          name="chevron-right"
          size={22}
          color={hasNextPage ? '#FFFFFF' : '#9CA3AF'}
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginVertical: 12,
    paddingVertical: 12,
    paddingHorizontal: 18,

    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',

    backgroundColor: '#F8FAFC',
    borderRadius: 14,

    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,

    backgroundColor: '#FF8A3D',

    justifyContent: 'center',
    alignItems: 'center',
  },

  disabledButton: {
    backgroundColor: '#F3F4F6',
  },

  pageText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
  },
});